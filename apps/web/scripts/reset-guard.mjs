const PRODUCTION_BRANCH = /^(production|prod|main)$/i;

// Tables a data reset keeps: the migration ledger (clearing it would make the migrations run
// again on tables that already exist) and the game catalogue, which is slow to import again.
// A schema reset (--drop) removes them too and the follow-up migration recreates the tables.
export const PRESERVED_TABLES = ["schema_migrations", "game"];

export function tablesToClear(tables) {
  return tables.filter((table) => !PRESERVED_TABLES.includes(table));
}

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
