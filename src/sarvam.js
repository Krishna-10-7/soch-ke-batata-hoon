// Thin client for the Sarvam APIs this project uses.
// Every call goes through request(), so timeouts, retries and the rupee ledger live in one place.

const BASE = "https://api.sarvam.ai";

// Pay-as-you-go prices in rupees (docs.sarvam.ai, December 2026).
export const PRICE = {
  chatIn: 10 / 1e6,
  chatOut: 25 / 1e6,
  gemmaIn: 35 / 1e6,
  gemmaOut: 90 / 1e6,
  prismIn: 4 / 1e6,
  clefIn: 20 / 1e6,
  ttsChar: 2 / 1000,
  ttsV3Char: 3 / 1000,
  sttSecond: 0.49 / 60,
  dictateSecond: 0.49 / 60,
  translateChar: 20 / 10_000, // per character
  page: 1, // Document AI Extract, basic mode
  call: 2, // conservative per-call estimate for Voice Agents budget guard
  clone: 1.5, // Content Studio instant voice cloning estimate per clip
};

const AGENTS_BASE = "https://apps.sarvam.ai/api/app-runtime";
const AGENT_PART = /^[\w.-]{3,80}$/;

/** Are Sarvam Voice Agents credentials configured and validly shaped? */
export const hasAgent = (env) =>
  Boolean(env?.SARVAM_AGENTS_KEY) &&
  [env.SARVAM_ORG_ID, env.SARVAM_WORKSPACE_ID, env.SARVAM_AGENT_ID].every((v) => AGENT_PART.test(v || ""));

/** Request a one-time signed WebSocket URL from Sarvam Voice Agents without exposing the key to the browser. */
export async function callAddress(env, { fetchImpl = fetch, onSpend = () => {} } = {}) {
  if (!hasAgent(env)) throw new SarvamError("voice-agents", 503, "Voice Agents credentials are not configured.");
  const base = (env.SARVAM_AGENTS_URL || AGENTS_BASE).replace(/\/+$/, "");
  const path = `/orgs/${encodeURIComponent(env.SARVAM_ORG_ID)}/workspaces/${encodeURIComponent(env.SARVAM_WORKSPACE_ID)}/apps/${encodeURIComponent(env.SARVAM_AGENT_ID)}/url?interaction_type=call`;
  const started = Date.now();
  let res;
  try {
    res = await fetchImpl(base + path, { headers: { "X-API-Key": env.SARVAM_AGENTS_KEY }, signal: AbortSignal.timeout(15_000) });
  } catch (err) {
    throw new SarvamError("voice-agents", 0, String(err?.message ?? err).slice(0, 120));
  }
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 200);
    throw new SarvamError("voice-agents", res.status, detail);
  }
  const data = await res.json().catch(() => ({}));
  if (!/^wss?:\/\//.test(data.url || "")) throw new SarvamError("voice-agents", 502, "No call WebSocket URL returned.");
  onSpend({ api: "voice-agents call", rupees: PRICE.call, ms: Date.now() - started });
  return { url: data.url, reference_id: data.reference_id };
}

export class SarvamError extends Error {
  constructor(api, status, detail) {
    super(`${api} failed (${status}): ${detail}`);
    this.api = api;
    this.status = status;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Parse Retry-After (delay-seconds or HTTP-date), clamped cleanly to [0, 4000] ms. */
export function retryAfterMs(header, fallbackMs) {
  const fallback = Math.max(0, Math.min(4000, fallbackMs));
  const raw = typeof header === "string" ? header.trim() : "";
  if (!raw || /^-\d+(\.\d+)?$/.test(raw)) return fallback;
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const secs = Number(raw);
    if (Number.isFinite(secs)) return Math.max(0, Math.min(4000, Math.round(secs * 1000)));
  }
  const when = Date.parse(raw);
  if (Number.isFinite(when)) return Math.max(0, Math.min(4000, when - Date.now()));
  return fallback;
}

export class Sarvam {
  /**
   * @param {string} key  api-subscription-key
   * @param {{onSpend?: (entry: {api: string, rupees: number, ms: number}) => void, fetch?: typeof fetch}} [opts]
   */
  constructor(key, opts = {}) {
    if (!key) throw new Error("SARVAM_API_KEY is missing");
    this.key = key;
    this.onSpend = opts.onSpend ?? (() => {});
    this.fetch = opts.fetch ?? ((...a) => fetch(...a));
  }

