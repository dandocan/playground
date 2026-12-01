// Pure helpers for the release workflow, kept separate so they can be unit-tested.

const VERCEL_CONTEXT = "Vercel";

// Commit statuses are returned newest first, but sort anyway so the order never matters.
export function latestVercelStatus(statuses) {
  return statuses
    .filter((status) => status.context === VERCEL_CONTEXT)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
}

// The commit being released may already carry a "Vercel" status from an earlier deployment of
// the same commit (for example the preview of main), so a success only counts once the status
// points at a different deployment than the one seen before the push.
export function deploymentProgress(status, previousTargetUrl) {
  if (!status || status.target_url === previousTargetUrl) return "waiting";
  if (status.state === "success") return "success";
  if (status.state === "failure" || status.state === "error") return "failed";
  return "waiting";
}
