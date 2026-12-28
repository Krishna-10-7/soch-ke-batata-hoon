// A live spoken callback drill powered by Sarvam Voice Agents.
// The vendored SDK (MIT, Sarvam AI) only loads when the player taps to take the call.

const NAMES = {
  "hi-IN": "Hindi",
  "en-IN": "English",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "bn-IN": "Bengali",
  "mr-IN": "Marathi",
  "gu-IN": "Gujarati",
  "pa-IN": "Punjabi",
  "od-IN": "Odia",
};

const MAX_CALL_MS = 3 * 60_000;
const VOICE_RMS = 0.025;

/** Merge growing partial transcripts from Sarvam Voice Agents without duplicating sentences. */
export function mergeLine(list, words) {
  const tokens = (s) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean);
  const grows = (prev) => {
    const a = tokens(prev), b = tokens(words);
    const n = Math.min(a.length, b.length, 4);
    return n > 0 && a.slice(0, n).join(" ") === b.slice(0, n).join(" ");
  };
  if (list.length > 1 && tokens(words).length >= tokens(list.join(" ")).length && grows(list[0])) return [words];
  return list.length && grows(list.at(-1)) ? [...list.slice(0, -1), words] : [...list, words];
}

/** Connect a browser Web Call to our server-proxied Sarvam Voice Agent. */
export async function startCall({ lang, context, signal, onState, onLine, onLevel, onEnd, callMs, onTick }) {
  const { ConversationAgent, BrowserAudioInterface, InteractionType } = await import("../vendor/sarvam-voice-agents.js");
  let over = false, timer = 0, watch = 0, lastVoice = 0, shown = "";
  let lastSound = 0;
  const finish = (why) => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    clearInterval(watch);
    agent.stop().catch(() => {});
    onEnd?.(why);
  };
  const agent = new ConversationAgent({
    apiKey: "", // server adds SARVAM_AGENTS_KEY at GET /api/call
    baseUrl: "/api/call?for=",
    platform: "browser",
    audioInterface: new BrowserAudioInterface(),
    config: {
      org_id: "proxy",
      workspace_id: "proxy",
      app_id: "mehul",
      user_identifier_type: "custom",
      user_identifier: `door-${crypto.randomUUID()}`,
      interaction_type: InteractionType.CALL,
      input_sample_rate: 16000,
      output_sample_rate: 22050,
      initial_language_name: NAMES[lang] || "Hindi",
      ...(context ? { agent_variables: context } : {}),
    },
    stateCallback: (s) => {
      if (over) return;
      if (s === "error") finish("lost");
      else if (s === "connecting" || s === "connected") onState?.(s);
    },
    transcriptCallback: (m) => {
      if (!over && m?.content?.trim()) onLine?.(m.role === "user" ? "you" : "them", m.content.trim());
    },
    audioLevelCallback: ({ direction, rms }) => {
      if (rms > VOICE_RMS) {
        lastSound = Date.now();
        if (direction === "output") lastVoice = lastSound;
      }
      onLevel?.(direction, Math.min(1, rms * 5));
    },
    endCallback: () => finish("done"),
  });

  // Closing the dialog can happen before startCall has returned its hangUp handle.
  const cancel = () => finish("you");
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
    // Request mic permission before calling /api/call so denied access costs ₹0.
    (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((tr) => tr.stop());
    signal?.throwIfAborted();
    await agent.start();
    signal?.throwIfAborted();
    if (!(await agent.waitForConnect(12))) throw new Error("The call could not be connected. Please try again.");
    signal?.throwIfAborted();
  } catch (err) {
    over = true;
    clearInterval(watch);
    agent.stop().catch(() => {});
    const retry = /"retryAfter"\s*:\s*(\d+)/.exec(String(err?.message ?? err));
    if (retry) throw Object.assign(new Error("session_limit"), { retryAfter: Number(retry[1]) });
    const msg = /\{\s*"(?:error|message)"\s*:\s*"([^"]+)"/.exec(String(err?.message ?? err));
    throw msg ? new Error(msg[1]) : err;
  } finally {
    signal?.removeEventListener("abort", cancel);
  }

  if (over) return { hangUp: () => {}, mute: () => {} };
  agent.waitForDisconnect().then(() => finish("done"), () => finish("lost"));
  const started = lastSound = Date.now();
  timer = setTimeout(() => finish("long"), callMs || MAX_CALL_MS);
  watch = setInterval(() => {
    if (callMs) {
      const idle = Date.now() - lastSound;
      if (idle >= 18_000) return finish("quiet");
      onTick?.(Math.max(0, Math.ceil((started + callMs - Date.now()) / 1000)), idle >= 12_000);
    }
    if (!lastVoice) return;
    const now = Date.now() - lastVoice < 900 ? "speaking" : "listening";
    if (now !== shown) onState?.((shown = now));
  }, 200);

  return {
    hangUp: () => finish("you"),
    mute: (on) => (on ? agent.mute() : agent.unmute()),
  };
}
