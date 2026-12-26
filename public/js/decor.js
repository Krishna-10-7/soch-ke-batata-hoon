// Everything that stands still, or nearly: the room, the landing outside and the morning beyond it.
import * as THREE from "../vendor/three.js";
import { soft } from "./person.js";

export const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
export const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

export function canvasTexture(w, h, draw, repeat) {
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

/** The same picture in grey, for bumps that catch the light. */
export function bumpTexture(w, h, draw, repeat) {
  const t = canvasTexture(w, h, draw, repeat);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** A small bright world for brass and polished stone to reflect: a window, a warm lamp, a green wall. */
export function reflections(renderer) {
  const t = canvasTexture(256, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#f3efe2"); g.addColorStop(0.45, "#a9c4b6"); g.addColorStop(0.56, "#2c5f54"); g.addColorStop(1, "#6b6457");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "#ffffff"; x.fillRect(28, 26, 44, 30); x.fillRect(150, 20, 22, 40);
    x.fillStyle = "#ffe0a0"; x.beginPath(); x.arc(108, 22, 12, 0, 7); x.fill();
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  const maker = new THREE.PMREMGenerator(renderer);
  const env = maker.fromEquirectangular(t).texture;
  t.dispose();
  maker.dispose();
  return env;
}

const spot = canvasSpot();
function canvasSpot() {
  let t = null;
  return () => (t ??= canvasTexture(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, "rgba(8,18,16,.62)"); g.addColorStop(0.55, "rgba(8,18,16,.28)"); g.addColorStop(1, "rgba(8,18,16,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }));
}
/** The soft darkness under a thing that touches the floor. */
export function contact(parent, w, d, x, z, opacity = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: spot(), transparent: true, depthWrite: false, opacity }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.004, z);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

const add = (parent, geo, material, x = 0, y = 0, z = 0, shadow = true) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

// ---- the morning outside ---------------------------------------------------------------------------------

/** Sky, the building opposite, a tree and somebody's washing, on layers that slide against each other. */
export function morning(parent) {
  const layer = (w, h, z, y, tex, transparent = true) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent, depthWrite: !transparent, toneMapped: true }));
    m.position.set(0, y, z);
    parent.add(m);
    return m;
  };
  const sky = layer(26, 12, -12, 3.6, canvasTexture(512, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#9cc7dd"); g.addColorStop(0.5, "#d3e6e6"); g.addColorStop(0.78, "#f6ead0"); g.addColorStop(1, "#f3dcb6");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const s = x.createRadialGradient(330, 150, 4, 330, 150, 150);
    s.addColorStop(0, "rgba(255,248,222,.95)"); s.addColorStop(0.16, "rgba(255,240,200,.55)"); s.addColorStop(1, "rgba(255,240,200,0)");
    x.fillStyle = s; x.fillRect(0, 0, w, h);
    x.filter = "blur(5px)"; x.fillStyle = "rgba(255,255,255,.65)";
    for (const [cx, cy, r] of [[90, 60, 22], [120, 54, 30], [152, 62, 20], [420, 40, 20], [448, 36, 27], [474, 44, 18]]) { x.beginPath(); x.ellipse(cx, cy, r * 1.5, r * 0.5, 0, 0, 7); x.fill(); }
  }), false);
  sky.material.color.set("#dfe4e0");
  const far = layer(20, 6.4, -9, 1.9, canvasTexture(1024, 328, (x, w, h) => {
    const r = rnd(3);
    x.filter = "blur(1.6px)";
    for (let i = 0; i < 13; i++) {
      const bw = 74 + r() * 30, bx = i * 82 - 20, bh = 120 + r() * 150;
      x.fillStyle = ["#d5cfc0", "#c5d0cd", "#dac6b8", "#cbd2da", "#d9d2b4"][i % 5];
      x.fillRect(bx, h - bh, bw, bh);
      x.fillStyle = "rgba(255,255,255,.22)"; x.fillRect(bx, h - bh, bw * 0.34, bh);
      x.fillStyle = "rgba(70,90,100,.42)";
      for (let a = 0; a < 3; a++) for (let b = 0; b < 7; b++) if (r() > 0.12) x.fillRect(bx + 9 + a * bw * 0.31, h - bh + 14 + b * 32, bw * 0.17, 15);
      if (i % 3 === 0) { x.fillStyle = "#7f8f94"; x.fillRect(bx + bw * 0.5, h - bh - 13, 17, 14); } // a water tank on the roof
      if (i % 4 === 1) { x.strokeStyle = "#55636a"; x.lineWidth = 2; x.beginPath(); x.moveTo(bx + 20, h - bh); x.lineTo(bx + 20, h - bh - 26); x.moveTo(bx + 10, h - bh - 22); x.lineTo(bx + 31, h - bh - 18); x.stroke(); }
    }
  }));
  far.material.color.set("#d3d6d0");
  const tree = layer(3.6, 3.6, -5.6, 1.55, canvasTexture(512, 512, (x) => {
    const r = rnd(9);
    x.strokeStyle = "#5b4634"; x.lineWidth = 17; x.lineCap = "round";
    x.beginPath(); x.moveTo(270, 512); x.quadraticCurveTo(252, 390, 262, 300); x.stroke();
    for (let i = 0; i < 190; i++) {
      const a = r() * 6.3, d = Math.sqrt(r()) * 178;
      const lx = 262 + Math.cos(a) * d * 1.12, ly = 205 + Math.sin(a) * d * 0.86;
      const lit = (lx - ly) / 500;
      x.fillStyle = `rgb(${58 + lit * 60 + r() * 26},${112 + lit * 60 + r() * 30},${58 + r() * 22})`;
      x.beginPath(); x.ellipse(lx, ly, 13 + r() * 17, 9 + r() * 10, r() * 3, 0, 7); x.fill();
    }
  }));
  tree.position.x = 1.75;
  tree.geometry.translate(0, 1.8, 0);
  tree.position.y = -0.35;
  // washing on the line across the way
  const line = new THREE.Group();
  line.position.set(-1.1, 2.2, -4.5);
  parent.add(line);
  add(line, new THREE.CylinderGeometry(0.006, 0.006, 5.4, 5), std("#6c7478"), 0.6, 0, 0, false).rotation.z = Math.PI / 2;
  // a kurta, a towel, a school shirt, a saree, a checked shirt
  const garment = (draw) => canvasTexture(128, 160, (x) => draw(x));
  const shirt = (color, trim, long) => (x) => {
    x.fillStyle = color;
    x.beginPath(); x.moveTo(44, 6); x.lineTo(84, 6); x.lineTo(124, 34); x.lineTo(110, 60); x.lineTo(94, 50); x.lineTo(long ? 102 : 94, long ? 156 : 122); x.lineTo(long ? 26 : 34, long ? 156 : 122); x.lineTo(34, 50); x.lineTo(18, 60); x.lineTo(4, 34); x.closePath(); x.fill();
    x.strokeStyle = trim; x.lineWidth = 4; x.beginPath(); x.moveTo(50, 7); x.quadraticCurveTo(64, 24, 78, 7); x.moveTo(64, 18); x.lineTo(64, long ? 90 : 118); x.stroke();
  };
  const hung = (color, band) => (x) => { x.fillStyle = color; x.fillRect(12, 4, 104, 150); x.fillStyle = band; x.fillRect(12, 128, 104, 12); x.fillRect(12, 18, 104, 6); };
  const cloth = [shirt("#c0564a", "#f0e0b8", true), hung("#efe6d0", "#3b7c91"), shirt("#f2f2ec", "#aab4b6", false), hung("#3b7c91", "#e9c65a"), shirt("#7b9a6c", "#dfe6d0", false)].map((d, i) => {
    const g = new THREE.PlaneGeometry(0.5, 0.62, 5, 4);
    g.translate(0, -0.3, 0);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: garment(d), roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.5 }));
    m.position.x = -1.2 + i * 0.7;
    line.add(m);
    return m;
  });
  // a few birds, always leaving
  const birdTex = canvasTexture(64, 32, (x) => { x.strokeStyle = "#33454c"; x.lineWidth = 5; x.lineCap = "round"; x.beginPath(); x.moveTo(6, 10); x.quadraticCurveTo(22, 6, 32, 20); x.quadraticCurveTo(42, 6, 58, 10); x.stroke(); });
  const birds = [0, 1, 2, 3].map((i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshBasicMaterial({ map: birdTex, transparent: true, depthWrite: false }));
    m.position.z = -8;
    m.userData.n = i;
    parent.add(m);
    return m;
  });
  return (t) => {
    tree.rotation.z = Math.sin(t * 0.7) * 0.012 + Math.sin(t * 1.9) * 0.004;
    cloth.forEach((c, i) => { c.rotation.x = Math.sin(t * 1.5 + i * 0.8) * 0.16 + 0.05; c.rotation.y = Math.sin(t * 1.1 + i) * 0.1; });
    birds.forEach((b, i) => {
      const k = ((t * 0.045 + i * 0.03) % 1.15) - 0.07;
      b.position.x = 5 - k * 11;
      b.position.y = 3.3 + Math.sin(k * 9 + i) * 0.22 + i * 0.16;
      b.scale.y = 0.55 + Math.abs(Math.sin(t * 7 + i * 1.3)) * 0.7;
    });
  };
}

