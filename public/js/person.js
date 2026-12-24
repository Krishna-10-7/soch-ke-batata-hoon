// A seller, built from simple shapes. His face is drawn on a canvas every frame and wrapped
// around the front of his head, so he can talk, blink, scheme and sulk.
import * as THREE from "../vendor/three.js";

const FACE = 512;
const HEAD_R = 0.215;

const mat = (color, rough = 0.75, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });

function mesh(geo, material, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16);

export const MOODS = {
  smile: { smile: 0.75, lid: 0.12, brow: 0.12, tilt: 0.1 },
  greedy: { smile: 1, lid: 0.28, brow: 0.3, tilt: -0.35 },
  sly: { smile: 0.55, lid: 0.42, brow: 0.05, tilt: -0.3, look: 0.5 },
  hurt: { smile: -0.65, lid: 0.22, brow: 0.35, tilt: 0.85 },
  shock: { smile: -0.2, lid: -0.15, brow: 0.8, tilt: 0.1, gape: 0.7 },
  flat: { smile: -0.15, lid: 0.35, brow: -0.05, tilt: 0.05 },
};

export function createPerson(look) {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  root.add(hips);
  const skin = mat(look.skin, 0.62);
  const shirt = mat(look.shirt, 0.82);
  const trousers = mat(look.trousers, 0.9);
  const hair = mat(look.hair, 0.55);
  const shoe = mat("#1d1a18", 0.35);
  const b = look.body ?? 1;
  const woman = !!look.lipstick;

  // legs
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.078 * Math.sqrt(b), 0.062, 0.66, 18), trousers, hips, 0.085 * s * Math.sqrt(b), 0.38, 0);
    const f = mesh(new THREE.SphereGeometry(0.075, 20, 14), shoe, hips, 0.09 * s * Math.sqrt(b), 0.04, 0.045);
    f.scale.set(0.82, 0.58, 1.55);
  }

  // body: a lathe whose profile follows the waistline
  const w = (x) => x * b;
  const prof = woman
    ? [[0, 0.44], [w(0.2), 0.44], [w(0.215), 0.56], [w(0.178), 0.74], [w(0.152), 0.88], [w(0.182), 1.04], [w(0.17), 1.14], [0.1, 1.215], [0.062, 1.245], [0, 1.25]]
    : [[0, 0.64], [w(0.165), 0.64], [w(0.192), 0.74], [w(0.196), 0.88], [w(0.19), 1.0], [0.186 * Math.sqrt(b), 1.11], [0.15, 1.19], [0.075, 1.238], [0, 1.245]];
  const torsoGeo = new THREE.LatheGeometry(new THREE.SplineCurve(prof.map((p) => new THREE.Vector2(...p))).getPoints(40), 40);
  const torso = mesh(torsoGeo, shirt, hips);
  torso.scale.z = 0.8;

  if (look.vest) {
    const pts = prof.slice(1, -1).map(([r, y]) => new THREE.Vector2(r * 1.05 + 0.004, y));
    const vest = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(30), 40, 0.2, Math.PI * 2 - 0.4), mat(look.vest, 0.9, { side: THREE.DoubleSide }), hips);
    vest.scale.z = 0.82;
  }
  if (!woman) {
    // belt, collar, buttons
    const belt = mesh(new THREE.TorusGeometry(w(0.178), 0.014, 8, 40), mat("#2a201a", 0.5), hips, 0, 0.665, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.y = 0.82;
    for (const s of [-1, 1]) {
      const c = mesh(new THREE.BoxGeometry(0.075, 0.034, 0.012), shirt, hips, 0.042 * s, 1.216, 0.086);
      c.rotation.set(-0.5, 0.5 * s, -0.55 * s);
    }
  }
  if (look.tie) {
    const s = new THREE.Shape();
    s.moveTo(-0.018, 0); s.lineTo(0.018, 0); s.lineTo(0.034, -0.33); s.lineTo(0, -0.385); s.lineTo(-0.034, -0.33); s.closePath();
    const tie = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }), mat(look.tie, 0.45), hips, 0, 1.17, 0.128);
    tie.rotation.x = -0.09;
    mesh(new THREE.SphereGeometry(0.021, 12, 10), mat(look.tie, 0.45), hips, 0, 1.178, 0.124);
  }
  if (woman) {
    // a badge and a scarf
    mesh(new THREE.BoxGeometry(0.075, 0.04, 0.008), mat("#f4efe2", 0.4), hips, 0.085, 1.05, 0.142);
    const scarf = mesh(new THREE.TorusGeometry(0.085, 0.026, 10, 30), mat("#f2c744", 0.8), hips, 0, 1.212, 0.012);
    scarf.rotation.x = Math.PI / 2 - 0.25;
  }

  // arms
  const arms = [-1, 1].map((s) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * (woman ? 0.172 : 0.18 * Math.sqrt(b) + 0.018), 1.135, 0);
    hips.add(shoulder);
    mesh(capsule(0.052, 0.2), look.vest ? shirt : shirt, shoulder, 0, -0.12, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.25;
    shoulder.add(elbow);
    mesh(capsule(0.043, 0.17), shirt, elbow, 0, -0.1, 0);
    const hand = mesh(new THREE.SphereGeometry(0.048, 18, 14), skin, elbow, 0, -0.245, 0);
    hand.scale.set(0.8, 1.08, 0.62);
    const thumb = mesh(capsule(0.014, 0.03), skin, elbow, -0.034 * s, -0.232, 0.018);
    thumb.rotation.z = 0.6 * s;
    for (let i = 0; i < 3; i++) mesh(capsule(0.0125, 0.034), skin, elbow, (i - 1) * 0.022, -0.294, 0.004);
    return { shoulder, elbow, hand };
  });

  // head
  const neck = new THREE.Group();
  neck.position.set(0, 1.225, 0);
  hips.add(neck);
  mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 18), skin, neck, 0, 0.02, 0);
  const head = new THREE.Group();
  head.position.y = 0.255;
  neck.add(head);
  const skull = mesh(new THREE.SphereGeometry(HEAD_R, 48, 36), skin, head);
  const shape = [0.95, 1.07, 0.96];
  skull.scale.set(...shape);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.044, 16, 14), skin, head, 0.2 * s, -0.012, -0.005);
    ear.scale.set(0.5, 1, 0.78);
  }
  const nose = mesh(new THREE.SphereGeometry(woman ? 0.026 : 0.036, 20, 16), skin, head, 0, -0.03, HEAD_R * 0.97);
  nose.scale.set(0.95, 0.9, 0.9);
  buildHair(look, hair, head, shape);

  // the drawn face
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = FACE;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const patch = new THREE.Mesh(
    new THREE.SphereGeometry(HEAD_R * 1.006, 48, 40, Math.PI / 2 - 0.98, 1.96, Math.PI / 2 - 0.92, 1.84),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, depthWrite: false }),
  );
  patch.scale.set(...shape);
  patch.receiveShadow = true;
  head.add(patch);

  if (look.glasses) {
    const g = new THREE.Group();
    const frame = mat("#2b2421", 0.3);
    for (const s of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(0.056, 0.0055, 10, 36), frame, g, 0.074 * s, 0.026, 0.202);
      ring.rotation.y = 0.33 * s;
      const arm = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 6), frame, g, 0.166 * s, 0.03, 0.1);
      arm.rotation.set(Math.PI / 2, 0, 0.38 * s);
    }
    const bridge = mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.04, 6), frame, g, 0, 0.032, 0.222);
    bridge.rotation.z = Math.PI / 2;
    head.add(g);
  }

  const prop = buildProp(look, arms);
  root.scale.setScalar((look.tall ?? 1) * 1.05);

  // ---- acting -----------------------------------------------------------------------------
  const now = { ...MOODS.smile, look: 0, gape: 0 };
  let want = MOODS.smile;
  let blink = 2;
  let level = 0;
  let drawn = "";
  const pose = { lean: 0, reach: 0, nod: 0, turn: 0, slump: 0, wave: 0 };
  const goal = { ...pose };

  function update(dt, t) {
    const k = 1 - Math.exp(-dt * 9);
    for (const key of ["smile", "lid", "brow", "tilt", "look", "gape"]) now[key] += ((want[key] ?? 0) - now[key]) * k;
    const q = 1 - Math.exp(-dt * 6);
    for (const key in pose) pose[key] += (goal[key] - pose[key]) * q;
    blink -= dt;
    if (blink < -0.13) blink = 1.6 + Math.random() * 3.2;
    const shut = blink < 0 ? 1 : 0;

    const breathe = Math.sin(t * 2.1) * 0.006;
    const chat = level > 0.05 ? 1 : 0;
    hips.position.y = breathe - pose.slump * 0.02;
    hips.rotation.x = pose.lean * 0.34 + pose.slump * 0.1;
    hips.rotation.y = pose.turn;
    head.rotation.x = -pose.lean * 0.2 + pose.slump * 0.32 + Math.sin(t * 7.3) * 0.028 * chat + level * -0.05;
    head.rotation.z = Math.sin(t * 1.3) * 0.022 + pose.nod * 0.16;
    head.rotation.y = Math.sin(t * 0.9) * 0.05 + now.look * 0.16;
    const g = Math.sin(t * 5.1) * 0.13 * chat;
    const [L, R] = arms;
    // right hand of the picture gestures, the other carries the prop
    R.shoulder.rotation.set(-0.25 - pose.reach * 1.05 - g - pose.wave * 2.2, 0, 0.16 + pose.reach * 0.12 + pose.wave * 0.35);
    R.elbow.rotation.set(-0.55 - pose.reach * 0.35 + g * 1.4 + (pose.wave ? Math.sin(t * 11) * 0.4 * pose.wave : 0), 0, 0);
    if (prop.hold === "clutch") {
      L.shoulder.rotation.set(-0.5, 0, -0.1);
      L.elbow.rotation.set(-1.45, 0.25, 0.5);
    } else {
      L.shoulder.rotation.set(-0.06 + Math.sin(t * 1.9) * 0.02, 0, -0.14);
      L.elbow.rotation.set(-0.16, 0, 0);
    }
    prop.update?.(t);
    drawFace(shut);
  }

  function drawFace(shut) {
    const lid = Math.max(shut, now.lid);
    const open = Math.min(1, Math.max(level * 1.5, now.gape));
    const sig = [lid, now.smile, now.brow, now.tilt, now.look, open].map((n) => Math.round(n * 24)).join();
    if (sig === drawn) return;
    drawn = sig;
    paintFace(ctx, look, { lid, smile: now.smile, brow: now.brow + (look.brow ?? 0) * 0.25, tilt: now.tilt, look: now.look, open });
    tex.needsUpdate = true;
  }

  return {
    root,
    update,
    mood: (name) => (want = MOODS[name] ?? MOODS.smile),
    pose: (p) => Object.assign(goal, { lean: 0, reach: 0, nod: 0, turn: 0, slump: 0, wave: 0 }, p),
    /** 0 to 1, from the loudness of his voice */
    talk: (v) => (level += (v - level) * 0.55),
    dispose() {
      root.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) [o.material].flat().forEach((m) => { m.map?.dispose(); m.dispose(); });
      });
    },
  };
}

