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
  stdin: { contents: `export { ${[...used].sort().join(", ")} } from "three";`, resolveDir: new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1") },
  bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "none",
  outfile: "public/vendor/three.js", banner: { js: "/* three.js, MIT licence, see three-LICENSE.txt */" },
});
console.log([...used].length, "parts,", Math.round(fs.statSync("public/vendor/three.js").size / 1024), "KB");
