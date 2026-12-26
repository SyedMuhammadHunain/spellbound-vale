// Jamni gola: a purple ball that grows before the wand and then flies straight through everything.
import * as THREE from 'three';
import { collapse, crack, vanish } from './debris.js';
import { groundHeight, waterAt, waterHeight } from './ground.js';
import { addRound } from './waves.js';

const GROWS_FOR = 1; // seconds
const SMALL = 0.6; // metres, half as wide as the ball before the wand
const BIG = 2.5;
const SWELLS_FOR = 6; // metres of its way
const AHEAD = 2.1; // metres from the tip of the wand,
const ASIDE = new THREE.Vector3(0.4, -0.3, 0); // and beside the line of sight, so that she sees where she aims
const SPEED = 18; // metres per second
const RANGE = 90; // metres
const STEP = 0.5;
const ROLLS_AT = 0.85; // how high its middle is over the ground, compared with its radius
const PURPLE = 0.8; // how purple the world gets; the ball itself must stay bright
const PURPLE_IN = 0.4; // seconds
const PURPLE_OUT = 0.6;
const MELTS = 0.5; // seconds: until then a blue and a red light circle, and melt into the ball
const TWINS = { apart: 0.72, size: 0.21 }; // metres
const TRACK_WIDE = 0.8; // compared with its radius
const TOLD_EVERY = 7; // metres: birds, spikes of ice and lilies feel it
const SPLASH_EVERY = 2;
const MOST_SPARKS = 8; // pieces that spray sparks, in each picture

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const local = new THREE.Vector3();
const back = new THREE.Quaternion();

// How far this point is from the box of a piece
function distanceTo(piece, point) {
  local.copy(point).sub(piece.position).applyQuaternion(back.copy(piece.rotation).invert());
  const { x, y, z } = piece.scale;
  return Math.hypot(Math.max(0, Math.abs(local.x) - x / 2), Math.max(0, Math.abs(local.y) - y / 2), Math.max(0, Math.abs(local.z) - z / 2));
}

