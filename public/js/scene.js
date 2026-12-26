// The room: one front door, a stool with your savings on it, and whoever is outside.
import * as THREE from "../vendor/three.js";
import { createPerson } from "./person.js";

const DOOR_W = 1.02;
const DOOR_H = 2.08;
const WIDE = 1.62; // radians when fully open
const NOTES_PER_BUNDLE = 5000;

const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
const brass = () => new THREE.MeshStandardMaterial({ color: "#c79a3e", roughness: 0.28, metalness: 0.85 });

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

export function createScene(canvas, { onSlam, onCreak } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#dfe9ee");
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);

  const box = (w, h, d, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  // ---- light: a warm room, and a bright morning waiting outside ------------------------------
  scene.add(new THREE.HemisphereLight("#eaf3f5", "#5b6a5e", 0.95));
  const lamp = new THREE.PointLight("#ffe2b0", 7.5, 9, 1.7);
  lamp.position.set(-0.9, 2.75, 2.1);
  scene.add(lamp);
  const fill = new THREE.DirectionalLight("#fff3df", 0.85);
  fill.position.set(1.6, 2.6, 4.2);
  scene.add(fill);
  const sun = new THREE.DirectionalLight("#fff0cf", 5.2);
  sun.position.set(1.7, 3.3, -3.4);
  sun.target.position.set(-0.15, 0.1, 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 1024);
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 2.8, bottom: -2.6, near: 0.5, far: 11 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  // ---- the room ---------------------------------------------------------------------------------
  const wallTex = canvasTexture(1024, 1024, (x, w, h) => {
    const r = rnd(7);
    const line = h * (1 - 1.18 / 3.4);
    x.fillStyle = "#cfe2d6"; x.fillRect(0, 0, w, h);
    x.fillStyle = "#24685a"; x.fillRect(0, line, w, h - line);
    for (let i = 0; i < 900; i++) {
      const y = r() * h;
      x.fillStyle = y > line ? `rgba(${r() > 0.5 ? "255,255,255" : "0,30,25"},${0.012 + r() * 0.02})` : `rgba(${r() > 0.5 ? "255,255,255" : "60,90,75"},${0.02 + r() * 0.035})`;
      x.fillRect(r() * w, y, 40 + r() * 190, 3 + r() * 12);
    }
    x.fillStyle = "#f3efe2"; x.fillRect(0, line - 7, w, 9);
    x.fillStyle = "rgba(0,0,0,.12)"; x.fillRect(0, line + 2, w, 3);
  }, [1 / 6, 1 / 3.4]);
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-6, 0); wallShape.lineTo(6, 0); wallShape.lineTo(6, 3.4); wallShape.lineTo(-6, 3.4); wallShape.closePath();
  const hole = new THREE.Path();
  const hw = DOOR_W / 2 + 0.02;
  hole.moveTo(-hw, 0); hole.lineTo(hw, 0); hole.lineTo(hw, DOOR_H + 0.02); hole.lineTo(-hw, DOOR_H + 0.02); hole.closePath();
  wallShape.holes.push(hole);
  wallTex.offset.x = 0.5;
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape, { depth: 0.2, bevelEnabled: false }), [new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.62 }), std("#d9e4da", 0.9)]);
  wall.position.z = -0.2;
  wall.castShadow = wall.receiveShadow = true;
  scene.add(wall);

  // mosaic floor, the kind every Indian flat had in 1985
  const floorTex = canvasTexture(512, 512, (x, w) => {
    const r = rnd(21);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      x.fillStyle = (i + j) % 2 ? "#d9d3c3" : "#cbc4b2";
      x.fillRect(i * 256, j * 256, 256, 256);
    }
    const chips = ["#7c8b86", "#a5552f", "#f2efe6", "#4f5b57", "#b9a98a", "#8d6f52"];
    for (let i = 0; i < 1500; i++) {
      x.fillStyle = chips[(r() * chips.length) | 0];
      x.globalAlpha = 0.75;
      x.beginPath(); x.ellipse(r() * w, r() * w, 1.5 + r() * 5, 1 + r() * 3.4, r() * 3, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    x.strokeStyle = "rgba(70,70,60,.55)"; x.lineWidth = 2;
    for (const p of [0, 256, 512]) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, w); x.moveTo(0, p); x.lineTo(w, p); x.stroke(); }
  }, [10, 5]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.36 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 2.8);
  floor.receiveShadow = true;
  scene.add(floor);
  // skirting on both sides of the doorway, and a stone sill in it
  for (const s of [-1, 1]) box(5.38, 0.11, 0.02, std("#1b4f45", 0.45), s * 3.3, 0.055, 0.011).castShadow = false;
  box(DOOR_W + 0.04, 0.012, 0.24, std("#8f8a7d", 0.5), 0, 0.0, -0.1);

  // frame
  const wood = std("#4b3022", 0.6);
  for (const s of [-1, 1]) box(0.085, DOOR_H + 0.08, 0.27, wood, s * (hw + 0.03), DOOR_H / 2 + 0.02, -0.095);
  box(DOOR_W + 0.27, 0.095, 0.27, wood, 0, DOOR_H + 0.065, -0.095);

  // ---- outside ---------------------------------------------------------------------------------------
  const outside = new THREE.Group();
  scene.add(outside);
  const corridor = canvasTexture(1024, 768, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#bcd9e6"); g.addColorStop(0.52, "#e9f1ea"); g.addColorStop(1, "#d6d8c4");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const r = rnd(3);
    // far buildings, washing lines and trees, soft with distance
    x.filter = "blur(3px)";
    for (let i = 0; i < 9; i++) {
      const bx = i * 122 - 30, bh = 210 + r() * 210;
      x.fillStyle = ["#d8cdb8", "#c7d3cf", "#dcc3b4", "#cfd6df"][i % 4];
      x.fillRect(bx, h * 0.8 - bh, 112, bh + 200);
      x.fillStyle = "rgba(60,80,90,.35)";
      for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) x.fillRect(bx + 14 + a * 32, h * 0.8 - bh + 18 + b * 48, 18, 25);
    }
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(${50 + r() * 40},${105 + r() * 50},${70 + r() * 30},.85)`; x.beginPath(); x.arc(r() * w, h * 0.8 + r() * 50, 30 + r() * 48, 0, 7); x.fill(); }
    x.filter = "none";
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.2), new THREE.MeshBasicMaterial({ map: corridor }));
  sky.position.set(0, 2.0, -4.6);
  sky.material.color.set("#c9d2d2");
  outside.add(sky);
  const landing = new THREE.Mesh(new THREE.PlaneGeometry(7, 4.4), std("#c9c3b4", 0.8));
  landing.rotation.x = -Math.PI / 2;
  landing.position.set(0, -0.005, -2.35);
  landing.receiveShadow = true;
  outside.add(landing);
  const rail = std("#3f6f8f", 0.5);
  box(7, 0.05, 0.06, rail, 0, 1.02, -2.7, outside);
  for (let i = -10; i <= 10; i++) box(0.022, 1, 0.022, rail, i * 0.3, 0.5, -2.7, outside);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.115, 0.27, 22), std("#a34a33", 0.85));
  pot.position.set(-0.36, 0.135, -2.1);
  pot.castShadow = true;
  outside.add(pot);
  const leaf = std("#3f7f45", 0.8);
  const rl = rnd(12);
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), leaf);
    s.position.set(-0.36 + (rl() - 0.5) * 0.3, 0.38 + rl() * 0.36, -2.1 + (rl() - 0.5) * 0.24);
    s.scale.set(1, 0.6, 1);
    s.castShadow = true;
    outside.add(s);
  }
  // the doormat says welcome, which is the whole problem
  const mat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.02, 0.44), [std("#6d3a2a"), std("#6d3a2a"), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTexture(512, 272, (x, w, h) => {
    x.fillStyle = "#8a4632"; x.fillRect(0, 0, w, h);
    const r = rnd(5);
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() > 0.5 ? "rgba(255,220,180,.10)" : "rgba(30,10,0,.14)"; x.fillRect(r() * w, r() * h, 2, 7); }
    x.strokeStyle = "#ecd9a8"; x.lineWidth = 7; x.strokeRect(20, 20, w - 40, h - 40);
    x.fillStyle = "#ecd9a8"; x.font = "400 118px 'Rozha One', serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("स्वागत", w / 2, h / 2 + 8);
  }) }), std("#6d3a2a"), std("#6d3a2a"), std("#6d3a2a")]);
  mat.position.set(0.02, 0.008, -0.5);
  mat.receiveShadow = true;
  outside.add(mat);

  // ---- the door ----------------------------------------------------------------------------------------
  const hinge = new THREE.Group();
  hinge.position.set(-DOOR_W / 2, 0, -0.02);
  scene.add(hinge);
  const paint = canvasTexture(512, 1024, (x, w, h) => {
    x.fillStyle = "#2c6ca3"; x.fillRect(0, 0, w, h);
    const r = rnd(9);
    for (let i = 0; i < 700; i++) { x.fillStyle = r() > 0.5 ? "rgba(255,255,255,.028)" : "rgba(0,20,50,.045)"; x.fillRect(r() * w, r() * h, 1.5 + r() * 3, 60 + r() * 240); }
    // forty years of hands around the latch
    const g = x.createRadialGradient(w * 0.9, h * 0.5, 10, w * 0.9, h * 0.5, 150);
    g.addColorStop(0, "rgba(20,35,50,.22)"); g.addColorStop(1, "rgba(20,35,50,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const blue = new THREE.MeshStandardMaterial({ map: paint, roughness: 0.48 });
  const blueDark = std("#235a8a", 0.5);
  box(DOOR_W, DOOR_H, 0.045, blue, DOOR_W / 2, DOOR_H / 2 + 0.008, 0, hinge);
  for (const side of [0.026, -0.026]) {
    for (const [px, py, pw, ph] of [[0.28, 1.58, 0.35, 0.72], [0.74, 1.58, 0.35, 0.72], [0.28, 0.6, 0.35, 0.86], [0.74, 0.6, 0.35, 0.86]]) {
      box(pw, ph, 0.012, blueDark, px, py, side, hinge);
      box(pw - 0.055, ph - 0.055, 0.02, blue, px, py, side * 1.12, hinge);
    }
  }
  const metal = brass();
  for (const y of [0.3, 1.05, 1.8]) {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 10), metal);
    h.position.set(0.0, y, 0.03);
    hinge.add(h);
  }
  // bolt, and its keeper on the frame
  const bolt = new THREE.Group();
  bolt.position.set(DOOR_W - 0.16, 1.34, 0.04);
  hinge.add(bolt);
  box(0.21, 0.066, 0.012, metal, 0, 0, -0.004, bolt);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.25, 12), metal);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(-0.05, 0, 0.018);
  rod.castShadow = true;
  bolt.add(rod);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 12), metal);
  knob.position.set(0, 0, 0.034);
  rod.add(knob);
  knob.position.set(0.02, 0.04, 0);
  for (const s of [-0.07, 0.07]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 8, 16), metal); c.position.set(s, 0, 0.018); c.rotation.y = Math.PI / 2; bolt.add(c); }
  box(0.045, 0.075, 0.03, metal, DOOR_W / 2 + 0.05, 1.348, 0.05);
  // handle and peephole
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 10, 26), metal);
  handle.position.set(DOOR_W - 0.12, 1.0, 0.048);
  handle.castShadow = true;
  hinge.add(handle);
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.02, 20), metal);
  eye.rotation.x = Math.PI / 2;
  eye.position.set(DOOR_W / 2, 1.52, 0.032);
  hinge.add(eye);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.0125, 18), new THREE.MeshStandardMaterial({ color: "#0c1418", roughness: 0.05, emissive: "#d9edf5", emissiveIntensity: 0.25 }));
  glass.position.set(DOOR_W / 2, 1.52, 0.0435);
  hinge.add(glass);

  // mango leaves and yellow flowers over the frame
  const toran = new THREE.Group();
  toran.position.set(0, DOOR_H + 0.09, 0.055);
  scene.add(toran);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0); leafShape.bezierCurveTo(0.036, -0.045, 0.03, -0.14, 0, -0.2); leafShape.bezierCurveTo(-0.03, -0.14, -0.036, -0.045, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 8);
  const swing = [];
  for (let i = 0; i < 13; i++) {
    const u = i / 12;
    const y = -(Math.sin(u * Math.PI * 3) ** 2) * 0.045;
    const px = (u - 0.5) * (DOOR_W + 0.16);
    const l = new THREE.Mesh(leafGeo, std(i % 2 ? "#4b8a3f" : "#3b7436", 0.6, { side: THREE.DoubleSide }));
    l.position.set(px, y, 0.012);
    l.castShadow = true;
    toran.add(l);
    swing.push(l);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), std("#efc02f", 0.9));
    f.position.set(px, y, 0.02);
    f.scale.z = 0.8;
    toran.add(f);
  }

  // switchboard, calendar, slippers
  const board = box(0.17, 0.23, 0.018, std("#efeadb", 0.4), 0.93, 1.4, 0.012);
  for (let i = 0; i < 4; i++) box(0.03, 0.055, 0.016, std(i === 1 ? "#d9d2be" : "#fbf8ef", 0.35), 0.895 + (i % 2) * 0.066, 1.445 - (i >> 1) * 0.09, 0.024);
  board.castShadow = false;
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTexture(420, 600, (x, w, h) => {
    x.fillStyle = "#fbf8ee"; x.fillRect(0, 0, w, h);
    x.fillStyle = "#c5322b"; x.fillRect(0, 0, w, 196);
    x.fillStyle = "#fff8e6"; x.textAlign = "center"; x.font = "400 74px 'Rozha One', serif"; x.fillText("चमक बैंक", w / 2, 92);
    x.font = "600 27px Mukta, sans-serif"; x.fillText("आपका पैसा, हमारा प्यार", w / 2, 146);
    const now = new Date();
    x.fillStyle = "#1d2b33"; x.font = "800 38px Mukta, sans-serif";
    x.fillText(now.toLocaleDateString("en-IN", { month: "long" }).toUpperCase(), w / 2, 246);
    const first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    x.font = "600 29px Mukta, sans-serif";
    for (let d = 1; d <= days; d++) {
      const k = first + d - 1, cx = 42 + (k % 7) * 56, cyy = 306 + ((k / 7) | 0) * 52;
      if (d === now.getDate()) { x.strokeStyle = "#c5322b"; x.lineWidth = 4; x.beginPath(); x.arc(cx, cyy - 9, 24, 0, 7); x.stroke(); }
      x.fillStyle = k % 7 === 0 ? "#c5322b" : "#1d2b33"; x.fillText(d, cx, cyy);
    }
  }) }));
  cal.position.set(-0.98, 1.66, 0.012);
  cal.rotation.z = 0.012;
  cal.receiveShadow = true;
  scene.add(cal);
  const sole = std("#2f4c5e", 0.7);
  const strap = std("#1c2a33", 0.6);
  for (const [sx, sz, ry] of [[-0.86, 0.36, 0.22], [-0.7, 0.43, -0.1]]) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 14), sole);
    s.rotation.x = Math.PI / 2; s.scale.set(1, 1, 0.24); s.position.y = 0.014; s.castShadow = true; g.add(s);
    for (const k of [-1, 1]) { const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.075, 4, 8), strap); v.position.set(0.021 * k, 0.034, -0.02); v.rotation.set(Math.PI / 2 - 0.25, 0, 0.42 * k); g.add(v); }
    g.position.set(sx, 0, sz); g.rotation.y = ry; scene.add(g);
  }

  // ---- your savings --------------------------------------------------------------------------------------------
  const stool = new THREE.Group();
  scene.add(stool);
  const teak = std("#7a5033", 0.5);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.245, 0.04, 40), teak);
  top.position.y = 0.52; top.castShadow = top.receiveShadow = true; stool.add(top);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.015, 0.53, 10), teak);
    leg.position.set(Math.cos(a) * 0.18, 0.26, Math.sin(a) * 0.18);
    leg.rotation.set(-Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12);
    leg.castShadow = true; stool.add(leg);
  }
  const noteTex = canvasTexture(320, 140, (x, w, h) => {
    x.fillStyle = "#a9b3a4"; x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#94a092"); g.addColorStop(0.5, "#c4cabb"); g.addColorStop(1, "#95a194");
    x.fillStyle = g; x.fillRect(6, 6, w - 12, h - 12);
    x.strokeStyle = "rgba(70,86,76,.55)"; x.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) { x.beginPath(); x.ellipse(w / 2, h / 2, 18 + i * 6, 14 + i * 4, 0, 0, 7); x.stroke(); }
    x.fillStyle = "#3f5148"; x.font = "800 42px Mukta, sans-serif"; x.textAlign = "right"; x.fillText("₹500", w - 16, h - 20);
    x.textAlign = "left"; x.font = "600 24px Mukta, sans-serif"; x.fillText("५००", 16, 36);
  });
  const edge = canvasTexture(64, 64, (x) => { for (let i = 0; i < 64; i += 2) { x.fillStyle = i % 4 ? "#b9c0b0" : "#8d988c"; x.fillRect(0, i, 64, 2); } });
  const side = new THREE.MeshStandardMaterial({ map: edge, roughness: 0.95 });
  const face = new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.85 });
  const band = std("#f4efe0", 0.8);
  const bundles = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    box(0.2, 0.034, 0.09, [side, side, face, face, side, side], 0, 0, 0, g);
    box(0.034, 0.036, 0.0925, band, 0, 0, 0, g);
    const col = i % 2, row = i >> 1;
    g.position.set(col ? 0.012 : -0.008, 0.56 + row * 0.0365, col ? 0.056 : -0.05);
    g.rotation.y = (rl() - 0.5) * 0.16;
    g.userData.home = g.position.clone();
    stool.add(g);
    bundles.push(g);
  }
  const NOTE_MAX = 90;
  const notes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.066, 4, 1), new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.85, side: THREE.DoubleSide }), NOTE_MAX);
  notes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  notes.castShadow = true;
  notes.frustumCulled = false;
  scene.add(notes);
  const flying = [];
  const dummy = new THREE.Object3D();
  const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < NOTE_MAX; i++) notes.setMatrixAt(i, HIDE);

  // the light that falls in through the gap
  const beamTex = canvasTexture(256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(255,246,220,0)"); g.addColorStop(0.35, "rgba(255,246,220,.55)"); g.addColorStop(1, "rgba(255,246,220,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const s = x.createLinearGradient(0, 0, w, 0); s.addColorStop(0, "rgba(0,0,0,1)"); s.addColorStop(0.5, "rgba(0,0,0,0)"); s.addColorStop(1, "rgba(0,0,0,1)");
    x.globalCompositeOperation = "destination-out"; x.fillStyle = s; x.fillRect(0, 0, w, h);
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.5), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide }));
  beam.position.set(0.12, 0.72, 0.62);
  beam.rotation.set(-0.9, 0, 0.2);
  scene.add(beam);

  // ---- the person outside -----------------------------------------------------------------------------------------
  let person = null;
  // where he stands, from the landing (0) through the gap (1) to your rug (2)
  const SPOTS = [new THREE.Vector3(0.12, 0, -0.98), new THREE.Vector3(0.3, 0, -0.36), new THREE.Vector3(0.36, 0, 0.62)];
  const at = { s: 0, want: 0, gone: 0, wantGone: 1 };

  // ---- the peephole: a round, bulging view of whoever is still out there ----------------------------------------------
  const lensTarget = new THREE.WebGLRenderTarget(384, 384, { samples: 4 });
  const lensCam = new THREE.PerspectiveCamera(66, 1, 0.05, 12);
  const lens = new THREE.Group();
  lens.position.set(DOOR_W / 2 - 0.03, 1.52, 0.082);
  hinge.add(lens);
  const bulge = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 64),
    new THREE.ShaderMaterial({
      uniforms: { view: { value: lensTarget.texture } },
      vertexShader: "varying vec2 p; void main() { p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D view; varying vec2 p;
        void main() {
          float r = length(p);
          vec2 q = p * (0.52 + 0.48 * r * r);           // barrel distortion, like real door glass
          vec3 c = texture2D(view, q * 0.5 + 0.5).rgb;
          c *= smoothstep(1.02, 0.72, r) * 0.9 + 0.1;
          c += vec3(0.9, 0.97, 1.0) * smoothstep(0.34, 0.0, length(p - vec2(-0.42, 0.5))) * 0.16;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  lens.add(bulge);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.307, 0.023, 16, 64), metal);
  rim.castShadow = true;
  lens.add(rim);
  lens.scale.setScalar(0.001);
  let lensAt = 0;
  let lensWant = 0;
  function renderLens() {
    if (lensAt < 0.03 || !person) return;
    const head = 1.44 * person.root.scale.y;
    lensCam.position.set(0.04, 1.5, -0.12);
    lensCam.lookAt(person.root.position.x * 0.9, head, person.root.position.z);
    const shown = [hinge.visible, beam.visible, wall.visible];
    hinge.visible = beam.visible = wall.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(lensTarget);
    renderer.render(scene, lensCam);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = true;
    [hinge.visible, beam.visible, wall.visible] = shown;
  }

  // ---- motion --------------------------------------------------------------------------------------------------------
  const door = { angle: 0, v: 0, target: 0, hold: 0 };
  let boltAt = 1, boltWant = 1;
  let shake = 0;
  let toranKick = 0;
  let shown = 10;
  let sway = 0;
  let calm = false;

  function setDoor(open, { slam = false } = {}) {
    door.target = open < 0.02 ? 0 : 0.1 + open * (WIDE - 0.1);
    boltWant = door.target === 0 ? 1 : 0;
    if (slam) door.v -= 9;
  }

  function step(dt, t) {
    // spring for the door; the bolt has to be out before it can move
    const free = boltAt < 0.35 || door.angle > 0.02 ? 1 : 0;
    const want = free ? door.target : 0;
    door.v += ((want - door.angle) * 46 - door.v * 9.5) * dt;
    const before = door.angle;
    door.angle += door.v * dt;
    if (door.angle <= 0) {
      if (before > 0.03 && door.v < -0.9) {
        const hit = Math.min(1, -door.v / 6);
        shake = Math.max(shake, hit * (calm ? 0 : 1));
        toranKick = hit;
        onSlam?.(hit);
      }
      door.angle = 0;
      door.v = 0;
    }
    onCreak?.(Math.abs(door.v), door.angle / WIDE);
    hinge.rotation.y = -door.angle;
    const canBolt = door.angle < 0.02 ? boltWant : 0;
    boltAt += (canBolt - boltAt) * (1 - Math.exp(-dt * 13));
    rod.position.x = -0.05 + boltAt * 0.1;
    beam.material.opacity = Math.min(0.3, door.angle * 0.22);

    if (person) {
      at.s += (at.want - at.s) * (1 - Math.exp(-dt * 4.2));
      at.gone += (at.wantGone - at.gone) * (1 - Math.exp(-dt * 3.6));
      const i = Math.min(1, Math.floor(at.s));
      const p = person.root.position.lerpVectors(SPOTS[i], SPOTS[i + 1], at.s - i);
      p.x += at.gone * 1.9;
      p.z -= at.gone * 0.35;
      const moving = Math.abs(at.want - at.s) + Math.abs(at.wantGone - at.gone);
      p.y = moving > 0.06 ? Math.abs(Math.sin(t * 9)) * 0.03 : 0;
      person.root.rotation.y = -0.12 - at.gone * 0.9 + (at.s > 1.4 ? -0.18 : 0);
      person.root.visible = at.gone < 0.97;
      person.update(dt, t);
    }

    const peep = person && door.angle < 0.05 && at.gone < 0.9 ? lensWant : 0;
    lensAt += (peep - lensAt) * (1 - Math.exp(-dt * 9));
    lens.scale.setScalar(Math.max(0.001, lensAt * (1 + Math.sin(t * 2) * 0.006)));
    lens.visible = lensAt > 0.02;

    shake *= Math.exp(-dt * 7);
    toranKick *= Math.exp(-dt * 1.7);
    swing.forEach((l, i) => (l.rotation.z = Math.sin(t * 1.4 + i) * 0.03 + Math.sin(t * 9 + i * 0.9) * 0.34 * toranKick));

    // money leaving
    let notesDirty = false;
    for (let i = flying.length - 1; i >= 0; i--) {
      const n = flying[i];
      n.wait -= dt;
      if (n.wait > 0) continue;
      n.life += dt;
      const k = Math.min(1, n.life / n.span);
      const e = k * k * (3 - 2 * k);
      dummy.position.set(
        n.from.x + (n.to.x - n.from.x) * e + Math.sin(n.life * 5 + n.seed) * 0.12 * (1 - k),
        n.from.y + (n.to.y - n.from.y) * e + Math.sin(k * Math.PI) * n.lift + Math.sin(n.life * 8 + n.seed) * 0.03,
        n.from.z + (n.to.z - n.from.z) * e,
      );
      dummy.rotation.set(n.life * n.spin + n.seed, n.life * n.spin * 0.7, Math.sin(n.life * 6 + n.seed) * 0.7);
      dummy.scale.setScalar(k > 0.9 ? (1 - k) * 10 : 1);
      dummy.updateMatrix();
      notes.setMatrixAt(n.i, dummy.matrix);
      notesDirty = true;
      if (k >= 1) { notes.setMatrixAt(n.i, HIDE); flying.splice(i, 1); }
    }
    if (notesDirty) notes.instanceMatrix.needsUpdate = true;
    bundles.forEach((b, i) => {
      const keep = i < shown ? 1 : 0;
      const s = b.scale.x + (keep - b.scale.x) * (1 - Math.exp(-dt * 10));
      b.scale.setScalar(Math.max(0.0001, s));
      b.visible = s > 0.02;
    });

    sway += dt;
    if (Math.abs(view.wantX - view.ox) + Math.abs(view.wantY - view.oy) + Math.abs(view.wantFov - view.fov) > 0.0005) frameUp(1 - Math.exp(-dt * 5));
    const sx = calm ? 0 : Math.sin(sway * 0.35) * 0.018 + (Math.random() - 0.5) * shake * 0.045;
    const sy = calm ? 0 : Math.sin(sway * 0.5) * 0.009 + (Math.random() - 0.5) * shake * 0.045;
    camera.position.set(view.x + sx, view.y + sy, view.z);
    camera.lookAt(view.lx, view.ly, 0);
  }

  // slower phones get fewer pixels rather than fewer frames
  let quality = 1;
  let slow = 0;
  function pace(ms) {
    slow = Math.max(0, slow + (ms > 30 ? 1 : -0.5));
    if (slow > 45 && quality > 0.5) {
      quality -= 0.25;
      slow = 0;
      renderer.setPixelRatio(ratio * quality);
      renderer.setSize(view.w, view.h, false);
    }
  }

  // ---- framing: a tall phone and a wide laptop both need the door and the stool --------------------------------------
  const view = { x: 0.2, y: 1.46, z: 4.6, lx: 0.12, ly: 1.17, w: 1, h: 1, ox: 0, oy: 0, wantX: 0, wantY: 0, fov: 36, wantFov: 36 };
  /**
   * @param covered how much of the bottom of the screen the controls hide, 0 to 1
   * @param side    how much of the right of the screen they hide, on a phone held sideways
   * @param aside   true while the title sits on the left, so the door moves right
   */
  let ratio = 1;
  function resize(w, h, { covered = 0, aside = false, side = 0, instant = false } = {}) {
    const aspect = w / h;
    const portrait = aspect < 0.85;
    const dpr = window.devicePixelRatio || 1;
    ratio = Math.min(dpr, portrait ? 1.75 : 1.5);
    renderer.setPixelRatio(ratio * quality);
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    Object.assign(view, { w, h, x: portrait ? 0.1 : 0.22, lx: portrait ? 0.06 : 0.3 });
    // the door and the money have to fit in what is left above the controls
    const needW = portrait ? 1.74 : side ? 2.0 / (1 - side) : 3.0;
    const needH = 2.72 / Math.max(0.55, 1 - covered * (aside ? 0.45 : portrait ? 0.76 : 0.62));
    view.wantFov = (Math.atan(Math.max(needH / 2, needW / 2 / aspect) / view.z) * 360) / Math.PI;
    view.wantX = side ? side * 0.4 : aside && !portrait ? -0.13 : 0;
    view.wantY = 0.03 + covered * (aside ? 0.34 : portrait ? 0.15 : 0.3);
    if (instant || view.fov === 36) Object.assign(view, { ox: view.wantX, oy: view.wantY, fov: view.wantFov });
    stool.position.set(portrait ? 0.52 : side ? 0.82 : 1.02, 0, portrait ? 0.98 : 0.72);
    frameUp(instant ? 1 : 0);
  }
  function frameUp(k) {
    view.ox += (view.wantX - view.ox) * k;
    view.oy += (view.wantY - view.oy) * k;
    view.fov += (view.wantFov - view.fov) * k;
    camera.fov = view.fov;
    camera.setViewOffset(view.w, view.h, view.ox * view.w, view.oy * view.h, view.w, view.h);
    camera.updateProjectionMatrix();
  }

  let last = 0;
  let elapsed = 0;
  let raf = 0;
  let lost = false;
  let onFrame = null;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(raf);
    raf = 0;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    renderer.setPixelRatio(ratio * quality);
    renderer.setSize(view.w, view.h, false);
    if (!document.hidden && !raf) { last = performance.now(); frame(); }
  });
  function frame() {
    if (lost) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    if (now - last < 500) pace(now - last);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    onFrame?.(dt, elapsed);
    step(dt, elapsed);
    renderLens();
    renderer.render(scene, camera);
  }

  return {
    start: () => { if (!raf && !lost) { last = performance.now(); frame(); } },
    stop: () => { cancelAnimationFrame(raf); raf = 0; },
    resize,
    set onFrame(f) { onFrame = f; },
    setDoor,
    get openness() { return door.angle / WIDE; },
    calm: (v) => (calm = v),
    /** Look through the glass while the door is shut. */
    peephole: (v) => (lensWant = v ? 1 : 0),
    /** Somebody new comes up the stairs. */
    arrive(look) {
      if (person) { scene.remove(person.root); person.dispose(); }
      person = createPerson(look);
      scene.add(person.root);
      at.s = at.want = 0;
      at.gone = 1;
      at.wantGone = 0;
      return person;
    },
    /** 0 outside, 1 foot in the door, 2 standing on your rug */
    place: (s) => (at.want = s),
    leave() { at.want = 0; at.wantGone = 1; },
    get person() { return person; },
    /** Show what is left on the stool. */
    money(rupees, { instant = false } = {}) {
      const before = shown;
      shown = Math.ceil(rupees / NOTES_PER_BUNDLE);
      if (instant) return bundles.forEach((b, i) => b.scale.setScalar(i < shown ? 1 : 0.0001));
      const gone = Math.max(0, before - shown);
      const count = Math.min(NOTE_MAX - flying.length, gone * 9);
      const used = new Set(flying.map((n) => n.i));
      const target = person ? person.root.position : SPOTS[1];
      for (let k = 0, i = 0; k < count && i < NOTE_MAX; i++) {
        if (used.has(i)) continue;
        k++;
        flying.push({
          i, life: 0, wait: k * 0.022, span: 0.85 + Math.random() * 0.5, seed: Math.random() * 9, spin: 3 + Math.random() * 6, lift: 0.35 + Math.random() * 0.5,
          from: new THREE.Vector3(stool.position.x + (Math.random() - 0.5) * 0.15, 0.62 + Math.random() * 0.12, stool.position.z),
          to: new THREE.Vector3(target.x + 0.1, 0.95 + Math.random() * 0.4, target.z + 0.12),
        });
      }
    },
    /** Where the door edge is on screen, for things that fly to it. */
    doorPoint() {
      const v = new THREE.Vector3(DOOR_W - 0.1, 1.15, 0.05).applyMatrix4(hinge.matrixWorld).project(camera);
      return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    },
    stoolPoint() {
      const v = new THREE.Vector3(stool.position.x, 0.8, stool.position.z).project(camera);
      return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    },
    /** A knock from the other side: the shut door shivers. */
    nudge() { toranKick = 0.35; shake = calm ? 0 : 0.18; },
    /** Draw one frame right now, for tests and pictures. */
    renderOnce(dt = 0.016, n = 1) {
      if (lost) return;
      for (let i = 0; i < n; i++) step(dt, (elapsed += dt));
      renderLens();
      renderer.render(scene, camera);
    },
    renderer,
  };
}
