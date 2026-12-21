"use client";

import { useState } from "react";
import { Sidebar } from "@/components/sidebar";
import { TopAppBar } from "@/components/top-app-bar";
import type { Notification } from "@/lib/data/notifications";

export function OwnerShell({
  userName,
  notifications,
  hasUnreadMessages,
  searchProjects,
  searchCarpenters,
  children,
}: {
  userName: string;
  notifications: Notification[];
  hasUnreadMessages: boolean;
  searchProjects: { id: number; name: string; address: string }[];
  searchCarpenters: { id: number; name: string }[];
  children: React.ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar hasUnreadMessages={hasUnreadMessages} open={menuOpen} onClose={() => setMenuOpen(false)} userName={userName} />
      <TopAppBar
        userName={userName}
        notifications={notifications}
        onMenuClick={() => setMenuOpen(true)}
        searchProjects={searchProjects}
        searchCarpenters={searchCarpenters}
      />
      <main className="lg:ml-64 pt-24 px-container-padding pb-section-gap max-w-[1440px]">{children}</main>
    </div>
  );
}
