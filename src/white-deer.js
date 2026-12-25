// The white deer of the great forest. It walks before her to the hidden glade while she follows slowly; from running
// and from magic it flees, and it comes back later. Nothing can hurt it: it is no thing that spells know.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLADE } from './dark-places.js';
import { groundHeight } from './ground.js';
import { createPaint } from './paint.js';

export const DEER_PATH = [[186, -288], [192, -306], [188, -325], [178, -340], [GLADE.x + 2, GLADE.z + 1]].map(([x, z]) => ({ x, z }));
const COMES = 13; // metres; so near behind it, and it goes on
const WALKS = 4.6; // metres a second
const FLEES = 11;
const TOO_FAST = 8; // she walks with 6 and runs with 11
const SHY = 20; // metres; nearer than this running frightens it
const HEARS = 14; // metres beyond what magic reaches
const FADES = 1.6; // seconds
const STAYS_AWAY = 20; // seconds
const UNSEEN = 25; // metres from her; so far away it may be back
const SHOWN = 110; // metres

export function createWhiteDeer({ onArrive = () => {} } = {}) {
  const deer = { x: 0, y: 0, z: 0, facing: 0, mode: 'waits', alpha: 1, pace: 0, looks: null };
  let next = 1; // the point of its way that it goes to
  let wait = 0;
  let from = null; // what it flees from

  function put(x, z) { Object.assign(deer, { x, z, y: groundHeight(x, z) }); }
  function begin() {
    put(DEER_PATH[0].x, DEER_PATH[0].z);
    next = 1;
    Object.assign(deer, { mode: 'waits', alpha: 1, pace: 0, facing: 0 });
  }
  begin();
  const flee = ({ x, z }) => {
    if (deer.mode === 'gone' || deer.mode === 'flees') return;
    from = { x, z };
    deer.mode = 'flees';
  };

  function walk(dt, x, z, speed) {
    const far = Math.hypot(x - deer.x, z - deer.z);
    const step = Math.min(far, speed * dt);
    if (far > 0.01) {
      const wanted = Math.atan2(x - deer.x, z - deer.z);
      deer.facing += Math.atan2(Math.sin(wanted - deer.facing), Math.cos(wanted - deer.facing)) * (1 - Math.exp(-dt * 6));
      put(deer.x + ((x - deer.x) / far) * step, deer.z + ((z - deer.z) / far) * step);
    }
    deer.pace = speed;
    return far - step < 0.05;
  }

  return Object.assign(deer, {
    // Magic bursts at a place.
    scare(point, radius) { if (Math.hypot(point.x - deer.x, point.z - deer.z) < radius + HEARS) flee(point); },

    // speed: hers, along the ground
    update(dt, { feet, speed }) {
      const near = Math.hypot(feet.x - deer.x, feet.z - deer.z);
      deer.pace = 0;
      deer.looks = null;
      if (speed > TOO_FAST && near < SHY) flee(feet);
      if (deer.mode === 'gone') {
        if ((wait -= dt) < 0 && Math.hypot(feet.x - DEER_PATH[0].x, feet.z - DEER_PATH[0].z) > UNSEEN) begin();
        return;
      }
      if (deer.mode === 'flees') {
        const long = Math.hypot(deer.x - from.x, deer.z - from.z) || 1;
        walk(dt, deer.x + ((deer.x - from.x) / long) * 30, deer.z + ((deer.z - from.z) / long) * 30, FLEES);
        deer.alpha = Math.max(0, deer.alpha - dt / FADES);
        if (deer.alpha === 0) [deer.mode, wait] = ['gone', STAYS_AWAY];
        return;
      }
      if (next < DEER_PATH.length && near < COMES) {
        deer.mode = 'walks';
        const { x, z } = DEER_PATH[next];
        if (walk(dt, x, z, WALKS) && ++next === DEER_PATH.length) onArrive();
        return;
      }
      deer.mode = next < DEER_PATH.length ? 'waits' : 'rests';
      if (near < SHY) deer.looks = feet;
    },
  });
}

// Its body, made of simple round shapes, each in its own colour
const WHITE = '#f4f6ff';
const PALE = '#dfe6fa';
const ANTLER = '#e9d9a8';
const DARK = '#2b2740';

function part(geometry, color, [x, y, z], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0]) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry;
  made.scale(sx, sy, sz).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz))).translate(x, y, z);
  made.deleteAttribute('uv');
  const paint = new THREE.Color(color);
  made.setAttribute('color', new THREE.Float32BufferAttribute(Array(made.attributes.position.count).fill(paint.toArray()).flat(), 3));
  return made;
}
const ball = () => new THREE.SphereGeometry(1, 12, 9);
// A round stick from one place to another, thick at its begin and thin at its end
function stick(from, to, thick, thin, color) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const way = b.clone().sub(a);
  const geometry = new THREE.CylinderGeometry(thin, thick, way.length(), 7);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
  return part(geometry, color, a.add(b).multiplyScalar(0.5).toArray());
}

