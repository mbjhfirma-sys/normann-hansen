import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { materialRequests, projects, users } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

type Urgency = "normal" | "urgent";
type Status = "pending" | "approved" | "rejected" | "fulfilled";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function requestMaterial(
  session: AppSession,
  projectId: number,
  data: { item: string; quantity: string; urgency?: Urgency; note?: string }
) {
  await getProjectDetail(session, projectId);
  const [request] = await db
    .insert(materialRequests)
    .values({
      projectId,
      requestedBy: session.user.id,
      item: data.item,
      quantity: data.quantity,
      urgency: data.urgency ?? "normal",
      note: data.note,
    })
    .returning();
  return request;
}

export async function listProjectMaterialRequests(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db
    .select({
      id: materialRequests.id,
      item: materialRequests.item,
      quantity: materialRequests.quantity,
      urgency: materialRequests.urgency,
      note: materialRequests.note,
      status: materialRequests.status,
      createdAt: materialRequests.createdAt,
      decidedAt: materialRequests.decidedAt,
      requestedByName: users.name,
    })
    .from(materialRequests)
    .innerJoin(users, eq(materialRequests.requestedBy, users.id))
    .where(eq(materialRequests.projectId, projectId))
    .orderBy(desc(materialRequests.createdAt));
}

export type MaterialRequestRow = Awaited<ReturnType<typeof listMaterialRequests>>[number];

/** Every request the caller has made themselves, across all of their projects. No role check - self-scoped by session.user.id, same shape as getMyWeekHours/getMyStatus. */
export async function getMyMaterialRequests(session: AppSession): Promise<MaterialRequestRow[]> {
  return db
    .select({
      id: materialRequests.id,
      item: materialRequests.item,
      quantity: materialRequests.quantity,
      urgency: materialRequests.urgency,
      note: materialRequests.note,
      status: materialRequests.status,
      createdAt: materialRequests.createdAt,
      decidedAt: materialRequests.decidedAt,
      projectId: materialRequests.projectId,
      projectName: projects.name,
      requestedByName: users.name,
    })
    .from(materialRequests)
    .innerJoin(projects, eq(materialRequests.projectId, projects.id))
    .innerJoin(users, eq(materialRequests.requestedBy, users.id))
    .where(eq(materialRequests.requestedBy, session.user.id))
    .orderBy(desc(materialRequests.createdAt));
}

export async function listMaterialRequests(session: AppSession, statusFilter?: Status) {
  requireOwner(session);
  const requester = users;

  const conditions = statusFilter ? [eq(materialRequests.status, statusFilter)] : [];

  return db
    .select({
      id: materialRequests.id,
      item: materialRequests.item,
      quantity: materialRequests.quantity,
      urgency: materialRequests.urgency,
      note: materialRequests.note,
      status: materialRequests.status,
      createdAt: materialRequests.createdAt,
      decidedAt: materialRequests.decidedAt,
      projectId: materialRequests.projectId,
      projectName: projects.name,
      requestedByName: requester.name,
    })
    .from(materialRequests)
    .innerJoin(projects, eq(materialRequests.projectId, projects.id))
    .innerJoin(requester, eq(materialRequests.requestedBy, requester.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(materialRequests.createdAt));
}

/** Owner-only correction of a request's own fields (e.g. a mistyped quantity) - does not touch status/decidedBy/decidedAt. */
export async function updateMaterialRequest(
  session: AppSession,
  requestId: number,
  data: { item?: string; quantity?: string; urgency?: Urgency; note?: string | null }
) {
  requireOwner(session);
  const [request] = await db
    .update(materialRequests)
    .set({
      ...(data.item !== undefined ? { item: data.item } : {}),
      ...(data.quantity !== undefined ? { quantity: data.quantity } : {}),
      ...(data.urgency !== undefined ? { urgency: data.urgency } : {}),
      ...(data.note !== undefined ? { note: data.note } : {}),
    })
    .where(eq(materialRequests.id, requestId))
    .returning();
  if (!request) throw new Error("Request not found");
  return request;
}

export async function deleteMaterialRequest(session: AppSession, requestId: number) {
  requireOwner(session);
  const [request] = await db.delete(materialRequests).where(eq(materialRequests.id, requestId)).returning();
  if (!request) throw new Error("Request not found");
  return request;
}

export async function decideMaterialRequest(session: AppSession, requestId: number, decision: "approved" | "rejected") {
  requireOwner(session);
  const [request] = await db
    .update(materialRequests)
    .set({ status: decision, decidedBy: session.user.id, decidedAt: new Date() })
    .where(and(eq(materialRequests.id, requestId), eq(materialRequests.status, "pending")))
    .returning();
  if (!request) throw new Error("Request not found or already decided");
  return request;
}

export async function markMaterialRequestFulfilled(session: AppSession, requestId: number) {
  requireOwner(session);
  const [request] = await db
    .update(materialRequests)
    .set({ status: "fulfilled" })
    .where(and(eq(materialRequests.id, requestId), eq(materialRequests.status, "approved")))
    .returning();
  if (!request) throw new Error("Request not found or not approved yet");
  return request;
}

export async function getPendingMaterialRequestCount(session: AppSession): Promise<number> {
  requireOwner(session);
  const [row] = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(materialRequests)
    .where(eq(materialRequests.status, "pending"));
  return row?.count ?? 0;
}

/**
 * Real, computable summary stats for the owner's Materialer dashboard: how
 * many are pending, how many of those are urgent, how many were decided in
 * the last 7 days, and the average time (in hours) from request to decision
 * across those recent decisions. No fabricated targets or SLAs - only what
 * the stored timestamps actually support.
 */
export async function getMaterialRequestStats(session: AppSession) {
  requireOwner(session);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [pendingRows, recentDecided] = await Promise.all([
    db
      .select({ urgency: materialRequests.urgency })
      .from(materialRequests)
      .where(eq(materialRequests.status, "pending")),
    db
      .select({ createdAt: materialRequests.createdAt, decidedAt: materialRequests.decidedAt })
      .from(materialRequests)
      .where(gte(materialRequests.decidedAt, sevenDaysAgo)),
  ]);

  const pendingCount = pendingRows.length;
  const urgentCount = pendingRows.filter((r) => r.urgency === "urgent").length;
  const decidedThisWeek = recentDecided.length;
  const avgResponseHours =
    decidedThisWeek > 0
      ? recentDecided.reduce((sum, r) => sum + (r.decidedAt!.getTime() - r.createdAt.getTime()) / 3600000, 0) / decidedThisWeek
      : null;

  return { pendingCount, urgentCount, decidedThisWeek, avgResponseHours };
}
