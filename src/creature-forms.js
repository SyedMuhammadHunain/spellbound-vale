// The shapes that the creatures of the old ring are made of: roots, thorns, cloth, stones and lights.
// Each is modelled in metres around the joint it hangs on, then put into a box of one metre as all shapes are.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { knightForms } from './knight-shape.js';
import { chance, noise } from './noise.js';
import { packRocks } from './rocks.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const { cos, sin, PI, max, min, abs } = Math;
const { lerp, smoothstep, clamp } = THREE.MathUtils;
const UP = vec(0, 1, 0);

export const forms = {}; // name → { geometry, position, size }: its middle and size in metres

function add(name, geometry, { isFlat = false } = {}) {
  let made = geometry.index ? geometry.toNonIndexed() : geometry;
  if (isFlat) made.computeVertexNormals();
  made.computeBoundingBox();
  const size = made.boundingBox.getSize(vec(0, 0, 0)).max(vec(0.002, 0.002, 0.002)); // a flat sheet has no depth
  const position = made.boundingBox.getCenter(vec(0, 0, 0));
  const { normal } = made.attributes;
  const kept = normal.clone();
  made = made.translate(-position.x, -position.y, -position.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  // The piece is scaled back to its size, and with it these; so they are bent the other way first.
  for (let i = 0; i < kept.count; i++) {
    const n = vec(kept.getX(i) * size.x, kept.getY(i) * size.y, kept.getZ(i) * size.z).normalize();
    kept.setXYZ(i, n.x, n.y, n.z);
  }
  made.setAttribute('normal', kept);
  made.deleteAttribute('uv');
  forms[name] = { geometry: made, position, size };
}
// The same for its left side
function addLeft(name) {
  const { geometry, position, size } = forms[name];
  const left = geometry.clone().scale(-1, 1, 1);
  for (const { array } of Object.values(left.attributes)) { // turned round, so that its outer side stays outside
    for (let i = 0; i < array.length; i += 9) for (let k = 0; k < 3; k++) [array[i + k], array[i + 6 + k]] = [array[i + 6 + k], array[i + k]];
  }
  forms[`${name}-left`] = { geometry: left, position: position.clone().setX(-position.x), size };
}

// A tube through places [x, y, z, how wide, how high]. grooves: how deep it is furrowed, as a twisted root is.
// paint(t, up, x, y, z) gives light and dark, or a colour, for each corner; t runs along it, up is 1 on top.
function tube(places, { sides = 7, steps = 4, grooves = 0, many = 3, twist = 4, seed = 1, rough = 0.06, paint = null } = {}) {
  const curve = new THREE.CatmullRomCurve3(places.map(([x, y, z]) => vec(x, y, z)), false, 'catmullrom', 0.5);
  const count = (places.length - 1) * steps;
  const points = [];
  const colors = [];
  const index = [];
  const side = vec(1, 0, 0);
  const up = vec(0, 1, 0);
  const at = vec(0, 0, 0);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const middle = curve.getPoint(t);
    const ahead = curve.getTangent(t);
    side.crossVectors(ahead, abs(ahead.y) > 0.9 ? vec(0, 0, 1) : UP).normalize();
    up.crossVectors(side, ahead).normalize();
    const n = min(places.length - 2, Math.floor(t * (places.length - 1)));
    const share = t * (places.length - 1) - n;
    const wide = lerp(places[n][3], places[n + 1][3], share);
    const high = lerp(places[n][4] ?? places[n][3], places[n + 1][4] ?? places[n + 1][3], share);
    for (let j = 0; j < sides; j++) {
      const angle = (j / sides) * 2 * PI;
      const bump = 1 + grooves * cos(angle * many + t * twist) + rough * (chance(i, j, seed) * 2 - 1);
      at.copy(middle).addScaledVector(side, cos(angle) * wide * bump).addScaledVector(up, sin(angle) * high * bump);
      points.push(at.x, at.y, at.z);
      const light = paint ? paint(t, sin(angle), at.x, at.y, at.z) : 1;
      const deep = grooves > 0 ? 0.82 + 0.18 * cos(angle * many + t * twist) : 1;
      colors.push(...(Array.isArray(light) ? light : [light, light, light]).map((v) => v * deep));
    }
  }
  for (let i = 0; i < count; i++) for (let j = 0; j < sides; j++) {
    const [a, b] = [i * sides + j, i * sides + ((j + 1) % sides)];
    index.push(a, a + sides, b, b, a + sides, b + sides);
  }
  for (const [ring, isEnd] of [[0, false], [count, true]]) { // both ends closed
    const middle = curve.getPoint(isEnd ? 1 : 0);
    const n = points.length / 3;
    points.push(middle.x, middle.y, middle.z);
    colors.push(...colors.slice(ring * sides * 3, ring * sides * 3 + 3));
    for (let j = 0; j < sides; j++) {
      const [a, b] = [ring * sides + j, ring * sides + ((j + 1) % sides)];
      index.push(...(isEnd ? [a, n, b] : [b, n, a]));
    }
  }
  return made(points, colors, index);
}