// tell(point, radius): what is near is afraid or bursts. onFly() is called when it leaves the wand.
// onEat(point): where it takes something away.
export function createPurpleBall({ camera, aimStart, hand, world, effects, tell, onFly, onEat = () => {} }) {
  const { structures, sleepers, meadow, fieldFire } = world;
  let ball = null; // { position, velocity, radius, age, way, isGrowing }
  let purple = 0;
  const forward = new THREE.Vector3();
  const tip = new THREE.Vector3();

  function hold(position) {
    camera.getWorldDirection(forward);
    hand.fingertip.getWorldPosition(tip);
    position.copy(tip).addScaledVector(forward, AHEAD).add(forward.copy(ASIDE).applyQuaternion(camera.quaternion));
    position.y = Math.max(position.y, groundHeight(position.x, position.z) + SMALL);
  }

  // The two lights before the wand. They circle faster and faster until they are one.
  function circle(dt) {
    const { age, position } = ball;
    const apart = TWINS.apart * (1 - (age / MELTS) ** 3);
    for (const back of [0, 0.2, 0.4, 0.6, 0.8]) {
      const angle = 1 + (age - back * dt) ** 2 * 55;
      ['blueLight', 'redLight'].forEach((kind, i) => {
        const turned = angle + i * Math.PI;
        tip.set(Math.cos(turned) * apart, Math.sin(turned) * apart, Math.sin(turned + 0.8) * apart * 0.5).applyQuaternion(camera.quaternion).add(position);
        effects.twin(kind, tip, TWINS.size * smoothstep(age, 0, 0.15));
      });
    }
    if (age + dt >= MELTS) effects.melted(position);
  }

  function letGo() {
    if (!ball?.isGrowing) return;
    ball.isGrowing = false;
    camera.getWorldDirection(forward);
    const target = aimStart(new THREE.Vector3()).addScaledVector(forward, 45);
    ball.velocity.copy(target).sub(ball.position).setLength(SPEED);
    onFly();
  }

  // The land carries it. It never goes into the ground.
  function roll() {
    const { position, velocity, radius } = ball;
    const water = waterAt(position.x, position.z);
    const floor = Math.max(groundHeight(position.x, position.z), water ? waterHeight(water) : -Infinity) + radius * ROLLS_AT;
    if (position.y >= floor) return;
    position.y = floor;
    if (velocity.y >= 0) return;
    velocity.y = 0;
    if (velocity.lengthSq() < 1) velocity.set(0, 1, 0).applyQuaternion(camera.quaternion).setY(0); // she looked straight down
    velocity.setLength(SPEED);
  }

  function erase() {
    const { position, radius } = ball;
    let sparks = MOST_SPARKS;
    sleepers.wakeNear(position, radius + 0.5);
    for (const structure of [...structures]) {
      if (structure.center.distanceTo(position) > 45) continue;
      let isHurt = false;
      const { foe } = structure;
      const touch = (point) => {
        if (ball.touched.has(foe)) return;
        ball.touched.add(foe);
        foe.hit(point, 'ball');
        onEat(point);
      };
      for (const piece of structure.pieces) {
        if (piece.isFixed || piece.state === 'held' || piece.state === 'gone' || distanceTo(piece, position) > radius) continue;
        if (foe?.isAlive && foe.keeps(piece)) {
          if (foe.isWhole) touch(piece.position); // it loses nothing, but it is hit
          continue;
        }
        if (piece.frozen > 0) crack(structure, piece.position);
        if (sparks-- > 0) effects.erased(piece.position, ball.velocity);
        vanish(piece);
        if (foe?.isAlive) touch(piece.position);
        isHurt = structure.kind !== 'fruit';
      }
      if (isHurt) {
        collapse(structure);
        onEat(position);
      }
    }
  }

  function markGround() {
    const { position, radius, way } = ball;
    const { x, z } = position;
    const ground = groundHeight(x, z);
    const water = waterAt(x, z);
    if (water) {
      if (position.y - waterHeight(water) > radius * 1.2 || way < ball.nextSplash) return;
      ball.nextSplash = way + SPLASH_EVERY;
      tip.set(x, waterHeight(water), z);
      world.addRings(tip, 5);
      effects.wake(tip, ball.velocity, radius);
      addRound(tip, 0.3);
    } else if (position.y - ground < radius * 1.2) {
      const wide = Math.sqrt(Math.max(0.2, radius ** 2 - (position.y - ground) ** 2 * 0.6)) * TRACK_WIDE;
      meadow.erase(position, wide);
      if (fieldFire.count > 0) fieldFire.putOut(position, wide);
      effects.track(position, ball.velocity, wide);
    }
  }

  function fly(dt) {
    const { position, velocity } = ball;
    for (let left = SPEED * dt; left > 0; left -= STEP) {
      const step = Math.min(STEP, left);
      position.addScaledVector(velocity, step / SPEED);
      ball.way += step;
      ball.radius = lerp(SMALL, BIG, smoothstep(ball.way, 0, SWELLS_FOR));
      roll();
      if (ball.way >= ball.nextErase) {
        ball.nextErase = ball.way + STEP;
        erase();
        markGround();
      }
    }
    if (ball.way >= ball.nextTold) {
      ball.nextTold = ball.way + TOLD_EVERY;
      tell(position, ball.radius);
    }
    effects.ballTrail(position, velocity, ball.radius, dt);
    if (ball.way < RANGE) return;
    effects.ballEnd(position, ball.radius);
    ball = null;
  }

  return {
    get purple() { return purple; },
    get isGrowing() { return Boolean(ball?.isGrowing); },
    get ball() { return ball; },
    letGo,

    cast() {
      if (ball) return;
      ball = { position: new THREE.Vector3(), velocity: new THREE.Vector3(), radius: 0, age: 0, way: 0, isGrowing: true, nextErase: 0, nextTold: 0, nextSplash: 0, touched: new Set() };
      hold(ball.position);
    },

    update(dt) {
      if (!ball && purple === 0) return;
      purple = clamp(purple + (ball?.isGrowing ? dt / PURPLE_IN : -dt / PURPLE_OUT) * PURPLE, 0, PURPLE);
      if (ball) {
        ball.age += dt;
        if (ball.isGrowing) {
          ball.radius = SMALL * smoothstep(ball.age, 0, GROWS_FOR) ** 0.7;
          hold(ball.position);
          if (ball.age < MELTS) circle(dt);
          else effects.ballGrows(ball.position, ball.radius, dt);
          if (ball.age >= GROWS_FOR) letGo();
        } else fly(dt);
      }
      const melted = ball?.isGrowing ? smoothstep(ball.age, MELTS * 0.8, MELTS * 1.15) : 1;
      effects.showBall(ball && { position: ball.position, radius: ball.radius * melted }, purple);
    },
  };
}

const TRACK = 200; // places
const GLOWS_FOR = 4; // seconds

