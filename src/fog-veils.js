// Thin veils of fog that drift over the lakes. Few and only far enough away, because one that fills the picture is slow.
import * as THREE from 'three';
import { PONDS, waterHeight } from './ground.js';
import { paintVeil } from './mountain-clouds.js';
import { smooth } from './noise.js';

const EACH = 2; // over one lake
const [NEAREST, FADES] = [22, 25]; // metres from her eyes where it is gone, and until it is fully there
const DRIFT = 0.012; // radians per second
const MOST = 0.95;

// look: the colours of this moment, see day.js
export function createFogVeils(scene, look) {
  const list = [];
  const plane = new THREE.PlaneGeometry(1, 1);
  PONDS.filter((pond) => pond.wobble).forEach((pond, i) => {
    for (let n = 0; n < EACH; n++) {
      const map = new THREE.DataTexture(paintVeil(i + n), 256, 64);
      map.minFilter = map.magFilter = THREE.LinearFilter;
      map.needsUpdate = true;
      const veil = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      const high = 4.4 + n * 1.6;
      veil.scale.set(pond.r * (1 + 0.25 * n), high, 1);
      veil.home = { pond, angle: i * 1.7 + n * Math.PI, out: pond.r * (0.25 + 0.2 * n), up: waterHeight(pond) + high * 0.3 };
      veil.visible = false;
      veil.renderOrder = 2;
      veil.position.set(pond.x, veil.home.up, pond.z);
      list.push(veil);
      scene.add(veil);
    }
  });
  return {
    list,
    update(dt) {
      for (const { home, position } of list) {
        home.angle += dt * DRIFT;
        position.set(home.pond.x + Math.cos(home.angle) * home.out, home.up, home.pond.z + Math.sin(home.angle) * home.out);
      }
    },
    draw({ position: eyes }) {
      for (const veil of list) {
        const far = Math.hypot(eyes.x - veil.position.x, eyes.z - veil.position.z);
        const { material } = veil;
        const above = (eyes.y - veil.position.y) / far; // from the air they would be thin stripes
        material.opacity = MOST * look.fog * smooth((far - NEAREST) / FADES) * smooth((0.35 - above) / 0.2);
        veil.visible = material.opacity > 0.01;
        material.color.copy(look.low).lerp(look.cloud, 0.8).multiplyScalar(1.08);
        veil.rotation.y = Math.atan2(eyes.x - veil.position.x, eyes.z - veil.position.z);
      }
    },
  };
}
