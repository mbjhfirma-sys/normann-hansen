import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TodaysTasks } from "./todays-tasks";

describe("TodaysTasks", () => {
  it("shows the Danish empty state when there are no tasks", () => {
    render(<TodaysTasks tasks={[]} />);
    expect(screen.getByText("Ingen opgaver for dette projekt.")).toBeInTheDocument();
  });

  it("maps each of the three task statuses to its checklist icon", () => {
    render(
      <TodaysTasks
        tasks={[
          { id: 1, title: "Demontering", status: "completed" },
          { id: 2, title: "Monter undertag", status: "in_progress" },
          { id: 3, title: "Afstandslister", status: "not_started" },
        ]}
      />
    );

    const completedRow = screen.getByText("Demontering").closest("div")!;
    expect(completedRow.querySelector(".material-symbols-outlined")?.textContent).toBe("check_circle");
    expect(screen.getByText("Demontering")).toHaveClass("line-through");

    const inProgressRow = screen.getByText("Monter undertag").closest("div")!;
    expect(inProgressRow.querySelector(".material-symbols-outlined")?.textContent).toBe("pending");

    const pendingRow = screen.getByText("Afstandslister").closest("div")!;
    expect(pendingRow.querySelector(".material-symbols-outlined")?.textContent).toBe("radio_button_unchecked");
  });

  it("renders the section heading", () => {
    render(<TodaysTasks tasks={[{ id: 1, title: "x", status: "not_started" }]} />);
    expect(screen.getByText("DAGENS OPGAVER")).toBeInTheDocument();
  });

  it("shows how many of today's tasks are completed", () => {
    render(
      <TodaysTasks
        tasks={[
          { id: 1, title: "Demontering", status: "completed" },
          { id: 2, title: "Monter undertag", status: "in_progress" },
          { id: 3, title: "Afstandslister", status: "not_started" },
        ]}
      />
    );
    expect(screen.getByText("1 af 3")).toBeInTheDocument();
  });

  it("omits the count when there are no tasks", () => {
    render(<TodaysTasks tasks={[]} />);
    expect(screen.queryByText(/af \d/)).not.toBeInTheDocument();
  });
});
