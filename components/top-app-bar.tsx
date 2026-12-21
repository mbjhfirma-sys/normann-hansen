"use client";

import { useEffect, useState } from "react";
import { NotificationBell } from "@/components/notification-bell";
import { SearchModal } from "@/components/search-modal";
import { markNotificationsReadAction } from "@/app/actions";
import type { Notification } from "@/lib/data/notifications";

export function TopAppBar({
  userName,
  notifications,
  onMenuClick,
  searchProjects,
  searchCarpenters,
  collapsed = false,
}: {
  userName: string;
  notifications: Notification[];
  onMenuClick?: () => void;
  searchProjects: { id: number; name: string; address: string }[];
  searchCarpenters: { id: number; name: string }[];
  collapsed?: boolean;
}) {
  const initial = userName.charAt(0).toUpperCase();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 0);
    }
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 right-0 left-0 lg:left-auto h-16 flex items-center justify-between px-gutter w-full z-10 backdrop-blur-md bg-background/80 transition-shadow duration-200 ${
        collapsed ? "lg:w-[calc(100%-5rem)] lg:ml-20" : "lg:w-[calc(100%-16rem)] lg:ml-64"
      } ${scrolled ? "shadow-sm border-b border-surface-variant" : "border-b border-transparent"}`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Åbn menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-on-surface-variant hover:bg-surface-container-lowest"
        >
          <span className="material-symbols-outlined">menu</span>
        </button>
        <SearchModal projects={searchProjects} carpenters={searchCarpenters} />
      </div>
      <div className="flex items-center gap-3">
        <NotificationBell notifications={notifications} onMarkAllRead={markNotificationsReadAction} />
        <div className="w-9 h-9 rounded-[10px] bg-primary text-on-primary flex items-center justify-center text-[13px] font-bold shrink-0">
          {initial}
        </div>
      </div>
    </header>
  );
}
