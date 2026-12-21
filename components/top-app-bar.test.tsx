import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TopAppBar } from "./top-app-bar";

vi.mock("@/app/actions", () => ({ markNotificationsReadAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const baseProps = { userName: "Micheal", notifications: [], searchProjects: [], searchCarpenters: [] };

describe("TopAppBar", () => {
  it("has no scroll shadow initially and gains one after scrolling", () => {
    render(<TopAppBar {...baseProps} />);
    const header = screen.getByRole("banner");
    expect(header).not.toHaveClass("shadow-sm");
    Object.defineProperty(window, "scrollY", { value: 10, configurable: true });
    fireEvent.scroll(window);
    expect(header).toHaveClass("shadow-sm");
  });

  it("offsets less from the left edge when collapsed", () => {
    const { rerender } = render(<TopAppBar {...baseProps} collapsed={false} />);
    expect(screen.getByRole("banner")).toHaveClass("lg:ml-64");
    rerender(<TopAppBar {...baseProps} collapsed={true} />);
    expect(screen.getByRole("banner")).toHaveClass("lg:ml-20");
  });
});
