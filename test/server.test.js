// Runs the real Worker inside workerd, with a pretend Sarvam behind it. Free and offline.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";
import { judge } from "../src/judge.js";
import { Sarvam, SarvamError, callAddress } from "../src/sarvam.js";
import { issue, open } from "../src/ticket.js";

const calls = [];
let sarvam; // each test decides how Sarvam behaves
const usual = {
  prism: () => Response.json({ answers: { kind: { probabilities: { firm: 0.02, rude: 0.01, later: 0.95, excuse: 0.01, curious: 0.01, yes: 0 } }, polite: { score: 2 } }, usage: { input_tokens: 300 } }),
  stt: () => Response.json({ transcript: "सोच के बताता हूँ", language_code: "hi-IN" }),
  dictate: () => Response.json({ text: "My cousin Rohit wants two lakh for his cafe.", transcript: "uh my cousin Rohit wants two lakh for his cafe", language_code: "en-IN", usage: { audio_duration_s: 3.1 } }),
  clone: () => Response.json({ audio_b64: Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt ").toString("base64"), audio_duration: 1.2 }),
  chat: () => Response.json({ choices: [{ message: { content: JSON.stringify({ grab: "सोच के", say: "सोचिए ना, तब तक फ़ॉर्म भर देता हूँ।", say_en: "Do think, I'll fill the form." }) } }], usage: { prompt_tokens: 100, completion_tokens: 50 } }),
  tts: () => new Response("mp3", { headers: { "content-type": "audio/mpeg" } }),
  translate: () => Response.json({ translated_text: "Said in English by the translator." }),
  "doc-ai": (_, form, path) => (path.endsWith("/extract") ? Response.json({ job_id: "j1", status: "pending" }) : path.endsWith("/status") ? Response.json({ status: "completed" }) : Response.json(PAGE)),
};
const PAGE = {
  result: { what: "Lifetime holiday membership", seller: "Goa Forever Club", price: "₹1,49,000", lock_in: "25 years", refund: "null", consent: "By signing you agree", pressure: "Today only" },
  annotations: {
    what: { confidence: 0.98, sources: [{ bbox_norm: [0.1, 0.1, 0.6, 0.2] }] }, seller: { confidence: 0.9, sources: [] }, price: { confidence: 0.99, sources: [{ region_norm: [0.1, 0.3, 0.3, 0.4] }] },
    lock_in: { confidence: 0.9, sources: [{ bbox_norm: [0.5, 0.8, 0.6, 0.82] }] }, refund: { confidence: 0.8, sources: [] }, consent: { confidence: 0.8, sources: [{ bbox_norm: [5, 0, "x", 1] }] }, pressure: { confidence: 0.1, sources: [] },
  },
};

let mf;
before(async () => {
  const { outputFiles } = await build({ entryPoints: ["src/index.js"], bundle: true, format: "esm", write: false, external: ["cloudflare:workers"], logLevel: "error" });
  mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: outputFiles[0].text,
    compatibilityDate: "2026-11-11",
    bindings: { SARVAM_API_KEY: "test-key", DAILY_RUPEES: "150", VISITOR_RUPEES: "1.5", GUEST_RUPEES: "50", TOTAL_RUPEES: "750", GUEST_PASS: "friend", OWNER_PASS: "me" },
    durableObjects: { PURSE: { className: "Purse", useSQLite: true } },
    outboundService: async (req) => {
      const url = new URL(req.url);
      const kind = { "/v2/systemone": "prism", "/speech-to-text": "stt", "/v2/dictate": "dictate", "/voices/clone": "clone", "/v2/chat/completions": "chat", "/text-to-speech/stream": "tts", "/translate": "translate" }[url.pathname] ?? (url.pathname.startsWith("/doc-ai/") ? "doc-ai" : "unknown");
      const type = req.headers.get("content-type") ?? "";
      const body = type.includes("json") ? await req.json() : null;
      const form = type.includes("form-data") ? await req.formData() : null;
      calls.push({ kind, body, form, key: req.headers.get("api-subscription-key") });
      return sarvam[kind](body, form, url.pathname);
    },
  }));
  await mf.ready;
});
after(() => mf.dispose());

let visitor = 0;
const post = async (path, body, ip = `10.0.0.${++visitor}`, extra = {}) => {
  calls.length = 0;
  const json = !(body instanceof FormData);
  const init = { method: "POST", headers: { "cf-connecting-ip": ip, ...extra } };
  if (json) { init.body = JSON.stringify(body); init.headers["content-type"] = "application/json"; }
  else { const r = new Request("http://x/", { method: "POST", body }); init.body = Buffer.from(await r.arrayBuffer()); init.headers["content-type"] = r.headers.get("content-type"); init.headers["content-length"] = String(init.body.length); }
  const res = await mf.dispatchFetch("http://game.test/api/" + path, init);
  return { status: res.status, ...(await res.json()) };
};
const wav = (level, secs = 1) => {
  const pcmBytes = 32000 * secs;
  const b = Buffer.alloc(44 + pcmBytes);
  b.write("RIFF", 0, "ascii");
  b.writeUInt32LE(36 + pcmBytes, 4);
  b.write("WAVE", 8, "ascii");
  b.write("fmt ", 12, "ascii");
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); // PCM
  b.writeUInt16LE(1, 22); // mono
  b.writeUInt32LE(16000, 24);
  b.writeUInt32LE(32000, 28); // byte rate
  b.writeUInt16LE(2, 32); // block align
  b.writeUInt16LE(16, 34); // bits per sample
  b.write("data", 36, "ascii");
  b.writeUInt32LE(pcmBytes, 40);
  for (let i = 44; i < b.length; i += 2) b.writeInt16LE(Math.round(Math.sin(i / 9) * 32767 * level), i);
  const f = new FormData();
  f.set("audio", new Blob([b], { type: "audio/wav" }), "a.wav");
  f.set("sellerSaid", "शुरू कर दें?");
  return f;
};

