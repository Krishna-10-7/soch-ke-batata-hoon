// A ticket is something this Worker wrote, plus its signature. The browser keeps it and hands it
// back later: a line to be spoken ("line"), or a person it invented ("person").
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const unb64 = (s) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

async function sign(env, bytes) {
  // Prefer a dedicated TICKET_SECRET when set; fall back to the API key so no extra secret is required.
  const secret = env.TICKET_SECRET || env.SARVAM_API_KEY;
  const raw = await crypto.subtle.digest("SHA-256", enc.encode("door-ticket|" + secret));
  const key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, bytes)).slice(0, 16);
}

export async function issue(env, kind, data) {
  const body = enc.encode(JSON.stringify({ kind, ...data }));
  return `${b64(body)}.${b64(await sign(env, body))}`;
}

/** Returns what was signed, or null. A ticket has exactly one valid spelling. */
export async function open(env, kind, ticket) {
  if (typeof ticket !== "string" || ticket.length > 6000) return null;
  const parts = ticket.split(".");
  if (parts.length !== 2) return null;
  try {
    const bytes = unb64(parts[0]);
    const want = await sign(env, bytes);
    const got = unb64(parts[1]);
    if (got.length !== want.length || b64(bytes) !== parts[0] || b64(got) !== parts[1]) return null;
    let diff = 0;
    for (let i = 0; i < want.length; i++) diff |= want[i] ^ got[i];
    if (diff) return null;
    const data = JSON.parse(dec.decode(bytes));
    return data.kind === kind ? data : null;
  } catch {
    return null;
  }
}
