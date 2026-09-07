import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getMissingRegistrations } from "./time-entries";
import { listProjects } from "./projects";
import { listMaterialRequests, getMyMaterialRequests } from "./materials";
import { getBroadcastMessages, getDirectMessages, getOwnerContact } from "./messages";
import { getMyRecentScheduleActivity } from "./schedule";
import { copenhagenDateString, copenhagenDateTimeToUTC } from "@/lib/time";
import { weekdayName } from "@/lib/calendar-week";
import type { AppSession } from "./session";

export type Notification = {
  id: string;
  kind: "missing_registration" | "project_starting" | "material_pending" | "material_decided" | "message" | "schedule";
  /** The action/body text. Never includes the actor's name - actorName renders as a bold lead-in next to it. */
  message: string;
  href: string;
  createdAt: Date;
  actorName?: string;
  read: boolean;
};

function tomorrowISO(today: string): string {
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

async function getReadCutoff(session: AppSession): Promise<Date> {
  const [row] = await db
    .select({ notificationsReadAt: users.notificationsReadAt })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  return row?.notificationsReadAt ?? new Date(0);
}

/** Marks every current notification as read, for either role. */
export async function markNotificationsRead(session: AppSession) {
  await db.update(users).set({ notificationsReadAt: new Date() }).where(eq(users.id, session.user.id));
}

function withReadState(items: Omit<Notification, "read">[], readCutoff: Date): Notification[] {
  return items
    .map((n) => ({ ...n, read: n.createdAt <= readCutoff }))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/** Owner-only: missing time registrations, projects starting tomorrow, pending material requests. */
export async function getNotifications(session: AppSession): Promise<Notification[]> {
  const today = copenhagenDateString(new Date());
  const tomorrow = tomorrowISO(today);
  const todayStart = copenhagenDateTimeToUTC(today, "00:00");

  const [missingRegistrations, allProjects, pendingMaterials, readCutoff] = await Promise.all([
    getMissingRegistrations(session),
    listProjects(session),
    listMaterialRequests(session, "pending"),
    getReadCutoff(session),
  ]);
  const startingTomorrow = allProjects.filter((p) => p.startDate === tomorrow);

  return withReadState(
    [
      ...pendingMaterials.map((r) => ({
        id: `material-${r.id}`,
        kind: "material_pending" as const,
        message: `anmoder${r.urgency === "urgent" ? " (haster)" : ""} om ${r.item} (${r.quantity}) til ${r.projectName}.`,
        href: "/materialer",
        createdAt: r.createdAt,
        actorName: r.requestedByName,
      })),
      ...missingRegistrations.map((m) => ({
        id: `missing-${m.userId}`,
        kind: "missing_registration" as const,
        message: "mangler at registrere timer fra i går.",
        href: "/timer",
        createdAt: todayStart,
        actorName: m.userName,
      })),
      ...startingTomorrow.map((p) => ({
        id: `starting-${p.id}`,
        kind: "project_starting" as const,
        message: `Projekt ${p.name} starter i morgen.`,
        href: `/projekter/${p.id}`,
        createdAt: todayStart,
      })),
    ],
    readCutoff
  );
}

const DECIDED_LABEL: Record<string, string> = {
  approved: "godkendt",
  rejected: "afvist",
  fulfilled: "leveret",
};

/** Carpenter-only: messages received, decisions on their own material requests, and their own schedule changes. */
export async function getCarpenterNotifications(session: AppSession): Promise<Notification[]> {
  const ownerContact = await getOwnerContact(session);

  const [broadcast, direct, myRequests, myScheduleActivity, readCutoff] = await Promise.all([
    getBroadcastMessages(session),
    ownerContact ? getDirectMessages(session, ownerContact.id) : Promise.resolve([]),
    getMyMaterialRequests(session),
    getMyRecentScheduleActivity(session),
    getReadCutoff(session),
  ]);

  const messageItems = [...broadcast, ...direct]
    .filter((m) => m.senderUserId !== session.user.id)
    .slice(-8)
    .map((m) => ({
      id: `message-${m.id}`,
      kind: "message" as const,
      message: m.type === "broadcast" ? "sendte et opslag til hele holdet." : "sendte dig en besked.",
      href: "/mine-beskeder",
      createdAt: m.createdAt,
      actorName: m.senderName,
    }));

  const decidedItems = myRequests
    .filter((r) => r.decidedAt != null)
    .map((r) => ({
      id: `material-decided-${r.id}`,
      kind: "material_decided" as const,
      message: `Din anmodning om ${r.item} blev ${DECIDED_LABEL[r.status] ?? r.status}.`,
      href: "/mine-materialer",
      createdAt: r.decidedAt!,
    }));

  const scheduleItems = myScheduleActivity.map((a) => ({
    id: `schedule-${a.id}`,
    kind: "schedule" as const,
    message:
      a.action === "created"
        ? `planlagde dig til ${a.projectName} ${weekdayName(a.date)}.`
        : a.action === "moved"
          ? `flyttede din vagt hos ${a.projectName} til ${weekdayName(a.date)}.`
          : `fjernede din vagt hos ${a.projectName} ${weekdayName(a.date)}.`,
    href: "/mit-kalender",
    createdAt: a.createdAt,
    actorName: a.actorName,
  }));

  return withReadState([...messageItems, ...decidedItems, ...scheduleItems], readCutoff);
}