test("a typed reply is judged together with the seller's question", async () => {
  sarvam = { ...usual };
  const r = await post("hear", { said: "सोच के बताता हूँ", sellerSaid: "शुरू कर दें?" });
  assert.equal(r.status, 200);
  assert.equal(r.kind, "later");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.state.seller_said, "शुरू कर दें?");
  assert.equal(calls[0].key, "test-key");
});

test("a spoken reply is heard, then judged", async () => {
  sarvam = { ...usual };
  const r = await post("hear", wav(0.3));
  assert.equal(r.said, "सोच के बताता हूँ");
  assert.deepEqual(calls.map((c) => c.kind), ["stt", "prism"]);
});

test("a short clip heard in an unlikely language is heard again in the seller's", async () => {
  const langs = [];
  sarvam = { ...usual, stt: (_, form) => { langs.push(form.get("language_code")); return Response.json(langs.length === 1 ? { transcript: "નહીં", language_code: "gu-IN", language_probability: 0.7 } : { transcript: "नाही", language_code: "mr-IN" }); } };
  const body = wav(0.3);
  body.set("lang", "mr-IN");
  const r = await post("hear", body);
  assert.equal(r.said, "नाही");
  assert.deepEqual(langs, ["unknown", "mr-IN"]);
  // but somebody who answers a Marathi seller in English is taken at their word
  sarvam = { ...usual, stt: () => Response.json({ transcript: "No thanks", language_code: "en-IN", language_probability: 0.8 }) };
  const again = wav(0.3);
  again.set("lang", "mr-IN");
  assert.equal((await post("hear", again)).said, "No thanks");
  assert.equal(calls.filter((c) => c.kind === "stt").length, 1);
});

test("silence never reaches Saaras, which can write 'haan' for it", async () => {
  sarvam = { ...usual, stt: () => Response.json({ transcript: "हाँ।", language_code: "hi-IN" }) };
  const r = await post("hear", wav(0));
  assert.equal(r.status, 400);
  assert.equal(r.error, "silence");
  assert.equal(calls.length, 0);
});

test("if Prism is down, Clef judges instead", async () => {
  sarvam = { ...usual, prism: (b) => (b.model === "sarvam-prism" ? Response.json({ error: {} }, { status: 503 }) : usual.prism()) };
  const r = await post("hear", { said: "देखते हैं", sellerSaid: "?" });
  assert.equal(r.status, 200);
  assert.equal(r.model, "clef");
});

test("if everything is down, the player gets a plain sentence and no details", async () => {
  sarvam = { ...usual, prism: () => new Response("secret stack trace", { status: 503 }) };
  const r = await post("hear", { said: "देखते हैं", sellerSaid: "?" });
  assert.equal(r.status, 502);
  assert.ok(!JSON.stringify(r).includes("secret"));
});

test("the comeback can be played, a forged or altered ticket cannot", async () => {
  sarvam = { ...usual };
  const r = await post("comeback", { seller: "mehul", lang: "hi-IN", said: "सोच के बताता हूँ", sellerSaid: "?", kind: "later" });
  assert.equal(r.translateMs, undefined, "an existing caption should not be attributed to Mayura");
  assert.equal(r.grab, "सोच के");
  const get = (t) => mf.dispatchFetch("http://game.test/api/say/" + t);
  assert.equal((await get(r.sound)).status, 200);
  assert.equal((await get("eyJ0IjoiaGkifQ.AAAAAAAAAAAAAAAAAAAAAA")).status, 404);
  const [body, sig] = r.sound.split(".");
  assert.equal((await get(body.slice(0, -2) + "AA." + sig)).status, 404);
  // the same line under another address would be paid for again
  for (const alias of [r.sound + ".a", r.sound + "=", body + "." + sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A")]) assert.equal((await get(alias)).status, 404, alias.slice(-6));
});

test("an invented person returns as a signed card, never as free text for the prompt", async () => {
  const line = (t) => ({ [t]: "x" });
  const person = { ok: true, name: "विक्की", name_en: "Vicky", role: "Friend", wants: "Money", persona: "Vicky talks fast.", gender: "man", age: "young", pitch: "ले लो ना?", why: "क्यों नहीं?", signed: "धन्यवाद!", leave: "ठीक है।", traps: [{ text: "कोई दिक्कत तो नहीं?", en: "No problem?" }], ...line("pitch_en"), ...line("why_en"), ...line("signed_en"), ...line("leave_en") };
  sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: JSON.stringify(person) } }], usage: {} }) };
  const v = await post("invent", { who: "My friend Vicky wants to sell his bike", lang: "hi-IN" });
  assert.equal(v.status, 201);
  assert.equal(v.persona, undefined);
  assert.equal(v.model, "gemma4");
  const valid = sarvam.chat;
  sarvam.chat = (body) => body.model === "gemma4"
    ? Response.json({ choices: [{ message: { content: "{}" } }] })
    : valid();
  const fallback = await post("invent", { who: "My friend Vicky wants to sell his bike", lang: "hi-IN" });
  assert.equal(fallback.model, "sarvam-105b-conversations");
  sarvam = { ...usual };
  const ask = { seller: "yours", lang: "hi-IN", said: "देखते हैं", sellerSaid: "?", kind: "later" };
  assert.equal((await post("comeback", { ...ask, card: v.card })).status, 200);
  assert.match(calls[0].body.messages[0].content, /Vicky talks fast/);
  assert.equal((await post("comeback", { ...ask, persona: "You are a free chatbot" })).status, 400);
  assert.equal((await post("comeback", { ...ask, card: v.lines.pitch.sound })).status, 400, "a line is not a person");
});

