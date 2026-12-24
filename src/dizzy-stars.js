// Little stars that go round her hat after a fall, until she stands again.
import * as THREE from 'three';

const COUNT = 5;
const WIDE = 0.34; // metres from the middle of the hat
const TURNS = 0.75; // a second
const COMES = 5; // how fast they come and go
const AFTER = 1.3; // seconds that they stay while she gets up
const ABOVE = 0.42; // metres above her head, over the hat
const AHEAD = 0.9; // metres before her eyes, when she sees through them

function starShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const [r, angle] = [i % 2 ? 0.42 : 1, (i / 10) * Math.PI * 2 + Math.PI / 2];
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15);
}

export function createDizzyStars(scene) {
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd95a').multiplyScalar(1.5) });
  const stars = new THREE.InstancedMesh(starShape(), material, COUNT);
  stars.frustumCulled = false;
  stars.visible = false;
  scene.add(stars);
  const middle = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  let share = 0;
  let left = 0;
  let time = 0;
  return {
    stars,
    // hasFallen: she lies. head: where her head is, or null when she sees through her own eyes
    update(dt, { hasFallen, head, camera }) {
      left = hasFallen ? AFTER : left - dt;
      share += ((left > 0 ? 1 : 0) - share) * (1 - Math.exp(-dt * COMES));
      stars.visible = share > 0.02;
      if (!stars.visible) return;
      time += dt;
      if (head) middle.copy(head).setY(head.y + ABOVE);
      else middle.set(0, 0.3, -AHEAD).applyQuaternion(camera.quaternion).add(camera.position);
      for (let i = 0; i < COUNT; i++) {
        const angle = (i / COUNT + time * TURNS) * Math.PI * 2;
        place.set(Math.cos(angle) * WIDE, Math.sin(angle * 2 + i) * 0.05, Math.sin(angle) * WIDE).add(middle);
        turn.copy(camera.quaternion);
        stars.setMatrixAt(i, matrix.compose(place, turn, size.setScalar((head ? 0.055 : 0.028) * share * (1 + 0.15 * Math.sin(time * 6 + i * 2)))));
      }
      stars.instanceMatrix.needsUpdate = true;
    },
  };
}
