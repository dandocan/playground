import assert from "node:assert/strict";
import test from "node:test";
import { deploymentProgress, latestVercelStatus } from "./release-lib.mjs";

const status = (over) => ({
  context: "Vercel",
  state: "success",
  target_url: "https://vercel.com/team/project/new",
  created_at: "2026-12-01T10:00:00Z",
  ...over,
});

test("latestVercelStatus", async (t) => {
  await t.test("picks the newest Vercel status and ignores other contexts", () => {
    const newest = status({ target_url: "newest", created_at: "2026-12-01T12:00:00Z" });
    const statuses = [
      status({ target_url: "older", created_at: "2026-12-01T09:00:00Z" }),
      newest,
      status({ context: "Vercel Preview Comments", created_at: "2026-12-01T13:00:00Z" }),
    ];

    assert.equal(latestVercelStatus(statuses), newest);
  });

  await t.test("returns undefined when there is no Vercel status", () => {
    assert.equal(latestVercelStatus([status({ context: "ci/other" })]), undefined);
    assert.equal(latestVercelStatus([]), undefined);
  });
});

test("deploymentProgress", async (t) => {
  await t.test("keeps waiting while no status exists", () => {
    assert.equal(deploymentProgress(undefined, "old"), "waiting");
  });

  await t.test("does not count the earlier deployment's success", () => {
    const old = status({ target_url: "old", state: "success" });
    assert.equal(deploymentProgress(old, "old"), "waiting");
  });

  await t.test("waits while the new deployment is pending", () => {
    assert.equal(deploymentProgress(status({ state: "pending" }), "old"), "waiting");
  });

  await t.test("succeeds once a different deployment succeeds", () => {
    assert.equal(deploymentProgress(status({ state: "success" }), "old"), "success");
  });

  await t.test("fails when the new deployment fails or errors", () => {
    assert.equal(deploymentProgress(status({ state: "failure" }), "old"), "failed");
    assert.equal(deploymentProgress(status({ state: "error" }), "old"), "failed");
  });

  await t.test("treats any status as new when there was no previous deployment", () => {
    assert.equal(deploymentProgress(status({ state: "success" }), ""), "success");
  });
});
