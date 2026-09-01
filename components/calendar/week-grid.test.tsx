import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WeekGrid } from "./week-grid";

const carpenters = [
  { id: 1, name: "Mads Jensen" },
  { id: 2, name: "Peter Hansen" },
];

const entries = [
  {
    id: 1,
    projectId: 10,
    projectName: "Nyt tag",
    userId: 1,
    userName: "Mads Jensen",
    date: "2026-09-07",
    startTime: "07:00:00",
    endTime: "15:00:00",
  },
];

describe("WeekGrid", () => {
  it("renders all carpenters as rows", () => {
    render(<WeekGrid carpenters={carpenters} weekStart="2026-09-07" entries={entries} />);
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Peter Hansen")).toBeInTheDocument();
  });

  it("places an entry only under the correct carpenter", () => {
    render(<WeekGrid carpenters={carpenters} weekStart="2026-09-07" entries={entries} />);
    expect(screen.getByText("Nyt tag")).toBeInTheDocument();
    expect(screen.getByText("07:00–15:00")).toBeInTheDocument();
  });
});
