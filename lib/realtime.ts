import Pusher from "pusher";

const appId = process.env.PUSHER_APP_ID;
const key = process.env.PUSHER_KEY;
const secret = process.env.PUSHER_SECRET;
const cluster = process.env.PUSHER_CLUSTER;

// Only construct the client when every credential is present - the
// underlying SDK doesn't validate its options, so an undefined key/secret
// would otherwise surface as a *synchronous* throw from inside trigger()
// (crypto.createHmac requires a string), past the .catch() below.
const pusher = appId && key && secret && cluster ? new Pusher({ appId, key, secret, cluster, useTLS: true }) : null;

/** Fire-and-forget: tells every connected client to refresh. Never throws -
 *  a Pusher outage, missing credentials, or any other failure must never
 *  break the mutation that triggered it. */
export function notifyChange(): void {
  if (!pusher) {
    console.warn("notifyChange: Pusher env vars not set - live updates disabled");
    return;
  }
  try {
    pusher.trigger("app-updates", "changed", {}).catch((err) => {
      console.error("Pusher notify failed", err);
    });
  } catch (err) {
    console.error("Pusher notify failed", err);
  }
}
