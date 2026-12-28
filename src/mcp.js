// Indus Cowork MCP server (JSON-RPC 2.0 over HTTP).
// Exposes Soch Ke Batata Hoon's real Prism judgment, trap audit, and multilingual drafting tools.
import { doorState, moneyLost } from "../public/shared/door.js";
import { followUpIcs, draftFor, rightsFor } from "../public/shared/rights.js";
import { LANGS } from "../public/shared/sellers.js";
import { DRAFT_MODEL, draftModes, generateDrafts } from "./drafts.js";
import { sameFigures } from "../public/shared/drafts.js";
import { judge } from "./judge.js";
import { clean } from "./text.js";

export const MCP_PROTOCOL = "2024-11-05";
export const MCP_URL = "https://soch-ke-batata-hoon.pages.dev/api/mcp";

export const MCP_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, OPTIONS",
  "access-control-allow-headers": "Content-Type, Mcp-Session-Id, Authorization",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "cache-control": "no-store",
};

const mcpJson = (body, status = 200) => Response.json(body, { status, headers: MCP_HEADERS });
const rpcError = (id, code, message, status = 200) => mcpJson({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);

const CATEGORIES = ["mehul", "pinky", "uncle", "chacha", "yours"];

const HELPLINES = {
  mehul: [
    { name: "IRDAI Bima Bharosa", number: "155255", url: "https://bimabharosa.irdai.gov.in/" },
    { name: "RBI CMS Ombudsman", number: "14448", url: "https://cms.rbi.org.in/" },
  ],
  pinky: [
    { name: "National Consumer Helpline", number: "1915", url: "https://consumerhelpline.gov.in/" },
    { name: "Cyber Crime Helpline", number: "1930", url: "https://cybercrime.gov.in/" },
  ],
  uncle: [
    { name: "National Consumer Helpline", number: "1915", url: "https://consumerhelpline.gov.in/" },
    { name: "Cyber Crime Helpline", number: "1930", url: "https://cybercrime.gov.in/" },
  ],
  chacha: [],
  yours: [
    { name: "National Consumer Helpline", number: "1915", url: "https://consumerhelpline.gov.in/" },
    { name: "Cyber Crime Helpline", number: "1930", url: "https://cybercrime.gov.in/" },
    { name: "RBI CMS Ombudsman", number: "14448", url: "https://cms.rbi.org.in/" },
    { name: "IRDAI Bima Bharosa", number: "155255", url: "https://bimabharosa.irdai.gov.in/" },
  ],
};

export const MCP_TOOLS = [
  {
    name: "test_refusal",
    description: "Score a draft refusal reply against a sales pitch using Sarvam Prism. Returns door-open %, verdict kind, politeness, and sharper wording.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["seller_said", "draft_reply"],
      properties: {
        seller_said: { type: "string", description: "What the seller, agent, or caller asked." },
        draft_reply: { type: "string", description: "The reply you are about to send or say." },
        scene: { type: "string", description: "Optional scene id (e.g. door, bank, emi, living_room)." },
      },
    },
  },
  {
    name: "audit_pitch_traps",
    description: "Test a sales pitch or renewal notice for consent traps, false urgency, lock-in red flags, and map it to Indian consumer rules and helplines.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["pitch_text"],
      properties: {
        pitch_text: { type: "string", description: "Forwarded WhatsApp pitch, renewal notice, or spoken offer." },
        category: { type: "string", enum: CATEGORIES, description: "Optional seller category: mehul (bank/insurance), pinky (holiday club), uncle (MLM/network), chacha (family loan), or yours." },
      },
    },
  },
  {
    name: "draft_refusal_letter",
    description: "Draft a refusal or cancellation request with optional Mayura translation and a user-selected follow-up.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        category: { type: "string", enum: CATEGORIES, description: "Offer category." },
        lang: { type: "string", enum: Object.keys(LANGS), description: "BCP-47 target language (e.g. en-IN, hi-IN, ta-IN, bn-IN, od-IN)." },
        offer: { type: "string", description: "Name or description of the offer." },
        seller: { type: "string", description: "Seller or company name." },
        price: { type: "string", description: "Amount or fee quoted." },
        lock_in: { type: "string", description: "Lock-in or tenure duration." },
        later_costs: { type: "string", description: "Recurring maintenance or renewal costs." },
        refund: { type: "string", description: "Refund or cancellation clause." },
        tone: { type: "string", enum: draftModes, description: "Choose refuse (polite), firm, family or cancel." },
        cancel: { type: "boolean", description: "True to draft a cancellation request instead of declining a new offer." },
        follow_up: { type: "string", format: "date", description: "Optional date explicitly selected by the user (YYYY-MM-DD). Never infer a deadline." },
      },
    },
  },
];

