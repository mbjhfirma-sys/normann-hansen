import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { formatRelativeCopenhagen } from "@/lib/time";

const STATUS_LABEL: Record<string, string> = {
  pending: "Afventer godkendelse",
  approved: "Godkendt",
  rejected: "Afvist",
  fulfilled: "Leveret",
};

export function MaterialRequestPreview({
  projectId,
  item,
  quantity,
  status,
}: {
  projectId: number;
  item: string;
  quantity: string;
  status: "pending" | "approved" | "rejected" | "fulfilled";
}) {
  return (
    <Link
      href={`/mine-projekter/${projectId}/materialer`}
      className="flex items-center gap-3 bg-surface-container-lowest rounded-[14px] py-3.5 px-4 shadow-sm hover:bg-surface-container-low transition-colors"
    >
      <div className="w-[38px] h-[38px] rounded-[10px] bg-primary-fixed flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined text-[19px] text-primary">inventory_2</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-body-md text-body-md text-on-surface font-semibold truncate">
          {item} &middot; {quantity}
        </p>
        <p className="font-label-md text-label-md text-on-surface-variant">{STATUS_LABEL[status]}</p>
      </div>
      <span className="material-symbols-outlined text-[18px] text-outline shrink-0">chevron_right</span>
    </Link>
  );
}

export function MessagePreview({
  senderName,
  body,
  createdAt,
  unread,
}: {
  senderName: string;
  body: string | null;
  createdAt: Date;
  unread: boolean;
}) {
  return (
    <Link
      href="/mine-beskeder"
      className="flex items-center gap-3 bg-surface-container-lowest rounded-[14px] py-3.5 px-4 shadow-sm hover:bg-surface-container-low transition-colors"
    >
      <Avatar name={senderName} size={38} />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <p className={`font-body-md text-body-md truncate ${unread ? "text-on-surface font-bold" : "text-on-surface font-semibold"}`}>
            {senderName}
          </p>
          <span className="font-label-md text-label-md text-on-surface-variant shrink-0">{formatRelativeCopenhagen(createdAt)}</span>
        </div>
        <p className={`font-label-md text-label-md truncate ${unread ? "text-on-surface font-semibold" : "text-on-surface-variant"}`}>
          {body ?? "Vedhæftet fil"}
        </p>
      </div>
      {unread && <span className="w-2 h-2 rounded-full bg-error shrink-0" aria-label="Ulæst" />}
    </Link>
  );
}