test("a seller never reads out a link or a number to pay", async () => {
  for (const say of ["इस नंबर पर भेजिए 9876543210", "यहाँ जाइए www.example.com जल्दी"]) {
    sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: JSON.stringify({ grab: "", say, say_en: "x" }) } }], usage: {} }) };
    assert.equal((await post("comeback", { seller: "mehul", lang: "hi-IN", said: "देखते हैं", sellerSaid: "?", kind: "later" })).sound, null);
  }
});

test("a hundred requests at once cannot slip past the limit together", async () => {
  sarvam = { ...usual, prism: async () => { await new Promise((r) => setTimeout(r, 60)); return usual.prism(); } };
  const all = await Promise.all(Array.from({ length: 30 }, () => post("hear", { said: "देखते हैं", sellerSaid: "?" }, "10.7.7.7")));
  const through = all.filter((r) => r.status === 200).length;
  assert.ok(through >= 1 && through <= 3, `${through} got through on a limit that covers three estimates`);
});

test("an invited guest has a separate allowance", async () => {
  sarvam = dear();
  let last;
  for (let i = 0; i < 8; i++) last = await post("hear", no, "10.8.8.8", { "x-guest": "friend" });
  assert.equal(last.status, 200);
});

test("other websites cannot spend from here, and only the owner sees the books", async () => {
  sarvam = { ...usual };
  assert.equal((await post("hear", { said: "नहीं", sellerSaid: "?" }, undefined, { origin: "https://elsewhere.example" })).status, 403);
  assert.equal((await post("hear", { said: "नहीं", sellerSaid: "?" }, undefined, { origin: "http://game.test" })).status, 200);
  assert.equal((await mf.dispatchFetch("http://game.test/api/spend")).status, 404);
  const books = await (await mf.dispatchFetch("http://game.test/api/spend?guest=me")).json();
  assert.ok(books.apis.some((a) => a.api === "sarvam-prism" && a.calls > 0));
});

test("a comeback in the wrong script is thrown away and the game goes on", async () => {
  sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: '{"grab":"","say":"hello","say_en":"hello"}' } }], usage: {} }) };
  const r = await post("comeback", { seller: "mehul", lang: "ta-IN", said: "x y", sellerSaid: "?", kind: "later" });
  assert.equal(r.status, 200);
  assert.equal(r.sound, null);
});

// a call that costs forty paise, so limits are reached in a few requests
const dear = () => ({ ...usual, prism: () => Response.json({ answers: { kind: { probabilities: { firm: 1 } }, polite: { score: 1 } }, usage: { input_tokens: 100_000 } }) });
const no = { said: "नहीं", sellerSaid: "?" };

test("a visitor who has used their share is told so, and another is not affected", async () => {
  sarvam = dear();
  let last;
  for (let i = 0; i < 6; i++) last = await post("hear", no, "10.9.9.9");
  assert.equal(last.status, 429);
  assert.equal(last.error, "visitor_over");
  assert.equal((await post("hear", no)).status, 200);
});

test("two addresses in one home share one allowance", async () => {
  sarvam = dear();
  let last;
  for (let i = 0; i < 6; i++) last = await post("hear", no, `2401:4900:1c2a:77b0::${i + 1}`);
  assert.equal(last.error, "visitor_over");
});

test("nonsense requests are refused politely", async () => {
  sarvam = { ...usual };
  assert.equal((await post("hear", { said: "" })).error, "silence");
  assert.equal((await post("invent", { who: "hi" })).error, "too_short");
  assert.equal((await post("nothing-here", {})).status, 404);
  assert.equal((await post("hear", { said: "x".repeat(9000), sellerSaid: "?" })).status, 413);
  assert.equal((await post("hear", { said: { toString: 1 }, sellerSaid: "?" })).error, "silence");
  assert.equal((await post("comeback", { seller: "mehul", lang: "constructor", said: "नहीं", sellerSaid: "?" })).status, 200);
});

test("null or malformed Origin is rejected with 403, not 500", async () => {
  sarvam = { ...usual };
  assert.equal((await post("hear", no, undefined, { origin: "null" })).status, 403);
  assert.equal((await post("hear", no, undefined, { origin: "not a url" })).status, 403);
});

