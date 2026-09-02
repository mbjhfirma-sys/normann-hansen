import { requireSession } from "@/lib/data/session";
import { listProjectNotes } from "@/lib/data/notes";
import { NoteList } from "@/components/projects/note-list";
import { addNoteAction } from "./actions";

export default async function CarpenterProjectNotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireSession();
  const notes = await listProjectNotes(session, projectId);

  return <NoteList projectId={projectId} initialNotes={notes} onAdd={addNoteAction} />;
}
