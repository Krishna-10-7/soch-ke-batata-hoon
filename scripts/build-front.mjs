// Assemble just the game for Pages. Run from any directory with Node 22+.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = path.join(root, "public");
const output = path.join(root, "front/dist");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const dir of ["fonts", "img", "models", "vendor", "voice", "words", "_headers"]) {
  await cp(path.join(source, dir), path.join(output, dir), {
    recursive: true,
    filter: (src) => !["three.js", "sarvam-voice-agents.js"].includes(path.basename(src)),
  });
}

// Fold the eager ES module graph into a single transfer. The call SDK, PDF
// reader and fallback stay lazy. Leave the original game Worker usable too.
const { metafile } = await build({
  absWorkingDir: root,
  entryPoints: ["public/js/main.js"],
  outdir: "front/dist/assets",
  entryNames: "[name]-[hash]",
  chunkNames: "[name]-[hash]",
  bundle: true, minify: true, splitting: true, format: "esm", target: "es2022",
  external: ["/vendor/pdf.js"], metafile: true, legalComments: "none",
});
const entry = Object.keys(metafile.outputs).find((k) => metafile.outputs[k].entryPoint === "public/js/main.js");
const url = "/assets/" + path.basename(entry);
let html = (await readFile(path.join(source, "index.html"), "utf8"))
  .replace(/<link rel="modulepreload"[^>]+>\s*/g, "")
  .replace("</head>", `<link rel="modulepreload" href="${url}">\n</head>`)
  .replace('src="/js/main.js"', `src="${url}"`);
// Content-hash stylesheets under /assets/* so immutable caching can never mix CSS and HTML versions.
for (const name of ["fonts.css", "style.css"]) {
  const css = await readFile(path.join(source, "css", name));
  const hash = createHash("sha256").update(css).digest("hex").slice(0, 10);
  const base = name.slice(0, -4);
  const cssUrl = `/assets/${base}-${hash}.css`;
  await writeFile(path.join(output, "assets", `${base}-${hash}.css`), css);
  html = html.replace(`href="/css/${name}"`, `href="${cssUrl}"`);
  if (!html.includes(`<link rel="stylesheet" href="${cssUrl}">`)) throw new Error(`Missing Pages stylesheet ${name}`);
}
if (!html.includes(`<script type="module" src="${url}">`)) throw new Error("Missing Pages entry");
await writeFile(path.join(output, "index.html"), html);
await writeFile(path.join(output, "_routes.json"), JSON.stringify({ version: 1, include: ["/api/*"], exclude: [] }));
const all = await readdir(output, { recursive: true, withFileTypes: true });
const files = all.filter((file) => file.isFile());
if (files.length > 20000 || all.some((f) => f.isSymbolicLink())) throw new Error("Invalid Pages tree");
for (const file of files) {
  const size = (await stat(path.join(file.parentPath, file.name))).size;
  if (size > 25 * 1024 ** 2 || (file.name.endsWith(".glb") && size > 450 * 1024)) {
    throw new Error(`Transfer budget exceeded for ${file.name} (${size} bytes)`);
  }
}
console.log(`Built ${files.length} files for Pages at front/dist with entry ${url}`);
