// Run with Node and FFmpeg when changing the finish. One seamless neutral
// grain tile is tinted for the teak furniture, door frame and blue enamel.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const width = 768, height = 1024;
const pixels = Buffer.alloc(width * height);
const tau = 2 * Math.PI;
let seed = 6753;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function noise(w, h) {
  const v = Float32Array.from({ length: w * h }, () => random() * 2 - 1);
  const sample = (i, j) => v[((j % h + h) % h) * w + ((i % w + w) % w)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * w, y = v * h, i = Math.floor(x), j = Math.floor(y);
    const dx = smooth(x - i), dy = smooth(y - j);
    return (sample(i, j) * (1 - dx) + sample(i + 1, j) * dx) * (1 - dy)
      + (sample(i, j + 1) * (1 - dx) + sample(i + 1, j + 1) * dx) * dy;
  };
}
const warp = noise(6, 3), broad = noise(19, 4), fibre = noise(330, 14);
const narrow = noise(120, 8), pore = noise(440, 90);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const u = x / width, v = y / height;
    let t = u + 0.018 * warp(u, v) + 0.001 * broad(u, v);
    for (const [cx, cy] of [[.24, .32], [.68, .63], [.91, .15]]) {
      const dx = u - cx, dy = (v - cy) * .47;
      t -= .92 * dx * Math.exp(-440 * (dx * dx + dy * dy));
    }
    const ring = Math.sin(t * tau * 46 + broad(t, v) * 2.5);
    const streak = 17 * narrow(t, v) + 14 * fibre(t, v) - 29 * Math.max(0, ring) ** 6;
    const value = 207 + 19 * broad(t, v) + streak + 14 * pore(t, v) + 16 * (random() - .5);
    pixels[y * width + x] = Math.max(0, Math.min(255, Math.round(value)));
  }
}
const output = fileURLToPath(new URL("../public/img/grain.webp", import.meta.url));
const result = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pixel_format", "gray",
  "-video_size", width + "x" + height, "-i", "pipe:0", "-frames:v", "1", "-c:v", "libwebp",
  "-quality", "78", output], { input: pixels });
if (result.status !== 0) throw result.error ?? new Error(result.stderr.toString());
