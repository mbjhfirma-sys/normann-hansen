import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { listConversationsForOwner, getBroadcastMessages, getDirectMessages, getUnreadSummary } from "@/lib/data/messages";
import { ConversationList } from "@/components/messages/conversation-list";
import { BroadcastFeed, DirectThread } from "@/components/messages/message-thread";
import { MessageComposer } from "@/components/messages/message-composer";
import { MarkRead } from "@/components/messages/mark-read";
import { sendMessageAction, markThreadReadAction } from "./actions";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ with?: string; view?: string }> }) {
  const { with: withParam, view } = await searchParams;
  const session = await requireOwnerSession();
  const activeUserId = withParam ? Number(withParam) : null;
  const mobileShowList = !withParam && view !== "thread";

  const [conversations, messages, unread] = await Promise.all([
    listConversationsForOwner(session),
    activeUserId ? getDirectMessages(session, activeUserId) : getBroadcastMessages(session),
    getUnreadSummary(session),
  ]);

  const activeContact = activeUserId ? conversations.find((c) => c.userId === activeUserId) : null;

  return (
    <div className="h-[calc(100vh-9rem)] flex bg-surface-container-lowest rounded-xl border border-surface-variant overflow-hidden shadow-sm animate-nh-rise">
      <MarkRead key={activeUserId ?? "broadcast"} action={markThreadReadAction.bind(null, activeUserId)} />

      <ConversationList
        conversations={conversations}
        activeUserId={activeUserId}
        broadcastUnreadCount={unread.broadcastUnreadCount}
        directUnreadByUserId={unread.directUnreadByUserId}
        hideOnMobile={!mobileShowList}
      />

      <div className={`${mobileShowList ? "hidden lg:flex" : "flex"} flex-1 flex-col min-w-0`}>
        <div className="px-5 py-4 border-b border-surface-variant flex items-center gap-2">
          <Link
            href="/beskeder"
            aria-label="Tilbage til beskeder"
            className="lg:hidden -ml-1.5 p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container-low transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </Link>
          <div>
            <h2 className="font-headline-md text-headline-md text-on-surface">
              {activeContact ? activeContact.name : "Alle medarbejdere"}
            </h2>
            <p className="font-label-md text-label-md text-on-surface-variant">
              {activeContact ? "Direkte besked" : "Synlig for hele holdet"}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {activeUserId ? (
            <DirectThread messages={messages} currentUserId={session.user.id} />
          ) : (
            <BroadcastFeed messages={messages} />
          )}
        </div>

        <MessageComposer
          type={activeUserId ? "direct" : "broadcast"}
          recipientUserId={activeUserId ?? undefined}
          placeholder={activeContact ? `Skriv til ${activeContact.name}...` : "Skriv et opslag til hele holdet..."}
          onSend={sendMessageAction}
        />
      </div>
    </div>
  );
}
