// Water lilies on ponds, lakes and the canal. They ride on the waves, let her pass, and close their flowers at night.
import * as THREE from 'three';
import { chance, courses, groundHeight, PONDS, pondRadius, riverAt, shoreDistance, waterAt, waterHeight } from './ground.js';
import { extend } from './ground-shader.js';
import { createPaint } from './paint.js';
import { waveHeight } from './waves.js';

const GROUP = 11; // lilies that lie together
const SPREAD = 2.6; // metres around the middle of a group
const DEEP = 0.2; // metres of water they need at least
const FLOWERS = 0.55; // this share of them has one
const COLORS = ['#ff9fc4', '#fff4f6', '#ffe48a', '#d9a4f2'];
const GREENS = ['#4fa04a', '#5fb04c', '#3f9152', '#79b84a'];
const STEM = 1.6; // metres that they can be pushed aside
const ROOM = 0.75; // metres around her
const FLIES_LOW = 2.5; // metres above the water; the wind below her still moves them
const COMES_BACK = 0.9; // how fast, per second
const SLOWS = 2.4; // per second
const STORM_REACH = 13;
const CLOSES_IN = 5; // seconds
const SEEN = 130; // metres

const random = (seed, n) => chance(seed, n, 310);

// Middles of the groups: near the shores, and on both sides of the canal
function groups() {
  const middles = PONDS.flatMap((pond, p) => {
    if (pond.level) return []; // too wild below the waterfall
    const count = pond.wobble ? 6 : 1;
    return Array.from({ length: count }, (_, i) => {
      const angle = ((i + random(p, i) * 0.7) / count) * Math.PI * 2;
      const out = pondRadius(pond, angle) - (pond.wobble ? 4.5 + random(p, i + 20) * 2.5 : 1.8);
      return { x: pond.x + Math.cos(angle) * out, z: pond.z + Math.sin(angle) * out, spread: pond.wobble ? SPREAD : 1.5 };
    });
  });
  const canal = courses[2];
  for (let i = 6, side = 1; i < canal.length - 6; i += 7, side = -side) {
    const { x, z, dx, dz, half } = canal[i];
    const off = side * (half - 1.5);
    middles.push({ x: x - dz * off, z: z + dx * off, spread: 1.9 });
  }
  return middles;
}

function fits(lily, list, sites) {
  const { x, z, size } = lily;
  const water = waterAt(x, z);
  if (!water || waterHeight(water) - groundHeight(x, z) < DEEP) return false;
  const river = riverAt(x, z);
  if (water.isRiver ? !water.isBuilt || water.half - water.off < 0.85 + size || water.off < 0.9 : shoreDistance(water, x, z) < size + 0.3 || river?.off < river?.half + 1) return false;
  return list.every((o) => Math.hypot(o.x - x, o.z - z) > (o.size + size) * 0.95)
    && sites.every((s) => s.kind === 'canalEdge' || Math.hypot(s.x - x, s.z - z) > s.reach + size);
}

