// Reproducible live smoke verification against the deployed Cloudflare Worker.
// Usage: node scripts/verify-live.mjs [--base https://soch-ke-batata-hoon.pages.dev] [--out docs/live-proof.md]
// Requires zero external packages and prints zero secrets or PII.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const base = flag("--base", "https://soch-ke-batata-hoon.pages.dev").replace(/\/+$/, "");
const outPath = path.resolve(root, flag("--out", "docs/live-proof.md"));
const guestHeaders = process.env.GUEST_PASS ? { "x-guest": process.env.GUEST_PASS } : {};

const readAsset = (rel) => fs.readFileSync(path.join(root, rel));
const cleanCell = (s) => String(s ?? "").replaceAll("|", "/").replace(/[\r\n]+/g, " ").trim().slice(0, 120);

const results = [];

async function probe(endpoint, product, fn) {
  const started = Date.now();
  try {
    const { status, summary } = await fn();
    const ms = Date.now() - started;
    results.push({ endpoint, product, status, ms, ok: true, summary: cleanCell(summary) });
    console.log(`PASS  ${endpoint.padEnd(28)} ${status}  ${String(ms).padStart(5)} ms  ${summary}`);
  } catch (err) {
    const ms = Date.now() - started;
    const status = err?.status ?? "ERR";
    const summary = cleanCell(err?.message ?? err);
    results.push({ endpoint, product, status, ms, ok: false, summary });
    console.error(`FAIL  ${endpoint.padEnd(28)} ${status}  ${String(ms).padStart(5)} ms  ${summary}`);
  }
}

async function reqJson(route, init = {}) {
  const res = await fetch(base + route, {
    ...init,
    headers: { ...guestHeaders, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(35_000),
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  if (!res.ok) {
    const msg = data?.message || data?.error || text.slice(0, 120) || `HTTP ${res.status}`;
    throw Object.assign(new Error(msg), { status: res.status });
  }
  return { res, data };
}

await probe("GET /api/health", "Platform health", async () => {
  const { res, data } = await reqJson("/api/health");
  if (!data?.ok || !data?.ready) throw Object.assign(new Error("health not ready"), { status: res.status });
  return { status: res.status, summary: `ok=${data.ok}, ready=${data.ready}, calls=${data.calls}, clone=${data.clone}, mcp=${data.mcp}` };
});

await probe("POST /api/drafts", "Sarvam 105B", async () => {
  const { res, data } = await reqJson("/api/drafts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ offer: "Phone on EMI at Rs 3,000 per month for 12 months with Rs 999 processing fee.", lang: "en-IN" }),
  });
  const count = Object.keys(data?.drafts ?? {}).length;
  if (!count) throw Object.assign(new Error("no drafts returned"), { status: res.status });
  return { status: res.status, summary: `${count} reply styles via ${data.model} (server ${data.ms} ms)` };
});

await probe("POST /api/hear", "Sarvam Prism", async () => {
  const { res, data } = await reqJson("/api/hear", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sellerSaid: "Shall I start the policy right now?", said: "No, I do not want this policy.", scene: "bank" }),
  });
  if (!data?.kind || !Number.isFinite(data?.open)) throw Object.assign(new Error("invalid verdict"), { status: res.status });
  return { status: res.status, summary: `kind=${data.kind}, open=${Math.round(data.open * 100)}%, model=${data.model}` };
});

await probe("POST /api/translate", "Mayura Translate", async () => {
  const { res, data } = await reqJson("/api/translate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "No, I do not want this policy. Please do not proceed.", from: "en-IN", to: "hi-IN", mode: "formal" }),
  });
  if (!data?.translated?.trim()) throw Object.assign(new Error("empty translation"), { status: res.status });
  return { status: res.status, summary: `en-IN -> hi-IN (${data.translated.length} chars, server ${data.ms} ms)` };
});

await probe("POST /api/dictate", "Sarvam Dictate", async () => {
  const wav = readAsset("public/voice/listen/dictate-sample.wav");
  const form = new FormData();
  form.set("audio", new Blob([wav], { type: "audio/wav" }), "dictate-sample.wav");
  form.set("lang", "hi-IN");
  form.set("purpose", "pitch");
  const { res, data } = await reqJson("/api/dictate", { method: "POST", body: form });
  if (!data?.text?.trim()) throw Object.assign(new Error("empty dictate text"), { status: res.status });
  return { status: res.status, summary: `${data.text.length} chars, degraded=${Boolean(data.degraded)}, server ${data.ms} ms` };
});

