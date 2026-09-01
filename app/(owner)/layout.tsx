import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Sidebar } from "@/components/sidebar";
import { TopAppBar } from "@/components/top-app-bar";
import { ToastProvider } from "@/components/ui/toast";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "owner") {
    redirect("/login");
  }

  return (
    <ToastProvider>
      <div className="min-h-screen bg-background">
        <Sidebar />
        <TopAppBar userName={session.user.name ?? ""} />
        <main className="ml-64 pt-24 px-container-padding pb-section-gap max-w-[1440px]">{children}</main>
      </div>
    </ToastProvider>
  );
}