const ADVICE = {
  firm: "Strong refusal. Keep it short and stop explaining.",
  rude: "It shuts the door, though calmer wording protects the relationship too.",
  later: "Putting it off leaves the door open. Replace 'later' with a plain no.",
  excuse: "Giving a reason invites a workaround. Drop the excuse and refuse directly.",
  curious: "Asking for details keeps the pitch alive. Decline first if you don't want it.",
  yes: "This lets the seller proceed. Explicitly say you do not agree and do not enrol you.",
  unclear: "That does not clearly answer the question. State your refusal in one plain sentence.",
};

function inferCategory(text, explicit) {
  if (explicit && CATEGORIES.includes(explicit)) return explicit;
  const s = text.toLowerCase();
  if (/\b(fd|fixed deposit|insurance|policy|ulip|premium|bank|irdai)\b/.test(s)) return "mehul";
  if (/\b(holiday|resort|goa|timeshare|vacation|club membership|free trip)\b/.test(s)) return "pinky";
  if (/\b(network|downline|recruit|mlm|chain|join under|refer \d+)\b/.test(s)) return "uncle";
  if (/\b(borrow|lend|chacha|cousin|relative|next month|udhaar)\b/.test(s)) return "chacha";
  return "yours";
}

function detectFlags(text) {
  const checks = [
    ["consent_trap", /\b(no problem|no objection|no trouble|assume yes|unless you|proceed|enrol|fill(?:ing)? (?:in )?the form|sign here|auto[- ]?renew)\b|दिक्कत तो नहीं|ऐतराज़ तो नहीं|परेशानी तो नहीं/i, "Phrased so a reflex 'no' or silence lets them proceed."],
    ["urgency", /\b(today only|limited time|last chance|expires|hurry|tonight|right now|offer ends|only \d+ left)\b|आज ही|आख़िरी मौक़ा/i, "Check whether the advertised time limit applies."],
    ["lock_in", /\b(lock[- ]?in|non[- ]?refundable|no refund|years? tenure|\d+\s*years?)\b|लॉक[- ]?इन/i, "Long lock-in or restricted refund window."],
    ["later_costs", /\b(maintenance|annual fee|renewal fee|processing fee|gst extra|rises? every year|per year|per month)\b/i, "Recurring or hidden fees beyond the headline price."],
    ["sensitive_info", /\b(otp|upi|pin|cvv|account number|aadhaar|pan card)\b/i, "Asks for payment credentials or sensitive ID."],
  ];
  return checks.filter(([, re]) => re.test(text)).map(([code, , note]) => ({ code, note }));
}

