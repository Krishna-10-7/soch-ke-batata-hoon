// Records one short reply as 16 kHz mono WAV, and knows the difference between speech and silence.
import { role } from "./sound.js";

const RATE = 16000;
const WORKLET = `registerProcessor("tap", class extends AudioWorkletProcessor {
  process([input]) { if (input[0]) this.port.postMessage(input[0].slice(0)); return true; }
});`;

let ac = null;
let stream = null;

export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && window.isSecureContext);

async function open() {
  role("play-and-record");
  if (!stream || stream.getTracks().every((t) => t.readyState === "ended")) {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  }
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" })));
  }
  await ac.resume();
}

/**
 * Listen until the speaker stops, or until stop() is called.
 * Resolves to { wav, seconds }, { silent: true } if nobody spoke, or { cancelled: true }.
 */
export async function listen({ onLevel, onChunk, maxSeconds = 12, quietAfter = 1.0, giveUpAfter = 6 } = {}) {
  await open();
  const src = ac.createMediaStreamSource(stream);
  const tap = new AudioWorkletNode(ac, "tap", { numberOfInputs: 1, numberOfOutputs: 0 });
  src.connect(tap);
  const step = ac.sampleRate / RATE;
  const parts = [];
  let carry = 0;
  let total = 0;
  let voiced = 0;
  let quiet = 0;
  let floor = 0.004;
  let finish;
  const done = new Promise((r) => (finish = r));
  let over = false;

  const end = (cancelled = false) => {
    if (over) return;
    over = true;
    tap.port.onmessage = null;
    src.disconnect();
    tap.disconnect();
    onLevel?.(0);
    if (cancelled) return finish({ cancelled: true });
    if (voiced < 0.18) return finish({ silent: true });
    const all = new Float32Array(total);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    finish({ wav: toWav(all), seconds: total / RATE });
  };

  tap.port.onmessage = ({ data }) => {
    // average down to 16 kHz
    const n = Math.floor((data.length - carry) / step);
    const small = new Float32Array(Math.max(0, n));
    let energy = 0;
    for (let i = 0; i < n; i++) {
      const a = carry + i * step;
      const from = Math.floor(a);
      const to = Math.max(from + 1, Math.floor(a + step));
      let s = 0;
      for (let j = from; j < to && j < data.length; j++) s += data[j];
      small[i] = s / (to - from);
      energy += small[i] ** 2;
    }
    carry = carry + n * step - data.length;
    if (!n) return;
    parts.push(small);
    total += n;
    onChunk?.(small);
    const rms = Math.sqrt(energy / n);
    const len = n / RATE;
    if (rms < floor * 1.5) floor = floor * 0.98 + rms * 0.02;
    const loud = rms > Math.max(0.011, floor * 3.2);
    if (loud) { voiced += len; quiet = 0; } else quiet += len;
    onLevel?.(Math.min(1, rms * 9));
    const t = total / RATE;
    if (t >= maxSeconds || (voiced >= 0.18 && quiet >= quietAfter) || (voiced < 0.18 && t >= giveUpAfter)) end();
  };
  return { result: done, stop: () => end(), cancel: () => end(true) };
}

/** Let go of the microphone, so the browser's red dot goes away. */
export function release() {
  if (!stream) return;
  stream.getTracks().forEach((t) => t.stop());
  stream = null;
  role("playback"); // back to the loudspeaker
}

function toWav(samples) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const gain = peak > 0.02 ? Math.min(6, 0.85 / peak) : 1; // quiet laptops are common
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i] * gain)) * 32767, true);
  return new Blob([v], { type: "audio/wav" });
}
