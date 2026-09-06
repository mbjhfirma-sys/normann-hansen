"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Notification } from "@/lib/data/notifications";

export function NotificationBell({ notifications }: { notifications: Notification[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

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
        {notifications.length > 0 && (
          <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-error border border-surface-container-lowest" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-30 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-surface-variant bg-surface-container-lowest shadow-md overflow-hidden">
          <div className="px-4 py-3 border-b border-surface-variant flex items-center justify-between">
            <span className="font-title-lg text-title-lg text-on-surface">Notifikationer</span>
            {notifications.length > 0 && (
              <span className="font-label-md text-label-md text-on-surface-variant">{notifications.length}</span>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="px-4 py-6 text-center font-body-md text-body-md text-on-surface-variant">
              Ingen nye notifikationer.
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id} className="border-b border-surface-variant last:border-b-0">
                  <Link
                    href={n.href}
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-surface-container transition-colors"
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] mt-0.5 ${
                        n.kind === "missing_registration"
                          ? "text-error"
                          : n.kind === "material_pending"
                            ? "text-primary"
                            : "text-tertiary"
                      }`}
                    >
                      {n.kind === "missing_registration"
                        ? "pending_actions"
                        : n.kind === "material_pending"
                          ? "inventory_2"
                          : "calendar_month"}
                    </span>
                    <span className="font-body-md text-body-md text-on-surface">{n.message}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
