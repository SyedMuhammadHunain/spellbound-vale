// The hand as large as a house that carries her up from the garden: a cupped palm with four fingers of their own
// lengths and a thumb, each with three bends, thin to the end, with long dark nails. Her feet stand at its middle, at
// height 0; the fingers are to the north (-z), the wrist behind her. Three meshes: skin, nails and gold.
import * as THREE from 'three';

const SIDES = 14; // round a finger
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SKIN = new THREE.Color('#5e0e1b');
const PALE = new THREE.Color('#7c1a22'); // the inside of the palm and of the finger tips
const DEEP = new THREE.Color('#1c0209'); // creases, and the underside

// yaw: from north towards east. up: how far each of the three pieces stands up, in radians from flat.
export const FINGERS = [
  { name: 'index', at: [1.7, -0.3, -2.35], yaw: 0.34, turns: -0.34, long: 4.3, thick: 0.6, up: [0.22, 0.65, 1.05] },
  { name: 'middle', at: [0.55, -0.5, -2.65], yaw: 0.04, long: 5.6, thick: 0.62, up: [0.36, 0.9, 1.35] },
  { name: 'ring', at: [-0.65, -0.45, -2.5], yaw: -0.2, turns: 0.2, long: 4.7, thick: 0.57, up: [0.3, 0.86, 1.3] },
  { name: 'little', at: [-1.75, -0.2, -2.05], yaw: -0.6, turns: 0.4, long: 3.3, thick: 0.45, up: [0.2, 0.6, 1.05] },
  { name: 'thumb', at: [2.35, 0.1, -0.9], yaw: 0.8, turns: -0.6, long: 4, thick: 0.86, up: [0.5, 1, 1.4] },
];
const PIECES = [0.42, 0.33, 0.25]; // of the length

// The three joints of a finger and its end
export function joints({ at, yaw, long, up, turns = 0 }) {
  const points = [V(...at)];
  let way = yaw;
  for (let i = 0; i < 3; i++) {
    if (i > 0) way += turns;
    const flat = Math.cos(up[i]) * long * PIECES[i];
    points.push(points[i].clone().add(V(Math.sin(way) * flat, Math.sin(up[i]) * long * PIECES[i], -Math.cos(way) * flat)));
  }
  return points;
}

// One mesh is built of many pieces: corners with their colours, and triangles
function bag() {
  const position = [];
  const color = [];
  const index = [];
  return {
    // rings: lists of corners of one length each, joined to a tube; paint(ring, corner) → its colour
    tube(rings, paint = () => SKIN) {
      const first = position.length / 3;
      const n = rings[0].length;
      for (const [i, ring] of rings.entries()) {
        for (const [j, p] of ring.entries()) {
          position.push(p.x, p.y, p.z);
          const c = paint(i, j);
          color.push(c.r, c.g, c.b);
        }
      }
      for (let i = 0; i < rings.length - 1; i++) {
        for (let j = 0; j < n; j++) {
          const [a, b, c, d] = [i * n + j, i * n + ((j + 1) % n), (i + 1) * n + j, (i + 1) * n + ((j + 1) % n)].map((k) => first + k);
          index.push(a, b, c, b, d, c);
        }
      }
    },
    geometry() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

// A ring round a place on a line that runs along `way`: its corner 0 is on the side that looks up
function circle(at, way, r, flat = 1, sides = SIDES) {
  const side = way.clone().cross(V(0, 1, 0));
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  const over = side.clone().cross(way).normalize();
  return Array.from({ length: sides }, (_, j) => {
    const a = (j / sides) * Math.PI * 2;
    return at.clone().addScaledVector(over, Math.cos(a) * r * flat).addScaledVector(side, Math.sin(a) * r);
  });
}

// A round rod along a line of places, its thickness given at each of them
function rod(into, points, radii, paint, sides = SIDES, flat = 1) {
  const rings = points.map((p, i) => {
    const way = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize();
    return circle(p, way, radii[i], flat, sides);
  });
  into.tube(rings, paint);
}

// A finger: rounded at its joints, thicker at the knuckles, waisted between them, a dark crease in each bend
function finger(skin, nails, gold, spec) {
  const points = joints(spec);
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.22);
  const STEPS = 30;
  const places = [];
  const radii = [];
  const creases = [];
  const marks = [PIECES[0], PIECES[0] + PIECES[1]];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    places.push(curve.getPointAt(t));
    const knuckle = Math.max(...marks.map((m) => Math.max(0, 1 - Math.abs(t - m) / 0.09)));
    const waist = Math.sin(Math.PI * Math.min(1, Math.abs(((t * 3) % 1))));
    radii.push(spec.thick * (1 - 0.6 * t) * (1 + 0.26 * knuckle - 0.16 * waist) * (t > 0.96 ? 0.7 : 1));
    creases.push(Math.max(...marks.map((m) => Math.max(0, 1 - Math.abs(t - m) / 0.055))));
  }
  // its root lies inside the palm, so that no finger begins with an open end
  const root = points[0].clone().sub(points[1]).setY(0).normalize();
  places.unshift(points[0].clone().addScaledVector(root, spec.name === 'thumb' ? 1.3 : 0.45).add(V(0, -0.55, 0)));
  radii.unshift(radii[0] * (spec.name === 'thumb' ? 1.05 : 0.45));
  creases.unshift(0);
  const color = new THREE.Color();
  rod(skin, places, radii, (i, j) => {
    const inside = Math.max(0, Math.cos((j / SIDES) * Math.PI * 2)); // corner 0 looks up: the side that she sees
    color.copy(SKIN).lerp(PALE, inside * 0.8).lerp(DEEP, creases[i] * (0.35 + 0.65 * inside));
    return color;
  });
  // the nail: long, dark and pointed, from the back of the last piece and on past its end, hooked inwards
  const [a, b] = [points[2], points[3]];
  const way = b.clone().sub(a).normalize();
  const side = way.clone().cross(V(0, 1, 0)).normalize();
  const back = way.clone().cross(side).normalize(); // away from the side that she sees
  const tip = spec.thick * 0.4;
  const reach = spec.long * 0.27;
  const line = [[-0.75, 0.62, 0.7], [-0.2, 0.9, 0.85], [0.35, 0.8, 0.55], [0.72, 0.35, 0.3], [1, -0.25, 0.03]].map(([along, out, r]) => ({
    at: b.clone().addScaledVector(way, along * reach).addScaledVector(back, out * tip), r: r * tip * 1.5,
  }));
  rod(nails, line.map((p) => p.at), line.map((p) => p.r), undefined, 8, 0.55);
  if (spec.name === 'middle') band(gold, points[0].clone().lerp(points[1], 0.55), points[1].clone().sub(points[0]).normalize(), spec.thick * 0.9, 0.09);
}

