import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { CarpenterSidebar } from "./carpenter-sidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/mine-projekter",
}));

vi.mock("@/app/actions", () => ({
  signOutAction: vi.fn(),
}));

describe("CarpenterSidebar", () => {
  beforeEach(() => {
    cleanup();
  });

  it("marks the current section as active", () => {
    render(<CarpenterSidebar />);
    const projectsLink = screen.getByText("Projekter").closest("a");
    expect(projectsLink).toHaveClass("text-primary");
  });

  it("renders all eight carpenter sections", () => {
    render(<CarpenterSidebar />);
    for (const label of ["Hjem", "Kalender", "Projekter", "Timer", "Materialer", "Beskeder", "Kontakter", "Indstillinger"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it("shows an unread dot on Beskeder only when there are unread messages", () => {
    const { rerender } = render(<CarpenterSidebar hasUnreadMessages={false} />);
    expect(screen.getByText("Beskeder").closest("a")!.querySelector('[aria-label="Ulæste beskeder"]')).not.toBeInTheDocument();

    rerender(<CarpenterSidebar hasUnreadMessages={true} />);
    expect(screen.getByText("Beskeder").closest("a")!.querySelector('[aria-label="Ulæste beskeder"]')).toBeInTheDocument();
  });

  it("renders a sign-out button in the footer", () => {
    render(<CarpenterSidebar />);
    expect(screen.getByText("Log ud").closest("button")).toHaveAttribute("type", "submit");
  });

  it("stays off-canvas by default (mobile) and slides in when open", () => {
    const { rerender } = render(<CarpenterSidebar open={false} />);
    expect(screen.getByRole("navigation")).toHaveClass("-translate-x-full");

    rerender(<CarpenterSidebar open={true} />);
    expect(screen.getByRole("navigation")).toHaveClass("translate-x-0");
  });

  it("shows a backdrop only while open, and closing it calls onClose", () => {
    const onClose = vi.fn();
    const { rerender } = render(<CarpenterSidebar open={false} onClose={onClose} />);
    expect(document.querySelector('[aria-hidden="true"]')).not.toBeInTheDocument();

    rerender(<CarpenterSidebar open={true} onClose={onClose} />);
    const backdrop = document.querySelector('[aria-hidden="true"]')!;
    expect(backdrop).toBeInTheDocument();
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes the drawer when a nav link is clicked", () => {
    const onClose = vi.fn();
    render(<CarpenterSidebar open={true} onClose={onClose} />);
    fireEvent.click(screen.getByText("Hjem"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes the drawer from its own close button", () => {
    const onClose = vi.fn();
    render(<CarpenterSidebar open={true} onClose={onClose} />);
    fireEvent.click(screen.getByLabelText("Luk menu"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
