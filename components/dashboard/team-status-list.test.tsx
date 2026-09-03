import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TeamStatusList } from "./team-status-list";

describe("TeamStatusList", () => {
  it("renders the Danish status label and project for each member", () => {
    render(
      <TeamStatusList
        members={[
          {
            user: { id: 1, name: "Mads Jensen", avatarUrl: null },
            status: "working",
            currentProjectName: "Nyt tag",
            startTime: "07:02",
            scheduledStart: "07:00",
          },
          {
            user: { id: 2, name: "Anders Larsen", avatarUrl: null },
            status: "not_started",
            currentProjectName: null,
            startTime: null,
            scheduledStart: "08:00",
          },
        ]}
      />
    );
    expect(screen.getByText(/Arbejder/)).toBeInTheDocument();
    expect(screen.getByText(/Ikke startet/)).toBeInTheDocument();
    expect(screen.getByText(/Nyt tag/)).toBeInTheDocument();
  });

  it("shows the actual clock-in time and 'Nu' for a working member", () => {
    render(
      <TeamStatusList
        members={[
          {
            user: { id: 1, name: "Mads Jensen", avatarUrl: null },
            status: "working",
            currentProjectName: "Nyt tag",
            startTime: "07:02",
            scheduledStart: "07:00",
          },
        ]}
      />
    );
    expect(
      screen.getByText((_, el) => el?.textContent === "07:02arrow_right_altNu", { selector: "p" })
    ).toBeInTheDocument();
  });

  it("shows the dimmed 'Planlagt: HH:MM' row for a not-started member instead of an actual time", () => {
    render(
      <TeamStatusList
        members={[
          {
            user: { id: 2, name: "Anders Larsen", avatarUrl: null },
            status: "not_started",
            currentProjectName: null,
            startTime: null,
            scheduledStart: "08:00",
          },
        ]}
      />
    );
    expect(screen.getByText("Planlagt: 08:00")).toBeInTheDocument();
  });

  it("shows the dimmed 'Planlagt: HH:MM' row for an absent member", () => {
    render(
      <TeamStatusList
        members={[
          {
            user: { id: 3, name: "Jonas Nielsen", avatarUrl: null },
            status: "absent",
            currentProjectName: null,
            startTime: null,
            scheduledStart: "07:00",
          },
        ]}
      />
    );
    expect(screen.getByText(/Fraværende/)).toBeInTheDocument();
    expect(screen.getByText("Planlagt: 07:00")).toBeInTheDocument();
  });

  it("renders no scheduled-time row when a not-started member has no scheduled start", () => {
    render(
      <TeamStatusList
        members={[
          {
            user: { id: 4, name: "Peter Hansen", avatarUrl: null },
            status: "not_started",
            currentProjectName: null,
            startTime: null,
            scheduledStart: null,
          },
        ]}
      />
    );
    expect(screen.queryByText(/Planlagt:/)).not.toBeInTheDocument();
  });

  it('links "Se Alle" to the employees page', () => {
    render(<TeamStatusList members={[]} />);
    expect(screen.getByRole("link", { name: "Se Alle" })).toHaveAttribute("href", "/medarbejdere");
  });

  it("renders the on_break status dot as bg-tertiary, matching the carpenter side's own on_break treatment, not the shared lib/status-labels.ts bg-primary/50", () => {
    const { container } = render(
      <TeamStatusList
        members={[
          {
            user: { id: 5, name: "Lars Petersen", avatarUrl: null },
            status: "on_break",
            currentProjectName: "Nyt tag",
            startTime: "07:02",
            scheduledStart: "07:00",
          },
        ]}
      />
    );
    const dots = container.querySelectorAll(".bg-tertiary");
    // Both the avatar-corner status ring and the inline text-row dot should
    // pick up the override.
    expect(dots).toHaveLength(2);
    expect(container.querySelectorAll(".bg-primary\\/50")).toHaveLength(0);
  });
});
