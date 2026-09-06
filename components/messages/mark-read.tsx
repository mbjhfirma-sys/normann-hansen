"use client";

import { useEffect, useRef } from "react";

/**
 * Fires `action` once when mounted (and again if remounted via a changed
 * `key`, e.g. the caller keys this by the active thread). Renders nothing.
 *
 * No router.refresh() here: `action` (markThreadReadAction) already calls
 * revalidatePath("/beskeder") server-side, and the Link navigation that
 * mounts this component is itself an in-flight fetch of that same route -
 * it picks up the invalidation on its own. An explicit router.refresh()
 * call used to sit in a `.then()` here to update the sidebar's unread
 * badge, but calling it outside any React transition raced the pending
 * Link navigation and intermittently snapped the URL and thread content
 * back to the previous conversation (observed via Playwright - every
 * conversation click had a chance to revert to the broadcast view).
 */
export function MarkRead({ action }: { action: () => Promise<void> }) {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    action();
  }, [action]);

  return null;
}
