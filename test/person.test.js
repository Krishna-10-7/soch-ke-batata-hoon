import test from "node:test";
import assert from "node:assert/strict";
import { createPerson, MOODS } from "../public/js/person.js";
import { SELLERS } from "../public/shared/sellers.js";

test("Mehul can talk, react to money and release both eye textures", (t) => {
  // Only drawing needs a browser. Run the actual Three.js mesh and pose code.
  class Path {
    moveTo() {} lineTo() {} closePath() {} quadraticCurveTo() {} bezierCurveTo() {}
  }
  class Paint extends Path {
    createRadialGradient() { return { addColorStop() {} }; }
    fillRect() {} clearRect() {} strokeRect() {} fillText() {}
    beginPath() {} arc() {} ellipse() {} fill() {} stroke() {}
    clip() {} save() {} restore() {}
  }
  globalThis.Path2D = Path;
  globalThis.document = { createElement: () => ({ getContext: () => new Paint() }) };
  t.after(() => { delete globalThis.document; delete globalThis.Path2D; });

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
