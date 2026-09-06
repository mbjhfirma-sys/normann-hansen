import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BroadcastFeed, DirectThread } from "./message-thread";
import type { MessageItem } from "@/lib/data/messages";

function makeMessage(overrides: Partial<MessageItem> = {}): MessageItem {
  return {
    id: 1,
    type: "broadcast",
    senderUserId: 1,
    senderName: "Micheal",
    senderAvatarUrl: null,
    recipientUserId: null,
    body: "Godmorgen alle sammen",
    createdAt: new Date(),
    attachments: [],
    ...overrides,
  };
}

describe("BroadcastFeed", () => {
  it("shows the empty state when there are no messages", () => {
    render(<BroadcastFeed messages={[]} />);
    expect(screen.getByText("Ingen beskeder endnu.")).toBeInTheDocument();
  });

  it("renders a message with sender name and body", () => {
    render(<BroadcastFeed messages={[makeMessage()]} />);
    expect(screen.getByText("Micheal")).toBeInTheDocument();
    expect(screen.getByText("Godmorgen alle sammen")).toBeInTheDocument();
  });

  it("renders an image attachment inline and a file attachment as a download link", () => {
    render(
      <BroadcastFeed
        messages={[
          makeMessage({
            attachments: [
              { id: 1, blobUrl: "https://example.com/photo.jpg", filename: "photo.jpg", contentType: "image/jpeg" },
              { id: 2, blobUrl: "https://example.com/plan.pdf", filename: "plan.pdf", contentType: "application/pdf" },
            ],
          }),
        ]}
      />
    );
    expect(screen.getByAltText("photo.jpg")).toBeInTheDocument();
    expect(screen.getByText("plan.pdf")).toBeInTheDocument();
  });
});

describe("DirectThread", () => {
  it("shows the empty state when there are no messages", () => {
    render(<DirectThread messages={[]} currentUserId={1} />);
    expect(screen.getByText(/Ingen beskeder endnu/)).toBeInTheDocument();
  });

  it("aligns the current user's own messages differently from the other party's", () => {
    const { container } = render(
      <DirectThread
        messages={[
          makeMessage({ id: 1, senderUserId: 1, body: "Fra mig", type: "direct" }),
          makeMessage({ id: 2, senderUserId: 2, body: "Fra den anden", type: "direct" }),
        ]}
        currentUserId={1}
      />
    );
    const mineRow = screen.getByText("Fra mig").closest("div.flex.justify-end, div.flex.justify-start");
    const theirsRow = screen.getByText("Fra den anden").closest("div.flex.justify-end, div.flex.justify-start");
    expect(mineRow).toHaveClass("justify-end");
    expect(theirsRow).toHaveClass("justify-start");
    expect(container).toBeTruthy();
  });
});
