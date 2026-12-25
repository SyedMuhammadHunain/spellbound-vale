// The anatomy of a dragon, made in code: one flowing body from the tip of the tail to the neck, a sculpted head with
// curved horns, four legs, and wings of skin stretched between long fingers. The good dragons (dragon-view.js) and
// Vorrak (dragon-shape.js) are both built from it.
// It looks along +z, stands on y = 0, and is about ten units from nose to tail.
// Every point says which bone moves it (bones) and what it is painted as (slot, shade).
import * as THREE from 'three';

export const SLOTS = ['skin', 'belly', 'membrane', 'horn', 'crest', 'eye', 'pupil', 'light'];
const [SKIN, BELLY, MEMBRANE, HORN, CREST, EYE, PUPIL, LIGHT] = SLOTS.map((_, i) => i);
export const TAIL_BONES = 8;
export const NECK_BONES = 5;
export const FINGERS = 4;

// How finely it is made. rings, sides: of the body. web: across and along a wing skin.
export const DETAIL = {
  far: { rings: 11, sides: 4, head: [3, 4], web: [1, 1], finger: [2, 3], leg: [1, 3], horn: [2, 3], crest: 0, fine: false },
  near: { rings: 36, sides: 9, head: [10, 9], web: [3, 5], finger: [5, 4], leg: [6, 5], horn: [5, 4], crest: 20, fine: true },
  great: { rings: 70, sides: 16, head: [20, 16], web: [4, 8], finger: [8, 6], leg: [10, 8], horn: [8, 5], crest: 32, fine: true },
};

// The body from the tail to the head: [z, y, half width, half height]
const SPINE = [
  [-5.7, 1.35, 0.025, 0.03], [-4.75, 1.0, 0.09, 0.1], [-3.55, 0.82, 0.19, 0.22], [-2.35, 1.0, 0.36, 0.4],
  [-1.15, 1.42, 0.64, 0.68], [0, 1.47, 0.68, 0.77], [1.0, 1.66, 0.76, 0.9], [1.75, 2.12, 0.5, 0.6],
  [2.2, 2.85, 0.31, 0.38], [2.5, 3.55, 0.25, 0.3], [2.98, 3.98, 0.27, 0.29],
];
const HIP = 4; // which of these points
const SHOULDERS = 6.6;
const HEAD_AT = [2.9, 4.02]; // z, y: where the head begins

// The head from the back of the skull to the tip of the nose: [z from HEAD_AT, y, half width, height above, depth below]
const SKULL = [
  [-0.12, -0.02, 0.2, 0.22, 0.2], [0.14, 0.06, 0.38, 0.36, 0.26], [0.42, 0.08, 0.42, 0.36, 0.2], [0.66, 0.02, 0.33, 0.25, 0.12],
  [0.95, -0.05, 0.23, 0.19, 0.08], [1.28, -0.1, 0.19, 0.17, 0.07], [1.52, -0.11, 0.17, 0.18, 0.06], [1.68, -0.13, 0.04, 0.07, 0.02],
];
const JAW = [
  [0.2, -0.22, 0.3, 0.05, 0.18], [0.55, -0.24, 0.25, 0.04, 0.16], [0.95, -0.22, 0.17, 0.03, 0.12], [1.3, -0.22, 0.13, 0.03, 0.1], [1.56, -0.2, 0.03, 0.02, 0.03],
];
export const JAW_HINGE = [0.2, -0.16]; // z, y from HEAD_AT

// The wing on her right hand side of it (+x): shoulder, elbow, wrist, the tips of the fingers, and where the skin ends at the flank
const WING_OPEN = {
  shoulder: [0.5, 2.25, 0.85], elbow: [2.2, 2.95, 0.25], wrist: [3.7, 3.25, 1.15],
  tips: [[8.0, 3.1, -0.5], [6.5, 2.65, -2.35], [4.55, 2.35, -3.0], [2.55, 2.0, -2.75]], flank: [0.45, 1.75, -1.25],
};
const WING_FOLDED = {
  shoulder: [0.5, 2.25, 0.85], elbow: [0.84, 2.92, -0.5], wrist: [0.83, 2.3, 0.72],
  tips: [[0.3, 2.3, -3.5], [0.56, 1.88, -3.05], [0.74, 1.55, -2.5], [0.84, 1.33, -1.9]], flank: [0.56, 1.5, -1.25],
};

