import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { OwnerShell } from "./owner-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/app/actions", () => ({
  signOutAction: vi.fn(),
  markNotificationsReadAction: vi.fn(),
}));

function renderShell() {
  return render(
    <OwnerShell userName="Micheal" notifications={[]} hasUnreadMessages={false} searchProjects={[]} searchCarpenters={[]}>
      <p>Side-indhold</p>
    </OwnerShell>
  );
}

describe("OwnerShell", () => {
  it("renders the page content alongside the sidebar and top bar", () => {
    renderShell();
    expect(screen.getByText("Side-indhold")).toBeInTheDocument();
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("keeps the sidebar closed until the top bar's menu button is clicked", () => {
    renderShell();
    expect(screen.getByRole("navigation")).toHaveClass("-translate-x-full");

    fireEvent.click(screen.getByLabelText("Åbn menu"));
    expect(screen.getByRole("navigation")).toHaveClass("translate-x-0");
  });

  it("closes the sidebar again from its own close button", () => {
    renderShell();
    fireEvent.click(screen.getByLabelText("Åbn menu"));
    fireEvent.click(screen.getByLabelText("Luk menu"));
    expect(screen.getByRole("navigation")).toHaveClass("-translate-x-full");
  });
});
