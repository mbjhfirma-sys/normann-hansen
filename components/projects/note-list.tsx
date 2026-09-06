"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { StatCard } from "@/components/projects/stat-card";
import { formatRelativeCopenhagen } from "@/lib/time";

interface Note {
  id: number;
  body: string;
  userName: string;
  createdAt: Date;
}

export function NoteList({
  projectId,
  initialNotes,
  onAdd,
}: {
  projectId: number;
  initialNotes: Note[];
  onAdd: (projectId: number, body: string) => Promise<Note>;
}) {
  const [notes, setNotes] = useState(initialNotes);
  const [body, setBody] = useState("");
  const [, startTransition] = useTransition();

  function handleAdd() {
    if (!body.trim()) return;
    const text = body.trim();
    setBody("");
    startTransition(async () => {
      const note = await onAdd(projectId, text);
      setNotes((prev) => [note, ...prev]);
    });
  }

  const contributorCount = new Set(notes.map((n) => n.userName)).size;

  return (
    <div className="space-y-gutter">
      {notes.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <StatCard icon="sticky_note_2" label="Noter i alt" value={notes.length} />
          <StatCard icon="schedule" label="Seneste note" value={formatRelativeCopenhagen(notes[0].createdAt)} sublabel={notes[0].userName} />
          <StatCard icon="group" label="Bidragydere" value={contributorCount} />
        </div>
      )}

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
              <div className="flex items-center gap-2.5 mb-2">
                <Avatar name={note.userName} size={28} />
                <div className="flex-1 flex items-baseline justify-between gap-2">
                  <span className="font-label-md text-label-md text-on-surface font-semibold">{note.userName}</span>
                  <span className="font-label-md text-label-md text-on-surface-variant shrink-0">
                    {formatRelativeCopenhagen(note.createdAt)}
                  </span>
                </div>
              </div>
              <p className="font-body-md text-body-md text-on-surface">{note.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
