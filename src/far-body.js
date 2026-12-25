// The shape of the one behind the mountains, in a light form made in code. One long is as far as she is away,
// y is 0 at the height of the eyes that look at her, and she looks to +z.
// createBody() is only body and head: another model can take its place, if it has the same two parts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chance } from './noise.js';

// What a part is made of; far-shape.js paints each in its own way
export const MATTERS = { cloak: 0, hair: 1, gold: 2, gem: 3, horn: 4, armour: 5, skin: 6 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, smoothstep } = THREE.MathUtils;
export const HEAD = { y: 0.4, wide: 0.058, high: 0.092, deep: 0.064 };

// Only outer sides are drawn, so all must point away from the middle of their ring.
function pointsInwards({ attributes: { normal } }, rings) {
  const [facing, middle] = [V(0, 0, 0), V(0, 0, 0)];
  let outwards = 0;
  rings.forEach((ring, r) => {
    middle.set(0, 0, 0);
    for (const place of ring) middle.addScaledVector(place, 1 / ring.length);
    ring.forEach((place, i) => { outwards += facing.fromBufferAttribute(normal, r * ring.length + i).dot(place.clone().sub(middle)); });
  });
  return outwards < 0;
}

// Joins rings of points to a skin. rings: lists of equally many places. loose(share) says how much it sways, from 0 to 1.
export function skin(rings, matter, { loose = () => 0, isOpen = false } = {}) {
  const sides = rings[0].length;
  const index = [];
  const join = (a, b, c, d) => index.push(a, b, c, b, d, c);
  for (let r = 1; r < rings.length; r++) {
    for (let i = 0; i < sides - (isOpen ? 1 : 0); i++) {
      const next = (i + 1) % sides;
      join((r - 1) * sides + i, (r - 1) * sides + next, r * sides + i, r * sides + next);
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat().flatMap((p) => p.toArray()), 3));
  geometry.computeVertexNormals();
  if (pointsInwards(geometry, rings)) {
    geometry.setIndex(index.reverse());
    geometry.computeVertexNormals();
  }
  const shares = rings.flatMap((ring, r) => ring.map(() => r / (rings.length - 1)));
  return mark(geometry, matter, shares.map(loose));
}
function mark(geometry, matter, loose = null) {
  const { count } = geometry.attributes.position;
  geometry.setAttribute('matter', new THREE.Float32BufferAttribute(new Float32Array(count).fill(MATTERS[matter]), 1));
  geometry.setAttribute('loose', new THREE.Float32BufferAttribute(loose ?? new Float32Array(count), 1));
  for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'matter', 'loose'].includes(name)) geometry.deleteAttribute(name);
  return geometry;
}

// A tube along places. thick(share): how thick. flat: less than 1 is a ribbon.
export function tube(places, thick, sides, matter, { flat = 1, steps = 14, ...more } = {}) {
  const curve = new THREE.CatmullRomCurve3(places.map((p) => V(...p)));
  const rings = Array.from({ length: steps + 1 }, (_, s) => {
    const share = s / steps;
    const middle = curve.getPoint(share);
    const along = curve.getTangent(share);
    const right = V(0, 0, 1).cross(along).normalize();
    const front = V(0, 0, 0).crossVectors(along, right);
    return Array.from({ length: sides }, (_, i) => {
      const angle = -(i / sides) * Math.PI * 2;
      return middle.clone().addScaledVector(right, Math.cos(angle) * thick(share)).addScaledVector(front, Math.sin(angle) * thick(share) * flat);
    });
  });
  return skin(rings, matter, more);
}

// Flat rings one above the other. levels: [y, half width, half depth, z]
export const stack = (levels, sides, matter, { fold = () => 1, ...more } = {}) => skin(levels.map(([y, wide, deep, z = 0], level) => Array.from({ length: sides }, (_, i) => {
  const angle = -(i / sides) * Math.PI * 2;
  const out = fold(angle, level / (levels.length - 1));
  return V(Math.sin(angle) * wide * out, y, Math.cos(angle) * deep * out + z);
})), matter, more);

