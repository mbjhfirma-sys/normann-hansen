export function TopAppBar({ userName }: { userName: string }) {
  return (
    <header className="fixed top-0 right-0 h-16 bg-surface border-b border-outline-variant flex justify-between items-center px-gutter w-[calc(100%-16rem)] ml-64 z-10">
      <h2 className="font-title-lg text-title-lg font-bold text-primary">Normann &amp; Hansen</h2>
      <span className="font-body-md text-body-md text-on-surface-variant">{userName}</span>
    </header>
  );
}