// Legs: hip, knee, ankle, toe, and how thick at each. stand: on the ground; fly: drawn up and trailing
const LEGS = [
  { z: 'front', radii: [0.3, 0.17, 0.11, 0.09], stand: [[0.5, 1.35, 1.05], [0.82, 0.78, 0.82], [0.76, 0.2, 1.12], [0.78, 0.07, 1.48]], fly: [[0.5, 1.35, 1.05], [0.66, 0.8, 0.55], [0.46, 0.75, 1.15], [0.45, 0.62, 1.45]] },
  { z: 'hind', radii: [0.46, 0.23, 0.13, 0.1], stand: [[0.5, 1.35, -1.0], [0.92, 0.95, -0.4], [0.84, 0.26, -1.08], [0.86, 0.07, -0.62]], fly: [[0.5, 1.35, -1.0], [0.68, 0.92, -1.45], [0.5, 0.92, -2.35], [0.48, 0.98, -2.85]] },
];

// What a build changes. girth: how thick; neck, tail, legs, head, wing: how long or large
export const BUILDS = {
  long: { girth: 0.76, neck: 1.3, tail: 1.45, legs: 0.82, head: 0.98, wing: 0.92, body: 1.12, horn: 1.15, whiskers: true },
  round: { girth: 1.34, neck: 0.66, tail: 0.68, legs: 0.92, head: 1.36, wing: 0.74, body: 0.86, horn: 0.6 },
  broad: { girth: 1.12, neck: 0.92, tail: 0.95, legs: 1.05, head: 1.04, wing: 1.3, body: 1, horn: 1 },
  storm: { girth: 1.5, neck: 1.1, tail: 1.18, legs: 1.12, head: 1.48, wing: 1.32, body: 1.02, horn: 1.45, wicked: true },
};

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Where the parts of a build are. The same for the builder, the bones and the movements.
export function frameOf(name) {
  const build = BUILDS[name];
  const hipZ = SPINE[HIP][0] * build.body;
  const chest = SPINE[6];
  const neckBase = V(0, SPINE[7][1], SPINE[7][0] * build.body);
  const spine = SPINE.map(([z, y, w, h], i) => {
    let at = [z * build.body, y];
    if (i < HIP) at = [hipZ + (z - SPINE[HIP][0]) * build.tail, SPINE[HIP][1] + (y - SPINE[HIP][1]) * (0.4 + 0.6 * build.tail)];
    if (i > 7) at = [neckBase.z + (z - SPINE[7][0]) * build.neck, neckBase.y + (y - SPINE[7][1]) * build.neck];
    const girth = i === 0 ? 1 : i === 1 ? lerp(1, build.girth, 0.5) : i >= 8 ? lerp(1, build.girth, 0.7) : build.girth;
    return { z: at[0], y: at[1], w: w * girth, h: h * girth };
  });
  const last = spine.at(-1);
  const head = V(0, last.y + (HEAD_AT[1] - SPINE.at(-1)[1]), last.z + (HEAD_AT[0] - SPINE.at(-1)[0]));
  const jaw = V(0, head.y + JAW_HINGE[1] * build.head, head.z + JAW_HINGE[0] * build.head);
  const nose = V(0, head.y - 0.11 * build.head, head.z + 1.62 * build.head);
  const lift = (build.girth - 1) * 0.25;
  const wing = (side, pose) => {
    const from = pose === 'folded' ? WING_FOLDED : WING_OPEN;
    const root = V(from.shoulder[0] * build.girth * side, from.shoulder[1] + lift, from.shoulder[2] * build.body);
    const place = ([x, y, z]) => V(
      (from.shoulder[0] * build.girth + (x - from.shoulder[0]) * (pose === 'folded' ? build.girth : build.wing)) * side,
      root.y + (y - from.shoulder[1]) * build.wing,
      root.z + (z - from.shoulder[2]) * build.wing);
    return { shoulder: root, elbow: place(from.elbow), wrist: place(from.wrist), tips: from.tips.map(place), flank: V(from.flank[0] * build.girth * side, from.flank[1] + lift, from.flank[2] * build.body) };
  };
  return {
    build, spine, head, jaw, nose, wing,
    tail: V(0, spine[HIP].y, spine[HIP].z), neck: V(0, neckBase.y - 0.15, neckBase.z - 0.1),
    chest: V(0, chest[1], chest[0] * build.body),
  };
}

// The place of the body at this many control points along the spine (0: tip of the tail)
export function spinePoint(frame, at) {
  const curve = new THREE.CatmullRomCurve3(frame.spine.map((p) => V(0, p.y, p.z)), false, 'centripetal');
  return curve.getPoint(clamp(at / (frame.spine.length - 1), 0, 1));
}
export const spineAtOf = (part, t) => (part === 'tail' ? HIP * (1 - t) : SHOULDERS + t * (SPINE.length - 1 - SHOULDERS));

