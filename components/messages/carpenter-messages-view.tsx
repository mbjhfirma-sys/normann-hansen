"use client";

import { useState } from "react";
import { BroadcastFeed, DirectThread } from "./message-thread";
import { MessageComposer } from "./message-composer";
import { MarkRead } from "./mark-read";
import type { MessageItem } from "@/lib/data/messages";
import { sendDirectMessageAction, markThreadReadAction } from "@/app/(carpenter)/mine-beskeder/actions";

type Tab = "broadcast" | "direct";

function TabDot() {
  return <span className="w-1.5 h-1.5 rounded-full bg-error absolute top-1.5 right-1.5" aria-label="Ulæste beskeder" />;
}

export function CarpenterMessagesView({
  broadcastMessages,
  directMessages,
  currentUserId,
  ownerContact,
  broadcastUnreadCount,
  directUnreadCount,
}: {
  broadcastMessages: MessageItem[];
  directMessages: MessageItem[];
  currentUserId: number;
  ownerContact: { id: number; name: string } | null;
  broadcastUnreadCount: number;
  directUnreadCount: number;
}) {
  const [tab, setTab] = useState<Tab>("broadcast");
  const showComposer = tab === "direct" && ownerContact != null;

  return (
    <div className="flex flex-col h-[calc(100vh-136px)] min-h-[480px] bg-surface-container-lowest rounded-xl border border-surface-variant overflow-hidden">
      <MarkRead key={tab} action={() => markThreadReadAction(tab === "broadcast" ? null : (ownerContact?.id ?? null))} />

      <div className="px-5 py-4 border-b border-surface-variant flex items-center gap-3 shrink-0">
        <div className="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[20px] text-on-primary-container">chat</span>
        </div>
        <div>
          <h2 className="font-title-lg text-title-lg text-on-surface">Beskeder</h2>
          <p className="font-label-md text-label-md text-on-surface-variant">
            {tab === "broadcast" ? "Synlig for hele holdet" : ownerContact ? `Direkte besked til ${ownerContact.name}` : "Ingen ejer at skrive til"}
          </p>
        </div>
      </div>

      <div className="flex gap-1 mx-4 mt-3 p-1 bg-surface-container-low rounded-lg shrink-0">
        <button
          type="button"
          onClick={() => setTab("broadcast")}
          className={
            tab === "broadcast"
              ? "relative flex-1 py-2 rounded-md bg-surface-container-lowest text-primary shadow-sm font-title-lg text-title-lg text-center transition-colors"
              : "relative flex-1 py-2 rounded-md text-on-surface-variant font-title-lg text-title-lg text-center transition-colors"
          }
        >
          Fælles
          {broadcastUnreadCount > 0 && <TabDot />}
        </button>
        <button
          type="button"
          onClick={() => setTab("direct")}
          className={
            tab === "direct"
              ? "relative flex-1 py-2 rounded-md bg-surface-container-lowest text-primary shadow-sm font-title-lg text-title-lg text-center transition-colors"
              : "relative flex-1 py-2 rounded-md text-on-surface-variant font-title-lg text-title-lg text-center transition-colors"
          }
        >
          {ownerContact ? ownerContact.name : "Direkte"}
          {directUnreadCount > 0 && <TabDot />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === "broadcast" ? (
          <BroadcastFeed messages={broadcastMessages} />
        ) : ownerContact ? (
          <DirectThread messages={directMessages} currentUserId={currentUserId} />
        ) : (
          <p className="font-body-md text-body-md text-on-surface-variant">Ingen ejer fundet at skrive til.</p>
        )}
      </div>

      {showComposer && (
        <MessageComposer
          type="direct"
          recipientUserId={ownerContact!.id}
          placeholder={`Skriv til ${ownerContact!.name}...`}
          onSend={sendDirectMessageAction}
        />
      )}
    </div>
  );
}