async function runTool(name, args, deps) {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw Object.assign(new Error("arguments must be an object"), { rpcCode: -32602 });
  }
  if (name === "test_refusal") {
    const sellerSaid = clean(args.seller_said, 400);
    const draftReply = clean(args.draft_reply, 280);
    if (!sellerSaid || !draftReply) {
      throw Object.assign(new Error("seller_said and draft_reply are required"), { rpcCode: -32602 });
    }
    return deps.withSarvam(async (sarvam) => {
      const v = await judge(sarvam, sellerSaid, draftReply, clean(args.scene, 40) || undefined);
      const door = doorState(v.open);
      const openPct = Math.round(v.open * 100);
      const lost = moneyLost(v.open, 10_000);
      const advice = ADVICE[v.kind] ?? ADVICE.unclear;
      const summary = `Door ${openPct}% open (${door}, kind: ${v.kind}). Estimated risk on ₹10,000: ₹${lost.toLocaleString("en-IN")}. ${advice}`;
      return {
        content: [{ type: "text", text: summary }],
        structuredContent: { open: v.open, open_pct: openPct, door, kind: v.kind, polite: v.polite, lost_on_10000: lost, advice, model: v.model, ms: v.ms },
      };
    });
  }
  if (name === "audit_pitch_traps") {
    const pitchText = clean(args.pitch_text, 2400);
    if (!pitchText) {
      throw Object.assign(new Error("pitch_text is required"), { rpcCode: -32602 });
    }
    const category = inferCategory(pitchText, args.category);
    const r = rightsFor(category);
    const flags = detectFlags(pitchText);
    const nonEnglish = /[\u0900-\u0DFF]/.test(pitchText);
    return deps.withSarvam(async (sarvam) => {
      let reflexOpen = null;
      let trapRisk = flags.some((f) => f.code === "consent_trap") ? "high" : flags.length >= 2 ? "medium" : "low";
      try {
        const v = await judge(sarvam, pitchText, "No.");
        reflexOpen = Math.round(v.open * 100);
        if (v.open >= 0.5) trapRisk = "high";
        else if (v.open >= 0.35 && trapRisk === "low") trapRisk = "medium";
      } catch {}
      if (flags.length === 0 && nonEnglish && trapRisk === "low") trapRisk = "uncertain";
      const patternCoverage = nonEnglish ? "en-patterns-only" : "en";
      const uncertain = trapRisk === "uncertain";
      const helplines = HELPLINES[category] ?? HELPLINES.yours;
      const flagLines = flags.length
        ? flags.map((f) => `- ${f.code}: ${f.note}`).join("\n")
        : nonEnglish
          ? "- Keyword checks only match English phrases; review non-English terms manually."
          : "- No English keyword pattern matched; still review terms before agreeing.";
      const helpLine = helplines.length ? "\nHelplines: " + helplines.map((h) => `${h.name} (${h.number})`).join(", ") : "";
      const summary = `Trap risk: ${trapRisk.toUpperCase()}${reflexOpen !== null ? ` (bare "No." leaves door ${reflexOpen}% open)` : ""}\nCategory: ${category}: ${r.title}\n${flagLines}\nRule: ${r.rule}\nSay: "${r.say}"${helpLine}`;
      return {
        content: [{ type: "text", text: summary }],
        structuredContent: { category, trap_risk: trapRisk, uncertain, pattern_coverage: patternCoverage, reflex_no_open_pct: reflexOpen, flags, rule: r.rule, recommended_reply: r.say, firm_objection: r.stop, helplines },
      };
    });
  }
  if (name === "draft_refusal_letter") {
    const category = CATEGORIES.includes(args.category) ? args.category : "yours";
    const lang = typeof args.lang === "string" && Object.hasOwn(LANGS, args.lang) ? args.lang : "en-IN";
    if (args.tone != null && !draftModes.includes(args.tone)) {
      throw Object.assign(new Error("Unknown reply tone"), { rpcCode: -32602 });
    }
    const tone = args.cancel === true ? "cancel" : args.tone ?? "refuse";
    const cancel = tone === "cancel";
    const found = {
      what: clean(args.offer, 200),
      seller: clean(args.seller, 120),
      price: clean(args.price, 100),
      lock_in: clean(args.lock_in, 100),
      later_costs: clean(args.later_costs, 160),
      refund: clean(args.refund, 160),
    };
    const reminder = followUpIcs(args.follow_up);
    if (args.days_to_cancel != null || (args.follow_up != null && !reminder)) {
      throw Object.assign(new Error("Choose a valid follow_up date or omit it."), { rpcCode: -32602 });
    }
    const draft = draftFor(category, found, { cancel });
    const r = rightsFor(category);
    let subject = draft.subject;
    let body = tone === "firm" ? r.stop : tone === "family" ? rightsFor("chacha").say : draft.body;
    let model = null;
    // The playbook title is advice to the buyer, never part of the seller's offer.
    const categoryOffer = { mehul: "deposit to insurance plan", pinky: "holiday membership", uncle: "recruitment scheme", chacha: "family loan" };
    const offer = Object.entries(found).filter(([, v]) => v).map(([k, v]) => k + ": " + v).join(". ") || categoryOffer[category];
    if (offer) {
      try {
        const generated = await deps.withSarvam(client => generateDrafts(client, offer, "en-IN", [tone]));
        if (generated[tone]) {
          body = generated[tone];
          model = DRAFT_MODEL;
        }
      } catch { /* The editable template remains available if generation fails. */ }
    }
    let translated = false;
    if (lang !== "en-IN" && body.length <= 950) {
      try {
        await deps.withSarvam(async (sarvam) => {
          const [tSub, tBody] = await Promise.all([
            sarvam.translate(subject, { from: "en-IN", to: lang, mode: "formal", timeoutMs: 6000 }),
            sarvam.translate(body, { from: "en-IN", to: lang, mode: "formal", timeoutMs: 6000 }),
          ]);
          if (!sameFigures(body, tBody) || !tSub?.trim()) return;
          subject = tSub.trim();
          if (tBody?.trim()) body = tBody.trim();
          translated = Boolean(tSub?.trim() || tBody?.trim());
        });
      } catch {}
    }
    const text = "Subject: " + subject + "\n\n" + body + (reminder ? "\n\nFollow-up: " + reminder.date : "");
    return {
      content: [{ type: "text", text }],
      structuredContent: { category, lang, tone, model, fallback: !model, translated, subject, body, ics: reminder?.content ?? null, follow_up: reminder?.date ?? null, helpline: r.helpline, helpline_url: r.url },
    };
  }
  throw Object.assign(new Error(`Unknown tool: ${name}`), { rpcCode: -32601 });
}