// Hip, knee, ankle and toe of the four legs, numbered as their bones are
export function legJoints(frame, pose) {
  const list = [];
  for (const spec of LEGS) for (const side of [-1, 1]) list.push(legPlaces(frame, spec, side, pose));
  return list;
}

function legPlaces(frame, spec, side, pose) {
  const push = spec.z === 'front' ? 1 : -1;
  const places = spec[pose === 'folded' ? 'stand' : 'fly'].map(([x, y, z], i) => V(
    side * (x * frame.build.girth * (i === 0 ? 1 : 0.95)),
    pose === 'folded' ? 1.35 + (y - 1.35) * (i === 3 ? 1 : frame.build.legs) : y,
    push * frame.build.body + (z - push) * frame.build.legs));
  if (pose === 'folded') places[3].y = 0.07;
  if (pose === 'folded') places[2].y = Math.max(0.2, places[2].y);
  return places;
}

// ---- Putting points and triangles together ----
function createBuffer() {
  const points = [];
  const index = [];
  return {
    points, index,
    // rig: { part, t, side, leg, span, bones: [[name, weight], ...] }
    add(p, rig, slot, shade = 1) {
      points.push({ x: p.x, y: p.y, z: p.z, slot, shade, ...rig });
      return points.length - 1;
    },
    // Joins rows of points; closed: round like a tube
    grid(rows, closed) {
      for (let j = 0; j < rows.length - 1; j++) {
        const [a, b] = [rows[j], rows[j + 1]];
        const n = a.length;
        for (let i = 0; i < (closed ? n : n - 1); i++) {
          const k = (i + 1) % n;
          index.push(a[i], b[i], a[k], a[k], b[i], b[k]);
        }
      }
    },
    face: (a, b, c) => index.push(a, b, c),
  };
}

// Two bones share a point of a chain: the parameter t (0 to 1) along so many bones
function chain(name, t, count, before) {
  const at = clamp(t * count - 0.5, -1, count - 1);
  const i = Math.floor(at);
  const share = at - i;
  const first = i < 0 ? before : `${name}${i}`;
  const second = `${name}${Math.min(count - 1, i + 1)}`;
  return [[first, 1 - share], [second, share]];
}

// A tube along places with a thickness at each; sides round. rigAt(share) says what moves it.
function tube(buffer, places, radii, sides, rigAt, slot, shadeAt = () => 1) {
  const rows = places.map((place, i) => {
    const way = places[Math.min(places.length - 1, i + 1)].clone().sub(places[Math.max(0, i - 1)]).normalize();
    const across = new THREE.Vector3().crossVectors(way, Math.abs(way.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(across, way);
    const share = i / (places.length - 1);
    return Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const p = place.clone().addScaledVector(across, Math.cos(a) * radii[i]).addScaledVector(up, Math.sin(a) * radii[i]);
      return buffer.add(p, rigAt(share, p), slot, shadeAt(share, a));
    });
  });
  buffer.grid(rows, true);
  return rows;
}

const curveThrough = (places, count) => {
  const curve = new THREE.CatmullRomCurve3(places, false, 'centripetal');
  return Array.from({ length: count + 1 }, (_, i) => curve.getPoint(i / count));
};

// ---- The body ----
function spineSamples(frame, count) {
  const line = frame.spine.map((s) => V(0, s.y, s.z));
  const curve = new THREE.CatmullRomCurve3(line, false, 'centripetal');
  const n = frame.spine.length - 1;
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const at = t * n; // along the control points
    const j = Math.min(n - 1, Math.floor(at));
    const [a, b, share] = [frame.spine[j], frame.spine[j + 1], at - j];
    return { at, place: curve.getPoint(t), way: curve.getTangent(t), w: lerp(a.w, b.w, share), h: lerp(a.h, b.h, share) };
  });
}

// What moves a place of the body; at: along the control points of the spine
export function spineRig(at) {
  if (at < HIP) {
    const t = (HIP - at) / HIP;
    return { part: 'tail', t, bones: chain('tail', t, TAIL_BONES, 'body') };
  }
  if (at > SHOULDERS) {
    const t = (at - SHOULDERS) / (SPINE.length - 1 - SHOULDERS);
    return { part: 'neck', t, bones: chain('neck', t, NECK_BONES, 'body') };
  }
  return { part: 'body', t: 0, bones: [['body', 1]] };
}

const surfaceOf = (ring, a) => { // a point on the skin round a sample of the spine; a: 0 at the side, PI/2 on the back
  const up = V(0, ring.way.z, -ring.way.y).normalize();
  const sin = Math.sin(a);
  const h = ring.h * (sin < 0 ? 0.92 : 1);
  return ring.place.clone().addScaledVector(up, sin * h).add(V(Math.cos(a) * ring.w, 0, 0));
};

