import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Countdown, RETRY_SECONDS } from "./countdown";

const TARGET = "2026-12-11T00:00:00.000Z";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const tick = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));

describe("Countdown", () => {
  it("counts down to the next puzzle", () => {
    vi.setSystemTime(new Date("2026-12-10T16:54:51.000Z"));
    render(<Countdown target={TARGET} onReached={vi.fn()} />);
    expect(screen.getByText("Next puzzle in 07:05:09")).toBeInTheDocument();

    tick(1);

    expect(screen.getByText("Next puzzle in 07:05:08")).toBeInTheDocument();
  });

  it("asks for the new puzzle when time is up, and not before", () => {
    vi.setSystemTime(new Date("2026-12-10T23:59:57.000Z"));
    const onReached = vi.fn();
    render(<Countdown target={TARGET} onReached={onReached} />);

    tick(2);
    expect(onReached).not.toHaveBeenCalled();

    tick(1);
    expect(onReached).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Checking for the new puzzle…")).toBeInTheDocument();
  });

  it("keeps asking at intervals while the new puzzle is not there", () => {
    vi.setSystemTime(new Date("2026-12-10T23:59:59.000Z"));
    const onReached = vi.fn();
    render(<Countdown target={TARGET} onReached={onReached} />);

    tick(1);
    tick(RETRY_SECONDS - 1);
    expect(onReached).toHaveBeenCalledTimes(1);

    tick(1);
    expect(onReached).toHaveBeenCalledTimes(2);
  });

  it("calls the latest callback without restarting its clock", () => {
    vi.setSystemTime(new Date("2026-12-10T23:59:59.000Z"));
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Countdown target={TARGET} onReached={first} />);

    rerender(<Countdown target={TARGET} onReached={second} />);
    tick(1);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("stops when it is removed", () => {
    vi.setSystemTime(new Date("2026-12-10T23:59:59.000Z"));
    const onReached = vi.fn();
    const { unmount } = render(<Countdown target={TARGET} onReached={onReached} />);

    unmount();
    tick(60);

    expect(onReached).not.toHaveBeenCalled();
  });
});
