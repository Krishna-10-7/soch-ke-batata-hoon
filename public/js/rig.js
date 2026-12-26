// How a body moves: springs, legs that plant their feet, arms that reach for a point, and the
// small library of things a door-to-door seller does with his hands.
import * as THREE from "../vendor/three.js";

const DOWN = new THREE.Vector3(0, -1, 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ease = (k) => k * k * (3 - 2 * k);
/** 0 before a, 1 after b, smooth in between. */
export const ramp = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1));
/** Up between a and b, held, and down again between c and d. */
export const bump = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));

/** A number that arrives with a little overshoot, the way a real arm or a real tie does. */
export class Spring {
  constructor(value = 0, stiffness = 90, damping = 13) {
    this.p = value; this.v = 0; this.k = stiffness; this.c = damping;
  }
  to(target, dt) {
    this.v += ((target - this.p) * this.k - this.v * this.c) * dt;
    return (this.p += this.v * dt);
  }
}

export class Spring3 {
  constructor(x, y, z, stiffness = 110, damping = 15) {
    this.p = new THREE.Vector3(x, y, z); this.v = new THREE.Vector3(); this.k = stiffness; this.c = damping;
  }
  to(t, dt) {
    for (const a of ["x", "y", "z"]) {
      this.v[a] += ((t[a] - this.p[a]) * this.k - this.v[a] * this.c) * dt;
      this.p[a] += this.v[a] * dt;
    }
    return this.p;
  }
}

// ---- legs --------------------------------------------------------------------------------------------

export const LEG = { hip: 0.7, thigh: 0.325, shin: 0.325, ankle: 0.06 };

/** Bends one leg so that its ankle is at (y, z), with the knee in front. Both are measured from the ground under the hip. */
export function bendLeg(leg, pelvisY, y, z, pitch = 0) {
  const dy = LEG.hip + pelvisY - (y + LEG.ankle);
  const d = clamp(Math.hypot(dy, z), 0.12, LEG.thigh + LEG.shin - 0.0015);
  const lean = Math.atan2(z, dy);
  const open = Math.acos(clamp((LEG.thigh ** 2 + d * d - LEG.shin ** 2) / (2 * LEG.thigh * d), -1, 1));
  const knee = Math.acos(clamp((LEG.thigh ** 2 + LEG.shin ** 2 - d * d) / (2 * LEG.thigh * LEG.shin), -1, 1));
  leg.hip.rotation.x = -(lean + open);
  leg.knee.rotation.x = Math.PI - knee;
  leg.ankle.rotation.x = -leg.hip.rotation.x - leg.knee.rotation.x + pitch;
}

/** Where one foot is in a step. u runs from 0 to 1: on the ground until 0.6, then through the air. */
export function footfall(u, stride, lift) {
  if (u < 0.6) {
    const k = u / 0.6;
    return { z: stride * (0.5 - k), y: 0, pitch: k < 0.18 ? -0.38 * (1 - k / 0.18) : k > 0.72 ? 0.62 * ((k - 0.72) / 0.28) : 0 };
  }
  const k = (u - 0.6) / 0.4;
  return { z: stride * (-0.5 + ease(k)), y: Math.sin(k * Math.PI) * lift, pitch: 0.62 * (1 - k) - 0.38 * k };
}

// ---- arms --------------------------------------------------------------------------------------------

export const ARM = { upper: 0.25, fore: 0.245 };
const v = new THREE.Vector3();
const dir = new THREE.Vector3();
const side = new THREE.Vector3();
const elbowAt = new THREE.Vector3();
const reach = new THREE.Vector3();
const upperQ = new THREE.Quaternion();
const foreQ = new THREE.Quaternion();

/** Puts a hand at a point in chest space, with the elbow bending towards `pole`. */
export function reachFor(arm, target, pole) {
  const { upper: A, fore: B } = ARM;
  v.copy(target).sub(arm.shoulder.position);
  const d = clamp(v.length(), 0.07, A + B - 0.003);
  dir.copy(v).normalize();
  const cos = clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1);
  side.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  elbowAt.copy(dir).multiplyScalar(A * cos).addScaledVector(side, A * Math.sqrt(1 - cos * cos));
  reach.copy(dir).multiplyScalar(d).sub(elbowAt).normalize();
  upperQ.setFromUnitVectors(DOWN, elbowAt.normalize());
  foreQ.setFromUnitVectors(DOWN, reach);
  arm.shoulder.quaternion.copy(upperQ);
  arm.elbow.quaternion.copy(upperQ.invert().multiply(foreQ));
}

// ---- what he does with his hands -----------------------------------------------------------------------
// Points are in chest space for the free hand (the one on the right of the picture), in metres:
// x away from the body, y up from the floor, z towards you. `curl` closes the fingers, `point`
// keeps the first one straight, `twist` turns the wrist. `give` pushes whatever he is carrying at
// you. head: [turn, nod, tilt]. look: [across, down] moves only the eyes.

const REST = { hand: [0.27, 0.69, 0.05], curl: 0.35, twist: 0 };

