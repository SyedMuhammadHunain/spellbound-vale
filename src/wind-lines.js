// Soft white lines that rush past when she flies fast.
import * as THREE from 'three';
import { chance } from './ground.js';

const COUNT = 26;
const FROM = 16; // metres per second
const FULL = 40;
const LENGTH = 26; // metres of air that is filled with them
const STRONGEST = 0.3;

const { smoothstep } = THREE.MathUtils;

export function createWindLines(scene) {
  const material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const lines = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.012, 1).rotateX(Math.PI / 2), material, COUNT);
  lines.frustumCulled = false;
  scene.add(lines);
  const [matrix, turn, roll] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion()];
  const [place, size, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const AHEAD = new THREE.Vector3(0, 0, 1);
  let gone = 0;

  return {
    lines,
    // rush: how far she is in the fast run on the ground, from 0 to 1
    update(dt, eyes, velocity, rush = 0) {
      const speed = velocity.length();
      material.opacity = STRONGEST * Math.max(smoothstep(speed, FROM, FULL), rush * 0.6);
      lines.visible = material.opacity > 0.01;
      gone += speed * dt * 1.2;
      if (!lines.visible) return;
      turn.setFromUnitVectors(AHEAD, way.copy(velocity).normalize());
      for (let i = 0; i < COUNT; i++) {
        const round = Math.floor((gone + chance(i, 1) * LENGTH) / LENGTH);
        const angle = chance(i, round, 2) * 6.28;
        const far = 2.6 + chance(i, round, 3) * 3.5; // never in the middle of the picture
        const along = LENGTH * 0.6 - ((gone + chance(i, 1) * LENGTH) % LENGTH);
        place.set(Math.cos(angle) * far, Math.sin(angle) * far, along).applyQuaternion(turn).add(eyes);
        size.set(1, 1, 1.5 + chance(i, round, 4) * 2.5);
        roll.setFromAxisAngle(AHEAD, angle + Math.PI / 2).premultiply(turn);
        lines.setMatrixAt(i, matrix.compose(place, roll, size));
      }
      lines.instanceMatrix.needsUpdate = true;
    },
  };
}
