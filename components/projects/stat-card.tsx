export function StatCard({
  icon,
  label,
  value,
  sublabel,
  tone = "default",
}: {
  icon: string;
  label: string;
  value: string | number;
  sublabel?: string;
  tone?: "default" | "error";
}) {
  return (
    <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-4">
      <div className="flex items-center justify-between mb-2.5">
        <span className="font-label-md text-[11px] font-bold tracking-wide text-on-surface-variant uppercase">{label}</span>
        <span className={`material-symbols-outlined text-[16px] ${tone === "error" ? "text-error" : "text-primary"}`}>{icon}</span>
      </div>
      <div className={`text-[28px] font-extrabold leading-none ${tone === "error" ? "text-error" : "text-on-surface"}`}>{value}</div>
      {sublabel && <div className="font-label-md text-label-md text-on-surface-variant mt-1">{sublabel}</div>}
    </div>
  );
}
