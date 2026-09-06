import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, deleteTestUser } from "@/db/test-helpers";
import {
  sendMessage,
  getBroadcastMessages,
  getDirectMessages,
  listConversationsForOwner,
  getOwnerContact,
  markThreadRead,
  getUnreadSummary,
} from "./messages";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];

afterEach(async () => {
  for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("sendMessage / getBroadcastMessages", () => {
  it("lets the owner broadcast a message that any carpenter can read", async () => {
    const owner = await createTestUser({ role: "owner", name: "Test Owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await sendMessage(ownerSession(owner.id), { type: "broadcast", body: "Godmorgen alle sammen" });

    const asOwner = await getBroadcastMessages(ownerSession(owner.id));
    const asCarpenter = await getBroadcastMessages(carpenterSession(carpenter.id));
    expect(asOwner.some((m) => m.body === "Godmorgen alle sammen" && m.senderName === "Test Owner")).toBe(true);
    expect(asCarpenter.some((m) => m.body === "Godmorgen alle sammen")).toBe(true);
  });

  it("rejects a carpenter trying to broadcast", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(sendMessage(carpenterSession(carpenter.id), { type: "broadcast", body: "Hej" })).rejects.toThrow(
      "Not authorized"
    );
  });

  it("rejects a message with no body and no attachments", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(sendMessage(ownerSession(owner.id), { type: "broadcast" })).rejects.toThrow(
      "Skriv en besked eller vedhæft en fil"
    );
  });

  it("saves attachments alongside a message and returns them on read", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await sendMessage(ownerSession(owner.id), {
      type: "broadcast",
      body: "Se tegningen",
      attachments: [{ blobUrl: "https://example.com/plan.pdf", filename: "plan.pdf", contentType: "application/pdf" }],
    });

    const messages = await getBroadcastMessages(ownerSession(owner.id));
    const found = messages.find((m) => m.body === "Se tegningen");
    expect(found?.attachments).toEqual([
      expect.objectContaining({ filename: "plan.pdf", contentType: "application/pdf", blobUrl: "https://example.com/plan.pdf" }),
    ]);
  });
});

describe("sendMessage / getDirectMessages (direct)", () => {
  it("lets the owner and a carpenter exchange direct messages, each seeing both sides", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await sendMessage(ownerSession(owner.id), { type: "direct", recipientUserId: carpenter.id, body: "Kan du møde kl 7?" });
    await sendMessage(carpenterSession(carpenter.id), { type: "direct", recipientUserId: owner.id, body: "Ja, det kan jeg" });

    const fromOwnerView = await getDirectMessages(ownerSession(owner.id), carpenter.id);
    const fromCarpenterView = await getDirectMessages(carpenterSession(carpenter.id), owner.id);

    expect(fromOwnerView.map((m) => m.body)).toEqual(["Kan du møde kl 7?", "Ja, det kan jeg"]);
    expect(fromCarpenterView.map((m) => m.body)).toEqual(["Kan du møde kl 7?", "Ja, det kan jeg"]);
  });

  it("rejects a carpenter trying to open a thread with another carpenter", async () => {
    const carpenterA = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterB.id);

    await expect(getDirectMessages(carpenterSession(carpenterA.id), carpenterB.id)).rejects.toThrow("Not authorized");
    await expect(
      sendMessage(carpenterSession(carpenterA.id), { type: "direct", recipientUserId: carpenterB.id, body: "Hej" })
    ).rejects.toThrow("Not authorized");
  });

  it("keeps one carpenter's thread with the owner separate from another's", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenterA = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterB.id);

    await sendMessage(ownerSession(owner.id), { type: "direct", recipientUserId: carpenterA.id, body: "Til A" });
    await sendMessage(ownerSession(owner.id), { type: "direct", recipientUserId: carpenterB.id, body: "Til B" });

    const threadA = await getDirectMessages(ownerSession(owner.id), carpenterA.id);
    const threadB = await getDirectMessages(ownerSession(owner.id), carpenterB.id);
    expect(threadA.map((m) => m.body)).toEqual(["Til A"]);
    expect(threadB.map((m) => m.body)).toEqual(["Til B"]);
  });
});

