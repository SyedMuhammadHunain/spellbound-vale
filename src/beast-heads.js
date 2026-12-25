// The heads of the three beast people: Hesk the wolf, Sorrel the fox and Odran the old lion king.
// A head is a few parts, each on a bone of its own that turns: 'head', 'neck', 'jaw', 'lids' (it blinks by being
// pressed flat) and 'earL', 'earR'. Metres, from the joint of the head; it looks along +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, braid, cone, hitSkin, lock as fullLock, makeGeometry, melt, onSkin, skin, solid, thread } from './beast-sculpt.js';
import { chance } from './noise.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const tone = (hex) => new THREE.Color(hex);
const BOTH = [-1, 1];

// All numbers that make one head another: places are [x, y, z] of its right half, x is mirrored.
const LOOKS = {
  wolf: {
    fur: '#66789b', dark: '#3c4866', pale: '#eef1f7', inner: '#b98e9c', nose: '#232838', liner: '#171a2a',
    iris: ['#ffd25a', '#d8781a'], pupil: [0.0076, 0.0076], irisR: 0.0182,
    skull: [[0, 0.122, -0.004], [0.11, 0.105, 0.114]],
    cheek: [[0.06, 0.078, 0.03], [0.064, 0.058, 0.068]],
    muzzle: [[0, 0.09, 0.064], [0, 0.077, 0.212], 0.058, 0.03],
    bridge: [[0, 0.122, 0.082], [0, 0.097, 0.208], 0.027, 0.018],
    pads: [[0.017, 0.071, 0.207], [0.027, 0.022, 0.027]],
    brow: [[0.017, 0.147, 0.1], [0.086, 0.165, 0.064], 0.023, 0.012],
    socket: [[0.054, 0.12, 0.128], 0.024],
    mouth: 0.06, corner: 0.092,
    jaw: [[0, 0.052, 0.062], [0, 0.052, 0.192], 0.038, 0.017],
    noseAt: [0, 0.088, 0.234], noseSize: [0.024, 0.017, 0.018],
    eye: { x: 0.052, y: 0.121, look: [0.46, 0.04, 1], wide: 0.033, up: 0.0195, down: 0.0132, tilt: 0.0078 },
    ear: { at: [0.07, 0.196, -0.012], way: [0.34, 1, -0.1], long: 0.138, wide: 0.082, tip: 0.35 },
  },
  fox: {
    fur: '#7d5b93', dark: '#3f2a58', pale: '#f6e9d2', inner: '#e3b4b0', nose: '#2a1a36', liner: '#21122f',
    iris: ['#e8f07a', '#6f9c2c'], pupil: [0.0044, 0.0105], irisR: 0.0158,
    skull: [[0, 0.121, -0.004], [0.104, 0.099, 0.106]],
    cheek: [[0.055, 0.077, 0.026], [0.06, 0.05, 0.062]],
    muzzle: [[0, 0.09, 0.06], [0, 0.072, 0.214], 0.052, 0.017],
    bridge: [[0, 0.132, 0.07], [0, 0.085, 0.214], 0.022, 0.012],
    pads: [[0.01, 0.068, 0.213], [0.017, 0.015, 0.02]],
    brow: [[0.016, 0.14, 0.092], [0.082, 0.158, 0.056], 0.018, 0.01],
    socket: [[0.05, 0.116, 0.12], 0.021],
    mouth: 0.061, corner: 0.082,
    jaw: [[0, 0.055, 0.058], [0, 0.056, 0.196], 0.03, 0.01],
    noseAt: [0, 0.078, 0.231], noseSize: [0.015, 0.012, 0.012],
    eye: { x: 0.049, y: 0.117, look: [0.5, 0.05, 1], wide: 0.033, up: 0.0145, down: 0.0112, tilt: 0.0105 },
    ear: { at: [0.062, 0.19, -0.012], way: [0.36, 1, -0.08], long: 0.19, wide: 0.104, tip: 0.55 },
  },
  lion: {
    fur: '#a9713e', dark: '#6c4024', pale: '#e8d5a8', inner: '#c79a7c', nose: '#4b2a24', liner: '#2b1710',
    iris: ['#ffd96a', '#c8741c'], pupil: [0.0062, 0.0062], irisR: 0.0154,
    skull: [[0, 0.128, -0.006], [0.122, 0.112, 0.118]],
    cheek: [[0.064, 0.082, 0.04], [0.07, 0.064, 0.07]],
    muzzle: [[0, 0.095, 0.07], [0, 0.086, 0.172], 0.064, 0.042],
    bridge: [[0, 0.146, 0.092], [0, 0.11, 0.186], 0.036, 0.03],
    pads: [[0.032, 0.07, 0.178], [0.041, 0.031, 0.036]],
    brow: [[0.016, 0.152, 0.108], [0.092, 0.164, 0.07], 0.029, 0.018],
    socket: [[0.054, 0.126, 0.132], 0.022],
    mouth: 0.052, corner: 0.085,
    jaw: [[0, 0.033, 0.07], [0, 0.036, 0.168], 0.05, 0.033],
    noseAt: [0, 0.1, 0.208], noseSize: [0.036, 0.021, 0.02],
    eye: { x: 0.054, y: 0.126, look: [0.4, 0.0, 1], wide: 0.03, up: 0.0158, down: 0.0118, tilt: 0.0045 },
    ear: { at: [0.104, 0.214, 0.004], way: [0.55, 1, 0], long: 0.074, wide: 0.088, tip: 0.0, round: true },
  },
};

