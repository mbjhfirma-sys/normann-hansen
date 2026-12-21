"use client";

import { useEffect, useRef } from "react";
import { Avatar } from "@/components/ui/avatar";
import { formatRelativeCopenhagen } from "@/lib/time";
import type { MessageItem } from "@/lib/data/messages";

/**
 * Scrolls the thread's nearest scrollable ancestor to this sentinel whenever
 * the message list changes (new send, switched threads, page refresh) -
 * otherwise a thread with enough history to scroll opens showing the oldest
 * messages instead of the latest.
 */
function useScrollToLatest(messages: MessageItem[]) {
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);
  return bottomRef;
}

function AttachmentList({ attachments }: { attachments: MessageItem["attachments"] }) {
  if (attachments.length === 0) return null;
  const images = attachments.filter((a) => a.contentType.startsWith("image/"));
  const files = attachments.filter((a) => !a.contentType.startsWith("image/"));

  return (
    <div className="mt-2 flex flex-col gap-2">
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((img) => (
            <a key={img.id} href={img.blobUrl} target="_blank" rel="noreferrer" className="block w-28 h-28 rounded-lg overflow-hidden border border-surface-variant">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.blobUrl} alt={img.filename} className="w-full h-full object-cover" />
            </a>
          ))}
        </div>
      )}
      {files.map((file) => (
        <a
          key={file.id}
          href={file.blobUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors w-fit"
        >
          <span className="material-symbols-outlined text-[18px] text-on-surface-variant">description</span>
          <span className="font-body-md text-body-md text-on-surface underline">{file.filename}</span>
        </a>
      ))}
    </div>
  );
}

/** A left-aligned announcement feed — same layout regardless of who's viewing. */
export function BroadcastFeed({ messages }: { messages: MessageItem[] }) {
  const bottomRef = useScrollToLatest(messages);
  return (
    <div className="flex flex-col gap-4">
      {messages.length === 0 && <p className="font-body-md text-body-md text-on-surface-variant">Ingen beskeder endnu.</p>}
      {messages.map((m) => (
        <div key={m.id} className="flex gap-3 animate-nh-rise">
          <Avatar name={m.senderName} imageUrl={m.senderAvatarUrl} size={36} />
          <div className="flex-1">
            <div className="flex items-baseline gap-2">
              <span className="font-title-lg text-title-lg text-on-surface">{m.senderName}</span>
              <span className="font-label-md text-label-md text-on-surface-variant">{formatRelativeCopenhagen(m.createdAt)}</span>
            </div>
            {m.body && <p className="font-body-md text-body-md text-on-surface mt-0.5 whitespace-pre-wrap">{m.body}</p>}
            <AttachmentList attachments={m.attachments} />
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}

/** Classic two-sided chat bubbles: the caller's own messages align right. */
export function DirectThread({ messages, currentUserId }: { messages: MessageItem[]; currentUserId: number }) {
  const bottomRef = useScrollToLatest(messages);
  return (
    <div className="flex flex-col gap-3">
      {messages.length === 0 && <p className="font-body-md text-body-md text-on-surface-variant">Ingen beskeder endnu &mdash; sig hej.</p>}
      {messages.map((m) => {
        const isMine = m.senderUserId === currentUserId;
        return (
          <div key={m.id} className={`flex animate-nh-rise ${isMine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-md ${isMine ? "items-end" : "items-start"} flex flex-col`}>
              <div
                className={
                  isMine
                    ? "bg-primary text-on-primary rounded-2xl rounded-br-sm px-4 py-2.5 shadow-sm shadow-primary/10"
                    : "bg-surface-container-low text-on-surface rounded-2xl rounded-bl-sm px-4 py-2.5"
                }
              >
                {m.body && <p className="font-body-md text-body-md whitespace-pre-wrap">{m.body}</p>}
                <AttachmentList attachments={m.attachments} />
              </div>
              <span className="font-label-md text-label-md text-on-surface-variant mt-1 px-1">
                {formatRelativeCopenhagen(m.createdAt)}
              </span>
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
