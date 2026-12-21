export function LiveBadge({ pulse = false }: { pulse?: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-[#00875A] font-semibold">
      <span className={`w-1.5 h-1.5 rounded-full bg-[#00875A] ${pulse ? "animate-nh-pulse-ring text-[#00875A]" : ""}`} />
      Opdateres live
    </span>
  );
}