const lock = (more) => fullLock({ sides: 5, steps: 5, ...more });
// Marked as mane, so that it can shine gold, see beast-shape.js
const isMane = (geometry) => {
  geometry.attributes.shine.array.fill(-1);
  return geometry;
};
const mirror = ([x, y, z], s) => [x * s, y, z];
const both = (make) => BOTH.map((s) => [make(s)]);

// ---- The skin of the head, and of the lower jaw ----
function headSolid(own) {
  const { skull, cheek, muzzle, bridge, pads, brow, socket } = own;
  const whole = solid([
    [ball(...skull), 0],
    ...BOTH.map((s) => [ball(mirror(cheek[0], s), cheek[1]), 0.045]),
    [cone(muzzle[0], muzzle[1], muzzle[2], muzzle[3]), 0.042],
    [cone(bridge[0], bridge[1], bridge[2], bridge[3]), 0.028],
    ...BOTH.map((s) => [ball(mirror(pads[0], s), pads[1]), 0.016]),
    ...BOTH.map((s) => [cone(mirror(brow[0], s), mirror(brow[1], s), brow[2], brow[3]), 0.024]),
    ...BOTH.map((s) => [ball(mirror(socket[0], s), [socket[1] * 1.25, socket[1] * 0.85, socket[1]], { turn: s * 0.45 }), 0.02, true]),
  ]);
  // The mouth: nothing of the upper head is below this line in front of its corners.
  const mouthAt = (z) => own.mouth + Math.max(0, own.corner + 0.02 - z) * 0.1;
  return (x, y, z) => -melt(-whole(x, y, z), Math.max(y - mouthAt(z), own.corner - z), 0.006);
}
function jawSolid(own) {
  const [a, b, ra, rb] = own.jaw;
  const whole = solid([
    [cone(a, b, ra, rb), 0],
    ...BOTH.map((s) => [ball([s * ra * 0.45, a[1] + 0.002, a[2] + 0.004], [ra * 0.68, ra * 0.64, ra * 1.0]), 0.02]),
  ]);
  return (x, y, z) => -melt(-whole(x, y, z), own.mouth + 0.0065 - y, 0.006);
}

// How much of a patch (middle, radii) a place is in, soft at its edge
const patch = (p, [cx, cy, cz], [rx, ry, rz], soft = 0.25) => 1 - smoothstep(Math.hypot((Math.abs(p.x) - cx) / rx, (p.y - cy) / ry, (p.z - cz) / rz), 1 - soft, 1 + soft);

const PAINT = {
  wolf(p, n, own, c) {
    const fur = c.copy(own.fur).lerp(own.dark, smoothstep(p.y, 0.14, 0.22) * 0.8 + 0.6 * patch(p, [0, 0.19, 0.06], [0.03, 0.08, 0.1], 0.5));
    // white muzzle and cheeks, up to a line that dips under the eye and rises behind it
    const line = 0.089 + 0.012 * smoothstep(Math.abs(p.x), 0.05, 0.11);
    const white = 1 - smoothstep(p.y - line, -0.005, 0.005);
    fur.lerp(own.pale, Math.max(white, patch(p, [0.045, 0.158, 0.11], [0.016, 0.009, 0.05], 0.3)));
    fur.lerp(own.dark, patch(p, [0, 0.13, 0.17], [0.014, 0.045, 0.07], 0.5) * 0.7);
    return fur;
  },
  fox(p, n, own, c) {
    const fur = c.copy(own.fur).lerp(own.dark, smoothstep(p.y, 0.16, 0.23) * 0.6);
    const line = 0.079 + 0.022 * smoothstep(Math.abs(p.x), 0.03, 0.1) - 0.004 * smoothstep(p.z, 0.14, 0.2);
    fur.lerp(own.pale, 1 - smoothstep(p.y - line, -0.004, 0.004));
    fur.lerp(own.pale, patch(p, [0.038, 0.156, 0.098], [0.017, 0.008, 0.05], 0.3));
    // the dark stripe from the eye down the side of the nose
    fur.lerp(own.dark, patch(p, [0.028, 0.098, 0.13], [0.008, 0.02, 0.06], 0.6) * 0.85);
    fur.lerp(own.dark, patch(p, [0, 0.19, 0.08], [0.012, 0.06, 0.08], 0.5) * 0.6);
    return fur;
  },
  lion(p, n, own, c) {
    const fur = c.copy(own.fur).lerp(own.dark, smoothstep(p.y, 0.17, 0.235) * 0.7);
    fur.lerp(own.pale, patch(p, [0.028, 0.072, 0.19], [0.052, 0.036, 0.07], 0.3));
    fur.lerp(own.pale, patch(p, [0.052, 0.106, 0.125], [0.028, 0.008, 0.05], 0.4) * 0.85);
    fur.lerp(own.dark, patch(p, [0, 0.14, 0.15], [0.022, 0.05, 0.08], 0.5) * 0.45);
    return fur;
  },
};

