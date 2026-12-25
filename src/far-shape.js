// The one who stands behind the mountains, huge and blurred. Nobody can get near her, and clouds always hide her face.
// Her shape is in far-body.js; here she lives and is painted in the colours of the sky.
import * as THREE from 'three';
import { createBody, createOrnaments, join, shardGeometry } from './far-body.js';
import { chance, noise, smooth } from './noise.js';
import { SKY_COLORS } from './sky-colors.js';
import { WONDERS } from './sky-wonders.js';

const AZIMUTH = -0.87; // radians to the left of -z; behind the highest peaks, seen from the garden and the town
export const PLACE = { way: new THREE.Vector3(Math.sin(AZIMUTH), 0, -Math.cos(AZIMUTH)), far: 1600 }; // metres
const [SIZE, SINKS] = [1.15, 0.035];
const DEPTH = 1960; // she is drawn as if so far away: behind all mountains and clouds, before the stars
// In the measure of far-body.js. MIST covers more than the face, so that it stays covered when she moves.
export const FACE = { x: 0, y: 0.366, wide: 0.055, high: 0.057, deep: 0.064 }; // from the brow to the chin
const MIST = { x: 0, y: 0.352, wide: 0.078, high: 0.08, soft: 0.14 };
const GEM = new THREE.Vector3(0, 0.462, 0.115); // before the forehead
const SHARDS = 9;
const BIRDS = 18;
const GLOWS = 0.16; // of diamond and horns while all her bosses stand
const MORE = 0.12; // for each that has fallen
export const glowOf = (fallen) => Math.min(1, GLOWS + MORE * fallen);

// How much the clouds before her hide at a place, from 0 to 1. The shader reckons the same.
export function coverAt(x, y, time) {
  const at = [x * 5 - time * 0.011, y * 9];
  const billow = 0.5 + 0.5 * (noise(...at, 430) * 0.62 + noise(at[0] * 2.3 + 9 - time * 0.006, at[1] * 2.3, 431) * 0.38);
  const bank = smooth((billow - 0.52 + 0.42 * smooth((0.22 - y) / 0.24) - 0.3 * smooth((y - 0.32) / 0.14)) / 0.12);
  const [aside, up] = [(x - MIST.x) / MIST.wide, (y - MIST.y) / MIST.high];
  const off = Math.hypot(aside, up);
  const torn = 0.5 + 0.5 * noise(x * 17 - time * 0.02, y * 30, 432); // its edge is torn, and it reaches out to the sides
  const reach = (0.08 + 1.6 * (aside / Math.max(off, 0.001)) ** 2) * (0.35 * billow + 0.65 * torn);
  return Math.max(bank, smooth((1 + MIST.soft + reach - off) / MIST.soft));
}

// How well she is seen in this weather, from 0 to 1. flash: a lightning now
export function seenIn({ rain, snow, fog, storm }, flash = 0) {
  const hidden = Math.max(rain, snow, smooth((fog - 0.2) / 0.5)) * 0.97;
  return Math.max(1 - hidden, flash * smooth(storm * 2) * 0.95);
}

// She breathes, turns her head to the player now and then, and rarely lays a hand on the mountains.
const TURN = { every: [130, 230], takes: 9, stays: 14 }; // seconds
const HAND = { every: [420, 700], takes: 8, stays: 16 };
export function createFarLife(random = Math.random) {
  const between = ([least, most]) => least + random() * (most - least);
  let time = 0;
  const plan = { turn: { from: 45, ...TURN }, hand: { from: 100, ...HAND } };
  const share = (one) => {
    const { from, takes, stays, every } = one;
    if (time > from + takes * 2 + stays) one.from = time + between(every);
    const since = time - one.from;
    return smooth(since / takes) * (1 - smooth((since - takes - stays) / takes));
  };
  return {
    rest: -0.27, // radians; she looks past the player
    turn: -0.27, nod: 0.05, breath: 0, hand: 0,
    update(dt) {
      time += dt;
      this.breath = Math.sin(time * 0.75);
      this.turn = this.rest * (1 - share(plan.turn)) + 0.03 * Math.sin(time * 0.11);
      this.nod = 0.05 + 0.02 * Math.sin(time * 0.17 + 1);
      this.hand = share(plan.hand);
    },
  };
}

