export interface ScheduleEntryLike {
  id: number;
  userId: number;
  date: string;
}

export function applyMove<T extends ScheduleEntryLike>(
  entries: T[],
  entryId: number,
  changes: { userId?: number; date?: string }
): T[] {
  return entries.map((e) => (e.id === entryId ? { ...e, ...changes } : e));
}
