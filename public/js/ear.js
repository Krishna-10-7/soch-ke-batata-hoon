// The arithmetic behind the microphone. No browser in here, so the tests can run it.

export const RATE = 16000;

/** Averages sound at any sample rate down to 16 kHz. Pieces can be any length; what does not fit is kept for the next one. */
export function shrinker(sampleRate) {
  const step = sampleRate / RATE;
  let left = new Float32Array(0);
  let pos = 0;
  return (piece) => {
    const all = new Float32Array(left.length + piece.length);
    all.set(left);
    all.set(piece, left.length);
    const n = Math.max(0, Math.floor((all.length - pos) / step));
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const from = Math.floor(pos + i * step);
      const to = Math.min(all.length, Math.max(from + 1, Math.floor(pos + (i + 1) * step)));
      let sum = 0;
      for (let j = from; j < to; j++) sum += all[j];
      out[i] = sum / (to - from);
    }
    pos += n * step;
    const used = Math.min(all.length, Math.floor(pos));
    left = all.slice(used);
    pos -= used;
    return out;
  };
}

const ENOUGH = 0.12; // seconds of voice: a quick "ना" has more, a knock on the table has less
const BLOCK = RATE / 50; // a voice pulses, so look at 20 ms at a time

/**
 * Decides whether somebody is speaking. Feed it 16 kHz sound, and read:
 * heard (someone spoke), quiet (seconds since the last voice), seconds, level.
 * The room's own noise is learnt as it goes, so a fan does not count as a speaker.
 */
export function detector() {
  const d = { heard: false, quiet: 0, seconds: 0, level: 0 };
  let voiced = 0;
  let floor = 0.004;
  let sum = 0;
  let n = 0;
  d.feed = (samples) => {
    for (const s of samples) {
      sum += s * s;
      if (++n < BLOCK) continue;
      const len = n / RATE;
      d.level = Math.sqrt(sum / n);
      sum = n = 0;
      floor = d.level < floor ? (floor + d.level) / 2 : floor * 2 ** (len / 1.5);
      floor = Math.min(0.05, Math.max(0.0005, floor));
      if (d.level > Math.max(0.011, floor * 2.6)) { voiced += len; d.quiet = 0; } else d.quiet += len;
      d.seconds += len;
      d.heard = voiced >= ENOUGH;
    }
    return d;
  };
  return d;
}

/** 16-bit WAV bytes, made louder if the microphone was a quiet one. */
export function wavBytes(samples) {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const gain = peak > 0.02 ? Math.min(6, 0.85 / peak) : 1;
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i] * gain)) * 32767, true);
  return v.buffer;
}

/** Locates the format and data chunk inside a RIFF/WAVE buffer, or null if invalid. */
export function wavData(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) return null;
  const v = new DataView(buffer);
  const tag = (o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let at = 12;
  let fmt = null;
  let data = null;
  while (at + 8 <= v.byteLength) {
    const id = tag(at);
    const size = v.getUint32(at + 4, true);
    const start = at + 8;
    if (start + size > v.byteLength) return null;
    if (id === "fmt " && size >= 16) {
      fmt = { format: v.getUint16(start, true), channels: v.getUint16(start + 2, true), rate: v.getUint32(start + 4, true), bits: v.getUint16(start + 14, true) };
    } else if (id === "data") {
      data = { offset: start, size };
    }
    const next = start + size + (size & 1);
    if (next <= at) return null;
    at = next;
  }
  return fmt && data ? { ...data, ...fmt } : null;
}
