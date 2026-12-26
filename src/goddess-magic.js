// What is seen of Aurelle's magic: the thin line that warns and the lance of sun after it, the morning wind, the ring of
// shards, the two halos, her mirrors that shine in the night, the sun in her hand and the petals at the end.
// The rules are in goddess.js; this only draws what stands in them. All light, five drawings.
import * as THREE from 'three';
import { chance } from './noise.js';
import { HALOS, morningWay, SHARDS, mirrorsOf } from './goddess.js';
import { FLOOR } from './sky-temple.js';

const BEAMS = 90;
const SHARD_COUNT = 30;
const PETALS = 220;
const GOLD = [1.7, 1.1, 0.35];
const WHITE = [1.6, 1.5, 1.15];
const WARN = [1.5, 1.15, 0.5];
const WIND = [0.75, 0.9, 1.15];
const MOON = [0.7, 1.1, 2.2];
const GLASS = [0.45, 0.72, 1.35]; // under the bloom threshold
const { PI, sin, cos } = Math;

const CALM = 0.7; // of the strength of her beams, with "Less movement"

const additive = (options = {}) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...options });

function instanced(scene, geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 4;
  scene.add(mesh);
  return mesh;
}

export function createGoddessMagic(scene) {
  // A beam: a tube of one metre; bright in the middle of its width by two of them, one thin and one wide
  const beams = instanced(scene, new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), new THREE.MeshBasicMaterial(additive()), BEAMS);
  const shards = instanced(scene, new THREE.OctahedronGeometry(0.5, 0).scale(0.3, 1.5, 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.62, depthWrite: false, fog: false }), SHARD_COUNT + 8);
  // Shards are glass, not light: they close in on her eyes, and must never fill the picture
  // Halos: walls of light one metre high, soft above and below
  const wall = new THREE.CylinderGeometry(1, 1, 1, 64, 2, true);
  const fade = [];
  for (let i = 0; i < wall.attributes.position.count; i++) {
    const v = Math.abs(wall.attributes.position.getY(i)) < 0.1 ? 1 : 0;
    fade.push(v, v, v);
  }
  wall.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
  const halos = instanced(scene, wall, new THREE.MeshBasicMaterial(additive({ vertexColors: true })), 4);
  // Flat rings of light that face the camera or lie on the floor: coronas of the mirrors, flares, the sun she takes
  const size = 64;
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const far = Math.hypot(i - 31.5, j - 31.5) / 32;
    data[(j * size + i) * 4 + 3] = 255 * Math.min(1, Math.max(0, 1 - far) ** 2 + 0.45 * Math.max(0, 1 - Math.abs(far - 0.55) * 14));
  }
  const spot = new THREE.DataTexture(data, size, size);
  spot.magFilter = spot.minFilter = THREE.LinearFilter;
  spot.needsUpdate = true;
  const flares = instanced(scene, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(additive({ map: spot })), 20);
  const petals = instanced(scene, new THREE.CircleGeometry(0.11, 5).scale(0.6, 1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.95 }), PETALS);

  const [matrix, turn, place, scale] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  const way = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const angles = new THREE.Euler();
  const color = new THREE.Color();
  const flying = []; // petals: { at, velocity, age, spin }
  let time = 0;

  function set(mesh, at, rotation, size3, rgb, much = 1) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    mesh.setMatrixAt(mesh.count, matrix.compose(at, rotation, size3));
    mesh.setColorAt(mesh.count, color.setRGB(rgb[0] * much, rgb[1] * much, rgb[2] * much));
    mesh.count += 1;
  }
  function beam(from, to, wide, rgb, much = 1) {
    way.subVectors(to, from);
    const long = way.length();
    if (long < 0.05) return;
    turn.setFromUnitVectors(UP, way.divideScalar(long));
    set(beams, place.addVectors(from, to).multiplyScalar(0.5), turn, scale.set(wide, long, wide), rgb, much);
  }
  // A lance: a white heart in a golden shaft
  function lance(points, strength) {
    for (let i = 0; i + 1 < points.length; i++) {
      beam(points[i], points[i + 1], 0.05 * strength, WHITE, soft);
      beam(points[i], points[i + 1], 0.2 * strength, GOLD, 0.2 * soft);
    }
  }
  const thin = (points, much) => { for (let i = 0; i + 1 < points.length; i++) beam(points[i], points[i + 1], 0.035, WARN, much); };
  let eye = new THREE.Vector3();
  let soft = 1;
  function flare(at, wide, rgb, much = 1) {
    turn.setFromUnitVectors(way.set(0, 0, 1), scale.subVectors(eye, at).normalize());
    set(flares, at, turn, scale.set(wide, wide, wide), rgb, much);
  }

  const [a, c] = [new THREE.Vector3(), new THREE.Vector3()];

  const DRAW = {
    lance(b) {
      const { way: points } = b.data.lance;
      if (b.state === 'announcing') {
        thin(points, 0.55 + 0.45 * b.share);
        for (let i = 1; i < points.length - 1; i++) flare(points[i], 1.6 + b.share, WARN, 0.6 * b.share);
        flare(points[0], 0.5 + 1.8 * b.share, GOLD, 0.7);
      } else {
        const strength = sin(Math.min(1, b.share * 1.6 + 0.25) * PI * 0.85);
        lance(points, strength);
        for (const p of points.slice(0, -1)) flare(p, 1.2 * strength, GOLD, 0.5 * soft);
      }
    },
    mornings(b) {
      const { images, aim } = b.data.mornings;
      for (const image of images) {
        if (image.isGone) continue;
        const points = morningWay(image, aim);
        if (b.state === 'announcing') {
          thin(points, b.share);
          flare(points[0], 0.4 + 1.8 * b.share, GOLD, 0.7);
        } else lance(points, sin(Math.min(1, b.share * 1.6 + 0.25) * PI * 0.85));
      }
    },
    wind(b) {
      const { from, ahead } = b.data.wind;
      const blows = b.state === 'attacking';
      const strength = blows ? sin(Math.min(1, b.share) * PI) ** 0.4 : b.share * 0.6;
      for (let i = 0; i < 44; i++) {
        const side = (chance(i, 1, 2) - 0.5) * 1.4;
        const angle = Math.atan2(ahead.x, ahead.z) + side;
        const far = (chance(i, 2, 2) * 26 + time * (blows ? 26 : -7)) % 26;
        const run = (far + 26) % 26;
        a.set(from.x + sin(angle) * run, FLOOR + 0.3 + chance(i, 3, 2) * 4, from.z + cos(angle) * run);
        c.set(a.x + sin(angle) * (blows ? 3.5 : 1.4), a.y + sin(i + time * 3) * 0.15, a.z + cos(angle) * (blows ? 3.5 : 1.4));
        beam(a, c, 0.03 + 0.05 * chance(i, 4, 2), WIND, strength * 0.7);
      }
    },
    ring(b) {
      const { ring } = b.data;
      const spins = b.state === 'announcing' && b.share < SHARDS.fixes ? (SHARDS.fixes - b.share) * 5 : 0;
      const r = ring.r;
      const grows = b.state === 'announcing' ? Math.min(1, b.share * 2.5) : 1;
      for (let i = 0; i < SHARD_COUNT; i++) {
        const angle = ring.gap + SHARDS.gap + ((i + 0.5) / SHARD_COUNT) * (PI * 2 - SHARDS.gap * 2) + spins;
        place.set(ring.at.x + sin(angle) * r, ring.at.y + 0.85 + sin(i * 2.4 + time * 4) * 0.3, ring.at.z + cos(angle) * r);
        turn.setFromEuler(angles.set(sin(i * 3 + time) * 0.2, angle, 0.25));
        set(shards, place, turn, scale.setScalar(grows), GLASS, soft);
      }
      // The bright gap: two posts of light at its edges and a golden way on the floor
      for (const edge of [-1, 1]) {
        const angle = ring.gap + edge * SHARDS.gap + spins;
        a.set(ring.at.x + sin(angle) * r, ring.at.y + 0.05, ring.at.z + cos(angle) * r);
        beam(a, c.copy(a).setY(a.y + 2.4), 0.1, GOLD, grows);
      }
      a.set(ring.at.x, ring.at.y + 0.08, ring.at.z);
      c.set(ring.at.x + sin(ring.gap + spins) * (r + 1.5), ring.at.y + 0.08, ring.at.z + cos(ring.gap + spins) * (r + 1.5));
      beam(a, c, 0.06, GOLD, 0.8 * grows);
    },
    halos(b) {
      const at = b.data.haloAt;
      for (const halo of b.data.halos) {
        const isOut = b.state === 'attacking' && b.age > (halo.isHigh ? HALOS.later : 0);
        if (b.state === 'attacking' && !isOut) continue;
        const r = isOut ? halo.r : halo.r * (0.5 + 0.5 * b.share) + 0.8;
        place.set(at.x, at.y + (halo.isHigh ? 2 : 0.3), at.z);
        set(halos, place, turn.identity(), scale.set(r, halo.isHigh ? 1.1 : 0.75, r), halo.isHigh ? MOON : GOLD, isOut ? 1 : b.share);
      }
    },
    statues(b) {
      b.data.statues.places.forEach((p, i) => { // their eyes light one after the other
        const lit = THREE.MathUtils.smoothstep(b.state === 'attacking' ? 1 : b.share, i * 0.4, i * 0.4 + 0.3);
        if (lit <= 0) return;
        beam(a.copy(p), c.copy(p).setY(p.y + 9), 0.7 * lit, GOLD, 0.22);
        for (const eyeAt of [-0.22, 0.22]) flare(a.set(p.x + eyeAt, p.y + 3.1, p.z), 0.8 * lit, WHITE);
      });
    },
  };

  function burst(at, count, spread, up) {
    for (let i = 0; i < count && flying.length < PETALS; i++) {
      const angle = Math.random() * PI * 2;
      flying.push({
        at: at.clone().add(a.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.7)),
        velocity: new THREE.Vector3(cos(angle) * spread * Math.random(), up * Math.random(), sin(angle) * spread * Math.random()),
        age: 0, life: 3 + Math.random() * 3, spin: Math.random() * 9,
      });
    }
  }

  return {
    things: [beams, shards, halos, flares, petals],
    burst,
    // b: her, see goddess.js. camera: where one looks from. tip: the glass of her staff.
    // night: how dark she has made it. taken: { at, size } of the sun on its way into her hand. beamsTo: the last blow.
    update(dt, b, camera, { night = 0, taken = null, beamsTo = null, beamsMuch = 0, wave = null, isCalm = false } = {}) {
      time += dt;
      soft = isCalm ? CALM : 1;
      eye = camera;
      for (const mesh of this.things) mesh.count = 0;
      const attack = b.state === 'announcing' || b.state === 'attacking' ? b.attack : null;
      if (attack && b.data[attack]) DRAW[attack](b);
      for (const m of mirrorsOf(b)) {
        if (m.broken) continue;
        if (m.frozen > 0) flare(m.at, 3.4, MOON, 0.8);
        else if (night > 0) flare(m.at, 4.6 + 0.25 * sin(time * 2 + m.n), m.n % 2 ? MOON : [1.2, 1.4, 2.2], night * 0.8);
        if (night > 0) beam(a.copy(m.at).setY(FLOOR + 4), c.copy(m.at).setY(FLOOR + 17), 0.22, MOON, night * 0.16);
        if (beamsTo && beamsMuch > 0) {
          c.lerpVectors(m.at, beamsTo, 0.86); // short of her, or six beams in one place would dazzle
          beam(m.at, c, 0.025 * beamsMuch, WHITE, 0.7 * soft);
          beam(m.at, c, 0.1 * beamsMuch, GOLD, 0.12 * soft);
        }
      }
      if (taken) {
        flare(taken.at, taken.size * 2.6, GOLD, 0.8);
        flare(taken.at, taken.size, WHITE);
      }
      if (wave) set(halos, wave.at, turn.identity(), scale.set(wave.r, 1.4, wave.r), MOON, wave.much * 0.45);
      for (let i = flying.length - 1; i >= 0; i--) {
        const petal = flying[i];
        if ((petal.age += dt) > petal.life) {
          flying.splice(i, 1);
          continue;
        }
        petal.velocity.multiplyScalar(Math.exp(-dt * 1.4));
        petal.velocity.y -= dt * 0.9;
        petal.at.addScaledVector(petal.velocity, dt);
        petal.at.x += sin(time * 2 + petal.spin) * dt * 0.5;
        petal.at.y = Math.max(FLOOR + 0.03, petal.at.y);
        turn.setFromEuler(angles.set(time * petal.spin * 0.4, petal.spin, time * 1.3));
        set(petals, petal.at, turn, scale.setScalar(Math.min(1, (petal.life - petal.age) * 1.5)), petal.spin > 4.5 ? [1.5, 1.2, 0.6] : [1.35, 1.1, 1.2]);
      }
      for (const mesh of this.things) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
    },
    reset() { flying.length = 0; },
    dispose() {
      for (const mesh of this.things) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
      spot.dispose();
    },
  };
}
