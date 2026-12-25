// The figure behind the mountains made from the very body one meets in the last fight: her head, the plates of her
// shoulders and her crown, in the measure of far-body.js. Her horns, hair, chains, collar and cloak are the
// shapes of far-body.js already, which her near body wears too. Her face stays behind the clouds.
import * as THREE from 'three';
import { createBody, join, MATTERS } from './far-body.js';
import { pauldron, STUFF, TO_FAR } from './rani-armour.js';
import { loadRani } from './rani-shape.js';

const { scale: K, eyes: EYES, high: HIGH } = TO_FAR;
const NECK = 1.56; // of the model: what is higher turns with her head

// A shape of the near body in the measure of the far figure
function toFar(geometry, matter) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  made.translate(0, -EYES, 0).scale(K, K, K).translate(0, HIGH, 0);
  const count = made.attributes.position.count;
  const own = made.attributes.matter;
  const of = (i) => (matter ?? (own.getX(i) === STUFF.gold ? 'gold' : 'armour'));
  made.setAttribute('matter', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => MATTERS[of(i)]), 1));
  made.setAttribute('loose', new THREE.BufferAttribute(new Float32Array(count), 1));
  for (const name of Object.keys(made.attributes)) if (!['position', 'normal', 'matter', 'loose'].includes(name)) made.deleteAttribute(name);
  made.setIndex([...Array(count).keys()]);
  return made;
}

// Her head from the coarse triangles of the file; the collar of far-body.js covers her throat
function headOf(file) {
  const position = [];
  const normal = [];
  for (let t = 0; t < file.far.length; t += 3) {
    const corners = [file.far[t], file.far[t + 1], file.far[t + 2]];
    if (!corners.every((i) => file.position[i * 3 + 1] / 16000 > NECK)) continue;
    for (const i of corners) for (let k = 0; k < 3; k++) {
      position.push(file.position[i * 3 + k] / 16000);
      normal.push(file.normal[i * 3 + k] / 127);
    }
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return toFar(made, 'skin');
}

// The points of her crown, the highest in the middle
const crown = () => [[0, 0.11], [0.45, 0.055], [-0.45, 0.055], [0.85, 0.082], [-0.85, 0.082]].map(([angle, long]) => {
  const spike = new THREE.ConeGeometry(0.008 + long * 0.04, long, 4, 1, true).translate(Math.sin(angle) * 0.065, 1.738 + long / 2, Math.cos(angle) * 0.075 - 0.006);
  return toFar(spike, 'gold');
});

// { still, head } as createBody() of far-body.js makes it, and where the diamond sits now
export function farBody(file) {
  const shoulders = [-1, 1].flatMap((side) => [2, 3].map((n) => toFar(pauldron(side, n, 6, 3))));
  return {
    still: join([createBody().still, ...shoulders]),
    head: join([headOf(file), ...crown()]),
    gem: new THREE.Vector3(0, HIGH + (1.744 - EYES) * K, 0.079 * K + 0.008),
    hasShoulders: true,
  };
}

export const loadFarBody = async () => farBody(await loadRani());