/** Poses he settles into and holds. */
export const STANCES = {
  rest: { ...REST },
  sell: { hand: [0.29, 0.93, 0.27], curl: 0.12, twist: -1.35, lean: 0.05 },
  plead: { hand: [0.12, 1.07, 0.25], curl: 0.1, twist: -0.4, lean: 0.07, head: [0, 0.05, 0.14] },
  sly: { hand: [0.2, 0.98, 0.24], curl: 0.75, twist: -0.5, lean: 0.11, give: 0.5, head: [-0.12, 0.08, 0.13] },
  wedge: { hand: [0.33, 1.2, 0.2], curl: 0.1, twist: 0.5, lean: 0.24, head: [0.1, -0.04, -0.2], foot: 0.3 },
  inside: { hand: [0.33, 0.96, 0.22], curl: 0.1, twist: -1.3, lean: 0.02 },
  beaten: { hand: [0.24, 0.67, 0.09], curl: 0.5, twist: 0, lean: 0.1, slump: 1, head: [0, 0.1, 0.07] },
};

const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

/** Things he does once. Each gives a pose for the time since it began, over whatever stance he is in. */
// The free hand points, the other hand keeps the prop attached.
export const ACTS = {
  pitchChart: { time: 2.1, at: t => ({
    k: bump(t, 0, .45, 1.7, 2.1), hand: [.105, 1.12 - .16 * ramp(t, .65, 1.5), .47],
    curl: .87, point: 1, twist: -.65, give: .85, head: [-.15, .16, -.08], look: [-.38, .56], lean: .08,
  }) },
  pocket: { time: 2.5, at: t => {
    const open = ramp(t, .9, 1.55);
    return { k: bump(t, 0, .36, 1.95, 2.5), hand: [.215 + .1 * open, .66 + .32 * open + .019 * Math.sin(16 * t), .11 + .23 * open],
      curl: .84 * (1 - open), twist: -.35 + 2 * open, shrug: .56 * open, head: [.2, .28 - open * .3, .16], look: [.36, .82 * (1 - open)], slump: .35 };
  } },
  greet: { time: 1.35, at: (t) => { const k = bump(t, 0, 0.28, 1.05, 1.35); return { k, hand: [0.37 + Math.sin(t * 15) * 0.055 * k, 1.38, 0.17], curl: 0, twist: 2.9, head: [0, -0.05, 0.12 * Math.sin(t * 7)] }; } },
  heart: { time: 1.7, at: (t) => ({ k: bump(t, 0, 0.3, 1.3, 1.7), hand: [0.03, 1.06, 0.185], curl: 0.12, twist: -0.5, head: [0.05, 0.02, 0.2], lean: -0.04 }) },
  watch: { time: 1.9, at: (t) => { const k = bump(t, 0, 0.35, 1.45, 1.9); return { k, hand: [0.05, 1.05, 0.26], curl: 0.8, twist: -1.3, head: [-0.08, 0.3, 0], look: [-0.15, 0.9] }; } },
  comb: { time: 2.3, at: (t) => { const k = bump(t, 0, 0.35, 1.9, 2.3); const s = Math.sin(t * 6.2); return { k, hand: [0.2, 1.62 + s * 0.035, 0.12 - s * 0.05], curl: 0.35, twist: 2.4, head: [-0.24, 0.05, 0.16], look: [0.25, -0.1] }; } },
  tie: { time: 1.5, at: (t) => { const k = bump(t, 0, 0.3, 1.15, 1.5); return { k, hand: [0.035 + Math.sin(t * 13) * 0.02 * k, 1.155, 0.19], curl: 0.75, twist: -0.4, head: [0, -0.17, Math.sin(t * 6) * 0.1], look: [0, -0.1] }; } },
  peer: { time: 2.6, at: (t) => { const k = bump(t, 0, 0.55, 2.0, 2.6); return { k, hand: [0.27, 1.42, 0.2], curl: 0.05, twist: 1.6, lean: 0.2, near: 0.2, head: [Math.sin(t * 2.6) * 0.17, -0.18, Math.sin(t * 1.9) * 0.12], look: [Math.sin(t * 3.3) * 0.8, 0.1], wide: 0.5 }; } },
  think: { time: 1.8, at: (t) => ({ k: bump(t, 0, 0.35, 1.4, 1.8), hand: [0.05, 1.235, 0.235], curl: 0.7, point: 1, twist: -0.2, head: [0.14, -0.1, 0.12], look: [0.65, -0.7] }) },
  knock: { time: 1.25, at: (t) => { const k = bump(t, 0, 0.25, 0.95, 1.25); const hit = Math.max(0, Math.sin((t - 0.25) * 18)) * (t > 0.25 && t < 0.95 ? 1 : 0); return { k, hand: [0.2, 1.22, 0.3 + hit * 0.1], curl: 1, twist: 0.2, lean: 0.1, near: 0.12 }; } },
  bell: { time: 0.95, at: (t) => ({ k: bump(t, 0, 0.36, 0.62, 0.95), hand: [0.44, 1.2, 0.42], curl: 0.9, point: 1, twist: 0, lean: 0.09, head: [0.35, 0, 0], look: [0.5, 0] }) },
  offer: { time: 1.5, at: (t) => ({ k: bump(t, 0, 0.35, 1.1, 1.5), hand: [0.16, 0.96, 0.4], curl: 0.8, point: 1, twist: -0.5, give: 1, lean: 0.14, head: [0, 0.1, 0.1] }) },
  wipe: { time: 1.8, at: (t) => { const k = bump(t, 0, 0.35, 1.4, 1.8); const s = ramp(t, 0.35, 1.25); return { k, hand: [-0.08 + s * 0.24, 1.565, 0.24], curl: 0.55, twist: 1.3, slump: 0.6, head: [0.1 - s * 0.2, 0.12, 0], look: [0, 0.4], shut: 0.7 }; } },
  read: { time: 0.85, at: (t) => ({ k: bump(t, 0, 0.2, 0.65, 0.85), hand: [0.2, 1.24, 0.3], curl: 0.85, point: 1, twist: -0.1, lean: 0.1, head: [-0.3, 0.24, 0.05], look: [-0.4, 0.4] }) },
  shrug: { time: 1.2, at: (t) => { const k = bump(t, 0, 0.22, 0.75, 1.2); return { k, hand: [0.42, 0.99, 0.2], curl: 0, twist: -1.7, shrug: 1, head: [0, 0.04, 0.24], look: [0, -0.4] }; } },
  // the door has just met his nose
  bonk: { time: 2.2, at: (t) => { const k = bump(t, 0, 0.09, 1.7, 2.2); const jolt = Math.exp(-t * 6); return { k, hand: [0.035, 1.44, 0.25], curl: 0.35, twist: 0.3, lean: -0.24 * jolt, head: [Math.sin(t * 30) * 0.12 * jolt, -0.4 * jolt + 0.1, 0.05], look: [0, 0], shut: t < 0.5 ? 0.9 : 0.3, squash: jolt }; } },
  // money is coming
  grab: { time: 1.6, at: (t) => { const k = bump(t, 0, 0.22, 1.15, 1.6); const s = Math.sin(t * 13); return { k, hand: [0.36 + s * 0.06, 1.12 + Math.abs(s) * 0.12, 0.3], curl: 0.5 - 0.5 * s, twist: -1.2, lean: 0.06, rupee: 1, head: [0.16, 0.02, 0], look: [0.5, 0.1] }; } },
  // he has won
  dance: { time: 2.4, at: (t) => { const k = bump(t, 0, 0.15, 2.05, 2.4); const b = Math.abs(Math.sin(t * 7.2)); return { k, hand: [0.31, 1.34 + b * 0.16, 0.16], curl: 1, twist: 2.4, hop: b * 0.085, swing: Math.sin(t * 7.2) * 0.2, give: 0.35 + b * 0.3, rupee: ramp(t, 0, 0.2), head: [0, -0.1, Math.sin(t * 7.2) * 0.16] }; } },
  sign: { time: 1.4, at: (t) => { const k = bump(t, 0, 0.3, 1.1, 1.4); const s = t * 16; return { k, hand: [0.02 + Math.cos(s) * 0.03, 0.98 + Math.sin(s * 1.6) * 0.02, 0.37], curl: 0.85, point: 0.6, twist: -0.4, give: 0.9, lean: 0.1, head: [-0.05, 0.22, 0], look: [-0.2, 0.8] }; } },
};

