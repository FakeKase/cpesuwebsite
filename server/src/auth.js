// KMUTT sign-in with Microsoft (#14, CR-7).
//
// The browser holds two signed cookies: the session, with the tenant and account
// ids, and the email, only to pre-fill the contact form. The browser sends the
// email cookie to /api/me alone, so it never travels with a review. No name is
// kept, and nothing about who signed in is written to the database or the logs
// (see "How anonymity works" in docs/tech-stack.md).
import crypto from 'node:crypto';
import express from 'express';
import * as oidc from 'openid-client';

const SESSION = 'cpesu_session';
const EMAIL = 'cpesu_email';
const FLOW = 'cpesu_signin'; // lives only while the person is at Microsoft
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const FLOW_MS = 10 * 60 * 1000;

export function authOptions(env = process.env) {
  return {
    tenantId: env.MICROSOFT_TENANT_ID?.toLowerCase(),
    clientId: env.MICROSOFT_CLIENT_ID,
    clientSecret: env.MICROSOFT_CLIENT_SECRET,
    sessionSecret: env.SESSION_SECRET,
    baseUrl: env.BASE_URL,
  };
}

const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// The settings that are missing or wrong, by name only. Never print their values.
export function problems({ tenantId, clientId, clientSecret, sessionSecret, baseUrl }) {
  return [
    !GUID.test(tenantId ?? '') && 'MICROSOFT_TENANT_ID (the tenant ID, not the domain)',
    !clientId && 'MICROSOFT_CLIENT_ID',
    !clientSecret && 'MICROSOFT_CLIENT_SECRET',
    !((sessionSecret?.length ?? 0) >= 32) && 'SESSION_SECRET (32 characters or more)',
    !URL.canParse(baseUrl ?? '') && 'BASE_URL',
  ].filter(Boolean);
}