// Flat paint that lies on the skin: a row of places along a, each `wide(t)` broad.
function stroke(f, places, wide, color, off = 0.0022) {
  const curve = new THREE.CatmullRomCurve3(places.map((p) => onSkin(f, v(...p), off)));
  return thread(Array.from({ length: 17 }, (_, i) => onSkin(f, curve.getPoint(i / 16), off)), wide, color, { sides: 3, steps: 14 });
}

// ---- Eyes ----
// The upper and lower edge of an eye, u from -1 (by the nose) to 1 (outer corner)
const edgeAt = (eye, u, isUp) => (isUp ? eye.up * Math.pow(1 - u * u, 0.62) : -eye.down * Math.pow(1 - u * u, 0.85)) + eye.tilt * u;

function frameOf(f, eye, s) {
  const look = v(s * eye.look[0], eye.look[1], eye.look[2]).normalize();
  const middle = hitSkin(f, v(s * eye.x, eye.y, 0).addScaledVector(look, 0).add(v(0, 0, 0.12)).addScaledVector(look, 0.24), look.clone().negate());
  const out = v(0, 1, 0).cross(look).normalize().multiplyScalar(s); // towards the outer corner
  const up = v(0, 1, 0).addScaledVector(look, -look.y).normalize();
  // A place of the eye laid on the skin, `off` metres above it
  const lay = (a, b, off) => {
    const from = middle.clone().addScaledVector(out, a).addScaledVector(up, b).addScaledVector(look, 0.08);
    return hitSkin(f, from, look.clone().negate(), off);
  };
  return { middle, look, out, up, lay };
}

// Rings round (cu, cv), each corner held inside the almond. radius: of the outermost ring.
function disc(frame, eye, [cu, cv], rx, ry, colorOf, off, shine = 0, rings = 5, round = 18) {
  const points = [];
  const colors = [];
  const index = [];
  for (let r = 0; r <= rings; r++) for (let i = 0; i < round; i++) {
    const angle = (i / round) * Math.PI * 2;
    const a = clamp(cu + Math.cos(angle) * rx * (r / rings), -eye.wide * 0.97, eye.wide * 0.97);
    const u = a / eye.wide;
    const b = clamp(cv + Math.sin(angle) * ry * (r / rings), edgeAt(eye, u, false), edgeAt(eye, u, true));
    frame.lay(a, b, off).toArray(points, points.length);
    const c = colorOf(r / rings, Math.sin(angle), a, b);
    colors.push(c.r, c.g, c.b);
  }
  for (let r = 0; r < rings; r++) for (let i = 0; i < round; i++) {
    const [a, b] = [r * round + i, r * round + ((i + 1) % round)];
    index.push(a, a + round, b, b, a + round, b + round);
  }
  const made = makeGeometry(points, null, colors, index, shine);
  // lit as if it looked straight out, so that the eye never lies in shadow
  const normals = made.attributes.normal;
  const n = frame.look.clone().add(v(0, 0.35, 0.3)).normalize();
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, n.x, n.y, n.z);
  return made;
}

// Its wind on the outline is turned so that every triangle looks out of the head.
function faceOut(geometry, look) {
  const { position } = geometry.attributes;
  const index = geometry.index.array;
  const [a, b, c] = [v(), v(), v()];
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(position, index[i]);
    b.fromBufferAttribute(position, index[i + 1]).sub(a);
    c.fromBufferAttribute(position, index[i + 2]).sub(a);
    if (b.cross(c).dot(look) < 0) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
  return geometry;
}

function eyeParts(f, own) {
  const { eye } = own;
  const [bright, deep] = own.iris.map(tone);
  const liner = tone(own.liner);
  const white = tone('#f4ecdf');
  const list = [];
  for (const s of BOTH) {
    const frame = frameOf(f, eye, s);
    const paint = (geometry) => list.push(faceOut(geometry, frame.look));
    const c = tone('#000000');
    // the white of the eye, shaded under the upper lid
    paint(disc(frame, eye, [0, 0], eye.wide * 1.2, eye.wide, (r, sin, a, b) => c.copy(white).multiplyScalar(1 - 0.4 * smoothstep(b, 0, eye.up)), 0.0022, 0.12, 4, 18));
    // the iris: deep above, bright below, with a dark ring
    const middle = [-eye.wide * 0.06, 0.0008];
    paint(disc(frame, eye, middle, own.irisR, own.irisR, (r, sin) => (r > 0.83 ? c.copy(deep).multiplyScalar(0.4) : c.copy(bright).lerp(deep, smoothstep(sin * r, -0.6, 0.5))), 0.0036, 0.28, 4, 18));
    paint(disc(frame, eye, middle, own.pupil[0], own.pupil[1], () => c.set('#0c0810'), 0.0048, 0, 2, 12));
    // two lights in it
    paint(disc(frame, eye, [middle[0] - s * 0.0062, middle[1] + 0.0062], 0.0048, 0.0042, () => c.set('#ffffff'), 0.0062, 0.45, 1, 10));
    paint(disc(frame, eye, [middle[0] + s * 0.0058, middle[1] - 0.0052], 0.0024, 0.0022, () => c.set('#fff6da'), 0.0062, 0.4, 1, 7));
    // the lids: a strong dark line above that ends in a flick, a thin one below
    const along = (isUp, from, to, off) => Array.from({ length: 13 }, (_, i) => {
      const u = lerp(from, to, i / 12);
      return frame.lay(u * eye.wide, edgeAt(eye, u, isUp), off);
    });
    const upper = [...along(true, -1, 1, 0.004), frame.lay(eye.wide * 1.3, edgeAt(eye, 1, true) + 0.0058, 0.0038)];
    list.push(thread(upper, (t) => 0.0016 + 0.0031 * Math.sin(Math.PI * clamp(t * 0.92 + 0.02, 0, 1)) ** 0.7 * (t > 0.85 ? 0.55 : 1), liner, { sides: 4, steps: 18 }));
    list.push(thread(along(false, -0.65, 1, 0.0032), (t) => 0.0007 + 0.0014 * t, liner, { sides: 3, steps: 10 }));
  }
  return list;
}