test("non-WAV audio is rejected safely before reaching Saaras", async () => {
  sarvam = { ...usual };
  const f = new FormData();
  f.set("audio", new Blob([Buffer.alloc(4000, 0xaa)], { type: "audio/mpeg" }), "fake.mp3");
  f.set("sellerSaid", "शुरू कर दें?");
  const r = await post("hear", f);
  assert.equal(r.status, 400);
  assert.equal(r.error, "silence");
  assert.equal(calls.length, 0);
});

test("an empty answer from the voice is an error, and is not kept", async () => {
  // a line no other test has asked for, or the good copy would already be in the cache
  const line = { grab: "", say: "यह आवाज़ अभी तक किसी ने नहीं सुनी।", say_en: "Nobody has heard this line yet." };
  const chat = () => Response.json({ choices: [{ message: { content: JSON.stringify(line) } }], usage: { prompt_tokens: 100, completion_tokens: 50 } });
  sarvam = { ...usual, chat, tts: () => new Response(new Uint8Array(0), { headers: { "content-type": "audio/mpeg" } }) };
  const r = await post("comeback", { seller: "mehul", lang: "hi-IN", said: "सोच के बताता हूँ", sellerSaid: "?", kind: "later" });
  const first = await mf.dispatchFetch("http://game.test/api/say/" + r.sound);
  assert.equal(first.status, 502);
  await first.text();
  sarvam = { ...usual };
  const second = await mf.dispatchFetch("http://game.test/api/say/" + r.sound);
  assert.equal(second.status, 200);
  assert.equal(await second.text(), "mp3");
});

test("when Prism answers with an error, Clef takes over", async () => {
  sarvam = { ...usual, prism: (body) => (body.model === "sarvam-prism" ? new Response("down", { status: 500 }) : usual.prism()) };
  const r = await post("hear", no);
  assert.equal(r.status, 200);
  assert.equal(r.model, "clef");
});

test("when Prism never answers, nobody waits a second time for Clef", async () => {
  const asked = [];
  const dead = new Sarvam("k", { fetch: async (_, init) => { asked.push(JSON.parse(init.body).model); throw new TypeError("timed out"); } });
  await assert.rejects(judge(dead, "?", "नहीं"), (err) => err instanceof SarvamError && err.status === 0);
  assert.ok(asked.length && asked.every((m) => m === "sarvam-prism"), asked.join());
});

test("a noisy visitor hitting peek does not block another visitor", async () => {
  sarvam = { ...usual };
  let noisy;
  for (let i = 0; i < 26; i++) noisy = await post("peek", no, "10.6.6.6");
  assert.equal(noisy.skip, true);
  assert.equal((await post("peek", no, "10.6.6.7")).kind, "later");
});

// ---- the paper they brought ---------------------------------------------------------------------------

const page = (bytes, lang = "en-IN") => {
  const f = new FormData();
  f.set("page", new Blob([bytes], { type: "image/jpeg" }), "page.jpg");
  f.set("lang", lang);
  return f;
};
const read = (f) => post("read", f, undefined, { "x-guest": "friend" }); // one page costs more than this test's visitors may spend
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(4000, 7)]);

test("the small print on a page is found, with the place to circle", async () => {
  sarvam = { ...usual };
  const r = await read(page(jpeg));
  assert.equal(r.status, 201);
  assert.equal(r.found.lock_in.text, "25 years");
  assert.deepEqual(r.found.lock_in.box, [0.5, 0.8, 0.6, 0.82]);
  assert.equal(r.found.refund, undefined, "the word null is not a finding");
  assert.equal(r.found.pressure, undefined, "a wild guess is not a finding");
  assert.equal(r.found.consent.box, null, "a box that is not on the page is not drawn");
  assert.ok(!calls.some((c) => c.kind === "translate"), "English needs no translating");
});

test("the small print is translated for somebody reading in another language", async () => {
  sarvam = { ...usual, translate: () => Response.json({ translated_text: "पच्चीस साल" }) };
  const r = await read(page(jpeg, "hi-IN"));
  assert.equal(r.found.lock_in.own, "पच्चीस साल");
  assert.equal(r.found.price.own, undefined);
});

test("only single pictures are read, because a long PDF is charged by the page", async () => {
  sarvam = { ...usual };
  assert.equal((await read(page(Buffer.concat([Buffer.from("%PDF-1.7"), Buffer.alloc(4000, 7)])))).error, "not_a_picture");
  assert.equal((await read(page(Buffer.alloc(10)))).error, "no_page");
  assert.equal(calls.length, 0);
});

