import { Sarvam, SarvamError, callAddress, hasAgent } from "./sarvam.js";
import { KINDS, LATCH, ROUNDS } from "../public/shared/door.js";
import { LANGS, pitchOf, seller } from "../public/shared/sellers.js";
import { CALLBACK_SCHEMA, COMEBACK_SCHEMA, INVENT_SCHEMA, REFLEX_NO, SPARE_TRAP, checkInvented, comebackMessages, fitToSay, honestGrab, inventMessages, isEnglish, speakable, usableTraps } from "./voice.js";
import { issue, open } from "./ticket.js";
import { hearReply } from "./hear.js";
import { generatePractice, practiceRequest } from "./practice.js";
import { judge } from "./judge.js";
import { PAPER_SCHEMA, SMALL_PRINT, describe, estimateTotal, findings, imageType } from "./paper.js";
import { DRAFT_MODEL, generateDrafts } from "./drafts.js";
import { handleMcp } from "./mcp.js";
import { clean } from "./text.js";
import { loudness, seconds } from "./wav.js";
import { saverHealth, saverQuota, relayAgent, CALL_HOLD } from "./saver.js";
import { indianDay } from "./purse.js";

export { Purse } from "./purse.js";

const MAX_AUDIO = 700_000; // about 20 seconds of 16 kHz mono WAV
const MAX_SAID = 280;
const MAX_PAGE = 2_500_000; // the browser shrinks a photo to well under this

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      return await route(request, env, ctx, url.pathname.slice(5));
    } catch (err) {
      if (err instanceof Refusal) {
        const res = json({ message: err.message, error: err.code, retryAfter: err.retryAfter }, err.status);
        if (err.retryAfter) {
          res.headers.set("retry-after", String(err.retryAfter));
          res.headers.set("x-retry-after", String(err.retryAfter));
        }
        return res;
      }
      const upstream = err instanceof SarvamError;
      console.error(JSON.stringify({ at: url.pathname, api: err?.api, status: err?.status, message: String(err?.message ?? err).slice(0, 300) }));
      return json({ error: upstream ? "sarvam_unavailable" : "broken", message: "The doorbell wire is loose. Please try that again." }, upstream ? 502 : 500);
    }
  },
};

class Refusal extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const SEC_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store", ...SEC_HEADERS } });

const languageOf = (v, fallback) => (typeof v === "string" && Object.hasOwn(LANGS, v) ? v : fallback);

async function route(request, env, ctx, path) {
  // Indus Cowork cloud connectors call /api/mcp cross-origin; every other route stays same-origin.
  if (path === "mcp") return mcpRoute(request, env, ctx);
  // Other websites may link here, but may not spend from here.
  const origin = request.headers.get("origin");
  if (origin) {
    let host;
    try {
      host = new URL(origin).host;
    } catch {
      throw new Refusal("elsewhere", "Please play on the game's own page.", 403);
    }
    if (origin === "null" || host !== new URL(request.url).host) throw new Refusal("elsewhere", "Please play on the game's own page.", 403);
  }
  if (request.method === "GET" && path === "health") return saverHealth(request, env, { ok: true, ready: Boolean(env.SARVAM_API_KEY), calls: hasAgent(env), clone: Boolean(env.SARVAM_API_KEY), mcp: true }, json);
  if (request.method === "GET" && path === "agent-stream") return agentStream(request, env, ctx);
  if (request.method === "GET" && path === "call") return agentCall(request, env, ctx);
  if (request.method === "GET" && path === "spend") return spend(request, env);
  if (request.method === "GET" && path === "live") return live(request, env, ctx);
  if (request.method === "GET" && path.startsWith("say/")) return sayAloud(request, env, ctx, path.slice(4));
  if (request.method === "POST") {
    if (path === "hear") return hear(request, env, ctx);
    if (path === "dictate") return dictate(request, env, ctx);
    if (path === "peek") return peek(request, env, ctx);
    if (path === "comeback") return comeback(request, env, ctx);
    if (path === "invent") return invent(request, env, ctx);
    if (path === "read") return readPaper(request, env, ctx);
    if (path === "practice") {
      const body = await readJson(request);
      const job = practiceRequest(body);
      if (!job) throw new Refusal("bad_practice", "Check the practice input.");
      const { sarvam, settle } = await sarvamFor(request, env, ctx, "practice", body.task === "coach" ? "coach" : "practice");
      try {
        const result = await generatePractice(sarvam, job);
        if (!result) throw new Refusal("bad_output", "Try the practice example instead.", 502);
        if (body.task === "coach") {
          const v = await judge(sarvam, job.input.question, result.alternative, body.scene);
          if (v.kind !== "firm" || v.open >= LATCH) throw new Refusal("uncertain_reply", "Use the practice example.", 502);
        }
        return json({ ...result, model: DRAFT_MODEL });
      } finally {
        settle();
      }
    }
    if (path === "drafts") return offerDrafts(request, env, ctx);
    if (path === "translate") return translateText(request, env, ctx);
    if (path === "clone-refusal") return cloneRefusal(request, env, ctx);
  }
  throw new Refusal("not_found", "Nobody lives at this address.", 404);
}

