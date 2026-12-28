// The room: one front door, a stool with your savings on it, and whoever is outside.
import * as THREE from "../vendor/three.js";
import { createPerson, loadFace, soft } from "./person.js";
import { belongings, canvasTexture, contact, landing, morning, reflections, rnd, std } from "./decor.js";
import { Spring, ease, ramp } from "./rig.js";

const DOOR_W = 1.02;
const DOOR_H = 2.08;
const WIDE = 1.62; // radians when fully open
const NOTES_PER_BUNDLE = 5000;
const EXPOSURE = 1.06;

const brass = (env) => new THREE.MeshStandardMaterial({ color: "#c79a3e", roughness: 0.26, metalness: 0.88, envMap: env, envMapIntensity: 1.15 });

/** What is written on things, until somebody picks another language. */
const SIGNS = { mat: "स्वागत", bank: "चमक बैंक", motto: "आपका पैसा, हमारा प्यार", home: "हाँजी निवास", homeEn: "HAANJI NIWAS", away: "सेल्समैन कृपया घंटी न बजाएँ", awayEn: "Salesmen, please do not ring", loud: "'Rozha One', serif", body: "Mukta, sans-serif", locale: "en-IN" };

// One baked grain tile for every wooden surface. The tint belongs to the
// material. Keep the plain finish if the optional texture never arrives.
function finishes() {
  const tile = canvasTexture(1, 1, (x) => { x.fillStyle = "#ccc"; x.fillRect(0, 0, 1, 1); }, [1, 1]);
  const panel = canvasTexture(512, 1024, drawPanel);
  function drawPanel(x, w, h, image) {
    if (image) x.drawImage(image, 0, 0, w, h);
    else { x.fillStyle = "#ccc"; x.fillRect(0, 0, w, h); }
    // Ambient darkening underneath the garland and frame.
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#001321c9");
    g.addColorStop(0.21, "#00132100");
    g.addColorStop(0.8, "#00132112");
    g.addColorStop(1, "#00132163");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    for (const edge of [0, w]) {
      const fade = x.createLinearGradient(edge, 0, edge === 0 ? 65 : w - 65, 0);
      fade.addColorStop(0, "#001321aa");
      fade.addColorStop(1, "#00132100");
      x.fillStyle = fade;
      x.fillRect(0, 0, w, h);
    }
    // Paint short worn spots where the brass and edges get handled.
    const noise = rnd(712);
    for (let i = 0; i < 130; i++) {
      const edge = i % 2 ? w - 1 : 0;
      x.fillStyle = noise() > .5 ? "#ffe5ab60" : "#27180f68";
      x.fillRect(edge + (noise() - .5) * 7, h * noise(), 1 + noise() * 2, 1 + noise() * 15);
    }
  }
  const network = navigator.connection;
  if (!network?.saveData && !["slow-2g", "2g", "3g"].includes(network?.effectiveType)) {
    const grain = new Image();
    grain.onload = () => {
      tile.dispose();
      tile.image = grain;
      tile.needsUpdate = true;
      drawPanel(panel.image.getContext("2d"), panel.image.width, panel.image.height, grain);
      panel.needsUpdate = true;
    };
    grain.src = "/img/grain.webp";
  }
  return { tile, panel };
}

// Folded leaves with a raised centre vein. Shared by the toran and the pot.
function leafGeometry() {
  const shape = new THREE.PlaneGeometry(1, 1, 4, 12);
  const p = shape.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const t = .5 - p.getY(i);
    const x = p.getX(i) * 2;
    const taper = .02 + Math.pow(Math.sin(Math.PI * t), .72);
    p.setXYZ(i, x * taper, -t, (.24 * (1 - Math.abs(x)) - .29 * Math.sin(t * 5)) * taper);
    const light = (.55 + .45 * t) * (x === 0 ? 1.3 : x > 0 ? 1.05 : .68);
    colors.push(light, light, light * .82);
  }
  shape.setAttribute("color", new THREE.BufferAttribute(new Float32Array(colors), 3));
  shape.computeVertexNormals();
  return shape;
}

