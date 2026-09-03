import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CarpenterNav } from "./carpenter-nav";

vi.mock("next/navigation", () => ({
  usePathname: () => "/hjem",
}));

describe("CarpenterNav", () => {
  it("gives the active tab the primary-container pill treatment", () => {
    render(<CarpenterNav />);
    const activeLink = screen.getByText("Hjem").closest("a");
    expect(activeLink).toHaveClass("bg-primary-container", "text-on-primary-container", "rounded-xl");
  });

  it("leaves inactive tabs without the pill background", () => {
    render(<CarpenterNav />);
    const inactiveLink = screen.getByText("Kalender").closest("a");
    expect(inactiveLink).not.toHaveClass("bg-primary-container");
    expect(inactiveLink).toHaveClass("text-on-surface-variant");
  });

  it("renders all four carpenter tabs", () => {
    render(<CarpenterNav />);
    for (const label of ["Hjem", "Kalender", "Projekter", "Timer"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });
});