// ---- the landing ---------------------------------------------------------------------------------------------

export function landing(parent, { frameX }) {
  const g = new THREE.Group();
  parent.add(g);
  const tiles = canvasTexture(256, 256, (x) => {
    x.fillStyle = "#cbc5b5"; x.fillRect(0, 0, 256, 256);
    x.fillStyle = "#b9b2a0"; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
    const r = rnd(33); for (let i = 0; i < 500; i++) { x.fillStyle = r() > 0.5 ? "rgba(255,255,255,.1)" : "rgba(60,50,40,.1)"; x.fillRect(r() * 256, r() * 256, 3, 3); }
    x.strokeStyle = "rgba(80,74,62,.5)"; x.lineWidth = 3; x.strokeRect(0, 0, 128, 128); x.strokeRect(128, 128, 128, 128); x.strokeRect(0, 0, 256, 256);
  }, [13.3, 2.4]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.1), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.005, -1.7);
  floor.receiveShadow = true;
  g.add(floor);
  // a parapet with a rail on it
  const wall = std("#d9d3c2", 0.9);
  add(g, new THREE.BoxGeometry(20, 0.36, 0.1), wall, 0, 0.18, -2.98);
  const rail = std("#3f6f8f", 0.42);
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 9, 12), rail, 0, 1.04, -2.98).rotation.z = Math.PI / 2;
  const bar = new THREE.CylinderGeometry(0.011, 0.011, 0.68, 8);
  for (let i = -13; i <= 13; i++) add(g, bar, rail, i * 0.3, 0.7, -2.98);
  // the tulsi and a money plant that has been doing better than the savings
  const clay = std("#a34a33", 0.85);
  const leafy = (x, z, n, seed, size, tall) => {
    add(g, new THREE.CylinderGeometry(0.17 * size, 0.115 * size, 0.27 * size, 22), clay, x, 0.135 * size, z);
    add(g, new THREE.TorusGeometry(0.168 * size, 0.018 * size, 8, 24), clay, x, 0.268 * size, z).rotation.x = Math.PI / 2;
    contact(g, 0.62 * size, 0.62 * size, x, z);
    const r = rnd(seed);
    const greens = ["#3f7f45", "#4f9450", "#356e3c"].map((c) => std(c, 0.7));
    const leaf = new THREE.SphereGeometry(0.085 * size, 10, 8);
    const plant = new THREE.Group();
    plant.position.set(x, 0.27 * size, z);
    g.add(plant);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.3, d = Math.sqrt(r()) * 0.2 * size;
      const s = add(plant, leaf, greens[i % 3], Math.cos(a) * d, 0.08 + r() * tall, Math.sin(a) * d);
      s.scale.set(1.15, 0.42, 0.8);
      s.rotation.set(r() - 0.5, a, r() * 0.9 - 0.45);
    }
    return plant;
  };
  const plants = [leafy(-0.42, -2.2, 26, 12, 1, 0.42), leafy(-2.0, -0.7, 22, 5, 1.15, 0.5)];

  // beside the door: whose house this is, and the bell nobody should press
  const plate = add(g, soft(0.36, 0.2, 0.016, 0.012), std("#2a1d15", 0.4), frameX + 0.34, 1.62, -0.212);
  const plateFace = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.18), new THREE.MeshStandardMaterial({ roughness: 0.4 }));
  plateFace.position.set(frameX + 0.34, 1.62, -0.2215);
  plateFace.rotation.y = Math.PI;
  g.add(plateFace);
  plate.castShadow = false;
  add(g, soft(0.09, 0.13, 0.02, 0.012), std("#f3eede", 0.35), frameX + 0.2, 1.3, -0.21, false);
  const button = add(g, new THREE.CylinderGeometry(0.021, 0.023, 0.018, 20), std("#b92c26", 0.35, { emissive: "#ff5a40", emissiveIntensity: 0 }), frameX + 0.2, 1.3, -0.226, false);
  button.rotation.x = Math.PI / 2;
  // a light in a cage over the door
  add(g, new THREE.SphereGeometry(0.075, 18, 14), std("#fff6dd", 0.3, { emissive: "#ffe6ae", emissiveIntensity: 0.5 }), 0, 2.46, -0.29, false);
  add(g, new THREE.CylinderGeometry(0.06, 0.08, 0.05, 18), std("#40525a", 0.5), 0, 2.53, -0.27, false);
  return {
    button,
    plateFace,
    update(t) { plants.forEach((p, i) => (p.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.022)); },
  };
}

