import { requireSession } from "@/lib/data/session";
import { getBroadcastMessages, getDirectMessages, getOwnerContact, getUnreadSummary } from "@/lib/data/messages";
import { CarpenterMessagesView } from "@/components/messages/carpenter-messages-view";

export default async function MyMessagesPage() {
  const session = await requireSession();

  // getBroadcastMessages/getUnreadSummary don't depend on ownerContact - only
  // getDirectMessages does, so that's the only call that has to wait.
  const [ownerContact, broadcastMessages, unread] = await Promise.all([
    getOwnerContact(session),
    getBroadcastMessages(session),
    getUnreadSummary(session),
  ]);
  const directMessages = ownerContact ? await getDirectMessages(session, ownerContact.id) : [];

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
