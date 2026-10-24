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
    render(<Sidebar />);
    const projectsLink = screen.getByText("Projekter").closest("a");
    expect(projectsLink).toHaveClass("text-primary");
  });

  it("renders all seven owner sections", () => {
    render(<Sidebar />);
    for (const label of ["Dashboard", "Kalender", "Projekter", "Medarbejdere", "Timer", "Materialer", "Beskeder"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("shows an unread dot on Beskeder only when there are unread messages", () => {
    const { rerender } = render(<Sidebar hasUnreadMessages={false} />);
    expect(screen.getByText("Beskeder").closest("a")!.querySelector('[aria-label="Ulæste beskeder"]')).not.toBeInTheDocument();

    rerender(<Sidebar hasUnreadMessages={true} />);
    expect(screen.getByText("Beskeder").closest("a")!.querySelector('[aria-label="Ulæste beskeder"]')).toBeInTheDocument();
  });

  it("links the logo back to the dashboard", () => {
    render(<Sidebar />);
    expect(screen.getByAltText("Normann & Hansen").closest("a")).toHaveAttribute("href", "/dashboard");
  });

  it("closes the drawer when the logo is clicked", () => {
    const onClose = vi.fn();
    render(<Sidebar open={true} onClose={onClose} />);
    fireEvent.click(screen.getByAltText("Normann & Hansen"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders the settings link in the footer", () => {
    render(<Sidebar />);
    expect(screen.getByText("Indstillinger").closest("a")).toHaveAttribute("href", "/indstillinger");
  });

  it("renders a sign-out button in the footer", () => {
    render(<Sidebar />);
    expect(screen.getByText("Log ud").closest("button")).toHaveAttribute("type", "submit");
  });

  it("stays off-canvas by default (mobile) and slides in when open", () => {
    const { rerender } = render(<Sidebar open={false} />);
    expect(screen.getByRole("navigation")).toHaveClass("-translate-x-full");

    rerender(<Sidebar open={true} />);
    expect(screen.getByRole("navigation")).toHaveClass("translate-x-0");
  });

  it("shows a backdrop only while open, and closing it calls onClose", () => {
    const onClose = vi.fn();
    const { rerender } = render(<Sidebar open={false} onClose={onClose} />);
    expect(document.querySelector('[aria-hidden="true"]')).not.toBeInTheDocument();

    rerender(<Sidebar open={true} onClose={onClose} />);
    const backdrop = document.querySelector('[aria-hidden="true"]')!;
    expect(backdrop).toBeInTheDocument();
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes the drawer when a nav link is clicked", () => {
    const onClose = vi.fn();
    render(<Sidebar open={true} onClose={onClose} />);
    fireEvent.click(screen.getByText("Dashboard"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes the drawer from its own close button", () => {
    const onClose = vi.fn();
    render(<Sidebar open={true} onClose={onClose} />);
    fireEvent.click(screen.getByLabelText("Luk menu"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
