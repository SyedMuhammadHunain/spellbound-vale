// Her hat, robe, cape, sleeves and long hair, and how they swing.
// Each one is a tube of rings. The first rings sit on her body, the others hang from them in chains.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { createBag, createBow, createCharm, createEarring } from './girl-things.js';
import { createHair, HAIR } from './girl-hair.js';
import { fitCloth, fitHead, girth, placeOn, SIZE } from './proportions.js';
import { gustPower, WIND_WAY } from './storm.js';
import { createSwing } from './swing.js';

const STEP = 1 / 60;
const MOST_STEPS = 4; // for one picture, on a slow computer
const GRAVITY = 9.8;
const DAMPING = 0.93; // speed that is left after each step
const CARRIED = 0.86; // how much the air around her goes along with her
const RISE = 0.12; // the share of a push from below that lifts her robe
const LINING = 0.6; // where in the robe the lining is, from belt to hem
const SLIP_MOST = 2.8; // metres per second that the air holds her clothes back, however fast she is
const SLIP_ROBE = 0.2; // and her robe, once it is gathered around her legs
const JUMP = 3; // metres in one picture; more is not flying but a jump to another place
const WIND = 1.6;
const STORM_WIND = 22;
const FLOOR_GAP = 0.02;
const NEIGHBOUR = 0.9;
const SIDEWAYS = 0.15;
const TOES = 1.5; // her boots go on in front of the last bone, in lengths of that bone
const SOFT = 0.4; // how much a piece of the robe hangs like the pieces beside it

export const ROBE_COLOR = '#5a34a2';
const FOLD_COLOR = '#4e2c90';
const SKIRT_COLOR = '#c9b0f0';
export const GOLD = '#ffbe4a';
const INSIDE = new THREE.Color('#8a68c8');
const SASH_COLOR = '#f0dfae';
const SASH = [{ from: 0.25, to: 0.3, end: 0.5 }, { from: 0.31, to: 0.36, end: 0.36 }]; // its two ends: from the front to the back, and how far down
const SASH_COLUMNS = [5, 8]; // of the robe
const LEATHER = '#4a2f1d';

const { lerp, clamp } = THREE.MathUtils;

// How strong the storm is at a place, from 0 to 1
export const stormAt = ({ x, z }, { storm }) => Math.max(storm.w * Math.exp(-((x - storm.x) ** 2 + (z - storm.y) ** 2) / 300), 0.6 * storm.z ** 2);

// Which way the air pushes at a place. wind is as world.js has it.
export function windAt(place, { time, storm }, push) {
  const gust = 0.6 + 0.4 * Math.sin(time * 1.7 + place.x * 0.3);
  push.set(Math.sin(time * 0.31), 0, Math.cos(time * 0.23)).multiplyScalar(WIND * gust);
  const dx = place.x - storm.x;
  const dz = place.z - storm.y;
  const distance = Math.hypot(dx, dz) + 0.001;
  const pull = storm.w * STORM_WIND * Math.exp(-(distance ** 2) / 300) * (1 + 0.4 * Math.sin(time * 9));
  push.x += (-dz / distance) * pull;
  push.z += (dx / distance) * pull;
  const blows = STORM_WIND * 0.45 * gustPower(storm.z, time);
  push.x += WIND_WAY.x * blows;
  push.z += WIND_WAY.z * blows;
  return push;
}

// A painted cloth. draw(u, t) gives the colour: u goes from 0 at the front to 1 at the back, the
// same on both sides of her, and t from the first ring to the last. Seen from inside it is lighter.
function paint(draw, { wide = 96, high = 192, inside = 0.55, insideColor = INSIDE, isTurned = false, emissive = '#000000' } = {}) {
  const pixels = new Uint8Array(wide * high * 4);
  const color = new THREE.Color();
  const known = {};
  const read = (name) => (known[name] ??= new THREE.Color(name));
  for (let i = 0; i < wide * high; i++) {
    // The middle of nine looks at the pattern, so that its edges are smooth
    color.setRGB(0, 0, 0);
    for (let k = 0; k < 9; k++) {
      const u = ((i % wide) + (k % 3) / 3 + 0.17) / wide;
      const t = (Math.floor(i / wide) + Math.floor(k / 3) / 3 + 0.17) / high;
      color.add(read(draw(u, t)));
    }
    const { r, g, b } = color.multiplyScalar(1 / 9).convertLinearToSRGB();
    pixels.set([r * 255, g * 255, b * 255, 255], i * 4);
  }
  const map = new THREE.DataTexture(pixels, wide, high);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const cloth = createPaint({ map, side: THREE.DoubleSide, emissive });
  cloth.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      if (${isTurned ? '' : '!'}gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${insideColor.toArray().map((c) => c.toFixed(3))}), ${inside.toFixed(2)});`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.35, 0.7, diffuseColor.r - diffuseColor.b) * 0.45; // gold stays gold in the shade`);
  };
  cloth.customProgramCacheKey = () => `cloth ${inside} ${insideColor.getHexString()} ${isTurned}`;
  return cloth;
}