// What lies behind comes first, so that no depth has to be measured: so far away it would be too coarse.
export function join(parts) {
  const geometry = mergeGeometries(parts);
  const { index, attributes: { position } } = geometry;
  const triangles = Array.from({ length: index.count / 3 }, (_, t) => {
    const corners = [0, 1, 2].map((k) => index.getX(t * 3 + k));
    return { corners, z: corners.reduce((sum, n) => sum + position.getZ(n), 0) };
  }).sort((a, b) => a.z - b.z);
  return geometry.setIndex(triangles.flatMap(({ corners }) => corners));
}

// A plain figure in armour and a wide cloak, and a head without a face.
export function createBody() {
  const cloak = stack([[0.3, 0.04, 0.03, -0.1], [0.285, 0.13, 0.04, -0.1], [0.25, 0.25, 0.05, -0.105], [0.19, 0.335, 0.06, -0.11], [0.1, 0.41, 0.07, -0.12], [0, 0.5, 0.09, -0.13], [-0.12, 0.6, 0.1, -0.14]],
    44, 'cloak', { fold: (angle, down) => 1 + 0.07 * down * Math.sin(angle * 11) + 0.04 * down * Math.sin(angle * 7 + 2), loose: (share) => share * share });
  const chest = stack([[0.325, 0.03, 0.028, -0.005], [0.302, 0.062, 0.045], [0.284, 0.13, 0.06], [0.255, 0.17, 0.076], [0.21, 0.158, 0.09], [0.15, 0.13, 0.085], [0.08, 0.112, 0.075], [-0.05, 0.13, 0.08]], 28, 'armour');
  const gorget = stack([[0.345, 0.041, 0.045], [0.336, 0.034, 0.037], [0.31, 0.05, 0.05], [0.296, 0.07, 0.058]], 20, 'gold');
  const neck = stack([[0.37, 0.026, 0.028], [0.32, 0.028, 0.03]], 14, 'skin');
  const seams = [-1, 1].flatMap((side) => [0, 1].map((n) => tube([[0, 0.2 - n * 0.045, 0.094 - n * 0.004], [side * 0.05, 0.226 - n * 0.045, 0.088], [side * 0.12, 0.272 - n * 0.05, 0.062]], () => 0.0019, 4, 'gold', { steps: 7 })));
  const arms = [-1, 1].map((side) => stack([[0.24, 0.05, 0.05], [0.16, 0.045, 0.048], [0.06, 0.04, 0.044], [-0.06, 0.045, 0.045]], 12, 'armour').translate(side * 0.25, 0, 0));
  const levels = Array.from({ length: 15 }, (_, i) => {
    const angle = (i / 14) * Math.PI;
    const chin = smoothstep(Math.cos(angle), -0.1, -1); // narrower below
    return [HEAD.y + HEAD.high * Math.cos(angle), Math.max(0.0005, HEAD.wide * Math.sin(angle) ** 0.85 * (1 - 0.32 * chin)), Math.max(0.0005, HEAD.deep * Math.sin(angle) ** 0.85 * (1 - 0.15 * chin))];
  });
  return { still: join([cloak, chest, ...arms, ...seams, gorget, neck]), head: join([stack(levels, 24, 'skin')]) };
}