function buildHair(look, hair, head, shape) {
  const cap = (r, theta, tiltX, y = 0, z = 0) => {
    const m = mesh(new THREE.SphereGeometry(HEAD_R * r, 40, 26, 0, Math.PI * 2, 0, theta), hair, head, 0, y, z);
    m.scale.set(...shape);
    m.rotation.x = tiltX;
    return m;
  };
  const tuft = (x, y, z, sx, sy, sz, rz = 0, r = 0.06) => {
    const m = mesh(new THREE.SphereGeometry(r, 18, 14), hair, head, x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.z = rz;
  };
  if (look.hairStyle === "side") {
    cap(1.05, 1.36, -0.5, 0.012, -0.012);
    tuft(0.055, 0.178, 0.112, 2.0, 0.85, 1.2, -0.26);
    tuft(-0.07, 0.168, 0.118, 1.35, 0.75, 1.1, 0.42);
    for (const s of [-1, 1]) tuft(0.192 * s, 0.045, 0.045, 0.34, 1.15, 0.7);
  } else if (look.hairStyle === "bald") {
    // hair only around the sides and back
    const ring = mesh(new THREE.SphereGeometry(HEAD_R * 1.055, 40, 20, 0, Math.PI * 2, 1.25, 0.72), hair, head, 0, 0.012, -0.03);
    ring.scale.set(shape[0], shape[1], shape[2] * 0.95);
    ring.rotation.x = -0.24;
    for (let i = 0; i < 4; i++) {
      const strand = mesh(new THREE.TorusGeometry(0.17 + i * 0.008, 0.0035, 5, 28, 2.1), hair, head, 0, 0.055, -0.06 + i * 0.03);
      strand.rotation.z = 0.52;
    }
  } else if (look.hairStyle === "bun") {
    cap(1.055, 1.42, -0.56, 0.01, -0.012);
    for (const s of [-1, 1]) {
      const lock = mesh(new THREE.SphereGeometry(0.085, 20, 16), hair, head, 0.098 * s, 0.142, 0.108);
      lock.scale.set(1.25, 0.72, 0.9);
      lock.rotation.z = -0.62 * s;
      tuft(0.196 * s, 0.0, 0.05, 0.3, 1.55, 0.62);
    }
    const bun = mesh(new THREE.SphereGeometry(0.095, 24, 18), hair, head, 0, 0.215, -0.1);
    bun.scale.set(1.08, 0.95, 1);
    const tie = mesh(new THREE.TorusGeometry(0.062, 0.013, 8, 24), mat("#f2c744", 0.6), head, 0, 0.158, -0.088);
    tie.rotation.x = 1.1;
    // a headset, because she has never once stopped calling
    const band = mesh(new THREE.TorusGeometry(0.222, 0.0085, 8, 40, Math.PI), mat("#26282c", 0.35), head, 0, 0.0, 0.0);
    band.scale.y = 1.12;
    const cup = mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 22), mat("#26282c", 0.4), head, 0.215, -0.015, 0.0);
    cup.rotation.z = Math.PI / 2;
    const boom = mesh(new THREE.TorusGeometry(0.15, 0.0045, 6, 24, 1.15), mat("#26282c", 0.35), head, 0.075, -0.03, 0.14);
    boom.rotation.set(1.35, 0.15, -1.18);
    mesh(new THREE.SphereGeometry(0.014, 10, 10), mat("#26282c", 0.6), head, 0.098, -0.118, 0.205);
  } else {
    cap(1.035, 1.12, -0.62, 0.008, -0.014);
    for (const s of [-1, 1]) tuft(0.19 * s, 0.05, 0.0, 0.3, 1.3, 0.95);
  }
}