export const placeFor = (camera, target) => target.copy(PLACE.way).multiplyScalar(PLACE.far).add(camera.position);

const VERTEX = `
  attribute float matter;
  attribute float loose;
  varying vec3 way;
  varying vec3 side;
  varying vec3 place;
  varying float kind;
  varying float free;
  // Drawn behind the mountains wherever she would be, or her upper parts would be cut off by the end of the world.
  vec4 farAway(vec4 seen) {
    vec4 at = projectionMatrix * seen;
    float deep = normalize(seen.xyz).z * ${DEPTH.toFixed(1)};
    at.z = (projectionMatrix[2][2] * deep + projectionMatrix[3][2]) / -deep * at.w;
    return at;
  }`;

// In a clear sky the colours behind her are smooth: her corners reckon them, which costs much less.
// Behind weather she melts into the sky as it is at each point.
const CLEAR_SKY = `
  uniform float seen;
  varying vec3 clearSky;
  const float MELTS = 0.9;`;
const PAINT = `
  ${SKY_COLORS}
  ${CLEAR_SKY}
  ${WONDERS}
  uniform vec3 shine; // the light of sun or moon
  uniform vec3 toLight;
  uniform float firm; // how clearly she stands out from the sky
  uniform float power; // of diamond and horns
  varying vec3 way;
  varying vec3 side;
  varying vec3 place;
  varying float kind;
  varying float free;
  const vec3 RED = vec3(1.0, 0.07, 0.05);
  vec3 painted(vec3 to, vec3 sky, vec3 facing) {
    float lit = dot(facing, toLight);
    float edge = 1.0 - abs(dot(facing, to));
    float day = max(high.b, 0.12);
    vec3 dark = high * 0.4 + middle * 0.06;
    vec3 tint = dark;
    float glows = 0.0;
    if (kind < 0.5) tint = dark * 0.8 + middle * 0.1;
    else if (kind < 1.5) tint = mix(dark, cloud * mix(0.42, 1.0, day), 0.8) * (0.68 + 0.32 * smoothstep(-0.3, 0.3, lit)) * (0.86 + 0.14 * smoothstep(0.45, 0.55, hills(vec2(place.x * 90.0 - place.y * 60.0, place.y * 8.0))));
    else if (kind < 2.5) tint = mix(dark, vec3(1.0, 0.62, 0.2) * day, 0.55);
    else if (kind < 3.5) { tint = RED * 0.4; glows = 0.5 + 0.5 * smoothstep(0.1, 0.8, lit + edge); }
    else if (kind < 4.5) {
      tint = dark * 0.62;
      float crack = abs(hills(vec2(free * 34.0, place.z * 60.0 + place.x * 24.0)) - 0.5);
      glows = 0.75 * smoothstep(0.07, 0.015, crack) * smoothstep(1.0, 0.75, free);
    } else if (kind < 5.5) {
      tint = dark * 0.7;
      float crack = abs(hills(place.xy * vec2(36.0, 52.0) + place.z * 20.0) - 0.5);
      glows = 0.3 * smoothstep(0.045, 0.01, crack) * smoothstep(0.35, 0.65, hills(place.xy * 11.0));
    }
    tint += shine * (kind < 2.5 && kind > 0.5 ? 0.16 : 0.09) * smoothstep(0.0, 0.14, lit);
    tint += shine * 0.75 * smoothstep(0.5, 0.78, edge) * smoothstep(-0.1, 0.45, lit); // light runs along her edges
    tint = mix(tint, vec3(0.012, 0.012, 0.03), flash.w); // black before the lightning
    tint += RED * glows * (0.25 + 2.6 * power) * (0.86 + 0.14 * sin(time * 0.75)) * (1.0 - flash.w);
    return tint;
  }`;