// A golden edge at the end, and above it a thin line with a row of stars between them.
// around: how many stars from the front to the back. size: how high the row is.
function goldAt(u, t, { edge, around = 0, size = 0 }) {
  if (t > 1 - edge) return true;
  if (!around) return false;
  const from = 1 - edge - size;
  if (t > from - edge * 0.3 && t < from) return true; // the thin line
  const across = Math.abs(((u * around) % 1) - 0.5) * 2;
  const up = Math.abs((t - from) / size - 0.5) * 2;
  return t > from && Math.sqrt(across) + Math.sqrt(up) < 0.93; // a star with four points
}
const trimmed = (gold, options) => () => paint((u, t) => (goldAt(u, t, gold) ? GOLD : ROBE_COLOR), options);

// The robe is open at the front over a lighter skirt, with a golden border.
function drawRobe(u, t) {
  // The border goes along the threads, so its edge has no steps. The robe itself makes the skirt wider below.
  if (u < 0.1) return t > 0.965 ? GOLD : SKIRT_COLOR;
  if (u < 0.12) return GOLD;
  if (goldAt(u, t, { edge: 0.04, around: 9, size: 0.1 })) return GOLD;
  return Math.cos(u * Math.PI * 10) < -0.55 && t > 0.15 ? FOLD_COLOR : ROBE_COLOR; // darker deep in the folds
}

// How wet she is and how much snow lies on her, both from 0 to 1. It comes and goes slowly.
const SOAKED_IN = 25; // seconds of rain
const SOAKED_IN_FALL = 1.5; // under the waterfall
const DRY_IN = 45;
const WHITE_IN = 40; // seconds of snow
const MELTED_IN = 20;
const SHAKEN_OFF = 0.045; // for each metre she runs

const BLOWN = { cape: 1, hat: 1, hair: 0.3 }; // what flies with a spell, and how much; the robe never does
const NOT_BLOWN = new THREE.Vector3();
const BLOW = 45; // metres per second, each second
const SNOWY = ['hat', 'cape'];

export function createDamp() {
  const wet = { value: 0 };
  const white = { value: 0 };
  return {
    get wet() { return wet.value; },
    get white() { return white.value; },
    // rain, snow: how much falls on her. speed: metres per second
    update(dt, { rain, snow, speed, isInFall = false }) {
      const soaks = isInFall ? 1 / SOAKED_IN_FALL : rain > 0 ? rain / SOAKED_IN : -1 / DRY_IN;
      wet.value = clamp(wet.value + soaks * dt, 0, 1);
      const shaken = Math.max(0, speed - 4) * SHAKEN_OFF;
      const melts = isInFall ? 5 : rain > 0 ? 0.5 : snow > 0 ? 0 : 1 / MELTED_IN;
      white.value = clamp(white.value + (snow / WHITE_IN - shaken - melts) * dt, 0, 1);
    },
    // Lets a material of her clothes show it. Snow stays only on her hat and shoulders.
    show(material, holdsSnow = false) {
      const before = material.onBeforeCompile;
      material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer);
        Object.assign(shader.uniforms, { herWet: wet, herWhite: white });
        shader.fragmentShader = `uniform float herWet;\nuniform float herWhite;\n${shader.fragmentShader}`.replace('#include <lights_toon_fragment>', `
          float upward = (vec4(normal, 0.0) * viewMatrix).y;
          float soaked = smoothstep(0.0, 0.7, herWet * 1.7 - 0.5 + 0.5 * upward);
          diffuseColor.rgb *= 1.0 - 0.42 * soaked;
          ${holdsSnow ? `float snowed = smoothstep(0.0, 0.14, upward - 1.02 + herWhite * 0.62) * step(0.01, herWhite);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.98), snowed);` : ''}
          #include <lights_toon_fragment>`);
      };
      const own = material.customProgramCacheKey();
      material.customProgramCacheKey = () => `${own} damp ${holdsSnow}`;
    },
  };
}

// The shapes, for a girl with stretched arms who looks along z. t goes from the first ring to
// the last, angle once around it. A stiff end hardly swings.
const oval = (x, y, z, wide, deep, angle) => [x + Math.sin(angle) * wide, y, z + Math.cos(angle) * deep];

const HAT_BACK = 0.3; // the hat sits on the back of her head, so that her face is seen
const HAT = [ // height, radius, how far back
  [1.685, 0.285, 0], [1.71, 0.21, 0], [1.722, 0.14, 0], [1.8, 0.118, -0.01], [1.89, 0.092, -0.025], [1.98, 0.068, -0.05],
  [2.06, 0.047, -0.09], [2.115, 0.032, -0.145], [2.135, 0.018, -0.205], [2.12, 0.004, -0.26],
];

