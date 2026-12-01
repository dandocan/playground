import { deploymentProgress, latestVercelStatus } from "./release-lib.mjs";

// Usage:
//   wait-for-vercel.mjs current <owner/repo> <sha>
//       Prints the target URL of the newest Vercel status on the commit (empty if none).
//   wait-for-vercel.mjs wait <owner/repo> <sha> <previous-target-url>
//       Waits until a different Vercel deployment of the commit succeeds. Exits 1 if it
//       fails or the wait times out (WAIT_TIMEOUT_SECONDS, default 900).
// Reads the GitHub token from GITHUB_TOKEN.
const [mode, repository, sha, previousTargetUrl = ""] = process.argv.slice(2);
const token = process.env.GITHUB_TOKEN;
const timeoutMs = Number(process.env.WAIT_TIMEOUT_SECONDS ?? 900) * 1000;
const intervalMs = Number(process.env.POLL_INTERVAL_SECONDS ?? 10) * 1000;

if (!["current", "wait"].includes(mode) || !repository || !sha || !token) {
  console.error("Usage: wait-for-vercel.mjs <current|wait> <owner/repo> <sha> [previous-target-url] (needs GITHUB_TOKEN)");
  process.exit(2);
}

async function fetchStatus() {
  const response = await fetch(
    `https://api.github.com/repos/${repository}/commits/${sha}/statuses?per_page=100`,
    { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" } },
  );
  if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
  return latestVercelStatus(await response.json());
}

if (mode === "current") {
  console.log((await fetchStatus())?.target_url ?? "");
  process.exit(0);
}

const deadline = Date.now() + timeoutMs;
let lastReported = "";
while (Date.now() < deadline) {
  const status = await fetchStatus();
  const progress = deploymentProgress(status, previousTargetUrl);
  const line = `${progress} (${status?.state ?? "no status yet"}: ${status?.description ?? ""})`;
  if (line !== lastReported) console.log(line);
  lastReported = line;
  if (progress === "success") {
    console.log(`Deployment ready: ${status.target_url}`);
    process.exit(0);
  }
  if (progress === "failed") {
    console.error(`Deployment did not succeed: ${status.target_url}`);
    process.exit(1);
  }
  await new Promise((resolve) => setTimeout(resolve, intervalMs));
}
console.error("Timed out waiting for the Vercel deployment.");
process.exit(1);
