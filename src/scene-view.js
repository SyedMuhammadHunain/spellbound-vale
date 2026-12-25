// What is drawn only for the scene of a spell, see scenes.js: signs that lie on the land, a whirl of clouds
// in the sky, and strokes that run together. Each is one drawing call, and none while there is no scene.
import * as THREE from 'three';
import { groundHeight, waterAt, waterHeight } from './ground.js';
import { cloudHeight } from './scenes.js';

const ROUND = 72; // corners of a sign
const RINGS = 10;
const LIFT = 0.12; // metres above the land
const NEAR_FLAME = 5; // metres from the eyes
const STEEP = 0.6; // metres a sign falls at most for each metre outwards
const SIGNS = 2; // at once
const THREADS = 60; // of light, at most, when something is healed

const STILL = new THREE.Vector3();
const random = (size) => (Math.random() - 0.5) * 2 * size;
const between = (least, most) => least + Math.random() * (most - least);

// Over an edge or a hole a sign hangs like cloth, instead of falling down it in points. It never goes below the land.
// heights: ring after ring, each with the same corners and its first one again at the end. step: metres between rings
export function soften(heights, corners, step) {
  for (let n = corners; n < heights.length; n++) heights[n] = Math.max(heights[n], heights[n - corners] - step * STEEP);
  const round = corners - 1;
  for (let ring = corners; ring < heights.length; ring += corners) {
    for (let sweep = 0; sweep < 2; sweep++) {
      const now = heights.slice(ring, ring + round);
      for (let i = 0; i < round; i++) heights[ring + i] = Math.max(now[i], (now[(i + 1) % round] + now[(i + round - 1) % round]) / 2);
    }
    heights[ring + round] = heights[ring];
  }
  return heights;
}

const NOISE = `
  float dice(vec2 at) { return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 at) {
    vec2 cell = floor(at);
    vec2 t = fract(at);
    t = t * t * (3.0 - 2.0 * t);
    return mix(mix(dice(cell), dice(cell + vec2(1.0, 0.0)), t.x), mix(dice(cell + vec2(0.0, 1.0)), dice(cell + 1.0), t.x), t.y);
  }`;

