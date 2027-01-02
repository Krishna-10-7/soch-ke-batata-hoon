import { issue, open } from "./ticket.js";

export const SESSION = 30 * 60_000;
export const CALL_MS = 50_000;
export const CALL_HOLD = 3.50; // one pay-as-you-go minute, before tax
export const QUOTAS = { call: 1, clone: 1, read: 2, invent: 2, drafts: 3, coach: 3, translate: 5 };

// Keep the numeric deadline contract for existing browsers and the Purse.
// Infinity becomes null in JSON. The largest JS timestamp leaves expiry to the session.
const NO_CUTOFF = 8_640_000_000_000_000;

export function saverUntil(env, now = Date.now()) {
  if (env.CREDIT_SAVER_MODE === "always") return NO_CUTOFF;
  const end = Date.parse(env.CREDIT_SAVER_UNTIL);
  return env.CREDIT_SAVER_MODE === "true" && end > now ? end : 0;
}

async function sessionOf(request, env, now) {
  const token = /(?:^|;\s*)door_session=([^;]+)/.exec(request.headers.get("cookie") || "")?.[1];
  if (!token || token.length > 512) return null;
  const session = await open(env, "session", token);
  return session?.expires > now ? session : null;
}

export async function saverHealth(request, env, flags, json) {
  const now = Date.now(), until = saverUntil(env, now);
  if (!until) return json(flags);
  const existing = await sessionOf(request, env, now);
  const expires = Math.min(existing?.expires || now + SESSION, until);
  const response = json({ ...flags, saver: { manual: env.CREDIT_SAVER_MODE === "always", until, expires, now, callMs: CALL_MS } });
  if (!existing && (env.SARVAM_API_KEY || env.TICKET_SECRET)) {
    const token = await issue(env, "session", { id: crypto.randomUUID(), expires });
    response.headers.set("set-cookie", "door_session=" + token + "; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=" + Math.ceil((expires-now)/1000));
  }
  return response;
}

// Apply the normal IP and deployment budgets in addition to this browser session.
// No cookie (including direct API clients) shares a rolling network quota.
export async function saverQuota(request, env, who, feature) {
  const now = Date.now(), until = saverUntil(env, now);
  if (!until || !Object.hasOwn(QUOTAS, feature)) return null;
  const session = await sessionOf(request, env, now);
  const expires = Math.min(session?.expires || now + SESSION, until, feature === "call" ? now + SESSION / 2 : Infinity);
  return { id: session?.id || who, feature, expires, until };
}

// The browser receives a single-use, short-lived local handle. Only the Worker
// connects to the signed upstream URL, so a suspended tab can't extend a call.
export function relayAgent(upstream, server, duration = CALL_MS) {
  let stopped = false;
  function close() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    for (const socket of [upstream, server]) try { socket.close(1000); } catch {}
  }
  const timer = setTimeout(close, duration);
  for (const [socket, other] of [[upstream, server], [server, upstream]]) {
    socket.binaryType = "arraybuffer";
    socket.accept();
    socket.addEventListener("message", ({ data }) => {
      if (!stopped) try { other.send(data); } catch { close(); }
    });
    socket.addEventListener("close", close);
    socket.addEventListener("error", close);
  }
}
