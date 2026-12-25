// Black hole: a ball without light that pulls everything near into one point, where it is gone.
import * as THREE from 'three';
import { collapse, loosen, vanish } from './debris.js';
import { hitFoes } from './foes.js';
import { groundHeight, waterAt, waterHeight } from './ground.js';
import { addRound } from './waves.js';

const LASTS = 5; // seconds
const OPENS_IN = 0.4;
const CLOSES_IN = 0.45;
const RADIUS = 1.4; // metres
const REACH = 15; // metres
const REACHES_IN = 1.5; // seconds: it grows, so that things wake one after the other
const HIGH = 6; // metres above the ground
const BEFORE = 3; // metres in front of what is aimed at
const NEAREST = 6; // metres from her eyes
const TEARS = 12; // pieces at most that come loose in one picture
const IN_AIR = 150; // at most
const PULL = 11; // metres per second
const TURN = 6; // round it, as a spiral
const GRIP = 5; // how fast a piece follows the pull
const STRETCHES_FOR = 0.35; // seconds, then it is gone
const QUENCHES = 8; // metres
const UP = new THREE.Vector3(0, 1, 0);

const { clamp, smoothstep } = THREE.MathUtils;

// fliers: lists of fireballs and splinters, which it swallows. onPull(point, reach, dt) for leaves
export function createBlackHole({ camera, world, effects, fliers, onMagic, onPull }) {
  const { structures, sleepers, fieldFire } = world;
  let hole = null; // { position, age, reach, open }
  let swallowed = []; // { piece, age, from, scale }
  const touched = new Set(); // structures
  const away = new THREE.Vector3();
  const want = new THREE.Vector3();

  function placeFor({ point, piece }) {
    const forward = camera.getWorldDirection(new THREE.Vector3());
    const position = point.clone();
    if (piece) position.addScaledVector(forward, -BEFORE);
    const water = waterAt(position.x, position.z);
    const ground = Math.max(groundHeight(position.x, position.z), water ? waterHeight(water) : -Infinity);
    position.y = piece ? Math.max(position.y, ground + BEFORE) : ground + HIGH;
    const near = position.distanceTo(camera.position);
    if (near < NEAREST) {
      away.copy(position).sub(camera.position).setY(0);
      if (away.lengthSq() < 0.01) away.copy(forward).setY(0);
      if (away.lengthSq() < 0.01) away.copy(UP).applyQuaternion(camera.quaternion).setY(0);
      position.copy(camera.position).add(away.setLength(NEAREST));
      position.y = Math.max(position.y, groundHeight(position.x, position.z) + BEFORE);
    }
    return position;
  }

  // The nearest pieces come loose first; loose ones are drawn in.
  function pull(dt) {
    const { position, reach } = hole;
    const standing = [];
    let inAir = 0;
    for (const structure of structures) {
      if (structure.center.distanceTo(position) > 45) continue;
      for (const piece of structure.pieces) {
        const { state } = piece;
        if (structure.foe && state === 'solid') continue;
        if (piece.isFixed || state === 'held' || state === 'returning' || state === 'gone' || state === 'swallowed') continue;
        const distance = piece.position.distanceTo(position);
        if (state === 'loose') inAir += 1;
        if (distance > reach) continue;
        structure.hangs = true;
        touched.add(structure);
        if (piece.burning > 0 && !piece.black && distance < QUENCHES) piece.burning = 0;
        if (state !== 'loose') {
          standing.push({ piece, distance: state === 'resting' ? distance * 0.5 : distance }); // rubble first
          continue;
        }
        if (distance < RADIUS * hole.open + 0.5) {
          swallow(piece);
          continue;
        }
        away.copy(position).sub(piece.position).divideScalar(distance);
        want.set(-away.z, 0, away.x).multiplyScalar(TURN * Math.min(1, distance / 6)).addScaledVector(away, PULL + 14 / (distance + 1));
        want.y += 2; // against its weight
        piece.velocity.lerp(want, 1 - Math.exp(-GRIP * dt));
        piece.delay = 0;
      }
    }
    const count = Math.min(TEARS, IN_AIR - inAir, standing.length);
    if (count <= 0) return;
    standing.sort((a, b) => a.distance - b.distance);
    for (const { piece } of standing.slice(0, count)) {
      loosen(piece, away.copy(position).sub(piece.position).setLength(2));
      piece.isBursting = false;
    }
  }

  function swallow(piece) {
    piece.state = 'swallowed';
    piece.burning = 0;
    swallowed.push({ piece, age: 0, from: piece.position.clone(), scale: piece.scale.clone() });
  }

  // It gets long and thin on its last metre.
  function stretch(dt, position) {
    for (const one of swallowed) {
      const { piece, from, scale } = one;
      if (piece.state !== 'swallowed') continue; // healed meanwhile
      one.age += dt / STRETCHES_FOR;
      const t = Math.min(1, one.age);
      away.copy(position).sub(from).applyAxisAngle(UP, 1.4 * t);
      piece.position.copy(position).addScaledVector(away, -(1 - t * t));
      if (away.lengthSq() > 1e-6) piece.rotation.setFromUnitVectors(UP, want.copy(away).normalize());
      const long = Math.min(1.6, Math.max(scale.x, scale.y, scale.z));
      const thin = Math.max(0.02, Math.min(0.4, Math.min(scale.x, scale.y, scale.z)) * (1 - t));
      piece.scale.set(thin, long * (1 + 1.2 * t) * (1 - t ** 4) + 0.02, thin);
      piece.changed = true;
      if (t === 1) vanish(piece);
    }
    swallowed = swallowed.filter(({ piece }) => piece.state === 'swallowed');
  }

  function swallowFliers(position) {
    for (const list of fliers) for (const flier of list) {
      if (flier.position.distanceTo(position) < RADIUS + 1) flier.life = 0;
    }
  }

  function end() {
    effects.holeEnd(hole.position);
    for (const { piece } of swallowed) vanish(piece);
    swallowed = [];
    for (const structure of touched) {
      structure.hangs = false;
      if (structure.kind !== 'fruit') collapse(structure);
    }
    touched.clear();
    effects.showHole(null);
    hole = null;
  }

  return {
    get hole() { return hole; },

    cast(target) {
      if (hole) return;
      hole = { position: placeFor(target), age: 0, reach: 0, open: 0, untilWave: 0 };
      onMagic(hole.position, REACH / 2);
    },

    // Call it after the storm: while it is open, the whirlwind that all plants feel is here.
    update(dt) {
      if (!hole) return;
      const { position } = hole;
      hole.age += dt;
      const { age } = hole;
      hole.open = smoothstep(age, 0, OPENS_IN) * (1 - smoothstep(age, LASTS - CLOSES_IN, LASTS));
      hole.reach = REACH * smoothstep(age, 0, REACHES_IN);
      world.setStorm(position, clamp(Math.min(age / 0.8, (LASTS - age) / 0.8), 0, 1));
      sleepers.wakeNear(position, hole.reach * 0.9);
      stretch(dt, position);
      if (age < LASTS - CLOSES_IN) {
        hitFoes(structures, position, hole.reach * 0.8, 'hole', dt);
        pull(dt);
      }
      swallowFliers(position);
      onPull(position, hole.reach, dt);
      if (fieldFire.count > 0) fieldFire.putOut(position, Math.min(QUENCHES, hole.reach));
      const water = waterAt(position.x, position.z);
      if (water && position.y - waterHeight(water) < HIGH + 3) {
        away.copy(position).setY(waterHeight(water));
        effects.waterspout(away, dt);
        if ((hole.untilWave -= dt) <= 0) {
          hole.untilWave = 0.7;
          addRound(away, 0.25);
        }
      }
      effects.holePull(position, hole.reach, dt);
      effects.showHole(hole);
      if (age >= LASTS) end();
    },
  };
}