// A round tower with a broken rim
export function tower(x, z, foot, top, wide, seed) {
  const sides = 12;
  const lean = (x > 0 ? 1 : -1) * 0.05;
  const parts = [];
  const torn = (i) => (chance(i, seed, 401) < 0.3 ? -0.34 : 0) * wide * 1.6 - chance(i, seed, 402) * wide * 0.3 - Math.max(0, Math.sin(((i / sides) * 2 + chance(seed, 1, 403)) * Math.PI)) * wide * 0.9;
  const ring = (y, r, isTop) => Array.from({ length: sides }, (_, i) => {
    const angle = -(i / sides) * Math.PI * 2;
    const high = y + (isTop ? torn(i) : 0);
    return V(x + (high - foot) * lean + Math.sin(angle) * r, high, z + Math.cos(angle) * r);
  });
  const height = top - foot;
  parts.push(skin([ring(top, wide * 0.8, true), ring(top, wide * 1.18, true), ring(top - height * 0.14, wide * 1.2), ring(top - height * 0.22, wide * 0.96), ring(foot + height * 0.3, wide), ring(foot, wide * 1.12)], 'armour'));
  return parts;
}

// Loose hair. Some falls over the shoulders; some the wind carries away to her left, out into the clouds.
function lock(side, n, isBlown) {
  const luck = (k) => chance(n, k + (side > 0 ? 50 : 0) + (isBlown ? 100 : 0), 410);
  const root = [[side * 0.012, HEAD.y + HEAD.high * (1.17 - 0.08 * luck(3)), 0.02], [side * (0.074 + 0.014 * luck(4)), HEAD.y + HEAD.high * 0.52, 0.026]];
  const wave = (k) => 0.05 * (luck(k) - 0.5);
  const far = 0.27 + 0.32 * luck(0);
  const high = HEAD.y + 0.1 - 0.24 * luck(1) ** 0.8;
  const out = 0.1 + 0.05 * luck(0);
  const rest = isBlown
    ? [[0.098, lerp(HEAD.y, high, 0.5) - 0.02, -0.02], [lerp(0.1, far, 0.4), high - 0.03 + wave(6), -0.026], [lerp(0.1, far, 0.75), high + 0.02 + wave(7), -0.03], [far + 0.1, high + 0.055 + wave(8) * 2, -0.03]]
    : [[side * (0.083 + 0.018 * luck(5)), HEAD.y - 0.035, 0.04], [side * (out + 0.01), 0.3, 0.062], [side * out, 0.24, 0.092], [side * (out - 0.02) + 0.02, 0.17 - 0.08 * luck(1), 0.1], [side * (out - 0.02) + 0.05, 0.1 - 0.08 * luck(1), 0.1]];
  const wide = isBlown ? 0.008 + 0.014 * luck(10) ** 1.5 : 0.009 + 0.006 * luck(10);
  return tube([...root, ...rest], (share) => wide * Math.sin(Math.min(1, share * 2.4 + 0.25) * 1.57) * (1 - share) ** 0.55 + 0.0004, 5, 'hair', { flat: 0.5, steps: isBlown ? 13 : 9, loose: (share) => share });
}
// The great mass of it behind head and neck
const mane = () => stack([[0.508, 0.004, 0.004], [0.5, 0.04, 0.03], [0.468, 0.076, 0.04], [0.42, 0.1, 0.044], [0.37, 0.114, 0.044], [0.32, 0.122, 0.04], [0.26, 0.135, 0.036], [0.18, 0.15, 0.03]].map((level) => [...level, -0.045]), 40, 'hair',
  { fold: (angle, down) => 1 + down * (0.09 * Math.sin(angle * 13 + 1) + 0.06 * Math.sin(angle * 8)), loose: (share) => share * 0.45 });

export const HORN = [[0.036, 0.452, 0.004], [0.088, 0.466, 0.0], [0.142, 0.497, -0.012], [0.172, 0.555, -0.016], [0.158, 0.612, -0.012], [0.112, 0.652, -0.004], [0.077, 0.69, 0.004]];
const hornCurve = new THREE.CatmullRomCurve3(HORN.map((p) => V(...p)));