function made(points, colors, index) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Cloth: at(u, v) gives a place, both from 0 to 1. It has an outer and a darker inner side. paint(u, v) as above.
// isSeen(u, v): false where the hem is torn.
function cloth(at, across, down, { thick = 0.018, paint = () => 1, inside = 0.45, isSeen = () => true } = {}) {
  const grid = Array.from({ length: (across + 1) * (down + 1) }, (_, i) => at((i % (across + 1)) / across, Math.floor(i / (across + 1)) / down));
  const cells = [];
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i;
    if (isSeen((i + 0.5) / across, (j + 0.5) / down)) cells.push([a, a + across + 1, a + 1], [a + 1, a + across + 1, a + across + 2]);
  }
  const outer = made(grid.flatMap((p) => p), grid.flatMap((_, i) => {
    const light = paint((i % (across + 1)) / across, Math.floor(i / (across + 1)) / down);
    return Array.isArray(light) ? light : [light, light, light];
  }), cells.flat());
  const { position, normal, color } = outer.attributes;
  const inner = outer.clone();
  for (let i = 0; i < position.count; i++) {
    inner.attributes.position.setXYZ(i, position.getX(i) - normal.getX(i) * thick, position.getY(i) - normal.getY(i) * thick, position.getZ(i) - normal.getZ(i) * thick);
    inner.attributes.normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
    inner.attributes.color.setXYZ(i, color.getX(i) * inside, color.getY(i) * inside, color.getZ(i) * inside);
  }
  inner.setIndex(cells.map(([a, b, c]) => [a, c, b]).flat());
  return mergeGeometries([outer, inner]);
}

const under = (t, up) => lerp(0.6, 1.4, smoothstep(up, -0.9, 0.7)); // darker below
const thorn = (long, wide, bend = 0.35) => tube([[0, -0.03, 0, wide], [0, long * 0.45, long * bend * 0.25, wide * 0.62], [0, long, long * bend, 0.004]], {
  sides: 5, steps: 3, rough: 0.03, paint: (t) => [lerp(0.42, 1.25, t ** 0.8), lerp(0.3, 1.12, t), lerp(0.4, 0.86, t)] });

