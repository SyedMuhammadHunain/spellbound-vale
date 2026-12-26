// The painted shapes of the pyramid. Inside, no lamp shines: all light and shadow is painted, into the corners of the
// shapes here and into the colour of each piece. So they are drawn as the lights of creatures are ('glow-' shapes).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addShape } from './shapes.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const { PI, sin, cos, abs } = Math;
const { lerp, smoothstep } = THREE.MathUtils;

export const HUES = {
  stone: ['#c89560', '#bd8956', '#d29f69', '#b37f50'],
  plinth: '#7b4c3c', teal: '#2f9089', terracotta: '#b9533a', gold: '#e4ab45', dark: '#4a2f31',
  floor: ['#bd8d5e', '#a97a52'], ceiling: '#6e4a3c', ivory: '#e9d5ac', lapis: '#2f4f86',
};

// Sets a colour on every corner: paint(place, normal) returns a THREE.Color or one number for light and dark.
export function paint(geometry, colorOf) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry;
  made.deleteAttribute('uv');
  const { position, normal } = made.attributes;
  const colors = new Float32Array(position.count * 3);
  const [p, n] = [vec(), vec()];
  for (let i = 0; i < position.count; i++) {
    const c = colorOf(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i));
    if (typeof c === 'number') colors.fill(c, i * 3, i * 3 + 3);
    else c.toArray(colors, i * 3);
  }
  made.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return made;
}

// Painted daylight from above and a little from the front, for carved things
const SUN = vec(0.35, 0.8, 0.5).normalize();
export const carved = (hex, deep = 0.5) => {
  const tone = new THREE.Color(hex);
  const out = new THREE.Color();
  return (p, n) => out.copy(tone).multiplyScalar(lerp(deep, 1.12, smoothstep(n.dot(SUN), -0.3, 0.85)));
};

// ---- A block of stone with a darker edge all round, one metre big ----
function face(out, normal, u, v, tone) {
  const corner = (a, b, deep) => vec(0, 0, 0).addScaledVector(normal, 0.5 - deep).addScaledVector(u, a * 0.5).addScaledVector(v, b * 0.5);
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const outer = ring.map(([a, b]) => corner(a, b, 0.012));
  const inner = ring.map(([a, b]) => corner(a * 0.94, b * 0.88, 0));
  const push = (p, shade) => out.push({ p, normal, shade: shade * tone });
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const shade = i === 0 ? 0.5 : i === 2 ? 1.32 : 0.74; // lit from above
    for (const [p, s] of [[outer[i], shade], [outer[j], shade], [inner[j], 1], [outer[i], shade], [inner[j], 1], [inner[i], 1]]) push(p, s);
  }
  for (const k of [0, 1, 2, 0, 2, 3]) push(inner[k], k < 2 ? 0.82 : 1.06); // darker towards its foot
}

function blockGeometry() {
  const [x, y, z] = [vec(1, 0, 0), vec(0, 1, 0), vec(0, 0, 1)];
  const [mx, my, mz] = [vec(-1, 0, 0), vec(0, -1, 0), vec(0, 0, -1)];
  const corners = [];
  face(corners, x, mz, y, 0.92);
  face(corners, mx, z, y, 0.92);
  face(corners, z, x, y, 1);
  face(corners, mz, mx, y, 1);
  face(corners, y, x, mz, 1.12);
  face(corners, my, x, z, 0.7);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(({ p }) => p.toArray()), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap(({ normal }) => normal.toArray()), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(corners.flatMap(({ shade }) => [shade, shade, shade]), 3));
  return geometry;
}
addShape('glow-block', blockGeometry);

// Small flat marks on the two broad sides of a block. marks: [x, y, wide, high, turn]; tone: times the colour of the stone.
function marked(marks, tone) {
  const made = [blockGeometry()];
  for (const [x, y, wide, high, turn = 0] of marks) {
    for (const side of [1, -1]) {
      const mark = high === 0 ? new THREE.CircleGeometry(wide / 2, 7) : new THREE.PlaneGeometry(wide, high);
      mark.rotateZ(turn);
      if (side < 0) mark.rotateY(PI);
      mark.translate(x, y, side * 0.508);
      made.push(paint(mark, () => tone));
    }
  }
  return mergeGeometries(made);
}