// spot goes from -1 to 1 over the sign, age from 0 to 1 over its life. A color without red, green and blue is left out.
const LOOKS = {
  // A ring of fire that runs over the grass
  fire: `
    float front = 1.0 - pow(1.0 - age, 2.4);
    float jagged = noise(vec2(angle * 5.0, drawn * 0.7)) * 0.07 + noise(vec2(angle * 17.0, drawn)) * 0.04;
    float behind = front * 0.96 - away + jagged;
    float wide = 0.2 * (1.0 - age * 0.75);
    if (behind > 0.0 && behind < wide) color = behind < wide * 0.12 ? vec3(1.5, 0.75, 0.2) : behind < wide * 0.4 ? vec3(1.0, 0.24, 0.03) : vec3(0.4, 0.04, 0.01);
    if (behind > wide * 0.6 && noise(spot * 14.0 + drawn) < 0.35 + age) color = vec3(0.0);`,
  // Paths of small moons round the thing that is lifted
  moons: `
    float open = smoothstep(0.0, 0.3, age);
    float r = away / max(open, 0.01);
    float thin = 0.011;
    float line = step(abs(r - 0.95), thin * 1.6) + step(abs(r - 0.84), thin);
    float ticks = step(abs(r - 0.895), 0.03) * step(abs(fract(angle * 36.0 / 6.2832 + drawn * 0.06) - 0.5), 0.1);
    for (int i = 0; i < 3; i++) {
      float n = float(i);
      float path = 0.66 - n * 0.19;
      line += step(abs(r - path), thin * 0.8);
      for (int m = 0; m < 3; m++) {
        float at = drawn * (0.22 + n * 0.13) * (i == 1 ? -1.0 : 1.0) + float(m) * 2.0944 + n;
        float near = length(spot / max(open, 0.01) - path * vec2(cos(at), sin(at)));
        line = near < 0.075 ? step(0.05, near) + step(length(spot / max(open, 0.01) - path * vec2(cos(at), sin(at)) - vec2(0.02)), 0.026) : line;
      }
    }
    // Rays between the two outer rings and the first path, like a dial
    float ray = abs(fract(angle * 12.0 / 6.2832 - drawn * 0.02) - 0.5) * 6.2832 / 12.0 * r;
    line += step(ray, 0.012 * (0.84 - r) / 0.12) * step(0.72, r) * step(r, 0.84);
    if (line + ticks > 0.5 && noise(spot * 9.0) > (age - 0.7) / 0.3) color = r > 0.8 ? vec3(0.85, 0.3, 1.9) : vec3(1.35, 0.9, 2.1);
    else if (r < 0.95 && age < 0.75) color = vec3(0.16, 0.05, 0.36);`,
  // A wreath of leaves and flowers
  wreath: `
    float open = 1.0 - pow(1.0 - min(age * 2.6, 1.0), 3.0);
    float path = 0.8 * open;
    float turn = angle + drawn * 0.035;
    float vine = path + 0.018 * sin(turn * 10.0);
    if (away < vine) color = vec3(0.03, 0.2, 0.09) + 0.12 * step(0.5, fract(away * 6.0 - drawn * 0.12)) * vec3(0.3, 1.0, 0.4);
    if (abs(away - vine) < 0.018) color = vec3(0.35, 1.25, 0.4);
    float count = 22.0;
    float n = floor(turn * count / 6.2832);
    vec2 at = vec2((fract(turn * count / 6.2832) - 0.5) * 6.2832 / count * path, away - path);
    float side = mod(n, 2.0) < 0.5 ? 1.0 : -1.0;
    at.y *= side;
    at = vec2(at.x * 0.82 - at.y * 0.57, at.y * 0.82 + at.x * 0.57);
    float long_ = 0.2 * smoothstep(0.1, 0.35, age);
    float lens = at.y / max(long_, 0.001);
    if (lens > 0.0 && lens < 1.0 && abs(at.x) < 0.062 * sin(lens * 3.1416)) color = at.x > 0.0 ? vec3(0.3, 1.25, 0.28) : vec3(0.05, 0.6, 0.18);
    float m = floor(turn * 9.0 / 6.2832);
    vec2 middle = vec2((fract(turn * 9.0 / 6.2832) - 0.5) * 6.2832 / 9.0 * path, away - path);
    float petals = atan(middle.y, middle.x) + m;
    float bloom = smoothstep(0.2 + 0.2 * dice(vec2(m, 3.0)), 0.5, age);
    float edge = 0.15 * bloom * (0.62 + 0.38 * abs(cos(petals * 2.5)));
    float near = length(middle);
    if (near < edge) color = near < edge * 0.28 ? vec3(1.3, 0.9, 0.12) : near < edge * 0.6 ? vec3(1.22, 0.3, 0.55) : vec3(1.22, 0.75, 0.95);
    if (abs(away - path * 0.62) < 0.014 || abs(away - path * 1.22) < 0.01) color = vec3(0.45, 1.4, 0.4);
    if (noise(spot * 12.0) < (age - 0.62) / 0.38) color = vec3(0.0);`,
  // A ring of black thorns that burns round her
  brand: `
    float open = 1.0 - pow(1.0 - min(age * 3.0, 1.0), 3.0);
    float turn = angle + drawn * 0.11;
    float thorn = abs(fract(turn * 13.0 / 6.2832 + away * 1.6) - 0.5) * 2.0;
    float far = away / max(open, 0.01);
    float tongue = noise(vec2(turn * 6.0, drawn)) * 0.12;
    if (far > 0.5 && far < 0.62 + thorn * 0.36 + tongue) color = vec3(0.02, 0.0, 0.05);
    if (far > 0.5 && far < 0.56) color = vec3(0.9, 0.2, 1.8);
    if (abs(far - (0.62 + thorn * 0.36 + tongue)) < 0.025) color = vec3(0.75, 0.12, 1.5);
    if (abs(far - 0.4) < 0.012 || abs(far - 0.45) < 0.006) color = vec3(1.5, 0.5, 1.8);
    if (noise(spot * 11.0) < (age - 0.65) / 0.35) color = vec3(0.0);`,
  // One great snowflake
  flake: `
    float open = 1.0 - pow(1.0 - min(age * 2.2, 1.0), 3.0);
    float turn = abs(fract(angle / 1.0472) - 0.5) * 1.0472; // six arms, both sides alike
    vec2 at = vec2(cos(turn), sin(turn)) * away;
    float arm = 0.018 * (1.15 - away);
    float line = step(at.y, arm) * step(away, open);
    for (int i = 0; i < 6; i++) {
      float n = float(i);
      float foot = 0.16 + n * 0.135;
      float long_ = (i == 1 || i == 4 ? 0.3 : 0.17) * (1.1 - foot * 0.6) * smoothstep(foot, foot + 0.25, open);
      vec2 off = at - vec2(foot, 0.0);
      float way = dot(off, vec2(0.5, 0.866));
      line += step(0.0, way) * step(way, long_) * step(abs(dot(off, vec2(0.866, -0.5))), arm * 0.75);
    }
    line += step(abs(at.x - 0.13), 0.014) + step(abs(at.x - 0.33), 0.009) * step(at.y, 0.19);
    if (line > 0.5 && away < open && noise(spot * 10.0) > (age - 0.72) / 0.28) color = vec3(0.95, 1.6, 1.9);`,
  // Wind that runs in from all sides
  gale: `
    float arms = angle * 11.0 / 6.2832 + log(away + 0.03) * 2.1 + drawn * 0.13;
    float n = floor(arms);
    float wide = 0.075 * (0.4 + dice(vec2(n, 1.0)));
    float from = 0.5 + 0.5 * dice(vec2(mod(n, 11.0), 2.0));
    float reach = smoothstep(0.0, 0.25, age) * (1.0 - smoothstep(0.6, 1.0, age));
    if (abs(fract(arms) - 0.5) < wide * reach && away < from && away > 0.07) color = away > from * 0.6 ? vec3(0.4, 0.85, 0.8) : vec3(1.0, 1.5, 1.42);`,
};
const LOOK_NAMES = Object.keys(LOOKS);