const FIGURE = {
  vertexShader: `${SKY_COLORS}${CLEAR_SKY}${VERTEX}
    void main() {
      place = position;
      kind = matter;
      free = loose;
      vec3 at = position;
      if (matter < 2.5) { // cloak, hair and chains sway
        float swing = loose * loose * (matter > 1.5 ? 0.009 : 0.021);
        at.x += swing * (sin(time * 0.42 + position.y * 13.0 + position.x * 5.0) + 0.5 * sin(time * 0.9 + position.x * 31.0));
        at.y += swing * 0.5 * sin(time * 0.33 + position.x * 17.0);
      }
      vec4 world = modelMatrix * vec4(at, 1.0);
      way = world.xyz - cameraPosition;
      side = mat3(modelMatrix) * normal;
      clearSky = seen < MELTS ? vec3(0.0) : skyAt(normalize(way));
      gl_Position = farAway(viewMatrix * world);
    }`,
  fragmentShader: `${PAINT}
    void main() {
      vec3 to = normalize(way);
      vec3 sky = seen < MELTS ? withWonders(to, skyAt(to)) : clearSky;
      vec3 color = painted(to, sky, normalize(side));
      float left = seen * firm * smoothstep(0.02, 0.25, to.y);
      float whole = 1.0;
      if (kind > 0.5 && kind < 1.5) whole = left *  smoothstep(1.0, 0.5, free + 0.4 * (hills(place.xy * vec2(40.0, 26.0) - vec2(time * 0.05, 0.0)) - 0.5)) * smoothstep(0.0, 0.5, seen); // hair turns into cloud
      if (kind > 2.5 && kind < 3.5) left = seen;
      gl_FragColor = whole < 1.0 ? vec4(color, whole) : vec4(mix(sky, color, left), 1.0);
    }`,
};

// The clouds before her: always over the face, over the rest now more, now less
const VEIL = {
  vertexShader: `${SKY_COLORS}${CLEAR_SKY}${VERTEX}
    void main() {
      place = position;
      vec4 world = modelMatrix * vec4(position, 1.0);
      way = world.xyz - cameraPosition;
      clearSky = seen < MELTS ? vec3(0.0) : skyAt(normalize(way));
      gl_Position = farAway(viewMatrix * world);
    }`,
  fragmentShader: `${PAINT}
    uniform sampler2D bumps;
    float bump(vec2 at, float row) { // the same soft hills as noise.js, near enough
      vec2 cell = floor(at);
      return texture2D(bumps, (cell + smoothstep(0.0, 1.0, at - cell) + 0.5 + row) / 64.0).r;
    }
    float coverAt(vec2 at, out float billow) {
      vec2 drift = vec2(at.x * 5.0 - time * 0.011, at.y * 9.0);
      billow = bump(drift, 0.0) * 0.62 + bump(vec2(drift.x * 2.3 + 9.0 - time * 0.006, drift.y * 2.3), 21.0) * 0.38;
      float bank = smoothstep(0.0, 0.12, billow - 0.52 + 0.42 * smoothstep(0.22, -0.02, at.y) - 0.3 * smoothstep(0.32, 0.46, at.y));
      vec2 aside = (at - vec2(${MIST.x.toFixed(3)}, ${MIST.y.toFixed(3)})) / vec2(${MIST.wide.toFixed(3)}, ${MIST.high.toFixed(3)});
      float off = length(aside);
      float torn = bump(vec2(at.x * 17.0 - time * 0.02, at.y * 30.0), 43.0);
      float reach = (0.08 + 1.6 * aside.x * aside.x / max(off * off, 0.0001)) * (0.35 * billow + 0.65 * torn);
      billow = mix(torn, billow, 0.6);
      return max(bank, smoothstep(0.0, ${MIST.soft.toFixed(3)}, ${(1 + MIST.soft).toFixed(3)} + reach - off));
    }
    void main() {
      float shown = smoothstep(0.78, 0.5, abs(place.x)) * smoothstep(-0.12, 0.1, place.y) * smoothstep(0.62, 0.5, place.y) * smoothstep(0.0, 0.3, seen);
      if (shown < 0.01) discard;
      float billow;
      shown *= coverAt(place.xy, billow);
      if (shown < 0.01) discard;
      vec3 to = normalize(way);
      vec3 sky = seen < MELTS ? withWonders(to, skyAt(to)) : clearSky;
      // Three clean tones, brighter towards the light
      vec2 lean = normalize(vec2(dot(toLight, vec3(${Math.cos(AZIMUTH).toFixed(3)}, 0.0, ${Math.sin(AZIMUTH).toFixed(3)})), toLight.y + 0.35)) * vec2(0.035, 0.022);
      float other;
      coverAt(place.xy + lean, other);
      float tone = smoothstep(-0.02, 0.03, billow - other) * 0.5 + smoothstep(0.07, 0.11, billow - other) * 0.5;
      vec3 white = mix(sky, cloud * mix(0.7, 1.0, max(high.b, stars * 0.6)), 0.85) + shine * 0.1 * tone;
      vec3 shade = mix(sky, mix(high * 0.6 + middle * 0.3, cloud, 0.4), 0.6);
      gl_FragColor = vec4(mix(shade, white, 0.25 + 0.75 * tone), shown * 0.985);
    }`,
};