// ---- The thorn wolf. It looks along -z ----
const ROOT = { grooves: 0.16, paint: under };
add('wolf-back', tube([[0, 0, 0.34, 0.13, 0.15], [0, 0.07, 0, 0.18, 0.2], [0, 0.06, -0.33, 0.14, 0.15], [0, 0.08, -0.68, 0.17, 0.17]], { ...ROOT, sides: 9, seed: 3 }));
add('wolf-withers', tube([[0, 0.02, 0.3, 0.13, 0.13], [0, 0.13, -0.02, 0.21, 0.17], [0, 0.17, -0.34, 0.16, 0.16]], { ...ROOT, sides: 9, seed: 5 }));
add('wolf-rib', tube([[0.03, 0.13, 0, 0.055], [0.27, 0.06, -0.02, 0.06, 0.05], [0.3, -0.17, -0.04, 0.05, 0.045], [0.16, -0.36, -0.08, 0.04], [0.0, -0.4, -0.1, 0.03]], { grooves: 0.1, sides: 6, steps: 3, seed: 7, paint: under }));
add('wolf-belly', tube([[0, -0.36, -0.3, 0.07], [0, -0.38, 0.05, 0.09, 0.07], [0.02, -0.24, 0.4, 0.06], [0, -0.1, 0.72, 0.05]], { ...ROOT, sides: 7, seed: 9 }));
add('wolf-shoulder', tube([[0.02, 0.18, 0.06, 0.07, 0.06], [0.06, 0.05, -0.01, 0.16, 0.12], [0.03, -0.2, -0.02, 0.13, 0.1], [0, -0.44, 0.06, 0.06]], { ...ROOT, sides: 8, seed: 11 }));
add('wolf-thigh', tube([[0, 0.16, 0.1, 0.09, 0.08], [0.05, 0.02, 0.05, 0.19, 0.13], [0.03, -0.2, -0.06, 0.14, 0.11], [0, -0.42, -0.13, 0.06]], { ...ROOT, sides: 8, seed: 13 }));
add('wolf-shin', tube([[0, 0.03, 0, 0.075], [0, -0.18, 0.07, 0.062], [0, -0.36, 0.23, 0.042], [0, -0.38, 0.27, 0.05]], { ...ROOT, sides: 6, seed: 15 }));
add('wolf-foreleg', tube([[0, 0.05, 0.02, 0.075], [0, -0.18, -0.02, 0.066], [0, -0.42, -0.03, 0.05]], { ...ROOT, sides: 6, seed: 17 }));
const claw = (x, turn) => tube([[x * 0.6, -0.1, -0.06, 0.03], [x, -0.1, -0.17, 0.026], [x + turn * 0.02, -0.155, -0.27, 0.004]], { sides: 5, steps: 2, rough: 0, paint: (t) => [lerp(0.7, 1.7, t), lerp(0.7, 1.65, t), lerp(0.7, 1.45, t)] });
add('wolf-paw', mergeGeometries([tube([[0, 0.05, 0.02, 0.045], [0, -0.05, -0.01, 0.06], [0, -0.115, -0.1, 0.085, 0.045]], { ...ROOT, sides: 7, seed: 19 }), claw(-0.07, -1), claw(0, 0), claw(0.07, 1)]));
add('wolf-neck', tube([[0, -0.04, 0.12, 0.17, 0.19], [0, 0.12, -0.14, 0.15, 0.18], [0, 0.29, -0.36, 0.12, 0.14]], { ...ROOT, sides: 9, seed: 21 }));
// The head is a wedge: a wide brow, hollow cheeks and a long narrow muzzle
add('wolf-skull', tube([[0, 0.02, 0.16, 0.08, 0.08], [0, 0.05, 0.03, 0.175, 0.13], [0, 0.045, -0.1, 0.165, 0.115], [0, 0.0, -0.24, 0.085, 0.075], [0, -0.015, -0.42, 0.062, 0.055], [0, -0.03, -0.53, 0.035, 0.035]], {
  sides: 8, steps: 3, rough: 0.04, seed: 23, paint: (t, up) => lerp(0.6, 1.1, smoothstep(up, -0.5, 0.5)) * (t > 0.93 ? 0.4 : 1) * (1 - 0.35 * smoothstep(1 - abs(t - 0.42) / 0.12, 0, 1) * (abs(up) < 0.6 ? 1 : 0)) }), { isFlat: true });
const tooth = (x, z, long) => tube([[x, 0.0, z, 0.014], [x, long, z - 0.01, 0.002]], { sides: 4, steps: 1, rough: 0, paint: () => [2.1, 2, 1.7] });
add('wolf-jaw', mergeGeometries([tube([[0, 0.02, 0.06, 0.11, 0.05], [0, -0.03, -0.14, 0.075, 0.04], [0, -0.045, -0.38, 0.035, 0.025]], { sides: 7, steps: 2, seed: 25, paint: under }),
  ...[-1, 1].flatMap((s) => [tooth(s * 0.055, -0.2, 0.075), tooth(s * 0.045, -0.28, 0.06), tooth(s * 0.03, -0.35, 0.085)])]), { isFlat: true });
