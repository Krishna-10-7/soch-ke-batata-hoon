import { Sarvam, SarvamError } from "./sarvam.js";
import { KINDS, QUESTIONS, ROUNDS, promptState, verdict } from "../public/shared/door.js";
import { LANGS, seller } from "../public/shared/sellers.js";
import { COMEBACK_SCHEMA, INVENT_SCHEMA, checkInvented, comebackMessages, honestGrab, inventMessages, speakable } from "./voice.js";
import { issue, open } from "./ticket.js";
import { loudness, seconds } from "./wav.js";

export { Purse } from "./purse.js";

const MAX_AUDIO = 700_000; // about 20 seconds of 16 kHz mono WAV
const MAX_SAID = 280;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      return await route(request, env, ctx, url.pathname.slice(5));
    } catch (err) {
      if (err instanceof Refusal) return json({ error: err.code, message: err.message }, err.status);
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

const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function route(request, env, ctx, path) {
  if (request.method === "GET" && path === "health") return json({ ok: true });
  if (request.method === "GET" && path.startsWith("say/")) return sayAloud(request, env, ctx, path.slice(4));
  if (request.method === "POST") {
    if (path === "hear") return hear(request, env, ctx);
    if (path === "peek") return peek(request, env, ctx);
    if (path === "comeback") return comeback(request, env, ctx);
    if (path === "invent") return invent(request, env, ctx);
  }
  throw new Refusal("not_found", "Nobody lives at this address.", 404);
}

// ---- money ------------------------------------------------------------------------------

/** A Sarvam client whose spending is written to the purse once the answer is out. */
async function sarvamFor(request, env, ctx, turn = true) {
  const who = await visitor(request);
  const purse = env.PURSE.getByName("purse");
  const go = await purse.ask(who, { daily: Number(env.DAILY_RUPEES), visitor: Number(env.VISITOR_RUPEES) }, turn);
  if (!go.ok) {
    throw new Refusal(go.reason, go.reason === "too_fast" ? "One seller at a time! Take a breath and try again in a minute." : "Live talk is resting for today. The quick replies still work.", 429);
  }
  const entries = [];
  const sarvam = new Sarvam(env.SARVAM_API_KEY, { onSpend: (e) => entries.push({ api: e.api, rupees: e.rupees }) });
  return {
    sarvam,
    settle: () => {
      const batch = entries.splice(0);
      if (batch.length) ctx.waitUntil(purse.record(who, batch));
    },
  };
}

/** Visitors are counted by a daily one-way hash, so no address is stored. */
async function visitor(request) {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${new Date().toISOString().slice(0, 10)}|${ip}|door`));
  return [...new Uint8Array(h).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---- judging a reply ---------------------------------------------------------------------

/** Sarvam Prism first. If it is busy or down, Clef answers the same questions. */
async function judge(sarvam, sellerSaid, customerSaid) {
  const state = promptState({ sellerSaid, customerSaid });
  const started = Date.now();
  let model = "sarvam-prism";
  let answers;
  try {
    answers = await sarvam.decide(state, QUESTIONS, { model });
  } catch (err) {
    if (!(err instanceof SarvamError) || (err.status && err.status < 429)) throw err;
    model = "clef";
    answers = await sarvam.decide(state, QUESTIONS, { model });
  }
  return { ...verdict(answers), model, ms: Date.now() - started };
}

/** A full reply, spoken or typed. */
async function hear(request, env, ctx) {
  const typed = (request.headers.get("content-type") ?? "").includes("application/json");
  let said, sellerSaid, heardIn;
  if (typed) {
    const body = await readJson(request);
    said = clean(body.said, MAX_SAID);
    sellerSaid = clean(body.sellerSaid, 400);
    if (!said) throw new Refusal("silence", "You said nothing. He takes that as a maybe.");
    const { sarvam, settle } = await sarvamFor(request, env, ctx);
    try {
      return json({ said, ...(await judge(sarvam, sellerSaid, said)) });
    } finally {
      settle();
    }
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_AUDIO + 4096) throw new Refusal("too_long", "Keep it short. A no fits in three seconds.", 413);
  const form = await request.formData();
  const file = form.get("audio");
  sellerSaid = clean(form.get("sellerSaid"), 400);
  const lang = LANGS[form.get("lang")] ? form.get("lang") : "unknown";
  if (!file || typeof file === "string" || file.size < 3000) throw new Refusal("silence", "I could not hear you. Hold the button while you speak.");
  if (file.size > MAX_AUDIO) throw new Refusal("too_long", "Keep it short. A no fits in three seconds.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Saaras can write "haan" for pure silence. In this game that would sign the form, so silence stops here.
  if (loudness(bytes) < 0.006) throw new Refusal("silence", "I could not hear you. Hold the button while you speak.");
  const { sarvam, settle } = await sarvamFor(request, env, ctx);
  try {
    const t = Date.now();
    const h = await sarvam.listen(bytes, { mime: "audio/wav", mode: "codemix", lang: "unknown", seconds: seconds(bytes) });
    said = clean(h.text, MAX_SAID);
    heardIn = h.lang;
    if (!said) throw new Refusal("silence", "I could not hear you. Hold the button while you speak.");
    const hearMs = Date.now() - t;
    return json({ said, heardIn, hearMs, wanted: lang, ...(await judge(sarvam, sellerSaid, said)) });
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
  const { sarvam, settle } = await sarvamFor(request, env, ctx, false);
  try {
    return json({ said, ...(await judge(sarvam, sellerSaid, said)) });
  } catch (err) {
    if (err instanceof SarvamError) return json({ skip: true });
    throw err;
  } finally {
    settle();
  }
}

// ---- the seller talks back ------------------------------------------------------------------

async function comeback(request, env, ctx) {
  const body = await readJson(request);
  const lang = LANGS[body.lang] ? body.lang : "hi-IN";
  const kind = KINDS.includes(body.kind) ? body.kind : "later";
  const said = clean(body.said, MAX_SAID);
  const sellerSaid = clean(body.sellerSaid, 400);
  const known = seller(body.seller);
  const persona = known ? known.persona : clean(body.persona, 500);
  if (!said || !persona) throw new Refusal("bad_request", "Something is missing from that reply.");
  const speaker = known ? LANGS[lang].voices[known.id] : voiceFor(lang, body.gender, body.age);
  const { sarvam, settle } = await sarvamFor(request, env, ctx, false);
  try {
    for (let i = 0; i < 2; i++) {
      try {
        const r = await sarvam.chat(comebackMessages({ persona, lang, sellerSaid, said, kind }), { schema: COMEBACK_SCHEMA, temperature: 0.8, maxTokens: 260, timeoutMs: 9000 });
        const text = speakable(r.say ?? "");
        if (!text || !LANGS[lang].script.test(text)) continue;
        const sound = await issue(env, { t: text, l: lang, s: speaker, p: known?.voice.pace ?? 1 });
        return json({ grab: honestGrab(r.grab, said), text, en: clean(r.say_en, 300), sound });
      } catch (err) {
        console.warn(JSON.stringify({ at: "comeback", attempt: i, message: String(err?.message).slice(0, 200) }));
      }
    }
    return json({ grab: "", text: "", en: "", sound: null }); // the game goes straight to his next question
  } finally {
    settle();
  }
}

function voiceFor(lang, gender, age) {
  const v = LANGS[lang].voices;
  if (gender === "woman") return v.pinky;
  return age === "older" ? v.chacha : v.mehul;
}

/** Practise on the person who is really coming: describe them, and they turn up at the door. */
async function invent(request, env, ctx) {
  const body = await readJson(request);
  const lang = LANGS[body.lang] ? body.lang : "hi-IN";
  const who = clean(body.who, 400);
  if (who.length < 8) throw new Refusal("too_short", "Say a little more. Who is coming, and what will they ask for?");
  const { sarvam, settle } = await sarvamFor(request, env, ctx);
  try {
    for (let i = 0; i < 2; i++) {
      let c = null;
      try {
        c = await sarvam.chat(inventMessages({ who, lang }), { schema: INVENT_SCHEMA, temperature: 0.7, maxTokens: 1300, timeoutMs: 20000 });
      } catch (err) {
        console.warn(JSON.stringify({ at: "invent", attempt: i, message: String(err?.message).slice(0, 200) }));
        continue;
      }
      if (c?.ok === false) throw new Refusal("not_a_seller", "That does not sound like someone asking you for money. Who is it, and what do they want?", 422);
      if (!checkInvented(c, lang)) continue;
      const speaker = voiceFor(lang, c.gender, c.age);
      const lines = {};
      for (const id of [...ROUNDS.map((r) => r.id), "signed", "leave"]) {
        const text = speakable(c[id]);
        lines[id] = { text, en: clean(c[id + "_en"], 300), sound: await issue(env, { t: text, l: lang, s: speaker, p: 1 }) };
      }
      return json({ id: "yours", name: { text: clean(c.name, 40), en: clean(c.name_en, 40) }, role: clean(c.role, 90), wants: clean(c.wants, 120), persona: clean(c.persona, 480), gender: c.gender, age: c.age, lang, lines }, 201);
    }
    throw new Refusal("no_idea", "I could not picture them. Try saying it another way.", 502);
  } finally {
    settle();
  }
}

// ---- sound -----------------------------------------------------------------------------------

/** Only lines this Worker wrote and signed can be spoken, so nobody can use it as free text to speech. */
async function sayAloud(request, env, ctx, ticket) {
  const line = await open(env, ticket);
  if (!line) throw new Refusal("no_ticket", "That line was never written here.", 404);
  const cache = caches.default;
  const key = new Request(new URL(request.url).origin + "/api/say/" + ticket);
  const hit = await cache.match(key);
  if (hit) return hit;
  const { sarvam, settle } = await sarvamFor(request, env, ctx, false);
  try {
    const bytes = await sarvam.speak(line.t, { speaker: line.s, lang: line.l, pace: line.p });
    const res = new Response(bytes, { headers: { "content-type": "audio/mpeg", "cache-control": "public, max-age=604800, immutable" } });
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } finally {
    settle();
  }
}

// ---- small things -------------------------------------------------------------------------------

async function readJson(request) {
  if (Number(request.headers.get("content-length") ?? 0) > 8192) throw new Refusal("too_long", "That is too much text.", 413);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") throw new Refusal("bad_request", "That was not readable.");
  return body;
}

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