const GLOW = { // a soft red light around the diamond
  vertexShader: `${VERTEX}
    void main() {
      place = position;
      vec4 world = modelMatrix * vec4(position, 1.0);
      gl_Position = farAway(viewMatrix * world);
    }`,
  fragmentShader: `
    uniform float seen;
    uniform float power;
    uniform float time;
    varying vec3 place;
    void main() { gl_FragColor = vec4(1.0, 0.1, 0.07, seen * (0.12 + 0.75 * power) * (0.85 + 0.15 * sin(time * 0.75)) * pow(max(0.0, 1.0 - length(place.xy) * 10.0), 2.0)); }`,
};

// Something red that lights up in the clouds behind the mountains for a moment, when one of hers has fallen
const FLARE = { rises: 1.2, stays: 1.6, fades: 3, wide: 900, high: 420, up: 0.17, far: 1500 }; // seconds, metres
export const flareAt = (age) => smooth(age / FLARE.rises) * (1 - smooth((age - FLARE.rises - FLARE.stays) / FLARE.fades));
function createFlare() {
  const uniforms = { share: { value: 0 }, clock: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(FLARE.wide, FLARE.high), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 at;
      void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float share;
      uniform float clock;
      varying vec2 at;
      void main() {
        float billow = sin(at.x * 9.0 + clock * 0.7 + sin(at.y * 7.0)) * sin(at.y * 11.0 - clock * 0.5 + at.x * 3.0);
        float glow = pow(max(0.0, 1.0 - length(at * vec2(1.0, 1.15))), 1.6) * (0.85 + 0.3 * billow);
        vec3 color = mix(vec3(0.45, 0.0, 0.02), vec3(1.7, 0.16, 0.06), glow);
        gl_FragColor = vec4(color, share * min(1.0, glow * 1.5));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6; // over the sky and all clouds; walls still hide it
  mesh.visible = false;
  return { mesh, uniforms };
}

const FLOCK = { // tiny birds that circle around the towers of her shoulders
  vertexShader: `uniform float time;${VERTEX}
    attribute vec4 own; // angle, distance, height, pace
    uniform float beat;
    void main() {
      float turn = own.x + time * own.w;
      vec3 middle = vec3(sign(own.w) * 0.235 + cos(turn) * own.y, own.z + 0.006 * sin(turn * 3.0), 0.05 + sin(turn) * own.y * 0.6);
      float wing = abs(position.x) * (0.9 * sin(time * 3.2 + own.x * 40.0) + 0.35);
      place = middle;
      vec4 world = modelMatrix * vec4(middle + vec3(position.x, position.y + wing, 0.0), 1.0);
      way = world.xyz - cameraPosition;
      gl_Position = farAway(viewMatrix * world);
    }`,
  fragmentShader: `${PAINT}
    void main() {
      gl_FragColor = vec4(mix(high * 0.25, vec3(0.012), flash.w), seen * firm);
    }`,
};

function createBumps() {
  const map = new THREE.DataTexture(Uint8Array.from({ length: 64 * 64 }, (_, i) => chance(i % 64, Math.floor(i / 64), 430) * 255), 64, 64, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function createFlock() {
  const geometry = new THREE.InstancedBufferGeometry();
  const [w, d] = [0.0058, 0.0016];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, d, 0, -w, d * 0.6, 0, 0, -d, 0, 0, d, 0, 0, -d, 0, w, d * 0.6, 0], 3));
  const luck = (i, n) => chance(i, n, 440);
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(Float32Array.from({ length: BIRDS * 4 }, (_, n) => {
    const i = Math.floor(n / 4);
    return [luck(i, 0) * 6.28, 0.05 + 0.055 * luck(i, 1), 0.3 + 0.12 * luck(i, 2), (i % 2 ? 1 : -1) * (0.09 + 0.07 * luck(i, 3))][n % 4];
  }), 4));
  geometry.instanceCount = BIRDS;
  return geometry;
}

