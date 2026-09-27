import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CarpenterShell } from "@/components/carpenter-shell";
import { ToastProvider } from "@/components/ui/toast";
import { WelcomeDialog } from "@/components/welcome-dialog";
import { LiveUpdates } from "@/components/live-updates";
import { getUnreadSummary } from "@/lib/data/messages";
import { getCarpenterNotifications } from "@/lib/data/notifications";
import { getMyWelcomeStatus } from "@/lib/data/users";
import type { AppSession } from "@/lib/data/session";

export default async function CarpenterLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "carpenter") {
    redirect("/login");
  }

  const [unread, notifications, welcome] = await Promise.all([
    getUnreadSummary(session as AppSession),
    getCarpenterNotifications(session as AppSession),
    getMyWelcomeStatus(session as AppSession),
  ]);

  return (
    <ToastProvider>
      <WelcomeDialog show={!welcome.hasSeenWelcome} />
      <LiveUpdates />
      <CarpenterShell
        userName={session.user.name ?? ""}
        hasUnreadMessages={unread.totalUnreadCount > 0}
        notifications={notifications}
      >
        {children}
      </CarpenterShell>
    </ToastProvider>
  );
}
