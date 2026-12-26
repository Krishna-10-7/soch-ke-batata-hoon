import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { RATE, detector, shrinker, wavBytes, wavData } from "../public/js/ear.js";

const tone = (seconds, rate, { hz = 200, loud = 0.2 } = {}) => Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate) * loud);
const pieces = (all, size) => Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.subarray(i * size, (i + 1) * size));
const join = (list) => { const out = new Float32Array(list.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of list) { out.set(p, at); at += p.length; } return out; };
const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
const hear = (...sounds) => { const d = detector(); for (const p of pieces(join(sounds), 43)) d.feed(p); return d; };
let seed = 7;
const hiss = (seconds, loud) => Float32Array.from({ length: seconds * RATE }, () => ((seed = (seed * 16807) % 2147483647) / 1073741824 - 1) * loud);

for (const rate of [8000, 16000, 22050, 44100, 48000, 96000]) {
  test(`a ${rate} Hz microphone comes out as clean 16 kHz sound`, () => {
    const shrink = shrinker(rate);
    const out = join(pieces(tone(1, rate), 128).map(shrink));
    assert.ok(out.every(Number.isFinite), "every sample is a number");
    assert.ok(Math.abs(out.length - RATE) <= 2, `${out.length} samples in a second`);
    assert.ok(Math.abs(rms(out) - 0.1414) < 0.006, `loudness kept: ${rms(out)}`);
  });
}

test("how the browser slices the sound makes no difference", () => {
  const all = tone(0.5, 48000);
  const one = shrinker(48000)(all);
  const many = join(pieces(all, 128).map(shrinker(48000)));
  assert.equal(one.length, many.length);
  assert.ok(one.every((x, i) => Math.abs(x - many[i]) < 1e-6));
});

test("a quick no counts as speech, even said softly", () => {
  for (const loud of [0.4, 0.1, 0.03]) {
    const d = hear(new Float32Array(4800), tone(0.25, RATE, { loud }), new Float32Array(RATE));
    assert.equal(d.heard, true, `at ${loud}`);
    assert.ok(d.quiet > 0.85, "and it notices that the speaker stopped");
  }
});

test("a knock, an empty room and a fan do not", () => {
  assert.equal(hear(new Float32Array(4800), tone(0.05, RATE, { loud: 0.5 }), new Float32Array(RATE)).heard, false);
  assert.equal(hear(new Float32Array(6 * RATE)).heard, false);
  assert.equal(hear(hiss(6, 0.015)).heard, false);
});

test("a noisy room does not keep the microphone open for ever", () => {
  assert.ok(hear(hiss(6, 0.05)).quiet > 1);
});

test("a quiet microphone is made louder, and silence is not", () => {
  const top = (b) => Math.max(...new Int16Array(b, 44)) / 32767;
  assert.ok(top(wavBytes(tone(0.2, RATE, { loud: 0.1 }))) > 0.55);
  assert.ok(top(wavBytes(tone(0.2, RATE, { loud: 0.01 }))) < 0.011);
  assert.equal(new TextDecoder().decode(wavBytes(new Float32Array(4)).slice(0, 4)), "RIFF");
});

test("wavData finds the real data chunk past metadata and rejects invalid files", () => {
  for (const f of fs.readdirSync(new URL("../public/voice/listen/", import.meta.url))) {
    const raw = fs.readFileSync(new URL("../public/voice/listen/" + f, import.meta.url));
    const info = wavData(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    assert.deepEqual([info?.format, info?.channels, info?.bits, info?.rate], [1, 1, 16, RATE], f);
    assert.ok(info.size > RATE * 2 && info.offset + info.size <= raw.length, f + " holds more than a second of sound");
  }
  // odd-sized metadata chunk must skip its pad byte before reading data
  const padded = new Uint8Array(12 + 24 + 12 + 12);
  const v = new DataView(padded.buffer);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, padded.length - 8, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "JUNK"); v.setUint32(40, 3, true);
  str(48, "data"); v.setUint32(52, 4, true);
  assert.deepEqual(wavData(padded.buffer), { offset: 56, size: 4, format: 1, channels: 1, rate: RATE, bits: 16 });
  assert.equal(wavData(new TextEncoder().encode("not a wav file at all").buffer), null);
  assert.equal(wavData(padded.buffer.slice(0, 50)), null);
});
