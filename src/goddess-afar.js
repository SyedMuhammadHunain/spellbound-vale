// What is seen of the temple from all the land, built at the start and kept (see region-loader.js): a warm glint while
// the temple itself is not there, and, once she has given her light to the night, a small sun over it after dark.
import * as THREE from 'three';
import { FLOOR, MIDDLE } from './sky-temple.js';

const HIGH = 27; // metres over the floor

function spot() {
  const size = 32;
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) data[(j * size + i) * 4 + 3] = 255 * Math.max(0, 1 - Math.hypot(i - 15.5, j - 15.5) / 16) ** 1.5;
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function build(kit) {
  const map = spot();
  const sprite = (color, wide) => {
    const made = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    made.position.set(MIDDLE.x, FLOOR + HIGH, MIDDLE.z);
    made.scale.setScalar(wide);
    return kit.add(made);
  };
  const glint = sprite('#ffd48a', 16);
  const sun = sprite(new THREE.Color(2.2, 1.6, 0.7), 9);
  let time = 0;
  return {
    update(dt, { night }) {
      time += dt;
      const isNight = Number(night) > 0.5;
      sun.visible = isNight && kit.quests.boss('goddess').beaten && !kit.fight.isOn;
      sun.scale.setScalar(9 + Math.sin(time * 1.3) * 0.7);
      glint.visible = !sun.visible && !kit.regions.isHere('goddess');
      glint.material.opacity = 0.75 + 0.25 * Math.sin(time * 2.1);
    },
    dispose() { map.dispose(); },
  };
}
