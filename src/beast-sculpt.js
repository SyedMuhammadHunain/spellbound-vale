// Tools with which the heads of the beast people are sculpted: soft solids that melt into each other, a skin over
// them, paint on the skin, lines laid onto it, and locks of fur. Only geometry, so that a test can read it all.
import * as THREE from 'three';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const vec = (a) => new THREE.Vector3(...a);

// ---- Soft solids: each gives the distance from a place to its skin. ----
// An egg with three radii, turned about x by `tilt` and about y by `turn`.
export function ball([cx, cy, cz], [rx, ry, rz], { turn = 0, tilt = 0, roll = 0 } = {}) {
  const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, roll, 'YXZ')).invert().elements;
  return (x, y, z) => {
    const [dx, dy, dz] = [x - cx, y - cy, z - cz];
    const px = e[0] * dx + e[4] * dy + e[8] * dz;
    const py = e[1] * dx + e[5] * dy + e[9] * dz;
    const pz = e[2] * dx + e[6] * dy + e[10] * dz;
    const k0 = Math.hypot(px / rx, py / ry, pz / rz);
    const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };
}
// From a to b, thick ra at a and rb at b.
export function cone([ax, ay, az], [bx, by, bz], ra, rb) {
  const [ex, ey, ez] = [bx - ax, by - ay, bz - az];
  const long = ex * ex + ey * ey + ez * ez;
  return (x, y, z) => {
    const t = clamp(((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / long, 0, 1);
    return Math.hypot(x - ax - ex * t, y - ay - ey * t, z - az - ez * t) - lerp(ra, rb, t);
  };
}
export const melt = (a, b, k) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
// list: [solid, how softly it joins what is before it, true if it is cut away]
export function solid(list) {
  return (x, y, z) => {
    let d = 1e9;
    for (const [shape, soft = 0.02, isCut = false] of list) {
      const own = shape(x, y, z);
      d = isCut ? -melt(-d, own, soft) : melt(d, own, soft);
    }
    return d;
  };
}
const NUDGE = 0.0015;
export function slope(f, p, out = new THREE.Vector3()) {
  const { x, y, z } = p;
  return out.set(f(x + NUDGE, y, z) - f(x - NUDGE, y, z), f(x, y + NUDGE, z) - f(x, y - NUDGE, z), f(x, y, z + NUDGE) - f(x, y, z - NUDGE)).normalize();
}
// The place on the skin nearest to p, `off` metres above it
export function onSkin(f, p, off = 0) {
  const at = p.clone();
  const n = new THREE.Vector3();
  for (let i = 0; i < 6; i++) at.addScaledVector(slope(f, at, n), off - f(at.x, at.y, at.z));
  return at;
}
// The first place of the skin that a ray meets which flies from `from` along `way`
export function hitSkin(f, from, way, off = 0) {
  const at = from.clone();
  for (let i = 0; i < 80; i++) {
    const d = f(at.x, at.y, at.z) - off;
    if (d < 0.0004) return at;
    if (d > 1) break;
    at.addScaledVector(way, Math.max(d * 0.7, 0.0008));
  }
  return at;
}

// ---- A geometry from lists ----
export function makeGeometry(points, normals, colors, index, shine = 0) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('shine', new THREE.Float32BufferAttribute(new Float32Array(points.length / 3).fill(shine), 1));
  geometry.setIndex(index);
  if (normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  else geometry.computeVertexNormals();
  return geometry;
}

// ---- The skin over a solid: one corner in every cell that the skin goes through. ----
// box: [least, most]. paint(at, normal) gives a THREE.Color. Hollows are painted a little darker.
export function skin(f, [least, most], cell, paint) {
  const n = least.map((v, i) => Math.ceil((most[i] - v) / cell) + 1);
  const value = new Float32Array(n[0] * n[1] * n[2]);
  const spot = (i, j, k) => (k * n[1] + j) * n[0] + i;
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    value[spot(i, j, k)] = f(least[0] + i * cell, least[1] + j * cell, least[2] + k * cell);
  }
  const corner = new Int32Array(value.length).fill(-1);
  const points = [];
  const normals = [];
  const colors = [];
  const at = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const near = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const v = near.map(([a, b, c]) => value[spot(i + a, j + b, k + c)]);
    let [x, y, z, count] = [0, 0, 0, 0];
    for (const [a, b] of EDGES) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      x += near[a][0] + (near[b][0] - near[a][0]) * t;
      y += near[a][1] + (near[b][1] - near[a][1]) * t;
      z += near[a][2] + (near[b][2] - near[a][2]) * t;
      count++;
    }
    if (!count) continue;
    at.set(least[0] + (i + x / count) * cell, least[1] + (j + y / count) * cell, least[2] + (k + z / count) * cell);
    at.copy(onSkin(f, at));
    slope(f, at, normal);
    corner[spot(i, j, k)] = points.length / 3;
    points.push(at.x, at.y, at.z);
    normals.push(normal.x, normal.y, normal.z);
    let open = 0;
    for (const h of [0.012, 0.028, 0.055]) open += clamp(f(at.x + normal.x * h, at.y + normal.y * h, at.z + normal.z * h) / h, 0, 1) / 3;
    const color = paint(at, normal);
    const shade = 0.55 + 0.45 * smoothstep(open, 0.25, 0.95);
    colors.push(color.r * shade, color.g * shade, color.b * (shade * 0.88 + 0.12)); // hollows go a little violet
  }
  const index = [];
  const step = [1, n[0], n[0] * n[1]];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    const here = [i, j, k];
    const p = spot(i, j, k);
    for (let axis = 0; axis < 3; axis++) {
      const [b, c] = [(axis + 1) % 3, (axis + 2) % 3];
      if (here[axis] >= n[axis] - 1 || here[b] === 0 || here[c] === 0 || here[b] >= n[b] - 1 || here[c] >= n[c] - 1) continue;
      const inside = value[p] < 0;
      if (inside === value[p + step[axis]] < 0) continue;
      const quad = [p - step[b] - step[c], p - step[c], p, p - step[b]].map((q) => corner[q]);
      const [q0, q1, q2, q3] = inside ? quad : quad.reverse();
      index.push(q0, q1, q2, q0, q2, q3);
    }
  }
  return makeGeometry(points, normals, colors, index);
}

