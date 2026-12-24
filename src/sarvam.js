// Thin client for the Sarvam APIs this project uses.
// Every call goes through request(), so timeouts, retries and the rupee ledger live in one place.

const BASE = "https://api.sarvam.ai";

// Pay-as-you-go prices in rupees (docs.sarvam.ai, December 2026).
export const PRICE = {
  chatIn: 10 / 1e6,
  chatOut: 25 / 1e6,
  prismIn: 4 / 1e6,
  ttsChar: 2 / 1000,
  cloneChar: 2 / 1000,
  translateChar: 2 / 1000,
  sttSecond: 0.49 / 60,
};

export class SarvamError extends Error {
  constructor(api, status, detail) {
    super(`${api} failed (${status}): ${detail}`);
    this.api = api;
    this.status = status;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

  async request(api, path, init, { timeoutMs = 20000, retries = 1 } = {}) {
    let last;
    let limited = 0; // rate-limit waits are counted apart from real failures
    for (let attempt = 0; attempt <= retries; attempt++) {
      const started = Date.now();
      try {
        const res = await this.fetch(BASE + path, {
          ...init,
          headers: { ...(init.headers ?? {}), "api-subscription-key": this.key },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (res.ok) return { res, ms: Date.now() - started };
        const detail = (await res.text()).slice(0, 300);
        last = new SarvamError(api, res.status, detail);
        // 4xx other than 429 will not get better by asking again.
        if (res.status !== 429 && res.status < 500) throw last;
        if (res.status === 429 && limited < 3) {
          limited++;
          attempt--;
          await sleep(Math.min(4000, 1000 * Number(res.headers.get("retry-after") || limited)));
          continue;
        }
      } catch (err) {
        if (err instanceof SarvamError && err.status !== 429 && err.status < 500) throw err;
        last = err instanceof SarvamError ? err : new SarvamError(api, 0, String(err?.message ?? err));
      }
      if (attempt < retries) await sleep(350 * (attempt + 1));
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
  async chat(messages, { model = "sarvam-105b-conversations", schema, maxTokens = 900, temperature = 0.7, timeoutMs } = {}) {
    const body = { model, messages, max_tokens: maxTokens, temperature };
    if (schema) body.response_format = { type: "json_schema", json_schema: { name: "result", strict: true, schema } };
    const { res, ms } = await this.json("chat", "/v2/chat/completions", body, { timeoutMs });
    const data = await res.json();
    const u = data.usage ?? {};
    this.onSpend({ api: model, rupees: (u.prompt_tokens ?? 0) * PRICE.chatIn + (u.completion_tokens ?? 0) * PRICE.chatOut, ms });
    const text = data.choices?.[0]?.message?.content ?? "";
    return schema ? parseJson(text) : text.trim();
  }

  /** Sarvam Prism: typed questions in, calibrated probabilities out. */
  async decide(state, questions) {
    const { res, ms } = await this.json("prism", "/v2/systemone", { model: "sarvam-prism", state, questions }, { timeoutMs: 8000 });
    const data = await res.json();
    this.onSpend({ api: "sarvam-prism", rupees: (data.usage?.input_tokens ?? 0) * PRICE.prismIn, ms });
    return data.answers;
  }

  /** Bulbul v4 Flash. Returns encoded audio bytes. */
  async speak(text, { speaker, lang = "hi-IN", pace = 1, codec = "mp3", rate = 24000 }) {
    const { res, ms } = await this.json(
      "tts",
      "/text-to-speech",
      {
        text,
        speaker,
        language_code: lang,
        model: "bulbul:v4-flash",
        pace,
        speech_sample_rate: rate,
        output_audio_codec: codec,
        enable_preprocessing: true,
      },
      { timeoutMs: 25000, retries: 2 },
    );
    const data = await res.json();
    this.onSpend({ api: "bulbul:v4-flash", rupees: text.length * PRICE.ttsChar, ms });
    return fromBase64(data.audios[0]);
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
    return { text: data.transcript ?? "", lang: data.language_code ?? null, words: data.words ?? [] };
  }

  /** Mayura in its everyday-speech register. */
  async translate(input, { from = "auto", to, mode = "modern-colloquial" }) {
    if (from === to) return input;
    const { res, ms } = await this.json("translate", "/translate", {
      input: input.slice(0, 1000),
      source_language_code: from,
      target_language_code: to,
      model: "mayura:v1",
      mode,
    });
    const data = await res.json();
    this.onSpend({ api: "mayura:v1", rupees: input.length * PRICE.translateChar, ms });
    return data.translated_text;
  }

  /**
   * Instant Voice Cloning with the clip sent inline: the voice is used for this one request
   * and never saved to a voice library.
   */
  async speakAs(refBytes, text, { lang, mime = "audio/wav" }) {
    const form = new FormData();
    form.set("text", text);
    form.set("language_code", lang);
    form.set("ref_audio", new Blob([refBytes], { type: mime }), "ref." + extension(mime));
    const { res, ms } = await this.request("clone", "/voices/clone", { method: "POST", body: form }, { timeoutMs: 40000 });
    const data = await res.json();
    this.onSpend({ api: "voice-cloning", rupees: text.length * PRICE.cloneChar, ms });
    return fromBase64(data.audio_b64 ?? data.audio);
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
