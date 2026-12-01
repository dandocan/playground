// Usage: release-smoke.mjs <base-url>
// Checks the public behavior of a deployment that the release must not break.
const baseUrl = process.argv[2]?.replace(/\/+$/, "");
if (!baseUrl) {
  console.error("Usage: release-smoke.mjs <base-url>");
  process.exit(2);
}

const attempts = Number(process.env.SMOKE_ATTEMPTS ?? 6);
const delayMs = Number(process.env.SMOKE_DELAY_SECONDS ?? 10) * 1000;

const checks = [
  {
    name: "API is public (GET /api)",
    path: "/api",
    ok: (response, body) => response.status === 200 && body.trim() === "Hello World!",
  },
  {
    name: "Auth handler responds (GET /api/auth/ok)",
    path: "/api/auth/ok",
    ok: (response, body) => response.status === 200 && JSON.parse(body).ok === true,
  },
  {
    name: "API requires a session (GET /api/me -> 401)",
    path: "/api/me",
    ok: (response) => response.status === 401,
  },
  {
    name: "Sign-in page renders (GET /sign-in)",
    path: "/sign-in",
    ok: (response, body) => response.status === 200 && body.includes("Sign in"),
  },
  {
    name: "Protected page redirects (GET /account -> /sign-in)",
    path: "/account",
    ok: (response) => response.status === 307 && response.headers.get("location") === "/sign-in",
  },
];

async function run(check) {
  const response = await fetch(`${baseUrl}${check.path}`, { redirect: "manual" });
  const body = await response.text();
  return check.ok(response, body);
}

let failed = 0;
for (const check of checks) {
  let passed = false;
  let detail = "";
  // The new deployment can take a moment to be served on the domain.
  for (let attempt = 1; attempt <= attempts && !passed; attempt++) {
    try {
      passed = await run(check);
      detail = passed ? "" : "unexpected response";
    } catch (error) {
      detail = error.message;
    }
    if (!passed && attempt < attempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  console.log(`${passed ? "PASS" : "FAIL"}  ${check.name}${detail ? ` (${detail})` : ""}`);
  if (!passed) failed++;
}
process.exit(failed ? 1 : 0);
