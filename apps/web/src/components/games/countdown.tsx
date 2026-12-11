"use client";

import { useEffect, useRef, useState } from "react";
import { formatCountdown, timeLeft } from "@/lib/games/countdown";

// While the new puzzle is still not there (the browser's clock can be ahead of the server's), ask
// again this often.
export const RETRY_SECONDS = 15;

type CountdownProps = {
  // ISO time of the next puzzle.
  target: string;
  // Called when the time is up, and again every RETRY_SECONDS until this is unmounted: the page
  // asks the server for the new puzzle, which replaces this one.
  onReached: () => void;
};

export function Countdown({ target, onReached }: CountdownProps) {
  const [now, setNow] = useState(() => Date.now());
  const latest = useRef(onReached);
  useEffect(() => {
    latest.current = onReached;
  });

  useEffect(() => {
    let secondsAtZero = 0;
    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (timeLeft(target, current).totalSeconds > 0) return;
      if (secondsAtZero % RETRY_SECONDS === 0) latest.current();
      secondsAtZero += 1;
    }, 1000);
    return () => clearInterval(id);
  }, [target]);

  const left = timeLeft(target, now);
  return (
    <p className="text-sm text-muted-foreground">
      {left.totalSeconds > 0
        ? `Next puzzle in ${formatCountdown(left)}`
        : "Checking for the new puzzle…"}
    </p>
  );
}