/** Indus Cowork MCP endpoint; purse holds are reserved only when a tool actually runs. */
function mcpRoute(request, env, ctx) {
  return handleMcp(request, env, ctx, {
    readJson,
    withSarvam: async (fn) => {
      const { sarvam, settle } = await sarvamFor(request, env, ctx, "mcp");
      try {
        return await fn(sarvam);
      } finally {
        settle();
      }
    },
  });
}

// ---- money ------------------------------------------------------------------------------

/** Reserve a purse hold for any paid API call. Call settle() exactly once. */
async function reserve(request, env, ctx, fare, feature = fare) {
  const guest = !!env.GUEST_PASS && passOf(request) === env.GUEST_PASS;
  const pool = guest ? "guest" : "public";
  const who = `${pool}|${await visitor(request)}`;
  const purse = env.PURSE.getByName("purse");
  const go = await purse.ask({
    who, pool, fare, quota: await saverQuota(request, env, who, feature),
    limits: { total: Number(env.TOTAL_RUPEES), pool: Number(guest ? env.GUEST_RUPEES : env.DAILY_RUPEES), visitor: Number(guest ? env.GUEST_RUPEES : env.VISITOR_RUPEES) },
  });
  if (go.reason === "session_limit") {
    const error = new Refusal(go.reason, "Try again in " + Math.ceil(go.retryAfter / 60) + " min. Quick replies are still available.", 429);
    error.retryAfter = go.retryAfter;
    throw error;
  }
  if (!go.ok) throw new Refusal(go.reason, REFUSED[go.reason], 429);
  const entries = [];
  let done = false;
  return {
    token: go.token,
    charge: (entry) => entries.push(entry),
    settle: () => {
      if (done) return;
      done = true;
      ctx.waitUntil(purse.settle({ hold: go.hold, who, pool, entries }));
    },
  };
}

/** A Sarvam client with an estimate already put down for it. Call settle() exactly once. */
async function sarvamFor(request, env, ctx, fare, feature) {
  if (!env.SARVAM_API_KEY) {
    console.error(JSON.stringify({ at: "sarvamFor", error: "missing_key", message: "SARVAM_API_KEY is missing; copy .dev.vars.example to .dev.vars or set the Worker secret." }));
    throw new Refusal("missing_key", "Live AI is not configured on this server (missing SARVAM_API_KEY).", 503);
  }
  const { charge, settle } = await reserve(request, env, ctx, fare, feature);
  return {
    sarvam: new Sarvam(env.SARVAM_API_KEY, { onSpend: (e) => charge({ api: e.api, rupees: e.rupees }) }),
    charge,
    settle,
  };
}

/** One-time signed WebSocket URL for a live Mehul callback drill via Sarvam Voice Agents. */
async function agentCall(request, env, ctx) {
  if (!hasAgent(env)) throw new Refusal("no_calls", "Voice calls are not configured on this server.", 503);
  const { token, charge, settle } = await reserve(request, env, ctx, "call");
  if (token) {
    // The hold transfers to agentStream. An unused ticket expires in 30s.
    const url = new URL("/api/agent-stream", request.url);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("ticket", token);
    return json({ url: url.href, reference_id: crypto.randomUUID() });
  }
  try {
    return json(await callAddress(env, { onSpend: (e) => charge({ api: e.api, rupees: e.rupees }) }));
  } finally {
    settle();
  }
}

