export type TimeLeft = {
  totalSeconds: number;
  hours: number;
  minutes: number;
  seconds: number;
};

// Whole seconds from `now` (milliseconds since the epoch) until the ISO time `target`, never
// negative. An unreadable target counts as already passed, so the page asks the server for the
// current state instead of counting down to nothing.
export function timeLeft(target: string, now: number): TimeLeft {
  const end = Date.parse(target);
  const totalSeconds = Number.isNaN(end) ? 0 : Math.max(0, Math.ceil((end - now) / 1000));
  return {
    totalSeconds,
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

const pad = (value: number) => String(value).padStart(2, "0");

// "07:05:09": always hours, minutes and seconds, so the width does not jump while it ticks.
export function formatCountdown({ hours, minutes, seconds }: TimeLeft): string {
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