  async request(api, path, init, { timeoutMs = 20000, retries = 1, max429 = 3, budgetMs } = {}) {
    const deadline = Date.now() + (budgetMs ?? Math.min(Math.round(timeoutMs * 1.5), timeoutMs + 10_000));
    let last;
    let limited = 0; // rate-limit waits are counted apart from real failures
    for (let attempt = 0; attempt <= retries; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 500 && last) break;
      const started = Date.now();
      try {
        const res = await this.fetch(BASE + path, {
          ...init,
          headers: { ...(init.headers ?? {}), "api-subscription-key": this.key },
          signal: AbortSignal.timeout(Math.max(500, Math.min(timeoutMs, remaining))),
        });
        if (res.ok) return { res, ms: Date.now() - started };
        const detail = (await res.text()).slice(0, 300);
        last = new SarvamError(api, res.status, detail);
        // 4xx other than 429 will not get better by asking again.
        if (res.status !== 429 && res.status < 500) throw last;
        if (res.status === 429 && limited < max429) {
          limited++;
          const wait = retryAfterMs(res.headers.get("retry-after"), 1000 * limited);
          if (Date.now() + wait + 500 >= deadline) break;
          attempt--;
          await sleep(wait);
          continue;
        }
      } catch (err) {
        if (err instanceof SarvamError && err.status !== 429 && err.status < 500) throw err;
        last = err instanceof SarvamError ? err : new SarvamError(api, 0, String(err?.message ?? err));
      }
      if (attempt < retries) {
        const wait = 350 * (attempt + 1);
        if (Date.now() + wait + 500 >= deadline) break;
        await sleep(wait);
      }
    }
    throw last;
  }

