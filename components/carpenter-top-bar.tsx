import { NotificationBell } from "@/components/notification-bell";
import { markNotificationsReadAction } from "@/app/actions";
import type { Notification } from "@/lib/data/notifications";

export function CarpenterTopBar({
  userName,
  notifications,
  onMenuClick,
}: {
  userName: string;
  notifications: Notification[];
  onMenuClick?: () => void;
}) {
  const initial = userName.charAt(0).toUpperCase();

  return (
    <header className="fixed top-0 right-0 left-0 lg:left-auto h-16 flex items-center justify-between px-gutter w-full lg:w-[calc(100%-16rem)] lg:ml-64 z-10 bg-background border-b border-outline-variant lg:border-b-0">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Åbn menu"
        className="lg:hidden p-2 -ml-2 rounded-lg text-on-surface-variant hover:bg-surface-container-lowest"
      >
        <span className="material-symbols-outlined">menu</span>
      </button>
      <div className="hidden lg:block" />
      <div className="flex items-center gap-3">
        <NotificationBell notifications={notifications} onMarkAllRead={markNotificationsReadAction} />
        <div className="w-9 h-9 rounded-[10px] bg-primary text-on-primary flex items-center justify-center text-[13px] font-bold shrink-0">
          {initial}
        </div>
      </div>
    </header>
  );
}