/** The little movements that go with talking. The next one starts on a loud syllable, so hands and words agree. */
export const BEATS = [
  { hand: [0.33, 1.0, 0.29], curl: 0.05, twist: -1.5 },
  { hand: [0.17, 1.08, 0.31], curl: 0.8, point: 0.2, twist: -0.6 },
  { hand: [0.41, 1.08, 0.2], curl: 0, twist: -1.7 },
  { hand: [0.23, 1.14, 0.29], curl: 0.85, point: 1, twist: -0.2 },
  { hand: [0.14, 0.97, 0.29], curl: 0.1, twist: -0.9 },
  { hand: [0.36, 0.92, 0.3], curl: 0.25, twist: -1.2 },
];

const KEYS = { lean: 0, give: 0, slump: 0, shrug: 0, hop: 0, swing: 0, near: 0, rupee: 0, shut: 0, wide: 0, foot: 0, squash: 0, point: 0 };

/** One pose from a stance, a beat of talking and an act, in that order of importance. */
export function blend(stance, beat, beatK, act, t) {
  const out = { ...KEYS, ...stance, hand: stance.hand, head: stance.head ?? [0, 0, 0], look: [0, 0] };
  const over = (p, k) => {
    out.hand = mix(out.hand, p.hand, k);
    out.head = mix(out.head, p.head ?? out.head, k);
    out.look = mix(out.look, p.look ?? [0, 0], k);
    for (const key of ["curl", "twist"]) out[key] += (p[key] - out[key]) * k;
    for (const key in KEYS) if (p[key] !== undefined) out[key] += (p[key] - out[key]) * k;
  };
  if (beatK > 0.001) over({ ...beat, point: beat.point ?? 0 }, beatK);
  if (act) {
    const p = act.at(t);
    over({ point: 0, ...p }, p.k);
  }
  return out;
}
