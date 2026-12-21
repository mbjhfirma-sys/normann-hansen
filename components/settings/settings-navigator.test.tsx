import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { SettingsNavigator } from "./settings-navigator";
import { ToastProvider } from "@/components/ui/toast";

vi.mock("@/app/(owner)/indstillinger/actions", () => ({
  updatePasswordAction: vi.fn(),
  updateCompanySettingsAction: vi.fn(),
  updateAccountAction: vi.fn(),
  updateWorkHoursAction: vi.fn(),
  updateBonusRateAction: vi.fn(),
  addExternalContactAction: vi.fn(),
  removeExternalContactAction: vi.fn(),
}));

const baseProps = {
  companySettings: { name: "Normann & Hansen ApS", cvr: null, address: null, logoUrl: null },
  weeklyHoursTarget: 37,
  bonusRatePerHour: 150,
  profile: { name: "Michael Hansen", username: "michael", email: null, phone: null },
  externalContacts: [],
};

describe("SettingsNavigator", () => {
  beforeEach(() => {
    cleanup();
  });

  it("marks Firma as active by default, with a filled icon", () => {
    render(
      <ToastProvider>
        <SettingsNavigator {...baseProps} />
      </ToastProvider>
    );
    const firmaButton = screen.getByRole("button", { name: /Firma/ });
    expect(firmaButton).toHaveAttribute("aria-current", "true");
    expect(firmaButton.querySelector(".material-symbols-outlined")).toHaveClass("icon-fill");
  });

  it("switches section and active state on click", () => {
    render(
      <ToastProvider>
        <SettingsNavigator {...baseProps} />
      </ToastProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: /Konto/ }));

    expect(screen.getByRole("button", { name: /Konto/ })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: /Firma/ })).not.toHaveAttribute("aria-current", "true");
    expect(screen.getByText("Min konto")).toBeInTheDocument();
  });
});