// A ring of gold round a place
function band(into, at, way, r, thick) {
  const around = circle(at, way, r, 1, 28);
  const rings = around.map((p) => circle(p, way.clone().cross(p.clone().sub(at)).normalize(), thick, 1, 6));
  into.tube([...rings, rings[0]]);
}

// The palm: a bowl, its middle at height 0, its rim raised, with the two pads at its sides and the lines of a hand
function palm(skin) {
  const LONG = 40;
  const ROUND = 72;
  const lengths = [[2.9, 1.5], [2.2, 1.75], [1, 2.3], [-0.4, 2.55], [-1.6, 2.5], [-2.4, 2.25], [-2.65, 1.9], [-2.8, 1], [-2.85, 0.02]]; // z, half width
  const width = new THREE.CatmullRomCurve3(lengths.map(([z, w]) => V(w, 0, z)));
  const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);
  const crease = (d) => Math.max(0, 1 - Math.abs(d) / 0.13);
  const colors = [];
  const rings = [];
  for (let i = 0; i <= LONG; i++) {
    const { x: half, z } = width.getPoint(i / LONG);
    const ring = [];
    const paint = [];
    for (let j = 0; j < ROUND; j++) {
      const a = (j / ROUND) * Math.PI * 2; // from the east over the top to the west and back underneath
      const s = Math.cos(a);
      const v = Math.sign(s) * Math.abs(s) ** 0.75;
      const x = v * half;
      const isTop = Math.sin(a) >= 0;
      const rim = 0.65 * Math.abs(v) ** 2.6;
      const pads = (1 - v ** 4) * (0.6 * bump(x, z, 1.55, 0.9, 0.8, 1.3) + 0.4 * bump(x, z, -1.7, 0.6, 0.6, 1.5) + 0.25 * bump(x, z, 0, -2.3, 2, 0.45));
      const fall = 0.45 * Math.max(0, (-z - 1.2) / 1.6) ** 1.5; // the far edge bends away, so that the fingers are seen whole
      const thick = 1.5 * Math.min(1, half / 1.7);
      const y = (isTop ? rim + pads : rim - thick * (1 - Math.abs(v) ** 2.6) ** 0.6) - fall;
      ring.push(V(x, y, z));
      const color = SKIN.clone();
      if (isTop) {
        color.lerp(PALE, 1 - 0.7 * Math.abs(v));
        const lines = Math.max(
          crease(z + 1.55 - 0.16 * (x - 0.3) ** 2) * (x > -2 ? 1 : 0), // the line of the heart
          crease(z + 0.65 + 0.42 * (x - 1.9) - 0.05 * x * x), // of the head
          crease(x - 0.55 - 0.2 * (z - 0.6) ** 2) * (z > -1.2 ? 1 : 0), // of life, round the pad of the thumb
          crease(z - 2.35 - 0.05 * x * x), // at the wrist
        );
        color.lerp(DEEP, 0.62 * lines);
      } else color.lerp(DEEP, 0.55);
      paint.push(color);
    }
    rings.push(ring);
    colors.push(paint);
  }
  skin.tube(rings, (i, j) => colors[i][j]);
}

// Lit by the sky, and a warm rim where its form turns away
function material(params, rim) {
  const made = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...params });
  made.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(${rim.join(', ')}) * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);`);
  };
  made.customProgramCacheKey = () => `rani-hand ${rim.join()}`;
  return made;
}

export function createGreatHand() {
  const [skin, nails, gold] = [bag(), bag(), bag()];
  palm(skin);
  for (const spec of FINGERS) finger(skin, nails, gold, spec);
  // the wrist and the arm that comes out of the ground
  const arm = [V(0, -0.55, 2.2), V(0, -0.9, 3.1), V(0, -2.6, 3.7), V(0, -5, 3.8), V(0, -12, 3.8), V(0, -40, 3.8)];
  rod(skin, arm, [1.05, 1.15, 1.25, 1.4, 1.6, 2.1], (i) => (i > 2 ? SKIN.clone().lerp(DEEP, 0.4) : SKIN), 20);
  for (const [y, r] of [[-4.2, 1.45], [-5.1, 1.52]]) band(gold, V(0, y, 3.8), V(0, 1, 0), r, 0.22);

  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(skin.geometry(), material({ vertexColors: true, roughness: 0.6, emissive: '#140106' }, [0.42, 0.13, 0.08])),
    new THREE.Mesh(nails.geometry(), material({ color: '#1a0610', roughness: 0.2, metalness: 0.3 }, [0.6, 0.3, 0.5])),
    new THREE.Mesh(gold.geometry(), material({ color: '#d9a43c', emissive: '#3a2500', roughness: 0.35, metalness: 0.6 }, [0.5, 0.35, 0.1])),
  );
  return group;
}
