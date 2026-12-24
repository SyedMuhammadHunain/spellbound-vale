// Her hair around the face: soft locks that swing. The plait is a cloth, see girl-clothes.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPaint } from './paint.js';
import { loosen } from './swing.js';

export const HAIR = { color: '#a0592c', light: '#e09a55', dark: '#7a4022' };
const RINGS = 10;
const AROUND = 8;
const MIDDLE = new THREE.Vector3(0, 0.1, -0.03); // of her head
const { smoothstep } = THREE.MathUtils;

// Each lock goes from its root under the hat past a bend to its tip. Places are seen from her head, as the
// model came; she has each one on both sides. wide, thick: half of it, in metres. loose: how much it swings.
const LOCKS = [
  { from: [0.006, 0.215, 0.084], bend: [0.03, 0.195, 0.128], to: [0.022, 0.142, 0.118], wide: 0.027, loose: 0.15 },
  { from: [0.04, 0.215, 0.076], bend: [0.068, 0.19, 0.118], to: [0.066, 0.135, 0.108], wide: 0.028, loose: 0.2 },
  { from: [0.072, 0.21, 0.056], bend: [0.104, 0.18, 0.096], to: [0.108, 0.112, 0.092], wide: 0.028, loose: 0.3 },
  { from: [0.098, 0.185, 0.03], bend: [0.156, 0.11, 0.066], to: [0.108, -0.004, 0.08], wide: 0.03, loose: 0.7 },
  { from: [0.1, 0.17, 0.005], bend: [0.18, 0.085, 0.03], to: [0.124, -0.045, 0.056], wide: 0.036, loose: 1 },
  { from: [0.085, 0.15, -0.055], bend: [0.19, 0.075, -0.07], to: [0.138, -0.062, -0.03], wide: 0.042, loose: 1 },
  { from: [0.065, 0.14, -0.09], bend: [0.15, 0.06, -0.12], to: [0.1, -0.065, -0.09], wide: 0.04, loose: 0.9 },
  { from: [0.03, 0.13, -0.12], bend: [0.075, 0.05, -0.17], to: [0.045, -0.06, -0.13], wide: 0.044, loose: 0.7 },
];

// Full in the middle, with a round soft tip
const fullness = (t) => (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.25))) * Math.sqrt(Math.max(0, 1 - t ** 7));

function lockGeometry({ from, bend, to, wide, thick = wide * 0.62, loose }, side, fit) {
  const [a, b, c] = [from, bend, to].map(([x, y, z]) => new THREE.Vector3(x * side, y, z));
  const curve = new THREE.QuadraticBezierCurve3(a, b, c);
  const [positions, normals, colors, swings, index] = [[], [], [], [], []];
  const [along, out, across, at] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const [base, light, dark, color] = [HAIR.color, HAIR.light, HAIR.dark, '#000'].map((name) => new THREE.Color(name));
  for (let ring = 0; ring <= RINGS; ring++) {
    const t = ring / RINGS;
    curve.getPoint(t, at);
    curve.getTangent(t, along);
    out.subVectors(at, MIDDLE);
    out.addScaledVector(along, -out.dot(along)).normalize();
    across.crossVectors(along, out);
    for (let i = 0; i < AROUND; i++) {
      const angle = (i / AROUND) * Math.PI * 2;
      const [x, y] = [Math.sin(angle), Math.cos(angle)];
      const full = fullness(t);
      positions.push(...fit(at.clone().addScaledVector(across, x * wide * full).addScaledVector(out, y * thick * full).toArray()));
      // Lit like one round head of hair, and a little like single locks
      normals.push(...out.clone().multiplyScalar(0.8 + 0.8 * y).addScaledVector(across, x * 0.75).normalize());
      const shine = smoothstep(y, 0.2, 0.95) * smoothstep(t, 0.3, 0.45) * (1 - smoothstep(t, 0.6, 0.82));
      color.lerpColors(dark, base, smoothstep(t, 0, 0.35) * smoothstep(y, -1, -0.2)).lerp(light, shine * 0.75);
      colors.push(color.r, color.g, color.b);
      swings.push(Math.sqrt(loose) * t);
    }
  }
  for (let ring = 0; ring < RINGS; ring++) for (let i = 0; i < AROUND; i++) {
    const [p, q] = [ring * AROUND + i, ring * AROUND + ((i + 1) % AROUND)];
    index.push(p, p + AROUND, q, q, p + AROUND, q + AROUND);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', positions, 3], ['normal', normals, 3], ['color', colors, 3], ['loose', swings, 1]]) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  }
  return geometry.setIndex(index);
}

// The back of her head
function capGeometry(fit) {
  const ball = new THREE.SphereGeometry(1, 24, 16);
  const { position, normal } = ball.attributes;
  const color = new THREE.Color(HAIR.color).lerp(new THREE.Color(HAIR.dark), 0.4);
  const at = new THREE.Vector3();
  const isFace = [];
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i).multiply(new THREE.Vector3(0.126, 0.14, 0.13)).add(new THREE.Vector3(0, 0.098, -0.04));
    isFace.push(at.z > -0.02 && at.y < 0.195);
    position.setXYZ(i, ...fit(at.toArray()));
  }
  normal.needsUpdate = true;
  ball.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: position.count }, () => color.toArray()).flat(), 3));
  ball.deleteAttribute('uv');
  const kept = [];
  for (let i = 0; i < ball.index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => ball.index.getX(i + k));
    if (!corners.some((corner) => isFace[corner])) kept.push(...corners);
  }
  return loosen(ball.setIndex(kept), () => 0);
}

// fit: brings a place, seen from the head of the model, to where it is on her
export function createHair(fit, swing) {
  const geometry = mergeGeometries([capGeometry(fit), ...LOCKS.flatMap((lock) => [1, -1].map((side) => lockGeometry(lock, side, fit)))]);
  const mesh = new THREE.Mesh(geometry, swing.show(createPaint({ vertexColors: true, side: THREE.DoubleSide, emissive: '#4a2410' })));
  mesh.name = 'locks';
  mesh.castShadow = true; // the hat would keep all of it in the dark, so it takes no shadow
  mesh.frustumCulled = false;
  return mesh;
}
