// What the Demon Rani wears, made in code: a closed breastplate with the red diamond, shoulders like broken towers,
// the high collar, guards of arms and hands with golden claws, crown, horns and chains. Every piece can break off.
// Horns, towers, collar and chains are the very shapes of the figure behind the mountains, see far-body.js.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { chain, collarBlade, HORN, horn, MATTERS } from './far-body.js';

// What a corner is made of; rani-shape.js paints each in its own way
export const STUFF = { skin: 0, suit: 1, brow: 2, iron: 3, gold: 4, gem: 5, horn: 6, cloth: 7, lash: 8, lid: 9 };
export const TO_FAR = { scale: 0.75, eyes: 1.66, high: 0.4 }; // one metre of the model in the measure of far-body.js
const { scale: K, eyes: EYES, high: HIGH } = TO_FAR;
export const GEM = new THREE.Vector3(0, 1.744, 0.079); // the diamond on her brow, set in the front of the crown

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Gives a geometry what the paint needs. crack: where red light may run in it, one number or one for each corner
export function stuff(geometry, what, crack = 0) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!made.attributes.normal) made.computeVertexNormals();
  const count = made.attributes.position.count;
  made.setAttribute('matter', new THREE.BufferAttribute(new Float32Array(count).fill(STUFF[what]), 1));
  made.setAttribute('crack', new THREE.BufferAttribute(typeof crack === 'number' ? new Float32Array(count).fill(crack) : crack, 1));
  for (const name of Object.keys(made.attributes)) if (!['position', 'normal', 'matter', 'crack'].includes(name)) made.deleteAttribute(name);
  return made;
}

// A shape of the far figure, in the measure of her body
function fromFar(geometry) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const { matter, loose, position } = made.attributes;
  const what = matter.getX(0) === MATTERS.gold ? 'gold' : matter.getX(0) === MATTERS.horn ? 'horn' : 'iron';
  const crack = what === 'horn' ? Float32Array.from({ length: position.count }, (_, i) => 1.2 - loose.getX(i)) : what === 'iron' ? 0.7 : 0;
  made.translate(0, -HIGH, 0).scale(1 / K, 1 / K, 1 / K).translate(0, EYES, 0);
  return stuff(made, what, crack);
}

// Rings one above the other round the trunk, with a ridge down the front. levels: [y, half wide, to the front, to the back]
function shell(levels, { sides = 28, ridge = 0.012, what = 'iron', crack = 0.6, open = false } = {}) {
  const rings = levels.map(([y, wide, front, back]) => Array.from({ length: sides + 1 }, (_, i) => {
    const angle = (i / sides) * Math.PI * 2 - Math.PI;
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const x = Math.sign(s) * Math.abs(s) ** 0.8 * wide;
    const keel = c > 0 ? ridge * Math.max(0, 1 - Math.abs(angle) * 2.4) : 0;
    return V(x, y, Math.sign(c) * Math.abs(c) ** 0.8 * (c > 0 ? front : back) - 0.012 + keel);
  }));
  const places = [];
  for (let r = 1; r < rings.length; r++) for (let i = 0; i < sides; i++) {
    const [a, b, d, e] = [rings[r - 1][i], rings[r - 1][i + 1], rings[r][i], rings[r][i + 1]];
    places.push(a, d, b, b, d, e); // the rings come from above, so these look outwards
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(places);
  geometry.computeVertexNormals();
  const made = stuff(geometry, what, open ? 0 : crack);
  return made;
}

// A golden rim along one level of such a shell
function rim([y, wide, front, back], thick = 0.0055, ridge = 0.012, lift = 0) {
  const places = Array.from({ length: 33 }, (_, i) => {
    const angle = (i / 32) * Math.PI * 2 - Math.PI;
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const keel = c > 0 ? ridge * Math.max(0, 1 - Math.abs(angle) * 2.4) : 0;
    return [Math.sign(s) * Math.abs(s) ** 0.8 * wide * 1.015, y + lift * Math.max(0, c) * Math.max(0, 1 - Math.abs(s) * 1.5), Math.sign(c) * Math.abs(c) ** 0.8 * (c > 0 ? front : back) * 1.02 - 0.012 + keel];
  });
  return goldLine(places, thick, 36, 'gold', 4);
}

const goldLine = (places, thick, steps = 12, what = 'gold', sides = 4) => {
  const curve = new THREE.CatmullRomCurve3(places.map((p) => V(...p)));
  return stuff(new THREE.TubeGeometry(curve, steps, thick, sides), what);
};

// A tube along the arm, which runs along x. levels: [x, how thick]
function sleeve(levels, side, y, z, what = 'iron', crack = 0.6, sides = 12) {
  const profile = levels.map(([x, r]) => new THREE.Vector2(r, x));
  const made = new THREE.LatheGeometry(profile, sides);
  made.rotateZ(-side * Math.PI / 2); // +y of the profile goes along side * x
  made.translate(0, y, z);
  made.computeVertexNormals();
  return stuff(made, what, crack);
}

// A dome of one shoulder plate with its golden edge
function plate(side, x, y, wide, high, deep, tilt) {
  const dome = new THREE.SphereGeometry(1, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(wide, high, deep);
  const edge = new THREE.TorusGeometry(1, 0.06, 4, 20).rotateX(Math.PI / 2).scale(wide, 0.09, deep);
  return [stuff(dome, 'iron', 0.8), stuff(edge, 'gold')].map((g) => g.rotateZ(-side * tilt).translate(side * x, y, -0.02));
}

// A point of metal from foot to tip
function spike(foot, tip, thick, what = 'gold') {
  const along = V(...tip).sub(V(...foot));
  const made = new THREE.ConeGeometry(thick, along.length(), 6, 1, true);
  made.translate(0, along.length() / 2, 0);
  made.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), along.normalize()));
  made.translate(...foot);
  made.computeVertexNormals();
  return stuff(made, what);
}

