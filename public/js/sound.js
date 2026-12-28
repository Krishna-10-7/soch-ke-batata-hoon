// All sound. The seller's voice passes through the door: muffled when it is shut, clear when it is not.
// Everything except the voices is made here with oscillators and noise, so there is nothing to download.
let ac = null;
let out, voiceIn, wood, voiceGain, meter, street, streetGain, creakGain, creakTone, noiseBuf;
let muted = false;
let current = null;
let rawSrc = null;
let guideAudio = null;
let speechRate = 1;
let birdTimer = 0;
let turn = 0; // goes up whenever somebody is told to be quiet, so a line still loading knows it is too late
const decoded = new Map();

/** On iPhones the silent switch mutes web pages, unless they say that sound is the point. */
export function role(type) {
  try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {}
}

/** Browsers allow no sound before the first click, so the opening asks before it rings. */
export const awake = () => ac?.state === "running";

export function unlock() {
  if (!ac) {
    role("playback");
    build();
  }
  if (ac.state !== "running") ac.resume();
  scheduleBirds();
  return ac;
}

function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
  const squash = ac.createDynamicsCompressor();
  squash.threshold.value = -16;
  squash.ratio.value = 5;
  squash.attack.value = 0.004;
  squash.release.value = 0.18;
  out = ac.createGain();
  out.gain.value = muted ? 0 : 1;
  const ceiling = ac.createDynamicsCompressor();
  ceiling.threshold.value = -5;
  ceiling.knee.value = 0;
  ceiling.ratio.value = 20;
  ceiling.attack.value = 0.001;
  ceiling.release.value = 0.08;
  const trim = ac.createGain();
  trim.gain.value = 0.72;
  out.connect(squash).connect(ceiling).connect(trim).connect(ac.destination);

  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  voiceIn = ac.createGain();
  wood = ac.createBiquadFilter();
  wood.type = "lowpass";
  wood.frequency.value = 1700;
  wood.Q.value = 0.4;
  voiceGain = ac.createGain();
  meter = ac.createAnalyser();
  meter.fftSize = 512;
  voiceIn.connect(meter);
  voiceIn.connect(wood).connect(voiceGain).connect(out);

  // the street outside, only really heard when the door is open
  street = ac.createBufferSource();
  street.buffer = noiseBuf;
  street.loop = true;
  const far = ac.createBiquadFilter();
  far.type = "lowpass";
  far.frequency.value = 420;
  streetGain = ac.createGain();
  streetGain.gain.value = 0.006;
  street.connect(far).connect(streetGain).connect(out);
  street.start();
  ac.addEventListener("statechange", () => (ac.state === "running" ? scheduleBirds() : stopBirds()));
  document.addEventListener("visibilitychange", () => (document.hidden ? stopBirds() : scheduleBirds()));
  scheduleBirds();

  // hinges
  creakTone = ac.createOscillator();
  creakTone.type = "sawtooth";
  const nasal = ac.createBiquadFilter();
  nasal.type = "bandpass";
  nasal.frequency.value = 780;
  nasal.Q.value = 5;
  creakGain = ac.createGain();
  creakGain.gain.value = 0;
  creakTone.connect(nasal).connect(creakGain).connect(out);
  creakTone.start();
}

function stopBirds() {
  clearTimeout(birdTimer);
  birdTimer = 0;
}

function scheduleBirds() {
  if (!ac || birdTimer || document.hidden || muted || ac.state !== "running") return;
  birdTimer = setTimeout(birds, 2500 + Math.random() * 6500);
}

function birds() {
  birdTimer = 0;
  if (!ac || document.hidden || muted || ac.state !== "running") return;
  const t = ac.currentTime + 0.05;
  const n = 2 + ((Math.random() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    const f = 2600 + Math.random() * 1300;
    const at = t + i * (0.12 + Math.random() * 0.06);
    o.frequency.setValueAtTime(f, at);
    o.frequency.exponentialRampToValueAtTime(f * (1.15 + Math.random() * 0.3), at + 0.05);
    o.frequency.exponentialRampToValueAtTime(f * 0.9, at + 0.1);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.9, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.11);
    o.connect(g).connect(streetGain);
    o.start(at);
    o.stop(at + 0.13);
  }
  scheduleBirds();
}

/** Call every frame with how far the door really is open, 0 to 1. */
export function doorAcoustics(open) {
  if (!ac) return;
  const t = ac.currentTime;
  const o = Math.min(1, open * 2.2);
  wood.frequency.setTargetAtTime(1700 * Math.pow(9.5, o), t, 0.05);
  // a shut door takes the sharpness out of a voice, but he makes up for it by speaking louder
  voiceGain.gain.setTargetAtTime(0.9 + (1 - o) * 0.45, t, 0.05);
  streetGain.gain.setTargetAtTime(0.006 + o * 0.03, t, 0.1);
}