describe("listConversationsForOwner", () => {
  it("lists every carpenter with their most recent direct message, most recent first", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenterA = await createTestUser({ role: "carpenter", name: "Carpenter A" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter", name: "Carpenter B" });
    cleanupUsers.push(carpenterB.id);

    await sendMessage(ownerSession(owner.id), { type: "direct", recipientUserId: carpenterA.id, body: "Første" });
    await sendMessage(carpenterSession(carpenterB.id), { type: "direct", recipientUserId: owner.id, body: "Anden, nyere" });

    const conversations = await listConversationsForOwner(ownerSession(owner.id));
    const a = conversations.find((c) => c.userId === carpenterA.id)!;
    const b = conversations.find((c) => c.userId === carpenterB.id)!;
    expect(a.lastMessage).toBe("Første");
    expect(a.lastMessageFromMe).toBe(true);
    expect(b.lastMessage).toBe("Anden, nyere");
    expect(b.lastMessageFromMe).toBe(false);
    // B's message came second, so B should be sorted before A (most recent first).
    expect(conversations.map((c) => c.userId).indexOf(carpenterB.id)).toBeLessThan(
      conversations.map((c) => c.userId).indexOf(carpenterA.id)
    );
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(listConversationsForOwner(carpenterSession(carpenter.id))).rejects.toThrow("Not authorized");
  });
});

describe("getOwnerContact", () => {
  it("returns an owner for a carpenter to message", async () => {
    // Doesn't assert *which* owner: the dev DB may already have a real seeded
    // owner alongside this test's, and getOwnerContact makes no ordering
    // promise between them (the real app only ever has one).
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    const contact = await getOwnerContact(carpenterSession(carpenter.id));
    expect(contact).not.toBeNull();
    expect(typeof contact?.id).toBe("number");
  });

  it("rejects an owner session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(getOwnerContact(ownerSession(owner.id))).rejects.toThrow("Not authorized");
  });
});

describe("markThreadRead / getUnreadSummary", () => {
  it("counts a new direct message as unread for the recipient until they mark the thread read", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await sendMessage(ownerSession(owner.id), { type: "direct", recipientUserId: carpenter.id, body: "Hej" });

    const beforeRead = await getUnreadSummary(carpenterSession(carpenter.id));
    expect(beforeRead.directUnreadByUserId[owner.id]).toBe(1);
    expect(beforeRead.totalUnreadCount).toBeGreaterThanOrEqual(1);

    await markThreadRead(carpenterSession(carpenter.id), owner.id);

    const afterRead = await getUnreadSummary(carpenterSession(carpenter.id));
    expect(afterRead.directUnreadByUserId[owner.id] ?? 0).toBe(0);
  });

  it("never counts the caller's own sent messages as unread for themself", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await sendMessage(ownerSession(owner.id), { type: "direct", recipientUserId: carpenter.id, body: "Fra mig" });

    const ownerSummary = await getUnreadSummary(ownerSession(owner.id));
    expect(ownerSummary.directUnreadByUserId[carpenter.id] ?? 0).toBe(0);
  });

  it("marks a broadcast read relative to however many broadcasts already existed", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    const before = await getUnreadSummary(carpenterSession(carpenter.id));
    await sendMessage(ownerSession(owner.id), { type: "broadcast", body: "Nyt opslag" });
    const afterSend = await getUnreadSummary(carpenterSession(carpenter.id));
    expect(afterSend.broadcastUnreadCount).toBe(before.broadcastUnreadCount + 1);

    await markThreadRead(carpenterSession(carpenter.id), null);
    const afterRead = await getUnreadSummary(carpenterSession(carpenter.id));
    expect(afterRead.broadcastUnreadCount).toBe(0);
  });

  it("keeps each carpenter's direct thread with the owner counted separately", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenterA = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterB.id);

    await sendMessage(carpenterSession(carpenterA.id), { type: "direct", recipientUserId: owner.id, body: "Fra A" });
    await sendMessage(carpenterSession(carpenterB.id), { type: "direct", recipientUserId: owner.id, body: "Fra B" });

    await markThreadRead(ownerSession(owner.id), carpenterA.id);

    const summary = await getUnreadSummary(ownerSession(owner.id));
    expect(summary.directUnreadByUserId[carpenterA.id] ?? 0).toBe(0);
    expect(summary.directUnreadByUserId[carpenterB.id]).toBe(1);
  });
});
