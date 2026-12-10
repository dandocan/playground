import { describe, expect, it } from "vitest";
import { formatCountdown, timeLeft } from "./countdown";
import { findGame, games } from "./registry";

const target = "2026-12-11T00:00:00.000Z";
const at = (iso: string) => Date.parse(iso);

describe("timeLeft", () => {
  it("splits the time left into hours, minutes and seconds", () => {
    expect(timeLeft(target, at("2026-12-10T16:54:51.000Z"))).toEqual({
      totalSeconds: 7 * 3600 + 5 * 60 + 9,
      hours: 7,
      minutes: 5,
      seconds: 9,
    });
  });

  it("rounds a partial second up, so it never shows 00:00:00 before the time", () => {
    expect(timeLeft(target, at("2026-12-10T23:59:59.400Z")).totalSeconds).toBe(1);
    expect(timeLeft(target, at("2026-12-10T23:59:59.999Z")).totalSeconds).toBe(1);
  });

  it("is zero at the target and afterwards, never negative", () => {
    expect(timeLeft(target, at(target)).totalSeconds).toBe(0);
    expect(timeLeft(target, at("2026-12-11T00:00:05.000Z")).totalSeconds).toBe(0);
  });

  it("counts a whole day as 24 hours", () => {
    expect(timeLeft(target, at("2026-12-10T00:00:00.000Z"))).toMatchObject({
      hours: 24,
      minutes: 0,
      seconds: 0,
    });
  });

  it("treats an unreadable target as already passed", () => {
    expect(timeLeft("soon", Date.now()).totalSeconds).toBe(0);
    expect(timeLeft("", Date.now()).totalSeconds).toBe(0);
  });
});

describe("formatCountdown", () => {
  it("pads every part to two digits", () => {
    expect(formatCountdown({ totalSeconds: 0, hours: 7, minutes: 5, seconds: 9 })).toBe("07:05:09");
    expect(formatCountdown({ totalSeconds: 0, hours: 0, minutes: 0, seconds: 0 })).toBe("00:00:00");
    expect(formatCountdown({ totalSeconds: 0, hours: 23, minutes: 59, seconds: 59 })).toBe(
      "23:59:59",
    );
  });
});

describe("games registry", () => {
  it("lists Clue Master with a link to its page", () => {
    expect(findGame("clue-master")).toMatchObject({
      title: "Clue Master",
      href: "/games/clue-master",
    });
  });

  it("has unique slugs, and every link is a path on this site", () => {
    expect(new Set(games.map((game) => game.slug)).size).toBe(games.length);
    for (const game of games) {
      expect(game.href).toBe(`/games/${game.slug}`);
      expect(game.title).not.toBe("");
      expect(game.description).not.toBe("");
    }
  });

  it("finds nothing for an unknown game", () => {
    expect(findGame("nope")).toBeUndefined();
  });
});
