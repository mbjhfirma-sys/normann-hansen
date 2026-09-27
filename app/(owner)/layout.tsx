import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { OwnerShell } from "@/components/owner-shell";
import { ToastProvider } from "@/components/ui/toast";
import { WelcomeDialog } from "@/components/welcome-dialog";
import { LiveUpdates } from "@/components/live-updates";
import { getNotifications } from "@/lib/data/notifications";
import { getUnreadSummary } from "@/lib/data/messages";
import { getMyWelcomeStatus } from "@/lib/data/users";
import type { AppSession } from "@/lib/data/session";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "owner") {
    redirect("/login");
  }

  const [notifications, unread, welcome] = await Promise.all([
    getNotifications(session as AppSession),
    getUnreadSummary(session as AppSession),
    getMyWelcomeStatus(session as AppSession),
  ]);

  return (
    <ToastProvider>
      <WelcomeDialog show={!welcome.hasSeenWelcome} />
      <LiveUpdates />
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