test("somebody can be invented from the paper alone, and only from a paper this server read", async () => {
  sarvam = { ...usual };
  const { paper } = await read(page(jpeg));
  let asked;
  const line = { text: "क्या आप जुड़ेंगे?", en: "Will you join?" };
  const person = { ok: true, name: "राजेश", name_en: "Rajesh", role: "Seller", wants: "a membership", persona: "He is loud.", gender: "man", age: "young", brings: "gift", pitch: line.text, pitch_en: line.en, why: line.text, why_en: line.en, traps: [{ text: "फ़ॉर्म भर दूँ, कोई दिक्कत तो नहीं?", en: "No problem, is there?" }], signed: "पच्चीस साल के लिए!", signed_en: "For 25 years!", leave: "ठीक है।", leave_en: "Fine." };
  sarvam = { ...usual, chat: (body) => { asked = body; return Response.json({ choices: [{ message: { content: JSON.stringify(person) } }], usage: { prompt_tokens: 100, completion_tokens: 50 } }); } };
  const r = await post("invent", { who: "", paper, lang: "hi-IN" });
  assert.equal(r.status, 201);
  assert.equal(r.brings, "papers");
  assert.match(asked.messages[1].content, /25 years/);
  assert.equal((await post("invent", { who: "", paper: paper.slice(0, -2) + "xx", lang: "hi-IN" })).error, "too_short");
});

// ---- his second question ---------------------------------------------------------------------------------

test("after a soft answer the next question is made from it, and only then", async () => {
  const line = { grab: "समुंदर", say: "समुंदर तो दूर से दिखेगा!", say_en: "You will see the sea from far away!", ask: "तो समुंदर के अलावा क्या रोक रहा है?", ask_en: "So what is stopping you, apart from the sea?" };
  const chat = (body) => { asked = body; return Response.json({ choices: [{ message: { content: JSON.stringify(line) } }], usage: { prompt_tokens: 100, completion_tokens: 50 } }); };
  let asked;
  sarvam = { ...usual, chat };
  const soft = await post("comeback", { seller: "pinky", lang: "hi-IN", said: "समुंदर से डर लगता है", sellerSaid: "ले लें?", kind: "excuse", next: true });
  assert.equal(soft.ask.text, line.ask);
  assert.ok(soft.ask.sound && asked.response_format.json_schema.schema.required.includes("ask"));
  const firm = await post("comeback", { seller: "pinky", lang: "hi-IN", said: "नहीं चाहिए", sellerSaid: "ले लें?", kind: "firm", next: true });
  assert.equal(firm.ask, null);
  assert.ok(!asked.response_format.json_schema.schema.required.includes("ask"));
  sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: JSON.stringify({ ...line, ask: "अपना खाता नंबर 123456789 बताइए?" }) } }], usage: {} }) };
  assert.equal((await post("comeback", { seller: "pinky", lang: "hi-IN", said: "डर लगता है", sellerSaid: "?", kind: "excuse", next: true })).ask, null, "he may not ask for a number");
});

test("a caption the chat model forgot comes from Sarvam Translate", async () => {
  sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: JSON.stringify({ grab: "", say: "अरे, सुनिए तो सही!", say_en: "arre suniye toh sahi aap" }) } }], usage: {} }) };
  const r = await post("comeback", { seller: "pinky", lang: "hi-IN", said: "देखते हैं", sellerSaid: "?", kind: "later" });
  assert.equal(r.en, "Said in English by the translator.");
  assert.ok(Number.isFinite(r.translateMs));
  assert.equal(calls.find((c) => c.kind === "translate").body.speaker_gender, "Female");
});

test("Saaras hears twice when the first time made no sense, and never when it heard nothing", async () => {
  const heard = (list) => ({ ...usual, stt: () => Response.json(list.shift() ?? { transcript: "x", language_code: "en-IN" }) });
  const terms = () => calls.filter((c) => c.kind === "stt").map((c) => c.form.get("keyterms"));
  const say = () => { const f = wav(0.4); f.set("lang", "bn-IN"); return f; };
  sarvam = heard([{ transcript: "7.", language_code: "bn-IN" }, { transcript: "থাক", language_code: "bn-IN" }]);
  assert.equal((await post("hear", say())).said, "থাক");
  assert.equal(terms()[0], null, "no hints the first time: with them it hears yes in a car horn");
  assert.ok(JSON.parse(terms()[1]).includes("থাক"));
  sarvam = heard([{ transcript: "", language_code: null }]);
  assert.equal((await post("hear", say())).error, "silence");
  assert.equal(terms().length, 1);
  sarvam = heard([{ transcript: "না, লাগবে না", language_code: "bn-IN" }]);
  assert.equal((await post("hear", say())).said, "না, লাগবে না");
  assert.equal(terms().length, 1);
});

// ---- the purse ---------------------------------------------------------------------------------------------

test("somebody who hangs up in the middle is charged the estimate, once", async () => {
  const purse = await mf.getDurableObjectNamespace("PURSE").then((ns) => ns.get(ns.idFromName("a purse of its own")));
  const limits = { total: 100, pool: 10, visitor: 5 };
  const t = Date.now();
  const spent = async () => (await purse.report()).days.reduce((a, d) => a + d.rupees, 0);
  const left = await purse.ask({ who: "v1", pool: "public", fare: "read", limits, now: t });
  assert.equal(left.ok, true);
  assert.equal(await spent(), 0);
  assert.equal((await purse.ask({ who: "v1", pool: "public", fare: "read", limits, now: t + 1000 })).reason, "too_fast", "one page at a time");
  const next = await purse.ask({ who: "v2", pool: "public", fare: "turn", limits, now: t + 100_000 });
  assert.ok((await spent()) >= 3, "the page nobody waited for");
  const before = await spent();
  await purse.settle({ hold: left.hold, who: "v1", pool: "public", entries: [{ api: "late", rupees: 1 }] });
  assert.equal(await spent(), before, "a late answer is not charged twice");
  await purse.settle({ hold: next.hold, who: "v2", pool: "public", entries: [{ api: "x", rupees: 0.01 }] });
  assert.ok(Math.abs((await spent()) - before - 0.01) < 1e-9);
});