// ---- Ears: two thin shells, cupped, the inner one painted ----
function ear(own, s) {
  const { at, way, long, wide, tip, round } = own.ear;
  const base = v(...mirror(at, s));
  const along = v(...mirror(way, s)).normalize();
  const front = v(s * 0.25, -0.1, 1).normalize();
  const side = v().crossVectors(along, front).normalize();
  front.crossVectors(side, along).normalize();
  const rows = 7;
  const cols = 6;
  const made = [];
  for (const isInner of [true, false]) {
    const points = [];
    const colors = [];
    const index = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const half = (wide / 2) * (round ? Math.sqrt(Math.max(0.004, 1 - t ** 2.4)) : Math.max(0.03, (1 - t ** 1.5) ** 0.85 * (0.86 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.4)))));
      for (let j = 0; j <= cols; j++) {
        const u = (j / cols) * 2 - 1;
        const cup = (u * u - 0.45) * half * 0.75;
        const bulge = isInner ? 0 : -0.016 * (1 - u * u) * (1 - t * 0.7) - 0.0015;
        const p = base.clone().addScaledVector(along, t * long - 0.012).addScaledVector(side, u * half).addScaledVector(front, cup + bulge - 0.018 * t * t);
        points.push(p.x, p.y, p.z);
        const c = tone(own.fur).lerp(tone(own.dark), smoothstep(t, 1 - tip - 0.12, 1 - tip + 0.12) * (tip ? 1 : 0));
        if (isInner) {
          const inside = (1 - smoothstep(Math.abs(u), 0.55, 0.75)) * (1 - smoothstep(t, 0.66, 0.84));
          c.lerp(tone(own.inner).multiplyScalar(0.55 + 0.45 * smoothstep(t, 0, 0.55)), inside);
        }
        colors.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const [b, c, d] = [a + 1, a + cols + 1, a + cols + 2];
      if (isInner) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
    made.push(faceOut(makeGeometry(points, null, colors, index), isInner ? front : front.clone().negate()));
  }
  // soft fur that stands out of the ear
  const pale = tone(own.pale);
  for (let i = 0; i < 4; i++) {
    const root = base.clone().addScaledVector(side, (i - 1.5) * wide * 0.17).addScaledVector(front, -0.004).addScaledVector(along, 0.008);
    made.push(lock({ root, way: along.clone().addScaledVector(side, (i - 1.5) * 0.25).toArray(), bend: front.toArray(), long: long * (0.34 - Math.abs(i - 1.5) * 0.05), wide: 0.008, from: pale.clone().multiplyScalar(0.8), to: pale, sides: 3, steps: 3 }));
  }
  return made;
}

// A lock that starts on the skin near `near` and is sunk a little into it
function tuft(f, s, near, way, long, wide, from, to, more = {}) {
  const root = onSkin(f, v(...mirror(near, s)), -wide * 0.35);
  return lock({ root, way: mirror(way, s), long, wide, from: tone(from), to: tone(to), ...more });
}

function noseParts(own) {
  const [x, y, z] = own.noseAt;
  const [rx, ry, rz] = own.noseSize;
  const f = solid([
    [ball([x, y, z], [rx, ry, rz]), 0],
    [cone([x, y, z - 0.003], [x, y - ry * 1.25, z - rz * 0.25], ry * 0.75, ry * 0.28), ry * 0.6],
  ]);
  const nose = tone(own.nose);
  const made = [skin(f, [[x - rx - 0.008, y - ry * 1.7, z - rz - 0.008], [x + rx + 0.008, y + ry + 0.008, z + rz + 0.008]], rx / 3,
    (p, n) => nose.clone().lerp(tone('#cfd6f2'), smoothstep(n.y, 0.55, 0.95) * 0.3))];
  for (const s of BOTH) made.push(stroke(f, [[x + s * rx * 0.78, y - ry * 0.05, z + rz], [x + s * rx * 0.5, y + ry * 0.15, z + rz * 1.2], [x + s * rx * 0.36, y - ry * 0.25, z + rz * 1.2]], (t) => ry * 0.17 * Math.sin(Math.PI * (0.1 + 0.8 * t)), tone('#07050a'), 0.0008));
  return made;
}

