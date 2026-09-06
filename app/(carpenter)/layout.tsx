import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CarpenterShell } from "@/components/carpenter-shell";
import { ToastProvider } from "@/components/ui/toast";
import { getUnreadSummary } from "@/lib/data/messages";
import type { AppSession } from "@/lib/data/session";

export default async function CarpenterLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "carpenter") {
    redirect("/login");
  }

  const unread = await getUnreadSummary(session as AppSession);

  return (
    <ToastProvider>
      <CarpenterShell userName={session.user.name ?? ""} hasUnreadMessages={unread.totalUnreadCount > 0}>
        {children}
      </CarpenterShell>
    </ToastProvider>
  );
}
