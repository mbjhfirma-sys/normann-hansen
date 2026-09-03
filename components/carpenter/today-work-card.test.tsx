import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TodayWorkCard } from "./today-work-card";

const project = { id: 7, name: "Nyt tag", address: "Strandvej 42" };

describe("TodayWorkCard", () => {
  it("renders project name, address, schedule window and crew names", () => {
    render(
      <TodayWorkCard
        project={project}
        schedule={{ startTime: "07:00:00", endTime: "15:00:00" }}
        crew={[
          { id: 1, name: "Mads" },
          { id: 2, name: "Jonas" },
        ]}
      />
    );
    expect(screen.getByText("Nyt tag")).toBeInTheDocument();
    expect(screen.getByText("Strandvej 42")).toBeInTheDocument();
    expect(screen.getByText("07:00 – 15:00")).toBeInTheDocument();
    expect(screen.getByText("Mads, Jonas")).toBeInTheDocument();
  });

  it("links VIS PROJEKT to the project's Mine Projekter detail page", () => {
    render(<TodayWorkCard project={project} schedule={null} crew={[]} />);
    expect(screen.getByRole("link", { name: /VIS PROJEKT/ })).toHaveAttribute("href", "/mine-projekter/7");
  });

  it("omits the schedule row when there is no schedule entry for today", () => {
    render(<TodayWorkCard project={project} schedule={null} crew={[]} />);
    expect(screen.queryByText(/–/)).not.toBeInTheDocument();
  });

  it("links NAVIGER to a Google Maps search for the project address", () => {
    render(<TodayWorkCard project={project} schedule={null} crew={[]} />);
    const navLink = screen.getByRole("link", { name: /NAVIGER/ });
    expect(navLink).toHaveAttribute("href", expect.stringContaining(encodeURIComponent(project.address)));
    expect(navLink).toHaveAttribute("target", "_blank");
  });
});