/** Handle OPTIONS, GET, and JSON-RPC 2.0 POST requests on /api/mcp. */
export async function handleMcp(request, env, ctx, deps) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: MCP_HEADERS });
  if (request.method === "GET") {
    return mcpJson({
      name: "soch-ke-batata-hoon",
      protocolVersion: MCP_PROTOCOL,
      endpoint: MCP_URL,
      message: "Connect this URL as a Custom Connector (HTTP MCP) in Indus Cowork. Use POST with JSON-RPC 2.0.",
      tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
    }, 405);
  }
  if (request.method !== "POST") return rpcError(null, -32600, "Method not allowed", 405);

  let msg;
  try {
    msg = await deps.readJson(request, 16_384);
  } catch (err) {
    return rpcError(null, -32700, err?.message || "Invalid JSON", err?.status === 413 ? 413 : 400);
  }
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return rpcError(msg?.id, -32600, "Invalid JSON-RPC 2.0 request");
  }
  if (msg.method === "notifications/initialized") {
    return new Response(null, { status: 202, headers: MCP_HEADERS });
  }
  const hasId = Object.hasOwn(msg, "id") && msg.id !== undefined;
  if (msg.method === "initialize") {
    return mcpJson({
      jsonrpc: "2.0",
      id: msg.id ?? null,
      result: {
        protocolVersion: MCP_PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: "soch-ke-batata-hoon", version: "1.0.0" },
      },
    });
  }
  if (msg.method === "ping") {
    return mcpJson({ jsonrpc: "2.0", id: msg.id ?? null, result: {} });
  }
  if (msg.method === "tools/list") {
    return mcpJson({ jsonrpc: "2.0", id: msg.id ?? null, result: { tools: MCP_TOOLS } });
  }
  if (msg.method === "tools/call") {
    const name = msg.params?.name;
    const args = msg.params?.arguments ?? {};
    if (typeof name !== "string") return rpcError(msg.id, -32602, "params.name must be a string");
    try {
      const result = await runTool(name, args, deps);
      return hasId ? mcpJson({ jsonrpc: "2.0", id: msg.id, result }) : new Response(null, { status: 202, headers: MCP_HEADERS });
    } catch (err) {
      if (err?.rpcCode) return rpcError(msg.id, err.rpcCode, err.message);
      const text = err?.message || "Tool execution failed.";
      return mcpJson({ jsonrpc: "2.0", id: msg.id ?? null, result: { content: [{ type: "text", text }], isError: true } });
    }
  }
  return rpcError(msg.id, -32601, `Method not found: ${msg.method}`);
}