// The ball, and the glow of its track on the ground: one drawing call each.
export function createBallView(scene) {
  const clock = { value: 0 };
  const strength = { value: 1 };
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), new THREE.ShaderMaterial({
    uniforms: { clock, strength },
    vertexShader: `
      varying vec3 place;
      varying float facing;
      void main() {
        place = position;
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        facing = dot(normalize(normalMatrix * normal), normalize(-seen.xyz));
        gl_Position = projectionMatrix * seen;
      }`,
    // Flat steps from a white heart to a dark rim, and dark bands that turn, drawn 12 times a second
    fragmentShader: `
      uniform float clock;
      uniform float strength;
      varying vec3 place;
      varying float facing;
      void main() {
        float drawn = floor(clock * 12.0) / 12.0;
        float angle = atan(place.z, place.x) + place.y * 2.2 + drawn * 3.5;
        float bend = sin(angle * 2.0) + 0.6 * sin(angle * 5.0 + place.y * 6.0 - drawn * 5.0) + 0.5 * sin(place.y * 9.0 + drawn * 7.0);
        float light = facing + 0.09 * bend;
        vec3 color = light > 0.93 ? vec3(1.5, 1.1, 1.5) : light > 0.72 ? vec3(1.35, 0.42, 1.5) : light > 0.36 ? vec3(0.72, 0.06, 0.95) : vec3(0.26, 0.0, 0.46);
        if (abs(bend) < 0.12 && facing < 0.85) color = vec3(0.05, 0.0, 0.12);
        if (facing < 0.2) color = vec3(1.7, 0.55, 1.8); // a bright rim, so that it is seen in the dark
        gl_FragColor = vec4(color * strength, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  ball.frustumCulled = false;
  const ground = new THREE.BufferGeometry();
  const places = new Float32Array(TRACK * 4 * 3);
  const births = new Float32Array(TRACK * 4 * 2).fill(-99); // and how far across, from -1 to 1
  ground.setAttribute('position', new THREE.BufferAttribute(places, 3));
  ground.setAttribute('born', new THREE.BufferAttribute(births, 2));
  ground.setIndex(Array.from({ length: TRACK }, (_, i) => [0, 1, 2, 1, 3, 2].map((n) => i * 4 + n)).flat());
  const track = new THREE.Mesh(ground, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { clock },
    vertexShader: `
      attribute vec2 born;
      uniform float clock;
      varying float age;
      varying float across;
      varying vec2 spot;
      void main() {
        age = (clock - born.x) / ${GLOWS_FOR.toFixed(1)};
        across = born.y;
        spot = position.xz;
        gl_Position = age < 1.0 ? projectionMatrix * viewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      varying float age;
      varying float across;
      varying vec2 spot;
      void main() {
        float jagged = sin(spot.x * 4.1 + sin(spot.y * 3.3) * 2.0) * sin(spot.y * 4.7 + sin(spot.x * 2.9) * 2.0);
        float edge = 1.0 - abs(across) + jagged * 0.22;
        float hot = edge - age * 0.95;
        if (hot < 0.0) discard;
        vec3 color = hot > 0.55 ? vec3(1.1, 0.35, 1.2) : hot > 0.2 ? vec3(0.55, 0.06, 0.8) : vec3(0.24, 0.01, 0.42);
        gl_FragColor = vec4(color * (1.0 - age) * 0.9, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  track.frustumCulled = false;
  track.renderOrder = 1;
  scene.add(ball, track);
  let next = 0;
  let last = null; // the end of the track: where, and which way was across
  let glowsUntil = -1;
  let isFirst = true;
  const side = new THREE.Vector3();

  function corner(n, { x, z }, across, wide) {
    const [px, pz] = [x + side.x * across * wide, z + side.z * across * wide];
    places.set([px, groundHeight(px, pz) + 0.12, pz], n * 3);
    births.set([clock.value, across], n * 2);
  }

  return {
    show(now, purple) {
      ball.visible = Boolean(now) && now.radius > 0.01;
      if (!ball.visible) return;
      ball.position.copy(now.position);
      ball.scale.setScalar(now.radius);
      strength.value = 1 / (1 - purple); // so it stays bright in the purple world
    },

    // One more piece of the track. Two halves, so that it follows the land.
    lay(position, velocity, wide) {
      side.set(-velocity.z, 0, velocity.x).normalize();
      const far = last ? Math.hypot(position.x - last.x, position.z - last.z) : Infinity;
      if (far < 0.9) return;
      const from = far < 3 ? last : null;
      last = { x: position.x, z: position.z, wide };
      if (!from) return;
      for (const [left, right] of [[-1, 0], [0, 1]]) {
        const n = next * 4;
        next = (next + 1) % TRACK;
        corner(n, from, left, from.wide);
        corner(n + 1, from, right, from.wide);
        corner(n + 2, last, left, wide);
        corner(n + 3, last, right, wide);
      }
      ground.attributes.position.needsUpdate = ground.attributes.born.needsUpdate = true;
      glowsUntil = clock.value + GLOWS_FOR;
    },

    update(dt) {
      clock.value += dt;
      track.visible = isFirst || clock.value < glowsUntil;
      if (isFirst) {
        ball.visible = true; // the first picture prepares both, behind the menu
        ball.scale.setScalar(0.001);
      } else if (ball.scale.x <= 0.001) ball.visible = false;
      isFirst = false;
    },
  };
}
