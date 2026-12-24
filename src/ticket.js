// A ticket is a line of speech plus a signature. The browser gets the ticket and plays it later.
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const unb64 = (s) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

async function key(env) {
  // Derived from the API key, so there is no second secret to manage.
  const raw = await crypto.subtle.digest("SHA-256", enc.encode("door-ticket|" + env.SARVAM_API_KEY));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function issue(env, line) {
  const body = enc.encode(JSON.stringify(line));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await key(env), body)).slice(0, 16);
  return `${b64(body)}.${b64(sig)}`;
}

export async function open(env, ticket) {
  const [body, sig] = String(ticket).split(".");
  if (!body || !sig || ticket.length > 4000) return null;
  try {
    const bytes = unb64(body);
    const want = new Uint8Array(await crypto.subtle.sign("HMAC", await key(env), bytes)).slice(0, 16);
    const got = unb64(sig);
    if (got.length !== want.length) return null;
    let diff = 0;
    for (let i = 0; i < want.length; i++) diff |= want[i] ^ got[i];
    return diff === 0 ? JSON.parse(dec.decode(bytes)) : null;
  } catch {
    return null;
  }
}
