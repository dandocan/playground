const PRODUCTION_BRANCH = /^(production|prod|main)$/i;

// Returns the reason a reset must not run, or null when it is allowed.
// Local runs are limited to non-production Neon branches; production resets only run
// from GitHub Actions, where the workflow adds its own confirmation and approval.
export function resetBlocker({ env, yes }) {
  if (!env.DATABASE_URL_UNPOOLED) {
    return "DATABASE_URL_UNPOOLED is not set.";
  }
  if (env.GITHUB_ACTIONS === "true") {
    return yes ? null : "Pass --yes when running in GitHub Actions.";
  }
  const branch = env.NEON_BRANCH;
  if (!branch) {
    return "NEON_BRANCH is not set, so the target database is unknown. Set NEON_BRANCH=dev in .env.local.";
  }
  if (PRODUCTION_BRANCH.test(branch) || env.VERCEL_ENV === "production") {
    return "Refusing to reset production from a local machine. Run the 'Database reset (production)' GitHub workflow instead.";
  }
  return null;
}