export function horn(side) {
  const places = HORN.map(([x, y, z]) => [x * side, y, z]);
  const thick = (share) => 0.03 * (1 - share) ** 0.75 * (1 + 0.09 * Math.sin(share * 70)) + 0.0006; // rings, as on the horn of a ram
  const main = tube(places, thick, 9, 'horn', { steps: 44, loose: (share) => share }); // loose tells the cracks where they are
  const spikes = [0.36, 0.52, 0.67].map((share, n) => { // short points along the outer edge, like those of a crown
    const at = hornCurve.getPoint(share);
    const out = V(at.x - 0.075, at.y - 0.55, 0).normalize();
    const long = 0.044 - n * 0.009;
    const tip = at.clone().addScaledVector(out, long + 0.012).add(V(0, 0.016, 0));
    return tube([at.toArray(), at.clone().addScaledVector(out, long * 0.6).toArray(), tip.toArray()].map(([x, y, z]) => [x * side, y, z]), (t) => 0.0105 * (1 - t) + 0.0004, 6, 'horn', { steps: 5 });
  });
  const band = [0.1, 0.3].map((share) => {
    const [a, b] = [hornCurve.getPoint(share - 0.012), hornCurve.getPoint(share + 0.012)];
    return tube([a, a.clone().lerp(b, 0.5), b].map((p) => [p.x * side, p.y, p.z]), () => 0.0335 * (1 - share) ** 0.75, 12, 'gold', { steps: 2 });
  });
  return [main, ...spikes, ...band];
}

// Links that hang between two places. They sway most in the middle.
export function chain(from, to, sag, links) {
  const parts = [];
  const place = (share) => V(...from).lerp(V(...to), share).add(V(0, -sag * 4 * share * (1 - share), 0.004));
  for (let i = 0; i < links; i++) {
    const share = (i + 0.5) / links;
    const link = new THREE.TorusGeometry(0.0052, 0.0013, 3, 7).scale(1.55, 1, 1);
    const along = place(share + 0.01).sub(place(share - 0.01)).normalize();
    const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), along));
    link.rotateX(i % 2 ? 1.25 : 0.2).applyMatrix4(turn).translate(...place(share).toArray());
    parts.push(mark(link, 'gold', new Float32Array(link.attributes.position.count).fill(Math.sin(share * 3.14) * 0.55)));
  }
  return parts;
}

// One of the pointed plates of the high collar behind her head
export function collarBlade(side, n) {
  const lean = side * (0.16 + n * 0.23);
  const long = 0.17 - n * 0.024;
  const foot = [side * (0.035 + n * 0.03), 0.285, -0.062];
  const at = (share) => [foot[0] + Math.sin(lean) * long * share, foot[1] + Math.cos(lean) * long * share, foot[2] - 0.02 * Math.sin(share * 3)];
  return tube([at(0), at(0.5), at(1)], (share) => 0.02 * Math.sin(Math.min(1, share * 1.3 + 0.35) * 1.57) * (1 - share) ** 0.55 + 0.0005, 6, 'armour', { flat: 0.25, steps: 8 });
}

