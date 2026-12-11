// Where to send someone after they sign in. The destination arrives in a link's query string
// (`/sign-in?next=/games/clue-master`), so it is untrusted: anyone can put anything in it, and a
// careless redirect to it would let a link on this site send people to a hostile one (an open
// redirect). Everything that redirects to a `next` value must pass it through safeNextPath.

export const DEFAULT_NEXT = "/account";

// A stand-in origin to parse against. A value that parses to any other origin is not a path here.
const ORIGIN = "http://localhost";
const MAX_LENGTH = 2048;

// Pages that must never be a destination: the backend proxy, and the auth pages themselves (a
// signed-in visitor is sent away from those, so pointing at one would loop).
const BLOCKED = ["/api", "/sign-in", "/sign-up", "/forgot-password", "/reset-password"];

function isBlocked(pathname: string): boolean {
  let decoded = pathname;
  try {
    // Routing decodes percent-escapes, so "/%61pi" reaches "/api".
    decoded = decodeURIComponent(pathname);
  } catch {
    return true;
  }
  const lower = decoded.toLowerCase();
  return BLOCKED.some((blocked) => lower === blocked || lower.startsWith(`${blocked}/`));
}

// The path to go to: the given one when it is a plain path on this site, otherwise `fallback`.
// The result is rebuilt from the parsed URL rather than being the input itself, and it always
// starts with a single "/", so it can only ever be a path on the current origin.
export function safeNextPath(
  raw: string | string[] | null | undefined,
  fallback: string = DEFAULT_NEXT,
): string {
  if (typeof raw !== "string" || raw.length > MAX_LENGTH) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;

  let url: URL;
  try {
    url = new URL(raw, ORIGIN);
  } catch {
    return fallback;
  }
  // Parsing drops tabs and newlines and reads "\" as "/", so "/\t/evil.com" becomes "//evil.com":
  // another origin, which this catches.
  if (url.origin !== ORIGIN) return fallback;

  const path = `${url.pathname}${url.search}${url.hash}`;
  // Dot segments are resolved by parsing, so "/.//evil.com" becomes "//evil.com".
  if (path.startsWith("//") || isBlocked(url.pathname)) return fallback;
  return path;
}

// `path` with `?next=<destination>` added, for a link to an auth page. Leaves it off when the
// destination is the default, or not safe.
export function withNext(path: string, next: string | null | undefined): string {
  const safe = safeNextPath(next);
  return safe === DEFAULT_NEXT ? path : `${path}?next=${encodeURIComponent(safe)}`;
}