function body(buffer, frame, detail) {
  const samples = spineSamples(frame, detail.rings);
  const rows = samples.map((ring, j) => {
    const rig = spineRig(ring.at);
    return Array.from({ length: detail.sides }, (_, k) => {
      const a = (k / detail.sides) * Math.PI * 2 - Math.PI / 2; // starts below
      const sin = Math.sin(a);
      const isBelly = sin < -0.62;
      // belly plates in stripes; the back darker than the flanks
      const shade = isBelly ? (j % 2 ? 1 : 0.86) : 1.06 - 0.3 * smoothstep(sin, 0, 1) + (sin < -0.3 ? 0.08 : 0);
      return buffer.add(surfaceOf(ring, a), rig, isBelly ? BELLY : SKIN, shade);
    });
  });
  buffer.grid(rows, true);
  return samples;
}

// ---- A row of small curved fins along the back, and the fin at the end of the tail ----
function crest(buffer, frame, detail, samples) {
  if (!detail.crest) return;
  const tall = frame.build.wicked ? 1.7 : 1;
  for (let i = 0; i < detail.crest; i++) {
    const share = 0.14 + (i / detail.crest) * 0.83;
    const ring = samples[Math.round(share * (samples.length - 1))];
    const next = samples[Math.min(samples.length - 1, Math.round((share + 0.75 / detail.crest) * (samples.length - 1)))];
    const rig = spineRig(ring.at);
    const high = (0.1 + ring.h * 0.42) * tall * (i % 2 && !frame.build.wicked ? 0.72 : 1);
    const up = V(0, ring.way.z, -ring.way.y).normalize();
    const foot = surfaceOf(ring, Math.PI / 2).addScaledVector(up, -0.04);
    const end = surfaceOf(next, Math.PI / 2).addScaledVector(up, -0.04);
    const tip = foot.clone().lerp(end, 0.1).addScaledVector(up, high).addScaledVector(ring.way, -high * 0.75);
    const mid = foot.clone().lerp(end, 0.55).addScaledVector(up, high * 0.3).addScaledVector(ring.way, -high * 0.15);
    const [a, b, c, d] = [buffer.add(foot, rig, CREST, 0.8), buffer.add(tip, rig, CREST, 1.25), buffer.add(mid, rig, CREST, 1), buffer.add(end, rig, CREST, 0.8)];
    buffer.face(a, b, c);
    buffer.face(a, c, d);
  }
}

// Two leaf shaped fins of skin at the tip of the tail, upright and flat, so that it shows from every side
function tailFin(buffer, frame, detail) {
  const [tip, before] = [frame.spine[0], frame.spine[1]];
  const root = V(0, lerp(tip.y, before.y, 0.6), lerp(tip.z, before.z, 0.6));
  const way = V(0, tip.y - before.y, tip.z - before.z).normalize();
  const rig = spineRig(0.15);
  const long = frame.build.wicked ? 2.1 : 1.55;
  const n = detail.fine ? 8 : 2;
  for (const [sx, sy, wide] of [[0, 1, 0.55], [1, 0, 0.42]]) {
    const spine = [];
    const edges = [[], []];
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const middle = root.clone().addScaledVector(way, s * long);
      middle.y += s * s * 0.25;
      spine.push(buffer.add(middle, rig, CREST, 0.85));
      const spread = Math.sin(Math.min(1, s * 0.95 + 0.04) * Math.PI) ** 0.7 * wide * (1 - s * 0.25) * (detail.fine && i % 2 ? 0.8 : 1);
      [-1, 1].forEach((side, k) => edges[k].push(buffer.add(middle.clone().add(V(sx * side * spread, sy * side * spread, -spread * 0.35)), rig, MEMBRANE, 1.15)));
    }
    for (const edge of edges) buffer.grid([spine, edge], false);
  }
}

// ---- The head ----
function headLoft(buffer, rings, sides, frame, rig, shadeOf, detail) {
  const s = frame.build.head;
  const curve = (column) => new THREE.CatmullRomCurve3(rings.map((r) => V(r[column], 0, 0)));
  const columns = [0, 1, 2, 3, 4].map(curve);
  const count = detail.head[0];
  const rows = Array.from({ length: count + 1 }, (_, j) => {
    const [z, y, w, up, down] = columns.map((c) => c.getPoint(j / count).x);
    return Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2 - Math.PI / 2;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      // flat cheeks and a ridge over each eye
      const brow = Math.exp(-((z - 0.5) ** 2) / 0.03) * Math.exp(-((sin - 0.75) ** 2) / 0.05) * Math.abs(cos) * 0.12;
      const p = V(cos * (w + brow), y + sin * (sin > 0 ? up : down) + brow, z).multiplyScalar(s).add(V(0, frame.head.y, frame.head.z));
      const [slot, shade] = shadeOf(sin, z);
      return buffer.add(p, rig, slot, shade);
    });
  });
  buffer.grid(rows, true);
}

