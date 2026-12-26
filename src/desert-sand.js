// The sand that lives: streamers that run over the ground with the wind, footprints that fade, a small dust devil now
// and then, and golden sand that flies up where her magic strikes. Three drawings in all.
//   const sand = createDesertSand({ scene, floorAt, isSand })   isSand(x, z): where there is bare sand
//   sand.update(dt, { feet, camera, night })   sand.hear(point, radius)   sand.dispose()
import * as THREE from 'three';
import { chance } from './noise.js';

const STREAMERS = 600;
const PRINTS = 40;
const GRAINS = 900; // of the dust devil and of what her magic throws up
const WIND = { x: 0.86, z: 0.51 };
const FIELD = 50; // metres round her in which the streamers run
const STEP = 0.75; // metres from one footprint to the next
const PRINT_LASTS = 14; // seconds
const { clamp, smoothstep } = THREE.MathUtils;

// A round soft dot, or points are drawn as squares
export function dot() {
  const size = 16;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const far = Math.hypot((i % size) - 7.5, Math.floor(i / size) - 7.5) / 7.5;
    data.set([255, 255, 255, Math.round(255 * Math.min(1, Math.max(0, (1 - far) * 2.5)))], i * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.needsUpdate = true;
  return map;
}

// The land never changes here, so its height is asked once for each square metre and kept: asking it thousands of
// times in each picture was far too dear.
export function remembered(floorAt) {
  const kept = new Map();
  const corner = (i, j) => {
    const key = i * 4096 + j;
    let h = kept.get(key);
    if (h === undefined) kept.set(key, h = floorAt(i, j));
    return h;
  };
  return (x, z) => {
    const [i, j] = [Math.floor(x), Math.floor(z)];
    const [a, b] = [x - i, z - j];
    return (corner(i, j) * (1 - a) + corner(i + 1, j) * a) * (1 - b) + (corner(i, j + 1) * (1 - a) + corner(i + 1, j + 1) * a) * b;
  };
}

const wrap = (v, middle, size) => middle + ((((v - middle + size / 2) % size) + size) % size) - size / 2;

export function createDesertSand({ scene, floorAt: land, isSand = () => true }) {
  const floorAt = remembered(land);
  // ---- Streamers: thin soft strokes along the wind, low over the sand, most of them where the land rises ----
  const stroke = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shade = new Float32Array(STREAMERS);
  stroke.setAttribute('shade', new THREE.InstancedBufferAttribute(shade, 1).setUsage(THREE.DynamicDrawUsage));
  const streamers = new THREE.InstancedMesh(stroke, new THREE.ShaderMaterial({
    uniforms: { tone: { value: new THREE.Color('#ffe2ae') } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float shade; varying vec2 at; varying float there; void main() { at = uv; there = shade; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 tone; varying vec2 at; varying float there;
      void main() {
        float bend = at.y - 0.5 - 0.22 * sin(at.x * 7.0);
        float light = smoothstep(0.3, 0.0, abs(bend)) * sin(at.x * 3.14159);
        gl_FragColor = vec4(tone, light * there * 0.7);
        #include <colorspace_fragment>
      }`,
  }), STREAMERS);
  const runners = Array.from({ length: STREAMERS }, (_, i) => ({ x: chance(i, 1, 91) * FIELD, z: chance(i, 2, 91) * FIELD, age: chance(i, 3, 91), lasts: 1.2 + chance(i, 4, 91) * 1.8 }));

  // ---- Footprints ----
  const printShape = new THREE.PlaneGeometry(0.19, 0.34).rotateX(-Math.PI / 2);
  const faded = new Float32Array(PRINTS);
  printShape.setAttribute('shade', new THREE.InstancedBufferAttribute(faded, 1).setUsage(THREE.DynamicDrawUsage));
  const prints = new THREE.InstancedMesh(printShape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute float shade; varying vec2 at; varying float there; void main() { at = uv; there = shade; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 at; varying float there;
      void main() {
        vec2 p = (at - 0.5) * 2.0;
        float r = length(p * vec2(1.0 + 0.35 * step(abs(p.y + 0.1), 0.18), 1.0));
        vec3 color = mix(vec3(0.3, 0.16, 0.08), vec3(1.0, 0.82, 0.52), smoothstep(0.0, -0.75, p.y));
        gl_FragColor = vec4(color, smoothstep(1.0, 0.65, r) * there * 0.6);
      }`,
  }), PRINTS);
  const ages = new Array(PRINTS).fill(PRINT_LASTS);
  let next = 0;
  const before = new THREE.Vector3(Infinity, 0, 0);

  // ---- Grains: the dust devil and the gold that her magic throws up ----
  const places = new Float32Array(GRAINS * 3).fill(-999);
  const colors = new Float32Array(GRAINS * 3);
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage));
  dust.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  const grains = new THREE.Points(dust, new THREE.PointsMaterial({ size: 0.09, map: dot(), alphaTest: 0.4, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  const flying = []; // { n, at, velocity, age, lasts }
  let free = 0;
  const DEVIL = 320; // the first grains are its
  const devil = { at: new THREE.Vector3(), age: 0, lasts: 0, waits: 6 };
  for (const mesh of [streamers, prints, grains]) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  const matrix = new THREE.Matrix4();
  const [turn, size, spot] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  const up = new THREE.Vector3(0, 1, 0);
  const tilt = new THREE.Vector3();
  const along = new THREE.Quaternion().setFromAxisAngle(up, -Math.atan2(WIND.z, WIND.x));
  const lay = new THREE.Quaternion();
  // Turned so that it lies on the slope
  function lie(x, z, lift, yaw, out) {
    const h = floorAt(x, z);
    tilt.set(h - floorAt(x + 0.6, z), 0.6, h - floorAt(x, z + 0.6)).normalize();
    out.set(x, h + lift, z);
    return lay.setFromUnitVectors(up, tilt).multiply(yaw);
  }
  const yawNow = new THREE.Quaternion();
  let clock = 0;

  function throwUp(point, count, spread, gold) {
    for (let i = 0; i < count; i++) {
      const n = DEVIL + (free++ % (GRAINS - DEVIL));
      const angle = Math.random() * Math.PI * 2;
      const out = Math.random() * spread;
      flying.push({
        n, age: 0, lasts: 0.8 + Math.random() * 0.9,
        at: new THREE.Vector3(point.x + Math.cos(angle) * out * 0.4, floorAt(point.x, point.z) + 0.1, point.z + Math.sin(angle) * out * 0.4),
        velocity: new THREE.Vector3(Math.cos(angle) * out * 2, 2 + Math.random() * 4, Math.sin(angle) * out * 2),
      });
      const bright = gold && Math.random() < 0.4;
      colors.set(bright ? [2.4, 1.6, 0.4] : [0.85, 0.55, 0.24], n * 3);
    }
    dust.attributes.color.needsUpdate = true;
  }

  return {
    streamers, prints, grains,
    hear(point, radius = 1) {
      if (!isSand(point.x, point.z) || point.y > floorAt(point.x, point.z) + 2) return;
      throwUp(point, Math.min(90, 25 + radius * 20), Math.min(3, radius + 0.5), true);
    },
    update(dt, { feet, night = false }) {
      clock += dt;
      // Streamers
      for (let i = 0; i < STREAMERS; i++) {
        const own = runners[i];
        own.age += dt / own.lasts;
        if (own.age >= 1) {
          own.age %= 1;
          own.x = feet.x + (Math.random() - 0.5) * FIELD;
          own.z = feet.z + (Math.random() - 0.5) * FIELD;
        }
        const gust = 1 + 0.7 * Math.sin(clock * 0.7 + own.x * 0.08 + own.z * 0.05);
        own.x = wrap(own.x + WIND.x * 3.4 * gust * dt, feet.x, FIELD);
        own.z = wrap(own.z + WIND.z * 3.4 * gust * dt, feet.z, FIELD);
        if (!isSand(own.x, own.z)) {
          shade[i] = 0;
          continue;
        }
        const h = floorAt(own.x, own.z);
        const rise = h - floorAt(own.x - WIND.x * 2, own.z - WIND.z * 2); // uphill: it runs over a ridge
        const crest = smoothstep(rise, 0.02, 0.2);
        const q = lie(own.x, own.z, 0.07 + crest * 0.14 * own.age, along, spot);
        matrix.compose(spot, q, size.set(1.3 + 1.6 * chance(i, 5, 91), 1, 0.16 + 0.2 * chance(i, 6, 91)));
        streamers.setMatrixAt(i, matrix);
        shade[i] = Math.sin(own.age * Math.PI) * (0.25 + 0.75 * crest) * clamp(gust - 0.2, 0, 1) * (night ? 0.45 : 1);
      }
      streamers.instanceMatrix.needsUpdate = stroke.attributes.shade.needsUpdate = true;
      // Footprints, one foot after the other
      const onGround = feet.y - floorAt(feet.x, feet.z) < 0.15 && isSand(feet.x, feet.z);
      if (!onGround) before.x = Infinity;
      else if (before.x === Infinity) before.copy(feet);
      else if (Math.hypot(feet.x - before.x, feet.z - before.z) > STEP) {
        const yaw = Math.atan2(feet.x - before.x, feet.z - before.z);
        const side = next % 2 ? 0.11 : -0.11;
        const q = lie(feet.x + Math.cos(yaw) * side, feet.z - Math.sin(yaw) * side, 0.03, yawNow.setFromAxisAngle(up, yaw), spot);
        prints.setMatrixAt(next, matrix.compose(spot, q, size.set(1, 1, 1)));
        prints.instanceMatrix.needsUpdate = true;
        ages[next] = 0;
        next = (next + 1) % PRINTS;
        before.copy(feet);
      }
      for (let i = 0; i < PRINTS; i++) {
        ages[i] = Math.min(PRINT_LASTS, ages[i] + dt);
        faded[i] = 1 - smoothstep(ages[i], PRINT_LASTS * 0.5, PRINT_LASTS);
      }
      printShape.attributes.shade.needsUpdate = true;
      // The dust devil
      devil.age += dt;
      if (devil.age > devil.lasts && (devil.waits -= dt) <= 0) {
        const angle = Math.random() * Math.PI * 2;
        devil.at.set(feet.x + Math.cos(angle) * 17, 0, feet.z + Math.sin(angle) * 17);
        if (isSand(devil.at.x, devil.at.z)) Object.assign(devil, { age: 0, lasts: 9, waits: 9 + Math.random() * 14 });
      }
      const grown = devil.age < devil.lasts ? smoothstep(devil.age, 0, 1.5) * (1 - smoothstep(devil.age, devil.lasts - 2, devil.lasts)) : 0;
      if (grown > 0) {
        devil.at.x += WIND.x * dt * 1.1;
        devil.at.z += WIND.z * dt * 1.1;
      }
      const floor = floorAt(devil.at.x, devil.at.z);
      for (let i = 0; i < DEVIL; i++) {
        const t = (chance(i, 1, 92) + clock * (0.22 + 0.2 * chance(i, 2, 92))) % 1;
        const angle = chance(i, 3, 92) * 6.28 + clock * (7 - t * 3);
        const r = (0.25 + t * t * 1.5) * (0.7 + 0.5 * chance(i, 4, 92));
        const there = grown > chance(i, 5, 92);
        places[i * 3] = devil.at.x + Math.cos(angle) * r + Math.sin(t * 4 + clock) * t * 0.6;
        places[i * 3 + 1] = there ? floor + t * 5.5 * grown : -999;
        places[i * 3 + 2] = devil.at.z + Math.sin(angle) * r;
        colors.set([0.82 - t * 0.1, 0.55, 0.27], i * 3);
      }
      // What her magic threw up
      for (let i = flying.length - 1; i >= 0; i--) {
        const own = flying[i];
        own.age += dt;
        own.velocity.y -= 9 * dt;
        own.velocity.multiplyScalar(Math.exp(-dt * 1.2));
        own.at.addScaledVector(own.velocity, dt);
        const isDone = own.age > own.lasts;
        places.set(isDone ? [0, -999, 0] : [own.at.x, own.at.y, own.at.z], own.n * 3);
        if (isDone) flying.splice(i, 1);
      }
      dust.attributes.position.needsUpdate = dust.attributes.color.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [streamers, prints, grains]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
