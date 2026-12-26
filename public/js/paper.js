// The page they want you to sign, on its way to being read: made small, turned into one plain
// picture, and marked with red rings where the small print was found.

const LONGEST = 1600; // enough to read eight-point type on an A4 page
const MAX_PDF = 15 * 1024 * 1024;

/** A photo, a screenshot or a PDF in; one JPEG and a canvas of it out. */
export async function readPage(file) {
  const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name ?? "");
  const canvas = pdf ? await fromPdf(file) : await fromPicture(file);
  // drawing it again also leaves behind where and when the photo was taken
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.86));
  if (!blob) throw new Error("That picture could not be opened.");
  return { canvas, blob };
}

function sheet(w, h) {
  const k = Math.min(1, LONGEST / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  return [c, x];
}

async function fromPicture(file) {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw new Error("That picture could not be opened. A JPEG or PNG works best.");
  const [c, x] = sheet(img.width, img.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c;
}

/** The first two pages side by side in one picture. The reader is only fetched when it is needed. */
async function fromPdf(file) {
  if (file.size > MAX_PDF) throw new Error("That PDF is over 15 MB. Try a smaller file or a photo of the page.");
  const lib = await import("/vendor/pdf.js");
  lib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.js";
  const doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise.catch(() => null);
  if (!doc) throw new Error("That PDF could not be opened. A photo of the page works too.");
  try {
    const pages = await Promise.all(Array.from({ length: Math.min(2, doc.numPages) }, (_, i) => doc.getPage(i + 1)));
    const drawn = await Promise.all(pages.map(async (p) => {
      const one = p.getViewport({ scale: 1 });
      const [c, x] = sheet(one.width * 3, one.height * 3);
      await p.render({ canvasContext: x, canvas: c, viewport: p.getViewport({ scale: c.width / one.width }) }).promise;
      return c;
    }));
    if (drawn.length === 1) return drawn[0];
    const c = document.createElement("canvas");
    c.width = drawn.reduce((n, d) => n + d.width, 0);
    c.height = Math.max(...drawn.map((d) => d.height));
    const x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    drawn.reduce((at, d) => (x.drawImage(d, at, 0), at + d.width), 0);
    return c;
  } finally {
    doc.destroy();
  }
}

/** Red pen round each box ([left, top, right, bottom], 0 to 1), drawn one after the other. */
export function ringed(canvas, boxes) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${canvas.width} ${canvas.height}`);
  svg.setAttribute("aria-hidden", "true");
  const once = boxes.filter((b, i) => b && boxes.findIndex((o) => o && o.join() === b.join()) === i); // two findings can share one line
  once.forEach(([l, t, r, b], i) => {
    const cx = ((l + r) / 2) * canvas.width, cy = ((t + b) / 2) * canvas.height;
    const rx = Math.min(canvas.width * 0.49, ((r - l) / 2) * canvas.width * 1.06 + 16), ry = ((b - t) / 2) * canvas.height * 1.25 + 13;
    // not quite closed and not quite round, like a ring drawn in a hurry
    const p = document.createElementNS(ns, "path");
    let d = "";
    for (let k = 0; k <= 26; k++) {
      const a = -2.2 + (k / 26) * 6.75;
      const wob = 1 + Math.sin(a * 2 + i) * 0.035 + (k / 26) * 0.05;
      d += `${k ? "L" : "M"}${(cx + Math.cos(a) * rx * wob).toFixed(1)} ${(cy + Math.sin(a) * ry * wob).toFixed(1)}`;
    }
    p.setAttribute("d", d);
    p.setAttribute("pathLength", "1");
    p.style.animationDelay = `${0.15 + i * 0.22}s`;
    svg.append(p);
  });
  return svg;
}
