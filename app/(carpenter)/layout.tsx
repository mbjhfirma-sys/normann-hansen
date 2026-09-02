import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CarpenterNav } from "@/components/carpenter-nav";
import { ToastProvider } from "@/components/ui/toast";

export default async function CarpenterLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "carpenter") {
    redirect("/login");
  }

  return (
    <ToastProvider>
      <div className="min-h-screen bg-background pb-20">
        <header className="h-14 bg-surface border-b border-outline-variant flex items-center justify-center px-container-padding">
          <h2 className="font-title-lg text-title-lg font-bold text-primary">Normann &amp; Hansen</h2>
        </header>
        <main className="px-container-padding pt-gutter pb-section-gap max-w-xl mx-auto">{children}</main>
        <CarpenterNav />
      </div>
    </ToastProvider>
  );
}
