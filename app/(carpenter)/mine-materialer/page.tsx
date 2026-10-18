import { requireSession } from "@/lib/data/session";
import { getMyMaterialRequests } from "@/lib/data/materials";
import { listMyProjects } from "@/lib/data/projects";
import { requestMaterialAction } from "@/app/(carpenter)/mine-projekter/[id]/materialer/actions";
import { StatCard } from "@/components/projects/stat-card";
import { MaterialRequestsTable } from "@/components/materials/material-requests-table";
import { MyMaterialRequestForm } from "@/components/materials/my-material-request-form";

export default async function CarpenterMaterialsPage() {
  const session = await requireSession();
  const [requests, myProjects] = await Promise.all([getMyMaterialRequests(session), listMyProjects(session)]);

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const approvedCount = requests.filter((r) => r.status === "approved").length;
  const fulfilledCount = requests.filter((r) => r.status === "fulfilled").length;

  return (
    <div className="space-y-section-gap">
      <div>
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Materialer</h2>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">
          {requests.length} anmodning{requests.length === 1 ? "" : "er"} &middot; på tværs af dine projekter
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon="inventory_2" label="I alt" value={requests.length} />
        <StatCard icon="pending_actions" label="Afventer" value={pendingCount} />
        <StatCard icon="check_circle" label="Godkendt" value={approvedCount} />
        <StatCard icon="local_shipping" label="Leveret" value={fulfilledCount} />
      </div>

      <MyMaterialRequestForm projects={myProjects} onRequest={requestMaterialAction} />

      <MaterialRequestsTable requests={requests} readOnly projectLinkBase="/mine-projekter" />
    </div>
  );
}