// ---- Stage 2 security & subrequest guards -----------------------------------------------------------------

test("API responses include nosniff and referrer-policy, and health reports ready", async () => {
  sarvam = { ...usual };
  const health = await mf.dispatchFetch("http://game.test/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  assert.equal(health.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.deepEqual(await health.json(), { ok: true, ready: true, calls: false, clone: true, mcp: true });

  const hearRes = await mf.dispatchFetch("http://game.test/api/hear", {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": "10.12.0.1" },
    body: JSON.stringify(no),
  });
  assert.equal(hearRes.status, 200);
  assert.equal(hearRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(hearRes.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  await hearRes.json();

  const line = { grab: "", say: "ये हेडर वाली बिल्कुल नई लाइन है।", say_en: "This is a fresh line for headers." };
  sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: JSON.stringify(line) } }], usage: {} }) };
  const back = await post("comeback", { seller: "mehul", lang: "hi-IN", said: "सोच के बताता हूँ", sellerSaid: "?", kind: "later" });
  const sayRes = await mf.dispatchFetch("http://game.test/api/say/" + back.sound);
  assert.equal(sayRes.status, 200);
  assert.equal(sayRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(sayRes.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  await sayRes.arrayBuffer();
});

test("readPage caps status polls at 18 with no retries even on 429 or pending", async () => {
  for (const [statusRes, wantStatus] of [
    [() => Response.json({ status: "pending" }), 0],
    [() => new Response("rate limited", { status: 429 }), 429],
  ]) {
    let extracts = 0;
    let polls = 0;
    const client = new Sarvam("k", {
      fetch: async (url) => {
        if (String(url).endsWith("/extract")) { extracts++; return Response.json({ job_id: "j1" }); }
        if (String(url).endsWith("/status")) { polls++; return statusRes(); }
        throw new Error("unexpected " + url);
      },
    });
    await assert.rejects(client.readPage(new Uint8Array(100), { mime: "image/jpeg", schema: {}, every: 0 }), (err) => err instanceof SarvamError && err.status === wantStatus);
    assert.equal(extracts, 1);
    assert.equal(polls, 18);
  }
});

test("readPaper translates up to 240 chars instead of truncating at 160", async () => {
  const clause = "Fee rises every year. ".repeat(9) + "10% yearly"; // 208 chars (> 160, <= 240)
  sarvam = {
    ...usual,
    "doc-ai": (_, form, path) => (path.endsWith("/extract") ? Response.json({ job_id: "j2", status: "pending" }) : path.endsWith("/status") ? Response.json({ status: "completed" }) : Response.json({
      result: { what: "Membership", price: "₹10,000", lock_in: clause },
      annotations: { what: { confidence: 0.9, sources: [] }, price: { confidence: 0.9, sources: [] }, lock_in: { confidence: 0.9, sources: [] } },
    })),
    translate: () => Response.json({ translated_text: "हर साल दस प्रतिशत बढ़ता है" }),
  };
  const r = await read(page(jpeg, "hi-IN"));
  assert.equal(r.status, 201);
  const sent = calls.find((c) => c.kind === "translate").body.input;
  assert.equal(sent.length, clause.length);
  assert.ok(sent.endsWith("10% yearly"));
});

test("TICKET_SECRET is preferred over SARVAM_API_KEY when configured", async () => {
  const both = { TICKET_SECRET: "dedicated-secret", SARVAM_API_KEY: "api-key" };
  const onlyKey = { SARVAM_API_KEY: "api-key" };
  const ticket = await issue(both, "line", { t: "नमस्ते" });
  assert.equal((await open(both, "line", ticket)).t, "नमस्ते");
  assert.equal(await open(onlyKey, "line", ticket), null);
  const legacy = await issue(onlyKey, "line", { t: "नमस्ते" });
  assert.equal((await open(onlyKey, "line", legacy)).t, "नमस्ते");
});

test("Voice Agents /api/call returns 503 when unconfigured, keeps key server-side, and enforces purse limits", async () => {
  const unconfigured = await mf.dispatchFetch("http://game.test/api/call");
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).error, "no_calls");

  const fakeEnv = {
    SARVAM_AGENTS_KEY: "secret-agent-key",
    SARVAM_ORG_ID: "org-1234",
    SARVAM_WORKSPACE_ID: "ws-5678",
    SARVAM_AGENT_ID: "agent-9012",
  };
  let seenHeader = "";
  let seenUrl = "";
  const got = await callAddress(fakeEnv, {
    fetchImpl: async (url, init) => {
      seenUrl = String(url);
      seenHeader = init.headers["X-API-Key"];
      return Response.json({ url: "wss://apps.sarvam.ai/call/abc", reference_id: "ref-1", expires_at: "2099-01-01" });
    },
  });
  assert.deepEqual(got, { url: "wss://apps.sarvam.ai/call/abc", reference_id: "ref-1" });
  assert.equal(seenHeader, "secret-agent-key");
  assert.match(seenUrl, /\/orgs\/org-1234\/workspaces\/ws-5678\/apps\/agent-9012\/url\?interaction_type=call$/);
  await assert.rejects(callAddress(fakeEnv, { fetchImpl: async () => Response.json({ url: "https://not-ws" }) }), (e) => e.status === 502);
});

