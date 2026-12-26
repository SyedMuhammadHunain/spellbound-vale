// King Gobbo the Magnificent himself: round, vain and clever, with a crown of spoons and a cloak of curtains.
// Made in code like his goblins, a few meshes that move against each other. He is 3.4 m when he stands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPaint } from './paint.js';

const SKIN = '#86b84a';
const SKIN_DARK = '#6c9a3c';
const PINK = '#ffc3b4';
const WHITE = '#fffdf4';
const DARK = '#1c1418';
const MOUTH = '#5a1c26';
const COAT = '#7a3f8e';
const BELT = '#3d2a22';
const GOLD = '#f2c14a';
const SILVER = '#d9dee8';
const RED = '#c8473a';
const CREAM = '#f6e7c2';

// Shapes with a colour each, joined into one
function join(list) {
  const color = new THREE.Color();
  const parts = list.map(({ g, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], paint }) => {
    const own = g.index ? g.toNonIndexed() : g.clone();
    own.deleteAttribute('uv');
    own.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale)));
    color.set(paint);
    const colors = new Float32Array(own.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    return own.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  });
  return mergeGeometries(parts);
}

const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const tube = (r0, r1, high, sides = 8, isOpen = false) => new THREE.CylinderGeometry(r1, r0, high, sides, 1, isOpen);
const cone = (r, high, sides = 8) => new THREE.ConeGeometry(r, high, sides);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
function flat(points) {
  const corners = [];
  for (let i = 1; i < points.length - 1; i++) corners.push(...points[0], ...points[i], ...points[i + 1], ...points[0], ...points[i + 1], ...points[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  g.computeVertexNormals();
  return g;
}

// Everything is measured from the middle of the seat of his trousers.
function torso() {
  const list = [
    { g: ball(0.82, 18, 13), at: [0, 0.78, 0], scale: [1.08, 1, 1], paint: COAT },
    { g: tube(0.86, 0.86, 0.2, 18, true), at: [0, 0.6, 0], scale: [1.06, 1, 1], paint: BELT },
    { g: box(0.34, 0.3, 0.1), at: [0, 0.6, 0.89], paint: GOLD },
    { g: box(0.18, 0.16, 0.12), at: [0, 0.6, 0.9], paint: BELT },
    // A shirt front with fat buttons, and a collar of white frills
    { g: ball(0.6, 14, 10), at: [0, 0.98, 0.3], scale: [0.72, 0.85, 0.85], paint: CREAM },
  ];
  for (const y of [0.82, 1.06, 1.3]) list.push({ g: ball(0.07, 8, 6), at: [0, y, 0.82 - (y - 0.82) * 0.3], paint: GOLD });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    list.push({ g: ball(0.17, 8, 6), at: [Math.sin(a) * 0.52, 1.52, Math.cos(a) * 0.45], scale: [1, 0.55, 1], paint: WHITE });
  }
  for (const side of [-1, 1]) {
    list.push({ g: tube(0.3, 0.2, 0.5, 9), at: [side * 0.38, 0.12, 0.15], turn: [-1.2, side * 0.3, 0], paint: '#3f5c8a' });
    list.push({ g: ball(0.3, 10, 8), at: [side * 0.5, -0.02, 0.6], scale: [0.9, 0.7, 1.45], paint: '#5b3a2a' });
    list.push({ g: tube(0.22, 0.25, 0.1, 10), at: [side * 0.48, 0.12, 0.44], turn: [-0.3, 0, 0], paint: GOLD });
  }
  return join(list);
}

// The cloak: two curtains, their folds and a golden rail-end on each shoulder
function cloak() {
  const list = [];
  for (let i = 0; i < 11; i++) {
    const t = (i - 5) / 5;
    const a = Math.PI + t * 1.35;
    const top = [Math.sin(a) * 0.72, 1.42, Math.cos(a) * 0.68];
    const low = [Math.sin(a) * 1.2, -0.25 - (i % 2) * 0.08, Math.cos(a) * 1.15];
    const w = 0.15;
    const at = (p, k, out) => [p[0] + Math.cos(a) * w * k, p[1], p[2] - Math.sin(a) * w * k * 1 + out * 0];
    list.push({ g: flat([at(top, -1, 0), at(top, 1, 0), at(low, 1.7, 0), at(low, -1.7, 0)]), paint: i % 2 ? '#d2543c' : '#e8a93a' });
  }
  for (const side of [-1, 1]) {
    list.push({ g: ball(0.19, 10, 8), at: [side * 0.74, 1.46, -0.1], paint: GOLD });
    list.push({ g: tube(0.05, 0.09, 0.34, 6), at: [side * 0.82, 1.2, -0.05], paint: GOLD });
  }
  return join(list);
}

function head() {
  const list = [
    { g: ball(0.56, 20, 14), at: [0, 0.42, 0], scale: [1.12, 0.96, 1], paint: SKIN },
    { g: ball(0.34, 12, 9), at: [0, 0.16, 0.2], scale: [1.25, 0.7, 0.9], paint: SKIN }, // his chins
    { g: cone(0.15, 0.46, 10), at: [0, 0.34, 0.72], turn: [1.85, 0, 0], paint: SKIN_DARK },
    { g: ball(0.105, 10, 8), at: [0, 0.29, 0.93], paint: '#d98f86' },
    { g: ball(0.05, 6, 5), at: [0.13, 0.27, 0.6], paint: SKIN_DARK }, // a wart he thinks is a beauty spot
  ];
  for (const side of [-1, 1]) {
    list.push({ g: ball(0.155, 12, 9), at: [side * 0.21, 0.53, 0.45], scale: [1, 1.1, 0.6], paint: WHITE });
    list.push({ g: ball(0.07, 10, 8), at: [side * 0.19, 0.51, 0.545], scale: [1, 1.1, 0.5], paint: DARK });
    list.push({ g: ball(0.022, 6, 5), at: [side * 0.19 + 0.025, 0.545, 0.585], paint: WHITE });
    list.push({ g: ball(0.16, 10, 6), at: [side * 0.21, 0.59, 0.45], scale: [1.08, 0.55, 0.66], paint: SKIN_DARK }); // heavy lids
    list.push({ g: ball(0.085, 8, 6), at: [side * 0.37, 0.31, 0.4], scale: [1, 0.7, 0.5], paint: '#e8917f' });
  }
  return join(list);
}

function ear(side) {
  const at = (x, y, z) => [side * x, y, z];
  return join([
    { g: flat([at(-0.05, 0.2, 0), at(0.45, 0.34, -0.1), at(1.02, 0.46, -0.24), at(0.66, 0.04, -0.15), at(0.34, -0.2, -0.07), at(-0.05, -0.16, 0)]), paint: SKIN },
    { g: flat([at(0.08, 0.12, 0.03), at(0.4, 0.23, -0.05), at(0.74, 0.33, -0.14), at(0.46, 0.02, -0.07), at(0.08, -0.08, 0.03)]), paint: PINK },
    { g: new THREE.TorusGeometry(0.11, 0.028, 6, 12), at: at(0.34, -0.29, -0.06), paint: GOLD },
  ]);
}

// Brows move on their own: he lifts them, he frowns.
const brow = () => join([{ g: box(0.33, 0.085, 0.1), paint: '#3a2b22' }, { g: cone(0.05, 0.16, 6), at: [0.21, 0.04, 0], turn: [0, 0, -1.2], paint: '#3a2b22' }]);

const grin = () => join([
  { g: flat([[-0.34, 0.09, -0.06], [-0.12, 0.02, 0], [0.12, 0.02, 0], [0.34, 0.09, -0.06], [0.2, -0.07, -0.02], [0, -0.11, 0], [-0.2, -0.07, -0.02]]), paint: MOUTH },
  ...[-0.16, 0.11].map((x) => ({ g: cone(0.04, 0.11, 6), at: [x, 0.06, 0.02], paint: WHITE })),
  { g: box(0.07, 0.07, 0.03), at: [0.02, 0.0, 0.015], paint: GOLD },
]);
const shout = () => join([
  { g: ball(0.17, 12, 9), scale: [1.3, 1, 0.3], paint: MOUTH },
  { g: ball(0.09, 10, 7), at: [0, -0.07, 0.03], scale: [1.3, 0.6, 0.4], paint: '#e8707c' },
  ...[-0.13, 0.13].map((x) => ({ g: cone(0.04, 0.1, 6), at: [x, 0.11, 0.05], turn: [Math.PI, 0, 0], paint: WHITE })),
]);

// The crown of spoons: a band and eight spoons standing round it, one of them bent
function crown() {
  const list = [
    { g: tube(0.36, 0.4, 0.17, 16, true), paint: GOLD },
    { g: tube(0.4, 0.36, 0.17, 16, true), paint: '#c8952a' },
    { g: ball(0.07, 8, 6), at: [0, 0, 0.39], paint: RED },
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    const lean = i === 3 ? 0.7 : 0.2;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    const paint = i % 2 ? SILVER : GOLD;
    list.push({ g: tube(0.028, 0.035, 0.34, 6), at: [x * (0.39 + lean * 0.1), 0.23, z * (0.39 + lean * 0.1)], turn: [z * lean, 0, -x * lean], paint });
    list.push({ g: ball(0.1, 10, 7), at: [x * (0.39 + lean * 0.3), 0.45, z * (0.39 + lean * 0.3)], scale: [1, 1.3, 1], paint });
  }
  return join(list);
}

// One arm with a big soft hand; it hangs from the shoulder and reaches along +y turned down.
function arm() {
  return join([
    { g: tube(0.2, 0.17, 0.55, 10), at: [0, -0.26, 0], paint: COAT },
    { g: tube(0.22, 0.22, 0.1, 10), at: [0, -0.55, 0], paint: GOLD },
    { g: tube(0.12, 0.14, 0.34, 8), at: [0, -0.74, 0], paint: SKIN },
    { g: ball(0.2, 10, 8), at: [0, -0.99, 0], scale: [1, 1.1, 0.8], paint: SKIN },
    { g: ball(0.075, 7, 6), at: [0.16, -0.92, 0.05], paint: SKIN },
    { g: ball(0.05, 6, 5), at: [-0.03, -1.0, 0.17], paint: RED }, // a ring
  ]);
}
const comb = () => join([
  { g: box(0.46, 0.09, 0.05), paint: '#e8735a' },
  ...Array.from({ length: 8 }, (_, i) => ({ g: box(0.025, 0.14, 0.04), at: [-0.19 + i * 0.054, -0.1, 0], paint: '#e8735a' })),
]);
const curl = () => join([{ g: new THREE.TorusGeometry(0.11, 0.028, 6, 12, 5), paint: '#3a2b22' }, { g: tube(0.028, 0.028, 0.14, 6), at: [0.11, -0.07, 0], paint: '#3a2b22' }]);
// The list of his titles, longer than the paper: it unrolls from his hand to the ground.
const scroll = () => join([
  { g: tube(0.08, 0.08, 0.72, 8), turn: [0, 0, Math.PI / 2], paint: '#8a5630' },
  { g: box(0.6, 1, 0.015), at: [0, -0.5, 0], paint: CREAM },
  ...Array.from({ length: 9 }, (_, i) => ({ g: box(0.32 + ((i * 7) % 3) * 0.07, 0.022, 0.02), at: [-0.04, -0.09 - i * 0.1, 0.002], paint: '#6b4a38' })),
]);

export function createKingBody() {
  const paint = createPaint({ vertexColors: true, emissive: '#160f08' });
  const made = [];
  const mesh = (geometry, parent, x = 0, y = 0, z = 0) => {
    const own = new THREE.Mesh(geometry, paint);
    own.position.set(x, y, z);
    own.castShadow = true;
    parent.add(own);
    made.push(own);
    return own;
  };
  const root = new THREE.Group();
  const belly = mesh(torso(), root);
  const cape = mesh(cloak(), root);
  const neck = new THREE.Group();
  neck.position.set(0, 1.55, 0.02);
  root.add(neck);
  mesh(head(), neck);
  const ears = [-1, 1].map((side) => mesh(ear(side), neck, side * 0.55, 0.47, -0.05));
  const brows = [-1, 1].map((side) => {
    const own = mesh(brow(), neck, side * 0.23, 0.74, 0.52);
    own.scale.x = side;
    return own;
  });
  const mouth = { grin: mesh(grin(), neck, 0, 0.14, 0.53), shout: mesh(shout(), neck, 0, 0.11, 0.53) };
  const hair = mesh(curl(), neck, 0.02, 0.99, 0.28);
  const crownMesh = mesh(crown(), neck, 0.02, 0.93, -0.04);
  crownMesh.rotation.z = -0.14;
  const arms = [-1, 1].map((side) => mesh(arm(), root, side * 0.82, 1.3, 0.05));
  const held = mesh(comb(), arms[1], 0, -1.1, 0.12);
  const titles = mesh(scroll(), arms[0], 0, -1.05, 0.15);
  hair.visible = held.visible = titles.visible = false;
  mouth.shout.visible = false;

  return { root, belly, cape, neck, ears, brows, mouth, hair, crown: crownMesh, arms, comb: held, titles, meshes: made, dispose() { for (const own of made) own.geometry.dispose(); paint.dispose(); } };
}

// How he holds himself. p: { look, nod, shoutFor, brows, armL: [x, z], armR: [x, z], ears, time }
export function poseKing(body, p) {
  const { time = 0 } = p;
  body.neck.rotation.set((p.nod ?? 0) + Math.sin(time * 1.3) * 0.03, p.look ?? 0, p.tilt ?? Math.sin(time * 0.9) * 0.05);
  body.belly.scale.set(1 + Math.sin(time * 2) * 0.012, 1 + Math.sin(time * 2 + 1) * 0.016, 1 + Math.sin(time * 2) * 0.012);
  body.ears.forEach((ear, i) => ear.rotation.set(0, 0, (i ? 1 : -1) * ((p.ears ?? 0) + Math.sin(time * 2.3 + i) * 0.07)));
  body.brows.forEach((brow, i) => {
    const side = i ? 1 : -1;
    const own = p.brows ?? 0; // above 0: cross, below: astonished
    brow.rotation.z = side * own * 0.45;
    brow.position.y = 0.74 - Math.min(0, own) * 0.1 + (i ? Math.max(0, Math.sin(time * 0.8)) * 0.02 : 0);
  });
  body.mouth.shout.visible = Boolean(p.shout);
  body.mouth.grin.visible = !p.shout;
  const [l, r] = [p.armL ?? [0.1, -0.3], p.armR ?? [0.1, 0.3]];
  body.arms[0].rotation.set(l[0], 0, l[1]);
  body.arms[1].rotation.set(r[0], 0, r[1]);
  body.cape.rotation.x = Math.sin(time * 1.7) * 0.02 + (p.wind ?? 0);
}