function buildProp(look, arms) {
  const hold = arms[0].elbow;
  if (look.prop === "folder") {
    const g = new THREE.Group();
    mesh(new THREE.BoxGeometry(0.215, 0.29, 0.022), mat("#24425c", 0.5), g);
    mesh(new THREE.BoxGeometry(0.2, 0.275, 0.01), mat("#f7f4ea", 0.9), g, 0.004, 0.012, 0.015);
    mesh(new THREE.BoxGeometry(0.08, 0.028, 0.012), mat("#c9a24a", 0.3, { metalness: 0.7 }), g, 0, 0.13, 0.02);
    g.position.set(0.05, -0.16, 0.1);
    g.rotation.set(1.25, 0.1, 0.25);
    hold.add(g);
    return { hold: "clutch" };
  }
  if (look.prop === "chart") {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 320;
    const x = c.getContext("2d");
    x.fillStyle = "#fbf8ee"; x.fillRect(0, 0, 256, 320);
    x.fillStyle = "#1f5f8b"; x.font = "bold 30px Mukta, sans-serif"; x.textAlign = "center"; x.fillText("आपका भविष्य", 128, 42);
    const rows = [1, 2, 4, 7];
    rows.forEach((n, i) => {
      for (let j = 0; j < n; j++) {
        const px = 128 + (j - (n - 1) / 2) * 33;
        const py = 86 + i * 58;
        x.fillStyle = i === 0 ? "#c0362c" : "#2f6f63";
        x.beginPath(); x.arc(px, py, 12, 0, 7); x.fill();
        if (i < 3) { x.strokeStyle = "#7a8a90"; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py + 13); x.lineTo(px - 14, py + 44); x.moveTo(px, py + 13); x.lineTo(px + 14, py + 44); x.stroke(); }
      }
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    mesh(new THREE.BoxGeometry(0.27, 0.34, 0.012), [mat("#d8d2c0"), mat("#d8d2c0"), mat("#d8d2c0"), mat("#d8d2c0"), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), mat("#d8d2c0")], g);
    g.position.set(0.08, -0.17, 0.12);
    g.rotation.set(1.25, 0.1, 0.2);
    hold.add(g);
    return { hold: "clutch" };
  }
  if (look.prop === "gift") {
    const g = new THREE.Group();
    const ribbon = mat("#f2c744", 0.45);
    mesh(new THREE.BoxGeometry(0.17, 0.15, 0.17), mat("#2e8f86", 0.5), g);
    mesh(new THREE.BoxGeometry(0.178, 0.156, 0.03), ribbon, g);
    mesh(new THREE.BoxGeometry(0.03, 0.156, 0.178), ribbon, g);
    for (const s of [-1, 1]) {
      const bow = mesh(new THREE.TorusGeometry(0.03, 0.011, 8, 20), ribbon, g, 0.032 * s, 0.098, 0);
      bow.rotation.z = 0.5 * s;
    }
    g.position.set(0.05, -0.22, 0.1);
    g.rotation.set(1.5, 0.0, 0.35);
    hold.add(g);
    return { hold: "clutch" };
  }
  // a cloth bag that arrives empty
  const g = new THREE.Group();
  const cloth = mat("#8a4b3a", 0.95);
  const bag = mesh(new THREE.SphereGeometry(0.1, 22, 18), cloth, g, 0, -0.17, 0);
  bag.scale.set(1.0, 1.25, 0.5);
  const strap = mesh(new THREE.TorusGeometry(0.066, 0.008, 6, 24), cloth, g, 0, -0.035, 0);
  strap.scale.y = 1.25;
  g.position.y = -0.27;
  hold.add(g);
  return { hold: "carry", update: (t) => (g.rotation.z = Math.sin(t * 1.9) * 0.06) };
}

