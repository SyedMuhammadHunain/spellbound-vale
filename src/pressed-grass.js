// Remembers for a while where the grass around her is pressed down, and to which side.
// A small map of the land near her; the shaders of the plants read it. Far places share a cell, so only close ones count.
import * as THREE from 'three';
import { groundHeight } from './ground.js';

export const PRESSED_SIZE = 32; // metres along each side
const CELLS = 128;
const CELL = PRESSED_SIZE / CELLS;
const RISES_IN = 2; // seconds
const REACH = 14; // metres from her
const FOOT = 0.6;
const STILL_DOWN = 0.9; // what lies still only presses again when the grass has risen this far
const SHAKES = 1.5; // metres; bushes this near to her tremble when she runs
const SHAKES_FOR = 0.7; // seconds
const FLY_LOW = 5; // metres; below this the grass parts under her
const WAVE_SPEED = 17; // metres per second, the ring of an explosion
const WAVE_WIDE = 1.3;
const WAVE_FAR = 2.6; // times the radius of the explosion

export function createPressedGrass() {
  const down = new Float32Array(CELLS * CELLS); // 0 stands, 1 lies flat
  const data = new Uint8Array(CELLS * CELLS * 4).fill(128); // to which side in x and z, and how far down
  const shaken = new Float32Array(CELLS * CELLS);
  for (let i = 2; i < data.length; i += 4) data[i] = data[i + 1] = 0; // the last one: how much bushes tremble there
  const texture = new THREE.DataTexture(data, CELLS, CELLS, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const waves = [];
  const wrap = (cell) => ((cell % CELLS) + CELLS) % CELLS;
  const indexOf = (x, z) => wrap(Math.floor(z / CELL)) * CELLS + wrap(Math.floor(x / CELL));
  let isBusy = false;

  // Calls act(cell, dx, dz, distance) for each cell in a circle.
  function around(x, z, radius, act) {
    for (let j = Math.floor((z - radius) / CELL); j <= (z + radius) / CELL; j++) {
      for (let i = Math.floor((x - radius) / CELL); i <= (x + radius) / CELL; i++) {
        const [dx, dz] = [(i + 0.5) * CELL - x, (j + 0.5) * CELL - z];
        const distance = Math.hypot(dx, dz);
        if (distance < radius) act(wrap(j) * CELLS + wrap(i), dx, dz, distance);
      }
    }
  }

  function set(cell, amount, dx, dz) {
    if (amount <= down[cell]) return;
    const length = Math.hypot(dx, dz) || 1;
    down[cell] = amount;
    data[cell * 4] = 128 + (dx / length) * 127;
    data[cell * 4 + 1] = 128 + (dz / length) * 127;
    isBusy = true;
  }

  // Presses a circle down, to the outside and the way that motion goes.
  function press(x, z, radius, amount, motion = null) {
    around(x, z, radius, (cell, dx, dz, distance) => {
      const pull = motion ? radius * 0.12 : 0;
      set(cell, amount * Math.min(1, 1.6 * (1 - (distance / radius) ** 2)), dx + (motion?.x ?? 0) * pull, dz + (motion?.z ?? 0) * pull);
    });
  }

  function moveWaves(dt) {
    for (const wave of [...waves]) {
      wave.far += WAVE_SPEED * dt;
      const strength = 1 - wave.far / wave.most;
      if (strength <= 0) {
        waves.splice(waves.indexOf(wave), 1);
        continue;
      }
      around(wave.x, wave.z, wave.far, (cell, dx, dz, distance) => {
        if (distance > wave.far - WAVE_WIDE) set(cell, 0.35 + 0.6 * strength, dx, dz);
      });
    }
  }

  return {
    texture,
    press,
    at: (x, z) => down[indexOf(x, z)],
    shakesAt: (x, z) => shaken[indexOf(x, z)],
    sideAt: (x, z) => [data[indexOf(x, z) * 4] - 128, data[indexOf(x, z) * 4 + 1] - 128].map((v) => v / 127),

    // The ring of an explosion runs through the grass.
    wave(point, radius) {
      if (point.y - groundHeight(point.x, point.z) < radius) waves.push({ x: point.x, z: point.z, far: 0, most: Math.min(PRESSED_SIZE / 2 - 1, radius * WAVE_FAR) });
    },

    // Her feet, or the air below her when she flies low, and everything that lies around
    update(dt, feet, velocity, structures) {
      const height = feet.y - groundHeight(feet.x, feet.z);
      if (height < 0.5) press(feet.x, feet.z, FOOT, 1, velocity);
      if (height < 1.5 && Math.hypot(velocity.x, velocity.z) > 3) {
        around(feet.x, feet.z, SHAKES, (cell) => { shaken[cell] = 1; });
        isBusy = true;
      }
      if (height >= 0.5 && height < FLY_LOW) press(feet.x, feet.z, 1.1 + height * 0.35, 0.95 * (1 - height / FLY_LOW), velocity);
      for (const { center, pieces } of structures) {
        if (Math.hypot(center.x - feet.x, center.z - feet.z) > REACH + 12) continue;
        for (const { state, leaf, position: { x, y, z }, scale, velocity: motion } of pieces) {
          if (leaf || (state !== 'loose' && state !== 'resting' && state !== 'joined')) continue;
          if (state === 'resting' && down[indexOf(x, z)] > STILL_DOWN) continue; // much rubble lies around
          const wide = Math.max(scale.x, scale.z) * 0.5;
          if (Math.hypot(x - feet.x, z - feet.z) < REACH && y - groundHeight(x, z) < wide + 0.3) press(x, z, Math.min(2, wide + 0.2), 1, motion);
        }
      }
      moveWaves(dt);
      if (!isBusy) return;
      isBusy = false;
      for (let i = 0; i < down.length; i++) {
        if (down[i] === 0 && shaken[i] === 0) continue;
        shaken[i] = Math.max(0, shaken[i] - dt / SHAKES_FOR);
        data[i * 4 + 3] = shaken[i] * 255;
        data[i * 4 + 2] = down[i] * 255;
        down[i] = Math.max(0, down[i] - dt / RISES_IN);
        if (down[i] === 0) data[i * 4 + 2] = 0;
        isBusy = true;
      }
      texture.needsUpdate = true;
    },
  };
}