// The writing of Oshenne: dots and strokes. Invented, it says nothing.
const WRITING = new THREE.Color(0.2, 0.13, 0.16);
[0, 1, 2].forEach((kind) => addShape(`glow-writing${kind}`, () => {
  const marks = [];
  for (let i = 0; i < 6; i++) {
    const x = -0.4 + i * 0.16;
    const sort = (i * 5 + kind * 3 + (i >> 1)) % 5;
    if (sort === 0) marks.push([x, 0.14, 0.06, 0], [x, -0.04, 0.06, 0], [x, -0.22, 0.06, 0]);
    else if (sort === 1) marks.push([x, -0.04, 0.028, 0.46]);
    else if (sort === 2) marks.push([x, 0.18, 0.06, 0], [x, -0.09, 0.028, 0.3]);
    else if (sort === 3) marks.push([x, 0.06, 0.028, 0.3, 0.5], [x, -0.2, 0.09, 0.05]);
    else marks.push([x - 0.025, 0.02, 0.024, 0.4], [x + 0.03, 0.02, 0.024, 0.4], [x, -0.24, 0.05, 0]);
  }
  marks.push([0, 0.34, 0.98, 0.045], [0, -0.36, 0.98, 0.045]);
  return marked(marks, WRITING);
}));

// A wall that breaks: a golden crack runs through it. Brighter than white, so that it glows.
const CRACK = new THREE.Color(5, 3.6, 1.1);
addShape('glow-crack', () => marked([
  [-0.12, 0.34, 0.035, 0.36, 0.5], [-0.04, 0.06, 0.045, 0.3, -0.62], [0.02, -0.2, 0.04, 0.32, 0.42], [-0.06, -0.41, 0.03, 0.18, -0.3],
  [0.13, 0.02, 0.022, 0.24, 1.2], [-0.19, -0.14, 0.02, 0.2, -1.1],
], CRACK));

// A six-sided drum of a pillar, with flutes painted on
addShape('glow-drum', () => paint(new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1).toNonIndexed(), (p, n) => {
  if (abs(n.y) > 0.5) return n.y > 0 ? 1.1 : 0.6;
  const a = Math.atan2(p.x, p.z);
  return (0.62 + 0.45 * smoothstep(sin(a + 0.7), -0.8, 1)) * (0.9 + 0.12 * abs(sin(a * 8)));
}));

// A tall jar with painted bands
addShape('glow-jar', () => {
  const line = [[0, -0.5], [0.27, -0.5], [0.46, -0.24], [0.5, 0.02], [0.36, 0.24], [0.18, 0.34], [0.2, 0.44], [0.3, 0.5], [0.0, 0.47]];
  const out = new THREE.Color();
  const [clay, teal, gold] = [new THREE.Color('#c4683f'), new THREE.Color(HUES.teal), new THREE.Color(HUES.gold)];
  return paint(new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), 14), (p) => {
    const band = p.y > -0.05 && p.y < 0.1 ? teal : p.y > 0.11 && p.y < 0.16 ? gold : clay;
    return out.copy(band).multiplyScalar(0.55 + 0.55 * smoothstep(p.x * 0.6 + p.z * 0.8, -0.5, 0.45));
  });
});

// ---- The colossi: calm seated figures, 6.6 m high, that look along +z. Invented. ----
export const STATUE = {}; // name → { position, size } in the statue, metres above its foot
function part(name, geometries) {
  const made = mergeGeometries(geometries);
  made.computeBoundingBox();
  const size = made.boundingBox.getSize(vec());
  const position = made.boundingBox.getCenter(vec());
  made.translate(-position.x, -position.y, -position.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  const { normal } = made.attributes;
  for (let i = 0; i < normal.count; i++) {
    const n = vec().fromBufferAttribute(normal, i).multiply(size).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  STATUE[name] = { position, size };
  addShape(`glow-colossus-${name}`, () => made.clone());
}

const box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), carved(hex));
// rx at the top, rb at the bottom
const post = (rx, rb, h, x, y, z, hex, deep = 1, sides = 16) => paint(new THREE.CylinderGeometry(rx, rb, h, sides).scale(1, 1, deep).translate(x, y, z), carved(hex));
const ball = (r, [sx, sy, sz], x, y, z, hex) => paint(new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z), carved(hex));
const STONE = '#c99c6c';
const ROBE = '#b98a60';