export function creak(speed, open) {
  if (!ac) return;
  const t = ac.currentTime;
  const on = speed > 0.12 && speed < 5 && open > 0.01;
  creakTone.frequency.setTargetAtTime(46 + speed * 30 + open * 34 + Math.random() * 14, t, 0.02);
  creakGain.gain.setTargetAtTime(on ? Math.min(0.1, speed * 0.05) * (0.55 + Math.random() * 0.45) : 0, t, 0.03);
}

export function mute(v) {
  muted = v;
  if (out) out.gain.setTargetAtTime(v ? 0 : 1, ac.currentTime, 0.02);
  if (v) { stopBirds(); stopGuide(); }
  else scheduleBirds();
}

/** Set by the page when it was opened with a guest link. */
export const pass = { headers: {} };

// ---- voices ----------------------------------------------------------------------------------------

export function preload(url) {
  if (!url) return Promise.resolve(null);
  // live lines are used once or twice; do not keep a whole evening of them in memory
  if (decoded.size > 90) for (const k of [...decoded.keys()].slice(0, 30)) decoded.delete(k);
  if (!decoded.has(url)) {
    decoded.set(
      url,
      fetch(url, { signal: AbortSignal.timeout(12_000), headers: url.startsWith("/api/") ? pass.headers : {} })
        .then((r) => { made.set(url, Number(r.headers.get("x-made-in")) || 0); return r; })
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("sound " + r.status))))
        .then((b) => unlock().decodeAudioData(b))
        .catch(() => { decoded.delete(url); return null; }),
    );
  }
  return decoded.get(url);
}

const made = new Map();
/** How long Bulbul took over a live line, in ms. */
export const madeIn = (url) => made.get(url) ?? 0;

export function setSpeechRate(rate) {
  const next = Math.max(0.7, Math.min(1.25, Number(rate) || 1));
  if (current?.src && ac) {
    current.offset = (current.offset || 0) + (ac.currentTime - current.started) * (current.rate || 1);
    current.started = ac.currentTime;
    current.rate = next;
    try { current.src.playbackRate.value = next; } catch {}
  }
  speechRate = next;
}

const GUIDE_AUDIO = true; // Serve pre-generated Bulbul v4 Flash clips in public/voice/guide/*.mp3.

export function stopGuide() {
  if (!guideAudio) return;
  const g = guideAudio;
  guideAudio = null;
  try { g.audio?.pause(); if (g.audio) g.audio.currentTime = 0; } catch {}
  try { if (g.utter) window.speechSynthesis?.cancel(); } catch {}
  g.onEnd?.();
}

export function playGuide(url, fallbackText, lang, onEnd) {
  if (muted) { onEnd?.(); return false; }
  if (guideAudio?.url === url) { stopGuide(); return false; }
  stopGuide();
  hush();
  const speakFallback = () => {
    if (!fallbackText || !("speechSynthesis" in window)) { onEnd?.(); return false; }
    try {
      const utter = new SpeechSynthesisUtterance(fallbackText);
      utter.lang = lang === "od-IN" ? "or-IN" : lang || "en-IN";
      utter.rate = speechRate;
      const entry = { url, utter, onEnd };
      guideAudio = entry;
      const done = () => {
        if (guideAudio === entry) { guideAudio = null; onEnd?.(); }
      };
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      onEnd?.();
      return false;
    }
  };
  if (!GUIDE_AUDIO) return speakFallback();
  const audio = new Audio(url);
  audio.playbackRate = speechRate;
  const entry = { url, audio, onEnd };
  guideAudio = entry;
  const done = () => {
    if (guideAudio === entry) { guideAudio = null; onEnd?.(); }
  };
  audio.onended = done;
  audio.onerror = () => {
    if (guideAudio === entry) { guideAudio = null; speakFallback(); }
  };
  audio.play().catch(() => {
    if (guideAudio === entry) { guideAudio = null; speakFallback(); }
  });
  return true;
}

export function hush() {
  turn++;
  stopGuide();
  if (current) {
    const c = current;
    current = null;
    try { c.src.stop(); } catch {}
    c.done(false);
  }
  if (rawSrc) {
    const r = rawSrc;
    rawSrc = null;
    try { r.stop(); } catch {}
  }
}

/** Plays a line and resolves when it ends. Resolves false if it was cut off, null if it could not play. */
export async function speak(url) {
  hush();
  const mine = turn;
  const buf = await preload(url);
  if (mine !== turn) return false;
  if (!buf) return null;
  return new Promise((done) => {
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = speechRate;
    src.connect(voiceIn);
    const me = { src, done, url, started: ac.currentTime, offset: 0, rate: speechRate };
    current = me;
    src.onended = () => {
      if (current === me) current = null;
      done(true);
    };
    src.start();
  });
}

