import {
  pgTable,
  serial,
  text,
  timestamp,
  date,
  time,
  integer,
  real,
  boolean,
  pgEnum,
  unique,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["owner", "carpenter"]);
export const projectStatusEnum = pgEnum("project_status", ["planned", "active", "completed"]);
export const timeEntryTypeEnum = pgEnum("time_entry_type", ["work", "break"]);
export const timeEntryApprovalEnum = pgEnum("time_entry_approval", ["pending", "approved"]);
export const taskStatusEnum = pgEnum("task_status", ["not_started", "in_progress", "completed"]);
export const scheduleActivityActionEnum = pgEnum("schedule_activity_action", ["created", "moved", "deleted"]);
export const timeEntryActivityActionEnum = pgEnum("time_entry_activity_action", ["created", "updated", "approved", "deleted"]);
export const messageTypeEnum = pgEnum("message_type", ["broadcast", "direct"]);
export const materialRequestStatusEnum = pgEnum("material_request_status", ["pending", "approved", "rejected", "fulfilled"]);
export const materialRequestUrgencyEnum = pgEnum("material_request_urgency", ["normal", "urgent"]);
export const extraWorkStatusEnum = pgEnum("extra_work_status", ["open", "completed"]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  // Login identity. Stored pre-normalized (trimmed, lowercased) so uniqueness
  // and lookup are both plain equality - see lib/username.ts.
  username: text("username").notNull().unique(),
  // No longer used for login; kept nullable for contact info that predates
  // the username system (e.g. the owner's own profile in Indstillinger).
  email: text("email").unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
  avatarUrl: text("avatar_url"),
  phone: text("phone"),
  // Everything with createdAt after this is "unread" in the notification bell.
  // A single cursor (not per-notification-id) - same simple pattern as
  // messageReadCursors, sized to what the bell actually needs.
  notificationsReadAt: timestamp("notifications_read_at"),
  // Null until the user dismisses the one-time welcome dialog shown on their
  // first login after it shipped - set once, never cleared.
  welcomeSeenAt: timestamp("welcome_seen_at"),
  // Null = active. Set when the owner archives a carpenter who has left the
  // firm - excludes them from "all active employees" pickers (new-project
  // default assignment, the Kalender shift dialog's carpenter list) without
  // touching their login, history, or past time entries. Never set on an
  // owner account - there is only ever one.
  archivedAt: timestamp("archived_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  description: text("description"),
  status: projectStatusEnum("status").notNull().default("planned"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // A phase of a bigger project (its own address/status/dates) points back at
  // the umbrella project via this column - "Etape". A project may itself have
  // an Etape as its parent too, giving a fixed two-level subdivision (Project
  // -> Etape -> Blok/Hustype/whatever the owner names it - it's just this same
  // free-text `name`, one level deeper). A third level is refused - enforced
  // in lib/data/projects.ts, not at the schema level.
  parentProjectId: integer("parent_project_id").references((): AnyPgColumn => projects.id),
  // The bonus/time-target budget for this node (a plain project, an Etape, or
  // a Blok - same "any level of the tree" convention as extraWorkCases.projectId).
  // Minutes, not decimal hours, to match productionMinutes/extraMinutes below -
  // target and actual are always compared in the same unit. Null = no target
  // set, the time-target feature simply doesn't render for this node.
  targetMinutes: integer("target_minutes"),
});

export const projectAssignments = pgTable("project_assignments", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: integer("user_id").notNull().references(() => users.id),
  // Null = currently assigned. Set when the owner removes this carpenter from
  // the project going forward (via the team-management UI) - the row itself
  // is kept, never hard-deleted, so past access to this project's history
  // (getProjectDetail's non-owner check deliberately ignores this column) and
  // any time entries already logged stay intact. Forward-looking gates
  // (getProjectAssignees, listMyProjects, logging new time) filter it out.
  // ensureProjectAssignment (the scheduling side effect) never clears this -
  // only the explicit "Tilføj" action does, so a removed carpenter is never
  // silently re-added just by being scheduled again.
  removedAt: timestamp("removed_at"),
});

