"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Pusher from "pusher-js";

const CHANNEL_NAME = "app-updates";
const EVENT_NAME = "changed";
const COALESCE_MS = 300;

/**
 * Subscribes to the shared Pusher channel and re-runs the current route's
 * server components (via router.refresh()) whenever anyone else's mutation
 * fires a "changed" event - replaces the old interval-based LiveRefresh.
 * Paused while the tab is hidden so a backgrounded tab doesn't do useless
 * work, and catches up with one immediate refresh the moment the tab
 * becomes visible again. Events arriving within COALESCE_MS of each other
 * collapse into a single refresh so a burst of mutations (e.g. approving
 * several time entries at once) doesn't cause a flurry of refreshes on
 * every other open tab.
 */
export function LiveUpdates() {
  const router = useRouter();
  const visibleRef = useRef(true);
  const coalesceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) {
      console.warn("LiveUpdates: NEXT_PUBLIC_PUSHER_KEY/CLUSTER not set - live updates disabled");
      return;
    }

    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(CHANNEL_NAME);

    function scheduleRefresh() {
      if (!visibleRef.current || coalesceTimer.current) return;
      coalesceTimer.current = setTimeout(() => {
        coalesceTimer.current = null;
        router.refresh();
      }, COALESCE_MS);
    }

    channel.bind(EVENT_NAME, scheduleRefresh);

    function handleVisibilityChange() {
      const wasHidden = !visibleRef.current;
      visibleRef.current = document.visibilityState === "visible";
      if (visibleRef.current && wasHidden) {
        router.refresh();
      }
    }

    visibleRef.current = document.visibilityState === "visible";
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (coalesceTimer.current) clearTimeout(coalesceTimer.current);
      channel.unbind(EVENT_NAME, scheduleRefresh);
      pusher.unsubscribe(CHANNEL_NAME);
      pusher.disconnect();
    };
  }, [router]);

  return null;
}
