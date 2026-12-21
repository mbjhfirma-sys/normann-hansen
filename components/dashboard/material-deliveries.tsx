import Link from "next/link";
import { Card } from "@/components/ui/card";
import { formatRelativeCopenhagen } from "@/lib/time";

interface ApprovedRequest {
  id: number;
  item: string;
  quantity: string;
  projectId: number;
  projectName: string;
  decidedAt: Date | null;
}

export function MaterialDeliveries({ requests }: { requests: ApprovedRequest[] }) {
  return (
    <Card className="p-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-[12px] font-bold text-on-surface">Materialer på vej</span>
        <Link href="/materialer" className="text-[11px] text-primary hover:underline">
          Se alle
        </Link>
      </div>
      {requests.length === 0 ? (
        <p className="text-[12px] text-on-surface-variant">Ingen godkendte anmodninger afventer levering.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {requests.map((r) => (
            <div key={r.id} className="flex justify-between items-baseline gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <span className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0" aria-hidden="true">
                  local_shipping
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] text-on-surface font-medium truncate">
                    {r.item} &middot; {r.quantity}
                  </p>
                  <p className="text-[11px] text-on-surface-variant truncate">{r.projectName}</p>
                </div>
              </div>
              <span className="text-[11px] text-on-surface-variant shrink-0">
                {r.decidedAt ? `Godkendt ${formatRelativeCopenhagen(r.decidedAt)}` : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
