import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ConversationList } from "./conversation-list";
import type { ConversationSummary } from "@/lib/data/messages";

const conversations: ConversationSummary[] = [
  {
    userId: 1,
    name: "Mads Jensen",
    avatarUrl: null,
    lastMessage: "Er der styr på taget?",
    lastMessageAt: new Date(),
    lastMessageFromMe: true,
  },
  {
    userId: 2,
    name: "Peter Hansen",
    avatarUrl: null,
    lastMessage: null,
    lastMessageAt: null,
    lastMessageFromMe: false,
  },
];

function renderList(overrides: Partial<React.ComponentProps<typeof ConversationList>> = {}) {
  return render(
    <ConversationList
      conversations={conversations}
      activeUserId={null}
      broadcastUnreadCount={0}
      directUnreadByUserId={{}}
      {...overrides}
    />
  );
}

describe("ConversationList", () => {
  it("always shows the broadcast entry alongside every carpenter", () => {
    renderList();
    expect(screen.getByText("Alle medarbejdere")).toBeInTheDocument();
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Peter Hansen")).toBeInTheDocument();
  });

  it("prefixes the preview with 'Dig:' when the owner sent the last message", () => {
    renderList();
    expect(screen.getByText(/Dig: Er der styr på taget\?/)).toBeInTheDocument();
  });

  it("shows a no-messages placeholder for a carpenter with no history", () => {
    renderList();
    expect(screen.getByText("Ingen beskeder endnu")).toBeInTheDocument();
  });

  it("links each carpenter row to their own thread", () => {
    renderList();
    expect(screen.getByText("Mads Jensen").closest("a")).toHaveAttribute("href", "/beskeder?with=1");
    expect(screen.getByText("Alle medarbejdere").closest("a")).toHaveAttribute("href", "/beskeder?view=thread");
  });

  it("shows an unread dot on the broadcast entry when there are unread broadcasts", () => {
    renderList({ broadcastUnreadCount: 2 });
    expect(screen.getByText("Alle medarbejdere").closest("a")!.querySelector('[aria-label="Ulæste beskeder"]')).toBeInTheDocument();
  });

  it("bolds a carpenter's name and shows a dot when they have unread messages", () => {
    renderList({ directUnreadByUserId: { 1: 3 } });
    const madsRow = screen.getByText("Mads Jensen").closest("a")!;
    expect(madsRow.querySelector('[aria-label="Ulæste beskeder"]')).toBeInTheDocument();
    expect(screen.getByText("Mads Jensen")).toHaveClass("font-bold");
  });

  it("does not show an unread dot for a carpenter with no unread messages", () => {
    renderList({ directUnreadByUserId: { 1: 3 } });
    const peterRow = screen.getByText("Peter Hansen").closest("a")!;
    expect(peterRow.querySelector('[aria-label="Ulæste beskeder"]')).not.toBeInTheDocument();
  });

  it("filters rows by the search box, matching either a carpenter's name or the broadcast entry", () => {
    renderList();
    fireEvent.change(screen.getByPlaceholderText("Søg i beskeder"), { target: { value: "Mads" } });
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.queryByText("Peter Hansen")).not.toBeInTheDocument();
    expect(screen.queryByText("Alle medarbejdere")).not.toBeInTheDocument();
  });

  it("shows only unread rows under the Ulæst tab, and hides the tab entirely when nothing is unread", () => {
    const { rerender } = renderList();
    expect(screen.queryByText(/Ulæst/)).not.toBeInTheDocument();

    rerender(
      <ConversationList
        conversations={conversations}
        activeUserId={null}
        broadcastUnreadCount={0}
        directUnreadByUserId={{ 1: 2 }}
      />
    );
    fireEvent.click(screen.getByText(/Ulæst/));
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.queryByText("Peter Hansen")).not.toBeInTheDocument();
    expect(screen.queryByText("Alle medarbejdere")).not.toBeInTheDocument();
  });

  it("hides the broadcast entry under the Direkte tab", () => {
    renderList();
    fireEvent.click(screen.getByText("Direkte"));
    expect(screen.queryByText("Alle medarbejdere")).not.toBeInTheDocument();
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Peter Hansen")).toBeInTheDocument();
  });

  it("shows only the broadcast entry under the Fælles tab", () => {
    renderList();
    fireEvent.click(screen.getByText("Fælles"));
    expect(screen.getByText("Alle medarbejdere")).toBeInTheDocument();
    expect(screen.queryByText("Mads Jensen")).not.toBeInTheDocument();
    expect(screen.queryByText("Peter Hansen")).not.toBeInTheDocument();
  });

  it("shows a no-matches placeholder when a filter and search combination has no rows", () => {
    renderList();
    fireEvent.click(screen.getByText("Direkte"));
    fireEvent.change(screen.getByPlaceholderText("Søg i beskeder"), { target: { value: "Nobody" } });
    expect(screen.getByText("Ingen beskeder matcher.")).toBeInTheDocument();
  });
});
