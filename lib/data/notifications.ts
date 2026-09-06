import { getMissingRegistrations } from "./time-entries";
import { listProjects } from "./projects";
import { listMaterialRequests } from "./materials";
import { copenhagenDateString } from "@/lib/time";
import type { AppSession } from "./session";

export type Notification = {
  id: string;
  kind: "missing_registration" | "project_starting" | "material_pending";
  message: string;
  href: string;
};

function tomorrowISO(today: string): string {
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export async function getNotifications(session: AppSession): Promise<Notification[]> {
  const today = copenhagenDateString(new Date());
  const tomorrow = tomorrowISO(today);

  const [missingRegistrations, allProjects, pendingMaterials] = await Promise.all([
    getMissingRegistrations(session),
    listProjects(session),
    listMaterialRequests(session, "pending"),
  ]);
  const startingTomorrow = allProjects.filter((p) => p.startDate === tomorrow);

  return [
    ...pendingMaterials.map((r) => ({
      id: `material-${r.id}`,
      kind: "material_pending" as const,
      message: `${r.requestedByName} anmoder${r.urgency === "urgent" ? " (haster)" : ""} om ${r.item} (${r.quantity}) til ${r.projectName}.`,
      href: "/materialer",
    })),
    ...missingRegistrations.map((m) => ({
      id: `missing-${m.userId}`,
      kind: "missing_registration" as const,
      message: `${m.userName} mangler at registrere timer fra i går.`,
      href: "/timer",
    })),
    ...startingTomorrow.map((p) => ({
      id: `starting-${p.id}`,
      kind: "project_starting" as const,
      message: `Projekt ${p.name} starter i morgen.`,
      href: `/projekter/${p.id}`,
    })),
  ];
}