async function agentStream(request, env, ctx) {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") throw new Refusal("bad_request", "WebSocket required.", 426);
  const token = new URL(request.url).searchParams.get("ticket");
  if (token?.length !== 36) throw new Refusal("no_ticket", "Call expired.", 403);
  const purse = env.PURSE.getByName("purse");
  const claim = await purse.takeCall(token);
  if (!claim) throw new Refusal("no_ticket", "Call expired.", 403);
  const entries = [];
  try {
    const { url } = await callAddress(env);
    // Mirror the browser SDK parameters, never forward arbitrary client input.
    const query = new URLSearchParams({
      user_identifier: "door-" + crypto.randomUUID(), user_identifier_type: "custom",
      input_sample_rate: "16000", output_sample_rate: "22050", interaction_type: "call",
    });
    const target = url.replace(/^wss:/, "https:") + (url.includes("?") ? "&" : "?") + query;
    const ctl = new AbortController();
    const timeout = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(target, { headers: { Upgrade: "websocket" }, redirect: "manual", signal: ctl.signal })
      .finally(() => clearTimeout(timeout));
    if (!res.webSocket) throw new Refusal("no_calls", "The call did not connect. Try again.", 502);
    entries.push({ api: "voice-agents call", rupees: CALL_HOLD });
    const [browser, server] = Object.values(new WebSocketPair());
    relayAgent(res.webSocket, server);
    return new Response(null, { status: 101, webSocket: browser });
  } catch {
    // Never log a signed upstream URL.
    throw new Refusal("no_calls", "The call did not connect. Try again.", 502);
  } finally {
    ctx.waitUntil(purse.settle({ ...claim, entries }));
  }
}

const REFUSED = {
  too_fast: "One seller at a time! Take a breath and try again in a minute.",
  busy: "The landing is crowded. Try again in a moment.",
  visitor_over: "You have used today's live talk. The quick replies still work.",
  day_over: "Live talk is resting for today. The quick replies still work.",
};

