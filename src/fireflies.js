// Fireflies around her on dry nights. They open a way for her, close it behind her and follow her slowly.
import * as THREE from 'three';
import { groundHeight, waterAt } from './ground.js';
import { grassAt } from './meadow.js';
import { wallDistance } from './walls.js';

export const MOST_FIREFLIES = 120;
const NEAR = [4, 26]; // metres from her, where one can appear
const FAR = 34; // further away it is taken to a new place
const GROWS = 1.8; // seconds until one is there, or gone
const LOOKS_FOR = 6; // places tried in one picture
const SPACE = 2.6; // metres that they leave free around her
const FOLLOWS = { from: 7, pace: 0.5 }; // metres, and metres per second
const WALL = 1; // metres that they keep from a wall
const FLIGHT = 8; // metres per second with which a frightened one sets off; a lone one is 4 m off in under a second
const THINKS = 0.11; // seconds until one looks again where it can fly; between this it only glides

const random = (size) => (Math.random() - 0.5) * 2 * size;
const isLiked = (x, z) => (waterAt(x, z) || grassAt(x, z) > 0.3) && wallDistance(x, z) > WALL + 2;
const isFree = (x, z) => (waterAt(x, z) || grassAt(x, z) > 0.05) && wallDistance(x, z) > WALL;

export function createFireflies() {
  const list = Array.from({ length: MOST_FIREFLIES }, (_, i) => ({
    position: new THREE.Vector3(), home: null, size: 0, luck: Math.random() * 100, fleeing: new THREE.Vector3(), light: 0, goal: new THREE.Vector3(), sinceThought: Math.random() * THINKS,
    isWanted: (i + 0.5) / MOST_FIREFLIES, // it comes when the share of the night is larger than this
  }));
  let time = 0;

  function findHome(one, feet) {
    const angle = Math.random() * 6.28;
    const away = NEAR[0] + Math.random() * (NEAR[1] - NEAR[0]);
    const [x, z] = [feet.x + Math.cos(angle) * away, feet.z + Math.sin(angle) * away];
    if (isLiked(x, z)) one.home = { x, z };
  }
  // Moves its home, but never into a wall or on to a road.
  function move({ home }, x, z) {
    if (isFree(home.x + x, home.z + z)) [home.x, home.z] = [home.x + x, home.z + z];
  }

  // Where it wants to be now. This asks much of the land, so only a few do it in each picture.
  function think(one, dt, feet) {
    const { home, fleeing, luck } = one;
    const [dx, dz] = [home.x - feet.x, home.z - feet.z];
    const far = Math.hypot(dx, dz) || 0.01;
    if (far > FOLLOWS.from) move(one, (-dx / far) * FOLLOWS.pace * dt, (-dz / far) * FOLLOWS.pace * dt);
    if (fleeing.lengthSq() > 0.01) move(one, fleeing.x * dt, fleeing.z * dt);
    fleeing.multiplyScalar(Math.exp(-dt * 0.9));

    // Slow loops around its home
    const t = time * 0.32 + luck;
    let x = home.x + Math.sin(t) * 1.5 + Math.sin(t * 2.3 + luck) * 0.5;
    let z = home.z + Math.cos(t * 0.87 + luck) * 1.5 + Math.sin(t * 2.9) * 0.5;
    const [ax, az] = [x - feet.x, z - feet.z];
    const away = Math.hypot(ax, az) || 0.01;
    const room = SPACE * Math.exp(-away / SPACE); // the nearer, the more it gives way
    [x, z] = [x + (ax / away) * room, z + (az / away) * room];
    if (!isFree(x, z)) [x, z] = [home.x, home.z];
    one.goal.set(x, groundHeight(x, z) + 1.25 + 0.75 * Math.sin(t * 1.4 + luck * 3) + 0.25 * Math.sin(t * 3.7) + Math.min(1.2, fleeing.length() * 0.25), z);
  }

  return {
    list,

    // share: how much of a firefly night it is. storm: x and z of the whirlwind, w is its strength
    update(dt, { feet, share, storm }) {
      time += dt;
      let tries = LOOKS_FOR;
      for (const one of list) {
        const { position, luck } = one;
        const isLost = one.home && Math.hypot(one.home.x - feet.x, one.home.z - feet.z) > FAR;
        const isOut = one.home && !isLost && share > one.isWanted;
        one.size = THREE.MathUtils.clamp(one.size + (isOut ? dt : -dt) / GROWS, 0, 1);
        if (one.size === 0) {
          one.home = null;
          one.fleeing.set(0, 0, 0);
          if (share > one.isWanted && tries-- > 0) findHome(one, feet);
          continue;
        }
        const { home } = one;
        if (storm.w > 0 && Math.hypot(home.x - storm.x, home.z - storm.y) < 9) this.frighten({ x: storm.x, y: position.y, z: storm.y }, 5);
        const isNew = one.light === 0;
        one.sinceThought += dt;
        if (isNew || one.sinceThought > THINKS) {
          think(one, isNew ? dt : one.sinceThought, feet);
          one.sinceThought = isNew ? Math.random() * THINKS : 0;
        }
        // It glides to where it wants to be, so that nothing jumps.
        if (isNew) position.copy(one.goal);
        else position.lerp(one.goal, 1 - Math.exp(-dt * 5));
        one.light = one.size * (0.3 + 0.7 * THREE.MathUtils.smoothstep(Math.sin(time * 0.9 + luck * 5), -0.5, 0.6)); // it glows up and fades, softly
      }
      for (const one of list) if (one.size === 0) one.light = 0;
    },

    frighten(point, radius) {
      for (const { position, fleeing, size } of list) {
        if (size === 0 || position.distanceTo(point) > radius * 2.5) continue;
        const [dx, dz] = [position.x - point.x, position.z - point.z];
        // One right in the middle of it has no way that is "away": any way will do, but just as fast.
        const way = Math.hypot(dx, dz) > 0.3 ? Math.atan2(dz, dx) : Math.random() * 6.28;
        fleeing.set(Math.cos(way) * FLIGHT + random(1), 0, Math.sin(way) * FLIGHT + random(1));
      }
    },
  };
}

export function createFireflyView(scene, { list }) {
  const places = new THREE.BufferAttribute(new Float32Array(list.length * 4), 4); // where, and how bright
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.length * 3), 3));
  geometry.setAttribute('at', places);
  const screen = { value: 1080 };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { screen },
    vertexShader: `
      attribute vec4 at;
      uniform float screen;
      varying float light;
      void main() {
        vec4 seen = viewMatrix * vec4(at.xyz, 1.0);
        light = at.w;
        gl_PointSize = clamp(screen * 0.34 / -seen.z, 9.0, 70.0);
        gl_Position = at.w < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying float light;
      void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0;
        float halo = pow(max(0.0, 1.0 - far), 2.4);
        gl_FragColor = vec4((vec3(0.62, 0.95, 0.16) * halo * 0.75 + vec3(1.9, 1.8, 0.75) * smoothstep(0.24, 0.12, far)) * light, 1.0);
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);
  let isFirst = true;
  return {
    draw() {
      points.visible = isFirst || list.some((one) => one.size > 0); // the first picture, behind the menu, prepares them
      isFirst = false;
      if (!points.visible) return;
      screen.value = globalThis.innerHeight ?? 1080;
      list.forEach(({ position: { x, y, z }, light }, i) => places.setXYZW(i, x, y, z, light));
      places.needsUpdate = true;
    },
  };
}
