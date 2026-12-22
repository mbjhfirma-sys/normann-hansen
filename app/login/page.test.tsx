import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import LoginPage from "./page";

vi.mock("./actions", () => ({
  loginAction: vi.fn(async () => ({})),
}));

vi.mock("@/components/login-loader", () => ({
  LoginLoader: ({ onFinished }: { onFinished: () => void }) => {
    onFinished();
    return null;
  },
}));

describe("LoginPage", () => {
  const assignSpy = vi.fn();

  beforeEach(() => {
    assignSpy.mockClear();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, assign: assignSpy },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("navigates with a full page load after a successful login, not a soft client navigation", async () => {
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText("Brugernavn"), { target: { value: "michael" } });
    fireEvent.change(screen.getByLabelText("Adgangskode"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: /Log ind/ }));

    await waitFor(() => expect(assignSpy).toHaveBeenCalledWith("/"), { timeout: 2000 });
  });
});
