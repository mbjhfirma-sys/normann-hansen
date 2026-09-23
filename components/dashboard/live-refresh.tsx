"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export const REFRESH_INTERVAL_MS = 30_000;

/**
 * Backs the "Opdateres live" badge on Live aktivitet with real behavior:
 * re-runs the dashboard's server components on an interval via
 * router.refresh(), rather than leaving the page static until the next
 * manual navigation. Paused while the tab is hidden so an idle background
 * tab doesn't keep polling the server, and catches up with an immediate
 * refresh the moment the tab becomes visible again rather than leaving it
 * stale for up to REFRESH_INTERVAL_MS.
 */
export function LiveRefresh() {
  const router = useRouter();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    function start() {
      if (intervalRef.current) return;
      intervalRef.current = setInterval(() => {
        router.refresh();
      }, REFRESH_INTERVAL_MS);
    }
    function stop() {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        router.refresh();
        start();
      } else {
        stop();
      }
    }

    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [router]);

  return null;
}
