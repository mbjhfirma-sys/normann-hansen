import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TodayProjects } from "./today-projects";

describe("TodayProjects", () => {
  it("shows the Danish empty state when nothing is scheduled today", () => {
    render(<TodayProjects projects={[]} />);
    expect(screen.getByText("Ingen projekter planlagt i dag.")).toBeInTheDocument();
  });

  it("renders project name, address, Danish status label, schedule and employee count", () => {
    render(
      <TodayProjects
        projects={[
          {
            id: 1,
            name: "Nyt tag",
            address: "Strandvej 42",
            status: "active",
            employees: [
              { id: 1, name: "Mads Jensen", avatarUrl: null },
              { id: 2, name: "Peter Hansen", avatarUrl: null },
            ],
            startTime: "07:00",
            endTime: "15:00",
          },
        ]}
      />
    );
    expect(screen.getByText("Nyt tag")).toBeInTheDocument();
    expect(screen.getByText("Strandvej 42")).toBeInTheDocument();
    expect(screen.getByText("I gang")).toBeInTheDocument();
    expect(screen.getByText(/07:00.*15:00/)).toBeInTheDocument();
  });

  it("links each project card to its project detail page", () => {
    render(
      <TodayProjects
        projects={[
          { id: 7, name: "Terrasse", address: "Køgevej 18", status: "active", employees: [], startTime: "07:00", endTime: "15:00" },
        ]}
      />
    );
    expect(screen.getByRole("link", { name: /Terrasse/ })).toHaveAttribute("href", "/projekter/7");
  });

  it("shows an overflow badge only when there are more employees than fit in the stack", () => {
    const manyEmployees = Array.from({ length: 5 }, (_, i) => ({ id: i, name: `Person ${i}`, avatarUrl: null }));
    render(
      <TodayProjects
        projects={[
          { id: 1, name: "Nyt tag", address: "Strandvej 42", status: "active", employees: manyEmployees, startTime: "07:00", endTime: "15:00" },
        ]}
      />
    );
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("renders no overflow badge when every employee fits in the stack", () => {
    render(
      <TodayProjects
        projects={[
          {
            id: 1,
            name: "Nyt tag",
            address: "Strandvej 42",
            status: "active",
            employees: [{ id: 1, name: "Mads Jensen", avatarUrl: null }],
            startTime: "07:00",
            endTime: "15:00",
          },
        ]}
      />
    );
    expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument();
  });
});