// An eye that looks out to the side and a little ahead: a ball with a dark slit, a spark of light and a lid line
function eye(buffer, frame, side, detail) {
  const s = frame.build.head;
  const wicked = frame.build.wicked;
  const size = (wicked ? 0.11 : 0.105) * s;
  const middle = V(side * 0.33 * s, frame.head.y + 0.12 * s, frame.head.z + 0.55 * s);
  const out = V(side * 0.94, 0.04, 0.34).normalize(); // to the side, so that it does not stare from the front
  const right = new THREE.Vector3().crossVectors(V(0, 1, 0), out).normalize();
  const up = new THREE.Vector3().crossVectors(out, right);
  const rig = { part: 'head', t: 1, eye: middle.y, bones: [['head', 1]] };
  const front = right.z > 0 ? 1 : -1; // towards the nose along "right"
  const at = (x, y, z) => middle.clone().addScaledVector(right, x * front).addScaledVector(up, y).addScaledVector(out, z);
  const disc = (wide, high, bulge, slot, shade, dx = 0, dy = 0, sides = detail.fine ? 10 : 4) => {
    const centre = buffer.add(at(dx, dy, bulge), rig, slot, shade);
    const rim = Array.from({ length: sides }, (_, k) => {
      const [cos, sin] = [Math.cos((k / sides) * Math.PI * 2), Math.sin((k / sides) * Math.PI * 2)];
      return buffer.add(at(dx + cos * wide, dy + sin * high + cos * wide * 0.16, bulge * 0.45), rig, slot, shade * 0.85); // tipped up towards the nose
    });
    rim.forEach((a, k) => buffer.face(centre, a, rim[(k + 1) % sides]));
  };
  if (!detail.fine) {
    disc(size * 1.25, size * 0.8, 0.05 * s, EYE, 1);
    return;
  }
  disc(size * 1.55, size * 0.98, 0.03 * s, PUPIL, 1.3); // the rim round it
  disc(size * 1.34, size * 0.8, 0.065 * s, EYE, 1.1);
  disc(size * (wicked ? 0.18 : 0.46), size * 0.7, 0.085 * s, PUPIL, 1);
  disc(size * 0.17, size * 0.17, 0.1 * s, LIGHT, 1, size * 0.3, size * 0.14, 6);
  // the lid: a soft fold over the upper part of the eye, and a long line that runs out to the back
  const [lid, edge] = [[], []];
  for (let i = 0; i <= 8; i++) {
    const u = i / 4 - 1; // -1 at the back, 1 towards the nose
    const arch = Math.sqrt(Math.max(0, 1 - u * u));
    const low = size * (wicked ? 0.12 + 0.3 * u * -1 : 0.34) * (0.4 + 0.6 * arch) + u * size * 0.25;
    lid.push(buffer.add(at(u * size * 1.62, low, (0.045 + 0.07 * arch) * s), rig, PUPIL, 1.3));
    edge.push(buffer.add(at(u * size * 1.75, size * (0.55 + 0.75 * arch) + u * size * 0.2, 0.03 * s), rig, SKIN, 0.86));
  }
  const under = lid.map((i, k) => {
    const p = buffer.points[i];
    return buffer.add(V(p.x, p.y + size * 0.14, p.z).addScaledVector(out, 0.004), rig, SKIN, 1);
  });
  buffer.grid([lid, under, edge], false);
}

function horn(buffer, frame, detail, start, bends, radius) {
  const s = frame.build.head;
  const places = [start, ...bends].map(([x, y, z]) => V(x * s, frame.head.y + y * s, frame.head.z + z * s));
  const [n, sides] = detail.horn;
  const line = curveThrough(places, n);
  const radii = line.map((_, i) => radius * s * (1 - (i / n) ** 1.3) + 0.004);
  tube(buffer, line, radii, sides, () => ({ part: 'head', t: 1, bones: [['head', 1]] }), HORN, (t) => (0.75 + 0.55 * t) * (1 - 0.14 * (Math.floor(t * n) % 2)));
}