// The middle of the brim, its right edge and its front edge
export const BRIM = [[0, 0], [-1, 0], [0, 1.1]].map(([x, z]) => {
  const ahead = z * HAT[0][1] - 0.02;
  return [x * HAT[0][1], HAT[0][0] + 0.012 + ahead * HAT_BACK, ahead];
});

// A golden band, and stars on the point of the hat. One of them is at the back, where the player sees it.
const HAT_BAND = [0.232, 0.318];
const HAT_STARS = [[1, 0.5, 1], [0.55, 0.42, 0.7], [0.25, 0.55, 0.75], [0.75, 0.62, 0.55], [0, 0.44, 0.7]]; // where, and how large
function drawHat(u, t) {
  if (t > HAT_BAND[0] && t < HAT_BAND[1]) return GOLD;
  if (t < 0.02) return GOLD; // the edge of the brim
  for (const [at, high, size] of HAT_STARS) {
    const across = Math.abs(u - at) / (0.17 * size * (0.7 + t)); // the point gets narrow above
    const up = Math.abs(t - high) / (0.062 * size);
    if (Math.sqrt(across) + Math.sqrt(up) < 1) return GOLD;
  }
  return ROBE_COLOR;
}

// Her hair becomes one thick plait with a ribbon.
const PLAIT = { from: 0.24, ribbon: 0.87, turns: 5 };
function plaitShape(t, angle) {
  const plait = THREE.MathUtils.smoothstep(t, PLAIT.from - 0.12, PLAIT.from + 0.03);
  const along = clamp((t - PLAIT.from) / (PLAIT.ribbon - PLAIT.from), 0, 1);
  const lump = Math.abs(Math.sin(along * PLAIT.turns * Math.PI));
  let wide = lerp(0.15, lerp(0.078, 0.052, along) * (0.66 + 0.46 * lump), plait);
  let deep = lerp(0.06, wide * 0.85, plait);
  const end = (t - PLAIT.ribbon) / (1 - PLAIT.ribbon);
  if (end > -0.15) wide = deep = end < 0.15 ? 0.024 : 0.052 * Math.sin(Math.PI * (0.25 + 0.67 * end)); // a tuft like a brush
  const zigzag = plait * (end < 0 ? 0.012 * Math.sin(along * PLAIT.turns * Math.PI) : 0);
  const [, top, back] = placeOn('Head', [0, 1.66, -0.12]);
  const [, low] = placeOn('spine_01', [0, 1.19, 0]);
  return [(Math.sin(angle) * wide + zigzag) * SIZE, lerp(top, low, t), back - 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + Math.cos(angle) * deep * SIZE];
}
function drawPlait(u, t) {
  if (Math.abs(t - PLAIT.ribbon) < 0.03) return '#e7a9d6';
  const along = clamp((t - PLAIT.from) / (PLAIT.ribbon - PLAIT.from), 0, 1);
  const strand = t < PLAIT.from || t > PLAIT.ribbon ? Math.cos(u * 25) : Math.cos(u * 19 + along * PLAIT.turns * Math.PI * 2);
  return strand > 0.6 ? HAIR.light : strand < -0.75 ? HAIR.dark : HAIR.color;
}

const sleeve = (side) => ({
  bone: `lowerarm_${side}`,
  up: [side === 'l' ? -1 : 1, 0, 0],
  rows: 10,
  columns: 20,
  chains: 10,
  stiff: 0.12,
  material: trimmed({ edge: 0.1 }, { inside: 0 }),
  avoid: [['lowerarm', 'hand', 0.05]].map(([a, b, r]) => [`${a}_${side}`, `${b}_${side}`, r]),
  shape(t, angle) {
    // Full like a small balloon, and gathered at her wrist
    const radius = lerp(0.066, 0.056, t) + 0.062 * Math.sin(Math.PI * Math.min(1, t / 0.9) ** 1.7);
    const way = side === 'l' ? 1 : -1; // both sleeves have their right side out
    return [way * lerp(0.35, 0.625, t), 1.42 + way * Math.sin(angle) * radius, -0.055 + Math.cos(angle) * radius];
  },
});

