"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { formatNotificationTime } from "@/lib/time";
import type { Notification } from "@/lib/data/notifications";

const KIND_ICON: Record<Notification["kind"], string> = {
  missing_registration: "pending_actions",
  project_starting: "calendar_month",
  material_pending: "inventory_2",
  material_decided: "inventory_2",
  message: "chat",
  schedule: "event",
};

const KIND_ICON_COLOR: Record<Notification["kind"], string> = {
  missing_registration: "text-error",
  project_starting: "text-tertiary",
  material_pending: "text-primary",
  material_decided: "text-primary",
  message: "text-primary",
  schedule: "text-tertiary",
};

type Tab = "all" | "unread";

export function NotificationBell({
  notifications,
  onMarkAllRead,
}: {
  notifications: Notification[];
  onMarkAllRead: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [isPending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible = tab === "all" ? notifications : notifications.filter((n) => !n.read);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function handleMarkAllRead() {
    startTransition(async () => {
      await onMarkAllRead();
    });
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifikationer"
        aria-expanded={open}
        className="w-9 h-9 rounded-[10px] bg-surface-container-lowest border border-surface-variant flex items-center justify-center relative hover:bg-surface-container transition-colors"
      >
        <span className="material-symbols-outlined text-[19px] text-on-surface-variant">notifications</span>
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-error border border-surface-container-lowest" />
        )}
      </button>

      {/* -right-12 (-48px) shifts the panel past the bell's own edge to line
          up with the avatar next to it - the bell isn't the rightmost thing
          in the header, so right-0 alone left it looking pulled toward the
          page's center. */}
      {open && (
        <div className="absolute -right-12 top-11 z-30 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-surface-variant bg-surface-container-lowest shadow-lg overflow-hidden flex flex-col">
          <div className="px-4 pt-3.5 pb-3">
            <span className="font-headline-md text-headline-md text-on-surface">Notifikationer</span>
          </div>

          <div className="px-3 pb-3">
            <div className="flex gap-1 p-1 bg-surface-container-low rounded-lg">
              <button
                type="button"
                onClick={() => setTab("all")}
                className={
                  tab === "all"
                    ? "flex-1 py-1.5 rounded-md bg-surface-container-lowest shadow-sm text-on-surface font-title-lg text-title-lg text-center"
                    : "flex-1 py-1.5 rounded-md text-on-surface-variant font-title-lg text-title-lg text-center"
                }
              >
                Alle
              </button>
              <button
                type="button"
                onClick={() => setTab("unread")}
                className={
                  tab === "unread"
                    ? "flex-1 py-1.5 rounded-md bg-surface-container-lowest shadow-sm text-on-surface font-title-lg text-title-lg flex items-center justify-center gap-1.5"
                    : "flex-1 py-1.5 rounded-md text-on-surface-variant font-title-lg text-title-lg flex items-center justify-center gap-1.5"
                }
              >
                Ulæst
                {unreadCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-on-primary text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          <ul className="max-h-96 overflow-y-auto">
            {visible.length === 0 ? (
              <p className="px-4 py-8 text-center font-body-md text-body-md text-on-surface-variant">
                {tab === "unread" ? "Ingen ulæste notifikationer." : "Ingen notifikationer endnu."}
              </p>
            ) : (
              visible.map((n) => (
                <li key={n.id} className="border-b border-surface-variant last:border-b-0">
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-start gap-3 px-4 py-3 hover:bg-surface-container transition-colors ${
                      !n.read ? "bg-primary/5" : ""
                    }`}
                  >
                    {n.actorName ? (
                      <Avatar name={n.actorName} size={36} />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center shrink-0">
                        <span className={`material-symbols-outlined text-[18px] ${KIND_ICON_COLOR[n.kind]}`}>
                          {KIND_ICON[n.kind]}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-body-md text-body-md text-on-surface">
                        {n.actorName && <span className="font-bold">{n.actorName} </span>}
                        {n.message}
                      </p>
                      <p className="font-label-md text-label-md text-on-surface-variant mt-0.5">
                        {formatNotificationTime(n.createdAt)}
                      </p>
                    </div>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />}
                  </Link>
                </li>
              ))
            )}
          </ul>

          <div className="p-3 border-t border-surface-variant flex gap-2">
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={isPending || unreadCount === 0}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant text-on-surface-variant font-label-md text-label-md font-semibold hover:bg-surface-container disabled:opacity-50 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">done_all</span>
              Marker alle som læst
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-on-primary-fixed-variant transition-colors"
            >
              Luk
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