// What makes her unlike anyone else: horns, hair, chains, shoulders like broken towers, and a hand.
// still goes with the body, head with the head.
export function createOrnaments({ towers = true } = {}) {
  const still = [];
  for (const side of [-1, 1]) {
    const put = (x, z, foot, top, wide, seed) => towers && still.push(...tower(side * x, z, foot, top, wide, seed + (side > 0 ? 7 : 0)));
    const more = side > 0 ? 0.012 : 0; // the two shoulders are not alike
    put(0.168, -0.012, 0.28, 0.346 - more, 0.015, 1);
    put(0.2, 0.008, 0.29, 0.404 - more * 2, 0.0195, 2);
    put(0.242, -0.006, 0.28, 0.378 + more * 2, 0.018, 3);
    put(0.276, 0.01, 0.26, 0.325 + more, 0.014, 4);
    put(0.222, 0.03, 0.27, 0.332, 0.0125, 5);
    if (towers) {
      // Round plates one over the other, each with a golden rim
      const plate = (x, y, wide, high, deep) => {
        still.push(stack([[y + high, 0.002, 0.002], [y + high * 0.93, wide * 0.42, deep * 0.42], [y + high * 0.66, wide * 0.78, deep * 0.78], [y + high * 0.3, wide * 0.97, deep * 0.97], [y, wide, deep]], 18, 'armour').translate(side * x, 0, 0));
        still.push(stack([[y + 0.004, wide * 1.01, deep * 1.02], [y - 0.002, wide * 1.05, deep * 1.05], [y - 0.007, wide, deep]], 18, 'gold').translate(side * x, 0, 0));
      };
      plate(0.262, 0.155, 0.075, 0.08, 0.052);
      plate(0.248, 0.185, 0.088, 0.09, 0.058);
      plate(0.224, 0.215, 0.1, 0.094, 0.064);
    }
    for (let n = 0; n < 4; n++) still.push(collarBlade(side, n));
  }
  const head = [];
  for (const side of [-1, 1]) {
    head.push(...horn(side));
    for (let n = 0; n < 5; n++) head.push(lock(side, n, false));
    const at = (share) => { const p = hornCurve.getPoint(share); return [p.x * side, p.y - 0.012, p.z + 0.01]; };
    head.push(...chain(at(0.3), at(0.74), 0.026, 13));
    head.push(...chain([side * 0.036, 0.452, 0.045], at(0.3), 0.034, 11));
  }
  still.push(mane());
  for (let n = 0; n < 18; n++) still.push(lock(1, n, true));
  const cap = stack([[HEAD.y + HEAD.high * 1.2, 0.004, 0.004, -0.006], [HEAD.y + HEAD.high * 1.13, 0.03, 0.03, -0.006], [HEAD.y + HEAD.high * 0.88, 0.058, 0.056, -0.007], [HEAD.y + HEAD.high * 0.45, 0.074, 0.062, -0.012], [HEAD.y - HEAD.high * 0.3, 0.068, 0.04, -0.03], [HEAD.y - HEAD.high * 0.9, 0.08, 0.03, -0.04]], 18, 'hair');
  head.push(cap);
  return { still: join(still), head: join(head), hand: createHand() };
}

// Four armoured fingers and a thumb that lie over a mountain from behind. y is 0 where it rests.
function createHand() {
  const parts = [stack([[0.034, 0.012, 0.012], [0.03, 0.034, 0.02], [0.005, 0.043, 0.024], [-0.05, 0.036, 0.022], [-0.16, 0.044, 0.028]], 14, 'armour')];
  for (let n = 0; n < 5; n++) {
    const isThumb = n === 4;
    const x = isThumb ? 0.046 : -0.033 + n * 0.0215;
    const long = isThumb ? 0.032 : [0.043, 0.052, 0.05, 0.041][n];
    const out = isThumb ? 0.022 : (n - 1.5) * 0.004;
    parts.push(tube([[x * 0.85, isThumb ? 0 : 0.022, 0.008], [x + out * 0.5, 0.03 + long * 0.22, 0.02 + long * 0.35], [x + out, 0.02 + long * 0.1, 0.03 + long * 0.75], [x + out * 1.2, -0.012, 0.03 + long]], (share) => 0.0098 * (1 - share * 0.35) * (1 + 0.16 * Math.cos(share * 19)) * (share > 0.93 ? 0.35 : 1), 8, 'armour', { steps: 14 }));
  }
  return join(parts);
}

// One piece of the broken crown, or the diamond: two points and a crooked belt between them
export function shardGeometry(sides, belt, seed) {
  const ring = (y, r) => Array.from({ length: sides }, (_, i) => {
    const angle = -(i / sides) * Math.PI * 2;
    const own = r * (seed ? 0.7 + 0.5 * chance(i, seed, 420) : 1);
    return V(Math.sin(angle) * own, y, Math.cos(angle) * own);
  });
  const geometry = skin([ring(1, 0.001), ring(belt, 0.62), ring(-1, 0.001)], seed ? 'gold' : 'gem').toNonIndexed();
  geometry.computeVertexNormals(); // flat sides
  return geometry;
}