part('seat', [
  box(3.5, 0.35, 3.3, 0, 0.17, 0, '#8d5f47'),
  box(3, 1.5, 2.2, 0, 1.1, -0.35, STONE),
  box(3.06, 0.16, 2.26, 0, 1.55, -0.35, HUES.teal),
  box(3.06, 0.1, 2.26, 0, 1.36, -0.35, HUES.gold),
  box(3, 2.6, 0.5, 0, 3.1, -1.2, '#a97750'),
  post(1.5, 1.5, 0.45, 0, 4.4, -1.2, '#a97750', 0.17, 24),
]);
part('legs', [
  ...[-0.55, 0.55].flatMap((x) => [
    post(0.3, 0.24, 1.9, x, 1.25, 1.12, STONE),
    ball(0.33, [1, 1, 1], x, 2.18, 1.1, STONE),
    post(0.37, 0.4, 1.5, x, 0, 0, STONE).rotateX(PI / 2).translate(0, 2.18, 0.38),
    box(0.55, 0.26, 0.9, x, 0.45, 1.35, STONE),
    post(0.27, 0.27, 0.12, x, 0.72, 1.12, HUES.gold),
  ]),
  box(1.75, 1.45, 0.14, 0, 1.6, 0.98, ROBE),
  box(0.5, 1.45, 0.16, 0, 1.6, 1.01, HUES.terracotta),
  box(1.78, 0.14, 1.7, 0, 2.45, 0.3, ROBE),
]);
part('torso', [
  post(0.8, 0.62, 1.9, 0, 3.4, -0.25, STONE, 0.66),
  ball(0.8, [1.25, 0.42, 0.68], 0, 4.3, -0.25, STONE),
  post(0.66, 0.66, 0.24, 0, 2.55, -0.25, HUES.gold, 0.72),
  post(0.5, 1.16, 0.55, 0, 4.22, -0.16, HUES.teal, 0.64, 24),
  post(0.72, 0.98, 0.13, 0, 4.12, -0.13, HUES.gold, 0.68, 24),
  post(0.29, 0.35, 0.4, 0, 4.66, -0.2, STONE),
]);
part('arms', [-1, 1].flatMap((s) => [
  ball(0.3, [1.1, 1, 1], s * 1.02, 4.2, -0.25, STONE),
  post(0.25, 0.2, 1.4, s * 1.12, 3.5, -0.2, STONE),
  post(0.2, 0.15, 1.35, 0, 0, 0, STONE).rotateX(-PI / 2 + 0.12).translate(s * 0.9, 2.86, 0.45),
  ball(0.2, [1.1, 0.6, 1.5], s * 0.72, 2.66, 1.18, STONE),
  post(0.23, 0.23, 0.2, s * 1.1, 3.86, -0.22, HUES.gold),
]));
// The head turns round a place in the neck, so it is one piece with all that is on it. Its eyes are two of their own.
export const NECK = vec(0, 4.75, -0.2);
export const EYES = [vec(-0.23, 5.42, 0.42), vec(0.23, 5.42, 0.42)];
// Their own headdress: a seed that has opened. Two broad petals rise from the temples, each with a golden vein,
// and between them stands a ring of six sides that holds the seed.
const petal = (s, wide, long, deep, hex, z) => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(wide, long * 0.25, wide * 0.9, long * 0.7, 0, long);
  shape.bezierCurveTo(-wide * 0.35, long * 0.65, -wide * 0.45, long * 0.3, 0, 0);
  const made = new THREE.ExtrudeGeometry(shape, { depth: deep, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 10 });
  return paint(made.scale(s, 1, 1).rotateZ(-s * 0.42).translate(s * 0.34, 5.45, z), carved(hex, 0.6));
};
part('head', [
  ball(0.6, [0.9, 1.18, 0.9], 0, 5.3, -0.12, STONE),
  ball(0.63, [1, 0.85, 0.95], 0, 5.62, -0.3, HUES.teal),
  post(0.58, 0.6, 0.12, 0, 5.74, -0.16, HUES.gold, 0.95, 24),
  post(0.075, 0.11, 0.42, 0, 5.3, 0.42, STONE, 0.9, 6), // nose
  ball(0.1, [1.5, 0.35, 0.6], 0, 4.93, 0.38, '#9a6550'), // mouth
  ...[-1, 1].map((s) => ball(0.17, [1.1, 0.24, 0.5], s * 0.23, 5.53, 0.37, '#8d5f47')), // brows
  ...[-1, 1].flatMap((s) => [petal(s, 0.55, 1.55, 0.2, HUES.teal, -0.4), petal(s, 0.18, 1.2, 0.08, HUES.gold, -0.18),
    ball(0.11, [1, 1.7, 1], s * 0.6, 5.0, 0.05, HUES.gold), ball(0.08, [1, 1.5, 1], s * 0.62, 4.68, 0.05, HUES.teal)]),
  post(0.2, 0.34, 0.5, 0, 6.12, -0.22, HUES.terracotta, 0.9, 6),
  paint(new THREE.TorusGeometry(0.27, 0.07, 8, 6).translate(0, 6.6, -0.18), carved(HUES.gold)),
  ball(0.11, [0.8, 1.5, 0.8], 0, 6.6, -0.18, HUES.ivory),
]);