function head(buffer, frame, detail) {
  const rig = { part: 'head', t: 1, bones: [['head', 1]] };
  const jawRig = { part: 'jaw', t: 1, bones: [['jaw', 1]] };
  headLoft(buffer, SKULL, detail.head[1], frame, rig, (sin, z) => (sin < -0.6 ? [BELLY, 0.9] : [SKIN, 1.08 - 0.24 * smoothstep(sin, 0.2, 1) - (z > 1.4 ? 0.1 : 0)]), detail);
  if (detail.fine) headLoft(buffer, JAW, Math.max(4, detail.head[1] - 2), frame, jawRig, (sin) => (sin > 0.5 ? [MEMBRANE, 0.45] : [BELLY, 0.96]), detail);
  const s = frame.build.head;
  const h = frame.build.horn;
  for (const side of [-1, 1]) {
    eye(buffer, frame, side, detail);
    // the long horns sweep back and curve up at their ends
    horn(buffer, frame, detail, [side * 0.22, 0.3, 0.2], [[side * 0.38, 0.55 + 0.1 * h, -0.3 * h], [side * 0.46, 0.62 + 0.2 * h, -0.85 * h], [side * 0.4, 0.82 + 0.3 * h, -1.28 * h]], 0.14);
    if (!detail.fine) continue;
    horn(buffer, frame, detail, [side * 0.34, 0.16, 0.14], [[side * 0.58, 0.24, -0.2 * h], [side * 0.68, 0.28 + 0.08 * h, -0.55 * h]], 0.085);
    // nostril, and a fan of skin with fine points behind the cheek
    const nose = [[side * 0.1, 0.03, 1.46], [side * 0.14, 0.09, 1.52], [side * 0.11, 0.06, 1.6]];
    horn(buffer, frame, detail, nose[0], nose.slice(1), 0.055);
    const at = (x, y, z, slot, shade) => buffer.add(V(x * s * side, frame.head.y + y * s, frame.head.z + z * s), rig, slot, shade);
    const root = at(0.33, -0.08, 0.24, SKIN, 0.9);
    const points = [[0.72, 0.22, -0.35], [0.78, -0.02, -0.42], [0.68, -0.26, -0.32], [0.46, -0.36, -0.08]];
    const rim = points.map(([x, y, z]) => at(x, y, z, CREST, 1.15));
    for (let i = 0; i < points.length - 1; i++) {
      const [x, y, z] = points[i].map((v, k) => (v + points[i + 1][k]) / 2);
      const notch = at(lerp(x, 0.33, 0.3), lerp(y, -0.08, 0.3), lerp(z, 0.24, 0.3), MEMBRANE, 1.05);
      buffer.face(root, rim[i], notch);
      buffer.face(root, notch, rim[i + 1]);
    }
    for (const [x, y, z] of points.slice(0, 3)) horn(buffer, frame, detail, [side * 0.33, -0.08, 0.24], [[side * x * 0.8, y * 0.85, z * 0.7], [side * x * 1.08, y * 1.1, z * 1.12]], 0.035);
    for (let i = 0; frame.build.wicked && i < 7; i++) { // teeth: only the wicked one shows them
      const z = 0.75 + i * 0.12;
      const x = side * (0.2 - i * 0.012);
      horn(buffer, frame, detail, [x, -0.1, z], [[x * 1.04, -0.17, z + 0.02], [x, -0.2 - (i === 1 ? 0.06 : 0), z + 0.01]], 0.028);
    }
    // whiskers; the builds without them have them too, shrunk to nothing, so that all have the same points
    const [from, ...to] = [[side * 0.17, -0.08, 1.45], [side * 0.44, -0.28, 1.36], [side * 0.52, -0.66, 0.95], [side * 0.47, -0.82, 0.4]];
    if (!frame.build.wicked) horn(buffer, frame, detail, from, frame.build.whiskers ? to : [from, from, from], frame.build.whiskers ? 0.02 : -0.004);
    if (frame.build.wicked) horn(buffer, frame, detail, [side * 0.3, -0.24, 0.45], [[side * 0.52, -0.4, 0.2], [side * 0.6, -0.42, -0.25]], 0.09); // spurs on the jaw
  }
  if (frame.build.wicked) horn(buffer, frame, detail, [0, 0.0, 1.5], [[0, 0.22, 1.55], [0, 0.34, 1.42]], 0.07);
}

