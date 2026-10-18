import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { OwnerShell } from "@/components/owner-shell";
import { ToastProvider } from "@/components/ui/toast";
import { WelcomeDialog } from "@/components/welcome-dialog";
import { LiveUpdates } from "@/components/live-updates";
import { getNotifications } from "@/lib/data/notifications";
import { getUnreadSummary } from "@/lib/data/messages";
import { getMyWelcomeStatus, listCarpenters } from "@/lib/data/users";
import { listProjects } from "@/lib/data/projects";
import type { AppSession } from "@/lib/data/session";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "owner") {
    redirect("/login");
  }

  // Feeds the global Ctrl+K search (see components/search-modal.tsx) - fetched
  // once here, alongside everything else this layout already loads on every
  // owner page, rather than as a separate client-side call when the palette
  // opens. Small firm, small lists - a full in-memory list is cheap at this
  // scale, matching the same justification used elsewhere (e.g.
  // lib/data/extra-work.ts's getAllProjectNodes).
  const [notifications, unread, welcome, searchProjects, searchCarpenters] = await Promise.all([
    getNotifications(session as AppSession),
    getUnreadSummary(session as AppSession),
    getMyWelcomeStatus(session as AppSession),
    listProjects(session as AppSession),
    listCarpenters(session as AppSession),
  ]);

  return (
    <ToastProvider>
      <WelcomeDialog show={!welcome.hasSeenWelcome} />
      <LiveUpdates />
      <OwnerShell
        userName={session.user.name ?? ""}
        notifications={notifications}
        hasUnreadMessages={unread.totalUnreadCount > 0}
        searchProjects={searchProjects}
        searchCarpenters={searchCarpenters}
      >
        {children}
      </OwnerShell>
    </ToastProvider>
  );
}