// The line of the mouth, drawn as a calm smile from under the nose back to the corner
function mouthLine(f, own) {
  const y = own.mouth + 0.0035;
  const liner = tone(own.liner);
  const [, , z] = own.noseAt;
  const tip = (p) => hitSkin(f, v(p[0], p[1], 0.4), v(0, 0, -1), 0.0012);
  const side = (s, h, at) => hitSkin(f, v(s * 0.3, h, at), v(-s, 0, 0), 0.0012);
  const made = [thread([tip([0, own.noseAt[1] - own.noseSize[1]]), tip([0, (own.noseAt[1] + y) / 2 - 0.006]), tip([0, y])], () => 0.0017, liner, { sides: 4, steps: 8 })];
  for (const s of BOTH) {
    const places = [tip([0, y])];
    for (let i = 1; i <= 7; i++) {
      const t = i / 7;
      const at = lerp(z - 0.02, own.corner + 0.004, t);
      places.push(side(s, y - 0.0015 - 0.004 * Math.sin(Math.PI * t * 0.7) + 0.017 * t ** 2.4, at));
    }
    made.push(thread(places, (t) => 0.0019 - 0.0012 * t, liner, { sides: 4, steps: 12 }));
  }
  return made;
}

// Small dark places where whiskers grow, and the whiskers
function whiskers(f, own, long, color) {
  const made = [];
  const [x, y, z] = own.pads[0];
  for (const s of BOTH) for (let i = 0; i < 3; i++) {
    const root = hitSkin(f, v(s * (x + 0.07), y + 0.006 - i * 0.008, z + 0.06), v(-s * 0.72, 0, -0.7).normalize(), -0.001);
    const end = root.clone().add(v(s * long, 0.012 - i * 0.018, -long * 0.25));
    const half = root.clone().lerp(end, 0.5).add(v(0, 0.012, 0.01));
    made.push(thread([root, half, end], (t) => 0.00085 * (1 - t) + 0.0002, tone(color), { sides: 3, steps: 7 }));
  }
  return made;
}

// Inside the mouth and teeth: seen when the jaw drops
function teeth(own, isUpper) {
  const made = [];
  const [, b] = own.jaw;
  const z = b[2] - 0.022;
  const ivory = tone('#f4ead2');
  for (const s of BOTH) {
    const x = s * own.jaw[3] * 0.36;
    const down = isUpper ? -1 : 1;
    const root = v(x, own.mouth - down * (isUpper ? 0.014 : 0.019), isUpper ? z - 0.012 : z - 0.026);
    made.push(thread([root, root.clone().add(v(0, down * 0.008, 0.001)), root.clone().add(v(-x * 0.1, down * 0.015, 0))], (t) => 0.0042 * (1 - t) + 0.0003, ivory, { sides: 4, steps: 3 }));
  }
  return made;
}