  json(api, path, body, opts) {
    return this.request(
      api,
      path,
      { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
      opts,
    );
  }

  /** Sarvam 105B Conversations by default: no reasoning step, answers in about a second. */
  async chat(messages, { model = "sarvam-105b-conversations", schema, maxTokens = 900, temperature = 0.7, timeoutMs, retries } = {}) {
    const body = { model, messages, max_tokens: maxTokens, temperature };
    if (schema) body.response_format = { type: "json_schema", json_schema: { name: "result", strict: true, schema } };
    const { res, ms } = await this.json("chat", "/v2/chat/completions", body, { timeoutMs, retries });
    const data = await res.json();
    const u = data.usage ?? {};
    this.onSpend({ api: model, rupees: (u.prompt_tokens ?? 0) * (model === "gemma4" ? PRICE.gemmaIn : PRICE.chatIn) + (u.completion_tokens ?? 0) * (model === "gemma4" ? PRICE.gemmaOut : PRICE.chatOut), ms });
    const text = data.choices?.[0]?.message?.content ?? "";
    return schema ? parseJson(text) : text.trim();
  }

  /** Sarvam Prism: typed questions in, calibrated probabilities out. */
  async decide(state, questions, { model = "sarvam-prism", retries } = {}) {
    const { res, ms } = await this.json("prism", "/v2/systemone", { model, state, questions }, { timeoutMs: 8000, retries });
    const data = await res.json();
    this.onSpend({ api: model, rupees: (data.usage?.input_tokens ?? 0) * (model === "clef" ? PRICE.clefIn : PRICE.prismIn), ms });
    return data.answers;
  }

  /** Bulbul v4 Flash. Returns encoded audio bytes. */
  async speak(text, { speaker, lang = "hi-IN", pace = 1, pitch = 0, model = "bulbul:v4-flash", codec = "mp3", rate = 24000 }) {
    const body = { text, speaker, language_code: lang, model, pace, pitch, speech_sample_rate: rate, output_audio_codec: codec, enable_preprocessing: true };
    // The streaming endpoint sends plain bytes, which saves a small server the work of decoding
    // base64. A WAV needs its length in the header, so those come from the other one.
    const plain = codec === "mp3";
    const { res, ms } = await this.json("tts", plain ? "/text-to-speech/stream" : "/text-to-speech", body, { timeoutMs: 25000, retries: 2 });
    const bytes = plain ? new Uint8Array(await res.arrayBuffer()) : fromBase64((await res.json()).audios[0]);
    if (!bytes.length) throw new SarvamError("tts", 502, "empty audio"); // nothing came, so nothing is counted
    this.onSpend({ api: model, rupees: text.length * (model === "bulbul:v3" ? PRICE.ttsV3Char : PRICE.ttsChar), ms });
    return bytes;
  }

  /** Saaras v4 on a clip of up to 30 seconds. */
  async listen(bytes, { mime = "audio/webm", lang = "unknown", mode = "transcribe", words = false, keyterms = [], seconds = 10 } = {}) {
    const form = new FormData();
    form.set("model", "saaras:v4");
    form.set("mode", mode);
    form.set("language_code", lang);
    if (words) form.set("timestamp_granularity", "word");
    if (keyterms.length) form.set("keyterms", JSON.stringify(keyterms.slice(0, 50)));
    form.set("file", new Blob([bytes], { type: mime }), "note." + extension(mime));
    const { res, ms } = await this.request("stt", "/speech-to-text", { method: "POST", body: form }, { timeoutMs: 25000 });
    const data = await res.json();
    this.onSpend({ api: "saaras:v4", rupees: seconds * PRICE.sttSecond, ms });
    return { text: data.transcript ?? "", lang: data.language_code ?? null, sure: data.language_probability ?? null, words: data.words ?? [] };
  }

  /** Dictate v1 on a clip of up to 30 seconds: returns clean, punctuated text without fillers. */
  async dictate(bytes, { mime = "audio/wav", lang = "auto", mode = "codemix", rules, seconds = 10 } = {}) {
    const form = new FormData();
    form.set("model", "dictate-v1");
    // The game and Saaras use od-IN. Dictate accepts the BCP 47 code or-IN.
    form.set("language_code", lang === "od-IN" ? "or-IN" : lang);
    form.set("mode", mode);
    form.set("style", JSON.stringify({ preset: "clean", ...(rules ? { rules } : {}) }));
    form.set("file", new Blob([bytes], { type: mime }), "note." + extension(mime));
    const { res, ms } = await this.request("dictate", "/v2/dictate", { method: "POST", body: form, redirect: "manual" }, { timeoutMs: 25000 });
    const data = await res.json();
    const usedSeconds = Number.isFinite(data.usage?.audio_duration_s) ? data.usage.audio_duration_s : seconds;
    this.onSpend({ api: "dictate-v1", rupees: usedSeconds * PRICE.dictateSecond, ms });
    const text = data.text?.trim() || "";
    return { text: text || data.transcript?.trim() || "", transcript: data.transcript ?? "", lang: data.language_code ?? lang, ms, degraded: !!data.degraded || !text };
  }

  /** Content Studio instant voice cloning: speaks `text` in the reference speaker's voice. */
  async cloneVoice(refBytes, { text, refMime = "audio/wav", lang = "hi-IN" } = {}) {
    const line = String(text ?? "").trim().slice(0, 400);
    if (!line) throw new SarvamError("clone", 400, "empty text");
    const form = new FormData();
    form.set("text", line);
    form.set("language_code", lang === "od-IN" ? "or-IN" : lang);
    form.set("ref_audio", new Blob([refBytes], { type: refMime }), "ref." + extension(refMime));
    const { res, ms } = await this.request("clone", "/voices/clone", { method: "POST", body: form }, { timeoutMs: 25000, retries: 1, max429: 1 });
    const ct = res.headers.get("content-type") ?? "";
    let bytes;
    let mime = "audio/wav";
    if (ct.includes("application/json")) {
      const data = await res.json();
      const b64 = data.audio_b64 ?? data.audio ?? "";
      bytes = b64 ? fromBase64(b64) : new Uint8Array(0);
    } else {
      bytes = new Uint8Array(await res.arrayBuffer());
      if (ct.includes("mpeg")) mime = "audio/mpeg";
    }
    if (!bytes.length) throw new SarvamError("clone", 502, "empty audio");
    if (bytes.length >= 4 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) mime = "audio/wav";
    this.onSpend({ api: "content-studio:clone", rupees: PRICE.clone, ms });
    return { bytes, mime, ms };
  }

  /** Mayura, for one short line. `gender` is the speaker's, which Hindi and Marathi verbs need. */
  async translate(input, { from, to, gender, mode = "modern-colloquial", timeoutMs = 4000 } = {}) {
    const text = input.slice(0, 950);
    const body = { input: text, source_language_code: from, target_language_code: to, model: "mayura:v1", mode, ...(gender ? { speaker_gender: gender === "woman" ? "Female" : "Male" } : {}) };
    // Formal drafts and extracted terms occasionally get a transient 5xx.
    // Keep one retry inside the existing time budget. Captions stay single-shot.
    const { res, ms } = await this.json("translate", "/translate", body, {
      timeoutMs, retries: mode === "formal" ? 1 : 0, max429: 0, budgetMs: timeoutMs,
    });
    const out = (await res.json()).translated_text ?? "";
    this.onSpend({ api: "mayura:v1", rupees: text.length * PRICE.translateChar, ms });
    return out;
  }

  /**
   * Document AI: hand over one page and a list of questions, get the answers and where each was
   * found. It is a job, so this waits for it, usually about five seconds.
   */
  async readPage(bytes, { mime, schema, waitMs = 26_000, every = 700, maxPolls = 18 }) {
    const form = new FormData();
    form.set("file", new Blob([bytes], { type: mime }), mime === "image/png" ? "page.png" : "page.jpg");
    form.set("schema", JSON.stringify(schema));
    const started = Date.now();
    const { res } = await this.request("doc-ai", "/doc-ai/v1/job/extract", { method: "POST", body: form }, { timeoutMs: 12_000, retries: 0, max429: 0 });
    const { job_id: job } = await res.json();
    this.onSpend({ api: "doc-ai extract", rupees: PRICE.page, ms: 0 });
    const ask = async (what) => (await this.request("doc-ai", `/doc-ai/v1/job/${encodeURIComponent(job)}/${what}`, { method: "GET" }, { timeoutMs: 6000, retries: 0, max429: 0 })).res.json();
    let done = false;
    for (let n = 0; n < maxPolls; n++) {
      await sleep(n < 8 ? every : every * 2); // capped with retries: 0 so total subrequests stay <= 26 (free Worker limit is 50)
      let status;
      try {
        ({ status } = await ask("status"));
      } catch (err) {
        if (err instanceof SarvamError && (err.status === 429 || err.status >= 500 || err.status === 0) && n < maxPolls - 1 && Date.now() - started <= waitMs) continue;
        throw err;
      }
      if (status === "completed" || status === "partially_completed") { done = true; break; }
      if (status === "failed" || status === "rejected") throw new SarvamError("doc-ai", 422, status);
      if (Date.now() - started > waitMs) break;
    }
    if (!done) throw new SarvamError("doc-ai", 0, "still reading");
    return { ...(await ask("results")), ms: Date.now() - started };
  }
}

export function extension(mime) {
  const m = mime.split(";")[0].trim();
  return { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/aac": "aac" }[m] ?? "webm";
}

export function parseJson(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new SyntaxError("The model returned no JSON object");
  return JSON.parse(text.slice(start, end + 1));
}

export function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
