import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LiveActivity } from "./live-activity";
import type { ActivityItem } from "@/lib/data/dashboard";

function makeItems(count: number): ActivityItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `activity-${i}`,
    message: `Besked ${i}`,
    timeLabel: "10:00",
    at: new Date(2026, 0, 1, 10, 0, 0),
  }));
}

describe("LiveActivity", () => {
  it("shows an empty state and no toggle button when there is no activity", () => {
    render(<LiveActivity items={[]} />);
    expect(screen.getByText("Ingen aktivitet endnu.")).toBeInTheDocument();
    expect(screen.queryByText("Se mere")).not.toBeInTheDocument();
  });

  it("does not show a toggle button when there are 6 or fewer items", () => {
    render(<LiveActivity items={makeItems(6)} />);
    for (let i = 0; i < 6; i++) expect(screen.getByText(`Besked ${i}`)).toBeInTheDocument();
    expect(screen.queryByText("Se mere")).not.toBeInTheDocument();
  });

  it("shows only the first 6 items plus a 'Se mere' button when there are more", () => {
    render(<LiveActivity items={makeItems(11)} />);
    for (let i = 0; i < 6; i++) expect(screen.getByText(`Besked ${i}`)).toBeInTheDocument();
    for (let i = 6; i < 11; i++) expect(screen.queryByText(`Besked ${i}`)).not.toBeInTheDocument();
    expect(screen.getByText("Se mere")).toBeInTheDocument();
  });

  it("expands by exactly 5 rows and switches to 'Se mindre' when pressed", () => {
    render(<LiveActivity items={makeItems(20)} />);

    fireEvent.click(screen.getByText("Se mere"));
    for (let i = 0; i < 11; i++) expect(screen.getByText(`Besked ${i}`)).toBeInTheDocument();
    for (let i = 11; i < 20; i++) expect(screen.queryByText(`Besked ${i}`)).not.toBeInTheDocument();
    expect(screen.getByText("Se mindre")).toBeInTheDocument();
  });

  it("collapses back to the initial 6 rows when 'Se mindre' is pressed", () => {
    render(<LiveActivity items={makeItems(20)} />);

    fireEvent.click(screen.getByText("Se mere"));
    fireEvent.click(screen.getByText("Se mindre"));

    for (let i = 0; i < 6; i++) expect(screen.getByText(`Besked ${i}`)).toBeInTheDocument();
    for (let i = 6; i < 20; i++) expect(screen.queryByText(`Besked ${i}`)).not.toBeInTheDocument();
    expect(screen.getByText("Se mere")).toBeInTheDocument();
  });
});
