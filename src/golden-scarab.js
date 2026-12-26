// The gift of the King under the Sand: a small golden scarab that flies with her for good. Near a lost page that she
// has not found it grows bright and flies ahead towards it.
import * as THREE from 'three';
import { SECRETS } from './secrets.js';

const ROUND = 1.6; // metres of its way round her
const FEELS = 30; // metres at which it knows of a page

export default function scarab({ scene, quests, sound }) {
  const body = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.05, 0.25) });
  const wing = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.15, 0.6), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const beetle = new THREE.Group();
  beetle.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8).scale(0.8, 0.55, 1.15), body), new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6).translate(0, 0, 0.09), body));
  const wings = [-1, 1].map((s) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.075, 10).scale(1, 0.55, 1).rotateX(-Math.PI / 2).translate(s * 0.08, 0.035, -0.01), wing);
    beetle.add(mesh);
    return { mesh, s };
  });
  scene.add(beetle);
  const [wanted, way] = [new THREE.Vector3(), new THREE.Vector3()];
  let clock = 0;
  let isPlaced = false;
  let knew = false; // of a page near by

  return {
    update(dt, { feet }) {
      clock += dt;
      const found = quests?.story.secrets ?? [];
      let near = null;
      let far = FEELS;
      for (const [id, { x, y, z }] of Object.entries(SECRETS)) {
        const away = Math.hypot(x - feet.x, z - feet.z);
        if (away < far && !found.includes(id)) [near, far] = [{ x, y, z }, away];
      }
      if (near && !knew) sound?.play('animal-scarab', { at: beetle.position });
      knew = near !== null;
      // Round her, over her head and not too near her eyes, or a few metres ahead towards the page
      wanted.set(feet.x + Math.cos(clock * 0.9) * ROUND, feet.y + 2.1 + Math.sin(clock * 2.3) * 0.15, feet.z + Math.sin(clock * 0.9) * ROUND);
      if (near) wanted.lerp(way.set(near.x, near.y + 0.4, near.z), Math.min(1, 3 / Math.max(far, 0.1)));
      if (!isPlaced || beetle.position.distanceTo(wanted) > 20) beetle.position.copy(wanted);
      isPlaced = true;
      way.subVectors(wanted, beetle.position);
      if (way.lengthSq() > 0.01) beetle.rotation.y = Math.atan2(way.x, way.z);
      beetle.position.addScaledVector(way, Math.min(1, dt * 3));
      for (const { mesh, s } of wings) mesh.rotation.z = s * Math.sin(clock * 38) * 0.7;
      beetle.scale.setScalar(near ? 1.3 + 0.25 * Math.sin(clock * 5) : 1);
    },
  };
}