// The rules only; createLiliesView draws them. sites: what people have built.
export function createLilies(sites) {
  const list = [];
  groups().forEach(({ x, z, spread }, g) => {
    for (let i = 0; i < GROUP * 2; i++) {
      const dice = (n) => random(g + 50, i * 8 + n);
      const [angle, out] = [dice(0) * Math.PI * 2, Math.sqrt(dice(1)) * spread];
      const lily = {
        x: x + Math.cos(angle) * out, z: z + Math.sin(angle) * out, size: 0.26 + dice(2) * 0.24, turn: dice(3) * 6.28,
        green: GREENS[Math.floor(dice(4) * GREENS.length)], flower: dice(5) < FLOWERS ? COLORS[Math.floor(dice(6) * COLORS.length)] : null,
        aside: new THREE.Vector2(), speed: new THREE.Vector2(), position: new THREE.Vector3(),
      };
      if (!fits(lily, list, sites)) continue;
      lily.water = waterAt(lily.x, lily.z);
      lily.position.set(lily.x, waterHeight(lily.water), lily.z);
      list.push(lily);
    }
  });
  const open = { value: 1 }; // the flowers: 1 by day, 0 at night
  const away = new THREE.Vector2();

  function makeRoom(lily, feet) {
    const over = feet.y - lily.position.y;
    if (over > FLIES_LOW) return;
    away.set(lily.position.x - feet.x, lily.position.z - feet.z);
    const room = ROOM + lily.size;
    const missing = room - away.length();
    if (missing <= 0) return;
    if (away.length() < 0.01) away.set(1, 0);
    lily.speed.addScaledVector(away.normalize(), missing * (over > 0 ? 0.4 * (1 - over / FLIES_LOW) : 1));
  }

  function whirl(lily, storm) {
    away.set(lily.position.x - storm.x, lily.position.z - storm.y);
    const distance = away.length();
    if (storm.w === 0 || distance > STORM_REACH) return;
    const power = storm.w * (1 - distance / STORM_REACH) * 0.16;
    lily.speed.x -= (away.y / (distance + 0.5)) * power;
    lily.speed.y += (away.x / (distance + 0.5)) * power;
  }

  return {
    list,
    open,

    // An explosion throws them back, as far as their stems reach.
    blow(point, radius) {
      for (const { position, speed } of list) {
        const distance = away.set(position.x - point.x, position.z - point.z).length();
        if (distance < radius * 2.5) speed.addScaledVector(away.normalize(), 5 * (1 - distance / (radius * 2.5)));
      }
    },

    // storm holds the storm's x and z, and its strength in w. look: see day.js
    update(dt, feet, storm, look) {
      const wanted = 1 - THREE.MathUtils.smoothstep(look.windows, 0.5, 0.95); // when windows shine, it is dark
      open.value += (wanted - open.value) * (1 - Math.exp(-dt / CLOSES_IN * 3));
      for (const lily of list) {
        const { position, aside, speed } = lily;
        const isNear = Math.abs(position.x - feet.x) < SEEN && Math.abs(position.z - feet.z) < SEEN;
        if (!isNear && aside.lengthSq() < 1e-4 && speed.lengthSq() < 1e-4 && storm.w === 0) continue;
        makeRoom(lily, feet);
        whirl(lily, storm);
        speed.addScaledVector(aside, -COMES_BACK * dt * 2).multiplyScalar(Math.exp(-dt * SLOWS));
        aside.addScaledVector(speed, dt).clampLength(0, STEM);
        const [x, z] = [lily.x + aside.x, lily.z + aside.y];
        if (waterAt(x, z)) position.set(x, 0, z);
        else aside.set(position.x - lily.x, position.z - lily.z); // the shore holds it
        position.y = waveHeight(lily.water, position.x, position.z) + 0.025;
      }
    },
  };
}