/** Plays plain samples straight to the speakers, for the "watch it listen" voice. */
export function playRaw(int16, rate) {
  unlock();
  if (rawSrc) {
    const prev = rawSrc;
    rawSrc = null;
    try { prev.stop(); } catch {}
  }
  const buf = ac.createBuffer(1, int16.length, rate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < int16.length; i++) ch[i] = int16[i] / 32768;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.connect(out);
  rawSrc = src;
  src.onended = () => {
    if (rawSrc === src) rawSrc = null;
  };
  src.start();
  return src;
}

export function speechProgress(url) {
  if (!current || current.url !== url || muted) return null;
  const dur = current.src?.buffer?.duration;
  if (!dur) return null;
  const played = (current.offset || 0) + (ac.currentTime - current.started) * (current.rate || 1);
  return Math.max(0, Math.min(1, played / dur));
}

const wave = new Uint8Array(512);
const bands = new Uint8Array(256);
const quietVoice = { level: 0, sharp: 0.5 };
/** The voice right now, for his mouth: how loud, and how sharp. "ee" is mostly high sound, "oo" mostly low. */
export function voiceNow() {
  if (!ac || !current) return quietVoice;
  meter.getByteTimeDomainData(wave);
  let s = 0;
  for (let i = 0; i < wave.length; i++) s += ((wave[i] - 128) / 128) ** 2;
  meter.getByteFrequencyData(bands);
  const hz = ac.sampleRate / meter.fftSize;
  const sum = (a, b) => { let n = 0; for (let i = Math.round(a / hz); i <= Math.round(b / hz); i++) n += bands[i]; return n / (Math.round(b / hz) - Math.round(a / hz) + 1); };
  const low = sum(250, 900), high = sum(1700, 3600);
  return { level: Math.min(1, Math.sqrt(s / wave.length) * 4.2), sharp: Math.min(1, Math.max(0, (high / Math.max(1, low)) * 1.5 - 0.35)) };
}

// ---- things --------------------------------------------------------------------------------------------

function tone(freq, at, len, vol, type = "sine", to = freq) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.02);
}

function hiss(at, len, vol, freq, q = 0.8, type = "bandpass") {
  const s = ac.createBufferSource();
  s.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(out);
  s.start(at, Math.random());
  s.stop(at + len + 0.02);
}

export const fx = {
  bell() {
    const t = unlock().currentTime + 0.02;
    for (const [f, d] of [[1318, 0], [1046, 0.42]]) {
      tone(f, t + d, 1.1, 0.2);
      tone(f * 2.01, t + d, 0.6, 0.06);
      tone(f * 3.02, t + d, 0.3, 0.025);
    }
  },
  knock() {
    const t = unlock().currentTime + 0.02;
    [0, 0.17, 0.34].forEach((d) => { tone(190, t + d, 0.09, 0.5, "sine", 90); hiss(t + d, 0.04, 0.22, 900); });
  },
  slam(hit = 1) {
    const t = unlock().currentTime;
    tone(120, t, 0.32, 0.85 * hit, "sine", 38);
    hiss(t, 0.13, 0.6 * hit, 500, 0.6, "lowpass");
    hiss(t + 0.015, 0.05, 0.35 * hit, 2600);
    hiss(t + 0.07, 0.22, 0.09 * hit, 1400);
  },
  shove() {
    const t = unlock().currentTime;
    hiss(t, 0.16, 0.16, 700, 0.7);
    tone(230, t, 0.13, 0.16, "sine", 90);
  },
  pen() {
    const t = unlock().currentTime;
    for (const offset of [0, .09]) {
      hiss(t + offset, .024, .045, 4800, 3);
      tone(1350, t + offset, .027, .035, "triangle", 830);
    }
  },
  bolt() {
    const t = unlock().currentTime + 0.12;
    hiss(t, 0.12, 0.13, 3200, 3);
    tone(2100, t + 0.11, 0.07, 0.12, "square", 1500);
    hiss(t + 0.11, 0.04, 0.35, 4200, 2);
  },
  notes(n = 10) {
    const t = unlock().currentTime;
    for (let i = 0; i < Math.min(26, n); i++) hiss(t + i * 0.036 + Math.random() * 0.02, 0.05, 0.13, 3000 + Math.random() * 3000, 1.6);
  },
  stamp() {
    const t = unlock().currentTime;
    tone(150, t, 0.16, 0.9, "sine", 55);
    hiss(t, 0.06, 0.5, 700, 0.7, "lowpass");
  },
  win() {
    const t = unlock().currentTime + 0.05;
    [523, 659, 784, 1046, 1318].forEach((f, i) => { tone(f, t + i * 0.095, 0.7, 0.13, "triangle"); tone(f * 2, t + i * 0.095, 0.35, 0.04); });
  },
  lose() {
    const t = unlock().currentTime + 0.05;
    [392, 370, 349, 294].forEach((f, i) => tone(f, t + i * 0.24, i === 3 ? 0.9 : 0.26, 0.12, "triangle", f * (i === 3 ? 0.9 : 0.985)));
  },
  tick() {
    tone(1500, unlock().currentTime, 0.035, 0.07, "square");
  },
};