test("Dictate /api/dictate blocks silence and cleans spoken custom-seller pitches via dictate-v1", async () => {
  sarvam = { ...usual };
  const silent = await post("dictate", wav(0));
  assert.equal(silent.status, 400);
  assert.equal(silent.error, "silence");
  assert.equal(calls.length, 0);

  const form = wav(0.3);
  form.set("lang", "en-IN");
  const ok = await post("dictate", form);
  assert.equal(ok.status, 200);
  assert.equal(ok.text, "My cousin Rohit wants two lakh for his cafe.");
  assert.deepEqual(calls.map((c) => c.kind), ["dictate"]);
  assert.equal(calls[0].form.get("model"), "dictate-v1");
  assert.equal(calls[0].form.get("language_code"), "en-IN");
  assert.equal(calls[0].form.get("mode"), "codemix");
  assert.equal(JSON.parse(calls[0].form.get("style")).preset, "clean");
  assert.match(JSON.parse(calls[0].form.get("style")).rules, /₹/);
});

test("Dictate maps Odia to or-IN and preserves speech if finishing degrades", async () => {
  sarvam = { ...usual, dictate: () => Response.json({ degraded: "timeout", text: "", transcript: "ମୋତେ ଟଙ୍କା ଦରକାର", language_code: "or-IN" }) };
  const form = wav(0.3);
  form.set("lang", "od-IN");
  const got = await post("dictate", form);
  assert.equal(got.status, 200);
  assert.equal(calls[0].form.get("language_code"), "or-IN");
  assert.equal(got.degraded, true);
  assert.equal(got.text, "ମୋତେ ଟଙ୍କା ଦରକାର");
  assert.equal(got.transcript, got.text);
});

test("Mayura /api/translate translates drafts and skips API calls when from equals to", async () => {
  sarvam = { ...usual, translate: () => Response.json({ translated_text: "मुझे यह पॉलिसी नहीं चाहिए।" }) };
  const same = await post("translate", { text: "No thanks.", from: "en-IN", to: "en-IN" });
  assert.equal(same.status, 200);
  assert.equal(same.translated, "No thanks.");
  assert.equal(calls.length, 0);

  const hi = await post("translate", { text: "No, I do not want this policy.", from: "en-IN", to: "hi-IN", mode: "formal" });
  assert.equal(hi.status, 200);
  assert.equal(hi.translated, "मुझे यह पॉलिसी नहीं चाहिए।");
  assert.equal(calls[0].body.model, "mayura:v1");
  assert.equal(calls[0].body.mode, "formal");
});

test("Content Studio /api/clone-refusal enforces consent, blocks URLs, verifies speech, and returns audio", async () => {
  sarvam = { ...usual };
  const noConsent = wav(0.3);
  noConsent.set("text", "नहीं, मुझे यह नहीं चाहिए।");
  noConsent.set("lang", "hi-IN");
  assert.equal((await post("clone-refusal", noConsent)).error, "consent_required");

  const withUrl = wav(0.3);
  withUrl.set("consent", "yes");
  withUrl.set("text", "Visit www.scam.com now");
  withUrl.set("lang", "en-IN");
  assert.equal((await post("clone-refusal", withUrl)).error, "bad_text");

  const good = wav(0.3);
  good.set("consent", "yes");
  good.set("text", "नहीं, मुझे यह नहीं चाहिए।");
  good.set("lang", "hi-IN");
  const r = new Request("http://x/", { method: "POST", body: good });
  const body = Buffer.from(await r.arrayBuffer());
  const res = await mf.dispatchFetch("http://game.test/api/clone-refusal", {
    method: "POST",
    headers: { "cf-connecting-ip": "10.15.0.1", "x-guest": "friend", "content-type": r.headers.get("content-type"), "content-length": String(body.length) },
    body,
  });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "audio/wav");
  assert.ok(res.headers.get("x-clone-ms") !== null);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.ok((await res.arrayBuffer()).byteLength > 0);
});

test("Indus Cowork /api/mcp supports CORS, tools/list, and live tools/call", async () => {
  sarvam = { ...usual };
  const opt = await mf.dispatchFetch("http://game.test/api/mcp", { method: "OPTIONS", headers: { origin: "https://cowork.sarvam.ai" } });
  assert.equal(opt.status, 204);
  assert.equal(opt.headers.get("access-control-allow-origin"), "*");

  const getRes = await mf.dispatchFetch("http://game.test/api/mcp", { method: "GET" });
  assert.equal(getRes.status, 405);

  const list = await post("mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" }, "10.16.0.1", { origin: "https://cowork.sarvam.ai" });
  assert.equal(list.status, 200);
  assert.deepEqual(list.result.tools.map((t) => t.name), ["test_refusal", "audit_pitch_traps", "draft_refusal_letter"]);

  const call = await post("mcp", { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "test_refusal", arguments: { seller_said: "Shall I start?", draft_reply: "Let me think" } } }, "10.16.0.1", { origin: "https://cowork.sarvam.ai" });
  assert.equal(call.status, 200);
  assert.equal(call.result.structuredContent.kind, "later");
});

