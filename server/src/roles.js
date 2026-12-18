// Moderator and key holder role checks (#17, MP-4, MP-5).
// Reads Microsoft Entra object IDs (oid) from MODERATOR_OIDS and KEY_HOLDER_OIDS.

export function parseOidList(value) {
  return new Set(
    String(value ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function createRoles(env = process.env) {
  const moderators = parseOidList(env.MODERATOR_OIDS);
  const keyHolders = parseOidList(env.KEY_HOLDER_OIDS);

  const oidOf = (account) =>
    typeof account?.oid === 'string' ? account.oid.trim().toLowerCase() : '';

  return {
    moderatorCount: moderators.size,
    keyHolderCount: keyHolders.size,
    isModerator(account) {
      const oid = oidOf(account);
      return Boolean(oid) && moderators.has(oid);
    },
    isKeyHolder(account) {
      const oid = oidOf(account);
      return Boolean(oid) && keyHolders.has(oid);
    },
    isStaff(account) {
      return this.isModerator(account) || this.isKeyHolder(account);
    },
  };
}
