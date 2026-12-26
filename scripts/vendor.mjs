// Bundles only the parts of three.js the game uses into one small file.
import { build } from "esbuild";
import fs from "node:fs";
const used = new Set();
for (const f of ["person.js", "rig.js", "scene.js", "decor.js"]) {
  if (!fs.existsSync(new URL(`../public/js/${f}`, import.meta.url))) continue;
  const src = fs.readFileSync(new URL(`../public/js/${f}`, import.meta.url), "utf8");
  for (const m of src.matchAll(/THREE\.([A-Za-z0-9]+)/g)) used.add(m[1]);
}
await build({
  stdin: { contents: `export { ${[...used].sort().join(", ")} } from "three"; export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";`, resolveDir: new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1") },
  bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "none",
  outfile: "public/vendor/three.js", banner: { js: "/* three.js, MIT licence, see three-LICENSE.txt */" },
});
console.log([...used].length, "parts,", Math.round(fs.statSync("public/vendor/three.js").size / 1024), "KB");

// The PDF reader is copied as it is, and only fetched by somebody who hands over a PDF.
for (const [from, to] of [["pdf.min.mjs", "pdf.js"], ["pdf.worker.min.mjs", "pdf.worker.js"]]) fs.copyFileSync(new URL(`../node_modules/pdfjs-dist/build/${from}`, import.meta.url), new URL(`../public/vendor/${to}`, import.meta.url));
fs.copyFileSync(new URL("../node_modules/pdfjs-dist/LICENSE", import.meta.url), new URL("../public/vendor/pdfjs-LICENSE.txt", import.meta.url));