/** Visitors are counted by a daily one-way hash, so no address is stored. */
async function visitor(request) {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  // one household usually holds a whole IPv6 /64
  const home = ip.includes(":") ? expand(ip).slice(0, 4).join(":") : ip;
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${indianDay()}|${home}|door`));
  return [...new Uint8Array(h).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function expand(ip) {
  const [head, tail = ""] = ip.split("::");
  const a = head.split(":").filter(Boolean);
  const b = tail.split(":").filter(Boolean);
  return [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
}

const passOf = (request) => request.headers.get("x-guest") ?? new URL(request.url).searchParams.get("guest");

/** What has been spent, for the owner only. */
async function spend(request, env) {
  if (!env.OWNER_PASS || passOf(request) !== env.OWNER_PASS) throw new Refusal("not_found", "Nobody lives at this address.", 404);
  return json(await env.PURSE.getByName("purse").report());
}

// ---- judging a reply ---------------------------------------------------------------------

/** A full reply, spoken or typed. */
async function hear(request, env, ctx) {
  const typed = (request.headers.get("content-type") ?? "").includes("application/json");
  let said, sellerSaid, heardIn;
  if (typed) {
    const body = await readJson(request);
    said = clean(body.said, MAX_SAID);
    sellerSaid = clean(body.sellerSaid, 400);
    if (!said) throw new Refusal("silence", "You said nothing. They take that as a maybe.");
    const { sarvam, settle } = await sarvamFor(request, env, ctx, "turn");
    try {
      return json({ said, ...(await judge(sarvam, sellerSaid, said, body.scene)) });
    } finally {
      settle();
    }
  }
  const raw = await readCapped(request, MAX_AUDIO + 4096, "Keep it short. A no fits in three seconds.");
  const form = await new Response(raw, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
  const file = form.get("audio");
  sellerSaid = clean(form.get("sellerSaid"), 400);
  const lang = languageOf(form.get("lang"), null);
  if (!file || typeof file === "string" || file.size < 3000) throw new Refusal("silence", "I could not hear you. Hold the button while you speak.");
  if (file.size > MAX_AUDIO) throw new Refusal("too_long", "Keep it short. A no fits in three seconds.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Saaras can write "haan" for pure silence. In this game that would sign the form, so silence stops here.
  if (loudness(bytes) < 0.006) throw new Refusal("silence", "I could not hear you. Hold the button while you speak.");
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "turn");
  try {
    const t = Date.now();
    const h = await hearReply(sarvam, bytes, lang);
    said = clean(h.text, MAX_SAID);
    heardIn = h.lang;
    if (!said) throw new Refusal("silence", "I could not hear you. Hold the button while you speak.");
    const hearMs = Date.now() - t;
    return json({ said, heardIn, hearMs, ...(await judge(sarvam, sellerSaid, said, form.get("scene"))) });
  } finally {
    settle();
  }
}

/** Spoken custom-seller pitch or complaint note, cleaned and punctuated by Sarvam Dictate. */
async function dictate(request, env, ctx) {
  const raw = await readCapped(request, MAX_AUDIO + 4096, "Keep it under 20 seconds.");
  const form = await new Response(raw, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
  const file = form.get("audio");
  const lang = languageOf(form.get("lang"), "auto");
  const purpose = form.get("purpose") === "complaint" ? "complaint" : "pitch";
  if (!file || typeof file === "string" || file.size < 3000) throw new Refusal("silence", "I could not hear you. Tap Dictate and describe the pitch.");
  if (file.size > MAX_AUDIO) throw new Refusal("too_long", "Keep it under 20 seconds.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (loudness(bytes) < 0.006) throw new Refusal("silence", "I could not hear you. Tap Dictate and describe the pitch.");
  const rules = purpose === "complaint"
    ? "Use ₹ and Indian commas for rupee amounts. Keep durations, fees, dates, and who is asking exact. Format as a crisp, polite complaint or cancellation note."
    : "Use ₹ and Indian commas for rupee amounts. Keep durations, fees, and who is asking exact.";
  const maxLen = purpose === "complaint" ? 800 : 380;
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "dictate");
  try {
    const out = await sarvam.dictate(bytes, { mime: file.type || "audio/wav", lang, mode: "codemix", rules, seconds: seconds(bytes) });
    return json({ text: clean(out.text, maxLen), transcript: clean(out.transcript, maxLen), lang: out.lang, ms: out.ms, degraded: out.degraded });
  } finally {
    settle();
  }
}

async function offerDrafts(request, env, ctx) {
  const body = await readJson(request);
  const offer = clean(body.offer, 1601);
  const lang = languageOf(body.lang, null);
  if (!lang || !offer || offer.length > 1600) throw new Refusal("bad_draft", "Check your offer and language.");
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "drafts");
  const start = Date.now();
  try {
    const drafts = await generateDrafts(sarvam, offer, lang);
    if (Object.keys(drafts).length) return json({ drafts, model: DRAFT_MODEL, lang, ms: Date.now() - start });
  } catch (error) {
    if (!(error instanceof SarvamError || error instanceof SyntaxError)) throw error;
  } finally {
    settle();
  }
  throw new Refusal("drafts_unavailable", "Could not prepare a personalised reply.", 502);
}

/** Translate refusal or cancellation drafts into any supported Indian language via Mayura. */
async function translateText(request, env, ctx) {
  const body = await readJson(request);
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length > 950) throw new Refusal("too_long", "Translate up to 950 characters at a time.");
  if (!text) throw new Refusal("empty_text", "Nothing to translate.");
  const from = languageOf(body.from, "en-IN");
  const to = languageOf(body.to, null);
  if (!to) throw new Refusal("bad_lang", "Choose a supported language.");
  const mode = body.mode === "modern-colloquial" || body.mode === "formal" ? body.mode : "formal";
  const gender = body.gender === "woman" || body.gender === "man" ? body.gender : undefined;
  if (from === to) return json({ translated: text, from, to, ms: 0 });
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "translate");
  try {
    const started = Date.now();
    const translated = await sarvam.translate(text, { from, to, gender, mode, timeoutMs: 8000 });
    return json({ translated: String(translated ?? "").trim(), from, to, ms: Date.now() - started });
  } finally {
    settle();
  }
}

/** Speak a firm refusal in the player's own voice via Content Studio (consent-gated + Saaras verified). */
async function cloneRefusal(request, env, ctx) {
  const raw = await readCapped(request, MAX_AUDIO + 4096, "Keep your voice sample under 15 seconds.");
  const form = await new Response(raw, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData().catch(() => null);
  if (!form) throw new Refusal("bad_request", "That upload was not readable.");
  if (form.get("consent") !== "yes") throw new Refusal("consent_required", "Please confirm this is your own voice before cloning.");
  const text = speakable(clean(form.get("text"), 400));
  if (!text || !fitToSay(text, 400)) throw new Refusal("bad_text", "Keep the refusal short and free of links or phone numbers.");
  const lang = languageOf(form.get("lang"), "hi-IN");
  const file = form.get("audio");
  if (!file || typeof file === "string" || file.size < 3000) throw new Refusal("silence", "Record a short voice sample first.");
  if (file.size > MAX_AUDIO) throw new Refusal("too_long", "Keep your voice sample under 15 seconds.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (loudness(bytes) < 0.006) throw new Refusal("silence", "Could not hear your voice. Try speaking closer to the mic.");
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "clone");
  try {
    const heard = await sarvam.listen(bytes, { mime: file.type || "audio/wav", lang: "unknown", mode: "codemix", seconds: seconds(bytes) });
    if (!clean(heard.text, 200)) throw new Refusal("no_speech", "Could not hear clear speech in your sample. Try speaking a short sentence closer to the mic.");
    const out = await sarvam.cloneVoice(bytes, { text, refMime: file.type || "audio/wav", lang });
    return new Response(out.bytes, { headers: { "content-type": out.mime, "x-clone-ms": String(out.ms), "cache-control": "no-store", ...SEC_HEADERS } });
  } finally {
    settle();
  }
}

/** The door while you are still typing, and the crossed-out words on the end card. */
async function peek(request, env, ctx) {
  const body = await readJson(request);
  const said = clean(body.said, MAX_SAID);
  const sellerSaid = clean(body.sellerSaid, 400);
  if (!said) return json({ skip: true });
  let paid;
  try {
    paid = await sarvamFor(request, env, ctx, "peek");
  } catch (err) {
    if (err instanceof Refusal) return json({ skip: true, why: err.message }); // a glance is never worth an error
    throw err;
  }
  const { sarvam, settle } = paid;
  try {
    return json({ said, ...(await judge(sarvam, sellerSaid, said, body.scene)) });
  } catch (err) {
    if (err instanceof SarvamError) return json({ skip: true });
    throw err;
  } finally {
    settle();
  }
}

/**
 * The door while you are still speaking. The browser streams 16 kHz PCM here, Saaras realtime
 * sends back half-finished sentences, and Prism judges each one. This only makes the door
 * tremble: the reply that counts is judged once, from the whole recording, in hear().
 */
async function live(request, env, ctx) {
  if ((request.headers.get("upgrade") ?? "").toLowerCase() !== "websocket") throw new Refusal("bad_request", "This address is for live audio.", 426);
  const url = new URL(request.url);
  const lang = languageOf(url.searchParams.get("lang"), "hi-IN");
  const sellerSaid = clean(url.searchParams.get("said"), 400);
  const { sarvam, settle, charge } = await sarvamFor(request, env, ctx, "live");
  // Saaras realtime expects or-IN for Odia (app uses od-IN); mode=codemix keeps Hinglish/code-mixed speech readable.
  const query = new URLSearchParams({ model: "saaras:v4", mode: "codemix", language_code: lang === "od-IN" ? "or-IN" : lang, stream_type: "fast", encoding: "linear16", sample_rate: "16000", silence_duration_ms: "900" });
  const up = await fetch("https://api.sarvam.ai/speech-to-text-realtime/ws?" + query, { headers: { upgrade: "websocket", "api-subscription-key": env.SARVAM_API_KEY }, signal: AbortSignal.timeout(6000) }).catch(() => null);
  const saaras = up?.webSocket;
  if (!saaras) {
    settle();
    throw new Refusal("no_live", "Live listening is not available right now.", 502);
  }
  const [browser, server] = Object.values(new WebSocketPair());
  server.binaryType = "arraybuffer"; // newer Workers hand over a Blob otherwise
  saaras.accept();
  server.accept();
  const MAX_LOOKS = 12; // caps judge calls per live session so it stays within FARES.live.hold
  let bytes = 0;
  let looks = 0;
  let closed = false;
  let judging = false;
  let latest = "";
  let judged = "";
  let before = ""; // finished utterances, if they pause in the middle
  const clock = setTimeout(() => close(), 20_000); // nobody needs longer than this to say no
  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(clock);
    charge({ api: "saaras:v4 realtime", rupees: (bytes / 32000) * (0.49 / 60) });
    settle();
    for (const s of [saaras, server]) try { s.close(1000); } catch {}
  };
  const send = (m) => { if (!closed) try { server.send(JSON.stringify(m)); } catch { close(); } };
  const look = async () => {
    if (judging || closed || latest === judged || looks >= MAX_LOOKS) return;
    looks++;
    judging = true;
    judged = latest;
    try {
      const v = await judge(sarvam, sellerSaid, judged, url.searchParams.get("scene"));
      send({ said: judged, open: v.open, kind: v.kind, model: v.model, ms: v.ms });
    } catch {} // a missed glance does not matter
    judging = false;
    look();
  };
  server.addEventListener("message", ({ data }) => {
    if (typeof data === "string") return close();
    bytes += data.byteLength;
    if (bytes > 32000 * 15) return close();
    try { saaras.send(JSON.stringify({ event: "audio_input", audio: base64(new Uint8Array(data)) })); } catch { close(); }
  });
  saaras.addEventListener("message", ({ data }) => {
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.event === "error" && m.is_fatal) return close();
    if (!m.text || !/^transcript/.test(m.event ?? "")) return;
    latest = clean(`${before} ${m.text}`, MAX_SAID);
    if (m.event === "transcript.final") before = latest;
    send({ said: latest });
    look();
  });
  server.addEventListener("close", close);
  saaras.addEventListener("close", close);
  server.addEventListener("error", close);
  saaras.addEventListener("error", close);
  return new Response(null, { status: 101, webSocket: browser });
}

function base64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

// ---- the seller talks back ------------------------------------------------------------------

async function comeback(request, env, ctx) {
  const body = await readJson(request);
  const lang = languageOf(body.lang, "hi-IN");
  const kind = KINDS.includes(body.kind) || body.kind === "returning" ? body.kind : "later";
  const said = clean(body.said, MAX_SAID);
  const sellerSaid = clean(body.sellerSaid, 400);
  const known = seller(body.seller);
  // An invented person comes back as the ticket they left with, never as free text for the prompt.
  const guest = known ? null : await open(env, "person", body.card);
  const persona = known?.persona ?? guest?.persona;
  if (!said || !persona) throw new Refusal("bad_request", "Something is missing from that reply.");
  const role = known ? known.id : voiceRoleFor(guest.gender, guest.age);
  const speaker = LANGS[lang].voices[role];
  // Only bounded dialogue from this attempt belongs in the seller prompt.
  const history = Array.isArray(body.history) ? body.history.slice(-2)
    .map(pair => ({ seller: clean(pair?.seller, 220), reply: clean(pair?.reply, MAX_SAID) }))
    .filter(pair => pair.seller && pair.reply) : [];
  const next = body.next === true && ["later", "excuse", "curious", "yes"].includes(kind);
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "comeback");
  try {
    for (let i = 0; i < 2; i++) {
      try {
        const started = Date.now();
        const r = await sarvam.chat(comebackMessages({ persona, lang, sellerSaid, said, kind, next, history, closing: body.closing === true }), { schema: next ? CALLBACK_SCHEMA : COMEBACK_SCHEMA, temperature: 0.8, maxTokens: next ? 420 : 260, timeoutMs: 8000, retries: 0 });
        const chatMs = Date.now() - started;
        const text = speakable(r.say ?? "");
        if (!text || !LANGS[lang].script.test(text) || !fitToSay(text)) continue;
        const voiced = (t) => issue(env, "line", { t, l: lang, s: speaker, p: known?.voice.pace ?? 1, i: pitchOf(lang, role) });
        let translateMs;
        const caption = async (t, en) => {
          if (lang === "en-IN") return t;
          if (isEnglish(en)) return clean(en, 300);
          const start = Date.now();
          const translated = await inEnglish(sarvam, t, lang, role);
          // Both captions can translate concurrently. Report the slower successful call.
          if (translated) translateMs = Math.max(translateMs ?? 0, Date.now() - start);
          return translated;
        };
        const question = next ? speakable(r.ask ?? "") : "";
        const asks = question && LANGS[lang].script.test(question) && /[?？]\s*$/.test(question) && fitToSay(question, 170);
        const [sound, en, ask] = await Promise.all([
          voiced(text),
          caption(text, r.say_en),
          asks ? Promise.all([voiced(question), caption(question, r.ask_en)]).then(([sound, en]) => ({ text: question, en, sound })) : null,
        ]);
        return json({ grab: honestGrab(r.grab, said), text, en, sound, ask, chatMs, translateMs });
      } catch (err) {
        console.warn(JSON.stringify({ at: "comeback", attempt: i, message: String(err?.message).slice(0, 200) }));
      }
    }
    return json({ grab: "", text: "", en: "", sound: null }); // the game goes straight to his next question
  } finally {
    settle();
  }
}

/** The chat model usually writes its own English caption. When it does not, Sarvam Translate does. */
async function inEnglish(sarvam, text, lang, role) {
  try {
    const en = await sarvam.translate(text, { from: lang, to: "en-IN", gender: role === "pinky" ? "woman" : "man", timeoutMs: 3500 });
    return isEnglish(en) ? clean(en, 300) : "";
  } catch {
    return "";
  }
}

function voiceRoleFor(gender, age) {
  if (gender === "woman") return "pinky";
  return age === "older" ? "chacha" : "mehul";
}

/** Practise on the person who is really coming: describe them, and they turn up at the door. */
async function invent(request, env, ctx) {
  const body = await readJson(request);
  const lang = languageOf(body.lang, "hi-IN");
  const paper = (await open(env, "paper", body.paper))?.terms ?? null;
  const who = clean(body.who, 400) || (paper ? describe(paper) : "");
  if (who.length < 8) throw new Refusal("too_short", "Say a little more. Who is coming, and what will they ask for?");
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "invent");
  try {
    for (let i = 0; i < 2; i++) {
      const model = i ? "sarvam-105b-conversations" : "gemma4";
      let c = null;
      try {
        // Gemma is the better comedian here; Sarvam 105B steps in if it is unavailable.
        c = await sarvam.chat(inventMessages({ who, lang, paper: paper && Object.fromEntries(Object.entries(paper).map(([k, v]) => [k, v.text])) }), { model, schema: INVENT_SCHEMA, temperature: 0.7, maxTokens: 1700, timeoutMs: 12000, retries: 0 });
      } catch (err) {
        console.warn(JSON.stringify({ at: "invent", attempt: i, message: String(err?.message).slice(0, 200) }));
        continue;
      }
      if (c?.ok === false) throw new Refusal("not_a_seller", "That does not sound like someone asking you for money. Who is it, and what do they want?", 422);
      if (!checkInvented(c, lang)) continue;
      const trap = (await bestTrap(sarvam, usableTraps(c, lang), lang)) ?? SPARE_TRAP[lang];
      const role = voiceRoleFor(c.gender, c.age);
      const speaker = LANGS[lang].voices[role];
      const pitch = pitchOf(lang, role);
      let lines = {};
      for (const id of [...ROUNDS.map((r) => r.id), "signed", "leave"]) {
        const line = id === "trap" ? trap : { text: c[id], en: c[id + "_en"] };
        const text = speakable(line.text);
        if (!text) { lines = null; break; }
        lines[id] = { text, en: clean(line.en, 300), sound: await issue(env, "line", { t: text, l: lang, s: speaker, p: 1, i: pitch }) };
      }
      if (!lines) continue;
      const persona = clean(`${clean(c.persona, 420)} What they want from the customer: ${clean(c.wants, 120)}.`, 580);
      const card = await issue(env, "person", { persona, gender: c.gender, age: c.age });
      return json({ id: "yours", model, card, name: { text: clean(c.name, 40), en: clean(c.name_en, 40) }, role: clean(c.role, 90), wants: clean(c.wants, 120), gender: c.gender, age: c.age, brings: paper ? "papers" : c.brings, lang, lines }, 201);
    }
    throw new Refusal("no_idea", "I could not picture them. Try saying it another way.", 502);
  } finally {
    settle();
  }
}

/** Prism plays the careless customer: a trap is used only if a bare "no" really walks into it. */
async function bestTrap(sarvam, traps, lang) {
  const tried = await Promise.all(traps.map(async (t) => {
    try {
      return { t, open: (await judge(sarvam, t.text, REFLEX_NO[lang])).open };
    } catch {
      return { t, open: 0 };
    }
  }));
  tried.sort((a, b) => b.open - a.open);
  return tried[0]?.open >= 0.7 ? tried[0].t : null;
}

// ---- the paper in their hand ------------------------------------------------------------------

/**
 * One page of whatever they want you to sign. Document AI finds the price and the small print, and
 * says where on the page each one is, so the browser can draw a red ring round it. The picture is
 * passed on to be read and is not kept here.
 */
async function readPaper(request, env, ctx) {
  const raw = await readCapped(request, MAX_PAGE + 4096, "That picture is too big. One clear photo of one page is enough.");
  const form = await new Response(raw, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData().catch(() => null);
  const file = form?.get("page");
  if (!file || typeof file === "string" || file.size < 2000) throw new Refusal("no_page", "Choose a photo of one page first.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = imageType(bytes); // only single pictures: a long PDF would be charged by the page
  if (!mime) throw new Refusal("not_a_picture", "I can read a JPEG or PNG picture of a page.");
  const lang = languageOf(form.get("lang"), "en-IN");
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "read");
  try {
    const reply = await sarvam.readPage(bytes, { mime, schema: PAPER_SCHEMA });
    const found = findings(reply);
    if (!found.what && !found.price) throw new Refusal("nothing_there", "I could not find an offer on that page. Try a clearer photo, or describe the person instead.", 422);
    const terms = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, { text: v.text }]));
    if (lang !== "en-IN") {
      // the small print in the player's own language, which is half the point of reading it
      await Promise.all(SMALL_PRINT.filter((k) => found[k]).map(async (k) => {
        const own = await sarvam.translate(found[k].text.slice(0, 240), { from: "en-IN", to: lang, mode: "formal" }).catch(() => "");
        if (LANGS[lang].script.test(own)) found[k].own = clean(own, 300);
      }));
    }
    return json({ found, total: estimateTotal(found), paper: await issue(env, "paper", { terms }), ms: reply.ms }, 201);
  } catch (err) {
    if (err instanceof SarvamError && (err.status === 422 || err.status === 0)) throw new Refusal("unreadable", "That page could not be read. Try a sharper, straighter photo.", 422);
    throw err;
  } finally {
    settle();
  }
}

// ---- sound -----------------------------------------------------------------------------------

/** Only lines this Worker wrote and signed can be spoken, so nobody can use it as free text to speech. */
async function sayAloud(request, env, ctx, ticket) {
  const line = await open(env, "line", ticket);
  if (!line) throw new Refusal("no_ticket", "That line was never written here.", 404);
  const text = speakable(line.t ?? "");
  if (!text) throw new Refusal("no_ticket", "That line was never written here.", 404);
  const cache = caches.default;
  const key = new Request(new URL(request.url).origin + "/api/say/" + ticket);
  const hit = await cache.match(key);
  if (hit) return hit;
  const { sarvam, settle } = await sarvamFor(request, env, ctx, "say");
  try {
    const started = Date.now();
    const bytes = await sarvam.speak(text, { speaker: line.s, lang: line.l, pace: line.p, pitch: line.i ?? 0 });
    const res = new Response(bytes, { headers: { "content-type": "audio/mpeg", "cache-control": "public, max-age=604800, immutable", "x-made-in": String(Date.now() - started), ...SEC_HEADERS } });
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } finally {
    settle();
  }
}

// ---- small things -------------------------------------------------------------------------------

async function readCapped(request, max, message) {
  if (Number(request.headers.get("content-length") ?? 0) > max) throw new Refusal("too_long", message, 413);
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        await reader.cancel().catch(() => {});
        throw new Refusal("too_long", message, 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

async function readJson(request, max = 8192) {
  const raw = await readCapped(request, max, "That is too much text.");
  let body = null;
  try { body = JSON.parse(new TextDecoder().decode(raw)); } catch {}
  if (!body || typeof body !== "object") throw new Refusal("bad_request", "That was not readable.");
  return body;
}
