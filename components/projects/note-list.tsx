"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addNoteAction } from "@/app/(owner)/projekter/[id]/noter/actions";

interface Note {
  id: number;
  body: string;
  userName: string;
  createdAt: Date;
}

function formatTimestamp(date: Date): string {
  return new Date(date).toLocaleString("da-DK", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function NoteList({ projectId, initialNotes }: { projectId: number; initialNotes: Note[] }) {
  const [notes, setNotes] = useState(initialNotes);
  const [body, setBody] = useState("");
  const [, startTransition] = useTransition();

  function handleAdd() {
    if (!body.trim()) return;
    const text = body.trim();
    setBody("");
    startTransition(async () => {
      const note = await addNoteAction(projectId, text);
      setNotes((prev) => [note, ...prev]);
    });
  }

  return (
    <div className="space-y-gutter">
      <div className="flex gap-2">
        <Input
          placeholder="Skriv en note..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <Button type="button" onClick={handleAdd}>
          Tilføj
        </Button>
      </div>

      {notes.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen noter endnu.</p>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <div key={note.id} className="bg-surface-container-lowest rounded-xl border border-surface-variant p-4">
              <div className="flex justify-between mb-1">
                <span className="font-label-md text-label-md text-on-surface font-semibold">{note.userName}</span>
                <span className="font-label-md text-label-md text-on-surface-variant">{formatTimestamp(note.createdAt)}</span>
              </div>
              <p className="font-body-md text-body-md text-on-surface">{note.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
