// The first rain in a thousand years: warm streaks that glitter in the light, and where she walks, flowers come up and
// stay. It draws its own rain, since no cloud rains inside the dry rim.
//   const rain = createFirstRain({ floorAt })   rain.group, rain.begin(), rain.update(dt, { feet, camera }), rain.isOn
import * as THREE from 'three';
import { createPaint } from './paint.js';

const DROPS = 1400;
const FLOWERS = 700;
const WIDE = 34; // metres round the camera in which it rains
const HIGH = 14;
const STEP = 0.55; // metres she goes before the next flowers come up
const TONES = ['#ff8fb0', '#ffd84a', '#ffffff', '#b98cff', '#ff9a5a'];

export function createFirstRain({ floorAt }) {
  const group = new THREE.Group();
  const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.55, 0.018), new THREE.MeshBasicMaterial({ color: '#cfeaff', transparent: true, opacity: 0.55, depthWrite: false }), DROPS);
  // A flower: a stem, five petals and a golden heart
  const head = new THREE.CircleGeometry(0.17, 15);
  const shape = head.attributes.position;
  for (let i = 1; i < shape.count; i++) {
    const r = 0.6 + 0.4 * Math.abs(Math.cos(Math.atan2(shape.getY(i), shape.getX(i)) * 2.5));
    shape.setXY(i, shape.getX(i) * r, shape.getY(i) * r);
  }
  head.rotateX(-Math.PI / 2).translate(0, 0.26, 0);
  const petals = new THREE.InstancedMesh(head, createPaint({ side: THREE.DoubleSide, emissive: '#3a2a20' }), FLOWERS);
  const stems = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.28, 4).translate(0, 0.12, 0), createPaint({ color: '#5fae4a' }), FLOWERS);
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 4).translate(0, 0.28, 0), new THREE.MeshBasicMaterial({ color: '#ffcf3a' }), FLOWERS);
  for (const mesh of [drops, petals, stems, hearts]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  for (const mesh of [petals, stems, hearts]) mesh.count = 0;
  group.visible = false;

  const falling = Array.from({ length: DROPS }, () => [Math.random() * WIDE, Math.random() * HIGH, Math.random() * WIDE, 11 + Math.random() * 5]);
  const flowers = []; // { x, y, z, turn, size, age }
  let next = 0;
  const before = new THREE.Vector3(Infinity, 0, 0);
  const [matrix, place, size, turn] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()];
  const up = new THREE.Vector3(0, 1, 0);
  const colour = new THREE.Color();

  function bloom(feet) {
    for (let i = 0; i < 5; i++) {
      const angle = Math.random() * Math.PI * 2;
      const out = 0.2 + Math.random() * 1.6;
      const [x, z] = [feet.x + Math.cos(angle) * out, feet.z + Math.sin(angle) * out];
      const n = next++ % FLOWERS;
      flowers[n] = { x, y: floorAt(x, z), z, turn: angle * 3, size: 0.7 + Math.random() * 0.8, age: -Math.random() * 0.5 };
      petals.setColorAt(n, colour.set(TONES[Math.floor(Math.random() * TONES.length)]));
    }
    if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
    for (const mesh of [petals, stems, hearts]) mesh.count = Math.min(FLOWERS, next);
  }

  return {
    group,
    get isOn() { return group.visible; },
    get flowers() { return flowers.length; },
    begin() { group.visible = true; },
    update(dt, { feet, camera = feet }) {
      if (!group.visible) return;
      falling.forEach((drop, i) => {
        drop[1] -= drop[3] * dt;
        if (drop[1] < 0) drop[1] += HIGH;
        const x = camera.x + ((((drop[0] - camera.x) % WIDE) + WIDE) % WIDE) - WIDE / 2;
        const z = camera.z + ((((drop[2] - camera.z) % WIDE) + WIDE) % WIDE) - WIDE / 2;
        drops.setMatrixAt(i, matrix.makeTranslation(x, feet.y - 1 + drop[1], z));
      });
      drops.instanceMatrix.needsUpdate = true;
      if (Math.abs(feet.y - floorAt(feet.x, feet.z)) < 0.4 && !(Math.hypot(feet.x - before.x, feet.z - before.z) < STEP)) {
        before.copy(feet);
        bloom(feet);
      }
      flowers.forEach((own, n) => {
        if (own.age >= 1) return;
        own.age = Math.min(1, own.age + dt * 1.4);
        const t = Math.max(0, own.age);
        const s = own.size * (1 + Math.sin(t * Math.PI) * 0.35) * t; // it springs up and settles
        matrix.compose(place.set(own.x, own.y, own.z), turn.setFromAxisAngle(up, own.turn), size.setScalar(s));
        for (const mesh of [petals, stems, hearts]) mesh.setMatrixAt(n, matrix);
        for (const mesh of [petals, stems, hearts]) mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}
