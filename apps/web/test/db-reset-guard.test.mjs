import assert from "node:assert/strict";
import test from "node:test";
import { resetBlocker, tablesToClear } from "../scripts/reset-guard.mjs";

const url = "postgresql://user:pass@host/db";

test("resetBlocker", async (t) => {
  await t.test("requires a target database", () => {
    assert.match(resetBlocker({ env: { NEON_BRANCH: "dev" }, yes: true }), /DATABASE_URL_UNPOOLED/);
  });

  await t.test("allows a local reset of a non-production branch", () => {
    assert.equal(resetBlocker({ env: { DATABASE_URL_UNPOOLED: url, NEON_BRANCH: "dev" }, yes: false }), null);
  });

  await t.test("refuses local resets when the branch is unknown", () => {
    assert.match(resetBlocker({ env: { DATABASE_URL_UNPOOLED: url }, yes: true }), /NEON_BRANCH is not set/);
  });

  await t.test("refuses local resets of production branches", () => {
    for (const branch of ["production", "Production", "prod", "main"]) {
      assert.match(
        resetBlocker({ env: { DATABASE_URL_UNPOOLED: url, NEON_BRANCH: branch }, yes: true }),
        /Refusing to reset production/,
      );
    }
  });

  await t.test("refuses local resets under the Vercel production environment", () => {
    const env = { DATABASE_URL_UNPOOLED: url, NEON_BRANCH: "dev", VERCEL_ENV: "production" };
    assert.match(resetBlocker({ env, yes: true }), /Refusing to reset production/);
  });

  await t.test("requires --yes in GitHub Actions, where production resets are allowed", () => {
    const env = { DATABASE_URL_UNPOOLED: url, GITHUB_ACTIONS: "true" };
    assert.match(resetBlocker({ env, yes: false }), /--yes/);
    assert.equal(resetBlocker({ env, yes: true }), null);
  });
});

test("tablesToClear keeps the migration ledger and the game catalogue", () => {
  const tables = ["attempt", "game", "guess", "puzzle", "schema_migrations", "session", "user"];
  assert.deepEqual(tablesToClear(tables), ["attempt", "guess", "puzzle", "session", "user"]);
  assert.deepEqual(tablesToClear(["game", "schema_migrations"]), []);
});