add('wolf-ear', tube([[0, -0.03, 0, 0.07, 0.035], [0.02, 0.1, 0.03, 0.075, 0.025], [0.06, 0.25, 0.13, 0.004]], { sides: 5, steps: 3, rough: 0.02, paint: (t) => [lerp(0.85, 1.35, t), lerp(0.8, 1.05, t), lerp(0.85, 0.95, t)] }));
// A tuft of long pointed leaves that lie back, like fur that stands on end
const blade = (long, wide, bend) => cloth((u, v) => [(u - 0.5) * wide * sin(PI * (0.12 + 0.88 * v)) ** 0.7, bend * v * v + 0.05 * abs(u - 0.5) * wide, long * v], 2, 4, { thick: 0.006, inside: 0.8, paint: (u, v) => [lerp(0.62, 1.5, v), lerp(0.6, 1.15, v), lerp(0.7, 0.8, v)] });
add('wolf-tuft', mergeGeometries(Array.from({ length: 9 }, (_, i) => blade(0.3 + 0.16 * chance(i, 1, 41), 0.12, 0.1 + 0.08 * chance(i, 2, 41)).rotateX(-0.75 * chance(i, 3, 41) + 0.1).rotateY((i - 4) * 0.27))));
add('wolf-brush', mergeGeometries(Array.from({ length: 14 }, (_, i) => blade(0.34 + 0.34 * chance(i, 1, 43), 0.13, 0.05).rotateX(-0.5 * chance(i, 3, 43)).rotateZ(i * 2.4).translate(0, 0, 0.42 * chance(i, 4, 43)))));
add('wolf-tail', tube([[0, 0, -0.05, 0.08], [0.03, 0.05, 0.2, 0.065], [-0.03, 0.02, 0.45, 0.05], [0, 0.06, 0.62, 0.035]], { ...ROOT, sides: 6, seed: 27 }));
add('thorn', thorn(1, 0.12));
add('thorn-pair', mergeGeometries([thorn(0.24, 0.035).rotateZ(1.1), thorn(0.2, 0.03).rotateZ(-1.2).translate(0, 0.02, 0.13)]));