export function createScene(canvas, { onSlam, onCreak, onKnock } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const compact = matchMedia("(max-width: 860px)").matches || navigator.connection?.saveData;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#dfe9ee");
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
  const env = reflections(renderer);

  const box = (w, h, d, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const round = (w, h, d, r, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(soft(w, h, d, r), m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  // ---- light: a warm room, and a bright morning waiting outside ------------------------------
  scene.add(new THREE.HemisphereLight("#eaf3f5", "#5b6a5e", 0.95));
  const lamp = new THREE.PointLight("#ffe3ae", 8.5, 9, 1.7);
  lamp.position.set(1.45, 2.25, 1.65);
  scene.add(lamp);
  const fill = new THREE.DirectionalLight("#fff3df", 0.95);
  fill.position.set(-2.6, 2.6, 3.2);
  scene.add(fill);
  const sun = new THREE.DirectionalLight("#fff0cf", 5.2);
  sun.position.set(1.7, 3.3, -3.4);
  sun.target.position.set(-0.15, 0.1, 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 512 : 1024);
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 2.8, bottom: -2.6, near: 0.5, far: 11 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  // ---- the room ---------------------------------------------------------------------------------
  // Gathered cotton drape. The pleats are geometry, with the top edge pinned.
  const textile = canvasTexture(256, 512, (x, w, h) => {
    x.fillStyle = "#ac472c"; x.fillRect(0, 0, w, h);
    x.fillStyle = "#f5b766";
    for (const edge of [6, 13, w-16, w-9]) x.fillRect(edge, 0, 3, h);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) {
      x.save(); x.translate(34 + j * 55 + (i%2)*15, i * 60 + 17);
      x.rotate(Math.PI / 4); x.fillRect(-4, -4, 8, 8); x.restore();
    }
    x.fillRect(0, h-22, w, 9);
  });
  const cotton = new THREE.PlaneGeometry(.68, 2.56, 48, 10);
  const cloth = cotton.attributes.position;
  for (let i = 0; i < cloth.count; i++) {
    const y = cloth.getY(i), u = cloth.getX(i);
    const cinch = Math.exp(-((y + .18) ** 2) * 6);
    cloth.setXYZ(i, u * (1 - .61 * cinch) + .12 * cinch, y,
      (.054 - .028 * cinch) * Math.cos(47 * u) + .018 * Math.sin(14*u));
  }
  cotton.translate(0, -1.28, 0);
  cotton.computeVertexNormals();
  const curtain = new THREE.Mesh(cotton, std("#fff6ed", .97, { map: textile, side: THREE.DoubleSide }));
  curtain.position.set(1.33, 2.65, .18);
  scene.add(curtain);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: canvasTexture(128, 128, x => {
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "#ffc66f"); g.addColorStop(1, "#ffab2800");
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  pool.scale.set(.82, .74, 1);
  const wallTex = canvasTexture(1024, 1024, (x, w, h) => {
    const r = rnd(7);
    // Bake the window light into plaster so it costs no extra draw calls.
    const plaster = x.createLinearGradient(0, 0, w, 0);
    plaster.addColorStop(0, "#0b2828");
    plaster.addColorStop(0.48, "#20534f");
    plaster.addColorStop(0.7, "#356158");
    plaster.addColorStop(1, "#103431");
    x.fillStyle = plaster;
    x.fillRect(0, 0, w, h);
    x.save();
    x.translate(w * 0.65, h * 0.52);
    x.scale(w / 6, h / 3.4);
    x.transform(1, -0.78, 0, 1, 0, 0);
    x.filter = "blur(9px)";
    x.fillStyle = "#ffb55765";
    for (let i = 0; i < 3; i++) x.fillRect(-0.3, i * 0.31, 1.3, 0.21);
    x.restore();
    x.shadowColor = "#06110dec";
    x.shadowBlur = 24;
    x.shadowOffsetX = -9;
    x.shadowOffsetY = 14;
    x.fillStyle = "#102928";
    x.fillRect(w * .4, h * .35, w * .2, h * .65);
    const grain = x.getImageData(0, 0, w, h);
    for (let i = 0; i < grain.data.length; i += 4) {
      const v = (r() - 0.5) * 18;
      for (let j = i; j < i + 3; j++) grain.data[j] += v;
    }
    x.putImageData(grain, 0, 0);
  }, [1 / 6, 1 / 3.4]);
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-9, 0); wallShape.lineTo(9, 0); wallShape.lineTo(9, 3.4); wallShape.lineTo(-9, 3.4); wallShape.closePath();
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
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.3, envMap: env, envMapIntensity: 0.35 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 2.8);
  floor.receiveShadow = true;
  scene.add(floor);
  // skirting on both sides of the doorway, and a stone sill in it
  for (const s of [-1, 1]) round(5.38, 0.11, 0.024, 0.008, std("#1b4f45", 0.45), s * 3.3, 0.055, 0.012).castShadow = false;
  box(DOOR_W + 0.04, 0.012, 0.24, std("#8f8a7d", 0.5), 0, 0.0, -0.1);

  // frame, with a moulding on both faces
  const { tile, panel } = finishes();
  const wood = std("#995031", 0.56, { map: tile });
  const trim = std("#804124", 0.5, { map: tile });
  for (const s of [-1, 1]) {
    round(0.085, DOOR_H + 0.08, 0.27, 0.012, wood, s * (hw + 0.03), DOOR_H / 2 + 0.02, -0.095);
    for (const z of [0.045, -0.235]) round(0.05, DOOR_H + 0.12, 0.02, 0.008, trim, s * (hw + 0.062), DOOR_H / 2 + 0.03, z);
  }
  round(DOOR_W + 0.27, 0.095, 0.27, 0.014, wood, 0, DOOR_H + 0.065, -0.095);

  // ---- outside ---------------------------------------------------------------------------------------
  const outside = new THREE.Group();
  scene.add(outside);
  const weather = morning(outside);
  const porch = landing(outside, { frameX: hw + 0.04 });
  // the doormat says welcome, which is the whole problem
  const matTop = new THREE.MeshStandardMaterial({ roughness: 1 });
  const jute = std("#6d3a2a");
  const mat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.02, 0.44), [jute, jute, matTop, jute, jute, jute]);
  mat.position.set(0.02, 0.008, -0.5);
  mat.receiveShadow = true;
  outside.add(mat);

  // ---- the door ----------------------------------------------------------------------------------------
  const hinge = new THREE.Group();
  hinge.position.set(-DOOR_W / 2, 0, -0.02);
  scene.add(hinge);
  const gloss = { roughness: 0.5, envMap: env, envMapIntensity: 0.24 };
  const blue = std("#1684c2", 0.5, { map: panel, ...gloss });
  const field = std("#1775af", 0.5, { map: tile, ...gloss });
  const groove = std("#092c48", 0.6);
  box(DOOR_W, DOOR_H, 0.045, blue, DOOR_W / 2, DOOR_H / 2 + 0.008, 0, hinge);
  for (const f of [1, -1]) {
    for (const [px, py, pw, ph] of [[0.28, 1.58, 0.35, 0.72], [0.74, 1.58, 0.35, 0.72], [0.28, 0.6, 0.35, 0.86], [0.74, 0.6, 0.35, 0.86]]) {
      box(pw, ph, 0.004, groove, px, py, f * 0.0235, hinge).castShadow = false;
      round(pw - 0.062, ph - 0.062, 0.034, 0.018, field, px, py, f * 0.021, hinge);
      // a bead of moulding round each panel
      for (const s of [-1, 1]) {
        round(pw + 0.018, 0.02, 0.022, 0.008, field, px, py + (s * ph) / 2, f * 0.026, hinge);
        round(0.02, ph + 0.018, 0.022, 0.008, field, px + (s * pw) / 2, py, f * 0.026, hinge);
      }
    }
  }
  const metal = brass(env);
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
  const eyeOut = eye.clone();
  eyeOut.position.z = -0.032;
  hinge.add(eyeOut);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.0125, 18), new THREE.MeshStandardMaterial({ color: "#0c1418", roughness: 0.05, emissive: "#d9edf5", emissiveIntensity: 0.25 }));
  glass.position.set(DOOR_W / 2, 1.52, 0.0435);
  hinge.add(glass);
  const glassOut = glass.clone();
  glassOut.position.z = -0.0435;
  glassOut.rotation.y = Math.PI;
  hinge.add(glassOut);

  // on the outside, a pull handle and a notice that has never worked
  const pull = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.011, 10, 24, Math.PI), metal);
  pull.position.set(DOOR_W - 0.1, 1.0, -0.03);
  pull.rotation.set(0, Math.PI / 2, -Math.PI / 2);
  hinge.add(pull);
  const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.7 }));
  notice.position.set(DOOR_W / 2, 1.3, -0.041);
  notice.rotation.set(0, Math.PI, 0.025);
  hinge.add(notice);

  // mango leaves and yellow flowers over the frame
  const toran = new THREE.Group();
  toran.position.set(0, DOOR_H + 0.09, 0.055);
  scene.add(toran);
  const leafGeo = leafGeometry();
  const foliage = ["#94b834", "#569131"].map((color) => std(color, 0.58, { side: THREE.DoubleSide, vertexColors: true }));
  const swing = [];
  // Three scallops. Hundreds of petals share one geometry and one draw call.
  const sag = (u) => -0.105 * Math.abs(Math.sin(u * Math.PI * 3));
  const petalsPerBloom = 22;
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), std("#fff", 0.94), 25 * petalsPerBloom);
  const petal = new THREE.Object3D();
  const random = rnd(82);
  const orange = ["#e3540a", "#ff9416", "#ffaf16", "#ff7305"].map((c) => new THREE.Color(c));
  for (let i = 0; i < 25; i++) {
    const u = i / 24;
    const px = (u - 0.5) * (DOOR_W + 0.2);
    const y = sag(u);
    if (i % 2 === 0) {
      const leaf = new THREE.Mesh(leafGeo, foliage[i % 4 ? 0 : 1]);
      leaf.position.set(px, y, 0.012);
      leaf.scale.set(0.037, 0.16 + random() * 0.085, 0.06);
      toran.add(leaf);
      swing.push(leaf);
    }
    for (let j = 0; j < petalsPerBloom; j++) {
      const n = i * petalsPerBloom + j;
      const angle = n * 2.4;
      const radius = Math.sqrt(j / petalsPerBloom) * 0.043;
      petal.position.set(px + radius * Math.cos(angle), y + radius * Math.sin(angle), 0.079 - radius * 0.72);
      petal.rotation.set(random() * .9, random() * .8, angle);
      petal.scale.set(0.015 + random() * 0.006, 0.009, 0.019);
      petal.updateMatrix();
      flowers.setMatrixAt(n, petal.matrix);
      flowers.setColorAt(n, orange[Math.floor(random() * orange.length)]);
    }
  }
  toran.add(flowers);

  // switchboard, calendar, slippers
  round(0.17, 0.23, 0.018, 0.01, std("#efeadb", 0.4), 0.93, 1.4, 0.012).castShadow = false;
  for (let i = 0; i < 4; i++) round(0.03, 0.055, 0.016, 0.005, std(i === 1 ? "#d9d2be" : "#fbf8ef", 0.35), 0.895 + (i % 2) * 0.066, 1.445 - (i >> 1) * 0.09, 0.024).rotation.x = i === 1 ? 0.18 : -0.18;
  const cal = new THREE.Group();
  cal.position.set(-0.98, 1.97, 0.014);
  scene.add(cal);
  const page = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.6, 1, 6), new THREE.MeshStandardMaterial({ roughness: 0.85 }));
  page.position.y = -0.31;
  page.castShadow = page.receiveShadow = true;
  cal.add(page);
  box(0.43, 0.016, 0.012, std("#2b3440", 0.4), 0, -0.008, 0.002, cal);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), metal);
  nail.position.y = 0.035;
  cal.add(nail);

  /** Everything written in the room, in the language the sellers are speaking. */
  function signs(words = {}) {
    const s = { ...SIGNS, ...words };
    const put = (material, tex) => { material.map?.dispose(); material.map = tex; material.needsUpdate = true; };
    const fit = (x, text, size, weight, family, max) => { do { x.font = `${weight} ${size}px ${family}`; size -= 2; } while (size > 12 && x.measureText(text).width > max); };
    put(matTop, canvasTexture(512, 272, (x, w, h) => {
      x.fillStyle = "#8a4632"; x.fillRect(0, 0, w, h);
      const r = rnd(5);
      for (let i = 0; i < 2600; i++) { x.fillStyle = r() > 0.5 ? "rgba(255,220,180,.10)" : "rgba(30,10,0,.14)"; x.fillRect(r() * w, r() * h, 2, 7); }
      x.strokeStyle = "#ecd9a8"; x.lineWidth = 7; x.strokeRect(20, 20, w - 40, h - 40);
      x.fillStyle = "#ecd9a8"; x.textAlign = "center"; x.textBaseline = "middle"; fit(x, s.mat, 118, s.loudWeight ?? 400, s.loud, w - 90); x.fillText(s.mat, w / 2, h / 2 + 8);
    }));
    put(page.material, canvasTexture(420, 600, (x, w, h) => {
      x.fillStyle = "#fbf8ee"; x.fillRect(0, 0, w, h);
      x.fillStyle = "#c5322b"; x.fillRect(0, 0, w, 196);
      x.fillStyle = "#fff8e6"; x.textAlign = "center"; fit(x, s.bank, 74, s.loudWeight ?? 400, s.loud, w - 50); x.fillText(s.bank, w / 2, 92);
      fit(x, s.motto, 27, 600, s.body, w - 40); x.fillText(s.motto, w / 2, 146);
      const now = new Date();
      x.fillStyle = "#1d2b33"; const month = now.toLocaleDateString(s.locale, { month: "long" }).toUpperCase(); fit(x, month, 38, 800, s.body, w - 60);
      x.fillText(month, w / 2, 246);
      const first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
      const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      x.font = "600 29px Mukta, sans-serif";
      for (let d = 1; d <= days; d++) {
        const k = first + d - 1, cx = 42 + (k % 7) * 56, cyy = 306 + ((k / 7) | 0) * 52;
        if (d === now.getDate()) { x.strokeStyle = "#c5322b"; x.lineWidth = 4; x.beginPath(); x.arc(cx, cyy - 9, 24, 0, 7); x.stroke(); }
        x.fillStyle = k % 7 === 0 ? "#c5322b" : "#1d2b33"; x.fillText(d, cx, cyy);
      }
    }));
    put(porch.plateFace.material, canvasTexture(384, 204, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#4a3323"); g.addColorStop(1, "#33221a");
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.strokeStyle = "#d8b25c"; x.lineWidth = 4; x.strokeRect(12, 12, w - 24, h - 24);
      x.fillStyle = "#f0d48c"; x.textAlign = "center"; x.textBaseline = "middle"; fit(x, s.home, 66, s.loudWeight ?? 400, s.loud, w - 60); x.fillText(s.home, w / 2, s.homeEn ? 82 : h / 2 + 4);
      if (s.homeEn) { x.font = "600 25px Mukta, sans-serif"; x.fillText(s.homeEn, w / 2, 146); }
    }));
    put(notice.material, canvasTexture(512, 222, (x, w, h) => {
      x.fillStyle = "#fbf6e6"; x.fillRect(0, 0, w, h);
      x.strokeStyle = "#b92c26"; x.lineWidth = 9; x.strokeRect(12, 12, w - 24, h - 24);
      x.fillStyle = "#b92c26"; x.textAlign = "center"; x.textBaseline = "middle"; fit(x, s.away, 48, 600, s.body, w - 60); x.fillText(s.away, w / 2, s.awayEn ? 86 : h / 2 + 4);
      if (s.awayEn) { x.fillStyle = "#3b4a50"; fit(x, s.awayEn, 29, 600, s.body, w - 60); x.fillText(s.awayEn, w / 2, 150); }
    }));
  }
  signs();
  const sole = std("#2f4c5e", 0.7);
  const strap = std("#1c2a33", 0.6);
  const slippers = new THREE.Group();
  scene.add(slippers);
  for (const [sx, sz, ry] of [[-0.86, 0.36, 0.22], [-0.7, 0.43, -0.1]]) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.14, 6, 14), sole);
    s.rotation.x = Math.PI / 2; s.scale.set(1, 1, 0.24); s.position.y = 0.014; s.castShadow = true; g.add(s);
    for (const k of [-1, 1]) { const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.075, 4, 8), strap); v.position.set(0.021 * k, 0.034, -0.02); v.rotation.set(Math.PI / 2 - 0.25, 0, 0.42 * k); g.add(v); }
    g.position.set(sx, 0, sz); g.rotation.y = ry; slippers.add(g);
  }

  const things = belongings(scene, env);

  // Keep the same opening angle, cash and camera for all exercises. Build just
  // one set per visited place and reuse it across languages, retries and resizes.
  let place = "door";
  const sets = new Map();
  const palettes = {
    door: ["#1684c2", "#1775af", "#ffffff", "#000000", "#ffe3ae"],
    bank: ["#164c7f", "#124274", "#98caff", "#173452", "#e1f5ff"],
    family: ["#91401e", "#b95b28", "#ffbc63", "#6a3124", "#ffd394"],
    shop: ["#553698", "#6440ab", "#c697ff", "#321f57", "#eee1ff"],
  };
  function buildSet(name) {
    const group = new THREE.Group();
    scene.add(group);
    const timber = std("#703b28", .62, { map: tile });
    const gold = std("#ffbb46", .48);
    const navy = std("#102d48");
    const paper = std("#ffefc9");
    const panelArt = (w, h, x, y, z, paint) => {
      const map = canvasTexture(512, Math.round(512*h/w), paint);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
      face.position.set(x, y, z);
      group.add(face);
    };
    if (name === "family") {
      const red = std("#ab283e", .88), coral = std("#ed6044");
      box(1.31,.17,.62,timber,-1.36,.17,.35,group);
      round(1.36,.75,.22,.085,red,-1.36,.53,.16,group);
      for (const x of [-1.64,-1.09]) round(.54,.17,.55,.065,coral,x,.34,.43,group);
      for (const x of [-1.99,-.73]) round(.15,.43,.7,.06,red,x,.39,.39,group);
      round(.35,.34,.16,.055,gold,-1,.58,.37,group).rotation.set(-.28,.1,-.2);
      // Framed sunset over the Western Ghats.
      box(.79,.56,.05,timber,-1.11,1.55,.031,group);
      panelArt(.73,.50,-1.11,1.55,.058,(c,w,h) => {
        c.fillStyle="#ffcc78"; c.fillRect(0,0,w,h);
        c.fillStyle="#ff6126"; c.beginPath(); c.arc(337,112,57,0,Math.PI*2); c.fill();
        for (const [i,colour] of ["#c7603d","#4d8872","#144d50"].entries()) {
          c.fillStyle=colour; c.beginPath(); c.moveTo(0,h);
          for(let x=0;x<=w;x+=4) c.lineTo(x,159+i*65+46*Math.sin(x/83+i*2));
          c.lineTo(w,h); c.fill();
        }
      });
      box(.025,1.27,.025,metal,1.28,.64,.36,group);
      box(.31,.035,.29,timber,1.28,.025,.36,group);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(.14,.24,.34,20), std("#ffd06a", .8, { emissive:"#9c531b" }));
      shade.position.set(1.28,1.29,.36);
      group.add(shade);
      return group;
    }

    const bank = name === "bank";
    const brand = bank ? navy : std("#582693");
    const edge = bank ? gold : std("#54fee8", .4, { emissive: "#075e59" });
    box(1.34,.81,.48,brand,-1.36,.415,.255,group);
    round(1.39,.065,.56,.025,bank ? timber : paper,-1.36,.855,.29,group);
    for (const y of [.14,.76]) box(1.34,.024,.012,edge,-1.36,y,.5,group);
    box(1.42,.18,.072,edge,0,2.295,.065,group);
    panelArt(1.39,.16,0,2.295,.104,(c,w,h) => {
      c.fillStyle = bank ? "#11315b" : "#431976"; c.fillRect(0,0,w,h);
      c.textAlign="center"; c.textBaseline="middle"; c.fillStyle=bank ? "#ffda8a" : "#87ffed";
      c.font="bold 49px sans-serif"; c.fillText(bank ? "CHAMAK BANK" : "MOBILE • EMI",w/2,h/2+2);
    });
    if (bank) {
      // Counter number and the queue of application files.
      box(.4,.5,.045,gold,-1.04,1.61,.035,group);
      panelArt(.37,.47,-1.04,1.61,.06,(c,w,h) => {
        c.fillStyle="#132c4a"; c.fillRect(0,0,w,h);
        c.textAlign="center"; c.fillStyle="#ffe19f"; c.font="bold 104px sans-serif";
        c.fillText("TOKEN",w/2,159); c.font="bold 290px sans-serif"; c.fillText("07",w/2,495);
      });
      for (let i=0;i<4;i++) {
        const x = -1.36 + i*.09;
        box(.08,.36,.23,i%2 ? navy : std("#259289"),x,1.066,.19,group);
        box(.055,.11,.012,paper,x,1.12,.31,group);
      }
      box(.28,.036,.21,paper,-.932,.907,.407,group).rotation.y = .2;
      box(.154,.014,.015,navy,-.93,.935,.4,group).rotation.y = -.4;
    } else {
      for (const y of [.89,1.37,1.81]) {
        if (y>1) box(1.2,.035,.23,edge,-1.32,y-.02,.122,group);
        for (let i=0;i<4;i++) {
          const x=-.86-i*.26, z=y>1 ? .13 : .38;
          const screen=std(["#ff5b58","#28c6c4","#ffbe3f","#9386ff"][(i+Math.floor(4*y))%4]);
          round(.156,.29,.033,.013,navy,x,y+.145,z,group);
          round(.14,.264,.01,.004,screen,x,y+.145,z+.02,group);
          box(.052,.012,.01,navy,x,y+.266,z+.026,group);
        }
      }
    }
    return group;
  }
  function setting(next) {
    if (next === place) return;
    if (next !== "door" && !sets.has(next)) sets.set(next, buildSet(next));
    for (const [name, group] of sets) group.visible = name === next;
    place = next;
    const [base, inset, tint, glow, light] = palettes[place];
    blue.color.set(base);
    field.color.set(inset);
    wall.material[0].color.set(tint);
    wall.material[0].emissive.set(glow);
    lamp.color.set(light);
    toran.visible = place === "door" || place === "family";
  }
  // A pot at the bright edge of the room. One instanced canopy, one pot.
  const clay = std("#d96733", 0.84, { map: tile });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.135, 0.33, 32), clay);
  const rimmed = new THREE.Mesh(new THREE.TorusGeometry(.189, .017, 10, 32), clay);
  rimmed.rotation.x = Math.PI / 2;
  rimmed.position.y = .16;
  pot.add(rimmed);
  const banding = std("#ffd594");
  for (const y of [.02, .05]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.163 + y / 6, .004, 6, 32), banding);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    pot.add(ring);
  }
  pot.position.set(1.26, 0.16, 0.22);
  scene.add(pot);
  const potShadow = contact(scene, 0.6, 0.55, 1.32, 0.22);
  const canopy = new THREE.InstancedMesh(leafGeo, foliage[0], 22);
  const blade = new THREE.Object3D();
  for (let i = 0; i < canopy.count; i++) {
    const angle = i * 2.4;
    const length = 0.5 + random() * 0.47;
    blade.rotation.set(0, angle, Math.PI - 0.1 - (i / canopy.count) * 1.15, "YXZ");
    blade.scale.set(0.066 + random() * 0.065, length, 0.32);
    blade.updateMatrix();
    canopy.setMatrixAt(i, blade.matrix);
    canopy.setColorAt(i, new THREE.Color(i % 3 ? "#88bd86" : "#f0ff96"));
  }
  canopy.position.set(1.26, 0.29, 0.22);
  scene.add(canopy);

  // ---- your savings --------------------------------------------------------------------------------------------
  const stool = new THREE.Group();
  pool.position.set(0, .62, -.16);
  stool.add(pool);
  scene.add(stool);
  const teak = std("#aa6039", 0.5, { map: tile });
  contact(stool, 0.78, 0.78, 0, 0);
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
  // An atlas puts all six sides of a cash bundle in one draw call.
  const stackMap = canvasTexture(320, 208, (x, w) => {
    x.drawImage(noteTex.image, 0, 0);
    for (let i = 140; i < 208; i += 2) {
      x.fillStyle = i % 4 ? "#c5c8a4" : "#959e80";
      x.fillRect(0, i, w, 2);
    }
    const shade = x.createLinearGradient(0, 140, 0, 208);
    shade.addColorStop(0, "#26180426"); shade.addColorStop(.6, "#42240900"); shade.addColorStop(1, "#35180065");
    x.fillStyle = shade;
    x.fillRect(0, 140, w, 68);
  });
  const stack = new THREE.BoxGeometry(.2, .034, .09);
  const uv = stack.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const topOrBottom = i >= 8 && i < 16;
    uv.setY(i, topOrBottom ? (70 + 136 * uv.getY(i)) / 208 : (2 + 64 * uv.getY(i)) / 208);
  }
  const paper = std("#fff", .9, { map: stackMap });
  const band = std("#fff4d2", 0.8);
  const bundles = [];
  const rl = rnd(12);
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const stackMesh = new THREE.Mesh(stack, paper);
    stackMesh.castShadow = stackMesh.receiveShadow = true;
    g.add(stackMesh);
    box(0.034, 0.036, 0.0925, band, 0, 0, 0, g);
    const col = i % 2, row = i >> 1;
    g.position.set(col ? 0.012 : -0.008, 0.56 + row * 0.0365, col ? 0.056 : -0.05);
    g.rotation.y = -0.36 + (rl() - 0.5) * 0.28;
    g.userData.home = g.position.clone();
    stool.add(g);
    bundles.push(g);
  }
  const underCash = contact(stool, .51, .39, -.012, 0);
  underCash.position.y = .541;
  const NOTE_MAX = 100;
  const noteShape = new THREE.PlaneGeometry(0.15, 0.066, 6, 1);
  for (let i = 0, p = noteShape.attributes.position; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 0.15 + 0.5) * Math.PI) * 0.018);
  noteShape.computeVertexNormals();
  const notes = new THREE.InstancedMesh(noteShape, new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.85, side: THREE.DoubleSide }), NOTE_MAX);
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

  // ---- small things in the air: dust in the light, dust off the frame, petals off the toran ------------------------------
  const moteCount = 80;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = Array.from({ length: moteCount }, () => Math.random());
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const dot = canvasTexture(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, "rgba(255,250,235,1)"); g.addColorStop(1, "rgba(255,250,235,0)"); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: dot, size: 0.022, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  motes.frustumCulled = false;
  scene.add(motes);

  const swarm = (count, geo, material) => {
    const m = new THREE.InstancedMesh(geo, material, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.visible = false;
    for (let i = 0; i < count; i++) m.setMatrixAt(i, HIDE);
    scene.add(m);
    return { mesh: m, bits: [] };
  };
  const puffTex = canvasTexture(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, "rgba(240,234,218,.8)"); g.addColorStop(1, "rgba(240,234,218,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const puffs = swarm(30, new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0.6 }));
  const petalShape = new THREE.CircleGeometry(0.02, 8);
  petalShape.scale(1, 1.5, 1);
  const petals = swarm(90, petalShape, new THREE.MeshStandardMaterial({ color: "#f2bb32", roughness: 0.8, side: THREE.DoubleSide }));
  function puff(hit) {
    if (calm) return;
    puffs.bits = Array.from({ length: 30 }, (_, i) => {
      const u = i / 30, edge = i % 3;
      const x = edge === 0 ? hw + 0.04 : edge === 1 ? -hw - 0.04 : (u - 0.5) * DOOR_W;
      const y = edge === 2 ? DOOR_H + 0.08 : 0.2 + Math.random() * 1.8;
      return { x, y, z: 0.1, vx: edge === 0 ? 0.5 : edge === 1 ? -0.5 : (Math.random() - 0.5) * 0.4, vy: 0.15 + Math.random() * 0.2, vz: 0.3 + Math.random() * 0.5, life: 0, span: 0.6 + Math.random() * 0.5, size: hit * (0.6 + Math.random()) };
    });
    puffs.mesh.visible = true;
  }
  function shower() {
    if (calm) return;
    petals.bits = Array.from({ length: 90 }, () => ({ x: (Math.random() - 0.5) * 1.5, y: DOOR_H + 0.05 + Math.random() * 0.12, z: 0.08 + Math.random() * 0.12, vx: (Math.random() - 0.5) * 0.7, vy: 0.5 + Math.random() * 0.8, vz: 0.35 + Math.random() * 0.8, life: -Math.random() * 1.1, span: 3.4 + Math.random(), size: 0.8 + Math.random() * 0.7, seed: Math.random() * 9 }));
    petals.mesh.visible = true;
  }
  function air(dt, t) {
    for (let i = 0; i < moteCount; i++) {
      const s = moteSeed[i];
      motePos[i * 3] = -0.9 + ((s * 7.13) % 1) * 2.0 + Math.sin(t * 0.23 + s * 40) * 0.16;
      motePos[i * 3 + 1] = 0.25 + (((s * 3.7) % 1) * 1.9 + t * 0.018 * (0.4 + s)) % 1.95;
      motePos[i * 3 + 2] = 0.2 + ((s * 5.3) % 1) * 1.7 + Math.cos(t * 0.19 + s * 30) * 0.14;
    }
    moteGeo.attributes.position.needsUpdate = true;
    motes.material.opacity = (idle ? .32 : .12) + Math.min(0.5, door.angle * 0.5);
    if (puffs.mesh.visible) {
      let alive = 0;
      puffs.bits.forEach((b, i) => {
        b.life += dt;
        const k = Math.min(1, b.life / b.span);
        if (k < 1) alive++;
        const drag = 1 - Math.exp(-b.life * 4);
        dummy.position.set(b.x + (b.vx * drag) / 4, b.y + (b.vy * drag) / 4, b.z + (b.vz * drag) / 4);
        dummy.rotation.set(0, 0, i);
        dummy.scale.setScalar(Math.max(0.0001, b.size * (0.4 + k * 1.3) * (1 - k)));
        dummy.updateMatrix();
        puffs.mesh.setMatrixAt(i, dummy.matrix);
      });
      puffs.mesh.instanceMatrix.needsUpdate = true;
      puffs.mesh.visible = alive > 0;
    }
    if (petals.mesh.visible) {
      let alive = 0;
      petals.bits.forEach((b, i) => {
        b.life += dt;
        if (b.life < b.span) alive++;
        if (b.life < 0) return petals.mesh.setMatrixAt(i, HIDE);
        b.vy = Math.max(-0.62, b.vy - 2.6 * dt);
        b.x += (b.vx * Math.exp(-b.life) + Math.sin(b.life * 3 + b.seed) * 0.22) * dt;
        b.y = Math.max(0.01, b.y + b.vy * dt);
        b.z += b.vz * Math.exp(-b.life * 1.2) * dt;
        const down = b.y <= 0.011;
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(down ? -Math.PI / 2 : b.life * 4 + b.seed, down ? 0 : b.life * 3, b.seed);
        dummy.scale.setScalar(Math.max(0.0001, b.size * Math.min(1, (b.span - b.life) * 3)));
        dummy.updateMatrix();
        petals.mesh.setMatrixAt(i, dummy.matrix);
      });
      petals.mesh.instanceMatrix.needsUpdate = true;
      petals.mesh.visible = alive > 0;
    }
  }

  // ---- the person outside -----------------------------------------------------------------------------------------
  let person = null;
  // where he stands, from the landing (0) through the gap (1) to your rug (2), and the stairs he came up
  const SPOTS = [new THREE.Vector3(0.12, 0, -0.98), new THREE.Vector3(0.3, 0, -0.36), new THREE.Vector3(0.36, 0, 0.62)];
  const STAIRS = new THREE.Vector3(2.7, 0, -1.4);
  const walk = { place: 0, gone: true, hurry: 1.6, shoved: false, v: new THREE.Vector3(), yaw: new Spring(0, 46, 11), aim: new THREE.Vector3() };
  const ground = new THREE.Vector3();

  // ---- the peephole: a round, bulging view of whoever is still out there ----------------------------------------------
  const lensSize = compact ? 320 : 512;
  const lensTarget = new THREE.WebGLRenderTarget(lensSize, lensSize);
  const gaze = new THREE.Vector3();
  const lensCam = new THREE.PerspectiveCamera(57, 1, 0.05, 2.5);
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
          vec2 q = p * (0.7 + 0.3 * r * r);           // barrel distortion, like real door glass
          vec3 c = texture2D(view, q * 0.5 + 0.5).rgb;
          c *= 1.0 - smoothstep(0.76, 1.02, r) * 0.9;
          c += vec3(0.9, 0.97, 1.0) * (1.0 - smoothstep(0.0, 0.26, length(p - vec2(-0.54, 0.58)))) * 0.10;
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
  const occlusion = contact(lens, .88, .88, 0, 0);
  occlusion.rotation.x = 0;
  occlusion.position.set(-.018, -.031, -.054);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.336, 0.007, 8, 64), metal);
  lens.add(lip);
  const marks = new THREE.Group();
  const yellow = new THREE.MeshBasicMaterial({ color: "#ffb311" });
  for (const a of [0.17, 0.49]) {
    const stroke = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.054, 4, 8), yellow);
    stroke.position.set(0.406 * Math.cos(a), 0.406 * Math.sin(a), 0);
    stroke.rotation.z = a - Math.PI / 2;
    marks.add(stroke);
  }
  lens.add(marks);
  lens.scale.setScalar(0.001);
  let lensAt = 0;
  let lensWant = 0;
  function renderLens() {
    if (lensAt < 0.03 || !person || film?.outside) return;
    // Follow his head as he leans in. Keep some motion inside the rim.
    person.headPoint(gaze);
    lensCam.position.set(gaze.x - 0.075, gaze.y + 0.014, gaze.z + 0.576 * person.root.scale.y);
    gaze.y = 0.78 * gaze.y + 0.22 * 1.49 * person.root.scale.y;
    lensCam.lookAt(gaze);
    if (idle) lensCam.rotateZ(-.12);
    const shown = [hinge.visible, beam.visible, wall.visible, motes.visible];
    hinge.visible = beam.visible = wall.visible = motes.visible = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(lensTarget);
    renderer.render(scene, lensCam);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = true;
    [hinge.visible, beam.visible, wall.visible, motes.visible] = shown;
  }

  function renderRoom() {
    renderLens();
    // The solid door occludes the entire landing in the room camera.
    // Keep it in the peephole pass and in the optional outdoor intro.
    const shut = door.angle < .001 && !film && person?.root.position.z < -.4;
    const visible = person?.root.visible;
    if (shut) outside.visible = person.root.visible = shadow.visible = false;
    renderer.render(scene, camera);
    if (shut) {
      outside.visible = true;
      person.root.visible = shadow.visible = visible;
    }
  }

  // ---- motion --------------------------------------------------------------------------------------------------------
  const door = { angle: 0, v: 0, target: 0, slam: false, since: 0 };
  let boltAt = 1, boltWant = 1;
  let shake = 0;
  let toranKick = 0;
  let calKick = 0;
  let shown = 10;
  let cash = 50000;
  const fraction = i => Math.min(1, Math.max(0, cash / NOTES_PER_BUNDLE - i));
  let sway = 0;
  let pressureZoom = 0;
  let calm = false;
  let idle = false;
  let idleWait = 0.6;
  let idleTurn = 0;
  let film = null;
  const wobble = new Spring(0, 160, 7);
  const lensJiggle = new Spring(0, 210, 9);

  // ---- the camera has a mind of its own: it leans in for the trap, and glances at the money when it goes ------------------
  const SHOTS = {
    wide: { x: 0, y: 0, z: 0, lx: 0, ly: 0 },
    listen: { x: .018, y: .012, z: -.18, lx: .01, ly: .045 },
    lean: { x: 0.05, y: 0.0, z: -0.42, lx: 0.02, ly: 0.09 },
    close: { x: -0.02, y: 0.03, z: -0.62, lx: 0.04, ly: 0.12 },
    money: { x: 0.12, y: -0.07, z: -0.3, lx: 0.16, ly: -0.1 },
    low: { x: 0.0, y: -0.26, z: -0.12, lx: 0.02, ly: 0.12 },
  };
  let shot = SHOTS.wide;
  let shotFor = 0;
  let shotThen = SHOTS.wide;
  const cam = Object.fromEntries(["x", "y", "z", "lx", "ly"].map((k) => [k, new Spring(0, 11, 6.4)]));
  const punch = new Spring(0, 120, 12); // degrees of sudden zoom
  const eyes = { x: 0, y: 0, wx: 0, wy: 0 }; // the pointer, so the room has depth when you move

  function setDoor(open, { slam = false } = {}) {
    door.target = open < 0.02 ? 0 : 0.1 + open * (WIDE - 0.1);
    boltWant = door.target === 0 ? 1 : 0;
    door.slam = slam;
    door.since = 0;
  }

  function stepDoor(dt) {
    // spring for the door; the bolt has to be out before it can move
    const free = boltAt < 0.35 || door.angle > 0.02 ? 1 : 0;
    let want = free ? door.target : 0;
    door.since += dt;
    // nobody is shut in the door: it waits until he has been pushed clear, then goes
    const clear = !person || walk.gone || person.root.position.z < -0.42;
    if (door.slam) {
      if (!clear && door.since < 0.8) want = Math.max(0.55, door.angle);
      else { door.v -= 9; door.slam = false; }
    } else if (door.target === 0 && !clear && door.angle > 0.5 && door.since < 1.6) want = 0.6;
    door.v += ((want - door.angle) * 46 - door.v * 9.5) * dt;
    const before = door.angle;
    door.angle += door.v * dt;
    if (door.angle <= 0) {
      if (before > 0.03 && door.v < -0.9) {
        const hit = Math.min(1, -door.v / 6);
        shake = Math.max(shake, hit * (calm ? 0 : 1));
        toranKick = calKick = hit;
        lensJiggle.v += hit * 3;
        wobble.v += hit * 0.5;
        puff(hit);
        onSlam?.(hit);
        if (hit > 0.3 && person && !walk.gone) { person.act("bonk"); person.mood("shock"); person.jolt(-1.4 * hit); }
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
  }

  function stepPerson(dt, t) {
    if (!person) return;
    const p = person.root.position;
    if (walk.gone) walk.aim.copy(STAIRS);
    else {
      const i = Math.min(1, Math.floor(walk.place));
      walk.aim.lerpVectors(SPOTS[i], SPOTS[i + 1], walk.place - i);
      if (walk.place === 0) walk.aim.z += Math.min(0.22, person.near);
    }
    ground.copy(walk.aim).sub(p).setY(0);
    const far = ground.length();
    if (far > 0.001) ground.multiplyScalar(Math.min(walk.hurry, far * 5.2) / far);
    walk.v.lerp(ground, 1 - Math.exp(-dt * (walk.shoved ? 16 : 8)));
    p.addScaledVector(walk.v, dt);
    if (far < 0.05) { walk.shoved = false; if (!walk.gone) walk.hurry = 1.5; }
    // he looks where he is going, unless he is going there backwards
    const pace = walk.v.length();
    const heading = Math.atan2(walk.v.x, walk.v.z);
    const facing = walk.place > 1.3 ? -0.3 : -0.12;
    const travelling = !walk.shoved && far > 0.3 && pace > 0.25 && (walk.gone || Math.abs(heading) < 2.2);
    walk.yaw.to(travelling ? heading * (walk.gone || far > 0.9 ? 1 : 0.5) : facing, dt);
    person.root.rotation.y = walk.yaw.p;
    const along = walk.v.x * Math.sin(walk.yaw.p) + walk.v.z * Math.cos(walk.yaw.p);
    person.walk(Math.abs(along) > pace * 0.4 ? along : pace);
    person.root.visible = !(walk.gone && far < 0.25);
    shadow.position.set(p.x, 0.006, p.z);
    shadow.visible = person.root.visible;
    person.update(dt, t, calm);

    // left alone at the glass, he passes the time
    if (idle && !calm && !walk.gone && !person.acting && pace < 0.1) {
      idleWait -= dt;
      if (idleWait < 0) {
        const bits = [["knock", "smile"], ["peer", "sly"], ["watch", "flat"], [person.idleMoves[0], "smile"], ["think", "sly"], [person.idleMoves[1], "greedy"]];
        const [name, mood] = bits[idleTurn++ % bits.length];
        person.act(name);
        person.mood(mood);
        const visitor = person;
        if (name === "knock") setTimeout(() => { if (idle && visitor === person) { toranKick = .34; lensJiggle.v += 1; onKnock?.(); } }, 320);
        idleWait = 0.7 + Math.random() * 1.1;
      }
    }
  }

  const palm = new THREE.Vector3();
  function stepMoney(dt) {
    let dirty = false;
    if (flying.length) (person ? person.grip(palm) : palm.copy(SPOTS[1]).setY(1));
    for (let i = flying.length - 1; i >= 0; i--) {
      const n = flying[i];
      n.wait -= dt;
      if (n.wait > 0) continue;
      n.life += dt;
      const k = Math.min(1, n.life / n.span);
      const travel = n.reverse ? 1 - k : k;
      const e = travel * travel * (3 - 2 * travel);
      const loose = Math.sin(k * Math.PI);
      const turn = n.seed + travel * 7;
      dummy.position.set(
        n.from.x + (palm.x - n.from.x) * e + Math.cos(turn) * 0.13 * loose,
        n.from.y + (palm.y - n.from.y) * e + 4 * n.lift * k * (1 - k) + Math.sin(turn * 1.3) * 0.05 * loose,
        n.from.z + (palm.z - n.from.z) * e + Math.sin(turn) * 0.13 * loose,
      );
      dummy.rotation.set(travel * n.spin + n.seed, travel * n.spin * .7, Math.sin(turn) * .7);
      dummy.scale.setScalar(k > 0.86 ? (1 - k) * 7.1 : Math.min(1, k * 9));
      dummy.updateMatrix();
      notes.setMatrixAt(n.i, dummy.matrix);
      dirty = true;
      if (k >= 1) { notes.setMatrixAt(n.i, HIDE); flying.splice(i, 1); }
    }
    if (dirty) notes.instanceMatrix.needsUpdate = true;
    notes.visible = flying.length > 0;
    underCash.visible = shown > 0;
    bundles.forEach((b, i) => {
      const keep = i < shown ? 1 : 0;
      const s = b.scale.x + (keep - b.scale.x) * (1 - Math.exp(-dt * 10));
      const thickness = keep ? fraction(i) : 0;
      b.scale.x = b.scale.z = Math.max(.0001, s);
      b.scale.y += (thickness - b.scale.y) * (calm ? 1 : 1 - Math.exp(-dt * 13));
      b.position.y = b.userData.home.y - .017 * (1 - thickness) + (1 - s) * .12 * (keep ? 0 : 1);
      b.visible = s > 0.02;
    });
    stool.rotation.z = calm ? 0 : wobble.to(0, dt) * 0.25;
  }

  function stepCamera(dt, t) {
    sway += dt;
    if (shotFor > 0 && (shotFor -= dt) <= 0) shot = shotThen;
    const near = calm ? 0 : view.close;
    for (const k in cam) cam[k].to(shot[k] * near, dt);
    eyes.x += (eyes.wx - eyes.x) * (1 - Math.exp(-dt * 4));
    eyes.y += (eyes.wy - eyes.y) * (1 - Math.exp(-dt * 4));
    const zoom = punch.to(0, dt);
    const easy = document.body.classList.contains("easy-read");
    const targetZoom = !calm && !easy && door.angle > 0.35 ? Math.min(0.24, (door.angle - 0.35) * 0.45) : 0;
    pressureZoom += (targetZoom - pressureZoom) * Math.min(1, dt * 3.5);
    if (Math.abs(view.wantX - view.ox) + Math.abs(view.wantY - view.oy) + Math.abs(view.wantFov - view.fov) + Math.abs(zoom) > 0.0005 || film) frameUp(calm ? 1 : 1 - Math.exp(-dt * 5), zoom);
    const sx = calm ? 0 : Math.sin(sway * 0.35) * 0.018 + (Math.random() - 0.5) * shake * 0.045 + eyes.x * 0.085;
    const sy = calm ? 0 : Math.sin(sway * 0.5) * 0.009 + (Math.random() - 0.5) * shake * 0.045 - eyes.y * 0.04;
    camera.position.set(view.x + cam.x.p + sx, view.y + cam.y.p + sy, view.z + cam.z.p - pressureZoom);
    look.set(view.lx + cam.lx.p + (calm ? 0 : eyes.x * .02), view.ly + cam.ly.p, 0);
    if (film) stepFilm(dt, t);
    camera.lookAt(look);
  }

  function step(dt, t) {
    stepDoor(dt);
    stepPerson(dt, t);

    const outThere = person && door.angle < 0.05 && !walk.gone && person.root.position.x < 1.2 ? lensWant : 0;
    lensAt += (outThere - lensAt) * (1 - Math.exp(-dt * 9));
    const jiggle = calm ? 1 : 1 + Math.sin(t * 2) * .006 + lensJiggle.to(0, dt) * .4;
    lens.scale.setScalar(Math.max(.001, lensAt * jiggle));
    lens.visible = lensAt > 0.02;
    curtain.rotation.z = calm ? 0 : -.013 + .014 * Math.sin(t * 1.8) + .01 * Math.sin(t * 2.6);
    curtain.rotation.x = calm ? 0 : -.025 * (1 + Math.sin(t * 1.7));
    pool.visible = idle && cash > 0;
    pool.material.opacity = calm ? .28 : .31 + .055 * Math.sin(t * 1.8);
    marks.visible = idle;
    marks.scale.setScalar(calm ? 1 : 1 + 0.04 * Math.sin(t * 5));

    shake *= Math.exp(-dt * 7);
    toranKick *= Math.exp(-dt * 1.7);
    calKick *= Math.exp(-dt * 1.5);
    swing.forEach((l, i) => {
      l.rotation.z = Math.sin(t * 1.4 + i) * 0.03 + Math.sin(t * 9 + i * 0.9) * 0.34 * toranKick;
      l.rotation.x = -Math.min(0.5, door.angle * 0.12) * (1 + Math.sin(t * 2.3 + i) * 0.4);
    });
    cal.rotation.z = 0.012 + Math.sin(t * 7.5) * 0.1 * calKick;
    page.rotation.x = Math.sin(t * 9) * 0.05 * calKick - Math.min(0.06, door.angle * 0.03) * (1 + Math.sin(t * 2.7));
    stepMoney(dt);
    air(dt, t);
    weather(t);
    porch.update(t);
    things.update(dt, t);
    stepCamera(dt, t);
  }

  // ---- the opening: he comes up the stairs, reads the notice, and rings anyway --------------------------------------------
  const look = new THREE.Vector3();
  const from = new THREE.Vector3();
  const FILM = { bell: 2.62, press: 2.95, dive: 3.1, cut: 3.75, reveal: 4.15, end: 5.5 };
  const path = (t, stops) => { // a smooth line through [time, x, y, z] points
    let i = 0;
    while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [a, b] = [stops[i], stops[i + 1]];
    const k = ease(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))));
    return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * k);
  };
  function stepFilm(dt) {
    const f = film;
    const was = f.t;
    f.t += dt;
    const t = f.t;
    const at = (when, what) => { if (was < when && t >= when) what(); };
    at(1.05, () => { person.act("read"); person.mood("flat"); });
    at(1.85, () => { person.act("shrug"); person.mood("sly"); });
    at(FILM.bell, () => person.act("bell"));
    at(FILM.press, () => { f.on?.("bell"); things.ring(); });
    at(FILM.cut, () => { f.outside = false; lensAt = 1; person.act("peer"); person.mood("smile"); });
    at(FILM.reveal, () => f.on?.("reveal"));
    porch.button.material.emissiveIntensity = Math.max(0, 1 - Math.abs(t - FILM.press - 0.12) * 4) * 1.6;
    porch.button.position.z = -0.226 + Math.max(0, 1 - Math.abs(t - FILM.press - 0.05) * 9) * 0.009;
    const dark = Math.max(ramp(t, FILM.cut - 0.14, FILM.cut - 0.01) * (t < FILM.cut ? 1 : 0), t >= FILM.cut ? 1 - ramp(t, FILM.cut, FILM.cut + 0.3) : 0);
    renderer.toneMappingExposure = EXPOSURE * (1 - dark) * (t < 0.35 ? ramp(t, 0, 0.35) : 1);
    if (t < FILM.cut) {
      const tall = view.w / view.h < 0.85;
      const p = path(t, tall
        ? [[0, -0.62, 1.52, -2.86], [FILM.dive, -0.4, 1.5, -2.75], [FILM.cut, 0, 1.52, -0.105]]
        : [[0, -1.35, 1.42, -2.8], [FILM.dive, -0.72, 1.5, -2.62], [FILM.cut, 0, 1.52, -0.105]]);
      const l = path(t, [[0, 0.75, 1.15, -0.6], [1.2, 0.22, 1.24, -0.4], [FILM.dive, 0.2, 1.3, -0.3], [FILM.cut - 0.12, 0, 1.52, 0]]);
      camera.position.set(...p);
      look.set(...l);
      zoomTo((tall ? 62 : 44) - ramp(t, FILM.dive, FILM.cut) * (tall ? 30 : 14), 0);
    } else {
      const k = ramp(t, FILM.cut + 0.12, FILM.end);
      from.set(-0.03, 1.52, 0.55);
      camera.position.lerp(from, 1 - k);
      from.set(-0.03, 1.52, 0);
      look.lerp(from, 1 - k);
      zoomTo(44 + (view.fov - 44) * k, k);
    }
    if (t >= FILM.end) endFilm();
  }
  function endFilm() {
    const f = film;
    if (!f) return;
    film = null;
    renderer.toneMappingExposure = EXPOSURE;
    porch.button.material.emissiveIntensity = 0;
    camera.near = 0.1;
    frameUp(0, 0);
    idle = true;
    idleWait = 1.4;
    f.on?.("reveal");
    f.done();
  }

  // slower phones get fewer pixels rather than fewer frames
  let quality = 1;
  let slow = 0;
  let fast = 0;
  function pace(ms) {
    slow = idle ? 0 : Math.max(0, slow + (ms > 30 ? 1 : -0.5));
    fast = ms < 22 ? fast + 1 : 0;
    // Keep the landing sharp. Limit frame rate before sacrificing detail.
    // A brief slowdown during a transition must not permanently blur the game.
    const minimum = Math.min(1, 0.8 / ratio);
    const next = idle ? 1 : slow > 45 ? Math.max(minimum, quality - 0.15)
      : fast > 120 ? Math.min(1, quality + 0.15) : quality;
    if (quality === next) return;
    quality = next;
    fast = slow = 0;
    renderer.setPixelRatio(ratio * quality);
  }

  // ---- framing: a tall phone and a wide laptop both need the door and the stool --------------------------------------
  const view = { x: 0.2, y: 1.46, z: 4.6, lx: 0.12, ly: 1.17, w: 1, h: 1, ox: 0, oy: 0, wantX: 0, wantY: 0, fov: 36, wantFov: 36, close: 1 };
  /**
   * @param covered how much of the bottom of the screen the controls hide, 0 to 1
   * @param side    how much of the right of the screen they hide, on a phone held sideways
   * @param aside   true while the title sits on the left, so the door moves right
   */
  let ratio = 1;
  function resize(w, h, { covered = 0, aside = false, side = 0, instant = false } = {}) {
    const aspect = w / h;
    const portrait = aspect <= 0.85 || (w <= 860 && h > 500);
    const titleSide = aside && !portrait;
    curtain.visible = !portrait && (place === "door" || place === "family");
    curtain.position.x = titleSide ? 1.29 : 1.86;
    things.clutter.visible = cal.visible = !aside && place === "door";
    slippers.visible = place === "door";
    potShadow.visible = canopy.visible = pot.visible = !portrait && place !== "family";
    const dpr = window.devicePixelRatio || 1;
    ratio = Math.min(dpr, portrait ? 1.75 : 1.5);
    renderer.setPixelRatio(ratio * quality);
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    Object.assign(view, { w, h, x: portrait ? 0.1 : 0.22, lx: portrait ? 0.06 : 0.3, close: portrait ? 0.5 : side ? 0.4 : 1 });
    // the door and the money have to fit in what is left above the controls
    const needW = titleSide ? 3.8 : portrait ? 1.74 : side ? 2.0 / (1 - side) : 3.0;
    const needH = titleSide ? 2.49 : 2.72 / Math.max(0.55, 1 - covered * (aside ? 0.45 : portrait ? 0.76 : 0.62));
    view.wantFov = (Math.atan(Math.max(needH / 2, needW / 2 / aspect) / view.z) * 360) / Math.PI;
    view.wantX = side ? side * 0.4 : titleSide ? -0.19 - view.lx / Math.max(needW, needH * aspect) : 0;
    view.wantY = titleSide ? 0.008 : aside ? Math.min(0.14, 0.01 + covered * 0.28) : 0.03 + covered * (portrait ? 0.15 : 0.3);
    // Leave space below the mobile caption for the visitor's eyes in the peephole.
    if (portrait && !aside && !side) view.wantY -= .11 * Math.max(0, Math.min(1, (810 - h) / 170));
    if (instant || view.fov === 36) Object.assign(view, { ox: view.wantX, oy: view.wantY, fov: view.wantFov });
    stool.position.set(portrait ? (aside ? 0.48 : 0.52) : side ? 0.82 : titleSide ? 0.82 : 1.02, 0, portrait ? 0.98 : 0.72);
    stool.scale.setScalar(aside && portrait ? 1.32 : 1);
    frameUp(instant ? 1 : 0, 0);
  }
  function frameUp(k, zoom = 0) {
    view.ox += (view.wantX - view.ox) * k;
    view.oy += (view.wantY - view.oy) * k;
    view.fov += (view.wantFov - view.fov) * k;
    zoomTo(view.fov - zoom, 1);
  }
  function zoomTo(fov, shift) {
    camera.fov = fov;
    camera.setViewOffset(view.w, view.h, view.ox * view.w * shift, view.oy * view.h * shift, view.w, view.h);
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
    // the graphics chip forgot every picture it was given, so hand them all over again
    const again = reflections(renderer);
    scene.traverse((o) => {
      for (const m of [o.material].flat()) {
        if (!m) continue;
        if (m.map) m.map.needsUpdate = true;
        if (m.envMap) m.envMap = again;
        m.needsUpdate = true;
      }
    });
    renderer.setPixelRatio(ratio * quality);
    renderer.setSize(view.w, view.h, false);
    if (!document.hidden && !raf) { last = performance.now(); frame(); }
  });
  function frame() {
    if (lost) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    if (idle && now - last < 1000 / 31) return;
    if (idle || now - last < 500) pace(now - last);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    onFrame?.(dt, elapsed);
    step(dt, elapsed);
    renderRoom();
  }

  const shadow = contact(scene, 0.72, 0.6, 0, 0, 0.85);
  shadow.visible = false;

  return {
    start: () => { if (!raf && !lost) { last = performance.now(); frame(); } },
    stop: () => { cancelAnimationFrame(raf); raf = 0; },
    resize,
    setting,
    signs,
    set onFrame(f) { onFrame = f; },
    setDoor,
    get openness() { return door.angle / WIDE; },
    calm: (v) => (calm = v),
    /** Look through the glass while the door is shut. */
    peephole: (v) => (lensWant = v ? 1 : 0),
    /** Where the pointer is, from -1 to 1, so the room shifts a little as you move. */
    pointer(x, y) { eyes.wx = x; eyes.wy = y; },
    /** Somebody new comes up the stairs, or is already standing there. */
    arrive(look, { here = false, waiting = false } = {}) {
      if (film) endFilm();
      if (person) { scene.remove(person.root); person.dispose(); }
      person = createPerson(look);
      const visitor = person;
      loadFace()?.then((geometry) => {
        if (person === visitor && (idle || !this.there || !visitor.acting)) visitor.enhance(geometry);
      });
      if (waiting) lensAt = 1;
      scene.add(person.root);
      Object.assign(walk, { place: 0, gone: false, hurry: 2.3, shoved: false });
      walk.v.set(0, 0, 0);
      person.root.position.copy(here ? SPOTS[0] : STAIRS);
      walk.yaw.p = here ? -0.12 : -1.5;
      walk.yaw.v = 0;
      idle = waiting;
      idleWait = 0.5;
      shot = shotThen = SHOTS.wide;
      return person;
    },
    /** The first five seconds. Resolves when the title screen is ready to be used, or at once if skipped. */
    opening(on) {
      return new Promise((done) => {
        if (calm || !person) { on?.("reveal"); return done(); }
        film = { t: 0, on, done, outside: true };
        idle = false;
        person.root.position.copy(STAIRS);
        walk.yaw.p = -1.5;
        walk.hurry = 2.5;
        lensAt = 0;
        camera.near = 0.02;
      });
    },
    skip: endFilm,
    get filming() { return !!film; },
    /** Is he standing where he should be? */
    get there() { return !person || person.root.position.distanceTo(walk.aim) < 0.3; },
    /** 0 outside, 1 foot in the door, 2 standing on your rug */
    place(s, { shoved = false } = {}) {
      walk.place = s;
      walk.gone = false;
      walk.shoved = shoved;
      walk.hurry = shoved ? 4.2 : 1.7;
    },
    /** true: he passes the time at the glass. false: he has your attention. */
    wait(v) { idle = v; if (!v && film) endFilm(), (idle = false); },
    leave() { idle = false; walk.gone = true; walk.hurry = 1.35; },
    get person() { return person; },
    /** Put a real page in his hand. */
    paper(picture) {
      const t = new THREE.CanvasTexture(picture);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      person?.prop.show?.(t, picture.width / picture.height);
    },
    /** Move the camera: "lean", "close", "money", "low" or "wide". With a time, it comes back by itself. */
    shot(name, seconds = 0) {
      if (seconds) shotThen = shot === SHOTS.money ? shotThen : shot;
      else shotThen = SHOTS[name];
      shot = SHOTS[name] ?? SHOTS.wide;
      shotFor = seconds;
    },
    /** A sudden push of the lens, for a stamp or a slam. */
    punch: (v = 1) => { if (!calm) punch.v += v * 26 * view.close; },
    celebrate: shower,
    bell() { things.ring(); toranKick = Math.max(toranKick, 0.12); },
    /** Show what is left on the stool. */
    money(rupees, { instant = false } = {}) {
      const before = cash;
      cash = rupees;
      shown = Math.ceil(rupees / NOTES_PER_BUNDLE);
      if (instant || calm) {
        for (const n of flying) notes.setMatrixAt(n.i, HIDE);
        notes.instanceMatrix.needsUpdate = true;
        flying.length = 0;
        notes.visible = false;
        return bundles.forEach((b, i) => {
          b.scale.setScalar(i < shown ? 1 : .0001);
          b.scale.y = Math.max(.0001, fraction(i));
          b.visible = i < shown;
        });
      }
      // Every note represents one ₹500 scoring increment, even within a bundle.
      const reverse = rupees > before;
      if (before !== rupees) { wobble.v += reverse ? -.55 : .9; this.shot("money", .95); }
      const count = Math.min(NOTE_MAX - flying.length, Math.round(Math.abs(before - rupees) / 500));
      const used = new Set(flying.map((n) => n.i));
      for (let k = 0, i = 0; k < count && i < NOTE_MAX; i++) {
        if (used.has(i)) continue;
        k++;
        flying.push({
          i, reverse, life: 0, wait: .03 + .42 * k / count, span: .72 + Math.random() * .22, seed: Math.random() * 9, spin: 3 + Math.random() * 6, lift: 0.3 + Math.random() * 0.5,
          from: new THREE.Vector3(stool.position.x + (Math.random() - 0.5) * 0.15, 0.62 + Math.random() * 0.12, stool.position.z),
        });
      }
    },
    stoolPoint() {
      const v = new THREE.Vector3(stool.position.x, 0.8, stool.position.z).project(camera);
      return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
    },
    /** A knock from the other side: the shut door shivers. */
    nudge() { toranKick = 0.35; shake = calm ? 0 : 0.18; lensJiggle.v += 1.6; },
    /** Draw one frame right now, for tests and pictures. */
    renderOnce(dt = 0.016, n = 1) {
      if (lost) return;
      for (let i = 0; i < n; i++) step(dt, (elapsed += dt));
      renderRoom();
    },
    renderer,
  };
}