// The neck and the head turn about the root of the neck, which is at 0, 0, 0 here
function headGeometry() {
  const parts = [
    stick([0, -0.06, -0.04], [0, 0.4, 0.2], 0.135, 0.075, WHITE),
    part(ball(), WHITE, [0, 0.47, 0.25], [0.105, 0.11, 0.14]),
    stick([0, 0.46, 0.32], [0, 0.4, 0.5], 0.075, 0.04, WHITE),
    part(ball(), DARK, [0, 0.4, 0.505], [0.038, 0.03, 0.028]),
  ];
  for (const side of [-1, 1]) {
    parts.push(part(ball(), DARK, [side * 0.088, 0.49, 0.33], [0.018, 0.024, 0.02]));
    parts.push(part(new THREE.ConeGeometry(0.05, 0.2, 7), PALE, [side * 0.15, 0.58, 0.2], [1, 1, 0.45], [0, 0, -side * 0.95]));
    // Small antlers, as of a young tree
    const beam = [[side * 0.05, 0.56, 0.23], [side * 0.14, 0.76, 0.17], [side * 0.19, 0.93, 0.2], [side * 0.14, 1.05, 0.28]];
    beam.slice(1).forEach((to, i) => parts.push(stick(beam[i], to, 0.026 - i * 0.006, 0.02 - i * 0.006, ANTLER)));
    parts.push(stick(beam[1], [side * 0.11, 0.88, 0.32], 0.015, 0.005, ANTLER), stick(beam[2], [side * 0.3, 1.02, 0.13], 0.013, 0.004, ANTLER));
  }
  return mergeGeometries(parts);
}
const bodyGeometry = () => mergeGeometries([
  part(ball(), WHITE, [0, 0.98, 0.02], [0.2, 0.22, 0.45]),
  part(ball(), WHITE, [0, 1.0, 0.27], [0.21, 0.26, 0.25]),
  part(ball(), WHITE, [0, 1.01, -0.27], [0.22, 0.24, 0.25]),
  part(new THREE.ConeGeometry(0.08, 0.24, 7), PALE, [0, 1.07, -0.53], [1, 1, 0.6], [-2.2, 0, 0]),
]);
// A leg hangs from 0, 0, 0; a hind leg bends back at its hock
const legGeometry = (isHind) => {
  const knee = [0, -0.42, isHind ? -0.11 : 0.02];
  return mergeGeometries([
    stick([0, 0.08, 0], knee, isHind ? 0.1 : 0.075, 0.036, WHITE),
    stick(knee, [0, -0.83, isHind ? -0.02 : 0.02], 0.034, 0.024, PALE),
    part(ball(), DARK, [0, -0.855, isHind ? 0 : 0.04], [0.034, 0.035, 0.05]),
  ]);
};

export function createWhiteDeerView(scene, deer, effects) {
  const material = createPaint({ vertexColors: true, transparent: true, emissive: '#aebfee', emissiveIntensity: 0.42 });
  const root = new THREE.Group();
  const body = new THREE.Mesh(bodyGeometry(), material);
  const head = new THREE.Mesh(headGeometry(), material);
  head.position.set(0, 1.1, 0.4);
  head.rotation.order = 'YXZ';
  const [fore, hind] = [legGeometry(false), legGeometry(true)];
  const legs = [[-1, 0.28, 0], [1, 0.28, Math.PI], [-1, -0.32, Math.PI * 1.5], [1, -0.32, Math.PI * 0.5]].map(([side, z, phase]) => {
    const leg = new THREE.Mesh(z > 0 ? fore : hind, material);
    leg.position.set(side * 0.12, 0.89, z);
    return { leg, phase };
  });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  const round = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, alpha] of [[0, 0.8], [0.4, 0.25], [1, 0]]) round.addColorStop(at, `rgba(255,255,255,${alpha})`);
  pen.fillStyle = round;
  pen.fillRect(0, 0, 64, 64);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), color: '#a9c4ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  halo.position.set(0, 1, 0);
  halo.scale.setScalar(3.4);
  root.add(body, head, halo, ...legs.map(({ leg }) => leg));
  root.scale.setScalar(1.08);
  scene.add(root);
  const place = new THREE.Vector3();
  let time = 0;
  let stride = 0;
  let swing = 0;
  let untilMote = 0;

  return {
    root,
    update(dt, eyes, night) {
      time += dt;
      root.visible = deer.alpha > 0 && Math.hypot(deer.x - eyes.x, deer.z - eyes.z) < SHOWN;
      if (!root.visible) return;
      root.position.set(deer.x, deer.y, deer.z);
      root.rotation.y = deer.facing;
      material.opacity = deer.alpha;
      halo.material.opacity = deer.alpha * (0.14 + 0.3 * night);
      swing += ((deer.pace > 0 ? Math.min(0.75, 0.1 + deer.pace * 0.065) : 0) - swing) * Math.min(1, dt * 8);
      stride += dt * (2 + deer.pace * 1.25);
      for (const { leg, phase } of legs) leg.rotation.x = Math.sin(stride + phase) * swing;
      body.position.y = Math.abs(Math.sin(stride)) * swing * 0.09;
      head.position.y = 1.1 + body.position.y;
      // It turns its head to her, and now and then puts it down to smell the flowers
      let turn = 0;
      if (deer.looks) {
        const angle = Math.atan2(deer.looks.x - deer.x, deer.looks.z - deer.z) - deer.facing;
        turn = Math.atan2(Math.sin(angle), Math.cos(angle));
      }
      head.rotation.y += (THREE.MathUtils.clamp(turn, -1.9, 1.9) - head.rotation.y) * Math.min(1, dt * 3);
      const grazes = deer.mode === 'rests' && !deer.looks && Math.sin(time * 0.35) > 0;
      head.rotation.x += ((grazes ? 1.75 : Math.sin(time * 1.3) * 0.04) - head.rotation.x) * Math.min(1, dt * 2);
      if ((untilMote -= dt) > 0 || Math.hypot(deer.x - eyes.x, deer.z - eyes.z) > 50) return;
      untilMote = 0.18;
      place.set(deer.x + (Math.random() - 0.5) * 1.2, deer.y + Math.random() * 1.4, deer.z + (Math.random() - 0.5) * 1.2);
      effects.burst(place, '#cfe0ff', 1, 0.15, 0.07, 1.4, -0.4);
    },
  };
}
