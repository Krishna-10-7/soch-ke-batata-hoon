// The browser sends 16 kHz, mono, 16-bit WAV with a plain 44-byte header.
export const seconds = (bytes) => Math.max(0, (bytes.length - 44) / 32000);

/** Loudness of the loudest fifth of a second, from 0 to 1. */
export function loudness(bytes) {
  const n = (bytes.length - 44) >> 1;
  if (n < 1600) return 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset + 44, n * 2);
  const win = 3200;
  let best = 0;
  for (let i = 0; i < n; i += win) {
    let sum = 0;
    const end = Math.min(n, i + win);
    for (let j = i; j < end; j++) sum += (view.getInt16(j * 2, true) / 32768) ** 2;
    best = Math.max(best, Math.sqrt(sum / (end - i)));
  }
  return best;
}