// up: from the last ring to the first, while she stands with stretched arms.
// over: 0 is cloth around a leg or an arm, which pushes it straight outwards; 1 is cloth that lies over her arms.
// isLoose: it only hangs next to her, not around her.
const PARTS = {
  robe: {
    bone: 'pelvis',
    rows: 11,
    columns: 40,
    chains: 20,
    stiff: 0.035,
    isLong: true, // it hangs around her legs: closed at the inside, and gathered in the air
    material: () => paint(drawRobe),
    avoid: ['l', 'r'].flatMap((side) => [
      [`thigh_${side}`, `calf_${side}`, 0.15], [`calf_${side}`, `foot_${side}`, 0.16], [`foot_${side}`, `ball_${side}`, 0.1, TOES],
    ]),
    shape(t, angle) {
      const fold = 1 + 0.11 * t * Math.cos(angle * 10);
      const open = t ** 0.6;
      return oval(0, lerp(1.09, 0.13, t), -0.02, lerp(0.158, 0.43, open) * fold, lerp(0.132, 0.41, open) * fold, angle);
    },
  },
  cape: {
    bone: 'spine_03',
    over: 1,
    rows: 7,
    columns: 32,
    chains: 16,
    stiff: 0.1,
    isRound: true,
    material: trimmed({ edge: 0.07, around: 8, size: 0.22 }, { inside: 0 }),
    avoid: [
      ['upperarm_l', 'upperarm_r', 0.065], ['spine_02', 'spine_03', 0.16],
      ['upperarm_l', 'lowerarm_l', 0.083], ['upperarm_r', 'lowerarm_r', 0.083],
    ],
    shape(t, angle) {
      const open = Math.sin((t * Math.PI) / 2);
      const fold = 1 + 0.07 * t * Math.cos(angle * 8);
      return oval(0, lerp(1.54, 1.2, t), lerp(-0.045, -0.02, t), lerp(0.085, 0.31, open) * fold, lerp(0.085, 0.19, open) * fold, angle);
    },
  },
  hat: {
    bone: 'Head',
    isLoose: true,
    rows: HAT.length,
    columns: 28,
    chains: 1,
    pinned: 4,
    stiff: 0.035,
    material: () => paint(drawHat, { wide: 160, high: 256, inside: 1, insideColor: new THREE.Color('#43277f'), isTurned: true }),
    avoid: [],
    shape(t, angle) {
      const [height, radius, back] = HAT[Math.round(t * (HAT.length - 1))];
      const wave = radius > 0.2 ? 0.018 * Math.cos(angle * 2 + 0.6) : 0;
      const [x, y, z] = oval(0, height + wave, back - 0.02, radius, radius * 1.1, angle);
      return [x, y + 0.012 + z * HAT_BACK, z - (y - 1.7) * HAT_BACK];
    },
  },
  hair: {
    bone: 'Head',
    isLoose: true,
    rows: 27,
    columns: 14,
    chains: 1,
    stiff: 0.022,
    isFitted: true,
    material: () => paint(drawPlait, { inside: 0, emissive: '#4a2410' }),
    avoid: [['upperarm_l', 'upperarm_r', 0.17], ['spine_01', 'spine_03', 0.21]],
    shape: plaitShape,
  },
  sleeve_l: sleeve('l'),
  sleeve_r: sleeve('r'),
};