export function paintFace(x, look, f) {
  const S = FACE;
  x.clearRect(0, 0, S, S);
  x.lineCap = x.lineJoin = "round";
  const ink = "#2a1a14";
  const cy = 212;
  const gap = 82;

  // cheeks
  for (const s of [-1, 1]) {
    const g = x.createRadialGradient(256 + s * 128, 318, 4, 256 + s * 128, 318, 52);
    g.addColorStop(0, look.lipstick ? "rgba(206,70,70,.42)" : "rgba(176,66,50,.24)");
    g.addColorStop(1, "rgba(176,66,50,0)");
    x.fillStyle = g;
    x.fillRect(256 + s * 128 - 56, 260, 112, 112);
  }

  // eyes
  for (const s of [-1, 1]) {
    const ex = 256 + s * gap;
    const rx = 40, ry = 44;
    const openness = Math.max(0, Math.min(1.12, 1 - f.lid));
    x.save();
    x.beginPath();
    x.ellipse(ex, cy, rx, ry, 0, 0, 7);
    x.clip();
    x.fillStyle = "#fffdf6";
    x.fillRect(ex - 60, cy - 60, 120, 120);
    const px = ex + f.look * 13;
    const py = cy + 5;
    x.fillStyle = "#3a2115";
    x.beginPath(); x.arc(px, py, 23, 0, 7); x.fill();
    x.fillStyle = "#120a07";
    x.beginPath(); x.arc(px, py, 13, 0, 7); x.fill();
    x.fillStyle = "#fff";
    x.beginPath(); x.arc(px - 8, py - 10, 6.5, 0, 7); x.fill();
    // lids come down from the top and a little from below
    x.fillStyle = shade(look.skin, -0.1);
    const top = cy - ry + 2 * ry * (1 - openness) * 0.92;
    x.beginPath();
    x.moveTo(ex - 60, cy - 70); x.lineTo(ex + 60, cy - 70); x.lineTo(ex + 60, top + s * f.tilt * -9);
    x.quadraticCurveTo(ex, top + 7, ex - 60, top + s * f.tilt * 9);
    x.closePath(); x.fill();
    if (f.smile > 0.5) { x.beginPath(); x.ellipse(ex, cy + ry + 14, 52, 24 * f.smile, 0, 0, 7); x.fill(); }
    x.restore();
    // lash line
    x.strokeStyle = ink;
    x.lineWidth = look.lipstick ? 9 : 6;
    x.beginPath();
    const ty = Math.min(cy + ry * 0.6, top);
    const half = Math.sqrt(Math.max(0, 1 - ((ty - cy) / ry) ** 2)) * rx;
    if (openness < 0.12) { x.moveTo(ex - rx, cy + 12); x.quadraticCurveTo(ex, cy + 26, ex + rx, cy + 12); }
    else if (half < 8) x.arc(ex, cy, rx, Math.PI * 1.12, Math.PI * 1.88);
    else { x.moveTo(ex - half - 3, ty + s * f.tilt * 8); x.quadraticCurveTo(ex, ty + 5, ex + half + 3, ty - s * f.tilt * 8); }
    x.stroke();
    if (look.lipstick) { x.lineWidth = 6; x.beginPath(); x.moveTo(ex + s * 38, cy - 14); x.lineTo(ex + s * 53, cy - 27); x.stroke(); }

    // brows
    x.strokeStyle = look.hairStyle === "bald" ? "#77736f" : look.hair;
    x.lineWidth = look.lipstick ? 9 : 17;
    const by = cy - 66 - f.brow * 24;
    x.beginPath();
    x.moveTo(ex - s * 40, by + 4 - f.tilt * 24);
    x.quadraticCurveTo(ex, by - 13, ex + s * 42, by + 6 + f.tilt * 13);
    x.stroke();
  }

  // mouth
  const my = 366;
  const wide = 56 + f.smile * 16 - f.open * 9;
  const curve = f.smile * 30;
  const drop = 8 + f.open * 58;
  if (f.open > 0.08) {
    const lips = new Path2D();
    lips.moveTo(256 - wide, my - curve * 0.35);
    lips.quadraticCurveTo(256, my + curve * 0.45, 256 + wide, my - curve * 0.35);
    lips.bezierCurveTo(256 + wide * 0.8, my + drop * 1.25 + curve * 0.3, 256 - wide * 0.8, my + drop * 1.25 + curve * 0.3, 256 - wide, my - curve * 0.35);
    lips.closePath();
    x.fillStyle = "#5a1614";
    x.fill(lips);
    x.save();
    x.clip(lips);
    x.fillStyle = "#fffaf0"; x.fillRect(180, my - 32, 152, 32 + curve * 0.2);
    x.fillStyle = "#c4544c"; x.beginPath(); x.ellipse(256, my + drop * 1.05 + 4, 36, 20, 0, 0, 7); x.fill();
    x.restore();
    x.strokeStyle = look.lipstick ? "#b3202a" : shade(look.skin, -0.42);
    x.lineWidth = look.lipstick ? 11 : 5;
    x.stroke(lips);
  } else if (f.smile > 0.6) {
    // a closed-teeth salesman smile
    x.beginPath();
    x.moveTo(256 - wide, my - curve * 0.5);
    x.quadraticCurveTo(256, my + curve * 0.6, 256 + wide, my - curve * 0.5);
    x.quadraticCurveTo(256, my + curve * 1.9, 256 - wide, my - curve * 0.5);
    x.closePath();
    x.fillStyle = "#fffaf0"; x.fill();
    x.strokeStyle = look.lipstick ? "#b3202a" : ink; x.lineWidth = look.lipstick ? 10 : 6; x.stroke();
  } else {
    x.strokeStyle = look.lipstick ? "#b3202a" : ink;
    x.lineWidth = look.lipstick ? 12 : 8;
    x.beginPath();
    x.moveTo(256 - wide * 0.8, my - curve * 0.4);
    x.quadraticCurveTo(256, my + curve, 256 + wide * 0.8, my - curve * 0.4);
    x.stroke();
  }

  if (look.moustache) {
    x.fillStyle = look.hairStyle === "bald" ? "#8d8a86" : look.hair;
    const lift = f.open * -7;
    x.beginPath();
    x.moveTo(256, 318 + lift);
    x.bezierCurveTo(300, 304 + lift, 338, 326 + lift, 352, 348 + lift - f.smile * 10);
    x.bezierCurveTo(322, 354 + lift, 286, 352 + lift, 256, 340 + lift);
    x.bezierCurveTo(226, 352 + lift, 190, 354 + lift, 160, 348 + lift - f.smile * 10);
    x.bezierCurveTo(174, 326 + lift, 212, 304 + lift, 256, 318 + lift);
    x.fill();
  }
}

export function shade(hex, by) {
  const c = new THREE.Color(hex);
  const h = {};
  c.getHSL(h);
  c.setHSL(h.h, h.s, Math.min(1, Math.max(0, h.l * (1 + by))));
  return "#" + c.getHexString();
}