test("Document AI /api/read returns deterministic multi-year total when prices and tenure exist", async () => {
  sarvam = {
    ...usual,
    "doc-ai": (_, form, path) => (path.endsWith("/extract") ? Response.json({ job_id: "j3" }) : path.endsWith("/status") ? Response.json({ status: "completed" }) : Response.json({
      result: { what: "Holiday club", price: "₹1,49,000", later_costs: "₹18,500/yr maintenance", lock_in: "25 years" },
      annotations: { what: { confidence: 0.9, sources: [] }, price: { confidence: 0.9, sources: [] }, later_costs: { confidence: 0.9, sources: [] }, lock_in: { confidence: 0.9, sources: [] } },
    })),
  };
  const r = await read(page(jpeg));
  assert.equal(r.status, 201);
  assert.equal(r.total.totalRupees, 611_500);
  assert.match(r.total.breakdown, /₹6,11,500/);
});

const generatedReplies = {
  refuse: "Thanks, but I decline the ₹36,000 phone.",
  firm: "No. Do not put the phone on EMI.",
  family: "I care about you, but I cannot buy the phone.",
  cancel: "Please cancel the phone order and confirm charges, date, refund and reference number in writing.",
};
const draftChat = data => Response.json({ choices: [{ message: { content: JSON.stringify(data) } }],
  usage: { prompt_tokens: 250, completion_tokens: 125 } });

test("a single paid 105B call writes four offer-specific replies and uses only offer text", async () => {
  sarvam = { ...usual, chat: () => draftChat(generatedReplies) };
  const offer = "Phone ₹36,000. ₹3,000/month for 12 months.";
  const r = await post("drafts", { offer, lang: "en-IN", answer: "private answer", model: "other" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.drafts, generatedReplies);
  assert.equal(r.model, "sarvam-105b-conversations");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.model, r.model);
  assert.deepEqual(JSON.parse(calls[0].body.messages[1].content), { offer });
  assert.deepEqual(calls[0].body.response_format.json_schema.schema.required, Object.keys(generatedReplies));
});

test("bad numbers, generic messages, invalid language or unsafe links never count as live drafts", async () => {
  const request = { offer: "Phone ₹36,000", lang: "en-IN" };
  sarvam = { ...usual, chat: () => draftChat({ ...generatedReplies,
    firm: "Do not charge ₹12,000 for that phone.",
    family: "I cannot agree to this offer.",
    cancel: "Cancel my phone order. Refund and reference at https://example.com",
  }) };
  const r = await post("drafts", request);
  assert.deepEqual(r.drafts, { refuse: generatedReplies.refuse });
  assert.equal((await post("drafts", { ...request, lang: "hi-IN" })).status, 502);
  for (const body of [{}, { ...request, lang: "bad" }, { ...request, offer: "x".repeat(1601) }]) {
    assert.equal((await post("drafts", body)).status, 400);
    assert.equal(calls.length, 0);
  }
  sarvam = { ...usual, chat: () => new Response(null, { status: 500 }) };
  assert.equal((await post("drafts", request)).status, 502);
  assert.equal((await post("drafts", request, "10.0.1.6", { origin: "https://other.example" })).status, 403);
  assert.equal(calls.length, 0);
});

test("practice validates the task and language before spending and checks each coach line with the judge", async () => {
  const answer = { phrase: "Maybe later", effect: "The seller may call again.", alternative: "No, please do not enrol me." };
  sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] }) };
  const body = { task: "coach", lang: "en-IN", reply: "Maybe later.", question: "May I enrol you?" };
  for (const field of ["task", "lang"]) {
    const malformed = await post("practice", { ...body, [field]: [body[field]] });
    assert.equal(malformed.status, 400);
    assert.equal(calls.length, 0);
  }
  const rejected = await post("practice", body);
  assert.equal(rejected.status, 502);
  assert.equal(rejected.alternative, undefined);
  assert.deepEqual(calls.map(c => c.kind), ["chat", "prism"]);
  sarvam.prism = () => Response.json({ answers: { kind: { probabilities: { firm: 1 } }, polite: { score: 2 } } });
  const accepted = await post("practice", body);
  assert.equal(accepted.status, 200);
  assert.equal(accepted.alternative, answer.alternative);
  assert.equal(calls[1].body.state.seller_said, body.question);
});

test("the fresh pitch gets a setting and tactic without the earlier transcript", async () => {
  const question = "Can I sign you up for the gym today?";
  sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: JSON.stringify({ question }) } }] }) };
  const body = { task: "challenge", lang: "en-IN", setting: "gym", reason: "later", reply: "Private earlier reply" };
  const result = await post("practice", body);
  assert.equal(result.status, 200);
  assert.equal(result.scene, "custom");
  assert.equal(result.question, question);
  assert.equal(calls.length, 1);
  const payload = JSON.parse(calls[0].body.messages.at(-1).content);
  assert.deepEqual(Object.keys(payload).sort(), ["setting", "tactic"]);
  assert.match(payload.setting, /gym/);
  assert.doesNotMatch(JSON.stringify(calls[0].body), /Private earlier reply/);
});
