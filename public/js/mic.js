// Records one short reply as 16 kHz mono WAV, and knows the difference between speech and silence.
import { RATE, detector, shrinker, wavBytes } from "./ear.js";
import { role } from "./sound.js";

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
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
    try {
      await ac.audioWorklet.addModule(url);
    } catch (err) {
      ac.close?.().catch?.(() => {});
      ac = null;
      throw err;
    } finally {
      URL.revokeObjectURL(url);
    }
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
  const shrink = shrinker(ac.sampleRate);
  const heard = detector();
  const parts = [];
  let total = 0;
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
    if (!heard.heard) return finish({ silent: true });
    const all = new Float32Array(total);
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    finish({ wav: new Blob([wavBytes(all)], { type: "audio/wav" }), seconds: total / RATE });
  };

  tap.port.onmessage = ({ data }) => {
    const small = shrink(data);
    if (!small.length) return;
    parts.push(small);
    total += small.length;
    onChunk?.(small);
    heard.feed(small);
    onLevel?.(Math.min(1, heard.level * 9));
    if (heard.seconds >= (heard.heard ? maxSeconds : giveUpAfter) || (heard.heard && heard.quiet >= quietAfter)) end();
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
