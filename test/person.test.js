import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "../public/vendor/three.js";
import { createPerson, loadFace, MOODS } from "../public/js/person.js";
import { SELLERS } from "../public/shared/sellers.js";

function canvas(t) {
  // Only drawing needs a browser. Run the actual Three.js mesh and pose code.
  class Path {
    moveTo() {} lineTo() {} closePath() {} quadraticCurveTo() {} bezierCurveTo() {}
  }
  class Paint extends Path {
    measureText() { return { width: 90 }; }
    createRadialGradient() { return { addColorStop() {} }; }
    fillRect() {} clearRect() {} strokeRect() {} fillText() {}
    beginPath() {} arc() {} ellipse() {} fill() {} stroke() {}
    clip() {} save() {} restore() {}
  }
  globalThis.Path2D = Path;
  globalThis.document = { createElement: () => ({ getContext: () => new Paint() }) };
  t.after(() => { delete globalThis.document; delete globalThis.Path2D; });

}

test("Mehul can talk, react to money and release both eye textures", (t) => {
  canvas(t);
  const seller = createPerson(SELLERS[0].look);
  const eyes = [];
  seller.root.traverse((mesh) => {
    if (mesh.geometry) assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    if (mesh.geometry?.type === "CircleGeometry" && mesh.material.map) eyes.push(mesh);
  });
  assert.equal(eyes.length, 2);
  const usual = eyes[0].material.map;
  const moods = Object.keys(MOODS);
  let money;
  seller.act("grab");
  for (let i = 0; i < 180; i++) {
    if (i % 15 === 0) seller.mood(moods[(i / 15) % moods.length]);
    seller.talk(i % 10 / 10);
    seller.update(1 / 60, i / 60);
    seller.root.updateMatrixWorld(true);
    assert.equal(eyes[0].material, eyes[1].material);
    if (i === 45) money = eyes[0].material.map;
    if (i % 15 === 0) seller.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  }
  assert.notEqual(money, usual);
  assert.equal(eyes[0].material.map, usual);
  const released = [];
  for (const map of [usual, money]) map.addEventListener("dispose", () => released.push(map));
  seller.dispose();
  assert.equal(released.length, 2);
  assert.ok(released.includes(usual) && released.includes(money));
});

test("all four sellers animate the shared Blender shape keys independently", async (t) => {
  canvas(t);
  const bytes = await readFile(new URL("../public/models/face.glb", import.meta.url));
  const load = t.mock.method(GLTFLoader.prototype, "loadAsync", function (url) {
    assert.equal(url, "/models/face.glb");
    return this.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
  });
  const network = { effectiveType: "3g", saveData: false };
  Object.defineProperty(navigator, "connection", { value: network, configurable: true });
  t.after(() => delete navigator.connection);
  assert.equal(loadFace(), undefined);
  network.effectiveType = "4g";
  network.saveData = true;
  assert.equal(loadFace(), undefined);
  assert.equal(load.mock.calls.length, 0);
  network.saveData = false;
  for (const { look } of SELLERS) {
    const seller = createPerson(look);
    const geo = await loadFace();
    seller.enhance(geo);
    const face = seller.root.getObjectByName("Face");
    assert.notEqual(face.geometry, geo);
    const keys = face.morphTargetDictionary;
    assert.deepEqual(Object.keys(keys).sort(), ["Blink", "Brow", "Jaw", "Smile"]);
    seller.stance("sell");
    seller.mood("greedy");
    seller.talk(.75);
    for (let i = 0; i < 24; i++) seller.update(1 / 60, i / 60);
    for (const k of Object.values(keys)) assert.ok(face.morphTargetInfluences[k] > 0);
    seller.act("wipe");
    for (let i = 0; i < 45; i++) seller.update(1 / 60, i / 60);
    assert.ok(face.morphTargetInfluences[keys.Blink] > .5);
    seller.root.updateMatrixWorld(true);
    seller.root.traverse((m) => assert.ok(m.matrixWorld.elements.every(Number.isFinite)));
    seller.dispose();
  }
  assert.equal(load.mock.calls.length, 1);
});
