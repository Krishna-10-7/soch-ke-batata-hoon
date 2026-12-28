// A seller built from meshes with a painted expression layer. Mehul's brows,
// eyes and moustache also move in 3D. The poses come from rig.js.
import { GLTFLoader } from "../vendor/three.js";
import * as THREE from "../vendor/three.js";
import { ACTS, ARM, BEATS, LEG, STANCES, Spring, Spring3, bendLeg, blend, footfall, reachFor } from "./rig.js";

const FACE = 512;
const HEAD_R = 0.215;
const SHOULDER = 1.122;

/** Matte cloth and skin, with a little light creeping round the edges so he stands out from the wall. */
const mat = (color, rough = 0.75, { rim = 0.32, ...extra } = {}) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
  if (rim) {
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `outgoingLight += diffuseColor.rgb * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6) * ${rim.toFixed(2)};\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => "rim" + rim;
  }
  return m;
};

function mesh(geo, material, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16);

/** A box with soft edges, which is what makes small things look made rather than drawn. */
export function soft(w, h, d, r = 0.01) {
  const s = new THREE.Shape();
  const a = w / 2 - r, b = h / 2 - r;
  s.moveTo(-a, -h / 2 + 0); s.lineTo(a, -h / 2); s.absarc(a, -b, r, -Math.PI / 2, 0); s.lineTo(w / 2, b); s.absarc(a, b, r, 0, Math.PI / 2); s.lineTo(-a, h / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -b); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5);
  const e = Math.min(r, d * 0.3);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelOffset: -e, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(d - e * 2) / 2);
  return g;
}

export const MOODS = {
  smile: { smile: 0.75, lid: 0.1, brow: 0.12, tilt: 0.1 },
  greedy: { smile: 1, lid: 0.16, brow: 0.42, tilt: -0.35 },
  sly: { smile: 0.55, lid: 0.4, brow: 0.05, tilt: -0.3, look: 0.35, cock: 0.75 },
  hurt: { smile: -0.65, lid: 0.18, brow: 0.35, tilt: 0.85 },
  shock: { smile: -0.2, lid: -0.15, brow: 0.8, tilt: 0.1, gape: 0.7 },
  flat: { smile: -0.15, lid: 0.35, brow: -0.05, tilt: 0.05 },
};

// Each strand follows a cubic centreline in head space. Taper the cross section
// at both ends and roll a few grooves into the surface of the swept hair.
function lockGeometry(points, width, depth, grooves = 0) {
  const rings = 24, sides = grooves ? 48 : 10;
  const positions = [], triangles = [];
  const [a, b, c, d] = points;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, u = 1 - t;
    const at = (k) => u**3 * a[k] + 3*u*u*t * b[k] + 3*u*t*t * c[k] + t**3 * d[k];
    const slope = (k) => u*u * (b[k]-a[k]) + 2*u*t * (c[k]-b[k]) + t*t * (d[k]-c[k]);
    const angle = Math.atan2(slope(1), slope(0));
    const radius = Math.max(0.008, Math.sin(Math.PI * t) ** 0.55) * (1.28 - t * 0.54);
    for (let j = 0; j < sides; j++) {
      const theta = 2 * Math.PI * j / sides;
      const r = radius * (1 + 0.06 * Math.cos(grooves * theta + t));
      const h = Math.cos(theta) * width * r;
      positions.push(at(0) - Math.sin(angle) * h, at(1) + Math.cos(angle) * h, at(2) + depth * Math.sin(theta) * r);
      if (!i) continue;
      const m = i * sides + j, n = i * sides + (j + 1) % sides;
      triangles.push(m - sides, n - sides, m, n - sides, n, m);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  return geo;
}

// Keep the skin and its transparent expression layer on the same contour.
function sculptCheeks(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (z <= 0) continue;
    const cheek = Math.exp(-(((Math.abs(x) - 0.109) / 0.064)**2 + ((y + 0.049) / 0.062)**2));
    const socket = Math.exp(-(((Math.abs(x) - 0.075) / 0.05)**2 + ((y - 0.035) / 0.05)**2));
    p.setZ(i, z * (1 + 0.115 * cheek - 0.038 * socket));
  }
  geo.computeVertexNormals();
}

// A pair of small, reusable iris maps. The light glints travel with the pupils.
function irisMaterial(rupee) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 92, 2, 64, 64, 64);
  g.addColorStop(0, rupee ? "#52a676" : "#c07a35");
  g.addColorStop(0.75, rupee ? "#137749" : "#622f1c");
  g.addColorStop(1, "#200f0e");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  if (rupee) {
    x.fillStyle = "#ffda67";
    x.font = "800 105px Mukta, sans-serif";
    x.textAlign = "center";
    x.fillText("₹", 64, 101);
  } else {
    for (const [cx, cy, r, color] of [[64, 62, 38, "#160f11"], [44, 34, 16, "#fff"], [93, 81, 6, "#ffe0ac"]]) {
      x.fillStyle = color;
      x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, toneMapped: false });
}

function sculptFace(head, hair, look) {
  const pinky = !!look.lipstick;
  const uncle = !!look.glasses;
  const classic = !!look.moustache;
  const white = mat("#fff7df", 0.33, { rim: 0 });
  const iris = irisMaterial(false), coins = irisMaterial(true);
  const brow = lockGeometry([[-.055,-.013,0],[-.036,.019,.006],[.018,.024,.009],[.055,-.011,-.01]], .011, .009);
  const whisker = lockGeometry([[-.009,0,0],[.022,.007,.009],[.061,-.019,-.006],[.094,.013,-.023]], .011, .012);
  const browMat = uncle ? mat("#53413b", .8) : hair;
  const eyes = [-1, 1].map((side) => {
    const socket = group(head, side * .073, .033, .19);
    socket.rotation.y = side * .32;
    socket.rotation.x = -.16;
    const eye = group(socket);
    const outline = mesh(new THREE.SphereGeometry(1, 24, 16), hair, eye, 0, .003, -.001);
    outline.scale.set(.054, .058, .024);
    const sclera = mesh(new THREE.SphereGeometry(1, 28, 18), white, eye, 0, 0, .001);
    sclera.scale.set(.053, .056, .026);
    const pupil = mesh(new THREE.CircleGeometry(.032, 32), iris, eye);
    pupil.castShadow = false;
    const eyebrow = mesh(brow, browMat, socket, 0, .077, -.008);
    eyebrow.scale.y = pinky ? .7 : classic ? 1.36 : 1;
    eyebrow.scale.x = side;
    const curl = mesh(whisker, hair, head, 0, -.055, .207);
    curl.scale.set(side * (classic ? 1.14 : 1), classic ? 1.66 : 1, 1);
    curl.visible = !pinky;
    if (uncle) eye.scale.x = .9;
    if (pinky) {
      const lash = mesh(brow, hair, eye, side * .032, .036, .008);
      lash.scale.set(side * .65, .32, .3);
      lash.rotation.z = side * .38;
    }
    return { side, eye, pupil, eyebrow, curl };
  });
  return {
    pose(f, lid) {
      for (const { side, eye, pupil, eyebrow, curl } of eyes) {
        const arch = side === 1 ? f.cock : 0;
        const openness = Math.max(.04, 1 - lid + arch * .1);
        eye.scale.y = openness * (uncle ? .81 : pinky ? 1 : .94);
        eye.rotation.z = side * (f.tilt * .16 - .06);
        pupil.visible = openness > .15;
        pupil.position.set(.011 * f.look - side * .014, -.007 - .009 * f.down, .028);
        if (Math.hypot(pupil.position.x, pupil.position.y) > .02) {
          const k = .02 / Math.hypot(pupil.position.x, pupil.position.y);
          pupil.position.x *= k;
          pupil.position.y *= k;
        }
        pupil.material = f.rupee > .5 ? coins : iris;
        eyebrow.position.y = .074 + f.brow * .019 + arch * .013;
        eyebrow.rotation.z = -side * (.09 + f.tilt * .35);
        curl.rotation.z = side * (.15 * f.smile - (classic ? .13 : .06));
        curl.position.y = (classic ? -.05 : -.055) + f.gape * .004;
      }
    },
    // Only one of these materials is mounted at a time.
    materials: [iris, coins],
  };
}

// Keep one CPU template. Each visit owns and releases its own GPU buffers.
// The existing face stays usable if the optional Blender export is unavailable.
let template;
export function loadFace() {
  const net = navigator.connection;
  if (net?.saveData || ["slow-2g", "2g", "3g"].includes(net?.effectiveType)) return;
  template ??= new GLTFLoader().loadAsync("/models/face.glb").then(({ scene }) => {
    const face = scene.getObjectByName("Face");
    if (!face?.geometry?.attributes.uv || !["Blink", "Brow", "Smile", "Jaw"].every(
      (key) => Number.isInteger(face.morphTargetDictionary?.[key]))) return null;
    // GLTFLoader stores target names on the mesh. Carry them across clones.
    for (const [name, index] of Object.entries(face.morphTargetDictionary)) {
      face.geometry.morphAttributes.position[index].name = name;
    }
    return face.geometry;
  }).catch(() => { template = undefined; return null; });
  return template;
}

export function createPerson(look) {
  const root = new THREE.Group();
  const body = group(root); // squash and stretch
  const pelvis = group(body);
  const spine = group(pelvis, 0, 0.66, 0);
  const chest = group(spine, 0, -0.66, 0); // so everything above the belt can be placed by its height from the floor
  const skin = mat(look.skin, 0.6, { rim: 0.5 });
  const shirt = mat(look.shirt, 0.82);
  const trousers = mat(look.trousers, 0.9);
  const hair = mat(look.hair, 0.5, { rim: 0.7 });
  const shoe = mat(look.shoes ?? "#1d1a18", 0.32);
  const b = look.body ?? 1;
  const woman = !!look.lipstick;
  const sculpted = (look.hairStyle === "side" && !!look.tie)
    || (look.hairStyle === "bun" && woman) || (look.moustache && ["bald", "thin"].includes(look.hairStyle));
  const tempo = look.prop === "chart" ? .87 : look.prop === "gift" ? 1.13 : look.prop === "tiffin" ? .8 : 1;
  const bearing = look.prop === "chart" ? -.054 : look.prop === "gift" ? .025 : look.prop === "tiffin" ? .073 : 0;
  const scale = (look.tall ?? 1) * 1.05;

  // legs, with knees
  const legs = [-1, 1].map((s) => {
    const x = (woman ? 0.07 : 0.088) * s * Math.sqrt(b);
    const slim = woman ? 0.76 : 1;
    const hip = group(pelvis, x, LEG.hip, 0);
    const thigh = mesh(new THREE.CylinderGeometry(0.083 * Math.sqrt(b) * slim, 0.068 * slim, LEG.thigh + 0.02, 18), trousers, hip, 0, -LEG.thigh / 2, 0);
    thigh.scale.z = 1.06;
    mesh(new THREE.SphereGeometry(0.068 * slim, 16, 12), trousers, hip, 0, -LEG.thigh, 0);
    const knee = group(hip, 0, -LEG.thigh, 0);
    mesh(new THREE.CylinderGeometry(0.068 * slim, 0.06 * slim, LEG.shin - 0.01, 18), trousers, knee, 0, -LEG.shin / 2 + 0.012, 0);
    const ankle = group(knee, 0, -LEG.shin, 0);
    const f = mesh(new THREE.SphereGeometry(0.075, 20, 14), shoe, ankle, 0.004 * s, -0.018, 0.046);
    f.scale.set(0.82, 0.58, 1.55);
    const sole = mesh(soft(0.112, 0.225, 0.02, 0.045), mat("#0f0d0c", 0.6, { rim: 0 }), ankle, 0.004 * s, -0.052, 0.046);
    sole.rotation.x = Math.PI / 2;
    return { hip, knee, ankle, side: s, z: 0, y: 0 };
  });

  // body: a lathe whose profile follows the waistline
  const w = (x) => x * b;
  const prof = woman
    ? [[w(.24), .34], [w(.235), .40], [w(.215), .56], [w(0.178), 0.74], [w(0.152), 0.88], [w(0.182), 1.04], [w(0.17), 1.14], [0.1, 1.215], [0.062, 1.245], [0, 1.25]]
    : [[0, 0.64], [w(0.165), 0.64], [w(0.192), 0.74], [w(0.196), 0.88], [w(0.19), 1.0], [0.186 * Math.sqrt(b), 1.11], [0.15, 1.19], [0.075, 1.238], [0, 1.245]];
  const torso = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof.map((p) => new THREE.Vector2(...p))).getPoints(40), 40), shirt, chest);
  torso.scale.z = woman ? 0.86 : 0.8;
  const front = (y) => { // how far the belly comes out at this height
    let best = 0;
    for (let i = 1; i < prof.length; i++) if (prof[i - 1][1] <= y && prof[i][1] >= y) best = prof[i - 1][0] + ((prof[i][0] - prof[i - 1][0]) * (y - prof[i - 1][1])) / Math.max(1e-6, prof[i][1] - prof[i - 1][1]);
    return best * 0.8;
  };

  if (look.vest) {
    const pts = prof.slice(1, -1).map(([r, y]) => new THREE.Vector2(r * 1.05 + 0.004, y));
    const vest = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(30), 40, 0.2, Math.PI * 2 - 0.4), mat(look.vest, 0.9, { side: THREE.DoubleSide }), chest);
    vest.scale.z = 0.82;
  }
  if (!woman) {
    // the seat of his trousers, a belt and a buckle, collar, buttons, a pocket with a pen in it
    const seat = mesh(new THREE.SphereGeometry(0.17, 28, 18), trousers, pelvis, 0, 0.665, 0);
    seat.scale.set(b * 0.99, 0.62, 0.8 * b);
    const belt = mesh(new THREE.TorusGeometry(w(0.176), 0.014, 8, 40), mat("#2a201a", 0.5), chest, 0, 0.665, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.y = 0.82;
    mesh(soft(0.046, 0.036, 0.012, 0.007), mat("#c9a24a", 0.3, { metalness: 0.75, rim: 0 }), chest, 0, 0.665, w(0.176) * 0.82 + 0.012);
    for (const s of [-1, 1]) {
      const c = mesh(soft(0.082, 0.04, 0.014, 0.008), shirt, chest, 0.042 * s, 1.216, 0.086);
      c.rotation.set(-0.5, 0.5 * s, -0.55 * s);
    }
    if (!look.vest) {
      const pz = front(1.05);
      const pocket = mesh(soft(0.074, 0.08, 0.008, 0.008), shirt, chest, 0.094, 1.045, pz * 0.9 - 0.002);
      pocket.rotation.set(-0.08, 0.5, 0);
      const pen = mesh(capsule(0.0055, 0.05), mat("#1f4f8f", 0.35), chest, 0.105, 1.092, pz * 0.9 - 0.004);
      pen.rotation.x = -0.08;
    }
    if (!look.tie && !look.vest) for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.0085, 8, 8), mat("#f4efe2", 0.4, { rim: 0 }), chest, 0, 1.12 - i * 0.105, front(1.12 - i * 0.105) + 0.001).scale.z = 0.5;
  }
  // the tie hangs from its knot, so it lags behind when he leans or runs
  let tie = null;
  if (look.tie) {
    tie = group(chest, 0, 1.18, 0.127);
    const s = new THREE.Shape();
    s.moveTo(-0.018, 0); s.lineTo(0.018, 0); s.lineTo(0.036, -0.34); s.lineTo(0, -0.395); s.lineTo(-0.036, -0.34); s.closePath();
    const cloth = mat(look.tie, 0.42);
    mesh(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }), cloth, tie, 0, -0.01, 0.002);
    for (let i = 0; i < 3; i++) { const stripe = mesh(new THREE.BoxGeometry(0.06 + i * 0.008, 0.012, 0.004), mat("#dfe9f2", 0.5, { rim: 0 }), tie, 0, -0.1 - i * 0.085, 0.0145); stripe.rotation.z = 0.5; stripe.scale.x = 0.62; }
    mesh(new THREE.SphereGeometry(0.022, 12, 10), cloth, tie, 0, 0, 0).scale.set(1.1, 1, 0.8);
  }
  let drape;
  if (woman) {
    // a badge and a scarf
    mesh(soft(0.08, 0.044, 0.008, 0.008), mat("#f4efe2", 0.4), chest, 0.085, 1.05, 0.142);
    mesh(soft(0.05, 0.007, 0.004, 0.002), mat("#3a4a52", 0.6), chest, 0.085, 1.054, 0.149);
    const scarf = mesh(new THREE.TorusGeometry(0.085, 0.026, 10, 30), mat("#f2c744", 0.8), chest, 0, 1.212, 0.012);
    scarf.rotation.x = Math.PI / 2 - 0.25;
    for (const s of [-1, 1]) { const end = mesh(capsule(0.017, 0.09), mat("#f2c744", 0.8), chest, 0.02 * s, 1.125, 0.128); end.rotation.set(-0.12, 0, 0.16 * s); end.scale.z = 0.5; }
    // Carry the bottom of the kurta forward with the leading knee, leaving
    // the waist and shoulders fixed to the spine.
    const trim = mesh(new THREE.CylinderGeometry(w(.24), w(.242), .012, 36, 1, true), mat("#f4be51"), chest, 0, .351, 0);
    trim.scale.z = torso.scale.z;
    const verts = torso.geometry.attributes.position;
    const cloth = [];
    for (let i = 0; i < verts.count; i++) {
      if (verts.getY(i) < .69) cloth.push([i, verts.getZ(i), Math.min(1, (.69 - verts.getY(i)) / .29)]);
    }
    drape = () => {
      const stride = Math.max(...legs.map((l) => -Math.sin(l.hip.rotation.x) * LEG.thigh));
      const offset = .32 * Math.sin(spine.rotation.x) + stride * .84;
      trim.position.z = offset;
      for (const [i, z, weight] of cloth) verts.setZ(i, z + weight * offset / torso.scale.z);
      verts.needsUpdate = true;
    };
  }

  // arms with elbows, and hands with fingers
  const arms = [-1, 1].map((s) => {
    const shoulder = group(chest, s * (woman ? 0.15 : 0.158 * Math.sqrt(b) + 0.014), SHOULDER, 0);
    mesh(new THREE.SphereGeometry(0.063, 20, 16), shirt, shoulder);
    const sleeve = mesh(new THREE.CylinderGeometry(0.0625, 0.05, ARM.upper, 18), shirt, shoulder, 0, -ARM.upper / 2, 0);
    if (woman) sleeve.scale.set(0.92, 1, 0.92);
    // the slope from neck to arm
    const yoke = mesh(new THREE.SphereGeometry(0.085, 20, 14), shirt, chest, s * (woman ? 0.092 : 0.1 * Math.sqrt(b)), 1.132, 0);
    yoke.scale.set(1.15, 0.66, 0.92);
    const elbow = group(shoulder, 0, -ARM.upper, 0);
    mesh(new THREE.SphereGeometry(0.049, 16, 12), shirt, elbow);
    mesh(new THREE.CylinderGeometry(0.049, 0.043, 0.145, 16), shirt, elbow, 0, -0.072, 0);
    const cuff = mesh(new THREE.TorusGeometry(0.041, 0.0085, 8, 22), look.vest ? shirt : mat(shade(look.shirt, -0.1), 0.8), elbow, 0, -0.146, 0);
    cuff.rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.031, 0.029, 0.07, 14), skin, elbow, 0, -0.17, 0);
    const wrist = group(elbow, 0, -0.198, 0);
    const palm = mesh(new THREE.SphereGeometry(0.044, 18, 14), skin, wrist, 0, -0.036, 0);
    palm.scale.set(0.9, 1.05, 0.56);
    const thumb = group(wrist, -0.032 * s, -0.022, 0.012);
    thumb.rotation.z = -0.75 * s;
    mesh(capsule(0.0135, 0.034), skin, thumb, 0, -0.022, 0);
    const fingers = [0, 1, 2, 3].map((i) => {
      const f = group(wrist, (i - 1.5) * 0.0195 * -s, -0.07 + (i === 0 || i === 3 ? 0.005 : 0), 0.002);
      mesh(capsule(0.0112, 0.028), skin, f, 0, -0.014, 0);
      const tip = group(f, 0, -0.032, 0);
      mesh(capsule(0.0104, 0.02), skin, tip, 0, -0.012, 0);
      return { f, tip };
    });
    if (s < 0 && !woman) { const band = mesh(new THREE.TorusGeometry(0.034, 0.007, 8, 22), mat("#2a201a", 0.5), elbow, 0, -0.178, 0); band.rotation.x = Math.PI / 2; const dial = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.009, 18), mat("#d8dde0", 0.25, { metalness: 0.7, rim: 0 }), elbow, 0, -0.178, 0.036); dial.rotation.x = Math.PI / 2; }
    return { shoulder, elbow, wrist, thumb, fingers, side: s };
  });

  // head
  const neck = group(chest, 0, 1.225, 0);
  mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.12, 18), skin, neck, 0, 0.02, 0);
  const head = group(neck, 0, 0.255, 0);
  // Scale ears, eyes, hair and the face together so the lens and room agree.
  const profile = { folder: [.955, 1.045], chart: [1.09, .952], gift: [.97, .99], tiffin: [1.045, 1.015] }[look.prop];
  if (profile) head.scale.set(profile[0], profile[1], 1);
  const skull = mesh(new THREE.SphereGeometry(HEAD_R, 48, 36), skin, head);
  const shape = [0.95, 1.07, 0.96];
  skull.scale.set(...shape);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.044, 16, 14), skin, head, 0.2 * s, -0.012, -0.005);
    ear.scale.set(0.5, 1, 0.78);
    const inner = mesh(new THREE.SphereGeometry(0.026, 12, 10), mat(shade(look.skin, -0.22), 0.7, { rim: 0 }), head, 0.214 * s, -0.012, 0.006);
    inner.scale.set(0.35, 1, 0.7);
  }
  const nose = mesh(new THREE.SphereGeometry(woman ? 0.026 : 0.036, 20, 16), skin, head, 0, -0.03, HEAD_R * 0.97);
  nose.scale.set(0.95, 0.9, 0.9);
  if (sculpted && !woman) {
    nose.scale.set(1.13, 1.04, 1.04);
    nose.position.y = -.021;
    const bridge = mesh(new THREE.SphereGeometry(.026, 20, 16), skin, head, 0, .005, .197);
    bridge.scale.set(.93, 1.86, 1);
    bridge.rotation.x = -.34;
  }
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
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, depthWrite: false }),
  );
  patch.scale.set(...shape);
  patch.receiveShadow = true;
  head.add(patch);
  const features = sculpted ? sculptFace(head, hair, look) : null;
  if (woman && sculpted) {
    mesh(new THREE.SphereGeometry(.009, 12, 8), mat("#ba231c"), head, 0, .095, .189);
    const gold = mat("#f6b640", .29, { metalness: .44 });
    for (const s of [-1, 1]) {
      mesh(new THREE.TorusGeometry(.022, .004, 8, 20), gold, head, s * .211, -.068, .012);
    }
  }
  let disposed = false, enhanced = false;
  if (features) {
    sculptCheeks(skull.geometry);
    sculptCheeks(patch.geometry);
  }

  if (look.glasses) {
    const g = group(head);
    const frame = mat("#2b2421", 0.3);
    for (const s of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(.06, .0055, 10, 36), frame, g, .074 * s, .03, .222);
      ring.rotation.y = 0.33 * s;
      const arm = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 6), frame, g, 0.166 * s, 0.03, 0.1);
      arm.rotation.set(Math.PI / 2, 0, 0.38 * s);
    }
    const bridge = mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.04, 6), frame, g, 0, 0.032, 0.241);
    bridge.rotation.z = Math.PI / 2;
  }

  const prop = buildProp(look, chest, arms[0].wrist);
  const idleMoves = { chart: ["read", "think"], gift: ["greet", "offer"], tiffin: ["watch", "heart"] }[look.prop] ?? ["comb", "tie"];
  root.scale.setScalar(scale);

  // ---- acting -----------------------------------------------------------------------------
  const now = { ...MOODS.smile, look: 0, down: 0, gape: 0, cock: 0, rupee: 0 };
  let want = MOODS.smile;
  let stance = STANCES.rest;
  let act = null;
  let actT = 0;
  let queue = [];
  let blink = 2;
  let level = 0;
  let bright = 0.5;
  let sound = 0; // the last loudness, to notice when a loud syllable starts
  let beat = BEATS[0];
  let beatK = 0;
  let beatWait = 0;
  let silence = 9;
  let drawn = "";
  let phase = 0;
  let stepping = 0;
  let speed = 0;
  let glance = 0;
  let dart = [0, 0];
  const hand = new Spring3(0.27, 0.69, 0.05, 130, 16);
  const other = new Spring3(-0.27, 0.69, 0.05, 110, 15);
  const heading = [new Spring(0, 70, 11), new Spring(0, 70, 11), new Spring(0, 60, 9)];
  const lean = new Spring(0, 60, 11);
  const twist = new Spring(0, 60, 11);
  const curl = new Spring(0.35, 120, 18);
  const point = new Spring(0, 120, 18);
  const wristTurn = new Spring(0, 90, 14);
  const tieSwing = new Spring(0, 70, 5);
  const jelly = new Spring(0, 190, 11); // squash and stretch
  const pole = new THREE.Vector3();
  const target = new THREE.Vector3();

  function start(name) {
    act = ACTS[name] ?? null;
    actT = 0;
  }

  let jaw = 0, vowel = .5, emphasis = 0;
  function update(dt, t, calm = false) {
    // Quick attack, softer release between syllables. Brightness shapes the lips.
    // Reject room noise. Open on vowels and close quickly enough for the next consonant.
    const aperture = Math.min(1, Math.max(0, (level - .025) * 1.75));
    jaw += (aperture - jaw) * (1 - Math.exp(-dt * (aperture > jaw ? 43 : 22)));
    emphasis *= Math.exp(-dt * 8);
    vowel += (bright - vowel) * (1 - Math.exp(-dt * 18));
    const k = 1 - Math.exp(-dt * 9);
    if (act) {
      actT += dt * (act === ACTS.bell || act === ACTS.knock ? 1 : tempo);
      if (actT > act.time) queue.length ? start(queue.shift()) : (act = null);
    }

    // talking: hands move on loud syllables and rest when he stops
    const talking = level > 0.05;
    silence = talking ? 0 : silence + dt;
    beatWait -= dt;
    if (!calm && talking && level > 0.3 && sound <= 0.3 && beatWait <= 0) {
      emphasis = Math.min(1, level * 1.4);
      const i = BEATS.indexOf(beat);
      beat = BEATS[(i + 1 + ((Math.random() * (BEATS.length - 1)) | 0)) % BEATS.length];
      beatWait = (.42 + Math.random() * .5) / tempo;
      jelly.v += 0.12;
    }
    sound = level;
    beatK += ((silence < 0.45 && !stance.slump ? 0.85 : 0) - beatK) * (1 - Math.exp(-dt * 6));

    const p = blend(stance, beat, beatK, act, actT);
    for (const key of ["smile", "lid", "brow", "tilt", "gape", "cock"]) now[key] += ((want[key] ?? 0) - now[key]) * k;
    now.rupee += (p.rupee - now.rupee) * k;

    // eyes: they settle, then flick somewhere else, and they get there before the head does
    glance -= dt;
    if (glance < 0) { glance = 0.5 + Math.random() * 1.9; dart = Math.random() < 0.55 ? [0, 0] : [(Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.4]; }
    if (talking) {
      now.brow += Math.min(.25, level * .17 + emphasis * .14) * k;
      dart[0] *= Math.exp(-dt * 6);
      dart[1] *= Math.exp(-dt * 6);
    }
    const fast = 1 - Math.exp(-dt * 22);
    now.look += ((want.look ?? 0) + p.look[0] + dart[0] - now.look) * fast;
    now.down += (p.look[1] + dart[1] - now.down) * fast;
    blink -= dt;
    if (blink < -0.17) blink = 1.4 + Math.random() * 3.2;
    const shut = Math.max(blink < 0 ? Math.sin((-blink / 0.17) * Math.PI) ** 0.6 : 0, p.shut);

    // the walk: feet are planted, so the pelvis rides over them
    stepping += ((Math.abs(speed) > 0.08 ? 1 : 0) - stepping) * (1 - Math.exp(-dt * 11));
    const pace = Math.abs(speed) / scale;
    const stride = 0.3 + 0.13 * Math.min(2.4, pace);
    phase += (speed / scale) * dt * (0.6 / stride);
    const breathe = Math.sin(t * 2.1) * 0.005;
    const shift = Math.sin(t * 0.55) * 0.014 * (1 - stepping);
    const bob = (-Math.cos((phase - 0.04) * Math.PI * 4) * 0.019 - 0.012) * stepping; // lowest as the heel lands
    const squat = p.slump * 0.035 + p.hop * 0.15;
    const py = -0.012 + bob - squat - Math.abs(lean.p) * 0.03 + p.hop;
    pelvis.position.set(shift + Math.sin(phase * Math.PI * 2) * 0.018 * stepping, py, -lean.p * 0.05);
    pelvis.rotation.z = -shift * 1.6 + Math.sin(phase * Math.PI * 2) * 0.03 * stepping + p.swing * 0.35;
    legs.forEach((leg, i) => {
      const u = (((phase + i * 0.5) % 1) + 1) % 1;
      const f = footfall(u, stride, 0.075);
      const stand = i === 1 ? p.foot : 0;
      const z = f.z * stepping + stand * (1 - stepping) + (i ? 0.012 : -0.012) - pelvis.position.z;
      const y = f.y * stepping + p.hop + (i === 1 ? p.foot * 0.02 : 0);
      bendLeg(leg, py, y, z, f.pitch * stepping + (p.hop > 0.01 ? 0.5 : 0) - (i === 1 ? p.foot * 0.35 : 0));
      leg.hip.rotation.z = -pelvis.rotation.z;
    });

    // the trunk leads with the chest and drags the head after it
    lean.to(p.lean + bearing * (1 - stepping) + Math.min(0.12, Math.abs(speed) * 0.05) * Math.sign(speed || 1), dt);
    twist.to(Math.sin(phase * Math.PI * 2) * -0.13 * stepping + p.swing * 0.8 + (hand.p.z - 0.2) * -0.28, dt);
    spine.rotation.set(lean.p + p.slump * 0.13 + breathe, twist.p, -pelvis.rotation.z * 0.8 + shift);
    drape?.();
    const nod = calm ? 0 : .055 * emphasis - .075 * jaw;
    head.rotation.set(
      heading[1].to(p.head[1] - lean.p * 0.55 + p.slump * 0.12 + nod, dt),
      heading[0].to(p.head[0] + now.look * 0.17 + Math.sin(t * 0.9) * 0.04 - twist.p * 0.7, dt),
      heading[2].to(p.head[2] + Math.sin(t * 1.3) * 0.02, dt),
    );
    neck.position.y = 1.225 - p.slump * 0.012 - p.shrug * 0.02;

    // hands
    const swingArm = Math.sin(phase * Math.PI * 2) * stepping;
    target.set(p.hand[0], p.hand[1] + breathe * 2, p.hand[2]);
    target.z += swingArm * 0.17 * (1 - beatK);
    hand.to(target, dt);
    reachFor(arms[1], hand.p, pole.set(0.75, -0.55, -0.6));
    if (prop.hold === "clutch") target.set(-0.115 + p.give * 0.07, 0.945 + p.give * 0.05 + breathe * 2, 0.2 + p.give * 0.2);
    else target.set(-0.27 - p.shrug * 0.14, 0.69 + p.shrug * 0.28 + p.give * 0.32 + Math.sin(phase * 4) * 0.004, 0.05 + p.give * 0.24 - swingArm * 0.15 + p.shrug * 0.12);
    other.to(target, dt);
    reachFor(arms[0], other.p, pole.set(-0.8, -0.5, -0.5));
    for (const a of arms) a.shoulder.position.y = SHOULDER + p.shrug * 0.045;
    curl.to(p.curl, dt);
    point.to(p.point, dt);
    wristTurn.to(p.twist, dt);
    arms[1].wrist.rotation.y = wristTurn.p;
    arms[0].wrist.rotation.y = prop.hold === "clutch" ? 1.2 : 0;
    fold(arms[1], curl.p, point.p);
    fold(arms[0], prop.hold === "clutch" ? 0.55 : 0.95, 0);

    // things that hang
    if (tie) tie.rotation.x = Math.min(-0.05, -0.09 + tieSwing.to(-spine.rotation.x * 0.85 + stepping * Math.sin(phase * Math.PI * 4) * 0.12, dt));
    prop.update(other.p, p, dt, t, stepping * Math.sin(phase * Math.PI * 2));
    jelly.to(0, dt);
    if (p.squash) jelly.p = Math.min(jelly.p, -0.13 * p.squash);
    body.scale.set(1 - jelly.p * 0.55, 1 + jelly.p, 1 - jelly.p * 0.55);

    api.near = p.near;
    drawFace(shut, p.wide);
  }

  function fold(a, amount, first) {
    a.fingers.forEach(({ f, tip }, i) => {
      const c = i === 0 ? amount * (1 - first) : amount;
      f.rotation.x = -c * 1.35 - 0.08;
      tip.rotation.x = -c * 1.5 - 0.06;
      f.rotation.z = (i - 1.5) * 0.09 * (1 - amount) * -a.side;
    });
    a.thumb.rotation.x = -amount * 0.9;
  }

  function drawFace(shut, wide) {
    const lid = Math.max(shut, now.lid - wide * 0.3);
    const open = Math.min(1, Math.max(jaw, now.gape));
    const shapeOf = open > 0.1 ? vowel : 0.5;
    features?.pose(now, lid);
    if (enhanced) {
      const keys = skull.morphTargetDictionary, weights = skull.morphTargetInfluences;
      weights[keys.Blink] = Math.max(0, lid);
      weights[keys.Brow] = Math.max(0, now.brow);
      weights[keys.Smile] = Math.max(0, now.smile);
      weights[keys.Jaw] = open;
    }
    const expression = features ? [now.smile, open, shapeOf] :
      [lid, now.smile, now.brow, now.tilt, now.look, now.down, open, shapeOf, now.cock, now.rupee];
    const sig = expression.map((n) => Math.round(n * 22)).join();
    if (sig === drawn) return;
    drawn = sig;
    paintFace(ctx, look, { sculpted, lid, smile: now.smile, brow: now.brow + (look.brow ?? 0) * 0.25, tilt: now.tilt, look: now.look, down: now.down, open, bright: shapeOf, cock: now.cock, rupee: now.rupee });
    if (enhanced) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = look.skin;
      ctx.fillRect(0, 0, FACE, FACE);
      ctx.restore();
    }
    tex.needsUpdate = true;
  }

  const api = {
    root,
    update,
    enhance(geometry) {
      if (!geometry || !features || enhanced || disposed || level > .05) return;
      skull.geometry.dispose();
      skull.geometry = geometry.clone();
      skull.updateMorphTargets();
      skull.name = "Face";
      head.remove(patch);
      patch.geometry.dispose();
      patch.material.dispose();
      tex.flipY = false;
      skull.material = mat("#ffffff", .6, { map: tex, rim: .5 });
      enhanced = true;
      drawn = "";
      drawFace(0, 0);
    },
    /** How far he is leaning towards the glass, for the scene to step him closer. */
    near: 0,
    mood: (name) => (want = MOODS[name] ?? MOODS.smile),
    /** Settle into a way of standing. */
    stance: (name) => (stance = STANCES[name] ?? STANCES.rest),
    /** Do one thing, or several in a row, then go back to standing. */
    idleMoves,
    act: (...names) => { queue = names.slice(1); start(names[0]); },
    get acting() { return !!act; },
    /** Ground speed in metres a second, negative when he is being pushed backwards. */
    walk: (v) => (speed = v),
    /** Loudness of his voice, and how sharp it sounds: "ee" is bright, "oo" is dark. */
    talk: (v, sharp = 0.5) => { level = v; bright = sharp; },
    /** A jolt: positive stretches him, negative squashes him. */
    jolt: (v) => (jelly.v += v),
    prop,
    /** Where his free hand is in the room, for money to fly to. */
    headPoint: (v) => head.getWorldPosition(v),
    grip: (v) => arms[1].wrist.getWorldPosition(v),
    dispose() {
      disposed = true;
      const geometries = new Set(), materials = new Set(features?.materials);
      root.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        if (o.material) [o.material].flat().forEach((m) => materials.add(m));
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => { m.map?.dispose(); m.dispose(); });
    },
  };
  return api;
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
    // Broad locks with a combed ridge that catches the window light.
    mesh(lockGeometry([[.045,.169,.114],[.001,.253,.108],[-.159,.174,.138],[-.181,.063,.047]], .047,.048,10), hair, head);
    mesh(lockGeometry([[.042,.174,.125],[.004,.158,.176],[-.113,.15,.144],[-.19,.055,.066]], .025,.025,8), hair, head);
    mesh(lockGeometry([[.029,.168,.115],[.079,.216,.139],[.173,.147,.109],[.19,.046,.053]], .04,.04,10), hair, head);
    for (const s of [-1, 1]) tuft(0.192 * s, 0.045, 0.045, 0.34, 1.15, 0.7);
  } else if (look.hairStyle === "bald") {
    const silver = mat("#bbb4aa", .6);
    for (const side of [-1, 1]) {
      const fringe = mesh(lockGeometry([[.135,.115,.104],[.215,.11,.095],[.207,.079,.029],[.194,.018,.024]], .022,.024,6), silver, head);
      fringe.scale.x = side;
    }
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
    for (const side of [-1, 1]) {
      const wave = mesh(lockGeometry([[0,.178,.13],[.08,.204,.151],[.186,.119,.068],[.187,.009,.055]], .035,.036,8), hair, head);
      wave.scale.x = side;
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
    if (look.hairStyle === "thin") {
      mesh(lockGeometry([[-.173,.087,.074],[-.085,.182,.156],[.04,.155,.17],[.163,.104,.084]], .021,.026,6), hair, head);
      for (const side of [-1, 1]) {
        const temple = mesh(lockGeometry([[.151,.132,.077],[.182,.103,.094],[.198,.071,.075],[.192,-.004,.058]], .021,.014,5), mat("#8a8177"), head);
        temple.scale.x = side;
      }
    }
    cap(1.035, 1.12, -0.62, 0.008, -0.014);
    for (const s of [-1, 1]) tuft(0.19 * s, 0.05, 0.0, 0.3, 1.3, 0.95);
  }
}

/** What he carries. It is held in front of his chest and turned towards you, whatever his arm is doing. */
function buildProp(look, chest, wrist) {
  const g = group(chest);
  const paper = (w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const sheet = (tex, w, h, parent, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const clutch = (tilt = 0) => ({
    hold: "clutch",
    update(at, p, dt, t) {
      g.position.set(at.x - 0.012, at.y + 0.035, at.z + 0.062);
      g.rotation.set(-0.22 - p.give * 0.12 + Math.sin(t * 2.1) * 0.008, 0.24 - p.give * 0.12, tilt + Math.sin(t * 1.7) * 0.012);
    },
  });
  const kind = look.prop;
  if (kind === "folder" || kind === "paper") {
    mesh(soft(0.225, 0.305, 0.02, 0.012), mat("#24425c", 0.5), g);
    const form = paper(256, 352, (x, w, h) => {
      x.fillStyle = "#fbf8ee"; x.fillRect(0, 0, w, h);
      x.fillStyle = "#1f5f8b"; x.fillRect(20, 24, 120, 16);
      x.fillStyle = "#9aa7ab"; for (let i = 0; i < 9; i++) x.fillRect(20, 66 + i * 22, i % 3 === 2 ? 130 : 214, 5);
      x.strokeStyle = "#b92c26"; x.lineWidth = 4; x.strokeRect(120, 288, 116, 40);
    });
    const s = sheet(form, 0.204, 0.281, g, 0, -0.004, 0.0115);
    mesh(soft(0.09, 0.03, 0.014, 0.006), mat("#c9a24a", 0.3, { metalness: 0.7, rim: 0 }), g, 0, 0.142, 0.012);
    const grip = clutch(.05);
    const pen = group(g, .101, .018, .022);
    const brass = mat("#ecc468", .3, { metalness: .52 });
    mesh(new THREE.CylinderGeometry(.008, .008, .15, 10), mat("#17304b"), pen);
    const cap = mesh(new THREE.CylinderGeometry(.006, .006, .024, 10), brass, pen, 0, .08, 0);
    mesh(new THREE.ConeGeometry(.008, .022, 10), brass, pen, 0, -.086, 0).rotation.z = Math.PI;
    return { ...grip, update(at, p, dt, t) {
      grip.update(at, p, dt, t);
      pen.rotation.z = -.11 - p.give * .42;
      cap.position.y = .083 - .01 * Math.sin(p.give * Math.PI) ** 8;
    }, show(tex) { s.material.map?.dispose(); s.material.map = tex; s.material.needsUpdate = true; } };
  }
  if (kind === "chart") {
    const t = paper(256, 320, (x) => {
      x.fillStyle = "#fbf8ee"; x.fillRect(0, 0, 256, 320);
      x.fillStyle = "#1f5f8b"; x.textAlign = "center";
      let size = 32;
      do x.font = `bold ${(size -= 2)}px ${look.font ?? "Mukta"}, sans-serif`; while (size > 14 && x.measureText(look.words ?? "").width > 226);
      x.fillText(look.words ?? "आपका भविष्य", 128, 42);
      [1, 2, 4, 7].forEach((n, i) => {
        for (let j = 0; j < n; j++) {
          const px = 128 + (j - (n - 1) / 2) * 33;
          const py = 86 + i * 58;
          x.fillStyle = i === 0 ? "#c0362c" : "#2f6f63";
          x.beginPath(); x.arc(px, py, 12, 0, 7); x.fill();
          if (i < 3) { x.strokeStyle = "#7a8a90"; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py + 13); x.lineTo(px - 14, py + 44); x.moveTo(px, py + 13); x.lineTo(px + 14, py + 44); x.stroke(); }
        }
      });
    });
    mesh(soft(0.282, 0.352, 0.012, 0.01), mat("#d8d2c0"), g);
    sheet(t, 0.268, 0.336, g, 0, 0, 0.0068);
    const holdChart = clutch(.04);
    const pointer = mesh(soft(.19, .007, .006, .002), mat("#df4b29"), g, 0, .06, .011);
    return { ...holdChart, update(at, p, dt, t) {
      holdChart.update(at, p, dt, t);
      pointer.visible = p.give > .1;
      pointer.position.y = .058 - .125 * p.give;
      g.rotation.y -= p.give * .2;
    } };
  }
  if (kind === "gift") {
    // A hinged two-panel holiday brochure, painted once and folded at its spine.
    const grip = clutch(.055);
    const hinge = group(g, -.102, 0, .009);
    const coast = (inside) => paper(256, 320, x => {
      x.fillStyle = inside ? "#175884" : "#197e86"; x.fillRect(0, 0, 256, 320);
      x.fillStyle = "#ffcc57"; x.beginPath(); x.arc(158, 143, 55, 0, 7); x.fill();
      x.fillStyle = "#68d3c6"; x.fillRect(0, 165, 256, 100);
      x.fillStyle = "#ffe4a9"; x.beginPath(); x.ellipse(94, 273, 205, 59, -.12, 0, 7); x.fill();
      x.strokeStyle = "#163b37"; x.lineWidth = 10;
      x.beginPath(); x.moveTo(40, 252); x.quadraticCurveTo(34, 166, 76, 109); x.stroke();
      for (let i = -2; i <= 2; i++) {
        x.beginPath(); x.moveTo(76, 109); x.quadraticCurveTo(76 + 26*i, 60, 80 + 38*i, 115 + 7*i); x.stroke();
      }
      x.textAlign = "center"; x.fillStyle = "#fff4c4"; x.font = "900 48px sans-serif";
      x.fillText(inside ? "CLUB" : "GOA", 128, 55);
      x.fillStyle = "#b44323"; x.font = "bold 32px sans-serif"; x.fillText(inside ? "₹ ₹ ₹" : "★ ★ ★", 128, 291);
    });
    for (const left of [false, true]) {
      const parent = left ? hinge : g, x = left ? -.101 : 0;
      mesh(soft(.205, .269, .008, .003), mat("#fff1bf"), parent, x, 0, 0);
      sheet(coast(left), .194, .255, parent, x, 0, .0045);
    }
    return { ...grip, update(at, p, dt, t) {
      grip.update(at, p, dt, t);
      hinge.rotation.y = 1.25 - .97 * p.give + .06 * Math.sin(t * 3);
      g.rotation.y -= .18;
    } };
  }
  if (kind === "phone") {
    mesh(soft(0.082, 0.165, 0.011, 0.012), mat("#17191c", 0.25), g);
    sheet(paper(128, 256, (x, w, h) => { const d = x.createLinearGradient(0, 0, 0, h); d.addColorStop(0, "#dcebe1"); d.addColorStop(1, "#f7f9f4"); x.fillStyle = d; x.fillRect(0, 0, w, h); x.fillStyle = "#24685a"; x.fillRect(0, 0, w, 34); x.fillStyle = "#fff"; for (let i = 0; i < 4; i++) x.fillRect(i % 2 ? 40 : 10, 52 + i * 46, 78, 32); }), 0.074, 0.152, g, 0, 0, 0.0062);
    return clutch(0.08);
  }
  if (kind === "tiffin") {
    const steel = mat("#b2c7c8", .29, { metalness: .48 });
    const enamel = mat("#156862", .4);
    for (let i = 0; i < 3; i++) {
      const y = -.175 + i * .054;
      mesh(new THREE.CylinderGeometry(.09, .085, .054, 28), i === 1 ? enamel : steel, g, 0, y, 0);
      mesh(new THREE.TorusGeometry(.089, .005, 6, 28), steel, g, 0, y + .024, 0).rotation.x = Math.PI / 2;
    }
    for (const s of [-1, 1]) mesh(soft(.012,.17,.022,.004), steel, g, .09 * s, -.115, 0);
    mesh(new THREE.TorusGeometry(.055,.008,8,22,Math.PI), steel, g, 0, -.042, 0);
    mesh(new THREE.CylinderGeometry(.086, .093, .014, 28), enamel, g, 0, -.038, 0);
    const swing = new Spring(0, 44, 6);
    return {
      hold: "carry",
      update(at, p, dt, t, step) {
        // Follow the actual palm even when the arm reaches its limit.
        g.position.set(0, -.05, .012);
        chest.worldToLocal(wrist.localToWorld(g.position));
        g.position.y -= .01;
        g.rotation.set(swing.to(step * .36 - p.give * .25, dt), .3, -.09);
      },
    };
  }
  // a cloth bag that arrives empty
  const cloth = mat("#8a4b3a", 0.95);
  const bag = mesh(new THREE.SphereGeometry(0.1, 22, 18), cloth, g, 0, -0.2, 0);
  bag.scale.set(1.0, 1.25, 0.5);
  mesh(soft(0.12, 0.05, 0.05, 0.02), cloth, g, 0, -0.09, 0);
  const strap = mesh(new THREE.TorusGeometry(0.062, 0.008, 6, 24), cloth, g, 0, -0.045, 0);
  strap.scale.y = 1.25;
  const swing = new Spring(0, 34, 2.6);
  let lastX = 0;
  return {
    hold: "carry",
    update(at, p, dt, t, step) {
      swing.v += (at.z - lastX) * -14;
      lastX = at.z;
      g.position.set(at.x, at.y - 0.03, at.z);
      g.rotation.set(swing.to(step * 0.2, dt), 0.25, Math.sin(t * 1.9) * 0.04);
    },
  };
}

export function paintFace(x, look, f) {
  const S = FACE;
  x.clearRect(0, 0, S, S);
  x.lineCap = x.lineJoin = "round";
  const ink = "#2a1a14";
  const cy = 212;
  const gap = 82;
  const skinDark = shade(look.skin, -0.32);

  // cheeks, rounder when he smiles
  for (const s of [-1, 1]) {
    const cyy = 318 - Math.max(0, f.smile) * 8;
    const g = x.createRadialGradient(256 + s * 128, cyy, 4, 256 + s * 128, cyy, 56);
    g.addColorStop(0, look.lipstick ? "rgba(206,70,70,.42)" : "rgba(176,66,50,.26)");
    g.addColorStop(1, "rgba(176,66,50,0)");
    x.fillStyle = g;
    x.fillRect(256 + s * 128 - 60, 254, 120, 124);
  }
  // the shadow under the nose, and the lines a wide smile leaves
  const under = x.createRadialGradient(256, 292, 4, 256, 292, 40);
  under.addColorStop(0, "rgba(60,20,10,.26)"); under.addColorStop(1, "rgba(60,20,10,0)");
  x.fillStyle = under; x.fillRect(206, 262, 100, 70);
  if (f.smile > 0.35 && !look.moustache) {
    x.strokeStyle = skinDark; x.globalAlpha = 0.42 * f.smile; x.lineWidth = 5;
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(256 + s * 74, 318); x.quadraticCurveTo(256 + s * 102, 340, 256 + s * 94, 372); x.stroke(); }
    x.globalAlpha = 1;
  }

  // Soft contact shadows under the moving eyelids.
  if (f.sculpted) {
    for (const s of [-1, 1]) {
      const ex = 256 + s * 94;
      const shade = x.createRadialGradient(ex, cy, 38, ex, cy, 86);
      shade.addColorStop(0, "#52230f94");
      shade.addColorStop(1, "#6b231000");
      x.fillStyle = shade;
      x.fillRect(ex - 90, cy - 90, 180, 180);
    }
  } else for (const s of [-1, 1]) {
    const ex = 256 + s * gap;
    const rx = 48, ry = 49;
    const cock = s > 0 ? f.cock ?? 0 : 0;
    const openness = Math.max(0, Math.min(1.12, 1 - f.lid + cock * 0.22));
    x.save();
    x.beginPath();
    x.ellipse(ex, cy, rx, ry, 0, 0, 7);
    x.clip();
    const white = x.createLinearGradient(0, cy - ry, 0, cy + ry);
    white.addColorStop(0, "#d9d5cb"); white.addColorStop(0.35, "#fffdf6");
    x.fillStyle = white;
    x.fillRect(ex - 60, cy - 60, 120, 120);
    const px = ex + Math.max(-1, Math.min(1, f.look)) * 15;
    const py = cy + 4 + Math.max(-1, Math.min(1, f.down ?? 0)) * 17;
    const iris = x.createRadialGradient(px, py + 7, 3, px, py, 25);
    iris.addColorStop(0, "#8a5a34"); iris.addColorStop(0.7, "#4a2a18"); iris.addColorStop(1, "#24130b");
    x.fillStyle = iris;
    x.beginPath(); x.arc(px, py, 25, 0, 7); x.fill();
    if ((f.rupee ?? 0) > 0.5) {
      x.fillStyle = "#1f7a52"; x.beginPath(); x.arc(px, py, 26, 0, 7); x.fill();
      x.fillStyle = "#ffe48a"; x.font = "800 44px Mukta, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("₹", px, py + 4);
    } else {
      x.fillStyle = "#0f0805";
      x.beginPath(); x.arc(px, py, 13, 0, 7); x.fill();
      x.fillStyle = "#fff";
      x.beginPath(); x.arc(px - 8, py - 10, 7, 0, 7); x.fill();
      x.globalAlpha = 0.6; x.beginPath(); x.arc(px + 9, py + 9, 3.4, 0, 7); x.fill(); x.globalAlpha = 1;
    }
    // lids come down from the top and a little from below
    x.fillStyle = shade(look.skin, -0.1);
    const top = cy - ry + 2 * ry * (1 - openness) * 0.92;
    x.beginPath();
    x.moveTo(ex - 60, cy - 70); x.lineTo(ex + 60, cy - 70); x.lineTo(ex + 60, top + s * f.tilt * -9);
    x.quadraticCurveTo(ex, top + 7, ex - 60, top + s * f.tilt * 9);
    x.closePath(); x.fill();
    if (f.smile > 0.5) { x.beginPath(); x.ellipse(ex, cy + ry + 14, 52, 24 * f.smile, 0, 0, 7); x.fill(); }
    x.restore();
    // lash line and the fold above it
    x.strokeStyle = ink;
    x.lineWidth = look.lipstick ? 9 : 6.5;
    x.beginPath();
    const ty = Math.min(cy + ry * 0.6, top);
    const half = Math.sqrt(Math.max(0, 1 - ((ty - cy) / ry) ** 2)) * rx;
    if (openness < 0.12) { x.moveTo(ex - rx, cy + 12); x.quadraticCurveTo(ex, cy + 26, ex + rx, cy + 12); }
    else if (half < 8) x.arc(ex, cy, rx, Math.PI * 1.12, Math.PI * 1.88);
    else { x.moveTo(ex - half - 3, ty + s * f.tilt * 8); x.quadraticCurveTo(ex, ty + 5, ex + half + 3, ty - s * f.tilt * 8); }
    x.stroke();
    if (look.lipstick) { x.lineWidth = 6; for (const [a, b2, c, d] of [[38, -14, 54, -28], [32, -26, 45, -42]]) { x.beginPath(); x.moveTo(ex + s * a, cy + b2); x.lineTo(ex + s * c, cy + d); x.stroke(); } }
    if (openness > 0.4) { x.strokeStyle = skinDark; x.globalAlpha = 0.4; x.lineWidth = 4; x.beginPath(); x.arc(ex, cy + 2, rx + 9, Math.PI * 1.2, Math.PI * 1.8); x.stroke(); x.globalAlpha = 1; }

    // brows
    x.strokeStyle = look.hairStyle === "bald" ? "#77736f" : look.hair;
    x.lineWidth = look.lipstick ? 9 : 17;
    const by = cy - 68 - f.brow * 24 - cock * 24;
    x.beginPath();
    x.moveTo(ex - s * 40, by + 4 - f.tilt * 24);
    x.quadraticCurveTo(ex, by - 13 - cock * 10, ex + s * 42, by + 6 + f.tilt * 13);
    x.stroke();
  }

  // mouth: wide and flat for "ee", small and round for "oo"
  const my = 366;
  const round = f.open > 0.1 ? Math.max(0, 0.5 - f.bright) * 2 : 0;
  const spread = f.open > 0.1 ? Math.max(0, f.bright - 0.5) * 2 : 0;
  const wide = (56 + f.smile * 16 - f.open * 9) * (1 - round * 0.42) + spread * 12;
  const curve = f.smile * 30 * (1 - round * 0.6);
  const drop = (8 + f.open * 58) * (1 - spread * 0.28) + round * 8;
  if (f.open > 0.08) {
    const lips = new Path2D();
    const topY = my - curve * 0.35 - round * 8;
    lips.moveTo(256 - wide, topY);
    lips.quadraticCurveTo(256, my + curve * 0.45 - round * 22, 256 + wide, topY);
    lips.bezierCurveTo(256 + wide * (0.8 + round * 0.25), my + drop * 1.25 + curve * 0.3, 256 - wide * (0.8 + round * 0.25), my + drop * 1.25 + curve * 0.3, 256 - wide, topY);
    lips.closePath();
    x.fillStyle = "#4b100f";
    x.fill(lips);
    x.save();
    x.clip(lips);
    x.fillStyle = "#c4544c"; x.beginPath(); x.ellipse(256, my + drop * 1.05 + 6, 38, 22, 0, 0, 7); x.fill();
    x.fillStyle = "#fffaf0"; x.beginPath(); x.moveTo(176, my - 44); x.lineTo(336, my - 44); x.lineTo(336, my + curve * 0.12 - round * 10); x.quadraticCurveTo(256, my + 9 + curve * 0.34 - round * 20, 176, my + curve * 0.12 - round * 10); x.closePath(); x.fill();
    x.restore();
    x.strokeStyle = look.lipstick ? "#b3202a" : shade(look.skin, -0.42);
    x.lineWidth = look.lipstick ? 11 : 6;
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
    x.lineWidth = 2; x.strokeStyle = "rgba(60,40,30,.25)";
    for (const i of [-2, -1, 0, 1, 2]) { x.beginPath(); x.moveTo(256 + i * 17, my + curve * 0.1); x.lineTo(256 + i * 16, my + curve * (0.95 - Math.abs(i) * 0.14)); x.stroke(); }
  } else {
    x.strokeStyle = look.lipstick ? "#b3202a" : ink;
    x.lineWidth = look.lipstick ? 12 : 8;
    x.beginPath();
    x.moveTo(256 - wide * 0.8, my - curve * 0.4);
    x.quadraticCurveTo(256, my + curve, 256 + wide * 0.8, my - curve * 0.4);
    x.stroke();
  }

  if (look.moustache && !f.sculpted) {
    const lift = f.open * -7;
    const g = x.createLinearGradient(0, 306, 0, 352);
    const tone = look.hairStyle === "bald" ? "#8d8a86" : look.hair;
    g.addColorStop(0, shade(tone, 0.25)); g.addColorStop(1, tone);
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(256, 316 + lift);
    x.bezierCurveTo(300, 302 + lift, 340, 324 + lift, 356, 346 + lift - f.smile * 12);
    x.bezierCurveTo(324, 356 + lift, 286, 354 + lift, 256, 340 + lift);
    x.bezierCurveTo(226, 354 + lift, 188, 356 + lift, 156, 346 + lift - f.smile * 12);
    x.bezierCurveTo(172, 324 + lift, 212, 302 + lift, 256, 316 + lift);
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