// A round sign that follows the land
function createSign(scene) {
  const places = new Float32Array((ROUND + 1) * (RINGS + 1) * 3);
  const spots = new Float32Array((ROUND + 1) * (RINGS + 1) * 2);
  const index = [];
  const eachCorner = (visit) => {
    for (let ring = 0, n = 0; ring <= RINGS; ring++) for (let i = 0; i <= ROUND; i++, n++) {
      const angle = (i / ROUND) * Math.PI * 2;
      visit(n, (Math.cos(angle) * ring) / RINGS, (Math.sin(angle) * ring) / RINGS);
    }
  };
  eachCorner((n, x, z) => spots.set([x, z], n * 2));
  for (let ring = 0; ring < RINGS; ring++) for (let i = 0; i < ROUND; i++) {
    const a = ring * (ROUND + 1) + i;
    index.push(a, a + 1, a + ROUND + 1, a + 1, a + ROUND + 2, a + ROUND + 1);
  }
  const heights = new Float32Array(places.length / 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
  geometry.setAttribute('spot', new THREE.BufferAttribute(spots, 2));
  geometry.setIndex(index);
  const uniforms = { look: { value: 0 }, age: { value: 0 }, clock: { value: 0 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false, transparent: true, uniforms,
    // A little nearer to the eyes, so that the grass does not hide it
    vertexShader: `
      attribute vec2 spot;
      varying vec2 at;
      varying float far;
      void main() {
        at = spot;
        vec4 seen = viewMatrix * vec4(position, 1.0);
        far = -seen.z;
        seen.xyz *= 1.0 - min(1.6 / max(-seen.z, 0.1), 0.4);
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform int look;
      uniform float age;
      uniform float clock;
      varying vec2 at;
      varying float far;
      ${NOISE}
      ${LOOK_NAMES.map((name) => `vec3 ${name}(vec2 spot, float away, float angle, float drawn) {\n vec3 color = vec3(0.0);${LOOKS[name]}\n return color;\n }`).join('\n')}
      void main() {
        float away = length(at);
        if (away > 1.0 || far < 4.0 + 2.5 * noise(at * 20.0)) discard; // it never lies right before her eyes
        float angle = atan(at.y, at.x);
        float drawn = floor(clock * 12.0);
        vec3 color = vec3(0.0);
        ${LOOK_NAMES.map((name, i) => `if (look == ${i}) color = ${name}(at, away, angle, drawn);`).join('\n        ')}
        if (color.r + color.g + color.b < 0.001) discard;
        gl_FragColor = vec4(color, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  let life = 0;
  let isFirst = true;

  return {
    get isFree() { return life === 0; },
    get name() { return LOOK_NAMES[uniforms.look.value]; },
    // tilt: how much the far side is lifted, so that more of it is seen from eyes
    lay(name, { x, z }, size, seconds, tilt = 0, eyes = { x, z }) {
      const far = Math.hypot(x - eyes.x, z - eyes.z) || 1;
      const [ax, az] = [(x - eyes.x) / far, (z - eyes.z) / far];
      eachCorner((n, sx, sz) => {
        const [px, pz] = [x + sx * size, z + sz * size];
        const water = waterAt(px, pz);
        places.set([px, 0, pz], n * 3);
        heights[n] = Math.max(groundHeight(px, pz), water ? waterHeight(water) : -Infinity) + LIFT;
      });
      soften(heights, ROUND + 1, size / RINGS);
      eachCorner((n, sx, sz) => { places[n * 3 + 1] = heights[n] + (1 + sx * ax + sz * az) * size * tilt; });
      geometry.attributes.position.needsUpdate = true;
      uniforms.look.value = LOOK_NAMES.indexOf(name);
      uniforms.age.value = uniforms.clock.value = 0;
      life = seconds;
    },
    update(dt) {
      uniforms.clock.value += dt;
      if (life > 0) uniforms.age.value += dt / life;
      if (uniforms.age.value >= 1) life = 0;
      mesh.visible = isFirst || life > 0; // the first picture, behind the menu, prepares it
      isFirst = false;
    },
  };
}

// Dark clouds that turn above a place, with a bright hole in the middle
function createCloudWhirl(scene) {
  const uniforms = { age: { value: 1 }, clock: { value: 0 }, size: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms,
    vertexShader: `
      uniform float size;
      varying vec2 at;
      void main() {
        at = position.xz;
        // It hangs lower towards the middle
        gl_Position = projectionMatrix * viewMatrix * vec4(modelMatrix[3].xyz + vec3(position.x, -0.12 * (1.0 - length(position.xz)), position.z) * size, 1.0);
      }`,
    fragmentShader: `
      uniform float age;
      uniform float clock;
      varying vec2 at;
      ${NOISE}
      void main() {
        float away = length(at);
        float drawn = floor(clock * 12.0) / 12.0;
        float turn = drawn * 1.3 + 0.9 / (away + 0.25); // the middle turns fastest
        vec2 turned = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * at;
        float heaps = noise(turned * 4.5) * 0.6 + noise(turned * 11.0) * 0.4;
        float open = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.72, 1.0, age));
        if (away > open * (0.7 + 0.42 * heaps)) discard;
        float arms = sin(atan(turned.y, turned.x) * 3.0 + heaps * 3.5) * 0.5 + 0.5;
        float light = heaps * 0.55 + arms * 0.45 + 0.35 * smoothstep(0.55, 0.1, away);
        vec3 color = light > 0.88 ? vec3(0.42, 0.55, 0.85) : light > 0.62 ? vec3(0.17, 0.23, 0.45) : light > 0.4 ? vec3(0.07, 0.1, 0.22) : vec3(0.02, 0.03, 0.08);
        float hole = 0.035 + 0.06 * heaps;
        if (away < hole * 1.7) color = vec3(0.35, 0.7, 1.75);
        if (away < hole) color = vec3(1.7, 2.0, 2.4);
        gl_FragColor = vec4(color, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  let life = 0;
  let isFirst = true;

  return {
    open(point, height, size, seconds) {
      mesh.position.set(point.x, point.y + height, point.z);
      uniforms.size.value = size;
      uniforms.age.value = 0;
      life = seconds;
    },
    update(dt) {
      uniforms.clock.value += dt;
      if (life > 0) uniforms.age.value += dt / life;
      if (uniforms.age.value >= 1) life = 0;
      mesh.visible = isFirst || life > 0;
      isFirst = false;
    },
  };
}

// effects: see effects.js. eyes: where the picture is seen from
export function createSceneView(scene, effects, eyes) {
  const { strokes } = effects;
  const signs = Array.from({ length: SIGNS }, () => createSign(scene));
  const clouds = createCloudWhirl(scene);
  const place = new THREE.Vector3();
  const way = new THREE.Vector3();

  function lay(name, point, size, seconds, tilt) {
    const sign = signs.find(({ isFree }) => isFree) ?? signs[0];
    const near = Math.min(1, Math.max(0.35, Math.hypot(point.x - eyes.x, point.z - eyes.z) / 25)); // close by she sees it anyway
    sign.lay(name, point, size, seconds, tilt * near, eyes);
  }

  // Far away a sign is bigger, so that it is still a great one in her view.
  const sizeFor = (at, least, share) => Math.max(least, Math.hypot(at.x - eyes.x, at.z - eyes.z) * share);

  // Strokes from all sides that end at the point. spiral: how much they swing round it. flat: 0 for a ball, 1 for a disc
  function runTogether(kind, point, count, { far, time, size, spiral = 0, flat = 0, delay = 0 }) {
    for (let i = 0; i < count; i++) {
      way.set(random(1), random(1) * (1 - flat), random(1)).normalize();
      const reach = between(...far);
      const life = between(...time);
      place.copy(point).addScaledVector(way, reach);
      place.y = Math.max(place.y, groundHeight(place.x, place.z) + 0.3);
      way.copy(point).sub(place).divideScalar(life);
      way.add(new THREE.Vector3(-way.z, 0, way.x).multiplyScalar(spiral));
      strokes.add(kind, place, way, between(...size), life, Math.random() * delay);
    }
  }

  const DRAW = {
    fireball: {
      cast: ({ from }) => runTogether('gather', from, 34, { far: [0.8, 3.2], time: [0.1, 0.2], size: [0.012, 0.03], delay: 0.03 }),
      hit({ at }) {
        lay('fire', at, 11, 0.62);
        strokes.add('ring', at, STILL, 8.5, 0.5);
        strokes.add('burst', at, STILL, 9, 0.3);
        // Flames run over the grass in a ring, away from the place
        for (let ring = 0; ring < 5; ring++) {
          const far = 2.5 + ring * 1.9;
          for (let i = 0, count = 12 + ring * 5; i < count; i++) {
            const angle = ((i + random(0.3)) / count) * 6.28;
            place.set(at.x + Math.cos(angle) * far, 0, at.z + Math.sin(angle) * far);
            const near = Math.hypot(place.x - eyes.x, place.z - eyes.z); // before her eyes they would fill the picture
            if (near < NEAR_FLAME || waterAt(place.x, place.z)) continue;
            place.y = groundHeight(place.x, place.z);
            strokes.add('wall', place, STILL, between(0.6, 1) * Math.min(1, near / 18), between(0.22, 0.32), 0.05 + ring * 0.065);
          }
        }
      },
    },
    lightning: {
      cast({ at }) {
        const far = Math.hypot(at.x - eyes.x, at.z - eyes.z);
        clouds.open(at, cloudHeight(eyes, at), Math.max(18, far * 0.85), 0.62);
      },
    },
    telekinesis: {
      cast({ from, at }) {
        lay('moons', at, sizeFor(at, 5.5, 0.27), 0.9, 0.34);
        for (let i = 0; i < 70; i++) {
          const angle = Math.random() * 6.28;
          const far = between(1.2, 7);
          place.set(from.x + Math.cos(angle) * far, 0, from.z + Math.sin(angle) * far);
          place.y = groundHeight(place.x, place.z) + 0.05;
          strokes.add(i % 3 === 0 ? 'petal' : 'pebble', place, way.set(random(0.2), between(1.6, 4.2), random(0.2)), between(0.04, 0.12), between(0.6, 1.1), Math.random() * 0.12);
        }
        runTogether('grip', at, 16, { far: [2.5, 5], time: [0.18, 0.32], size: [0.05, 0.1], spiral: 0.6 });
      },
    },
    storm: {
      cast({ at }) {
        lay('gale', at, 17, 0.85, 0.12);
        const near = Math.max(1, Math.hypot(at.x - eyes.x, at.z - eyes.z) / 14);
        const low = at.clone().setY(at.y + 1.5);
        runTogether('gust', low, 130, { far: [9, 26], time: [0.25, 0.5], size: [0.1 * near, 0.26 * near], spiral: 0.55, flat: 0.7, delay: 0.3 });
      },
    },
    heal: {
      cast({ at }) {
        const size = sizeFor(at, 8, 0.36);
        lay('wreath', at, size, 1.05, 0.36);
        // Light rises out of the ring
        for (let i = 0; i < 44; i++) {
          const angle = ((i + random(0.4)) / 44) * 6.28;
          const far = size * 0.8 * between(0.9, 1.05);
          place.set(at.x + Math.cos(angle) * far, 0, at.z + Math.sin(angle) * far);
          place.y = groundHeight(place.x, place.z) + 0.3;
          strokes.add('beam', place, way.set(0, between(5, 15), 0), size * between(0.012, 0.026), between(0.45, 0.85), 0.1 + Math.random() * 0.4);
        }
        for (let i = 0; i < 36; i++) {
          const angle = Math.random() * 6.28;
          place.set(at.x + Math.cos(angle) * size * 0.75, 0, at.z + Math.sin(angle) * size * 0.75);
          place.y = groundHeight(place.x, place.z) + 0.2;
          strokes.add('blossom', place, way.set(random(0.5), between(1, 3.4), random(0.5)), size * between(0.03, 0.06), between(0.8, 1.5), between(0.1, 0.4));
        }
      },
    },
    ice: {
      hit: ({ at }) => lay('flake', at, sizeFor(at, 8, 0.34), 0.75, 0.22),
    },
    flame: {
      cast({ from }) {
        const low = from.clone().setY(groundHeight(from.x, from.z));
        lay('brand', low, 9, 1.1, 0.06);
        runTogether('pull', from, 46, { far: [2, 7], time: [0.12, 0.3], size: [0.03, 0.075], spiral: 0.7, delay: 0.12 });
        // Black fire stands up round her
        for (let i = 0; i < 46; i++) {
          const angle = ((i + random(0.4)) / 46) * 6.28;
          const far = between(4, 8.5);
          place.set(from.x + Math.cos(angle) * far, 0, from.z + Math.sin(angle) * far);
          place.y = groundHeight(place.x, place.z);
          effects.darkFlame(place, between(0.35, 0.8), between(0.5, 0.95), way.set(0, between(1, 3), 0), Math.random() * 0.2);
        }
      },
    },
    hole: {
      cast({ at }) {
        runTogether('pull', at, 60, { far: [6, 17], time: [0.2, 0.42], size: [0.05, 0.12], spiral: 0.45, delay: 0.1 });
        way.copy(at).sub(eyes).setLength(2.5).add(at); // behind the black sun, so that it stays black
        strokes.add('eclipse', way, STILL, 7.5, 0.5, 0.2);
        strokes.add('holeRing', at, STILL, 7, 0.5, 0.3);
      },
    },
  };

  return {
    signs,
    // As scenes.js calls it. What the short form of a spell needs, effects.js draws anyway.
    draw(spell, part, isFull, places) {
      if (places.pieces) { // rubble goes home
        const away = places.pieces.filter((p) => p.position.distanceTo(p.home.position) > 1);
        for (const p of away) if (Math.random() < THREADS / away.length) effects.thread(p.position, p.home.position);
      }
      if (isFull) DRAW[spell]?.[part]?.(places);
    },
    // dt: seconds of drawn magic
    update(dt) {
      for (const sign of signs) sign.update(dt);
      clouds.update(dt);
    },
  };
}
