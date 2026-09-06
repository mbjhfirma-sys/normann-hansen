"use client";

import { useState } from "react";
import { CarpenterSidebar } from "@/components/carpenter-sidebar";
import { CarpenterTopBar } from "@/components/carpenter-top-bar";

export function CarpenterShell({
  userName,
  hasUnreadMessages,
  children,
}: {
  userName: string;
  hasUnreadMessages: boolean;
  children: React.ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <CarpenterSidebar hasUnreadMessages={hasUnreadMessages} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <CarpenterTopBar userName={userName} onMenuClick={() => setMenuOpen(true)} />
      <main className="lg:pl-64 pt-24 pb-section-gap">
        <div className="max-w-xl sm:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto px-container-padding">{children}</div>
      </main>
    </div>
  );
}
