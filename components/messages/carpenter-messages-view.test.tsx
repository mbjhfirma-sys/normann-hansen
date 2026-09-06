import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { CarpenterMessagesView } from "./carpenter-messages-view";
import type { MessageItem } from "@/lib/data/messages";

vi.mock("@/app/(carpenter)/mine-beskeder/actions", () => ({
  sendDirectMessageAction: vi.fn(),
  markThreadReadAction: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const broadcastMessages: MessageItem[] = [
  {
    id: 1,
    type: "broadcast",
    senderUserId: 99,
    senderName: "Micheal",
    senderAvatarUrl: null,
    recipientUserId: null,
    body: "Husk sikkerhedssko på pladsen",
    createdAt: new Date(),
    attachments: [],
  },
];

function renderView(overrides: Partial<React.ComponentProps<typeof CarpenterMessagesView>> = {}) {
  return render(
    <ToastProvider>
      <CarpenterMessagesView
        broadcastMessages={broadcastMessages}
        directMessages={[]}
        currentUserId={1}
        ownerContact={{ id: 99, name: "Micheal" }}
        broadcastUnreadCount={0}
        directUnreadCount={0}
        {...overrides}
      />
    </ToastProvider>
  );
}

describe("CarpenterMessagesView", () => {
  it("shows the broadcast feed by default, with no composer", () => {
    renderView();
    expect(screen.getByText("Husk sikkerhedssko på pladsen")).toBeInTheDocument();
    expect(screen.queryByLabelText("Send")).not.toBeInTheDocument();
  });

  it("switches to the direct tab, named after the owner, and shows a composer", () => {
    renderView();
    fireEvent.click(screen.getByRole("button", { name: "Micheal" }));
    expect(screen.getByPlaceholderText("Skriv til Micheal...")).toBeInTheDocument();
    expect(screen.queryByText("Husk sikkerhedssko på pladsen")).not.toBeInTheDocument();
  });

  it("falls back to a placeholder when there is no owner to contact", () => {
    renderView({ ownerContact: null });
    fireEvent.click(screen.getByText("Direkte"));
    expect(screen.getByText("Ingen ejer fundet at skrive til.")).toBeInTheDocument();
  });

  it("shows an unread dot on a tab with unread messages", () => {
    renderView({ broadcastUnreadCount: 2 });
    expect(
      screen.getByRole("button", { name: /Fælles/ }).querySelector('[aria-label="Ulæste beskeder"]')
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Micheal$/ }).querySelector('[aria-label="Ulæste beskeder"]')
    ).not.toBeInTheDocument();
  });

  it("marks the broadcast thread read on load, then the direct thread when switching to it", async () => {
    const { markThreadReadAction } = await import("@/app/(carpenter)/mine-beskeder/actions");
    renderView();
    expect(markThreadReadAction).toHaveBeenCalledWith(null);

    fireEvent.click(screen.getByRole("button", { name: "Micheal" }));
    expect(markThreadReadAction).toHaveBeenCalledWith(99);
  });

  it("updates the header subtitle to match the active tab", () => {
    renderView();
    expect(screen.getByText("Synlig for hele holdet")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Micheal" }));
    expect(screen.getByText("Direkte besked til Micheal")).toBeInTheDocument();
  });

  it("shows a fallback subtitle when there is no owner to contact", () => {
    renderView({ ownerContact: null });
    fireEvent.click(screen.getByText("Direkte"));
    expect(screen.getByText("Ingen ejer at skrive til")).toBeInTheDocument();
  });
});