// Ball and ring are one flat picture that always faces the eyes.
export function createHoleView(scene) {
  const clock = { value: 0 };
  const size = { value: 0 };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({
    uniforms: { clock, size },
    vertexShader: `
      uniform float size;
      varying vec2 place;
      void main() {
        place = position.xy;
        vec4 seen = viewMatrix * vec4(modelMatrix[3].xyz, 1.0);
        seen.xy += position.xy * size;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform float clock;
      varying vec2 place;
      float bumps(float angle, float drawn) { return sin(angle * 3.0 + drawn * 5.0) * 0.5 + sin(angle * 7.0 - drawn * 9.0) * 0.3 + sin(angle * 13.0 + drawn * 4.0) * 0.2; }
      void main() {
        float drawn = floor(clock * 12.0) / 12.0;
        float away = length(place);
        float angle = atan(place.y, place.x);
        const float LEAN = 0.38;
        vec2 flat_ = vec2(place.x * cos(LEAN) + place.y * sin(LEAN), place.y * cos(LEAN) - place.x * sin(LEAN));
        // A tilted disc of light, not brighter than white: a glow would make the black grey.
        // Its front half passes before the ball
        float round_ = atan(flat_.y * 4.2, flat_.x);
        float disc = length(flat_ * vec2(1.0, 4.2)) + 0.12 * bumps(round_, drawn * 0.7);
        bool isFront = flat_.y < 0.0;
        vec3 color;
        if (disc > 1.45 && disc < 2.7 && (isFront || away > 1.0)) {
          float streaks = sin(disc * 16.0 + round_ * 2.0 - drawn * 14.0);
          if (disc > 2.35 && streaks > 0.1) discard;
          color = disc < 1.7 ? vec3(1.45, 1.15, 0.75) : disc < 2.05 ? vec3(1.4, 0.45, 0.22) : streaks > 0.2 ? vec3(0.3, 0.02, 0.05) : vec3(1.0, 0.12, 0.1);
        } else if (away < 1.0) color = vec3(0.0);
        else if (away < 1.09 + 0.03 * bumps(angle, drawn)) color = vec3(1.5, 1.05, 0.65);
        else {
          // Dark arms that run in
          float arms = sin(angle * 3.0 + log(away) * 7.0 + drawn * 9.0) + 0.35 * bumps(angle, drawn);
          if (arms < 0.35 + (away - 1.0) * 0.85) discard;
          color = arms > 0.75 + (away - 1.0) * 0.8 ? vec3(0.02, 0.0, 0.02) : vec3(0.32, 0.03, 0.07);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  let isFirst = true;

  return {
    show(hole) {
      size.value = hole ? RADIUS * hole.open * (1 + 0.25 * Math.sin(Math.min(1, hole.age / 0.7) * Math.PI)) : 0;
      if (hole) mesh.position.copy(hole.position);
    },
    update(dt) {
      clock.value += dt;
      mesh.visible = isFirst || size.value > 0;
      isFirst = false;
    },
  };
}
