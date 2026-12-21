import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { OwnerShell } from "./owner-shell";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/app/actions", () => ({ signOutAction: vi.fn(), markNotificationsReadAction: vi.fn() }));
vi.mock("./live-updates", () => ({ LiveUpdates: () => null }));

const baseProps = {
  userName: "Micheal",
  notifications: [],
  hasUnreadMessages: false,
  searchProjects: [],
  searchCarpenters: [],
};

describe("OwnerShell collapse persistence", () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("defaults to expanded when nothing is stored", () => {
    render(<OwnerShell {...baseProps}><div /></OwnerShell>);
    expect(screen.getByLabelText("Fold sidebar sammen")).toBeInTheDocument();
  });

  it("restores a collapsed state from localStorage on mount", () => {
    localStorage.setItem("nh-sidebar-collapsed", "true");
    render(<OwnerShell {...baseProps}><div /></OwnerShell>);
    expect(screen.getByLabelText("Fold sidebar ud")).toBeInTheDocument();
  });

  it("persists the new state to localStorage when toggled", () => {
    render(<OwnerShell {...baseProps}><div /></OwnerShell>);
    fireEvent.click(screen.getByLabelText("Fold sidebar sammen"));
    expect(localStorage.getItem("nh-sidebar-collapsed")).toBe("true");
    expect(screen.getByLabelText("Fold sidebar ud")).toBeInTheDocument();
  });
});