// ---- the room's own things ----------------------------------------------------------------------------------------

export function belongings(scene, env) {
  const brass = std("#c79a3e", 0.28, { metalness: 0.85, envMap: env, envMapIntensity: 1.1 });
  const g = new THREE.Group();
  scene.add(g);

  // a clock that tells the real time
  const clock = new THREE.Group();
  clock.position.set(-1.6, 1.76, 0.02);
  g.add(clock);
  add(clock, new THREE.CylinderGeometry(0.185, 0.185, 0.035, 40), std("#7a3b2c", 0.35), 0, 0, 0).rotation.x = Math.PI / 2;
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.163, 40), new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTexture(256, 256, (x) => {
    x.fillStyle = "#fbf7ea"; x.fillRect(0, 0, 256, 256);
    x.fillStyle = "#1d2b33"; x.font = "700 30px Mukta, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; x.fillText(i, 128 + Math.sin(a) * 100, 130 - Math.cos(a) * 100); }
  }) }));
  dial.position.z = 0.019;
  clock.add(dial);
  const hands = [[0.011, 0.085, "#1d2b33"], [0.008, 0.125, "#1d2b33"], [0.0035, 0.135, "#b92c26"]].map(([w, l, c], i) => {
    const h = new THREE.Group();
    h.position.z = 0.023 + i * 0.002;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: c }));
    m.position.y = l / 2 - 0.015;
    h.add(m);
    clock.add(h);
    return h;
  });

  // shoes on a rack: chappals, school shoes, someone's joggers
  const rack = new THREE.Group();
  rack.position.set(-1.86, 0, 0.2);
  g.add(rack);
  const teak = std("#8a5d3c", 0.55);
  for (const y of [0.13, 0.36, 0.59]) add(rack, soft(0.82, 0.3, 0.022, 0.012), teak, 0, y, 0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) add(rack, soft(0.03, 0.6, 0.3, 0.01), teak, s * 0.4, 0.3, 0);
  contact(g, 1.15, 0.6, -1.86, 0.22);
  const shoeAt = (x, y, c, big = 1) => { for (const s of [-1, 1]) { const m = add(rack, new THREE.SphereGeometry(0.052, 16, 12), std(c, 0.5), x + s * 0.056, y + 0.036, 0.02); m.scale.set(0.8 * big, 0.62 * big, 1.85 * big); } };
  shoeAt(-0.24, 0.14, "#17191c"); shoeAt(0.02, 0.14, "#e8e4d8", 0.86); shoeAt(0.27, 0.14, "#3c6f86");
  shoeAt(-0.2, 0.37, "#8a4632"); shoeAt(0.2, 0.37, "#2b3440", 1.05);
  // on top, a brass bowl for the keys and a small radio
  const bowl = add(rack, new THREE.SphereGeometry(0.1, 26, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), brass, -0.2, 0.7, 0);
  bowl.material.side = THREE.DoubleSide;
  add(rack, soft(0.27, 0.17, 0.09, 0.02), std("#b5482f", 0.4), 0.18, 0.69, 0);
  add(rack, new THREE.CylinderGeometry(0.05, 0.05, 0.01, 24), std("#2b2421", 0.6), 0.12, 0.69, 0.047).rotation.x = Math.PI / 2;
  add(rack, new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6), brass, 0.28, 0.9, 0).rotation.z = -0.4;

  // an umbrella in the corner by the door
  const um = new THREE.Group();
  um.position.set(-1.3, 0, 0.1);
  um.rotation.set(-0.06, 0, 0.09);
  g.add(um);
  add(um, new THREE.ConeGeometry(0.05, 0.66, 12), std("#1f3d5c", 0.7), 0, 0.42, 0).rotation.x = Math.PI;
  add(um, new THREE.CylinderGeometry(0.007, 0.007, 0.2, 8), brass, 0, 0.84, 0);
  const hook = add(um, new THREE.TorusGeometry(0.034, 0.009, 8, 18, Math.PI), std("#5b3a24", 0.5), 0.034, 0.94, 0);
  hook.castShadow = false;

  // a chime box over the door: this is what the bell button is wired to
  const chime = new THREE.Group();
  chime.position.set(0.86, 2.0, 0.03);
  g.add(chime);
  add(chime, soft(0.17, 0.11, 0.05, 0.014), std("#f1ecdc", 0.4), 0, 0, 0);
  const pipes = [-0.035, 0.035].map((x, i) => { const p = new THREE.Group(); p.position.set(x, -0.05, 0.004); add(p, new THREE.CylinderGeometry(0.0125, 0.0125, 0.2 + i * 0.05, 14), brass, 0, -0.1 - i * 0.025, 0, false); chime.add(p); return p; });

  let ringing = 0;
  return {
    clutter: g,
    ring() { ringing = 1; },
    update(dt, t) {
      const now = new Date();
      const s = now.getSeconds() + now.getMilliseconds() / 1000;
      const m = now.getMinutes() + s / 60;
      hands[0].rotation.z = -((now.getHours() % 12) + m / 60) * (Math.PI / 6);
      hands[1].rotation.z = -m * (Math.PI / 30);
      const tick = Math.floor(s) + Math.min(1, (s % 1) * 9); // it jumps, like a cheap clock
      hands[2].rotation.z = -(tick - 1) * (Math.PI / 30);
      ringing *= Math.exp(-dt * 1.7);
      pipes.forEach((p, i) => (p.rotation.z = Math.sin(t * 27 + i * 2) * 0.17 * ringing));
      chime.rotation.z = Math.sin(t * 43) * 0.022 * ringing;
    },
  };
}