// ---- Legs ----
function leg(buffer, frame, detail, spec, side, number, pose) {
  const places = legPlaces(frame, spec, side, pose);
  const [rings, sides] = detail.leg;
  const thick = lerp(1, frame.build.girth, 0.8) * (frame.build.wicked ? 1.22 : 1);
  // the line through hip, knee, ankle and toe, thick at the thigh and fine at the ankle
  const line = curveThrough(places, rings);
  const radiusAt = (t) => {
    const at = t * 3;
    const i = Math.min(2, Math.floor(at));
    return lerp(spec.radii[i], spec.radii[i + 1], at - i) * thick * (t < 0.3 ? 1 + 0.22 * Math.sin((t / 0.3) * Math.PI) : 1);
  };
  const rigAt = (t) => {
    const bones = t < 0.4 ? [[`hip${number}`, 1]] : t < 0.6 ? [[`hip${number}`, (0.6 - t) * 5], [`knee${number}`, (t - 0.4) * 5]] : t < 0.82 ? [[`knee${number}`, 1]] : [[`foot${number}`, 1]];
    return { part: 'leg', t, leg: number, bones };
  };
  tube(buffer, line, line.map((_, i) => radiusAt(i / rings)), sides, rigAt, SKIN, (t, a) => (Math.sin(a) < -0.4 ? 0.9 : 1.02 - 0.2 * smoothstep(t, 0.6, 1)));
  if (!detail.fine) return;
  const toe = places[3];
  const way = toe.clone().sub(places[2]).setY(0).normalize();
  if (way.lengthSq() === 0) way.set(0, 0, 1);
  const across = V(way.z, 0, -way.x);
  for (const k of [-1, 0, 1]) {
    const root = toe.clone().addScaledVector(across, k * 0.11 * thick);
    const knuckle = root.clone().addScaledVector(way, 0.2).addScaledVector(across, k * 0.08);
    knuckle.y += 0.02;
    const claw = knuckle.clone().addScaledVector(way, 0.14);
    claw.y -= 0.07;
    tube(buffer, [root, knuckle], [0.075 * thick, 0.05 * thick], 4, () => rigAt(1), SKIN, () => 0.85);
    tube(buffer, [knuckle, knuckle.clone().lerp(claw, 0.5).add(V(0, 0.03, 0)), claw], [0.045 * thick, 0.028, 0.004], 4, () => rigAt(1), HORN, () => 1);
  }
}

