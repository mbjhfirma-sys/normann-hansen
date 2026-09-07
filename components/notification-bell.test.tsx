import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { NotificationBell } from "./notification-bell";
import type { Notification } from "@/lib/data/notifications";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const notifications: Notification[] = [
  {
    id: "material-1",
    kind: "material_pending",
    message: "anmoder om 45x195 mm reglar (20 stk) til Nyt tag.",
    href: "/materialer",
    createdAt: new Date(),
    actorName: "Mads Jensen",
    read: false,
  },
  {
    id: "starting-1",
    kind: "project_starting",
    message: "Projekt Ny terrasse starter i morgen.",
    href: "/projekter/1",
    createdAt: new Date(Date.now() - 2 * 86400000),
    read: true,
  },
];

function renderBell(overrides: Partial<React.ComponentProps<typeof NotificationBell>> = {}) {
  const onMarkAllRead = vi.fn().mockResolvedValue(undefined);
  const utils = render(<NotificationBell notifications={notifications} onMarkAllRead={onMarkAllRead} {...overrides} />);
  return { ...utils, onMarkAllRead };
}

describe("NotificationBell", () => {
  it("shows an unread indicator on the bell only when something is unread", () => {
    const { rerender } = renderBell();
    expect(document.querySelector('button[aria-label="Notifikationer"] .bg-error')).toBeInTheDocument();

    rerender(<NotificationBell notifications={[notifications[1]]} onMarkAllRead={vi.fn()} />);
    expect(document.querySelector('button[aria-label="Notifikationer"] .bg-error')).not.toBeInTheDocument();
  });

  it("opens the dropdown and lists every notification under Alle by default", () => {
    renderBell();
    fireEvent.click(screen.getByLabelText("Notifikationer"));
    expect(screen.getByText("Notifikationer", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText(/anmoder om 45x195/)).toBeInTheDocument();
    expect(screen.getByText(/Ny terrasse starter i morgen/)).toBeInTheDocument();
  });

  it("shows the actor's name in bold with an initials avatar, and a kind icon when there is no actor", () => {
    renderBell();
    fireEvent.click(screen.getByLabelText("Notifikationer"));
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("MJ")).toBeInTheDocument(); // Avatar initials for the actor-bearing notification
    expect(screen.getByText("calendar_month")).toBeInTheDocument(); // icon fallback for the actor-less one
  });

  it("the Ulæst tab shows the unread count and filters to only unread items", () => {
    renderBell();
    fireEvent.click(screen.getByLabelText("Notifikationer"));
    const unreadTab = screen.getByRole("button", { name: /Ulæst/ });
    expect(unreadTab).toHaveTextContent("1");

    fireEvent.click(unreadTab);
    expect(screen.getByText(/anmoder om 45x195/)).toBeInTheDocument();
    expect(screen.queryByText(/Ny terrasse starter i morgen/)).not.toBeInTheDocument();
  });

  it("shows an empty state on Ulæst when nothing is unread", () => {
    renderBell({ notifications: [notifications[1]] });
    fireEvent.click(screen.getByLabelText("Notifikationer"));
    fireEvent.click(screen.getByRole("button", { name: "Ulæst" }));
    expect(screen.getByText("Ingen ulæste notifikationer.")).toBeInTheDocument();
  });

  it("calls onMarkAllRead when the button is clicked, and disables it when nothing is unread", () => {
    const { onMarkAllRead } = renderBell();
    fireEvent.click(screen.getByLabelText("Notifikationer"));
    const button = screen.getByRole("button", { name: /Marker alle som læst/ });
    expect(button).not.toBeDisabled();
    fireEvent.click(button);
    expect(onMarkAllRead).toHaveBeenCalledTimes(1);
  });

  it("disables Marker alle som læst when there is nothing unread", () => {
    renderBell({ notifications: [notifications[1]] });
    fireEvent.click(screen.getByLabelText("Notifikationer"));
    expect(screen.getByRole("button", { name: /Marker alle som læst/ })).toBeDisabled();
  });

  it("closes the dropdown when clicking outside", () => {
    renderBell();
    fireEvent.click(screen.getByLabelText("Notifikationer"));
    expect(screen.getByText(/anmoder om 45x195/)).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByText(/anmoder om 45x195/)).not.toBeInTheDocument();
  });

  it("shows an empty state when there are no notifications at all", () => {
    renderBell({ notifications: [] });
    fireEvent.click(screen.getByLabelText("Notifikationer"));
    expect(screen.getByText("Ingen notifikationer endnu.")).toBeInTheDocument();
  });
});
