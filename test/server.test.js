// Runs the real Worker inside workerd, with a pretend Sarvam behind it. Free and offline.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";
import { judge } from "../src/judge.js";
import { Sarvam, SarvamError } from "../src/sarvam.js";

const calls = [];
let sarvam; // each test decides how Sarvam behaves
const usual = {
  prism: () => Response.json({ answers: { kind: { probabilities: { firm: 0.02, rude: 0.01, later: 0.95, excuse: 0.01, curious: 0.01, yes: 0 } }, polite: { score: 2 } }, usage: { input_tokens: 300 } }),
  stt: () => Response.json({ transcript: "सोच के बताता हूँ", language_code: "hi-IN" }),
  chat: () => Response.json({ choices: [{ message: { content: JSON.stringify({ grab: "सोच के", say: "सोचिए ना, तब तक फ़ॉर्म भर देता हूँ।", say_en: "Do think, I'll fill the form." }) } }], usage: { prompt_tokens: 100, completion_tokens: 50 } }),
  tts: () => new Response("mp3", { headers: { "content-type": "audio/mpeg" } }),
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
      const kind = { "/v2/systemone": "prism", "/speech-to-text": "stt", "/v2/chat/completions": "chat", "/text-to-speech/stream": "tts" }[url.pathname];
      const type = req.headers.get("content-type") ?? "";
      const body = type.includes("json") ? await req.json() : null;
      const form = type.includes("form-data") ? await req.formData() : null;
      calls.push({ kind, body, key: req.headers.get("api-subscription-key") });
      return sarvam[kind](body, form);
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
  assert.ok(through >= 1 && through <= 4, `${through} got through on a limit that covers four estimates`);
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