// ---- A round thread through places, thick as radius(t) says. flat: how much thinner it is along `up(t)`. ----
export function thread(places, radius, color, { sides = 6, steps = places.length * 3, flat = 1, up = null, shine = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(places, false, 'catmullrom', 0.5);
  const tone = typeof color === 'function' ? color : () => color;
  const points = [];
  const colors = [];
  const index = [];
  const side = new THREE.Vector3();
  const above = new THREE.Vector3();
  const at = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const middle = curve.getPoint(t);
    const ahead = curve.getTangent(t);
    const wanted = up ? up(t, middle) : Math.abs(ahead.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    side.crossVectors(wanted, ahead).normalize();
    above.crossVectors(ahead, side).normalize();
    const r = radius(t);
    for (let j = 0; j < sides; j++) {
      const angle = (j / sides) * Math.PI * 2;
      at.copy(middle).addScaledVector(side, Math.cos(angle) * r).addScaledVector(above, Math.sin(angle) * r * flat);
      points.push(at.x, at.y, at.z);
      const c = tone(t, Math.sin(angle), Math.cos(angle));
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < sides; j++) {
    const [a, b] = [i * sides + j, i * sides + ((j + 1) % sides)];
    index.push(a, b, a + sides, b, b + sides, a + sides);
  }
  for (const [ring, isEnd] of [[0, false], [steps, true]]) {
    const middle = curve.getPoint(isEnd ? 1 : 0);
    const n = points.length / 3;
    points.push(middle.x, middle.y, middle.z);
    colors.push(...colors.slice(ring * sides * 3, ring * sides * 3 + 3));
    for (let j = 0; j < sides; j++) {
      const [a, b] = [ring * sides + j, ring * sides + ((j + 1) % sides)];
      index.push(...(isEnd ? [a, b, n] : [b, a, n]));
    }
  }
  return makeGeometry(points, null, colors, index, shine);
}

// A big soft lock of fur: broad at its root, a point at its end, bent from `way` towards `bend`.
// out: the side its broad face looks to. from, to: its colour at the root and at the tip.
export function lock({ root, way, bend = [0, -1, 0], out = null, long, wide, thick = 0.42, from, to, curl = 0.35, sides = 6, steps = 6, wave = 0 }) {
  const a = root.clone();
  const d = vec(way).normalize();
  const b = vec(bend).normalize();
  const across = new THREE.Vector3().crossVectors(d, b).normalize();
  const places = [0, 0.33, 0.66, 1].map((t) => a.clone()
    .addScaledVector(d, long * t * (1 - curl * t * 0.4))
    .addScaledVector(b, long * curl * t * t)
    .addScaledVector(across, long * wave * Math.sin(t * Math.PI * 1.6)));
  const facing = out ? vec(out).normalize() : null;
  const tone = new THREE.Color();
  return thread(places, (t) => wide * Math.max(0.04, Math.sin(Math.PI * (0.22 + 0.78 * t)) ** 0.85 * (1 - t * 0.15)),
    (t, sin) => tone.copy(from).lerp(to, smoothstep(t, 0.15, 0.85)).multiplyScalar(sin < -0.3 ? 0.8 : 1),
    { sides, steps, flat: thick, up: facing ? () => facing : null });
}

// Three strands that lie over each other along a path, as hair is braided. Ends in a tied tuft.
export function braid(places, wide, color, dark, { turns = 5, steps = 34 } = {}) {
  const curve = new THREE.CatmullRomCurve3(places);
  const made = [];
  const tone = new THREE.Color();
  for (let s = 0; s < 3; s++) {
    const strand = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const at = curve.getPoint(t);
      const ahead = curve.getTangent(t);
      const side = new THREE.Vector3(0, 0, 1).cross(ahead).normalize();
      const front = new THREE.Vector3().crossVectors(ahead, side).normalize();
      const angle = t * turns * Math.PI * 2 + (s * Math.PI * 2) / 3;
      const thin = 1 - 0.45 * t;
      strand.push(at.addScaledVector(side, Math.sin(angle) * wide * 0.62 * thin).addScaledVector(front, Math.sin(angle * 2) * wide * 0.3 * thin));
    }
    made.push(thread(strand, (t) => wide * 0.52 * (1 - 0.45 * t), (t, sin) => tone.copy(color).lerp(dark, sin < 0 ? 0.55 : s * 0.12), { sides: 5, steps }));
  }
  return made;
}
