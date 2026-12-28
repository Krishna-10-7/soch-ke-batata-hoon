import test from "node:test";
import assert from "node:assert/strict";
import { MCP_PROTOCOL, MCP_TOOLS, handleMcp } from "../src/mcp.js";
import { estimateTotal } from "../src/paper.js";
import { PRICE, Sarvam, SarvamError } from "../src/sarvam.js";

const mockPrism = (probs = { firm: 0.05, rude: 0, later: 0.9, excuse: 0.02, curious: 0.02, yes: 0.01, unclear: 0 }, polite = 2) => ({
  decide: async () => ({ kind: { probabilities: probs }, polite: { score: polite } }),
  translate: async (text, { to }) => `[${to}] ${text}`,
});

const makeDeps = (sarvam = mockPrism()) => ({
  readJson: async (req) => req.json(),
  withSarvam: async (fn) => fn(sarvam),
});

const rpc = (body, method = "POST") =>
  new Request("https://soch-ke-batata-hoon.pages.dev/api/mcp", {
    method,
    headers: { "content-type": "application/json", origin: "https://cowork.sarvam.ai" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });

test("MCP handles CORS preflight and GET discovery", async () => {
  const opt = await handleMcp(rpc(null, "OPTIONS"), {}, {}, makeDeps());
  assert.equal(opt.status, 204);
  assert.equal(opt.headers.get("access-control-allow-origin"), "*");

  const get = await handleMcp(rpc(null, "GET"), {}, {}, makeDeps());
  assert.equal(get.status, 405);
  const info = await get.json();
  assert.equal(info.protocolVersion, MCP_PROTOCOL);
  assert.equal(info.tools.length, 3);
});

test("MCP handles initialize, notifications/initialized, ping, and tools/list", async () => {
  const init = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 1, method: "initialize" }), {}, {}, makeDeps())).json();
  assert.equal(init.result.protocolVersion, MCP_PROTOCOL);
  assert.equal(init.result.serverInfo.name, "soch-ke-batata-hoon");

  const notif = await handleMcp(rpc({ jsonrpc: "2.0", method: "notifications/initialized" }), {}, {}, makeDeps());
  assert.equal(notif.status, 202);

  const ping = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 2, method: "ping" }), {}, {}, makeDeps())).json();
  assert.deepEqual(ping.result, {});

  const list = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 3, method: "tools/list" }), {}, {}, makeDeps())).json();
  assert.deepEqual(list.result.tools.map((t) => t.name), MCP_TOOLS.map((t) => t.name));
});

test("test_refusal runs Prism judgment and returns open %, kind, and risk", async () => {
  const res = await handleMcp(
    rpc({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "test_refusal", arguments: { seller_said: "Shall I move your FD?", draft_reply: "I will think later" } },
    }),
    {},
    {},
    makeDeps(),
  );
  const data = await res.json();
  assert.equal(data.result.structuredContent.kind, "later");
  assert.equal(data.result.structuredContent.open_pct, 95);
  assert.equal(data.result.structuredContent.door, "inside");
  assert.equal(data.result.structuredContent.lost_on_10000, 9500);
});

test("audit_pitch_traps catches consent traps, urgency, and maps Indian helplines", async () => {
  const res = await handleMcp(
    rpc({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "audit_pitch_traps",
        arguments: { pitch_text: "Today only! Free Goa trip! Filling in the form, no objection right? 25 years lock-in, ₹18,500/yr maintenance." },
      },
    }),
    {},
    {},
    makeDeps(mockPrism({ firm: 0.05, yes: 0.9, later: 0.02, excuse: 0.01, curious: 0.01, rude: 0, unclear: 0.01 })),
  );
  const sc = (await res.json()).result.structuredContent;
  assert.equal(sc.category, "pinky");
  assert.equal(sc.trap_risk, "high");
  assert.ok(sc.flags.some((f) => f.code === "consent_trap"));
  assert.ok(sc.flags.some((f) => f.code === "urgency"));
  assert.ok(sc.flags.some((f) => f.code === "lock_in"));
  assert.ok(sc.flags.some((f) => f.code === "later_costs"));
  assert.ok(sc.helplines.some((h) => h.number === "1915"));
});

