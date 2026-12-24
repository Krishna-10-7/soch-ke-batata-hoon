// Runs the real Worker inside workerd, with a pretend Sarvam behind it. Free and offline.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";

const calls = [];
let sarvam; // each test decides how Sarvam behaves
const usual = {
  prism: () => Response.json({ answers: { kind: { probabilities: { firm: 0.02, rude: 0.01, later: 0.95, excuse: 0.01, curious: 0.01, yes: 0 } }, polite: { score: 2 } }, usage: { input_tokens: 300 } }),
  stt: () => Response.json({ transcript: "सोच के बताता हूँ", language_code: "hi-IN" }),
  chat: () => Response.json({ choices: [{ message: { content: JSON.stringify({ grab: "सोच के", say: "सोचिए ना, तब तक फ़ॉर्म भर देता हूँ।", say_en: "Do think, I'll fill the form." }) } }], usage: { prompt_tokens: 100, completion_tokens: 50 } }),
  tts: () => Response.json({ audios: [btoa("mp3")] }),
};

let mf;
before(async () => {
  const { outputFiles } = await build({ entryPoints: ["src/index.js"], bundle: true, format: "esm", write: false, external: ["cloudflare:workers"], logLevel: "error" });
  mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: outputFiles[0].text,
    compatibilityDate: "2026-11-11",
    bindings: { SARVAM_API_KEY: "test-key", DAILY_RUPEES: "150", VISITOR_RUPEES: "0.05" },
    durableObjects: { PURSE: { className: "Purse", useSQLite: true } },
    outboundService: async (req) => {
      const url = new URL(req.url);
      const kind = { "/v2/systemone": "prism", "/speech-to-text": "stt", "/v2/chat/completions": "chat", "/text-to-speech": "tts" }[url.pathname];
      const body = req.headers.get("content-type")?.includes("json") ? await req.json() : null;
      calls.push({ kind, body, key: req.headers.get("api-subscription-key") });
      return sarvam[kind](body);
    },
  }));
  await mf.ready;
});
after(() => mf.dispose());

let visitor = 0;
const post = async (path, body, ip = `10.0.0.${++visitor}`) => {
  calls.length = 0;
  const json = !(body instanceof FormData);
  const init = { method: "POST", headers: { "cf-connecting-ip": ip } };
  if (json) { init.body = JSON.stringify(body); init.headers["content-type"] = "application/json"; }
  else { const r = new Request("http://x/", { method: "POST", body }); init.body = Buffer.from(await r.arrayBuffer()); init.headers["content-type"] = r.headers.get("content-type"); init.headers["content-length"] = String(init.body.length); }
  const res = await mf.dispatchFetch("http://game.test/api/" + path, init);
  return { status: res.status, ...(await res.json()) };
};
const wav = (level, secs = 1) => {
  const b = Buffer.alloc(44 + 32000 * secs);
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
});

test("a comeback in the wrong script is thrown away and the game goes on", async () => {
  sarvam = { ...usual, chat: () => Response.json({ choices: [{ message: { content: '{"grab":"","say":"hello","say_en":"hello"}' } }], usage: {} }) };
  const r = await post("comeback", { seller: "mehul", lang: "ta-IN", said: "x y", sellerSaid: "?", kind: "later" });
  assert.equal(r.status, 200);
  assert.equal(r.sound, null);
});

test("a visitor who has used their share is told so, and another is not affected", async () => {
  sarvam = { ...usual };
  const ip = "10.9.9.9";
  let last;
  for (let i = 0; i < 40; i++) {
    last = await post("hear", wav(0.3, 5), ip);
    if (last.status === 429) break;
  }
  assert.equal(last.status, 429);
  assert.equal(last.error, "visitor_over");
  assert.equal((await post("hear", { said: "नहीं", sellerSaid: "?" })).status, 200);
});

test("nonsense requests are refused politely", async () => {
  sarvam = { ...usual };
  assert.equal((await post("hear", { said: "" })).error, "silence");
  assert.equal((await post("invent", { who: "hi" })).error, "too_short");
  assert.equal((await post("nothing-here", {})).status, 404);
  assert.equal((await post("hear", { said: "x".repeat(9000), sellerSaid: "?" })).status, 413);
});