// options.issuer and options.insecure exist for the tests only. They can't be
// set from the environment.
export function createAuth(options) {
  const { tenantId, clientId, clientSecret, sessionSecret, baseUrl } = options;
  const available = problems(options).length === 0;
  const router = express.Router();

  // The purpose is part of the signature, so one cookie can't pass as the other.
  const sign = (purpose, body) =>
    crypto.createHmac('sha256', sessionSecret).update(`${purpose}.${body}`).digest('base64url');

  function seal(purpose, data, ms) {
    const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + ms })).toString(
      'base64url',
    );
    return `${body}.${sign(purpose, body)}`;
  }

  function open(req, name) {
    const found = req.headers.cookie?.split('; ').find((c) => c.startsWith(`${name}=`));
    if (!available || !found) return null;
    const [body, mac] = found.slice(name.length + 1).split('.');
    const expected = sign(name, body);
    if (
      mac?.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))
    )
      return null;
    const data = JSON.parse(Buffer.from(body, 'base64url'));
    return data.exp > Date.now() ? data : null;
  }

  const cookie = (path) => ({
    httpOnly: true,
    sameSite: 'lax',
    secure: baseUrl.startsWith('https://'),
    path,
  });

  // Only a path on this site, so sign-in can't send people somewhere else.
  function localPath(value) {
    const base = new URL(baseUrl);
    try {
      const url = new URL(String(value || '/'), base);
      // A path starting "//" would be read by the browser as another site.
      const ours = url.origin === base.origin && !url.pathname.startsWith('//');
      return ours ? url : new URL('/', base);
    } catch {
      return new URL('/', base);
    }
  }

  function back(res, returnTo, problem) {
    const url = localPath(returnTo);
    url.searchParams.delete('signin');
    if (problem) url.searchParams.set('signin', problem);
    res.redirect(url.pathname + url.search);
  }

  let discovered;
  function discover() {
    discovered ??= oidc
      .discovery(
        new URL(options.issuer ?? `https://login.microsoftonline.com/${tenantId}/v2.0`),
        clientId,
        clientSecret,
        undefined,
        options.insecure ? { execute: [oidc.allowInsecureRequests] } : undefined,
      )
      .catch((err) => {
        discovered = undefined; // try again on the next sign-in
        throw err;
      });
    return discovered;
  }

  const redirectUri = () => new URL('/api/auth/callback', baseUrl).href;

  router.get('/me', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const session = open(req, SESSION);
    const signedIn = Boolean(session);
    const email = signedIn ? open(req, EMAIL)?.email : undefined;
    const moderator = signedIn && options.roles?.isModerator(session);
    const keyHolder = signedIn && options.roles?.isKeyHolder(session);
    res.json({
      available,
      ...(options.readOnly && { readOnly: true }),
      signedIn,
      ...(email && { email }),
      ...(moderator && { moderator: true }),
      ...(keyHolder && { keyHolder: true }),
    });
  });

  router.use('/auth', (req, res, next) =>
    available ? next() : res.status(503).json({ error: 'sign-in is not set up' }),
  );

  router.get('/auth/login', async (req, res) => {
    const returnTo = localPath(req.query.returnTo);
    try {
      const config = await discover();
      const flow = {
        state: oidc.randomState(),
        nonce: oidc.randomNonce(),
        verifier: oidc.randomPKCECodeVerifier(),
        returnTo: returnTo.pathname + returnTo.search,
      };
      const url = oidc.buildAuthorizationUrl(config, {
        redirect_uri: redirectUri(),
        scope: 'openid profile email',
        state: flow.state,
        nonce: flow.nonce,
        code_challenge: await oidc.calculatePKCECodeChallenge(flow.verifier),
        code_challenge_method: 'S256',
        // Always ask which account, which matters on a shared computer.
        prompt: 'select_account',
      });
      res.cookie(FLOW, seal(FLOW, flow, FLOW_MS), { ...cookie('/api/auth'), maxAge: FLOW_MS });
      res.redirect(url.href);
    } catch (err) {
      console.error('Sign-in could not start:', err.code ?? err.name);
      back(res, req.query.returnTo, 'failed');
    }
  });

  router.get('/auth/callback', async (req, res) => {
    const flow = open(req, FLOW);
    res.clearCookie(FLOW, cookie('/api/auth'));
    if (!flow) return back(res, '/', 'failed');
    try {
      const tokens = await oidc.authorizationCodeGrant(
        await discover(),
        new URL(req.originalUrl, baseUrl),
        {
          pkceCodeVerifier: flow.verifier,
          expectedState: flow.state,
          expectedNonce: flow.nonce,
          idTokenExpected: true,
        },
      );
      const claims = tokens.claims();
      const { tid, oid, iss, idp } = claims;
      // A guest invited into KMUTT's tenant has our tid, but signs in through
      // another provider (idp). Only KMUTT's own accounts may post.
      const refused =
        (tid?.toLowerCase() !== tenantId && 'tid') ||
        (!oid && 'oid') ||
        (idp && idp !== iss && 'idp');
      if (refused) {
        console.error('Sign-in refused by the check on:', refused); // the claim's name only
        return back(res, flow.returnTo, 'not-kmutt');
      }
      res.cookie(SESSION, seal(SESSION, { tid, oid }, SESSION_MS), {
        ...cookie('/'),
        maxAge: SESSION_MS,
      });
      // preferred_username is usually the address too, when email is missing.
      const email = [claims.email, claims.preferred_username].find(
        (v) => typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(v),
      );
      if (email) {
        res.cookie(EMAIL, seal(EMAIL, { email }, SESSION_MS), {
          ...cookie('/api/me'),
          maxAge: SESSION_MS,
        });
      } else {
        res.clearCookie(EMAIL, cookie('/api/me')); // not the last person's
      }
      back(res, flow.returnTo);
    } catch (err) {
      // Only the error's code: the details could name the account.
      console.error('Sign-in failed:', err.code ?? err.name);
      back(res, flow.returnTo, 'failed');
    }
  });

  router.post('/auth/logout', (req, res) => {
    res.clearCookie(SESSION, cookie('/'));
    res.clearCookie(EMAIL, cookie('/api/me'));
    res.status(204).end();
  });

  // For other routes that need the signed-in account (#15). Returns { tid, oid }
  // or null. Never log what it returns.
  router.sessionOf = (req) => {
    const session = open(req, SESSION);
    return session ? { tid: session.tid, oid: session.oid } : null;
  };

  return router;
}
