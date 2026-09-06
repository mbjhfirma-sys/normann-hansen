import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { NoteList } from "./note-list";

describe("NoteList", () => {
  it("shows the empty state when there are no notes", () => {
    render(<NoteList projectId={1} initialNotes={[]} onAdd={vi.fn()} />);
    expect(screen.getByText("Ingen noter endnu.")).toBeInTheDocument();
  });

  it("renders each note's author and body", () => {
    render(
      <NoteList
        projectId={1}
        initialNotes={[
          { id: 1, body: "Der mangler 6 stk. 45x195.", userName: "Mads Jensen", createdAt: new Date("2026-09-07T10:42:00Z") },
        ]}
        onAdd={vi.fn()}
      />
    );
    expect(screen.getAllByText("Mads Jensen").length).toBeGreaterThan(0);
    expect(screen.getByText("Der mangler 6 stk. 45x195.")).toBeInTheDocument();
  });
});
