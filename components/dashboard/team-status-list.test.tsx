import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TeamStatusList } from "./team-status-list";

describe("TeamStatusList", () => {
  it("renders the Danish status label for each member", () => {
    render(
      <TeamStatusList
        members={[
          { user: { id: 1, name: "Mads Jensen", avatarUrl: null }, status: "working", currentProjectName: "Nyt tag", startTime: "07:02" },
          { user: { id: 2, name: "Anders Larsen", avatarUrl: null }, status: "not_started", currentProjectName: null, startTime: null },
        ]}
      />
    );
    expect(screen.getByText(/Arbejder/)).toBeInTheDocument();
    expect(screen.getByText(/Ikke startet/)).toBeInTheDocument();
  });
});
