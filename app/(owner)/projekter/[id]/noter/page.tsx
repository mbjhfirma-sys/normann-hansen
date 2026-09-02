import { requireOwnerSession } from "@/lib/data/session";
import { listProjectNotes } from "@/lib/data/notes";
import { NoteList } from "@/components/projects/note-list";
import { addNoteAction } from "./actions";

export default async function ProjectNotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const notes = await listProjectNotes(session, projectId);

  return <NoteList projectId={projectId} initialNotes={notes} onAdd={addNoteAction} />;
}