function createTube(name, part, bones, bind) {
  const { rows, columns, chains, pinned = 1, stiff, avoid, isLong, isLoose, isFitted, isRound, over = 0, up = [0, 1, 0] } = part;
  const bone = bones[part.bone];
  const shape = (t, angle) => (isFitted ? part.shape(t, angle) : fitCloth(name, part.shape(t, angle)));
  const corner = (row, column) => new THREE.Vector3(...shape(row / (rows - 1), (column / columns) * Math.PI * 2));
  const rest = []; // the corners, seen from the bone
  const hung = []; // the chains, seen from the bone
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) rest.push(corner(row, column).applyMatrix4(bind.get(bone)));
    for (let chain = 0; chain < chains; chain++) {
      const point = new THREE.Vector3();
      if (chains > 1) point.copy(rest[row * columns + (chain * columns) / chains]);
      else for (let column = 0; column < columns; column++) point.addScaledVector(rest[row * columns + column], 1 / columns);
      hung.push(point);
    }
  }
  const lengths = hung.map((point, i) => (i < chains ? 0 : point.distanceTo(hung[i - chains])));
  const make = () => hung.map(() => new THREE.Vector3());
  const [target, wanted, now, before, offset] = [make(), make(), make(), make(), make()];

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(rest.length * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  const normals = new Float32Array(rest.length * 3);
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(rest.flatMap((_, i) => [1 - Math.abs(1 - (2 * (i % columns)) / columns), Math.floor(i / columns) / (rows - 1)]), 2));
  const index = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns; column++) {
      const [a, b] = [row * columns + column, row * columns + ((column + 1) % columns)];
      index.push(a, a + columns, b, b, a + columns, b + columns);
    }
  }
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, part.material());
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // The two ends of her sash lie on the robe: the same corners, drawn a little further out.
  let sash = null;
  if (isLong) {
    const ends = geometry.clone();
    for (const name of ['position', 'normal']) ends.setAttribute(name, geometry.attributes[name]);
    ends.setIndex(index.filter((_, i) => {
      const column = Math.floor(i / 6) % columns;
      return column >= SASH_COLUMNS[0] && column < SASH_COLUMNS[1];
    }));
    const material = createPaint({ color: SASH_COLOR, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `varying vec2 onRobe;\n${shader.vertexShader}`
        .replace('#include <begin_vertex>', 'onRobe = uv;\nvec3 transformed = position + normalize(normal) * 0.014;');
      // Two ribbons with pointed ends
      const ends = SASH.map(({ from, to, end }) => `(onRobe.x > ${from.toFixed(3)} && onRobe.x < ${to.toFixed(3)} && onRobe.y < ${end.toFixed(3)} - abs(onRobe.x - ${((from + to) / 2).toFixed(3)}) * 1.6)`);
      shader.fragmentShader = `varying vec2 onRobe;\n${shader.fragmentShader}`
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (!(${ends.join(' || ')})) discard;`);
    };
    material.customProgramCacheKey = () => 'sash';
    sash = new THREE.Mesh(ends, material);
    sash.name = 'sash';
    sash.castShadow = sash.receiveShadow = true;
    sash.frustumCulled = false;
  }

  // A piece of cloth across the inside of the robe, so that nobody can look up into it
  let lining = null;
  if (isLong) {
    const inside = new THREE.BufferGeometry();
    inside.setAttribute('position', new THREE.BufferAttribute(new Float32Array((columns + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    inside.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((columns + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    inside.setIndex(Array.from({ length: columns }, (_, i) => [columns, i, (i + 1) % columns]).flat());
    lining = new THREE.Mesh(inside, createPaint({ color: ROBE_COLOR, side: THREE.DoubleSide }));
    lining.name = 'lining';
    lining.frustumCulled = false;
  }
  function drawLining() {
    const { position, normal } = lining.geometry.attributes;
    const from = Math.round((rows - 1) * LINING) * columns;
    side.set(0, 0, 0);
    for (let i = 0; i < columns; i++) {
      position.copyAt(i, geometry.attributes.position, from + i);
      side.addScaledVector(move.fromBufferAttribute(position, i), 1 / columns);
    }
    position.setXYZ(columns, side.x, side.y, side.z);
    for (let i = 0; i <= columns; i++) normal.setXYZ(i, -axis.x, -axis.y, -axis.z);
    position.needsUpdate = normal.needsUpdate = true;
  }

  const place = new THREE.Vector3();
  const lastPlace = new THREE.Vector3();
  const facing = new THREE.Quaternion();
  const lastFacing = new THREE.Quaternion();
  const move = new THREE.Vector3();
  const outward = new THREE.Vector3();
  const axis = new THREE.Vector3(); // along her body: straight up while she stands
  const boneAxis = new THREE.Vector3(...up).transformDirection(bind.get(bone));
  const fromAxis = (to, point) => to.subVectors(point, place).addScaledVector(axis, -to.dot(axis));
  const side = new THREE.Vector3();
  // Which way the cloth gives way at a point
  const findOutward = (point) => fromAxis(outward, point).normalize().addScaledVector(axis, over).normalize();
  const toLine = ([from, to, radius, longer = 1]) => ({ from: bones[from], to: bones[to], radius: radius * SIZE, longer, line: new THREE.Line3() });
  const lines = avoid.map(toLine);
  const reaches = new Float32Array(chains);
  let isNew = true;

  // Moves a point outwards until the leg is behind it, also if the leg went through in one step.
  function keepOutside(point, { start, end }, radius) {
    side.subVectors(end, start);
    side.addScaledVector(outward, -side.dot(outward));
    move.subVectors(point, start);
    const nearest = clamp(move.dot(side) / (side.lengthSq() + 1e-9), 0, 1);
    for (const share of [0, nearest, 1]) {
      move.lerpVectors(start, end, share).sub(point);
      const ahead = move.dot(outward);
      const beside = move.lengthSq() - ahead * ahead;
      if (beside < radius * radius) point.addScaledVector(outward, Math.max(0, ahead + Math.sqrt(radius * radius - beside)));
    }
  }

  // Cloth has no spikes and no gaps: where one chain is pushed out, its neighbours come along.
  function smooth(row, gathered) {
    const reach = (chain) => {
      const i = row * chains + chain;
      return move.subVectors(now[i], place).dot(fromAxis(side, target[i]).normalize());
    };
    for (let sweep = 0; sweep < 2; sweep++) {
      for (let chain = 0; chain < chains; chain++) {
        const i = row * chains + chain;
        const next = row * chains + ((chain + 1) % chains);
        const last = row * chains + ((chain + chains - 1) % chains);
        move.subVectors(now[next], target[next]).add(side.subVectors(now[last], target[last])).multiplyScalar(0.5);
        move.add(target[i]).sub(now[i]).multiplyScalar(SOFT * (1 - 0.6 * gathered));
        now[i].add(move);
        before[i].add(move);
      }
    }
    for (let chain = 0; chain < chains; chain++) reaches[chain] = reach(chain);
    for (let sweep = 0; sweep < 3; sweep++) {
      for (let chain = 0; chain < chains; chain++) {
        const next = Math.max(reaches[(chain + 1) % chains], reaches[(chain + chains - 1) % chains]);
        reaches[chain] = Math.max(reaches[chain], next * NEIGHBOUR);
      }
    }
    for (let chain = 0; chain < chains; chain++) {
      const point = now[row * chains + chain];
      const missing = reaches[chain] - reach(chain); // this also sets side
      point.addScaledVector(side, missing);
      move.subVectors(point, target[row * chains + chain]);
      move.addScaledVector(side, -move.dot(side)).addScaledVector(axis, -move.dot(axis));
      point.addScaledVector(move, -SIDEWAYS); // and it does not twist around her
    }
  }

  // The cloth between two corners goes straight, so a knee could come through there although no
  // corner touches it. Its middle is kept outside too, and takes both corners along.
  const middle = new THREE.Vector3();
  const pushed = new THREE.Vector3();
  function coverBetween(first, second) {
    middle.addVectors(now[first], now[second]).multiplyScalar(0.5);
    findOutward(pushed.addVectors(target[first], target[second]).multiplyScalar(0.5));
    pushed.copy(middle);
    for (const { line, radius } of lines) keepOutside(pushed, line, radius);
    pushed.sub(middle);
    if (pushed.lengthSq() < 1e-8) return;
    if (first >= pinned * chains) now[first].add(pushed);
    now[second].add(pushed);
  }
  function cover() {
    for (let i = pinned * chains; i < now.length; i++) offset[i].subVectors(now[i], before[i]);
    for (let i = pinned * chains; i < now.length; i++) {
      findOutward(target[i]);
      for (const { line, radius } of lines) keepOutside(now[i], line, radius);
      coverBetween(i - chains, i);
      const next = (i + 1) % chains === 0 ? i + 1 - chains : i + 1;
      coverBetween(i, next);
    }
    // A leg moves the cloth, but does not throw it.
    for (let i = pinned * chains; i < now.length; i++) before[i].subVectors(now[i], offset[i]);
  }

  function keepAbove(point, floor) {
    point.y = Math.max(point.y, floor.height + (point.x - floor.x) * floor.slopeX + (point.z - floor.z) * floor.slopeZ + FLOOR_GAP);
  }

  function step(push, floor, gathered, isLast) {
    for (let i = pinned * chains; i < now.length; i++) {
      const point = now[i];
      const t = Math.floor(i / chains) / (rows - 1);
      move.subVectors(point, before[i]).multiplyScalar(DAMPING);
      before[i].copy(point);
      point.add(move).addScaledVector(push, STEP * STEP * t);
      point.y -= GRAVITY * STEP * STEP * t;
      point.lerp(wanted[i], lerp(0.35, stiff + gathered * 0.12, Math.sqrt(t)));
      const above = now[i - chains];
      move.subVectors(point, above).setLength(lengths[i]);
      point.addVectors(above, move);
      if (!isLoose) findOutward(target[i]);
      for (const { line, radius } of lines) {
        if (!isLoose) {
          keepOutside(point, line, radius);
          continue;
        }
        line.closestPointToPoint(point, true, move);
        const distance = move.distanceTo(point);
        if (distance < radius && distance > 1e-5) point.sub(move).multiplyScalar(radius / distance).add(move);
      }
      keepAbove(point, floor);
    }
    if (isLoose) return;
    for (let row = pinned; row < rows; row++) smooth(row, gathered);
    if (isLast) for (let sweep = 0; sweep < 2; sweep++) cover();
    for (let i = pinned * chains; i < now.length; i++) keepAbove(now[i], floor); // a leg can push it down again
  }

  // Round cloth has no corners: each chain goes a little to where its neighbours are.
  const kept = make();
  function roundOff() {
    for (let sweep = 0; sweep < 2; sweep++) {
      offset.forEach((point, i) => kept[i].copy(point));
      for (let i = pinned * chains; i < kept.length; i++) {
        const first = i - (i % chains);
        offset[i].lerp(move.addVectors(kept[first + ((i + 1) % chains)], kept[first + ((i + chains - 1) % chains)]).multiplyScalar(0.5), 0.5);
      }
    }
  }

  // Puts the corners around the chains. Written with plain numbers, because it is done for
  // hundreds of corners in every picture.
  function draw() {
    const m = bone.matrixWorld.elements;
    for (let row = 0, i = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++, i++) {
        const along = (column * chains) / columns;
        const chain = Math.floor(along);
        const share = along - chain;
        const a = offset[row * chains + chain];
        const b = offset[row * chains + ((chain + 1) % chains)];
        const { x, y, z } = rest[i];
        positions[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12] + a.x + (b.x - a.x) * share;
        positions[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13] + a.y + (b.y - a.y) * share;
        positions[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14] + a.z + (b.z - a.z) * share;
      }
    }
    // Which way each corner faces: across the lines to its neighbours. Three.js makes it length 1.
    const p = positions;
    for (let row = 0, i = 0; row < rows; row++) {
      const up = (row > 0 ? -columns : 0) * 3;
      const down = (row < rows - 1 ? columns : 0) * 3;
      for (let column = 0; column < columns; column++, i += 3) {
        const next = (column === columns - 1 ? 1 - columns : 1) * 3;
        const last = (column === 0 ? columns - 1 : -1) * 3;
        const [ax, ay, az] = [p[i + down] - p[i + up], p[i + down + 1] - p[i + up + 1], p[i + down + 2] - p[i + up + 2]];
        const [bx, by, bz] = [p[i + next] - p[i + last], p[i + next + 1] - p[i + last + 1], p[i + next + 2] - p[i + last + 2]];
        normals[i] = ay * bz - az * by;
        normals[i + 1] = az * bx - ax * bz;
        normals[i + 2] = ax * by - ay * bx;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  }

  return {
    meshes: [mesh, lining, sash].filter(Boolean),
    end: (to) => to.fromArray(positions, positions.length - 3), // its last corner
    // gathered: how far the robe closes around her legs, from 0 on land to 1
    update(dt, steps, push, floor, gathered) {
      hung.forEach((point, i) => target[i].copy(point).applyMatrix4(bone.matrixWorld));
      place.setFromMatrixPosition(bone.matrixWorld);
      facing.setFromRotationMatrix(bone.matrixWorld);
      axis.copy(boneAxis).transformDirection(bone.matrixWorld);
      target.forEach((point, i) => {
        wanted[i].copy(point);
        if (isLong) wanted[i].addScaledVector(fromAxis(side, point), (-gathered * Math.floor(i / chains)) / (rows - 1));
      });
      if (isNew || place.distanceTo(lastPlace) > JUMP || facing.angleTo(lastFacing) > 1.5) {
        target.forEach((point, i) => { now[i].copy(point); before[i].copy(point); });
        isNew = false;
      } else {
        const carried = move.subVectors(place, lastPlace);
        const way = carried.length();
        const slip = way > 0 ? Math.min(1 - CARRIED, ((isLong ? lerp(SLIP_MOST, SLIP_ROBE, gathered) : SLIP_MOST) * dt) / way) : 0;
        const upwards = isLong ? Math.min(0, carried.dot(axis)) * slip * (1 - RISE) : 0; // she sinks: the robe stays down
        carried.multiplyScalar(1 - slip).addScaledVector(axis, upwards);
        for (const points of [now, before]) for (const point of points) point.add(carried);
      }
      lastPlace.copy(place);
      lastFacing.copy(facing);
      for (const { from, to, longer, line } of lines) {
        line.start.setFromMatrixPosition(from.matrixWorld);
        line.end.setFromMatrixPosition(to.matrixWorld);
        if (longer !== 1) line.end.sub(line.start).multiplyScalar(longer).add(line.start);
      }
      for (let i = 0; i < pinned * chains; i++) now[i].copy(target[i]);
      for (let i = 0; i < steps; i++) step(push, floor, gathered, i === steps - 1);
      if (steps > 0) {
        offset.forEach((point, i) => point.subVectors(now[i], target[i]));
        if (isRound) roundOff();
      }
      draw();
      if (lining) drawLining();
    },
  };
}

// Things that are no cloth: belt, collar, the strips around her wrists, hair, bow and bag
function addFixedParts(bones, swings) {
  const solid = (color) => createPaint({ color });
  const ring = (bone, radius, thickness, [x, y, z], [wide, deep, high], material) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness, 7, 26).rotateX(Math.PI / 2), material);
    mesh.position.set(...placeOn(bone, [x, y, z]));
    mesh.scale.set(wide, high, deep).multiplyScalar(girth(bone));
    mesh.castShadow = true;
    mesh.updateMatrixWorld();
    bones[bone].attach(mesh);
    return mesh;
  };
  const [leather, gold, cloth] = [solid(LEATHER), solid(GOLD), solid('#e6dcc6')];
  ring('pelvis', 0.15, 0.017, [0, 1.085, -0.012], [1.08, 0.92, 2], leather);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.07, 0.02), gold);
  buckle.position.set(...placeOn('pelvis', [0, 1.085, 0.143]));
  buckle.scale.setScalar(girth('pelvis'));
  buckle.updateMatrixWorld();
  bones.pelvis.attach(buckle);
  // A standing collar, open at the front, and a clasp with a stone that holds the cape
  const attach = (bone, mesh, x, y, z) => {
    mesh.position.set(...placeOn(bone, [x, y, z]));
    mesh.scale.setScalar(girth(bone));
    mesh.castShadow = true;
    mesh.updateMatrixWorld();
    bones[bone].attach(mesh);
  };
  const purple = createPaint({ color: ROBE_COLOR, side: THREE.DoubleSide });
  const [gap, round] = [0.75, Math.PI * 2];
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.082, 0.07, 24, 1, true, gap, round - gap * 2), purple);
  attach('spine_03', collar, 0, 1.535, -0.045);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.006, 6, 24, round - gap * 2).rotateX(Math.PI / 2).rotateY(-gap - Math.PI / 2), gold);
  attach('spine_03', rim, 0, 1.57, -0.045);
  attach('spine_03', new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.014, 20).rotateX(1.1), gold), 0, 1.485, 0.142);
  attach('spine_03', new THREE.Mesh(new THREE.OctahedronGeometry(0.02).scale(1, 1.2, 0.8), createPaint({ color: '#c04bd8', emissive: '#7a2a9a' })), 0, 1.485, 0.152);
  attach('pelvis', createBow(swings.hips), 0, 1.08, -0.175);
  attach('pelvis', createBag(swings.hips), 0.25, 1.005, -0.265);
  for (const side of [-1, 1]) attach('Head', createEarring(), side * 0.112, 1.61, -0.055);
  for (const side of ['l', 'r']) {
    for (let i = 0; i < 4; i++) {
      const strip = new THREE.Mesh(new THREE.TorusGeometry(0.031 + i * 0.002, 0.009, 6, 16).rotateY(Math.PI / 2), cloth);
      strip.position.set(...placeOn(`lowerarm_${side}`, [(side === 'l' ? 1 : -1) * (0.625 - i * 0.015), 1.42, -0.055]));
      strip.scale.setScalar(girth('lowerarm'));
      strip.rotation.z = i % 2 ? 0.15 : -0.12;
      strip.updateMatrixWorld();
      bones[`lowerarm_${side}`].attach(strip);
    }
  }
}

const forward = new THREE.Vector3();
function facing(bone) {
  bone.getWorldDirection(forward);
  return Math.atan2(forward.x, forward.z);
}

// Call this while she stands as the model came: at the middle of the world, with stretched arms.
export function createClothes(bones, damp = createDamp()) {
  const bind = new Map(Object.values(bones).map((bone) => [bone, bone.matrixWorld.clone().invert()]));
  const swings = { hips: createSwing(bones.pelvis, { most: 0.045 }), head: createSwing(bones.Head, { stiff: 70, most: 0.05 }) };
  addFixedParts(bones, swings);
  const [headX, headY, headZ] = bones.Head.getWorldPosition(new THREE.Vector3()).toArray();
  const hair = createHair(([x, y, z]) => fitHead([x, y, z]).map((v, i) => v + [headX, headY, headZ][i]), swings.head);
  hair.geometry.applyMatrix4(bind.get(bones.Head));
  bones.Head.add(hair);
  const group = new THREE.Group();
  const tubes = Object.entries(PARTS).map(([name, part]) => createTube(name, part, bones, bind));
  group.add(...tubes.flatMap((tube) => tube.meshes));
  const charm = createCharm();
  group.add(charm.mesh);
  const hat = tubes[Object.keys(PARTS).indexOf('hat')];
  const materials = new Set();
  for (const part of [group, bones.pelvis]) part.traverse((mesh) => { if (mesh.isMesh) materials.add(mesh.material); });
  materials.forEach((material) => damp.show(material, SNOWY.some((name) => group.getObjectByName(name).material === material)));
  const names = Object.keys(PARTS);
  const [push, flying] = [new THREE.Vector3(), new THREE.Vector3()];
  const place = new THREE.Vector3();
  let unspent = 0;

  return {
    group,
    // blown: which way a spell blows from her, and how much
    update(dt, wind, floorAt, gathered = 0, blown = NOT_BLOWN) {
      unspent = Math.min(unspent + dt, MOST_STEPS * STEP);
      const steps = Math.floor(unspent / STEP + 1e-6);
      unspent -= steps * STEP;
      // Close to her the ground is as good as flat, so three heights are enough.
      const { x, z } = place.setFromMatrixPosition(bones.pelvis.matrixWorld);
      const height = floorAt(x, z);
      const floor = { x, z, height, slopeX: (floorAt(x + 0.5, z) - height) * 2, slopeZ: (floorAt(x, z + 0.5) - height) * 2 };
      windAt(place, wind, push).multiplyScalar(1 - 0.5 * damp.wet);
      push.y -= GRAVITY * 0.7 * damp.wet; // wet cloth is heavy
      tubes.forEach((tube, i) => tube.update(dt, steps, flying.copy(push).addScaledVector(blown, (BLOWN[names[i]] ?? 0) * BLOW), floor, gathered));
      for (const swing of Object.values(swings)) swing.update(dt, push);
      charm.update(hat.end(place), steps, push, facing(bones.pelvis));
    },
  };
}
