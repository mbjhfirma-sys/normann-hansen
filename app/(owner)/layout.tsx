import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { OwnerShell } from "@/components/owner-shell";
import { ToastProvider } from "@/components/ui/toast";
import { getNotifications } from "@/lib/data/notifications";
import { getUnreadSummary } from "@/lib/data/messages";
import type { AppSession } from "@/lib/data/session";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "owner") {
    redirect("/login");
  }

  const [notifications, unread] = await Promise.all([
    getNotifications(session as AppSession),
    getUnreadSummary(session as AppSession),
  ]);

  return (
    <ToastProvider>
      <OwnerShell
        userName={session.user.name ?? ""}
        notifications={notifications}
        hasUnreadMessages={unread.totalUnreadCount > 0}
      >
        {children}
      </OwnerShell>
    </ToastProvider>
  );
}
