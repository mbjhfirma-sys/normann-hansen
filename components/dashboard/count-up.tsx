"use client";

import { useEffect, useState } from "react";

export function CountUp({ value, durationMs = 600 }: { value: number; durationMs?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setCount(value);
      return;
    }

    const step = Math.max(1, Math.round(value / 20));
    const intervalMs = Math.max(16, Math.round(durationMs / 20));
    const interval = setInterval(() => {
      setCount((c) => {
        const next = c + step;
        if (next >= value) {
          clearInterval(interval);
          return value;
        }
        return next;
      });
    }, intervalMs);

    return () => clearInterval(interval);
  }, [value, durationMs]);

  return <span>{count}</span>;
}
