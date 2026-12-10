"use client";

import { useEffect, useState } from "react";

// The value as it was `delay` milliseconds ago without changing: it follows `value` only once
// `value` has stopped changing. The first render returns `value` itself.
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