await probe("POST /api/read", "Document AI", async () => {
  const flyer = readAsset("public/img/flyer.jpg");
  const form = new FormData();
  form.set("page", new Blob([flyer], { type: "image/jpeg" }), "flyer.jpg");
  form.set("lang", "hi-IN");
  const { res, data } = await reqJson("/api/read", { method: "POST", body: form });
  const keys = Object.keys(data?.found ?? {});
  if (!keys.length) throw Object.assign(new Error("no findings extracted"), { status: res.status });
  const total = data?.total?.breakdown ? `, total=${data.total.breakdown}` : "";
  return { status: res.status, summary: `${keys.length} fields (${keys.slice(0, 4).join(", ")})${total}` };
});

await probe("POST /api/mcp (tools/list)", "Indus Cowork MCP", async () => {
  const { res, data } = await reqJson("/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  const names = (data?.result?.tools ?? []).map((t) => t.name);
  if (names.length < 3) throw Object.assign(new Error("expected 3 MCP tools"), { status: res.status });
  return { status: res.status, summary: `${names.length} tools: ${names.join(", ")}` };
});

await probe("POST /api/mcp (test_refusal)", "Indus Cowork MCP + Prism", async () => {
  const { res, data } = await reqJson("/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "test_refusal", arguments: { seller_said: "Shall I fill in the form?", draft_reply: "Let me think and tell you later." } },
    }),
  });
  const sc = data?.result?.structuredContent;
  if (!sc?.kind) throw Object.assign(new Error("missing structuredContent"), { status: res.status });
  return { status: res.status, summary: `kind=${sc.kind}, open=${sc.open_pct}%, door=${sc.door}` };
});

await probe("POST /api/invent", "Token Factory (Gemma 4)", async () => {
  const { res, data } = await reqJson("/api/invent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ who: "A gym trainer pushing a ₹24,000 yearly membership today only.", lang: "en-IN" }),
  });
  if (data?.id !== "yours" || !data?.card || !data?.name?.text || !data?.lines?.pitch?.text) {
    throw Object.assign(new Error("invalid seller payload"), { status: res.status });
  }
  return { status: res.status, summary: `model=${data.model}, brings=${data.brings}, lines=${Object.keys(data.lines).length}` };
});

await probe("POST /api/clone-refusal", "Content Studio + Saaras", async () => {
  const wav = readAsset("public/voice/listen/hi-IN.wav");
  const form = new FormData();
  form.set("audio", new Blob([wav], { type: "audio/wav" }), "hi-IN.wav");
  form.set("consent", "yes");
  form.set("text", "नहीं, मुझे यह नहीं चाहिए।");
  form.set("lang", "hi-IN");
  const res = await fetch(base + "/api/clone-refusal", {
    method: "POST",
    headers: { ...guestHeaders },
    body: form,
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) {
    const errText = (await res.text().catch(() => "")).slice(0, 160);
    throw Object.assign(new Error(errText || `HTTP ${res.status}`), { status: res.status });
  }
  const ct = res.headers.get("content-type") ?? "";
  const buf = await res.arrayBuffer();
  if (!ct.startsWith("audio/") || buf.byteLength === 0) {
    throw Object.assign(new Error(`unexpected audio response (${ct}, ${buf.byteLength} B)`), { status: res.status });
  }
  return { status: res.status, summary: `${ct}, ${buf.byteLength} B, x-clone-ms=${res.headers.get("x-clone-ms") ?? "?"}` };
});

const now = new Date();
const utcStamp = now.toISOString().replace("T", " ").slice(0, 19) + " UTC";
const istStamp = new Date(now.getTime() + 5.5 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST";
const passed = results.filter((r) => r.ok).length;

const lines = [
  "# Live Production Verification Proof",
  "",
  `- **Target:** \`${base}\``,
  `- **Checked at:** ${utcStamp} (${istStamp})`,
  `- **Result:** **${passed}/${results.length} passed**`,
  `- **Command:** \`npm run verify:live\``,
  "",
  "| Endpoint | Sarvam Product | Status | Latency | Verified Result |",
  "|---|---|---:|---:|---|",
  ...results.map((r) => `| \`${r.endpoint}\` | ${r.product} | ${r.ok ? r.status : `FAIL (${r.status})`} | ${r.ms} ms | ${r.summary} |`),
  "",
  "All probes use fictional offers and bundled sample audio from this repository. No API keys, tokens, or personal data are included.",
  "",
];

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join("\n"), "utf8");
console.log(`\nWrote ${path.relative(root, outPath)} (${passed}/${results.length} passed).`);
if (passed !== results.length) process.exit(1);