// A cut stone: two points and a belt of eight
export function stone(wide, high, deep) {
  const made = new THREE.SphereGeometry(1, 8, 2).toNonIndexed().scale(wide, high, deep);
  made.computeVertexNormals();
  return stuff(made, 'gem');
}

// One curved plate of a shoulder, the n-th from below. It lies over the shoulder from front to back; its outer
// edge is drawn up into a point, and a golden rim runs along it.
export function pauldron(side, n, across = 14, out = 5) {
  const [inner, far, rise, deep] = [[0.13, 0.27, 0.035, 0.115], [0.125, 0.3, 0.085, 0.102], [0.12, 0.315, 0.15, 0.085], [0.115, 0.31, 0.23, 0.062]][n];
  const at = (u, v) => { // u: from the back to the front, -1 to 1; v: from the neck outwards
    const round = Math.cos(u * Math.PI / 2);
    const point = Math.max(0, 1 - Math.abs(u) * 1.6) ** 1.5;
    const x = inner + (far - inner + 0.035 * point) * v * (0.72 + 0.28 * round);
    const y = 1.455 + 0.022 * n + 0.05 * Math.sin(v * Math.PI * 0.8) * round - 0.045 * (1 - round) + rise * v ** 2.6 * (0.3 + 0.7 * point);
    return V(side * x, y, -0.02 + u * deep * (1 - 0.15 * v));
  };
  const places = [];
  for (let j = 0; j < out; j++) for (let i = 0; i < across; i++) {
    const [u0, u1] = [(i / across) * 2 - 1, ((i + 1) / across) * 2 - 1];
    const [a, b, c, d] = [at(u0, j / out), at(u1, j / out), at(u0, (j + 1) / out), at(u1, (j + 1) / out)];
    places.push(...(side > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
  }
  const dome = mergeVertices(new THREE.BufferGeometry().setFromPoints(places), 1e-5);
  dome.computeVertexNormals(); // smooth, so that no facets show
  const edge = Array.from({ length: across + 1 }, (_, i) => at((i / across) * 2 - 1, 1).toArray());
  return mergeGeometries([stuff(dome, 'iron', n === 0 ? 0.8 : 0.35), goldLine(edge, 0.0052, across * 2)]);
}

// ---- The pieces. Each hangs on one bone; group says what breaks off together. ----
export function armour(joints) {
  const list = [];
  const add = (name, bone, group, geometries) => list.push({ name, bone, group, geometry: mergeGeometries(geometries.flat()) });

  // Breast and back: one closed, stiff shell from the neck to the waist
  const BREAST = [[1.485, 0.058, 0.05, 0.075], [1.462, 0.105, 0.085, 0.09], [1.43, 0.15, 0.118, 0.1], [1.37, 0.15, 0.145, 0.11], [1.31, 0.132, 0.14, 0.108], [1.262, 0.113, 0.12, 0.098]];
  const gem = [
    stone(0.026, 0.038, 0.018).translate(0, 1.372, 0.148),
    ...[[0, 0.052, 0.034, 0], [0.034, 0, 0, -0.052], [0, -0.052, -0.034, 0], [-0.034, 0, 0, 0.052]].map(([x, y, x2, y2]) => goldLine([[x, 1.372 + y, 0.146], [x2, 1.372 + y2, 0.146]], 0.0048, 2)),
    ...[-1, 1].flatMap((s) => [[0.075, 0.062], [0.105, 0.028], [0.09, -0.012]].map(([x, y]) => spike([s * 0.032, 1.372 + y * 0.35, 0.142], [s * x, 1.372 + y, 0.128], 0.006))),
  ];
  add('breast', 'spine_03', 'breast', [shell(BREAST), rim(BREAST[0], 0.006), rim(BREAST[5], 0.0055),
    ...[-1, 1].flatMap((s) => [
      goldLine([[0, 1.318, 0.146], [s * 0.05, 1.352, 0.14], [s * 0.1, 1.405, 0.123], [s * 0.138, 1.438, 0.08]], 0.0038),
      goldLine([[0, 1.288, 0.14], [s * 0.05, 1.312, 0.133], [s * 0.098, 1.348, 0.116], [s * 0.138, 1.37, 0.074]], 0.0026),
    ])]);
  add('heart', 'spine_03', 'breast', [gem]);
  const WAIST = [[1.275, 0.108, 0.108, 0.09], [1.2, 0.094, 0.098, 0.085], [1.12, 0.09, 0.096, 0.085], [1.07, 0.105, 0.105, 0.095]];
  add('waist', 'spine_01', 'waist', [shell(WAIST, { crack: 1 }), ...[1, 2].map((i) => rim(WAIST[i], 0.004, 0.012, -0.022))]);
  const HIPS = [[1.085, 0.108, 0.108, 0.098], [1.02, 0.15, 0.125, 0.125], [0.94, 0.185, 0.14, 0.145], [0.86, 0.2, 0.15, 0.155]];
  add('fauld', 'pelvis', 'waist', [shell(HIPS), rim(HIPS[0], 0.01), rim(HIPS[3], 0.006, 0.012, -0.05)]);
  // Round her throat a high closed collar with a golden edge
  const GORGET = [[1.548, 0.05, 0.043, 0.055], [1.52, 0.052, 0.046, 0.06], [1.488, 0.068, 0.058, 0.078], [1.462, 0.108, 0.09, 0.092]];
  add('gorget', 'spine_03', 'gorget', [shell(GORGET, { ridge: 0.006, crack: 0 }), rim(GORGET[0], 0.0042, 0.006, -0.012), rim(GORGET[2], 0.0035, 0.006, -0.02),
    stone(0.009, 0.013, 0.007).translate(0, 1.5, 0.046)]);

  for (const [s, L] of [[1, 'l'], [-1, 'r']]) {
    const [shoulder, elbow, wrist] = [joints[`upperarm_${L}`], joints[`lowerarm_${L}`], joints[`hand_${L}`]];
    // Shoulders of layered curved plates, each higher and further out, their ends rising to points like towers
    add(`plate_${L}`, `clavicle_${L}`, `shoulder_${L}`, [pauldron(s, 0), pauldron(s, 1)]);
    add(`towerIn_${L}`, `clavicle_${L}`, `tower_${L}`, [pauldron(s, 2)]);
    add(`towerOut_${L}`, `clavicle_${L}`, `tower_${L}`, [pauldron(s, 3)]);
    add(`plateLow_${L}`, `upperarm_${L}`, `shoulder_${L}`, [plate(s, 0.29, 1.428, 0.068, 0.046, 0.07, 0.15)]);
    // The collar of pointed plates behind her head
    add(`collar_${L}`, 'spine_03', `collar_${L}`, [[0, 1, 2, 3].map((n) => fromFar(collarBlade(s, n))),
      [0, 1, 2, 3].map((n) => {
        const lean = s * (0.16 + n * 0.23);
        const long = 0.17 - n * 0.024;
        const at = (share) => [(s * (0.035 + n * 0.03) + Math.sin(lean) * long * share) / K, (0.285 + Math.cos(lean) * long * share - HIGH) / K + EYES, (-0.062 - 0.02 * Math.sin(share * 3) + 0.006) / K];
        return goldLine([at(0.15), at(0.55), at(0.99)], 0.0042, 8);
      })]);
    // Arms
    const ax = Math.abs(shoulder.x);
    add(`upperguard_${L}`, `upperarm_${L}`, `arm_${L}`, [sleeve([[ax + 0.03, 0.05], [ax + 0.1, 0.047], [ax + 0.17, 0.042], [ax + 0.215, 0.045]], s, shoulder.y, shoulder.z),
      sleeve([[ax + 0.205, 0.047], [ax + 0.215, 0.049], [ax + 0.225, 0.046]], s, shoulder.y, shoulder.z, 'gold', 0)]);
    const [ex, wx] = [Math.abs(elbow.x), Math.abs(wrist.x)];
    add(`vambrace_${L}`, `lowerarm_${L}`, `arm_${L}`, [
      sleeve([[ex - 0.02, 0.034], [ex + 0.02, 0.046], [ex + 0.09, 0.042], [wx - 0.07, 0.029], [wx - 0.02, 0.033], [wx - 0.004, 0.038]], s, elbow.y, elbow.z, 'iron', 1),
      sleeve([[wx - 0.012, 0.038], [wx - 0.004, 0.042], [wx + 0.004, 0.036]], s, wrist.y, wrist.z, 'gold', 0),
      sleeve([[ex + 0.02, 0.048], [ex + 0.03, 0.05], [ex + 0.04, 0.047]], s, elbow.y, elbow.z, 'gold', 0),
      spike([s * (ex + 0.02), elbow.y, elbow.z - 0.035], [s * (ex - 0.07), elbow.y + 0.02, elbow.z - 0.11], 0.015),
      goldLine([[s * (ex + 0.05), elbow.y + 0.045, elbow.z], [s * (ex + 0.14), elbow.y + 0.038, elbow.z + 0.006], [s * (wx - 0.03), wrist.y + 0.032, wrist.z]], 0.0035),
    ]);
    add(`handguard_${L}`, `hand_${L}`, `hand_${L}`, [
      stuff(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.042, 0.018, 0.04).translate(wrist.x + s * 0.042, wrist.y + 0.008, wrist.z), 'iron', 1),
      stone(0.011, 0.007, 0.011).translate(wrist.x + s * 0.045, wrist.y + 0.028, wrist.z),
    ]);
    // A golden claw on each finger
    for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      const [a, b] = [joints[`${finger}_01_${L}`], joints[`${finger}_02_${L}`]];
      const along = b.clone().sub(a).normalize();
      const foot = b.clone().addScaledVector(along, 0.006);
      const tip = b.clone().addScaledVector(along, finger === 'thumb' ? 0.044 : 0.052);
      tip.y -= 0.01;
      add(`claw_${finger}_${L}`, `${finger}_02_${L}`, `hand_${L}`, [spike(foot.toArray(), tip.toArray(), 0.0095)]);
    }
  }

  // The crown: a band with tall points, the highest in the middle
  // It sits close on her head: round(angle, high) is a place on the skull
  const round = (angle, y, wide = 1) => {
    const across = Math.sqrt(Math.max(0.05, 1 - ((y - 1.672) / 0.104) ** 2));
    const dip = 0.014 * (1 - Math.cos(angle));
    return [Math.sin(angle) * across * 0.087 * wide, y - dip, Math.cos(angle) * across * 0.103 * wide - 0.006];
  };
  const band = (y, thick) => goldLine(Array.from({ length: 33 }, (_, i) => round((i / 32) * Math.PI * 2, y, 1.02)), thick, 40);
  const points = [[0, 0.11], [0.42, 0.055], [-0.42, 0.055], [0.82, 0.082], [-0.82, 0.082], [1.25, 0.042], [-1.25, 0.042]].flatMap(([angle, long]) => {
    const foot = round(angle, 1.742, 1.0);
    const tip = [foot[0] * (1.1 + long * 2), foot[1] + long, foot[2] * (angle ? 1.05 : 0.95)];
    return [spike(foot, tip, 0.007 + long * 0.045), ...(angle ? [stone(0.0055, 0.008, 0.004).translate(...round(angle, 1.738, 1.06))] : [])];
  });
  const setting = [[0, 0.034], [0.022, 0], [0, -0.028], [-0.022, 0], [0, 0.034]].map(([x, y]) => [x, GEM.y + y, GEM.z - 0.006]);
  add('crown', 'Head', 'crown', [band(1.738, 0.0055), band(1.722, 0.003), goldLine(setting, 0.0036, 16), points]);
  for (const [s, L] of [[1, 'l'], [-1, 'r']]) {
    // The great curved horns, and their golden chains
    const curve = new THREE.CatmullRomCurve3(HORN.map(([x, y, z]) => V(x * s, y, z)));
    const at = (share) => { const p = curve.getPoint(share); return [p.x, p.y - 0.012, p.z + 0.01]; };
    add(`horn_${L}`, 'Head', `horn_${L}`, horn(s).map(fromFar));
    add(`chainHigh_${L}`, 'Head', `chain_${L}`, chain(at(0.3), at(0.74), 0.026, 10).map(fromFar));
    add(`chainLow_${L}`, 'Head', `chain_${L}`, chain([s * 0.04, 0.447, 0.045], at(0.3), 0.03, 8).map(fromFar));
    // Two rows of links from shoulder to the diamond on her breast
    const links = (sag, to) => chain([s * 0.175 * K, (1.47 - EYES) * K + HIGH, 0.085 * K], [s * 0.04 * K, (to - EYES) * K + HIGH, 0.155 * K], sag, 15).map(fromFar);
    add(`chainBreast_${L}`, 'spine_03', `chain_${L}`, [links(0.035, 1.37)]);
  }
  return list;
}