export const scheduleEntries = pgTable("schedule_entries", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: integer("user_id").notNull().references(() => users.id),
  date: date("date").notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
});

export const scheduleActivity = pgTable("schedule_activity", {
  id: serial("id").primaryKey(),
  action: scheduleActivityActionEnum("action").notNull(),
  actorUserId: integer("actor_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  targetUserId: integer("target_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// A separately tracked piece of work (e.g. "Flyt døråbning") that isn't part
// of the normal Project -> Etape -> Blok production plan. projectId can point
// at any level of that tree (a whole project, one Etape, or one Blok) - that
// alone is what "attach to the relevant stage/block where appropriate" means
// here, no separate stage/block column needed on the case itself.
export const extraWorkCases = pgTable("extra_work_cases", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  title: text("title").notNull(),
  description: text("description"),
  status: extraWorkStatusEnum("status").notNull().default("open"),
  createdBy: integer("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Secondary project-tree nodes a case is also relevant to, beyond its own
 * primary extraWorkCases.projectId - for work that genuinely spans more than
 * one Blok (e.g. "BLOK 2 & 3, Opretning af tagfod"). Purely a visibility
 * tag: it makes the case show up (with its real logged hours) in every
 * tagged node's Ekstraopgaver panel too. It never feeds the bonus/time-target
 * engine - that still reads only timeEntries.projectId, which still mirrors
 * the case's one primary projectId exactly as before, so a case tagged to
 * several Bloks can never double-count its hours in any Mål/Brugt/bonus figure.
 */
export const extraWorkCaseTags = pgTable(
  "extra_work_case_tags",
  {
    id: serial("id").primaryKey(),
    extraWorkCaseId: integer("extra_work_case_id")
      .notNull()
      .references(() => extraWorkCases.id, { onDelete: "cascade" }),
    projectId: integer("project_id").notNull().references(() => projects.id),
  },
  (t) => ({
    uniq: unique().on(t.extraWorkCaseId, t.projectId),
  })
);

export const timeEntries = pgTable("time_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  // For a normal entry, whichever project-tree level the work was logged
  // against (a plain project, an Etape, or a Blok). For an extra-work entry,
  // the same level the extra-work case itself targets - set server-side from
  // extraWorkCaseId, never trusted from the caller, so a time entry can never
  // reference a different project than its own extra-work case.
  projectId: integer("project_id").notNull().references(() => projects.id),
  type: timeEntryTypeEnum("type").notNull(),
  startedAt: timestamp("started_at").notNull(),
  endedAt: timestamp("ended_at"),
  activity: text("activity"),
  approvalStatus: timeEntryApprovalEnum("approval_status").notNull().default("pending"),
  // NULL = normal production work. Set = this hour was logged against that
  // extra-work case instead, and is therefore excluded from the future bonus
  // calculation - see bonusEligible.
  extraWorkCaseId: integer("extra_work_case_id").references(() => extraWorkCases.id),
  // Stored, not derived, so the eventual bonus calculation has one simple
  // reliable field to read - true for all pre-existing entries (extra work
  // didn't exist as a concept before this column), false whenever
  // extraWorkCaseId is set. The pairing is enforced together by a CHECK
  // constraint added by hand in the migration (see drizzle/ - a raw
  // sql`...` a `pgTable` third argument can express, but simpler to review
  // as migration SQL directly since drizzle-kit won't regenerate it anyway).
  bonusEligible: boolean("bonus_eligible").notNull().default(true),
});

export const timeEntryActivity = pgTable("time_entry_activity", {
  id: serial("id").primaryKey(),
  action: timeEntryActivityActionEnum("action").notNull(),
  actorUserId: integer("actor_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  targetUserId: integer("target_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  title: text("title").notNull(),
  status: taskStatusEnum("status").notNull().default("not_started"),
  position: integer("position").notNull().default(0),
  assignedTo: integer("assigned_to").references(() => users.id),
});

export const projectPhotos = pgTable("project_photos", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: integer("user_id").notNull().references(() => users.id),
  blobUrl: text("blob_url").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // At most one of these two is set - a photo may optionally be tagged to
  // the specific task or extra-work case it documents, within whichever
  // project-tree node (project/Etape/Blok) it's already scoped to via
  // projectId above. Enforced together by a hand-written CHECK constraint
  // (see drizzle/ - same convention as time_entries.bonusEligible). SET NULL
  // on delete: a photo must never be silently destroyed just because the
  // task or case it was tagged to was removed.
  taskId: integer("task_id").references(() => tasks.id, { onDelete: "set null" }),
  extraWorkCaseId: integer("extra_work_case_id").references(() => extraWorkCases.id, { onDelete: "set null" }),
});

export const projectDocuments = pgTable("project_documents", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  uploadedBy: integer("uploaded_by").notNull().references(() => users.id),
  blobUrl: text("blob_url").notNull(),
  filename: text("filename").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const projectNotes = pgTable("project_notes", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: integer("user_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  type: messageTypeEnum("type").notNull(),
  senderUserId: integer("sender_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  // The other party of a direct message. Null for a broadcast — its recipient is everyone.
  recipientUserId: integer("recipient_user_id").references(() => users.id, { onDelete: "cascade" }),
  body: text("body"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messageAttachments = pgTable("message_attachments", {
  id: serial("id").primaryKey(),
  messageId: integer("message_id").notNull().references(() => messages.id, { onDelete: "cascade" }),
  blobUrl: text("blob_url").notNull(),
  filename: text("filename").notNull(),
  contentType: text("content_type").notNull(),
});

// Tracks, per viewer and per thread, the last time that thread was opened —
// used to compute unread counts. One row per (userId, otherUserId) pair;
// otherUserId null means "the broadcast feed". Upserted in application code
// (see markThreadRead) rather than a DB unique constraint, the same way
// company_settings' single row is maintained — Postgres treats every NULL as
// distinct under a unique index, which would let broadcast rows duplicate.
export const messageReadCursors = pgTable("message_read_cursors", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  otherUserId: integer("other_user_id").references(() => users.id, { onDelete: "cascade" }),
  lastReadAt: timestamp("last_read_at").notNull().defaultNow(),
});

export const materialRequests = pgTable("material_requests", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  requestedBy: integer("requested_by").notNull().references(() => users.id, { onDelete: "cascade" }),
  item: text("item").notNull(),
  quantity: text("quantity").notNull(),
  urgency: materialRequestUrgencyEnum("urgency").notNull().default("normal"),
  note: text("note"),
  status: materialRequestStatusEnum("status").notNull().default("pending"),
  decidedBy: integer("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const companySettings = pgTable("company_settings", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  cvr: text("cvr"),
  address: text("address"),
  logoUrl: text("logo_url"),
  // 37 = the real work week (Mon-Thu 07:00-15:00 + Fri 07:00-12:00).
  weeklyHoursTarget: integer("weekly_hours_target").notNull().default(37),
  // Kroner paid per potential-bonus hour on the Project/Etape/Blok time-target
  // feature (see lib/time-balance.ts computeBonusAmount) - a real, not an
  // integer, since a per-hour rate is a normal place for a non-whole number.
  bonusRatePerHour: real("bonus_rate_per_hour").notNull().default(25),
});

// People carpenters may need to call (e.g. a building caretaker) who aren't
// app users - no login, no role, just a name/title/phone for the Kontakter
// page. Owner-managed from Indstillinger.
export const externalContacts = pgTable("external_contacts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  title: text("title"),
  phone: text("phone"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
