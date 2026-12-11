import { describe, expect, it } from "vitest";
import { DEFAULT_NEXT, safeNextPath, withNext } from "./auth-redirect";

describe("safeNextPath", () => {
  it.each([
    ["/games/clue-master", "/games/clue-master"],
    ["/account", "/account"],
    ["/games/clue-master?x=1#top", "/games/clue-master?x=1#top"],
    ["/", "/"],
    ["/a b", "/a%20b"],
    ["/games/./clue-master", "/games/clue-master"],
    ["/%2F/evil.com", "/%2F/evil.com"],
    // Odd, but still only a path on this site: a path segment is never a host.
    ["/@evil.com", "/@evil.com"],
    ["/ /evil.com", "/%20/evil.com"],
    ["/\u0000/evil.com", "/%00/evil.com"],
    ["/games/../../evil.com", "/evil.com"],
  ])("keeps the path on this site: %j", (raw, expected) => {
    expect(safeNextPath(raw)).toBe(expected);
  });

  it.each([
    "//evil.com",
    "//evil.com/games",
    "///evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "\\/evil.com",
    "https://evil.com",
    "http://evil.com/games",
    "HTTPS://EVIL.COM",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "evil.com",
    "games/clue-master",
    "",
    " /games",
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    "/.//evil.com",
    "/games/..//evil.com",
  ])("falls back for a hostile or malformed value: %j", (raw) => {
    expect(safeNextPath(raw)).toBe(DEFAULT_NEXT);
  });

  it.each([null, undefined, ["/games", "/account"], [] as string[]])(
    "falls back when there is not exactly one string: %j",
    (raw) => {
      expect(safeNextPath(raw)).toBe(DEFAULT_NEXT);
    },
  );

  it.each([
    "/api",
    "/api/auth/sign-out",
    "/API/auth/sign-out",
    "/%61pi/auth/sign-out",
    "/games/../api/games",
    "/sign-in",
    "/sign-in?next=/games",
    "/Sign-In",
    "/sign-up/anything",
    "/forgot-password",
    "/reset-password?token=x",
    "/%zz",
  ])("falls back for a page that must not be a destination: %j", (raw) => {
    expect(safeNextPath(raw)).toBe(DEFAULT_NEXT);
  });

  it("falls back for a very long value", () => {
    expect(safeNextPath(`/${"a".repeat(3000)}`)).toBe(DEFAULT_NEXT);
  });

  it("uses the fallback it is given", () => {
    expect(safeNextPath("//evil.com", "/games")).toBe("/games");
  });

  it("never returns anything but a single-slash path on this origin, whatever it is given", () => {
    const pieces = ["/", "\\", "\t", "\n", ".", "..", "%2f", "%5c", "a", ":", "@", "?", "#", " "];
    const base = "http://localhost";
    let checked = 0;
    const visit = (prefix: string, depth: number) => {
      const out = safeNextPath(prefix);
      expect(out.startsWith("/")).toBe(true);
      expect(out.startsWith("//")).toBe(false);
      expect(new URL(out, base).origin).toBe(base);
      checked += 1;
      if (depth === 0) return;
      for (const piece of pieces) visit(prefix + piece, depth - 1);
    };
    for (const first of pieces) visit(first, 3);

    expect(checked).toBeGreaterThan(10000);
  });
});

describe("withNext", () => {
  it("adds the destination, encoded", () => {
    expect(withNext("/sign-in", "/games/clue-master")).toBe("/sign-in?next=%2Fgames%2Fclue-master");
    expect(withNext("/sign-up", "/games/clue-master?x=1")).toBe(
      "/sign-up?next=%2Fgames%2Fclue-master%3Fx%3D1",
    );
  });

  it("leaves it off for the default, and for anything that is not safe", () => {
    expect(withNext("/sign-in", DEFAULT_NEXT)).toBe("/sign-in");
    expect(withNext("/sign-in", null)).toBe("/sign-in");
    expect(withNext("/sign-in", "//evil.com")).toBe("/sign-in");
    expect(withNext("/sign-in", "https://evil.com")).toBe("/sign-in");
  });
});
