export function CarpenterTopBar({ userName, onMenuClick }: { userName: string; onMenuClick?: () => void }) {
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
      <div className="w-9 h-9 rounded-[10px] bg-primary text-on-primary flex items-center justify-center text-[13px] font-bold shrink-0">
        {initial}
      </div>
    </header>
  );
}
