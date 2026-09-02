import Link from "next/link";

export type AttentionItemKind = "missing_registration" | "project_starting";

export interface AttentionItem {
  kind: AttentionItemKind;
  message: string;
}

const KIND_CONFIG: Record<
  AttentionItemKind,
  { icon: string; iconColor: string; hoverBg: string; hoverBorder: string }
> = {
  missing_registration: {
    icon: "pending_actions",
    iconColor: "text-error",
    hoverBg: "hover:bg-error-container/20",
    hoverBorder: "hover:border-error-container",
  },
  project_starting: {
    icon: "calendar_month",
    iconColor: "text-tertiary",
    hoverBg: "hover:bg-surface-container",
    hoverBorder: "hover:border-outline-variant",
  },
};

export function NeedsAttention({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) return null;

  return (
    // Not using the shared Card component here: it needs a red-tinted border
    // (border-error/10) instead of Card's hardcoded border-surface-variant, and
    // Card's className merge is plain string concatenation (no tailwind-merge
    // in this project), so appending an overriding border color is not
    // guaranteed to win the cascade.
    <section className="bg-surface-container-lowest rounded-xl shadow-sm p-6 border border-error/10 relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
        <span className="material-symbols-outlined text-[100px] text-error" style={{ fontVariationSettings: "'FILL' 1" }}>
          warning
        </span>
      </div>
      <h3 className="font-title-lg text-title-lg text-error flex items-center gap-2 mb-6 pb-4 border-b border-error/10">
        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
          notifications_active
        </span>
        KRÆVER OPMÆRKSOMHED
      </h3>
      <div className="flex flex-col gap-4">
        {items.map((item, i) => {
          const config = KIND_CONFIG[item.kind];
          return (
            <div
              key={i}
              className={`flex gap-3 items-start p-3 rounded-lg transition-colors border border-transparent ${config.hoverBg} ${config.hoverBorder}`}
            >
              <div className="mt-0.5">
                <span className={`material-symbols-outlined text-[20px] ${config.iconColor}`}>{config.icon}</span>
              </div>
              <div>
                <p className="font-body-md text-body-md text-on-surface font-medium leading-snug">{item.message}</p>
                {item.kind === "missing_registration" && (
                  <Link
                    href="/timer"
                    className="mt-2 inline-block font-label-md text-label-md text-primary hover:underline font-bold uppercase"
                  >
                    Gå til registreringer
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
