// Thin clouds that drift slowly along the mountains, and the mist that lies in the valleys in the morning.
import * as THREE from 'three';
import { chance, noise, smooth } from './ground.js';

const CLOUDS = 16;
const MISTS = 18;
const DRIFT = 0.0016; // radians per second
const [WIDE, HIGH] = [256, 64]; // points of the picture

// A long soft veil with torn upper and lower edges
export function paintVeil(kind) {
  const data = new Uint8Array(WIDE * HIGH * 4).fill(255);
  for (let j = 0, n = 3; j < HIGH; j++) {
    for (let i = 0; i < WIDE; i++, n += 4) {
      const [x, y] = [(i / (WIDE - 1)) * 2 - 1, (j / (HIGH - 1)) * 2 - 1];
      const torn = noise(i / 34, j / 13, 220 + kind) * 0.42 + noise(i / 13, j / 7, 230 + kind) * 0.2;
      const middle = noise(i / 60, 0, 240 + kind) * 0.25;
      const inside = 1 - Math.hypot(x, (y - middle * (1 - x * x)) * 1.25) + torn;
      const edge = smooth((1 - Math.abs(x)) * 4) * smooth((1 - Math.abs(y)) * 4);
      data[n] = 255 * smooth(inside / 0.75) * edge;
    }
  }
  return data;
}

// look: the colours of this moment, see day.js
export function createMountainClouds(scene, look) {
  const maps = [0, 1, 2].map((kind) => {
    const map = new THREE.DataTexture(paintVeil(kind), WIDE, HIGH);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  });
  const material = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const kinds = { cloud: maps.map(material), mist: maps.map(material) };
  const plane = new THREE.PlaneGeometry(1, 1);
  const veils = new THREE.Group();
  const add = (kind, i, count) => {
    const luck = (n) => chance(i, n, kind === 'mist' ? 251 : 250);
    const veil = new THREE.Mesh(plane, kinds[kind][i % maps.length]);
    const wide = kind === 'mist' ? 240 + 160 * luck(1) : 170 + 170 * luck(1);
    veil.scale.set(wide, wide * (kind === 'mist' ? 0.13 : 0.2), 1);
    veil.angle = ((i + luck(2) * 0.8) / count) * Math.PI * 2;
    veil.away = kind === 'mist' ? 545 + 210 * luck(3) : 590 + 270 * luck(3);
    veil.high = kind === 'mist' ? 30 + (veil.away - 545) * 0.13 : 72 + 62 * luck(4);
    veil.pace = kind === 'mist' ? 0.25 : 0.6 + 0.8 * luck(5);
    veil.renderOrder = 1;
    veils.add(veil);
  };
  for (let i = 0; i < CLOUDS; i++) add('cloud', i, CLOUDS);
  for (let i = 0; i < MISTS; i++) add('mist', i, MISTS);
  scene.add(veils);

  return {
    veils: veils.children,
    update(dt) {
      for (const veil of veils.children) {
        veil.angle += dt * DRIFT * veil.pace;
        veil.position.set(Math.cos(veil.angle) * veil.away, veil.high, Math.sin(veil.angle) * veil.away);
      }
      const clear = 1 - 0.6 * look.cover;
      for (const own of kinds.cloud) { own.color.copy(look.cloud); own.opacity = 0.8 * clear; }
      for (const own of kinds.mist) {
        own.color.copy(look.cloud).lerp(look.low, 0.5);
        own.opacity = 0.75 * look.mist * clear;
        own.visible = own.opacity > 0.01;
      }
    },
    // They always face her.
    draw(camera) {
      for (const veil of veils.children) veil.rotation.y = Math.atan2(camera.position.x - veil.position.x, camera.position.z - veil.position.z);
    },
  };
}
