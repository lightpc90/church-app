"use client";

import { useEffect, useState } from "react";

/**
 * The current time, refreshed every 15 seconds. Desk laptops stay open for hours, so the
 * Sunday/6:30 AM rules have to switch on and off without anyone reloading the page.
 * The server still makes the real decision on every check-in.
 */
export function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