// A round leaf with a notch, one metre in radius. Its edge is turned up a little.
function padGeometry() {
  const PARTS = 14;
  const NOTCH = 0.24;
  const [points, colors, index] = [[0, 0, 0], [0.8, 0.86, 0.6], []];
  for (let i = 0; i <= PARTS; i++) {
    const angle = NOTCH + (i / PARTS) * (Math.PI * 2 - NOTCH * 2);
    const uneven = 1 + 0.04 * Math.sin(i * 2.4);
    for (const [out, up, light] of [[0.86 * uneven, 0, i % 2 ? 0.94 : 1.04], [uneven, 0.07, 1.28]]) {
      points.push(Math.cos(angle) * out, up, Math.sin(angle) * out);
      colors.push(light, light, light * 0.9);
    }
    if (i === 0) continue;
    const [a, b] = [i * 2 - 1, i * 2 + 1];
    index.push(0, b, a, a, b, b + 1, a, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

// Three rows of pointed petals around a yellow middle. petal: how far along it, how far to its side,
// the angle around the flower, and how far it leans out when it is open. The shader opens it.
function flowerGeometry() {
  const ROWS = [[8, 1.3, 1, 0], [7, 0.92, 0.88, 0.4], [5, 0.5, 0.7, 0.1]]; // petals, leaning, length, first angle
  const SHAPE = [[0, 0], [0.45, -0.24], [0.45, 0.24], [0.75, -0.2], [0.75, 0.2], [1, 0]]; // along, aside
  const FACES = [0, 1, 2, 1, 3, 4, 1, 4, 2, 3, 5, 4];
  const [petals, colors, index] = [[], [], []];
  for (const [count, lean, long, first] of ROWS) {
    for (let i = 0; i < count; i++) {
      const from = petals.length / 4;
      for (const [along, aside] of SHAPE) {
        petals.push(along * long, aside * long, first + (i / count) * Math.PI * 2, lean);
        const light = 0.8 + 0.28 * along;
        colors.push(light, light, light);
      }
      index.push(...FACES.map((n) => from + n));
    }
  }
  const from = petals.length / 4; // the middle, a small cone; lean -1 says so
  for (let i = 0; i < 6; i++) petals.push(0.34, 0, (i / 6) * Math.PI * 2, -1);
  petals.push(0, 0, 0, -1);
  for (let i = 0; i < 7; i++) colors.push(1.15, 0.72, 0.1);
  for (let i = 0; i < 6; i++) index.push(from + i, from + 6, from + ((i + 1) % 6));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((petals.length / 4) * 3), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array((petals.length / 4) * 3), 3));
  geometry.setAttribute('petal', new THREE.Float32BufferAttribute(petals, 4));
  geometry.setAttribute('light', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

const UNFOLD = `
  bool isMiddle = petal.w < 0.0;
  vec3 outward = vec3(cos(petal.z), 0.0, sin(petal.z));
  float lean = mix(0.16, petal.w, open) * (0.75 + 0.45 * petal.x); // the tips lean out more
  vec3 along = outward * sin(lean) + vec3(0.0, cos(lean), 0.0);`;

function flowerMaterial(open, groundUniforms) {
  return extend(createPaint({ side: THREE.DoubleSide }), { ...groundUniforms, open }, {
    vertexHead: 'attribute vec4 petal; attribute vec3 light; uniform float open; varying vec3 lightHere; varying float isYellow;',
    replaceInVertex: {
      beginnormal_vertex: `${UNFOLD}
        vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) + outward * 0.35);`,
      begin_vertex: `
        vec3 transformed = isMiddle ? outward * petal.x * 0.7 + vec3(0.0, petal.x > 0.0 ? 0.34 : 0.4, 0.0) * (0.4 + 0.6 * open)
          : outward * 0.1 + along * petal.x + vec3(-outward.z, 0.0, outward.x) * petal.y * mix(0.8, 1.0, open);
        lightHere = light;
        isYellow = isMiddle ? 1.0 : 0.0;`,
    },
    fragmentHead: 'varying vec3 lightHere; varying float isYellow;',
    replaceInFragment: {
      color_fragment: 'diffuseColor.rgb = isYellow > 0.5 ? lightHere : vColor.rgb * lightHere;',
      normal_fragment_begin: 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;', // both sides are lit alike
    },
  });
}

export function createLiliesView(scene, { list, open }, groundUniforms) {
  const flowers = list.filter((lily) => lily.flower);
  const pads = new THREE.InstancedMesh(padGeometry(), createPaint({ vertexColors: true, side: THREE.DoubleSide }), list.length);
  const blossoms = new THREE.InstancedMesh(flowerGeometry(), flowerMaterial(open, groundUniforms), flowers.length);
  const color = new THREE.Color();
  list.forEach((lily, i) => pads.setColorAt(i, color.set(lily.green)));
  flowers.forEach((lily, i) => blossoms.setColorAt(i, color.set(lily.flower)));
  for (const mesh of [pads, blossoms]) {
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const matrix = new THREE.Matrix4();
  const turned = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const size = new THREE.Vector3();
  const place = new THREE.Vector3();
  function put(mesh, i, { position, turn, aside }, wide, out) {
    turned.setFromEuler(angles.set(aside.y * 0.1, turn + aside.x * 0.8, -aside.x * 0.1));
    place.set(position.x + Math.cos(turn) * -out, position.y, position.z + Math.sin(turn) * out);
    mesh.setMatrixAt(i, matrix.compose(place, turned, size.setScalar(wide)));
  }
  return {
    draw() {
      list.forEach((lily, i) => put(pads, i, lily, lily.size, 0));
      flowers.forEach((lily, i) => put(blossoms, i, lily, 0.22 + lily.size * 0.26, lily.size * 0.25));
      pads.instanceMatrix.needsUpdate = blossoms.instanceMatrix.needsUpdate = true;
    },
  };
}
