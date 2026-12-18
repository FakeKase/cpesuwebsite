// Runs the whole sign-in against a pretend Microsoft on this computer.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createAuth } from '../src/auth.js';
import { createRoles } from '../src/roles.js';

const tenantId = '11111111-2222-3333-4444-555555555555';
const listen = (app) =>
  new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

let issuer;
let microsoft;
let site;
let base;
let claims = {}; // what the pretend Microsoft says about the next person

before(async () => {
  let nonce;
  const fake = express();
  fake.get('/.well-known/openid-configuration', (req, res) =>
    res.json({
      issuer,
      authorization_endpoint: `${issuer}/authorize`,
      token_endpoint: `${issuer}/token`,
      response_types_supported: ['code'],
      id_token_signing_alg_values_supported: ['RS256'],
    }),
  );
  fake.get('/authorize', (req, res) => {
    nonce = req.query.nonce;
    const url = new URL(req.query.redirect_uri);
    url.searchParams.set('code', 'a-code');
    url.searchParams.set('state', req.query.state);
    res.redirect(url.href);
  });
  fake.post('/token', (req, res) => {
    const now = Math.floor(Date.now() / 1000);
    const idToken = [
      b64({ alg: 'RS256' }),
      b64({
        iss: issuer,
        aud: 'client',
        sub: 's',
        iat: now,
        exp: now + 60,
        nonce,
        tid: tenantId,
        oid: 'account-1',
        ...claims,
      }),
      'c2ln',
    ].join('.');
    res.json({ access_token: 'x', token_type: 'bearer', id_token: idToken });
  });
  microsoft = await listen(fake);
  issuer = `http://localhost:${microsoft.address().port}`;

  const app = express();
  site = await listen(app);
  base = `http://localhost:${site.address().port}`;
  app.use(
    '/api',
    createAuth({
      tenantId,
      clientId: 'client',
      clientSecret: 'secret',
      sessionSecret: 'x'.repeat(32),
      baseUrl: base,
      issuer,
      insecure: true,
    }),
  );
});

after(() => {
  microsoft.close();
  site.close();
});

const get = (url, cookie) => fetch(url, { redirect: 'manual', headers: cookie ? { cookie } : {} });
const cookies = (res) => res.headers.getSetCookie();
const pick = (res, name) =>
  cookies(res)
    .find((c) => c.startsWith(`${name}=`))
    ?.split(';')[0];
const me = async (cookie) => (await get(`${base}/api/me`, cookie)).json();

// Sign in as far as the callback, and return its response.
async function signIn(returnTo, change = (u) => u) {
  const login = await get(`${base}/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`);
  const atMicrosoft = await get(login.headers.get('location'));
  const callback = change(new URL(atMicrosoft.headers.get('location')));
  return get(callback.href, pick(login, 'cpesu_signin'));
}

test('asks Microsoft for an account, with PKCE and state', async () => {
  const res = await get(`${base}/api/auth/login`);
  const url = new URL(res.headers.get('location'));
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('prompt'), 'select_account');
  assert.equal(url.searchParams.get('redirect_uri'), `${base}/api/auth/callback`);
  assert.ok(url.searchParams.get('state'));
  assert.match(cookies(res)[0], /HttpOnly.*SameSite=Lax/i);
});

test('a KMUTT account signs in, returns to its page, and can sign out', async () => {
  claims = {};
  const res = await signIn('/reviews?q=1');
  assert.equal(res.headers.get('location'), '/reviews?q=1');
  const session = pick(res, 'cpesu_session');
  assert.deepEqual(await me(session), { available: true, signedIn: true });
  const out = await fetch(`${base}/api/auth/logout`, {
    method: 'POST',
    headers: { cookie: session },
  });
  assert.equal(out.status, 204);
  assert.equal(pick(out, 'cpesu_session'), 'cpesu_session=');
});

test('the session cookie holds only the tenant and account ids', async () => {
  claims = { name: 'Somebody', preferred_username: 'somebody@kmutt.ac.th' };
  const session = pick(await signIn('/'), 'cpesu_session');
  const body = JSON.parse(Buffer.from(session.split('=')[1].split('.')[0], 'base64url'));
  assert.deepEqual(Object.keys(body).sort(), ['exp', 'oid', 'tid']);
});

test('the email is only sent to /api/me, and goes at sign-out', async () => {
  claims = { preferred_username: 'somebody@mail.kmutt.ac.th' };
  const res = await signIn('/');
  assert.match(
    cookies(res).find((c) => c.startsWith('cpesu_email=')),
    /Path=\/api\/me;.*HttpOnly/,
  );
  const session = pick(res, 'cpesu_session');
  const both = `${session}; ${pick(res, 'cpesu_email')}`;
  assert.equal((await me(both)).email, 'somebody@mail.kmutt.ac.th');
  assert.equal((await me(pick(res, 'cpesu_email'))).email, undefined); // signed out
  const out = await fetch(`${base}/api/auth/logout`, {
    method: 'POST',
    headers: { cookie: session },
  });
  assert.equal(pick(out, 'cpesu_email'), 'cpesu_email=');

  claims = { email: 'first@kmutt.ac.th', preferred_username: 'other@kmutt.ac.th' };
  const again = await signIn('/');
  assert.equal((await me(`${session}; ${pick(again, 'cpesu_email')}`)).email, 'first@kmutt.ac.th');

  claims = { preferred_username: 'not an address' };
  assert.equal(pick(await signIn('/'), 'cpesu_email'), 'cpesu_email=');
});