// ---- The lantern ghost ----
const FADE = [[1.25, 1.22, 1.15], [0.95, 0.95, 1.0], [0.62, 0.72, 0.9]]; // from the shoulders to the hem
const fade = (v) => FADE[0].map((_, i) => (v < 0.5 ? lerp(FADE[0][i], FADE[1][i], v * 2) : lerp(FADE[1][i], FADE[2][i], v * 2 - 1)));
const TRIM = [6.4, 3.5, 0.26]; // times the colour of the cloak: gold thread
const trimmed = (isTrim, v) => (isTrim ? TRIM : fade(v));
const fold = (angle) => 1 + 0.07 * sin(angle * 9) + 0.04 * sin(angle * 17 + 1);
const ringed = (angle, r, y, z = 0) => [sin(angle) * r, y, cos(angle) * r * 0.86 + z]; // angle 0 is behind it
// Four parts of the mantle, from the neck to the waist. In front it stands open.
for (const [name, from, to] of [['ghost-mantle-back', -0.75, 0.75], ['ghost-mantle-side', 0.72, 1.75], ['ghost-mantle-front', 1.7, 2.62]]) {
  add(name, cloth((u, v) => {
    const angle = lerp(from, to, u);
    return ringed(angle, (0.17 + 0.25 * v ** 0.55 + 0.03 * v) * lerp(1, fold(angle), v), 0.62 - 0.78 * v);
  }, 7, 8, { paint: (u, v) => trimmed(name.endsWith('front') && u > 0.86, v * 0.6) }));
}
// Strips below it: the upper half, and the torn end
add('ghost-strip', cloth((u, v) => {
  const angle = (u - 0.5) * 1.02;
  const r = 0.42 + 0.1 * v;
  return [sin(angle) * r * fold(angle + 2), 0.06 - 0.56 * v, cos(angle) * r - 0.42 + 0.03 * sin(v * 4)];
}, 5, 5, { paint: (u, v) => fade(0.55 + v * 0.25) }));
add('ghost-rag', cloth((u, v) => {
  const angle = (u - 0.5) * 1.12 * (1 - 0.2 * v);
  const torn = 0.5 + 0.16 * abs(sin(u * PI * 2.5 + 0.6)) + 0.1 * u;
  return [sin(angle) * 0.52 * fold(angle), 0.03 - torn * v, cos(angle) * 0.52 - 0.5 + 0.13 * v * v];
}, 8, 6, { paint: (u, v) => { const [r, g, b] = fade(0.8 + v * 0.2); const glow = smoothstep(v, 0.6, 1); return [r * lerp(1, 0.8, glow), g * lerp(1, 1.35, glow), b * lerp(1, 1.4, glow)]; } }));
// Under the strips: a narrow inner cloak, and below it a curl of mist that shines faintly
add('ghost-veil', tube([[0, 0.12, 0, 0.36, 0.33], [0, -0.16, 0, 0.37, 0.34], [0, -0.42, 0.02, 0.29, 0.26], [0, -0.66, 0.05, 0.17, 0.15]], { sides: 11, steps: 3, grooves: 0.06, many: 5, twist: 3, rough: 0.02, paint: (t) => fade(0.35 + t * 0.4).map((c) => c * 0.75) }));
add('ghost-wisp', tube([[0, 0.1, 0, 0.17, 0.15], [0.02, -0.14, 0.03, 0.12, 0.1], [-0.04, -0.34, 0.14, 0.07], [0.04, -0.44, 0.32, 0.035], [0.0, -0.36, 0.44, 0.004]], { sides: 8, steps: 4, grooves: 0.1, twist: 5, rough: 0.03, paint: (t) => fade(0.75 + t * 0.25).map((c, i) => c * lerp(0.9, [2.2, 3.2, 2.6][i], t)) }));
// The hood is open in front, and its top falls over behind.
add('ghost-hood', cloth((u, v) => {
  const angle = lerp(-2.45, 2.45, u);
  const r = 0.27 * sin(lerp(0.62, 2.72, v)) ** 0.7 * (1 + 0.1 * smoothstep(abs(angle), 1.9, 2.45));
  const y = lerp(-0.12, 0.45, v);
  return [sin(angle) * r, y + 0.03 * cos(angle), cos(angle) * r * 1.08 - 0.05 - 0.1 * smoothstep(abs(angle), 1.6, 2.45) * (0.4 + v)];
}, 14, 9, { inside: 0.18, paint: (u, v) => trimmed(abs(u - 0.5) > 0.455, 0.05 + 0.3 * (1 - v)) }));
add('ghost-tip', tube([[0, 0.3, -0.04, 0.17, 0.15], [0, 0.44, 0.08, 0.12, 0.11], [0, 0.46, 0.27, 0.07], [0.03, 0.34, 0.42, 0.045], [0.05, 0.2, 0.46, 0.006]], { sides: 8, steps: 3, rough: 0.04, paint: (t, up) => fade(0.1 + t * 0.5).map((c) => c * lerp(0.8, 1.05, up * 0.5 + 0.5)) }));
add('ghost-dark', new THREE.SphereGeometry(0.2, 12, 8).scale(1, 1.25, 0.95).translate(0, 0.12, -0.02)); // nobody is inside
add('ghost-collar', cloth((u, v) => { const angle = u * 2 * PI; return ringed(angle, 0.2 + 0.24 * v, 0.68 - 0.17 * v - 0.05 * v * abs(sin(angle * 4)), 0); }, 24, 3, { paint: (u, v) => trimmed(v > 0.7, 0) }));
add('ghost-sleeve', cloth((u, v) => { const angle = u * 2 * PI; const r = 0.085 + 0.02 * v; return [sin(angle) * r + 0.1 * v, 0.03 - 0.43 * v, cos(angle) * r - 0.05 * v]; }, 9, 4, { paint: (u, v) => fade(0.2 + v * 0.2) }));
add('ghost-cuff', cloth((u, v) => { const angle = u * 2 * PI; const r = (0.1 + 0.11 * v * v) * (1 + 0.06 * sin(angle * 5)); const hangs = 0.36 + 0.2 * max(0, cos(angle)) ; return [sin(angle) * r * 0.7 , 0.03 - hangs * v, cos(angle) * r - 0.1 * v]; }, 12, 5, { inside: 0.25, paint: (u, v) => trimmed(v > 0.86, 0.35 + v * 0.35) }));
const rod = (from, to, r) => tube([[...from, r], [...to, r]], { sides: 5, steps: 1, rough: 0 });
const hoop = (r, y, thick) => new THREE.TorusGeometry(r, thick, 5, 10).rotateX(PI / 2).translate(0, y, 0);
const ironed = (geometry) => { // the same corners as all others: colours, and no picture
  geometry.deleteAttribute('uv');
  if (!geometry.attributes.color) geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3));
  return geometry;
};
add('ghost-cage', mergeGeometries([hoop(0.13, -0.48, 0.02), hoop(0.15, -0.3, 0.012), hoop(0.115, -0.13, 0.018), hoop(0.03, 0.0, 0.009),
  new THREE.ConeGeometry(0.15, 0.1, 8).translate(0, -0.075, 0), new THREE.CylinderGeometry(0.12, 0.15, 0.04, 8).translate(0, -0.5, 0),
  ...Array.from({ length: 6 }, (_, i) => { const [x, z] = [cos((i * PI) / 3), sin((i * PI) / 3)]; return rod([x * 0.13, -0.48, z * 0.13], [x * 0.115, -0.13, z * 0.115], 0.01); })].map(ironed)));
