import Pusher from "pusher";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.PUSHER_CLUSTER!,
  useTLS: true,
});

/** Fire-and-forget: tells every connected client to refresh. Never throws -
 *  a Pusher outage must not break the mutation that triggered it. */
export function notifyChange(): void {
  pusher.trigger("app-updates", "changed", {}).catch((err) => {
    console.error("Pusher notify failed", err);
  });
}