test('another tenant and a guest account are refused', async () => {
  for (const other of [{ tid: 'other' }, { idp: 'https://sts.example/' }, { oid: undefined }]) {
    claims = other;
    const res = await signIn('/reviews');
    assert.equal(res.headers.get('location'), '/reviews?signin=not-kmutt');
    assert.equal(pick(res, 'cpesu_session'), undefined);
  }
});

test('cancelling, or a changed state, fails', async () => {
  claims = {};
  const cancelled = await signIn('/', (u) => {
    u.searchParams.delete('code');
    u.searchParams.set('error', 'access_denied');
    return u;
  });
  const forged = await signIn('/', (u) => {
    u.searchParams.set('state', 'forged');
    return u;
  });
  for (const res of [cancelled, forged]) {
    assert.equal(res.headers.get('location'), '/?signin=failed');
    assert.equal(pick(res, 'cpesu_session'), undefined);
  }
});

test('never returns to another site', async () => {
  claims = {};
  for (const bad of [
    'https://evil.example/x',
    '//evil.example/x',
    '/\\evil.example',
    '/.//evil.example',
    `${base}//evil.example`,
  ]) {
    assert.equal((await signIn(bad)).headers.get('location'), '/');
  }
});

test('an edited cookie is not signed in', async () => {
  claims = {};
  const session = pick(await signIn('/'), 'cpesu_session');
  const [, mac] = session.split('.');
  const forged = `cpesu_session=${b64({ tid: tenantId, oid: 'someone-else', exp: Date.now() + 1000 })}.${mac}`;
  assert.equal((await me(forged)).signedIn, false);
});

test('without settings, sign-in is off', async (t) => {
  const app = express();
  app.use('/api', createAuth({}));
  const server = await listen(app);
  t.after(() => server.close());
  const url = `http://localhost:${server.address().port}`;
  assert.deepEqual(await (await get(`${url}/api/me`)).json(), {
    available: false,
    signedIn: false,
  });
  assert.equal((await get(`${url}/api/auth/login`)).status, 503);
});

test('read-only shows on /api/me', async (t) => {
  const app = express();
  app.use('/api', createAuth({ readOnly: true }));
  const server = await listen(app);
  t.after(() => server.close());
  const url = `http://localhost:${server.address().port}`;
  assert.deepEqual(await (await get(`${url}/api/me`)).json(), {
    available: false,
    readOnly: true,
    signedIn: false,
  });
});

test('never returns to another site when Microsoft is unreachable', async (t) => {
  const app = express();
  const server = await listen(app);
  t.after(() => server.close());
  const url = `http://localhost:${server.address().port}`;
  app.use(
    '/api',
    createAuth({
      tenantId,
      clientId: 'client',
      clientSecret: 'secret',
      sessionSecret: 'x'.repeat(32),
      baseUrl: url,
      issuer: 'http://localhost:1',
      insecure: true,
    }),
  );
  for (const bad of ['/.//evil.example', `${url}//evil.example`, '//evil.example']) {
    const res = await get(`${url}/api/auth/login?returnTo=${encodeURIComponent(bad)}`);
    assert.equal(res.headers.get('location'), '/?signin=failed');
  }
});

test('/api/me exposes moderator and keyHolder flags only to configured oids', async (t) => {
  const roles = createRoles({ MODERATOR_OIDS: 'account-1', KEY_HOLDER_OIDS: 'key-2' });
  const app = express();
  const server = await listen(app);
  t.after(() => server.close());
  const url = `http://localhost:${server.address().port}`;
  app.use(
    '/api',
    createAuth({
      tenantId,
      clientId: 'client',
      clientSecret: 'secret',
      sessionSecret: 'x'.repeat(32),
      baseUrl: url,
      issuer,
      insecure: true,
      roles,
    }),
  );

  claims = { oid: 'ordinary-user' };
  const ordinary = pick(
    await (async () => {
      const login = await get(`${url}/api/auth/login?returnTo=/`);
      const atMs = await get(login.headers.get('location'));
      return get(atMs.headers.get('location'), pick(login, 'cpesu_signin'));
    })(),
    'cpesu_session',
  );
  assert.deepEqual(await me(ordinary), { available: true, signedIn: true });

  claims = { oid: 'account-1' };
  const modCookie = pick(
    await (async () => {
      const login = await get(`${url}/api/auth/login?returnTo=/`);
      const atMs = await get(login.headers.get('location'));
      return get(atMs.headers.get('location'), pick(login, 'cpesu_signin'));
    })(),
    'cpesu_session',
  );
  assert.deepEqual(await (await get(`${url}/api/me`, modCookie)).json(), {
    available: true,
    signedIn: true,
    moderator: true,
  });

  claims = { oid: 'key-2' };
  const keyCookie = pick(
    await (async () => {
      const login = await get(`${url}/api/auth/login?returnTo=/`);
      const atMs = await get(login.headers.get('location'));
      return get(atMs.headers.get('location'), pick(login, 'cpesu_signin'));
    })(),
    'cpesu_session',
  );
  assert.deepEqual(await (await get(`${url}/api/me`, keyCookie)).json(), {
    available: true,
    signedIn: true,
    keyHolder: true,
  });
});
