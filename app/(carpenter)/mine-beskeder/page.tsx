import { requireSession } from "@/lib/data/session";
import { getBroadcastMessages, getDirectMessages, getOwnerContact, getUnreadSummary } from "@/lib/data/messages";
import { CarpenterMessagesView } from "@/components/messages/carpenter-messages-view";

export default async function MyMessagesPage() {
  const session = await requireSession();
  const ownerContact = await getOwnerContact(session);

  const [broadcastMessages, directMessages, unread] = await Promise.all([
    getBroadcastMessages(session),
    ownerContact ? getDirectMessages(session, ownerContact.id) : Promise.resolve([]),
    getUnreadSummary(session),
  ]);

  const directUnreadCount = ownerContact ? (unread.directUnreadByUserId[ownerContact.id] ?? 0) : 0;

  return (
    <CarpenterMessagesView
      broadcastMessages={broadcastMessages}
      directMessages={directMessages}
      currentUserId={session.user.id}
      ownerContact={ownerContact}
      broadcastUnreadCount={unread.broadcastUnreadCount}
      directUnreadCount={directUnreadCount}
    />
  );
}
