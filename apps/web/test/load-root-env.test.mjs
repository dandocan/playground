import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { loadRootEnv } from "../scripts/load-root-env.mjs";

test("loadRootEnv", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "root-env-"));
  const names = ["ROOT_ENV_TEST_NEW", "ROOT_ENV_TEST_EXISTING"];
  t.after(async () => {
    for (const name of names) delete process.env[name];
    await rm(dir, { recursive: true, force: true });
  });

  await t.test("fills variables that are not set and keeps the ones that are", async () => {
    const file = join(dir, ".env.local");
    await writeFile(file, "ROOT_ENV_TEST_NEW=from-file\nROOT_ENV_TEST_EXISTING=from-file\n");
    process.env.ROOT_ENV_TEST_EXISTING = "already-set";

    loadRootEnv(file);

    assert.equal(process.env.ROOT_ENV_TEST_NEW, "from-file");
    assert.equal(process.env.ROOT_ENV_TEST_EXISTING, "already-set");
  });

  await t.test("ignores a missing file", () => {
    assert.doesNotThrow(() => loadRootEnv(join(dir, "does-not-exist.env")));
  });

  await t.test("does not hide other read errors", () => {
    assert.throws(() => loadRootEnv(dir));
  });
});