// ---- What each of them wears on the head: fur, mane, braids ----
const FUR = {
  wolf(f, own) {
    const { fur, dark, pale } = own;
    const head = [];
    for (const s of BOTH) {
      // cheek fur, swept back and down in two layers
      [[[0.1, 0.1, 0.03], [0.62, -0.1, -0.75], 0.1, 0.022, fur, fur], [[0.102, 0.075, 0.035], [0.7, -0.42, -0.55], 0.115, 0.025, pale, pale],
        [[0.085, 0.05, 0.045], [0.55, -0.62, -0.5], 0.1, 0.024, pale, pale], [[0.065, 0.036, 0.035], [0.3, -0.85, -0.45], 0.082, 0.021, pale, pale],
        [[0.1, 0.128, -0.02], [0.45, 0.05, -0.9], 0.11, 0.022, dark, fur], [[0.095, 0.055, -0.01], [0.62, -0.55, -0.55], 0.12, 0.028, fur, pale],
      ].forEach(([near, way, long, wide, from, to]) => head.push(tuft(f, s, near, way, long, wide, from, to, { out: mirror([0.8, 0.1, 0.55], s), bend: [s * 0.3, -1, -0.2] })));
      head.push(tuft(f, s, [0.062, 0.19, 0.03], [0.55, 0.15, -0.82], 0.11, 0.021, dark, fur, { bend: [0, -1, 0], out: [s * 0.5, 1, 0.3] }));
      head.push(tuft(f, s, [0.09, 0.16, -0.035], [0.4, -0.2, -0.9], 0.11, 0.024, dark, fur, { out: [s, 0.4, -0.2] }));
      head.push(tuft(f, s, [0.04, 0.13, -0.11], [0.3, -0.75, -0.6], 0.13, 0.028, dark, fur, { out: [s * 0.3, 0.2, -1] }));
    }
    // her hair: long fur swept back from the brow and down to her neck, and one braid with a wooden bead by the left cheek
    [[0, 0.066, 0.2, 0.031], [0.034, 0.05, 0.17, 0.027], [-0.034, 0.05, 0.17, 0.027], [0, 0.0, 0.2, 0.033], [0.05, -0.02, 0.17, 0.028], [-0.05, -0.02, 0.17, 0.028]].forEach(([x, z, long, wide], i) => head.push(
      lock({ root: onSkin(f, v(x, 0.235 - Math.abs(x) * 0.25, z), -0.012), way: [x * 3, 0.42 - i * 0.04, -1], bend: [x * 2, -1, -0.25], out: [x * 5, 1, 0.25], long, wide, from: tone('#2c3551'), to: i % 3 ? fur : tone('#7d92b8'), curl: 0.55, steps: 6 })));
    const braidAt = [[0.092, 0.168, 0.03], [0.128, 0.09, 0.028], [0.122, 0.0, 0.05], [0.112, -0.085, 0.07]].map((p) => v(...p));
    head.push(...braid(braidAt, 0.014, tone('#465274'), tone('#2a314b'), { turns: 5, steps: 22 }));
    head.push(thread([v(0.113, -0.075, 0.069), v(0.111, -0.098, 0.072)], (t) => 0.014 - 0.002 * t, tone('#a9743f'), { sides: 7, steps: 2 }));
    for (let i = -1; i <= 1; i++) head.push(lock({ root: v(0.112 + i * 0.003, -0.095, 0.072), way: [i * 0.3, -1, 0.1], bend: [i, 0, 0], long: 0.05, wide: 0.008, from: tone('#3c4866'), to: pale, sides: 4, steps: 4 }));
    return { head };
  },

  fox(f, own) {
    const { fur, dark, pale } = own;
    const head = [];
    for (const s of BOTH) {
      // the long points of his cheeks, the mark of a fox: swept out and back, each ending fine
      [[[0.09, 0.1, 0.02], [0.66, 0.04, -0.75], 0.115, 0.018, fur, dark], [[0.096, 0.088, 0.024], [0.8, -0.04, -0.6], 0.128, 0.022, pale, pale],
        [[0.093, 0.072, 0.03], [0.82, -0.26, -0.5], 0.14, 0.024, pale, pale], [[0.082, 0.056, 0.034], [0.68, -0.52, -0.5], 0.115, 0.022, pale, pale],
        [[0.063, 0.045, 0.03], [0.42, -0.82, -0.38], 0.085, 0.019, pale, pale], [[0.092, 0.115, -0.01], [0.6, 0.14, -0.79], 0.11, 0.019, dark, fur],
        [[0.085, 0.07, -0.015], [0.6, -0.55, -0.6], 0.13, 0.024, fur, pale],
      ].forEach(([near, way, long, wide, from, to]) => head.push(tuft(f, s, near, way, long, wide, from, to, { out: mirror([0.6, 0.15, 0.78], s), bend: [s * 0.15, 0.3, -0.75], curl: 0.5, sides: 5 })));
      head.push(tuft(f, s, [0.05, 0.198, 0.01], [0.45, 0.2, -0.87], 0.11, 0.019, dark, fur, { bend: [0, -1, 0], out: [s * 0.3, 1, 0.3] }));
      head.push(tuft(f, s, [0.04, 0.14, -0.11], [0.35, -0.7, -0.6], 0.14, 0.027, dark, fur, { out: [s * 0.3, 0.2, -1] }));
      head.push(tuft(f, s, [0.022, 0.2, -0.07], [0.15, -0.2, -1], 0.13, 0.026, dark, fur, { out: [s * 0.2, 1, -0.6] }));
    }
    // a forelock that sweeps over to one side
    [[0.012, 0.235, 0.06, 0.155, 0.027], [-0.012, 0.232, 0.05, 0.128, 0.022], [0.02, 0.23, 0.03, 0.175, 0.024]].forEach(([x, y, z, long, wide], i) => head.push(
      lock({ root: onSkin(f, v(x, y, z), -0.012), way: [0.55 + i * 0.12, 0.72, 0.28 - i * 0.3], bend: [0.6, -1, -0.45], out: [0, 0.6, 1], long, wide, from: dark, to: i === 1 ? tone('#b592c4') : fur, curl: 0.62, sides: 7, steps: 8, wave: 0.04 })));
    head.push(...whiskers(f, own, 0.075, '#f1e4d8'));
    return { head };
  },

  lion(f, own) {
    const gold = tone('#d3ac66');
    const light = tone('#f0dfae');
    const deep = tone('#8a6436');
    const head = [];
    const neck = [];
    const jaw = [];
    // The mane: rings of big locks. round: 0 is above the brow, 1 under the chin. Each ring behind the last.
    const ring = (list, count, { z, rx, ry, cy, long, wide, back, from, to, skip = 0, seed, sag = 0.5 }) => {
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        for (const s of BOTH) {
          if (t < skip) continue;
          const angle = t * Math.PI;
          const jitter = chance(i, s + 2, seed) - 0.5;
          const root = [s * Math.sin(angle) * rx, cy + Math.cos(angle) * ry, z + jitter * 0.012];
          const way = [s * Math.sin(angle) * (1 + jitter * 0.3), Math.cos(angle) * 0.9 - sag * t + jitter * 0.25, -back];
          list.push(isMane(lock({ sides: 5, steps: 5, root: v(...root), way, bend: [s * 0.25 * jitter, -1, -0.35], out: [s * Math.sin(angle) * 0.25, Math.cos(angle) * 0.25, 1], long: long(t) * (1 + jitter * 0.3), wide: wide * (1 + jitter * 0.25), from: tone(from), to: tone(to), curl: 0.52, wave: 0.11 * s * (i % 2 ? 1 : -1) })));
        }
      }
    };
    // the light frame round his face
    ring(head, 8, { z: 0.02, rx: 0.114, ry: 0.11, cy: 0.12, long: (t) => 0.095 + 0.04 * t, wide: 0.024, back: 0.55, from: gold, to: light, seed: 3, sag: 0.4 });
    // the great middle of the mane
    ring(head, 8, { z: -0.04, rx: 0.12, ry: 0.115, cy: 0.12, long: (t) => 0.15 + 0.07 * t, wide: 0.042, back: 0.45, from: deep, to: gold, seed: 5, sag: 0.55 });
    // and what falls down his back and over his shoulders
    ring(neck, 6, { z: -0.1, rx: 0.095, ry: 0.11, cy: 0.1, long: (t) => 0.16 + 0.16 * t, wide: 0.052, back: 0.6, from: '#6d4a2a', to: '#b98c4e', seed: 9, sag: 0.9 });
    // his chest
    for (let i = -3; i <= 3; i++) neck.push(lock({ root: v(i * 0.034 + 0.012, -0.035, 0.06 - i * i * 0.005), way: [i * 0.14, -1, 0.14], bend: [0, -1, -0.4], out: [i * 0.2, 0.2, 1], long: 0.17 - Math.abs(i) * 0.016, wide: 0.034, from: gold.clone(), to: light.clone(), curl: 0.3, sides: 5, steps: 5 }));
    for (let i = -3; i <= 3; i++) neck.push(lock({ root: v(i * 0.028, 0.012 - Math.abs(i) * 0.004, 0.035 - i * i * 0.004), way: [i * 0.16, -1, 0.3], bend: [0, -1, -0.4], out: [i * 0.2, 0.2, 1], long: 0.17 - Math.abs(i) * 0.018, wide: 0.032, from: deep.clone(), to: gold.clone().lerp(light, i % 2 ? 0 : 0.5), curl: 0.3 }));
    // the hair swept up and back from his brow
    [[0, 0.17], [0.038, 0.15], [-0.038, 0.15], [0.074, 0.13], [-0.074, 0.13]].forEach(([x, long]) => head.push(
      lock({ root: onSkin(f, v(x, 0.25, 0.05 - Math.abs(x) * 0.3), -0.018), way: [x * 4.5, 0.8, -0.35], bend: [x * 4, -0.7, -1], out: [x, 0.4, 1], long, wide: 0.034, from: tone('#b88a48'), to: light.clone(), curl: 0.55, steps: 7 })));
    for (const s of BOTH) {
      // heavy old brows
      [[[0.022, 0.172, 0.126], [0.7, 0.3, 0.15], 0.052], [[0.05, 0.176, 0.12], [0.95, 0.12, -0.05], 0.066], [[0.078, 0.172, 0.1], [1, -0.12, -0.3], 0.07]].forEach(([near, way, long]) => head.push(
        tuft(f, s, near, way, long, 0.0105, '#d9c493', '#fbf0cf', { bend: [s * 0.4, -1, 0], out: [0, 0.3, 1], curl: 0.5, sides: 5, steps: 5 })));
      // whiskers of fur by the mouth, white with age
      head.push(tuft(f, s, [0.055, 0.074, 0.165], [0.72, -0.55, -0.25], 0.085, 0.015, '#e6d3a2', '#f8edcc', { bend: [s * 0.2, -1, -0.3], out: [s * 0.3, 0.2, 1], curl: 0.45 }));
      head.push(tuft(f, s, [0.082, 0.07, 0.12], [0.75, -0.45, -0.4], 0.11, 0.022, '#cfae70', '#f0dfae', { out: [s * 0.6, 0.1, 0.8] }));
      // the two great braids, each with two rings of bronze
      const path = [[0.108, 0.17, 0.028], [0.138, 0.08, 0.044], [0.12, -0.02, 0.085], [0.1, -0.11, 0.112], [0.094, -0.19, 0.114]].map((p) => v(...mirror(p, s)));
      neck.push(...braid(path, 0.021, tone('#e2c98d'), tone('#9a7b46'), { turns: 5, steps: 22 }));
      const curve = new THREE.CatmullRomCurve3(path);
      for (const t of [0.5, 0.93]) neck.push(thread([curve.getPoint(t - 0.028), curve.getPoint(t), curve.getPoint(t + 0.028)], () => 0.018 - t * 0.005, (u, up) => tone(up > 0.3 ? '#e9b86a' : '#a8702f'), { sides: 8, steps: 3, shine: 0.05 }));
      for (let i = -1; i <= 1; i++) neck.push(lock({ root: curve.getPoint(0.96), way: [i * 0.35 + s * 0.05, -1, 0.05], bend: [i, 0, 0.2], long: 0.075, wide: 0.012, from: tone('#b89456'), to: light.clone(), sides: 4, steps: 4 }));
    }
    // his beard, on the chin
    for (let i = -2; i <= 2; i++) jaw.push(lock({ root: v(i * 0.017, 0.006, 0.16 - i * i * 0.008), way: [i * 0.22, -1, 0.12], bend: [0, -0.6, -1], out: [i * 0.2, 0, 1], long: 0.115 - Math.abs(i) * 0.024, wide: 0.017, from: tone('#c9a96c'), to: tone('#f6ebc8'), curl: 0.35 }));
    head.push(...whiskers(f, own, 0.085, '#f8efda'));
    return { head, neck: neck.map((g) => (g.attributes.shine.array[0] ? g : isMane(g))), jaw };
  },
};

