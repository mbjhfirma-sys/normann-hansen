import { requireOwnerSession } from "@/lib/data/session";
import { listProjectMaterialRequests } from "@/lib/data/materials";
import { StatCard } from "@/components/projects/stat-card";
import { MaterialRequestsTable, type MaterialRequestRow } from "@/components/materials/material-requests-table";
import { RequestMaterialForm } from "@/components/materials/request-material-form";
import { createMaterialRequestAction } from "@/app/(owner)/materialer/actions";

export default async function ProjectMaterialsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const requests = await listProjectMaterialRequests(session, projectId);

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const urgentCount = requests.filter((r) => r.urgency === "urgent" && r.status === "pending").length;

  const rows: MaterialRequestRow[] = requests.map((r) => ({ ...r, projectId, projectName: "" }));

  return (
    <div className="space-y-gutter">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon="inventory_2" label="Anmodninger i alt" value={requests.length} />
        <StatCard icon="pending_actions" label="Afventer" value={pendingCount} />
        <StatCard icon="priority_high" label="Haster" value={urgentCount} tone={urgentCount > 0 ? "error" : "default"} />
      </div>

      <RequestMaterialForm projectId={projectId} onRequest={createMaterialRequestAction} />

      <MaterialRequestsTable requests={rows} showProjectColumn={false} />
    </div>
  );
}
