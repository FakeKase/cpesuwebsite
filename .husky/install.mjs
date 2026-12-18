// Sets up the git hooks on npm install. Skipped in CI and production, and in
// the Docker image, which installs one workspace's packages and not husky.
if (process.env.NODE_ENV === 'production' || process.env.CI === 'true') process.exit(0);
const husky = await import('husky').catch(() => null);
if (husky) console.log(husky.default());
