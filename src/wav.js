const tag = (bytes, off) => String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]);

/** Parse RIFF/WAVE subchunks and verify uncompressed 16-bit PCM mono/stereo audio. */
export function parseWav(bytes) {
  if (!bytes || bytes.byteLength < 12) return null;
  if (tag(bytes, 0) !== "RIFF" || tag(bytes, 8) !== "WAVE") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fmt = null;
  let data = null;
  let offset = 12;
  while (offset + 8 <= bytes.byteLength && !(fmt && data)) {
    const id = tag(bytes, offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + size;
    if (id === "fmt " && !fmt) {
      if (size < 16 || end > bytes.byteLength) return null;
      const audioFormat = view.getUint16(start, true);
      const channels = view.getUint16(start + 2, true);
      const sampleRate = view.getUint32(start + 4, true);
      const bitsPerSample = view.getUint16(start + 14, true);
      if (audioFormat !== 1 || bitsPerSample !== 16 || (channels !== 1 && channels !== 2) || !sampleRate) return null;
      fmt = { audioFormat, channels, sampleRate, bitsPerSample };
    } else if (id === "data" && !data) {
      if (end > bytes.byteLength) return null;
      data = { offset: start, length: size };
    }
    offset = end + (size & 1);
  }
  if (!fmt || !data) return null;
  return { ...fmt, dataOffset: data.offset, dataLength: data.length };
}

/** Duration in seconds for valid 16-bit PCM WAV, or 0 for non-WAV payloads. */
export function seconds(bytes) {
  const wav = parseWav(bytes);
  if (!wav) return 0;
  return Math.floor(wav.dataLength / (wav.channels * 2)) / wav.sampleRate;
}

/** Loudness of the loudest fifth of a second, from 0 to 1. */
export function loudness(bytes) {
  const wav = parseWav(bytes);
  if (!wav) return 0;
  const frameBytes = wav.channels * 2;
  const frames = Math.floor(wav.dataLength / frameBytes);
  if (frames < Math.round(wav.sampleRate * 0.1)) return 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset + wav.dataOffset, frames * frameBytes);
  const win = Math.max(1, Math.round(wav.sampleRate * 0.2));
  let best = 0;
  for (let i = 0; i < frames; i += win) {
    let sum = 0;
    const end = Math.min(frames, i + win);
    for (let j = i; j < end; j++) {
      for (let c = 0; c < wav.channels; c++) {
        sum += (view.getInt16(j * frameBytes + c * 2, true) / 32768) ** 2;
      }
    }
    best = Math.max(best, Math.sqrt(sum / ((end - i) * wav.channels)));
  }
  return best;
}