test("audit_pitch_traps flags non-English pitches with zero English hits as uncertain", async () => {
  const res = await handleMcp(
    rpc({
      jsonrpc: "2.0",
      id: 50,
      method: "tools/call",
      params: { name: "audit_pitch_traps", arguments: { pitch_text: "नमस्ते सर, यह नया बैंक प्लान बहुत अच्छा है।" } },
    }),
    {},
    {},
    makeDeps(mockPrism({ firm: 0.9, rude: 0, later: 0.04, excuse: 0.03, curious: 0.02, yes: 0.01, unclear: 0 })),
  );
  const data = await res.json();
  const sc = data.result.structuredContent;
  assert.equal(sc.trap_risk, "uncertain");
  assert.equal(sc.uncertain, true);
  assert.equal(sc.pattern_coverage, "en-patterns-only");
  assert.match(data.result.content[0].text, /Keyword checks only match English phrases/);
});

test("draft_refusal_letter translates via Mayura and attaches valid .ics reminder", async () => {
  const res = await handleMcp(
    rpc({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: {
        name: "draft_refusal_letter",
        arguments: {
          category: "mehul",
          lang: "hi-IN",
          seller: "Chamak Bank",
          price: "₹1,49,000",
          lock_in: "25 years",
          cancel: true,
          follow_up: "2099-01-01",
        },
      },
    }),
    {},
    {},
    makeDeps(),
  );
  const sc = (await res.json()).result.structuredContent;
  assert.equal(sc.translated, true);
  assert.ok(sc.subject.startsWith("[hi-IN] "));
  assert.ok(sc.body.startsWith("[hi-IN] "));
  assert.match(sc.body, /Chamak Bank/);
  assert.match(sc.ics, /BEGIN:VCALENDAR/);
  assert.match(sc.ics, /BEGIN:VEVENT/);
  assert.match(sc.ics, /END:VCALENDAR/);
});

test("MCP returns JSON-RPC errors on bad method, bad params, and unknown tool", async () => {
  const badMethod = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 7, method: "nope" }), {}, {}, makeDeps())).json();
  assert.equal(badMethod.error.code, -32601);

  const badParams = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "test_refusal", arguments: {} } }), {}, {}, makeDeps())).json();
  assert.equal(badParams.error.code, -32602);

  const badTool = await (await handleMcp(rpc({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "missing", arguments: {} } }), {}, {}, makeDeps())).json();
  assert.equal(badTool.error.code, -32601);
});

test("estimateTotal computes multi-year totals cleanly and ignores incomplete or percentage-only text", () => {
  assert.deepEqual(
    estimateTotal({ price: { text: "₹1,49,000" }, later_costs: { text: "₹18,500/yr maintenance" }, lock_in: { text: "25 years" } }),
    { totalRupees: 611_500, breakdown: "₹1,49,000 + ₹18,500/yr × 25 yrs = ₹6,11,500" },
  );
  assert.deepEqual(
    estimateTotal({ price: { text: "₹3,000 per month" }, lock_in: { text: "12 months" } }),
    { totalRupees: 36_000, breakdown: "₹3,000/mo × 12 mos = ₹36,000" },
  );
  assert.deepEqual(
    estimateTotal({ price: { text: "₹1 lakh" }, later_costs: { text: "Rises 10% every year, ₹5,000/yr" }, lock_in: { text: "5 yrs" } }),
    { totalRupees: 130525.5, breakdown: "₹1,00,000 + ₹5,000/yr × 5 yrs (+10%/yr) = ₹1,30,525.5" },
  );
  assert.equal(estimateTotal({ price: { text: "₹10,000" } }).totalRupees, 10000);
  assert.equal(estimateTotal({ price: { text: "₹10,000" }, later_costs: { text: "one-time fee ₹500" }, lock_in: { text: "5 years" } }).totalRupees, 10500);
});