// Creases of age under his eyes
function creases(f, own) {
  return BOTH.map((s) => stroke(f, [[s * 0.03, 0.104, 0.14], [s * 0.056, 0.097, 0.135], [s * 0.084, 0.106, 0.11]], (t) => 0.0011 * Math.sin(Math.PI * (0.05 + 0.9 * t)), tone(own.dark), 0.001));
}

const CELL = { wolf: 0.0158, fox: 0.015, lion: 0.017 };

// kind: 'wolf', 'fox' or 'lion'. Returns [{ name, bone, pivot, geometry }]: geometries with position, normal, color
// and shine, in the space of the head joint; pivot is where its bone is.
export function createHead(kind) {
  const own = { ...LOOKS[kind] };
  for (const key of ['fur', 'dark', 'pale']) own[key] = tone(own[key]);
  const f = headSolid(own);
  const jawF = jawSolid(own);
  const c = new THREE.Color();
  const inMouth = tone('#5a2130');
  const [, muzzle] = own.muzzle;
  const head = skin(f, [[-0.16, -0.01, -0.14], [0.16, 0.26, muzzle[2] + 0.07]], CELL[kind], (p, n) => {
    const color = PAINT[kind](p, n, own, c);
    if (n.y < -0.85 && p.z > own.corner + 0.01 && p.y < own.mouth + 0.006 && Math.abs(p.x) < own.jaw[3]) color.copy(inMouth); // the roof of the mouth
    return color;
  });
  const jaw = skin(jawF, [[-0.09, -0.04, -0.01], [0.09, own.mouth + 0.02, own.jaw[1][2] + 0.06]], CELL[kind], (p, n) => {
    if (n.y > 0.8 && Math.abs(p.x) < own.jaw[3] * 0.9 && p.y > own.mouth - 0.012 && p.z < own.jaw[1][2] - 0.012) return c.copy(inMouth).lerp(tone('#d4727e'), (1 - smoothstep(Math.abs(p.x), 0.006, 0.018)) * (1 - smoothstep(p.z, own.jaw[1][2] - 0.07, own.jaw[1][2] - 0.035))); // and the tongue
    return kind === 'lion' ? c.copy(own.pale).lerp(own.fur, smoothstep(-p.z, -0.12, -0.08)) : c.copy(own.pale);
  });
  const fur = FUR[kind](f, own);
  const face = [head, ...noseParts(own), ...mouthLine(f, own), ...teeth(own, true), ...(kind === 'lion' ? creases(f, own) : []), ...fur.head];
  // The neck: thick, and lost in fur
  const thick = kind === 'lion' ? 0.088 : kind === 'fox' ? 0.056 : 0.064;
  const neckF = solid([[cone([0, 0.085, -0.02], [0, -0.09, -0.015], thick, thick * 1.02), 0]]);
  const neck = skin(neckF, [[-0.11, -0.2, -0.13], [0.11, 0.19, 0.09]], 0.033, (p, n) => c.copy(own.fur).lerp(own.pale, smoothstep(p.z, 0.012, 0.03) * (kind === 'lion' ? 0 : 1)));
  const ruff = [];
  if (kind !== 'lion') {
    // the bib on the chest and the fur round the neck
    for (let i = -3; i <= 3; i++) ruff.push(lock({ root: v(i * 0.017, 0.012 - Math.abs(i) * 0.002, thick * 0.78 - i * i * 0.0035), way: [i * 0.14, -1, 0.24], bend: [0, -1, -0.5], out: [i * 0.25, 0.3, 1], long: (kind === 'fox' ? 0.125 : 0.14) - Math.abs(i) * 0.014, wide: 0.022, from: own.pale.clone().multiplyScalar(0.86), to: own.pale }));
    for (const s of BOTH) for (let i = 0; i < 5; i++) {
      const a = 0.75 + i * 0.52;
      ruff.push(lock({ root: v(s * Math.sin(a) * thick * 0.85, 0.03, Math.cos(a) * thick * 0.85 - 0.015), way: [s * Math.sin(a) * 0.55, -1, Math.cos(a) * 0.55], bend: [s * 0.2, -1, -0.2], out: [s * Math.sin(a), 0.3, Math.cos(a)], long: 0.115, wide: 0.027, from: own.dark, to: i < 1 ? own.pale : own.fur }));
    }
  }
  const at = frameOf(f, own.eye, 1).middle;
  const part = (name, bone, pivot, list) => ({ name, bone, pivot, geometry: mergeGeometries(list) });
  return [
    part('head', 'head', [0, 0, 0], face),
    part('neck', 'neck', [0, -0.06, -0.02], [neck, ...ruff, ...(fur.neck ?? [])]),
    part('jaw', 'jaw', [0, own.mouth, 0.05], [jaw, ...teeth(own, false), ...(fur.jaw ?? [])]),
    part('eyes', 'lids', [0, at.y, at.z], eyeParts(f, own)),
    ...BOTH.map((s) => part(`ear${s < 0 ? 'R' : 'L'}`, `ear${s < 0 ? 'R' : 'L'}`, mirror(own.ear.at, s), ear(own, s))),
  ];
}
export const KINDS_OF_HEAD = Object.keys(LOOKS);