// ---- Wings ----
// The bones of a wing: arm (from the shoulder), fore (from the elbow), and finger0 to finger3 (from the wrist)
function wing(buffer, frame, detail, side, pose) {
  const w = frame.wing(side, pose);
  const s = side > 0 ? 'R' : 'L';
  const [nArm, sides] = detail.finger;
  const rig = (span, bones) => ({ part: 'wing', t: 0, side, span, bones });
  const armBone = (t) => [[`arm${s}`, 1 - smoothstep(t, 0.8, 1) * 0.5], [`fore${s}`, smoothstep(t, 0.8, 1) * 0.5]];
  const foreBone = (t) => [[`fore${s}`, 1 - 0.5 * (1 - smoothstep(t, 0, 0.2))], [`arm${s}`, 0.5 * (1 - smoothstep(t, 0, 0.2))]];
  const bow = (a, b, by) => curveThrough([a, a.clone().lerp(b, 0.5).add(by), b], nArm);
  const thick = lerp(1, frame.build.girth, 0.4) * (frame.build.wicked ? 1.15 : 1);

  const arm = bow(w.shoulder, w.elbow, V(0, 0.14, 0.12));
  tube(buffer, arm, arm.map((_, i) => lerp(0.29, 0.14, i / nArm) * thick), sides, (t) => rig(0.3 * t, armBone(t)), SKIN, () => 0.92);
  const fore = bow(w.elbow, w.wrist, V(0, 0.1, 0.16));
  tube(buffer, fore, fore.map((_, i) => lerp(0.15, 0.1, i / nArm) * thick), sides, (t) => rig(0.3 + 0.2 * t, foreBone(t)), SKIN, () => 0.92);
  // the thumb claw at the wrist
  if (detail.fine) {
    const hook = w.wrist.clone().add(V(side * 0.12, 0.22, 0.34));
    tube(buffer, [w.wrist, hook, hook.clone().add(V(side * 0.06, -0.1, 0.16))], [0.09, 0.05, 0.003], 5, () => rig(0.5, [[`fore${s}`, 1]]), HORN);
  }

  // Each finger is a long bowed bone. The last "finger" is the line along the flank.
  const lines = w.tips.map((tip) => bow(w.wrist, tip, V(0, 0.34, 0.16).multiplyScalar(frame.build.wing)));
  lines.forEach((line, k) => tube(buffer, line, line.map((_, i) => lerp(0.095, 0.012, i / nArm) * thick), Math.max(3, sides - 1), (t) => rig(0.5 + 0.5 * t, [[`finger${k}${s}`, 1]]), k === 0 ? SKIN : HORN, (t) => (k === 0 ? 0.9 : 0.72 + 0.2 * t)));

  if (frame.build.wicked) {
    lines.forEach((line, k) => {
      const [before, tip] = [line.at(-2), line.at(-1)];
      const on = tip.clone().sub(before).normalize();
      const hook = tip.clone().addScaledVector(on, 0.3).add(V(0, -0.02, 0.1));
      tube(buffer, [tip, hook, hook.clone().add(V(0, -0.22, 0.14))], [0.06, 0.035, 0.003], 4, () => rig(1, [[`finger${k}${s}`, 1]]), HORN, () => 1.2);
    });
    const spur = w.elbow.clone().add(V(side * 0.15, 0.5, -0.45));
    tube(buffer, [w.elbow, w.elbow.clone().lerp(spur, 0.5).add(V(0, 0.12, 0)), spur], [0.11, 0.06, 0.003], 5, () => rig(0.3, [[`fore${s}`, 1]]), HORN);
  }

  // The skin between two fingers: its outer edge is drawn in between them like a scallop, and it bellies a little.
  const [across, along] = detail.web;
  const web = (lineA, lineB, bonesA, bonesB, spanOf, deep) => {
    const rows = [];
    for (let j = 0; j <= along; j++) {
      const u = j / along;
      rows.push(Array.from({ length: across * 2 + 1 }, (_, i) => {
        const v = i / (across * 2);
        const a = lineA(u);
        const b = lineB(u);
        const p = a.clone().lerp(b, v);
        const arch = Math.sin(v * Math.PI);
        p.lerp(w.wrist, arch * deep * u ** 3);
        p.y -= arch * Math.sin(u * Math.PI * 0.8) * 0.16 * frame.build.wing;
        if (frame.build.wicked && j === along && i % 2) p.lerp(w.wrist, deep * (i % 4 === 1 ? 0.55 : 0.25)); // torn into points
        const bones = [...bonesA.map(([n, q]) => [n, q * (1 - v)]), ...bonesB.map(([n, q]) => [n, q * v])];
        const nearBone = 1 - Math.min(v, 1 - v) * 2;
        return buffer.add(p, rig(spanOf(u), bones), MEMBRANE, lerp(1.14, 0.8, nearBone ** 2) * (0.86 + 0.28 * u) * (u > 0.97 ? 1.18 : 1));
      }));
    }
    buffer.grid(rows, false);
  };
  const on = (line) => (u) => {
    const at = u * (line.length - 1);
    const i = Math.min(line.length - 2, Math.floor(at));
    return line[i].clone().lerp(line[i + 1], at - i);
  };
  for (let k = 0; k < FINGERS - 1; k++) web(on(lines[k]), on(lines[k + 1]), [[`finger${k}${s}`, 1]], [[`finger${k + 1}${s}`, 1]], (u) => 0.5 + 0.5 * u, 0.3);
  // from the last finger down to the flank
  const flankLine = (u) => (u < 0.5 ? w.wrist.clone().lerp(w.elbow, u * 2) : w.elbow.clone().lerp(w.flank, u * 2 - 1));
  web(on(lines[FINGERS - 1]), flankLine, [[`finger${FINGERS - 1}${s}`, 1]], [[`arm${s}`, 1]], (u) => 0.5 - 0.25 * u, 0.16);
  // the narrow skin in front of the arm
  web((u) => w.shoulder.clone().add(V(0, -0.05, 0.1)).lerp(w.wrist, u), on(curveThrough([w.shoulder, w.elbow, w.wrist], nArm)), [[`arm${s}`, 1]], [[`fore${s}`, 1]], (u) => u * 0.5, 0);
}

// name: a build; detail: one of DETAIL; pose: 'open' (flying: wings spread, legs drawn up) or 'folded' (standing).
// Both poses have the same points in the same order.
export { surfaceOf, spineSamples };
export function dragonBody(name, detail, pose = 'open') {
  const frame = frameOf(name);
  const buffer = createBuffer();
  const samples = body(buffer, frame, detail);
  crest(buffer, frame, detail, samples);
  tailFin(buffer, frame, detail);
  head(buffer, frame, detail);
  let number = 0;
  for (const spec of LEGS) for (const side of [-1, 1]) leg(buffer, frame, detail, spec, side, number++, pose);
  for (const side of [-1, 1]) wing(buffer, frame, detail, side, pose);

  const position = new Float32Array(buffer.points.length * 3);
  buffer.points.forEach((p, i) => position.set([p.x, p.y, p.z], i * 3));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(buffer.index);
  geometry.computeVertexNormals();
  return { frame, points: buffer.points, index: buffer.index, position, normal: geometry.attributes.normal.array, geometry };
}