// look: the colours of this moment, see day.js. shared: the numbers of the sky, see sky.js.
// body: { still, head }, as createBody() makes it.
export function createFarShape(scene, look, shared, body = createBody()) {
  const ornaments = createOrnaments();
  const uniforms = {
    ...shared, shine: { value: new THREE.Color() }, toLight: { value: new THREE.Vector3() }, seen: { value: 1 }, firm: { value: 0.6 }, power: { value: GLOWS }, bumps: { value: createBumps() },
  };
  const root = new THREE.Group();
  const head = new THREE.Group();
  const crown = new THREE.Group();
  const neck = 0.335; // the head turns around it
  root.rotation.y = Math.atan2(-PLACE.way.x, -PLACE.way.z);
  const material = (shaders, options) => new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...shaders, ...options });
  const figure = material(FIGURE, { side: THREE.FrontSide }); // the insides are never seen
  let order = -2.9; // between the stars and the clouds; what is nearer comes later
  const add = (parent, geometry, own = figure) => {
    const mesh = new THREE.Mesh(geometry, own);
    mesh.frustumCulled = false;
    mesh.renderOrder = order += 0.05;
    parent.add(mesh);
    return mesh;
  };
  const torso = add(root, join([body.still, ornaments.still]));
  const face = add(head, body.head.clone().translate(0, -neck, 0));
  const worn = add(head, ornaments.head.clone().translate(0, -neck, 0));
  const hand = add(root, ornaments.hand);
  add(root, createFlock(), material(FLOCK));
  const veil = add(root, new THREE.PlaneGeometry(1.6, 0.76, 24, 12).translate(0, 0.25, 0.06), material(VEIL));
  const halo = add(crown, new THREE.PlaneGeometry(0.2, 0.2), material(GLOW, { blending: THREE.AdditiveBlending }));
  const shards = Array.from({ length: SHARDS }, (_, i) => add(crown, shardGeometry(4, -0.35 + 0.5 * chance(i, 1, 421), i + 1)));
  const gem = add(crown, shardGeometry(4, 0.22, 0));
  const nearOrder = order;
  gem.scale.set(0.017, 0.031, 0.017);
  head.position.y = neck;
  const stoneAt = GEM.clone(); // the diamond
  crown.position.copy(stoneAt).setY(stoneAt.y - neck);
  head.add(crown);
  root.add(head);
  const flare = createFlare();
  let flared = Infinity;
  let flareUp = FLARE.up;
  scene.add(root, flare.mesh);

  // Another body in the same place, as createBody() makes it. gem: where her diamond is then; hasShoulders: it brings
  // its own, so that the towers of far-body.js are left away
  function setBody(made) {
    const own = createOrnaments({ towers: !made.hasShoulders });
    torso.geometry.dispose();
    torso.geometry = join([made.still, own.still]);
    face.geometry = made.head.clone().translate(0, -neck, 0);
    worn.geometry = own.head.translate(0, -neck, 0);
    if (!made.gem) return;
    stoneAt.copy(made.gem);
    crown.position.copy(stoneAt).setY(stoneAt.y - neck);
  }
  // In the game she soon wears the body one meets in the last fight; until then, or without its file, the plain one.
  if (typeof window !== 'undefined') import('./rani-far.js').then((far) => far.loadFarBody()).then(setBody).catch((why) => console.warn('the far figure keeps her plain body', why));

  const life = createFarLife();
  let time = 0;
  return {
    setBody,
    root, life, veil, halo,
    // How brightly diamond and horns glow, from 0 to 1. Each boss that falls raises it.
    get power() { return uniforms.power.value; },
    set power(value) { uniforms.power.value = THREE.MathUtils.clamp(value, 0, 1); },

    // The red light in the clouds, once
    // up: how high above the eye line, as a share of how far; higher where walls stand round her
    // size: times as wide and high, where only a part of it is seen
    flare(up = FLARE.up, size = 1) {
      flared = 0;
      flare.mesh.scale.setScalar(size);
      flareUp = up;
    },
    flareWay: (out) => out.copy(PLACE.way).setY(flareUp),
    get flareShare() { return flared === Infinity ? 0 : flareAt(flared); },

    update(dt) {
      time += dt;
      flared += dt;
      if (flared > FLARE.rises + FLARE.stays + FLARE.fades) flared = Infinity;
      flare.uniforms.share.value = this.flareShare;
      flare.uniforms.clock.value = time;
      life.update(dt);
      root.scale.setScalar(PLACE.far * SIZE);
      root.scale.x *= 1 + 0.004 * life.breath;
      root.scale.y *= 1 + 0.006 * life.breath;
      head.rotation.set(life.nod, life.turn, 0);
      hand.position.set(-0.33, 0.166 - 0.2 * (1 - life.hand), 0.1);
      hand.rotation.set(0.12, 0.2, 0.1);
      hand.visible = life.hand > 0;
      crown.position.y = stoneAt.y - neck + 0.004 * Math.sin(time * 0.6);
      gem.rotation.y = time * 0.25;
      shards.forEach((shard, i) => {
        const angle = (i / SHARDS) * Math.PI * 2 + time * 0.13;
        const out = 0.047 + 0.007 * chance(i, 2, 421);
        shard.position.set(Math.cos(angle) * out, 0.012 * Math.sin(angle * 2 + i) + Math.sin(angle) * -0.008, Math.sin(angle) * out);
        shard.rotation.set(0.25 * Math.sin(time * 0.3 + i), -angle, -0.35 * Math.cos(angle));
        const size = 0.011 + 0.007 * chance(i, 3, 421);
        shard.scale.set(size * 0.62, size * 1.35, size * 0.4);
        shard.renderOrder = nearOrder + (shard.position.z > 0 ? 0.01 : -0.01); // before or behind the diamond
      });
      uniforms.shine.value.copy(look.light).multiplyScalar(Math.min(1, look.power / 2.2) * (1 - 0.7 * look.cover));
      uniforms.toLight.value.copy(look.stars > 0.5 ? look.moon : look.sun);
      uniforms.firm.value = 0.78 + 0.14 * look.windows;
      uniforms.seen.value = seenIn(look, shared.flash.value.w);
    },
    draw(camera) {
      placeFor(camera, root.position).y -= SINKS * PLACE.far;
      root.visible = uniforms.seen.value > 0.005;
      flare.mesh.visible = flared !== Infinity;
      if (!flare.mesh.visible) return;
      flare.mesh.position.copy(PLACE.way).multiplyScalar(FLARE.far).add(camera.position);
      flare.mesh.position.y += flareUp * FLARE.far;
      flare.mesh.lookAt(camera.position);
    },
  };
}