add('glow-flame', tube([[0, -0.45, 0, 0.03], [0, -0.38, 0, 0.085], [0, -0.28, 0, 0.07], [0, -0.17, 0, 0.004]], { sides: 7, steps: 2, rough: 0, paint: (t) => [1.15, lerp(1.15, 0.85, t), lerp(0.9, 0.5, t)] }));

// ---- The moss giant: whole stones, and what grows on them ----
for (const [name, { near }] of Object.entries(packRocks)) {
  const stone = near.clone();
  if (!stone.attributes.color) stone.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(stone.attributes.position.count * 3).fill(1), 3));
  add(`whole-${name}`, stone);
}
add('giant-sprout', tube([[0, -0.05, 0, 0.07], [0.05, 0.25, 0.02, 0.05], [-0.02, 0.55, 0.05, 0.035], [0.06, 0.85, 0.0, 0.012]], { ...ROOT, sides: 6, seed: 31 }));
add('giant-mushroom', mergeGeometries([tube([[0, -0.03, 0, 0.05], [0.01, 0.13, 0, 0.035]], { sides: 6, steps: 2, paint: () => [1.5, 1.7, 1.9] }), tube([[0, 0.1, 0, 0.13], [0, 0.14, 0, 0.15], [0, 0.22, 0, 0.09], [0, 0.25, 0, 0.01]], { sides: 9, steps: 2, rough: 0, paint: (t) => (t < 0.2 ? [1.4, 1.5, 1.5] : 1) })]));
add('giant-vine', tube([[0, 0.02, 0, 0.022], [0.05, -0.2, -0.02, 0.022], [-0.03, -0.45, 0.01, 0.018], [0.03, -0.72, -0.01, 0.005]], { sides: 5, steps: 3 }));
// A sign that somebody scratched into it long ago: a spiral that shines
add('glow-spiral', tube(Array.from({ length: 13 }, (_, i) => { const a = i * 0.72; const r = 0.035 + i * 0.019; return [cos(a) * r, sin(a) * r, 0.03 * (i / 12) ** 2, lerp(0.022, 0.012, i / 12)]; }), { sides: 5, steps: 2, rough: 0 }));

// ---- Lights ----
add('glow-slit', tube([[-0.5, 0.12, 0.05, 0.01], [-0.1, 0.0, -0.02, 0.16, 0.13], [0.3, -0.06, 0, 0.12, 0.1], [0.5, -0.04, 0.05, 0.01]], { sides: 6, steps: 2, rough: 0 }));
add('glow-ball', new THREE.IcosahedronGeometry(0.5, 2));
add('glow-pane', new THREE.BoxGeometry(1, 1, 1)); // a window of the black castle
add('glow-stone', tube([[0, -0.5, 0, 0.18], [0.03, -0.1, 0.02, 0.3], [0, 0.3, 0, 0.2], [0, 0.5, 0, 0.02]], { sides: 5, steps: 1, rough: 0.15 }), { isFlat: true });

knightForms({ add, addLeft, tube, cloth });

for (const name of Object.keys(forms)) ironed(forms[name].geometry);
for (const name of ['wolf-shoulder', 'wolf-thigh', 'ghost-mantle-side', 'ghost-mantle-front', 'ghost-sleeve', 'ghost-cuff']) addLeft(name);
// A form that a region brings, see groups.js
export function addForm(name, geometry, options) {
  add(name, geometry, options);
  return forms[name];
}
export const isGlowing = (shape) => shape.startsWith('glow-');
export const creatureShapes = Object.fromEntries(Object.entries(forms).map(([name, { geometry }]) => [name, () => geometry.clone()]));
