// Her broom: the one she sits on, its front as she sees it herself, and its trail of lights.
import * as THREE from 'three';
import { chance } from './ground.js';
import { createPaint } from './paint.js';

export const HANDLE = { front: 0.95, back: -0.62, radius: 0.024 }; // metres from where she sits
const TWIGS = 46;
const TRAIL_COLORS = ['#ffe9a8', '#c9a2ff', '#ffffff'];
const TRAIL_FROM = 4; // metres per second
const GROW = 9;
const SEEN_BELOW = 0.62; // how far below her eyes she sees it
const SEEN_AHEAD = 0.55;

// The broom points along z. Its front end bends up a little.
export function createBroomModel() {
  const broom = new THREE.Group();
  const add = (geometry, color, place = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, createPaint({ color }));
    mesh.position.set(...place);
    mesh.castShadow = true;
    broom.add(mesh);
    return mesh;
  };
  const { front, back, radius } = HANDLE;
  const line = new THREE.CatmullRomCurve3([[0, 0, back], [0, 0, -0.2], [0, 0, 0.3], [0.01, 0.025, 0.65], [0, 0.11, front]].map((p) => new THREE.Vector3(...p)));
  add(new THREE.TubeGeometry(line, 18, radius, 8), '#7a4a26').name = 'broom-handle';
  broom.name = 'broom';
  add(new THREE.SphereGeometry(radius * 1.25, 10, 8), '#d9a441', [0, 0.11, front]);
  for (const z of [back + 0.05, back - 0.03]) add(new THREE.TorusGeometry(0.047, 0.013, 6, 14), '#d9a441', [0, 0, z]);

  // The twigs: long thin cones that spread and close again
  const twigs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.017, 0.66, 5).translate(0, 0.33, 0), createPaint({ color: '#ffffff' }), TWIGS);
  const [place, turn, size, along] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < TWIGS; i++) {
    const angle = i * 2.4;
    const far = Math.sqrt((i + 0.5) / TWIGS);
    along.set(Math.cos(angle) * far * 0.26, Math.sin(angle) * far * 0.26, -1).normalize();
    turn.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along);
    size.set(1.3, 0.8 + chance(i, 1) * 0.35, 1.3);
    twigs.setMatrixAt(i, place.compose(new THREE.Vector3(Math.cos(angle) * far * 0.04, Math.sin(angle) * far * 0.04, back + 0.03), turn, size));
    twigs.setColorAt(i, new THREE.Color('#d8a24a').multiplyScalar(0.7 + chance(i, 2) * 0.45));
  }
  twigs.castShadow = true;
  twigs.name = 'broom-twigs';
  broom.add(twigs);
  broom.tail = new THREE.Object3D();
  broom.tail.position.z = back - 0.6;
  broom.add(broom.tail);
  return broom;
}

export function createBroom(scene, effects) {
  const seen = createBroomModel(); // through her own eyes
  seen.rotation.order = 'YXZ';
  scene.add(seen);
  const tail = new THREE.Vector3();
  const lastTail = new THREE.Vector3();
  const spot = new THREE.Vector3();
  let size = 0;

  return {
    // under: the broom she sits on, or null when nobody sees her.
    update(dt, { isRiding, under, eyes, yaw, pitch, velocity, lean }) {
      size += ((isRiding ? 1 : 0) - size) * (1 - Math.exp(-dt * GROW));
      seen.visible = !under && size > 0.05;
      if (under) under.visible = size > 0.05;
      if (size <= 0.05) return;
      const climb = Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z) + 4);
      // It points where she flies, but dips when she looks down, so that it never covers what she aims at.
      seen.rotation.set(-Math.min(climb * 0.5, pitch), yaw + Math.PI, lean * 0.6);
      seen.position.set(0, -SEEN_BELOW, SEEN_AHEAD).applyEuler(seen.rotation).add(eyes);
      const broom = under ?? seen;
      broom.scale.setScalar(size);
      broom.updateWorldMatrix(true, true);
      const speed = velocity.length();
      broom.tail.getWorldPosition(tail);
      if (isRiding && speed > TRAIL_FROM && lastTail.distanceTo(tail) < 4) {
        const count = dt * (30 + speed * 2.5);
        for (let i = 0; i < Math.floor(count + Math.random()); i++) {
          const color = TRAIL_COLORS[Math.floor(Math.random() * TRAIL_COLORS.length)];
          effects.burst(spot.lerpVectors(lastTail, tail, Math.random()), color, 1, 0.35, 0.045 + Math.random() * 0.04, 1.4, 0.3);
        }
      }
      lastTail.copy(tail);
    },
  };
}
