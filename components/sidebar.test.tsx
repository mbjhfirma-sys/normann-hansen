import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { Sidebar } from "./sidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/projekter",
}));

vi.mock("@/app/actions", () => ({
  signOutAction: vi.fn(),
}));

describe("Sidebar", () => {
  beforeEach(() => {
    cleanup();
  });

  it("marks the current section as active", () => {
    render(<Sidebar />);
    const projectsLink = screen.getByText("Projekter").closest("a");
    expect(projectsLink).toHaveClass("text-primary");
  });

  it("renders all five owner sections", () => {
    render(<Sidebar />);
    for (const label of ["Dashboard", "Kalender", "Projekter", "Medarbejdere", "Timer"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("renders the settings link in the footer", () => {
    render(<Sidebar />);
    expect(screen.getByText("Indstillinger").closest("a")).toHaveAttribute("href", "/indstillinger");
  });

  it("renders a sign-out button in the footer", () => {
    render(<Sidebar />);
    expect(screen.getByText("Log ud").closest("button")).toHaveAttribute("type", "submit");
  });
});
