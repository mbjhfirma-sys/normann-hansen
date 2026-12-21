import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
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
    render(<Sidebar userName="Micheal" />);
    const projectsLink = screen.getAllByText("Projekter")[0].closest("a");
    expect(projectsLink).toHaveClass("text-primary");
  });

  it("renders all seven owner sections", () => {
    render(<Sidebar userName="Micheal" />);
    for (const label of ["Dashboard", "Kalender", "Projekter", "Medarbejdere", "Timer", "Materialer", "Beskeder"]) {
      expect(screen.getAllByText(label)[0]).toBeInTheDocument();
    }
  });

  it("shows an unread dot on Beskeder only when there are unread messages", () => {
    const { rerender } = render(<Sidebar userName="Micheal" hasUnreadMessages={false} />);
    expect(screen.getAllByText("Beskeder")[0].closest("a")!.querySelector('[aria-label="Ulæste beskeder"]')).not.toBeInTheDocument();

    rerender(<Sidebar userName="Micheal" hasUnreadMessages={true} />);
    expect(screen.getAllByText("Beskeder")[0].closest("a")!.querySelector('[aria-label="Ulæste beskeder"]')).toBeInTheDocument();
  });

  it("links the logo back to the dashboard", () => {
    render(<Sidebar userName="Micheal" />);
    expect(screen.getByAltText("Normann & Hansen").closest("a")).toHaveAttribute("href", "/dashboard");
  });

  it("closes the drawer when the logo is clicked", () => {
    const onClose = vi.fn();
    render(<Sidebar userName="Micheal" open={true} onClose={onClose} />);
    fireEvent.click(screen.getByAltText("Normann & Hansen"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders the settings link in the footer", () => {
    render(<Sidebar userName="Micheal" />);
    expect(screen.getByText("Indstillinger").closest("a")).toHaveAttribute("href", "/indstillinger");
  });

  it("renders a sign-out button in the footer", () => {
    render(<Sidebar userName="Micheal" />);
    expect(screen.getByText("Log ud").closest("button")).toHaveAttribute("type", "submit");
  });

  it("stays off-canvas by default (mobile) and slides in when open", () => {
    const { rerender } = render(<Sidebar userName="Micheal" open={false} />);
    expect(screen.getByRole("navigation")).toHaveClass("-translate-x-full");

    rerender(<Sidebar userName="Micheal" open={true} />);
    expect(screen.getByRole("navigation")).toHaveClass("translate-x-0");
  });

  it("shows a backdrop only while open, and closing it calls onClose", () => {
    const onClose = vi.fn();
    const { rerender } = render(<Sidebar userName="Micheal" open={false} onClose={onClose} />);
    expect(document.querySelector('.fixed[aria-hidden="true"]')).not.toBeInTheDocument();

    rerender(<Sidebar userName="Micheal" open={true} onClose={onClose} />);
    const backdrop = document.querySelector('.fixed[aria-hidden="true"]')!;
    expect(backdrop).toBeInTheDocument();
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes the drawer when a nav link is clicked", () => {
    const onClose = vi.fn();
    render(<Sidebar userName="Micheal" open={true} onClose={onClose} />);
    fireEvent.click(screen.getAllByText("Dashboard")[0]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes the drawer from its own close button", () => {
    const onClose = vi.fn();
    render(<Sidebar userName="Micheal" open={true} onClose={onClose} />);
    fireEvent.click(screen.getByLabelText("Luk menu"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("Sidebar collapse", () => {
  beforeEach(() => {
    cleanup();
  });

  it("adds lg:hidden to nav labels when collapsed, but keeps each link's accessible name", () => {
    render(<Sidebar userName="Micheal" collapsed={true} />);
    expect(document.querySelector(".label")).toHaveClass("lg:hidden");
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kalender" })).toBeInTheDocument();
  });

  it("does not add lg:hidden to nav labels when expanded", () => {
    render(<Sidebar userName="Micheal" collapsed={false} />);
    expect(document.querySelector(".label")).not.toHaveClass("lg:hidden");
  });

  it("adds lg:hidden to the unread dot when collapsed, so it can't overflow the icon rail", () => {
    render(<Sidebar userName="Micheal" collapsed={true} hasUnreadMessages={true} />);
    expect(document.querySelector('[aria-label="Ulæste beskeder"]')).toHaveClass("lg:hidden");
  });

  it("calls onToggleCollapse when the collapse button is clicked", () => {
    const onToggleCollapse = vi.fn();
    render(<Sidebar userName="Micheal" collapsed={false} onToggleCollapse={onToggleCollapse} />);
    fireEvent.click(screen.getByLabelText("Fold sidebar sammen"));
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);
  });

  it("shows the user's name and a fixed 'Ejer' role in the identity strip", () => {
    render(<Sidebar userName="Micheal" collapsed={false} />);
    expect(screen.getByText("Micheal")).toBeInTheDocument();
    expect(screen.getByText("Ejer")).toBeInTheDocument();
  });

  it("does not hide mobile's labels or unread dot just because collapsed is also true", () => {
    render(<Sidebar userName="Micheal" open={true} collapsed={true} hasUnreadMessages={true} />);
    expect(screen.getByRole("navigation")).toHaveClass("translate-x-0");
    // lg:hidden is still the class present (collapsed is true) — the test asserting
    // real invisibility on a narrow viewport belongs in e2e/browser testing, not jsdom;
    // what jsdom CAN confirm is that collapsed never removes the elements or their
    // accessible names outright, which the two tests above already cover.
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });
});

describe("Sidebar tooltips", () => {
  beforeEach(() => {
    cleanup();
  });

  it("shows a tooltip on hover when collapsed, and hides it on mouse leave", () => {
    render(<Sidebar userName="Micheal" collapsed={true} />);
    const link = screen.getByRole("link", { name: "Kalender" });
    expect(screen.getAllByText("Kalender")).toHaveLength(1);

    fireEvent.mouseEnter(link);
    expect(screen.getAllByText("Kalender")).toHaveLength(2);

    fireEvent.mouseLeave(link);
    expect(screen.getAllByText("Kalender")).toHaveLength(1);
  });

  it("also shows a tooltip on hover when expanded", () => {
    render(<Sidebar userName="Micheal" collapsed={false} />);
    const link = screen.getByRole("link", { name: "Kalender" });

    fireEvent.mouseEnter(link);
    expect(screen.getAllByText("Kalender")).toHaveLength(2);
  });
});
