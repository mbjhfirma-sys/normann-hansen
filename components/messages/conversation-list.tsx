"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { formatRelativeCopenhagen } from "@/lib/time";
import type { ConversationSummary } from "@/lib/data/messages";

type FilterTab = "all" | "unread" | "direct" | "broadcast";

const FILTERS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "Alle" },
  { key: "unread", label: "Ulæst" },
  { key: "direct", label: "Direkte" },
  { key: "broadcast", label: "Fælles" },
];

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function UnreadMarker({ unread }: { unread: boolean }) {
  return unread ? (
    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-label="Ulæste beskeder" />
  ) : (
    <span className="w-1.5 shrink-0" />
  );
}

function rowClasses(active: boolean) {
  return active
    ? "relative z-10 flex items-center gap-2.5 px-3 py-2.5 mx-1.5 rounded-[10px]"
    : "relative z-10 flex items-center gap-2.5 px-3 py-2.5 mx-1.5 rounded-[10px] hover:bg-surface-container-low transition-colors";
}

export function ConversationList({
  conversations,
  activeUserId,
  broadcastUnreadCount,
  directUnreadByUserId,
  hideOnMobile = false,
}: {
  conversations: ConversationSummary[];
  activeUserId: number | null;
  broadcastUnreadCount: number;
  directUnreadByUserId: Record<number, number>;
  hideOnMobile?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterTab>("all");

  const listRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const container = listRef.current;
    const pill = pillRef.current;
    if (!container || !pill) return;
    const activeEl = container.querySelector<HTMLElement>('[aria-current="true"]');
    if (!activeEl) {
      pill.style.opacity = "0";
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    pill.style.transform = `translateY(${activeRect.top - containerRect.top + container.scrollTop}px)`;
    pill.style.height = `${activeRect.height}px`;
    pill.style.opacity = "1";
  });

  const totalUnread = broadcastUnreadCount + Object.values(directUnreadByUserId).reduce((sum, n) => sum + n, 0);
  const searchLower = search.trim().toLowerCase();

  const showBroadcast =
    filter !== "direct" &&
    (filter !== "unread" || broadcastUnreadCount > 0) &&
    (!searchLower || "alle medarbejdere".includes(searchLower));

  const filteredConversations = conversations.filter((c) => {
    if (filter === "broadcast") return false;
    if (filter === "unread" && (directUnreadByUserId[c.userId] ?? 0) === 0) return false;
    if (searchLower && !c.name.toLowerCase().includes(searchLower)) return false;
    return true;
  });

  const nothingToShow = !showBroadcast && filteredConversations.length === 0;

  return (
    <div
      className={`${hideOnMobile ? "hidden lg:flex" : "flex"} w-full lg:w-[380px] shrink-0 border-r border-surface-variant flex-col overflow-hidden`}
    >
      {/* suppressHydrationWarning: password-manager extensions (e.g. Proton
          Pass) inject data-protonpass-form etc. onto divs wrapping an
          <input> after the server HTML lands, which otherwise trips a
          hydration-mismatch warning for an attribute React never rendered -
          see https://react.dev/link/hydration-mismatch */}
      <div className="p-3 border-b border-surface-variant flex flex-col gap-2.5" suppressHydrationWarning>
        <div className="flex items-center gap-2 px-3 py-2 rounded-[10px] bg-surface-container-low">
          <span className="material-symbols-outlined text-[16px] text-on-surface-variant">search</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Søg i beskeder"
            className="flex-1 bg-transparent outline-none font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {FILTERS.map((f) => {
            if (f.key === "unread" && totalUnread === 0) return null;
            const isActive = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={
                  isActive
                    ? "px-3 py-1.5 rounded-full bg-on-surface text-surface font-label-md text-label-md font-semibold transition-colors"
                    : "px-3 py-1.5 rounded-full border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold transition-colors hover:border-primary hover:text-primary"
                }
              >
                {f.label}
                {f.key === "unread" ? ` (${totalUnread})` : ""}
              </button>
            );
          })}
        </div>
      </div>

      <div ref={listRef} className="relative flex-1 overflow-y-auto py-1">
        <div ref={pillRef} style={{ opacity: 0 }} className="absolute left-0 right-0 rounded-[10px] bg-surface-container-low border-l-2 border-primary -z-10 transition-[transform,height] duration-300" />

        {showBroadcast && (
          <Link href="/beskeder?view=thread" aria-current={activeUserId === null ? "true" : undefined} className={rowClasses(activeUserId === null)}>
            <UnreadMarker unread={broadcastUnreadCount > 0} />
            <div className="w-9 h-9 rounded-full bg-primary-fixed text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">campaign</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between items-baseline">
                <span className={`font-body-md text-body-md ${broadcastUnreadCount > 0 ? "font-bold text-on-surface" : "font-medium text-on-surface"}`}>
                  Alle medarbejdere
                </span>
              </div>
              <p className={`font-label-md text-label-md truncate ${broadcastUnreadCount > 0 ? "text-on-surface font-semibold" : "text-on-surface-variant"}`}>
                Fælles opslag
              </p>
            </div>
          </Link>
        )}

        {filteredConversations.map((c) => {
          const unreadCount = directUnreadByUserId[c.userId] ?? 0;
          const unread = unreadCount > 0;
          return (
            <Link
              key={c.userId}
              href={`/beskeder?with=${c.userId}`}
              aria-current={activeUserId === c.userId ? "true" : undefined}
              className={rowClasses(activeUserId === c.userId)}
            >
              <UnreadMarker unread={unread} />
              <Avatar name={c.name} imageUrl={c.avatarUrl} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between items-baseline gap-2">
                  <span className={`font-body-md text-body-md truncate ${unread ? "font-bold text-on-surface" : "font-medium text-on-surface"}`}>
                    {c.name}
                  </span>
                  {c.lastMessageAt && (
                    <span className="font-label-md text-label-md text-outline shrink-0">{formatRelativeCopenhagen(c.lastMessageAt)}</span>
                  )}
                </div>
                <p className={`font-label-md text-label-md truncate ${unread ? "text-on-surface font-semibold" : "text-on-surface-variant"}`}>
                  {c.lastMessage
                    ? `${c.lastMessageFromMe ? "Dig: " : ""}${truncate(c.lastMessage, 40)}`
                    : c.lastMessageAt
                      ? "Vedhæftet fil"
                      : "Ingen beskeder endnu"}
                </p>
              </div>
            </Link>
          );
        })}

        {nothingToShow && <p className="p-4 font-body-md text-body-md text-on-surface-variant">Ingen beskeder matcher.</p>}
      </div>
    </div>
  );
}