test("Sarvam.dictate sends mode=codemix, style JSON, and maps od-IN to or-IN", async () => {
  let seen;
  const spends = [];
  const client = new Sarvam("k", {
    onSpend: (e) => spends.push(e),
    fetch: async (url, init) => {
      seen = { url: String(url), form: init.body };
      return Response.json({ text: "Clean ₹5,000 note.", transcript: "uh five thousand", language_code: "or-IN", usage: { audio_duration_s: 2 } });
    },
  });
  const out = await client.dictate(new Uint8Array(100), { lang: "od-IN", rules: "Use ₹." });
  assert.equal(out.text, "Clean ₹5,000 note.");
  assert.equal(seen.form.get("mode"), "codemix");
  assert.equal(seen.form.get("language_code"), "or-IN");
  assert.deepEqual(JSON.parse(seen.form.get("style")), { preset: "clean", rules: "Use ₹." });
  assert.equal(spends[0].api, "dictate-v1");
});

test("Sarvam.cloneVoice posts multipart ref_audio, decodes audio_b64 WAV, and charges PRICE.clone", async () => {
  const sampleWav = Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt ");
  let seen;
  const spends = [];
  const client = new Sarvam("k", {
    onSpend: (e) => spends.push(e),
    fetch: async (url, init) => {
      seen = { url: String(url), form: init.body };
      return Response.json({ audio_b64: sampleWav.toString("base64") });
    },
  });
  const out = await client.cloneVoice(new Uint8Array(100), { text: "ନା, ମୁଁ ଚାହୁଁନାହିଁ।", lang: "od-IN" });
  assert.match(seen.url, /\/voices\/clone$/);
  assert.equal(seen.form.get("language_code"), "or-IN");
  assert.ok(seen.form.get("ref_audio"));
  assert.equal(out.mime, "audio/wav");
  assert.equal(out.bytes.byteLength, sampleWav.byteLength);
  assert.equal(spends[0].api, "content-studio:clone");
  assert.equal(spends[0].rupees, PRICE.clone);

  const emptyClient = new Sarvam("k", { fetch: async () => Response.json({ audio_b64: "" }) });
  await assert.rejects(emptyClient.cloneVoice(new Uint8Array(10), { text: "hi" }), (e) => e instanceof SarvamError && e.status === 502);
});

test("MCP never invents a cancellation date from a category or refund clause", async () => {
  const call = async extra => (await handleMcp(rpc({ jsonrpc: "2.0", id: 100, method: "tools/call",
    params: { name: "draft_refusal_letter", arguments: { category: "mehul", refund: "Processed in 30 days", ...extra } } }), {}, {}, makeDeps())).json();
  assert.equal((await call({})).result.structuredContent.ics, null);
  assert.equal((await call({ follow_up: "bad" })).error.code, -32602);
  assert.equal((await call({ days_to_cancel: 30 })).error.code, -32602);
});

test("formal Mayura drafts retry one transient error while preserving input", async () => {
  const bodies = [];
  const client = new Sarvam("test", { fetch: async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return bodies.length === 1 ? new Response(null, { status: 500 }) : Response.json({ translated_text: "नहीं ₹500" });
  } });
  assert.equal(await client.translate("No ₹500", { from: "en-IN", to: "hi-IN", mode: "formal" }), "नहीं ₹500");
  assert.equal(bodies.length, 2);
  assert.deepEqual(bodies[0], bodies[1]);
});

test("MCP uses the requested 105B tone and reports a local fallback on provider failure", async () => {
  const call = async chat => (await (await handleMcp(rpc({ jsonrpc: "2.0", id: 102, method: "tools/call",
    params: { name: "draft_refusal_letter", arguments: { offer: "Phone", tone: "firm" } } }), {}, {}, makeDeps({ chat }))).json()).result.structuredContent;
  let sent;
  const live = await call(async messages => {
    sent = JSON.parse(messages[1].content);
    return { firm: "Do not start a phone plan." };
  });
  assert.deepEqual(sent, { offer: "what: Phone" });
  assert.equal(live.body, "Do not start a phone plan.");
  assert.equal(live.fallback, false);
  assert.equal(live.model, "sarvam-105b-conversations");
  const local = await call(async () => { throw new Error("offline"); });
  assert.equal(local.fallback, true);
  assert.equal(local.model, null);
});
