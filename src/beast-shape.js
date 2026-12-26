// The bodies of Hesk, Sorrel and Odran: the bones and movements of public/models/beast.bin, clothes, hands, tails and
// weapons made here, the heads of beast-heads.js on top. One drawing for each of them; what Odran wears on top can
// break off and then is a piece like those of a house, see debris.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createHead } from './beast-heads.js';
export { loadBeast, readBeast } from './beast-file.js';
import { lock, makeGeometry, thread } from './beast-sculpt.js';
import { createPiece, loosen } from './debris.js';
import { createPaint } from './paint.js';
import { addShape } from './shapes.js';

const BLEND = 0.2; // seconds from one movement to the next
const PARTS = 16; // room for so many breaking pieces
const RESTING = ['idle', 'walk', 'talk', 'guard', 'kneel', 'cast'];
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const tone = (hex) => new THREE.Color(hex);
const BOTH = [['l', 1], ['r', -1]];

// Who is who. size: how much larger than the body in the file. broad: how much wider.
export const PEOPLE = {
  hesk: { head: 'wolf', isFemale: true, size: 1.05, broad: 0.93, headSize: 1.08 },
  sorrel: { head: 'fox', size: 1.02, broad: 0.96, headSize: 1.06 },
  odran: { head: 'lion', size: 1.33, broad: 1.2, headSize: 1.13 },
  tuva: { head: 'fox', isFemale: true, size: 0.96, broad: 0.9, headSize: 1.1 }, // who asks for her help
};

// ---- Parts that are bound to bones ----
// weights(place) gives { bone: share }. Everything of one drawing has the same attributes.
function bind(geometry, weights, index, part = 0) {
  const { position } = geometry.attributes;
  const skinIndex = new Uint16Array(position.count * 4);
  const skinWeight = new Float32Array(position.count * 4);
  const at = v(0, 0, 0);
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    const list = Object.entries(typeof weights === 'string' ? { [weights]: 1 } : weights(at)).filter(([, w]) => w > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = list.reduce((sum, [, w]) => sum + w, 0);
    list.forEach(([name, w], k) => {
      if (index[name] === undefined) throw new Error(`no bone ${name}`);
      skinIndex[i * 4 + k] = index[name];
      skinWeight[i * 4 + k] = w / total;
    });
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geometry.setAttribute('part', new THREE.BufferAttribute(new Float32Array(position.count).fill(part), 1));
  return geometry;
}
// Any shape of three.js in one colour
function painted(geometry, color, shine = 0) {
  const made = geometry.index ? geometry : geometry.setIndex([...Array(geometry.attributes.position.count).keys()]);
  made.deleteAttribute('uv');
  const count = made.attributes.position.count;
  const c = tone(color);
  made.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3));
  made.setAttribute('shine', new THREE.Float32BufferAttribute(new Float32Array(count).fill(shine), 1));
  return made;
}

// A skin of cloth: rings round a line. ring: { at, rx, ry, color }. axis: along which the rings follow each other.
// fold: how deep the soft folds are. paint(t, angle) may change the colour. Both ends stay open unless closed.
function loft(rings, { axis = 'y', sides = 14, color, paint = null, fold = 0, folds = 9, closed = false, square = 2.3 } = {}) {
  const points = [];
  const colors = [];
  const index = [];
  const power = 2 / square;
  const soft = (x) => Math.sign(x) * Math.abs(x) ** power;
  rings.forEach((ring, i) => {
    const t = i / (rings.length - 1);
    for (let j = 0; j < sides; j++) {
      const angle = (j / sides) * Math.PI * 2;
      const wave = 1 + fold * t * Math.cos(angle * folds);
      const [a, b] = [soft(Math.sin(angle)) * ring.rx * wave, soft(Math.cos(angle)) * ring.ry * wave];
      const [x, y, z] = ring.at;
      // angle 0 is the front, or for a sleeve the front of the arm
      if (axis === 'y') points.push(x + a, y, z + b);
      else if (axis === 'x') points.push(x, y + a, z + b);
      else points.push(x + a, y + b, z);
      const c = tone(ring.color ?? color);
      paint?.(c, t, angle);
      colors.push(c.r, c.g, c.b);
    }
  });
  // which way round the corners go depends on the way of the rings
  const way = axis === 'x' ? Math.sign(rings.at(-1).at[0] - rings[0].at[0]) : axis === 'y' ? -Math.sign(rings.at(-1).at[1] - rings[0].at[1]) : -Math.sign(rings.at(-1).at[2] - rings[0].at[2]);
  const add = (a, b, c) => (way > 0 ? index.push(a, c, b) : index.push(a, b, c));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const [a, b] = [i * sides + j, i * sides + ((j + 1) % sides)];
    add(a, a + sides, b);
    add(b, a + sides, b + sides);
  }
  if (closed) for (const [r, isEnd] of [[0, false], [rings.length - 1, true]]) {
    const n = points.length / 3;
    points.push(...rings[r].at);
    colors.push(...colors.slice(r * sides * 3, r * sides * 3 + 3));
    for (let j = 0; j < sides; j++) {
      const [a, b] = [r * sides + j, r * sides + ((j + 1) % sides)];
      if (isEnd) add(a, n, b);
      else add(b, n, a);
    }
  }
  return makeGeometry(points, null, colors, index);
}

// The bones that a height of the trunk belongs to
function trunkWeights(joints) {
  const chain = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01'].map((name) => [name, joints[name].y]);
  return (p) => {
    if (p.y <= chain[0][1]) return { pelvis: 1 };
    for (let i = 1; i < chain.length; i++) {
      if (p.y > chain[i][1]) continue;
      const share = smoothstep(p.y, chain[i - 1][1], chain[i][1]);
      return { [chain[i - 1][0]]: 1 - share, [chain[i][0]]: share };
    }
    return { neck_01: 1 };
  };
}
// From one bone to the next along x or y: soft round the joint at `at`
const joint = (a, b, at, axis, soft = 0.07) => (p) => {
  const share = smoothstep((p[axis] - at) / soft, -1, 1);
  return { [a]: 1 - share, [b]: share };
};

// ---- Clothes ----
const LOOKS = {
  tuva: {
    coat: '#3f8f7a', deep: '#2a6656', light: '#a8d8c4', trim: '#e6c37a', under: '#f4e8cc', boot: '#6b4a38', wrap: '#f2e6cc', belt: '#a5702f', fur: '#7d5b93', pale: '#f6e9d2',
    hem: 0.4, sleeve: [0.07, 0.056, 0.06], trunk: [[0.175, 0.122], [0.14, 0.105], [0.168, 0.122], [0.182, 0.112], [0.1, 0.086]],
  },
  hesk: {
    coat: '#506592', deep: '#35446c', light: '#8fa3c8', trim: '#c9b48c', under: '#2b3050', boot: '#6b4a38', wrap: '#d3c7ad', belt: '#8a5c38', fur: '#66789b', pale: '#eef1f7',
    hem: 0.52, sleeve: [0.072, 0.056, 0.05], trunk: [[0.175, 0.125], [0.142, 0.108], [0.17, 0.128], [0.188, 0.118], [0.105, 0.09]],
  },
  sorrel: {
    coat: '#6e2c5e', deep: '#461d48', light: '#f2e6cc', trim: '#e6c37a', under: '#f2e6cc', boot: '#3b2440', wrap: '#f2e6cc', belt: '#2f1a40', fur: '#7d5b93', pale: '#f6e9d2',
    hem: 0.09, sleeve: [0.072, 0.07, 0.125], trunk: [[0.17, 0.12], [0.145, 0.108], [0.172, 0.122], [0.2, 0.118], [0.1, 0.086]],
  },
  odran: {
    coat: '#d2b17c', deep: '#a4834f', light: '#eedcae', trim: '#a5202f', under: '#6d4a30', boot: '#5a3a2a', wrap: '#e2cfa2', belt: '#a5202f', fur: '#a9713e', pale: '#e8d5a8',
    hem: 0.5, sleeve: [0.082, 0.064, 0.056], trunk: [[0.182, 0.135], [0.165, 0.128], [0.198, 0.15], [0.228, 0.135], [0.115, 0.1]],
    bronze: '#c07c34', gold: '#f0bd5c', mantle: '#e8c46e',
  },
};

function clothes(who, joints, broad) {
  const look = LOOKS[who];
  const trunk = trunkWeights(joints);
  const made = [];
  const add = (geometry, weights) => made.push({ geometry, weights });
  const y = (name) => joints[name].y;
  const [hips, waist, chest, shoulder, neck] = look.trunk.map(([x, z]) => [x * broad, z * broad]);
  const topY = y('neck_01') + 0.005;

  // ---- the coat, or robe, or tunic ----
  const body = [
    { at: [0, y('pelvis') - 0.02, -0.02], rx: hips[0], ry: hips[1] },
    { at: [0, y('spine_01') + 0.02, -0.008], rx: waist[0], ry: waist[1] },
    { at: [0, y('spine_02') + 0.03, 0], rx: chest[0], ry: chest[1] },
    { at: [0, y('spine_03') + 0.07, -0.008], rx: shoulder[0], ry: shoulder[1] },
    { at: [0, y('spine_03') + 0.155, -0.022], rx: shoulder[0] * 0.82, ry: shoulder[1] * 0.85 },
    { at: [0, topY, -0.03], rx: neck[0], ry: neck[1] },
  ];
  add(loft(body, {
    color: look.coat, sides: 20,
    paint: (c, t, angle) => {
      const front = Math.atan2(Math.sin(angle), Math.cos(angle));
      if (who === 'sorrel' && Math.abs(front) < 0.55 * (t - 0.25)) c.set(look.under); // the cream layer under the crossed robe
      if (who !== 'sorrel' && Math.sin(angle * 10) * Math.sin(t * 17) > 0.55) c.multiplyScalar(0.86); // soft quilting
    },
  }), trunk);
  // a high collar
  add(loft([
    { at: [0, topY - 0.03, -0.022], rx: neck[0] * 1.04, ry: neck[1] * 1.04 },
    { at: [0, topY + 0.055, -0.032], rx: neck[0] * 0.92, ry: neck[1] * 0.92 },
  ], { color: who === 'sorrel' ? look.under : look.deep, sides: 16 }), joint('spine_03', 'neck_01', y('neck_01') - 0.02, 'y'));

  // ---- the skirt of it, down to `hem`: it goes with the legs ----
  const waistY = y('spine_01') - 0.02;
  const hemY = look.hem;
  const flare = who === 'sorrel' ? [0.29, 0.25] : [hips[0] * 1.22, hips[1] * 1.3];
  const skirt = [0, 0.18, 0.4, 0.7, 0.94, 1].map((t) => ({
    at: [0, lerp(waistY, hemY, t), -0.015], rx: lerp(waist[0] * 1.03, flare[0], Math.min(1, t * 1.2)), ry: lerp(waist[1] * 1.05, flare[1], Math.min(1, t * 1.2)),
    color: t > 0.9 ? look.trim : look.coat,
  }));
  const legged = (p) => {
    const down = smoothstep((waistY - p.y) / (waistY - hemY), 0, 0.6) * (who === 'sorrel' ? 0.72 : 0.88);
    const left = smoothstep(p.x, -0.09, 0.09);
    const low = smoothstep(joints.calf_l.y - p.y, -0.06, 0.12) * 0.75;
    return { pelvis: 1 - down, thigh_l: down * left * (1 - low), thigh_r: down * (1 - left) * (1 - low), calf_l: down * left * low, calf_r: down * (1 - left) * low };
  };
  add(loft(skirt, {
    color: look.coat, sides: 24, fold: who === 'sorrel' ? 0.07 : 0.035,
    paint: (c, t, angle) => {
      const front = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
      if (who === 'sorrel' && front < 0.42) c.set(t > 0.9 ? look.trim : look.under);
      if (who !== 'sorrel' && front < 0.09 && t > 0.15) c.set(look.under); // open in front
    },
  }), legged);
  // ---- belt or sash, and its ends ----
  const sash = who === 'odran' ? 0.075 : 0.05;
  add(loft([-1, 0, 1].map((k) => ({ at: [0, waistY + k * sash * 0.6, -0.012], rx: waist[0] * (k ? 1.07 : 1.13), ry: waist[1] * (k ? 1.08 : 1.15) })), { color: look.belt, sides: 20 }), trunk);
  for (const s of [-1, 1]) add(thread([v(0.05, waistY, waist[1] * 1.12), v(0.055 + s * 0.028, waistY - 0.17, waist[1] * 1.3), v(0.06 + s * 0.048, waistY - (who === 'sorrel' ? 0.5 : 0.34), flare[1] * 1.04)],
    (t) => 0.028 - 0.006 * t, tone(look.belt), { sides: 6, steps: 6, flat: 0.28, up: () => v(0, 0, 1) }), legged);

  // ---- the edge where it closes ----
  const front = (dy) => {
    const i = body.findIndex((ring) => ring.at[1] >= dy);
    const [a, b] = [body[Math.max(0, i - 1)], body[Math.max(0, i)]];
    const share = a === b ? 0 : (dy - a.at[1]) / (b.at[1] - a.at[1]);
    return lerp(a.at[2] + a.ry, b.at[2] + b.ry, share) + 0.008;
  };
  if (who === 'sorrel') {
    for (const s of [-1, 1]) add(thread([0, 0.33, 0.66, 1].map((t) => {
      const dy = lerp(topY - 0.015, waistY + 0.04, t);
      const x = s * lerp(0.075, -0.035, t);
      return v(x, dy, front(dy) - x * x * 1.6);
    }), () => 0.014, tone(look.trim), { sides: 5, steps: 8, flat: 0.45, up: () => v(0, 0, 1) }), trunk);
  } else {
    add(thread([topY - 0.02, y('spine_03') + 0.08, y('spine_02'), waistY + 0.04].map((dy) => v(0.045, dy, front(dy) - 0.001)), () => 0.01, tone(look.trim), { sides: 5, steps: 10 }), trunk);
    if (who === 'hesk') for (const dy of [y('spine_03') + 0.09, y('spine_03') - 0.03, y('spine_02') - 0.04]) {
      add(thread([v(-0.01, dy, front(dy)), v(0.035, dy + 0.004, front(dy) + 0.012), v(0.09, dy, front(dy) - 0.012)], (t) => 0.006 + 0.007 * Math.sin(Math.PI * t), tone('#c2925a'), { sides: 6, steps: 6 }), trunk);
    }
  }

  for (const [side, s] of BOTH) {
    const at = (name) => joints[`${name}_${side}`];
    const [upper, lower, hand] = [at('upperarm'), at('lowerarm'), at('hand')];
    // ---- a sleeve, from inside the shoulder to the wrist ----
    const [a, b, c] = look.sleeve.map((r) => r * broad);
    const isWide = who === 'sorrel';
    const ring = (x, r, down = 0, color = null) => ({ at: [x, lerp(upper.y, hand.y, 0.5) - down, upper.z], rx: r, ry: r * 0.98, color: color ?? look.coat });
    add(loft([
      ring(upper.x - s * 0.075, a * 0.8), ring(upper.x + s * 0.01, a * 1.18), ring(lerp(upper.x, lower.x, 0.55), a * 0.92), ring(lower.x, b),
      ring(lerp(lower.x, hand.x, 0.55), lerp(b, c, 0.55), isWide ? 0.03 : 0),
      ring(hand.x - s * 0.035, c, isWide ? 0.055 : 0), ring(hand.x - s * 0.03, c * 1.05, isWide ? 0.056 : 0, look.trim), ring(hand.x + s * 0.005, c * 1.04, isWide ? 0.058 : 0, look.trim),
    ], { axis: 'x', sides: 12, fold: isWide ? 0.08 : 0.02, folds: 5 }),
    (p) => {
      const d = p.x * s;
      if (d < upper.x * s + 0.08) {
        const share = smoothstep((d - upper.x * s) / 0.09, -1, 1);
        return { [`clavicle_${side}`]: 1 - share, [`upperarm_${side}`]: share };
      }
      const share = smoothstep((d - lower.x * s) / 0.07, -1, 1);
      return { [`upperarm_${side}`]: 1 - share, [`lowerarm_${side}`]: share };
    });

    // ---- a hand like a mitt of fur, with a thumb ----
    const big = who === 'odran' ? 1.25 : who === 'hesk' ? 0.92 : 0.98;
    const x = (d) => hand.x + s * d * big;
    const furTone = (t) => tone(look.fur).lerp(tone(look.pale), smoothstep(t, 0.55, 0.9) * 0.7);
    add(thread([v(x(-0.04), hand.y, hand.z), v(x(0.035), hand.y - 0.004, hand.z + 0.004), v(x(0.09), hand.y - 0.01, hand.z + 0.004), v(x(0.128), hand.y - 0.024, hand.z + 0.002)],
      (t) => big * 0.043 * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, t * 1.05))) * (t > 0.92 ? 0.75 : 1), furTone, { sides: 9, steps: 7, flat: 0.62, up: () => v(0, 1, 0) }), `hand_${side}`);
    for (let k = -1; k <= 1; k++) add(thread([v(x(0.095), hand.y - 0.004, hand.z + k * 0.025 * big), v(x(0.132), hand.y - 0.02, hand.z + k * 0.028 * big), v(x(0.146), hand.y - 0.042, hand.z + k * 0.028 * big)],
      (t) => big * (0.017 - 0.006 * t), furTone(1), { sides: 6, steps: 4 }), `hand_${side}`);
    add(thread([v(x(0.0), hand.y - 0.012, hand.z + 0.028 * big), v(x(0.045), hand.y - 0.026, hand.z + 0.058 * big), v(x(0.082), hand.y - 0.04, hand.z + 0.06 * big)],
      (t) => big * (0.021 - 0.008 * t), furTone(0.3), { sides: 6, steps: 5 }), `hand_${side}`);

    // ---- leg, boot and foot ----
    const [thigh, calf, foot] = [at('thigh'), at('calf'), at('foot')];
    const leg = (dy, r, color) => ({ at: [thigh.x, dy, lerp(foot.z, calf.z, clamp((dy - foot.y) / (calf.y - foot.y), 0, 1))], rx: r * broad, ry: r * broad, color });
    add(loft([
      leg(thigh.y + 0.04, 0.085, look.under), leg(lerp(thigh.y, calf.y, 0.45), 0.079, look.under), leg(calf.y, 0.062, look.under), leg(calf.y - 0.1, 0.064, look.under),
      leg(calf.y - 0.11, 0.075, look.wrap), leg(calf.y - 0.14, 0.072, look.boot), leg(foot.y + 0.14, 0.06, look.boot), leg(foot.y + 0.02, 0.052, look.boot),
    ], { sides: 10 }), (p) => (p.y > calf.y ? joint(`calf_${side}`, `thigh_${side}`, calf.y, 'y')(p) : p.y > foot.y + 0.08 ? { [`calf_${side}`]: 1 } : joint(`foot_${side}`, `calf_${side}`, foot.y + 0.05, 'y', 0.05)(p)));
    for (const [dy, r] of [[calf.y - 0.2, 0.072], [calf.y - 0.3, 0.066]]) add(loft([leg(dy, r, look.wrap), leg(dy - 0.035, r * 0.98, look.wrap)], { sides: 10 }), `calf_${side}`);
    const sole = (z, rx, ry) => ({ at: [foot.x, ry * broad + 0.002, z], rx: rx * broad, ry: ry * broad });
    add(loft([sole(foot.z - 0.075, 0.035, 0.035), sole(foot.z - 0.04, 0.062, 0.062), sole(foot.z + 0.05, 0.062, 0.052), sole(foot.z + 0.14, 0.063, 0.042), sole(foot.z + 0.2, 0.038, 0.03)],
      { axis: 'z', sides: 10, color: look.boot, closed: true }), joint(`foot_${side}`, `ball_${side}`, foot.z + 0.14, 'z', 0.03));
  }
  return made;
}

// ---- Tails: a chain of five bones that swings ----
const TAILS = {
  tuva: { long: 0.95, thick: 0.1, droop: 0.7, curl: 1.3, tip: '#f6e9d2' },
  hesk: { long: 0.82, thick: 0.08, droop: 1.0, curl: 0.5, tip: '#eef1f7' },
  sorrel: { long: 1.05, thick: 0.115, droop: 0.75, curl: 1.25, tip: '#f6e9d2' },
  odran: { long: 0.95, thick: 0.028, droop: 1.15, curl: 0.95, tip: '#d3ac66' },
};
// where its joints are: from the pelvis back, hanging and curling up again
function tailJoints(who, joints) {
  const { long, droop, curl } = TAILS[who];
  const list = [v(0, joints.pelvis.y - 0.02, joints.pelvis.z - (who === 'sorrel' ? 0.2 : 0.17))];
  for (let i = 0; i < 4; i++) {
    const angle = -droop + curl * (i / 3) ** 1.6 * 1.3; // above the level
    list.push(list[i].clone().add(v(0, Math.sin(angle) * (long / 4), -Math.cos(angle) * (long / 4))));
  }
  return list;
}
function tailParts(who, places) {
  const own = TAILS[who];
  const look = LOOKS[who];
  const end = places[4].clone().add(places[4].clone().sub(places[3]).multiplyScalar(0.7));
  const curve = new THREE.CatmullRomCurve3([...places, end]);
  const made = [];
  const along = (p) => {
    let [best, at] = [Infinity, 0];
    for (let i = 0; i <= 30; i++) {
      const d = curve.getPoint(i / 30).distanceToSquared(p);
      if (d < best) [best, at] = [d, i / 30];
    }
    const spot = clamp(at * 5 - 0.5, 0, 4);
    const i = Math.min(3, Math.floor(spot));
    return { [`tail${i}`]: 1 - (spot - i), [`tail${i + 1}`]: spot - i };
  };
  const add = (geometry) => made.push({ geometry, weights: along });
  const fur = tone(look.fur);
  const tip = tone(own.tip);
  if (who === 'odran') {
    add(thread([...places, end], () => own.thick, fur, { sides: 7, steps: 20 }));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      add(lock({ root: curve.getPoint(0.9).add(v(Math.cos(a) * 0.015, Math.sin(a) * 0.015, 0)), way: [Math.cos(a) * 0.4, -0.55 + Math.sin(a) * 0.4, -1], bend: [0, -1, 0], long: 0.2 + (i % 3) * 0.03, wide: 0.035, from: tone('#8a6436'), to: tip, sides: 5, steps: 5 }));
    }
    return made;
  }
  // a brush: thick in the middle, its end pale
  add(thread([...places, end], (t) => own.thick * Math.max(0.05, Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.75), (t) => fur.clone().lerp(tip, smoothstep(t, 0.7, 0.8)), { sides: 12, steps: 24 }));
  for (let ring = 0; ring < 5; ring++) {
    const t = 0.18 + ring * 0.15;
    const middle = curve.getPoint(t);
    const ahead = curve.getTangent(t);
    const radius = own.thick * Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.75;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + ring * 0.9;
      const side = v(Math.cos(a), Math.sin(a), 0);
      const way = ahead.clone().addScaledVector(side, 0.34);
      add(lock({ root: middle.clone().addScaledVector(side, radius * 0.72), way: way.toArray(), bend: [0, -0.4, -1], out: side.toArray(), long: own.thick * 2.1, wide: own.thick * 0.42, from: ring > 3 ? tip : fur, to: ring > 2 ? tip : fur.clone().multiplyScalar(1.2), sides: 4, steps: 4 }));
    }
  }
  return made;
}

// ---- Weapons, and what Odran wears on top ----
function disc(radius, thick, color, shine = 0, sides = 22) {
  return painted(new THREE.CylinderGeometry(radius, radius, thick, sides), color, shine);
}
// A round plate with a rim, a boss in the middle and rays of the sun, facing +z
function sunPlate(radius, look, rays = 10) {
  const list = [
    disc(radius, radius * 0.14, look.bronze).rotateX(Math.PI / 2),
    painted(new THREE.TorusGeometry(radius * 0.93, radius * 0.085, 6, 24), look.gold, 0.06),
    painted(new THREE.SphereGeometry(radius * 0.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), look.gold, 0.1).rotateX(Math.PI / 2).translate(0, 0, radius * 0.06),
  ];
  for (let i = 0; i < rays; i++) {
    list.push(painted(new THREE.ConeGeometry(radius * 0.09, radius * 0.48, 4), look.gold, 0.06).scale(1, 1, 0.4).translate(0, radius * 0.6, radius * 0.08).rotateZ((i / rays) * Math.PI * 2));
  }
  return mergeGeometries(list);
}
const facing = (geometry, way, at) => geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), way.clone().normalize())).translate(at.x, at.y, at.z);

// A staff that lies in his or her fist along z, as the sword of the movements does
function staff(who, hand) {
  const long = who === 'odran' ? [-0.55, 1.15] : [-0.72, 0.92];
  const at = (z) => v(hand.x - (who === 'odran' ? 0.08 : 0.07), hand.y - 0.028, hand.z + z);
  const thick = who === 'odran' ? 0.028 : 0.02;
  const wood = tone(who === 'odran' ? '#6b4128' : '#8a5a38');
  const list = [thread([at(long[0]), at(0), at(long[1])], (t) => thick * (1 + 0.12 * Math.sin(t * 23)), wood, { sides: 9, steps: 14 })];
  const band = (z, r, color, wide = 0.05) => list.push(thread([at(z - wide / 2), at(z), at(z + wide / 2)], () => r, tone(color), { sides: 10, steps: 2 }));
  band(0, thick * 1.35, who === 'odran' ? '#a5202f' : '#35446c', 0.2);
  for (const z of long) band(z, thick * 1.6, '#c07c34', 0.09);
  if (who === 'odran') { // the sun at its end: a round, blunt thing
    const head = at(long[1] + 0.15);
    for (const turn of [0, Math.PI]) list.push(facing(sunPlate(0.15, LOOKS.odran, 12), v(Math.cos(turn), 0, 0), head));
    list.push(painted(new THREE.SphereGeometry(0.045, 10, 8), '#ffd87a', 0.55).translate(head.x, head.y, head.z));
  } else band(long[1] - 0.14, thick * 1.45, '#d3c7ad', 0.07);
  return mergeGeometries(list);
}

// name, group, bone, and the drawing of each thing of Odran's that can come off
function armour(joints) {
  const look = LOOKS.odran;
  const list = [];
  const add = (name, group, bone, geometry) => list.push({ name, group, bone, geometry });
  const chestY = joints.spine_03.y - 0.02;
  add('plate', 'bronze', 'spine_03', facing(sunPlate(0.145, look, 12), v(0, -0.06, 1), v(0, chestY, 0.19)));
  for (const [side, s] of BOTH) {
    const upper = joints[`upperarm_${side}`];
    const dome = painted(new THREE.SphereGeometry(0.14, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), look.bronze).scale(1.05, 0.9, 1.1).translate(0, -0.035, 0);
    const rim = painted(new THREE.TorusGeometry(0.138, 0.012, 6, 22), look.gold, 0.06).rotateX(Math.PI / 2).scale(1.05, 1, 1.1).translate(0, -0.035 + 0.14 * 0.9 * Math.cos(Math.PI * 0.42), 0);
    add(`shoulder-${side}`, 'bronze', `upperarm_${side}`, mergeGeometries([dome, rim]).rotateZ(-s * 0.35).translate(upper.x + s * 0.03, upper.y + 0.02, upper.z));
    const lower = joints[`lowerarm_${side}`];
    const hand = joints[`hand_${side}`];
    add(`bracer-${side}`, 'bronze', `lowerarm_${side}`, painted(new THREE.CylinderGeometry(0.075, 0.066, (hand.x - lower.x) * s * 0.62, 14, 1, true), look.bronze)
      .rotateZ(-s * Math.PI / 2).translate(lerp(lower.x, hand.x, 0.55), lower.y, lower.z));
  }
  for (const [i, x] of [[0, -0.14], [1, 0], [2, 0.14]]) {
    add(`belt-${i}`, 'bronze', 'pelvis', facing(sunPlate(0.062, look, 8), v(x * 2.2, 0, 1), v(x, joints.spine_01.y - 0.02, 0.172 - x * x * 1.6)));
  }
  // The round shield on his left arm. Its face is up when the arm is held out, so that it looks outwards when it hangs.
  const lower = joints.lowerarm_l;
  const face = v(0, 1, 0.25).normalize();
  const shield = mergeGeometries([
    painted(new THREE.SphereGeometry(0.62, 30, 8, 0, Math.PI * 2, 0, 0.66), '#8e2a2c').rotateX(Math.PI / 2).translate(0, 0, -0.62 * Math.cos(0.66)),
    painted(new THREE.TorusGeometry(0.62 * Math.sin(0.66), 0.026, 8, 34), look.bronze),
    sunPlate(0.2, look, 14).translate(0, 0, 0.14),
  ]);
  const middle = v(lower.x + 0.13, lower.y + 0.11, lower.z + 0.02);
  add('shield', 'shield', 'lowerarm_l', facing(shield, face, middle));
  // at rest it is turned so that its face looks ahead, and the staff stands upright
  Object.assign(list.at(-1), { pivot: middle, axis: face, rest: v(0.45, 0.05, 1) });
  // The sun coat: a collar of cloth round the shoulders, and two long falls down the back
  const collar = loft([
    { at: [0, joints.spine_03.y + 0.215, -0.04], rx: 0.15, ry: 0.13 },
    { at: [0, joints.spine_03.y + 0.15, -0.035], rx: 0.33, ry: 0.19 },
    { at: [0, joints.spine_03.y + 0.075, -0.05], rx: 0.355, ry: 0.205, color: look.trim },
    { at: [0, joints.spine_03.y + 0.04, -0.05], rx: 0.36, ry: 0.21, color: look.trim },
  ], { color: look.mantle, sides: 28 });
  add('coat-collar', 'coat', 'spine_03', collar);
  for (const [side, s] of BOTH) {
    const places = [];
    const colors = [];
    const index = [];
    const [across, down] = [5, 8];
    for (const back of [0, 1]) for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
      const [u, t] = [i / across, j / down];
      const x = s * (0.006 + u * lerp(0.28, 0.4, t));
      const yy = lerp(joints.spine_03.y + 0.13, joints.calf_l.y - 0.02 + 0.1 * u * u, t);
      const z = -0.2 - 0.17 * t - 0.022 * Math.sin(u * Math.PI * 4) * t + 0.13 * u * u * (1 - t * 0.5) + back * 0.006;
      places.push(x, yy, z);
      const c = tone(back ? look.trim : look.mantle);
      if (!back) {
        if (t > 0.88 || u > 0.82) c.set(look.trim);
        const r = Math.hypot((u * 0.34) / 0.19, (t - 0.34) / 0.22); // half a sun on each, a whole one when he stands
        if (r < 0.55 || (r > 0.75 && r < 1 && Math.sin(Math.atan2(t - 0.34, u + 0.001) * 14) > -0.2)) c.set(look.trim);
      }
      colors.push(c.r, c.g, c.b);
    }
    const wide = across + 1;
    for (const back of [0, 1]) for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
      const a = back * wide * (down + 1) + j * wide + i;
      const turned = (s > 0) !== (back === 1);
      if (turned) index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
      else index.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
    }
    add(`coat-${side}`, 'coat', 'spine_03', makeGeometry(places, null, colors, index));
  }
  add('staff', 'staff', 'hand_r', staff('odran', joints.hand_r));
  Object.assign(list.at(-1), { pivot: v(joints.hand_r.x - 0.08, joints.hand_r.y - 0.028, joints.hand_r.z), axis: v(0, 0, 1), rest: v(-0.1, 1, 0.12) });
  return list;
}

// Toon paint as all of the world, with a warm light along the edges, ice, and the glow of the lion's mane.
function createBeastPaint() {
  const uniforms = { mane: { value: 0 }, rim: { value: 1 }, frost: { value: new Float32Array(PARTS) }, ice: { value: 0 } };
  const material = createPaint({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float shine;
        attribute float part;
        uniform float frost[${PARTS}];
        uniform float ice;
        varying float vShine;
        varying float vFrost;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vShine = shine;
        vFrost = max(ice, frost[int(part + 0.5)]);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float mane;
        uniform float rim;
        varying float vShine;
        varying float vFrost;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.83, 0.96), vFrost * 0.85);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * (max(vShine, 0.0) + 0.06) + vec3(0.2, 0.17, 0.12) * edge * rim;
        totalEmissiveRadiance += max(-vShine, 0.0) * mane * (diffuseColor.rgb * vec3(0.12, 0.08, 0.02) + vec3(0.7, 0.45, 0.08) * edge * edge);`);
  };
  material.customProgramCacheKey = () => 'beast';
  return { material, uniforms };
}

// A shape of debris.js: in a box of one metre, round its middle
function shapeOf(name, geometry) {
  const made = geometry.clone();
  made.computeBoundingBox();
  const size = made.boundingBox.getSize(v(0, 0, 0)).max(v(0.03, 0.03, 0.03));
  const middle = made.boundingBox.getCenter(v(0, 0, 0));
  const { normal } = made.attributes;
  const n = v(0, 0, 0);
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i).multiply(size).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  made.translate(-middle.x, -middle.y, -middle.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
  made.deleteAttribute('shine');
  addShape(name, () => made.clone());
  return { size, middle };
}

// The bones of one of them: those of the body, then neck, jaw, lids, ears and tail. Places as he stands, arms out.
export function boneList(who, file) {
  const own = PEOPLE[who];
  const raw = own.isFemale ? file.jointsFemale : file.joints;
  const joints = {};
  const list = file.bones.map((name, i) => {
    const at = v(...raw[i]);
    const s = name.endsWith('_l') ? 1 : -1;
    if (own.broad > 1.1 && /upperarm|lowerarm|hand/.test(name)) at.x += s * 0.055; // his shoulders further apart
    if (own.broad > 1.1 && /thigh|calf|foot|ball/.test(name)) at.x += s * 0.02;
    joints[name] = at;
    return { name, parent: file.parents[i] < 0 ? null : file.bones[file.parents[i]], at };
  });
  return { list, joints };
}

// The whole drawing of one of them, standing with arms out, before it is bound. who: see PEOPLE.
export function buildFigure(who, file) {
  const own = PEOPLE[who];
  const { list, joints } = boneList(who, file);
  const headAt = joints.Head;
  const add = (name, parent, at) => { joints[name] = at; list.push({ name, parent, at }); };
  const parts = createHead(own.head);
  const headPoint = (p) => v(...p).multiplyScalar(own.headSize).add(headAt);
  for (const part of parts) {
    if (part.bone !== 'head' && part.bone !== 'neck') add(part.bone, 'Head', headPoint(part.pivot));
  }
  const places = tailJoints(who, joints);
  places.forEach((at, i) => add(`tail${i}`, i ? `tail${i - 1}` : 'pelvis', at));
  const index = Object.fromEntries(list.map((bone, i) => [bone.name, i]));
  const geometries = [];
  for (const part of parts) {
    const geometry = part.geometry.scale(own.headSize, own.headSize, own.headSize).translate(headAt.x, headAt.y, headAt.z);
    const bone = { head: 'Head', neck: 'neck_01' }[part.bone] ?? part.bone;
    geometries.push(bind(geometry, bone, index));
  }
  for (const { geometry, weights } of [...clothes(who, joints, own.broad), ...tailParts(who, places)]) geometries.push(bind(geometry, weights, index));
  const worn = who === 'odran' ? armour(joints) : [];
  if (who === 'hesk') geometries.push(bind(staff(who, joints.hand_r), 'hand_r', index));
  return { list, joints, index, geometries, worn };
}

// Figures with nothing that breaks off share one drawing: a false fox costs only its bones.
const made = new WeakMap(); // file → { who: figure }
function figureOf(who, file) {
  if (who === 'odran') return buildFigure(who, file);
  if (!made.has(file)) made.set(file, {});
  const figure = (made.get(file)[who] ??= buildFigure(who, file));
  figure.merged ??= mergeGeometries(figure.geometries);
  return figure;
}

export function createBeastShape(scene, file, who) {
  const own = PEOPLE[who];
  const figure = figureOf(who, file);
  const { list, joints, index, geometries, worn } = figure;
  const bones = list.map(({ name, parent, at }) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.copy(at);
    if (parent) bone.position.sub(joints[parent]);
    return bone;
  });
  const by = Object.fromEntries(bones.map((bone) => [bone.name, bone]));
  list.forEach(({ parent }, i) => { if (parent) by[parent].add(bones[i]); });
  const inverseOf = (name) => new THREE.Matrix4().makeTranslation(-joints[name].x, -joints[name].y, -joints[name].z);
  const inverses = list.map(({ name }) => inverseOf(name));
  const allBones = [...bones];

  const parts = worn.map((part, i) => {
    const bone = new THREE.Bone();
    bone.name = part.name;
    const pivot = part.pivot ?? joints[part.bone];
    bone.position.copy(pivot).sub(joints[part.bone]);
    by[part.bone].add(bone);
    allBones.push(bone);
    inverses.push(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
    geometries.push(bind(part.geometry, () => ({ [`part-${i}`]: 1 }), { ...index, [`part-${i}`]: list.length + i }, i + 1));
    const { size, middle } = shapeOf(`beast-${part.name}`, part.geometry.clone().scale(own.size, own.size, own.size));
    const piece = createPiece({ shape: `beast-${part.name}`, position: middle, scale: size, color: '#ffffff', moves: true, lives: { part: 'creature' } });
    piece.radius = Math.max(size.x, size.y, size.z) * 0.32;
    piece.worn = true; // drawn with him, not by itself
    piece.name = part.name;
    return { ...part, bone_: bone, piece, offset: middle.clone().divideScalar(own.size).sub(pivot), isWorn: true };
  });

  const paint = createBeastPaint();
  const merged = figure.merged ?? mergeGeometries(geometries);
  const mesh = new THREE.SkinnedMesh(merged, paint.material);
  mesh.add(by.pelvis);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(allBones, inverses), new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const root = new THREE.Group(); // at the feet; looks along +z of it
  root.add(mesh);
  root.scale.setScalar(own.size);
  scene.add(root);

  // ---- Movement ----
  const wide = file.bones.length * 4;
  const [q0, q1, turn] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  const createPose = () => ({ turns: file.bones.map(() => new THREE.Quaternion()), hips: v(0, 0, 0) });
  function readPose(name, time, loops, pose) {
    const clip = file.clips[name];
    if (!clip) throw new Error(`no movement ${name}`);
    const { first, count, long } = clip;
    const at = (loops ? (((time / long) % 1) + 1) % 1 : clamp(time / long, 0, 1)) * count;
    const i = Math.min(count - 1, Math.floor(at));
    const share = at - i;
    const { turns, hips } = file;
    for (let b = 0; b < file.bones.length; b++) {
      const [a, c] = [(first + i) * wide + b * 4, (first + i + 1) * wide + b * 4];
      q0.set(turns[a], turns[a + 1], turns[a + 2], turns[a + 3]).normalize();
      q1.set(turns[c], turns[c + 1], turns[c + 2], turns[c + 3]).normalize();
      pose.turns[b].slerpQuaternions(q0, q1, share);
    }
    const [a, c] = [(first + i) * 3, (first + i + 1) * 3];
    pose.hips.set(lerp(hips[a], hips[c], share), lerp(hips[a + 1], hips[c + 1], share), lerp(hips[a + 2], hips[c + 2], share)).divideScalar(16000);
  }
  const wanted = createPose();
  const left = createPose();
  const shown = createPose();
  let clipNow = null;
  let blend = 1;
  let clock = Math.random() * 10;
  let blinks = 2;
  let held = 1;
  const [wantedWay, wantedWay2] = [v(0, 0, 0), v(0, 0, 0)];
  const face = { jaw: 0, lids: 0, ears: 0, headUp: 0, headTurn: 0, chest: 0, upright: 0 };
  const AXIS = { x: v(1, 0, 0), y: v(0, 1, 0), z: v(0, 0, 1) };
  const spin = (name, axis, angle) => by[name].quaternion.multiply(turn.setFromAxisAngle(AXIS[axis], angle));
  const [place, rotation, scale] = [v(0, 0, 0), new THREE.Quaternion(), v(0, 0, 0)];

  function follow(part) {
    const bone = part.bone_;
    part.piece.position.copy(part.offset).applyMatrix4(bone.matrixWorld);
    bone.matrixWorld.decompose(place, part.piece.rotation, scale);
  }
  function takeOff(part) {
    part.isWorn = part.piece.worn = false;
    part.bone_.scale.setScalar(1e-5);
    part.piece.changed = true;
  }

  return {
    who, root, mesh, joints, parts, bones: by, paint: paint.uniforms,
    pieces: parts.map((p) => p.piece),
    triangles: merged.index.count / 3,

    // at: the feet. facing: as of creatures, 0 looks along -z. clip, time (in it, seconds), loops.
    // show: jaw (0 shut, 1 a roar), lids (1 shut), ears (1 flat back), headUp, headTurn (radians), chest (0 to 1).
    // tail: how strongly and how fast it swings; still holds it quite still (the false foxes).
    update(dt, { at, facing: yaw = 0, clip = 'idle', time = null, loops = true, lean = 0, show = {}, tail = {} }) {
      clock += dt;
      if (clip !== clipNow) {
        for (let b = 0; b < left.turns.length; b++) left.turns[b].copy(shown.turns[b]);
        left.hips.copy(shown.hips);
        blend = clipNow === null ? 1 : 0;
        clipNow = clip;
      }
      blend = Math.min(1, blend + dt / BLEND);
      readPose(clip, time ?? clock, loops, wanted);
      file.bones.forEach((name, b) => {
        shown.turns[b].slerpQuaternions(left.turns[b], wanted.turns[b], blend);
        by[name].quaternion.copy(shown.turns[b]);
      });
      shown.hips.lerpVectors(left.hips, wanted.hips, blend);
      by.pelvis.position.copy(joints.pelvis).add(shown.hips);
      // the face goes softly to what is wanted
      const ease = 1 - Math.exp(-dt * 12);
      for (const key of Object.keys(face)) face[key] += ((show[key] ?? 0) - face[key]) * ease;
      blinks -= dt;
      if (blinks < -0.16) blinks = 2 + Math.random() * 3.5;
      const blink = blinks < 0 ? Math.sin((-blinks / 0.16) * Math.PI) : 0;
      // a back that is straightened out of what the movement does
      spin('spine_01', 'x', -0.3 * face.upright);
      spin('spine_02', 'x', -0.25 * face.upright);
      spin('spine_03', 'x', -0.16 * face.chest);
      spin('neck_01', 'x', -0.28 * face.headUp);
      spin('neck_01', 'y', 0.45 * face.headTurn);
      spin('Head', 'x', -0.45 * face.headUp);
      spin('Head', 'y', 0.55 * face.headTurn);
      by.jaw.quaternion.identity();
      spin('jaw', 'x', 0.52 * face.jaw);
      by.lids.scale.y = 1 - 0.93 * Math.max(blink, face.lids);
      for (const [side, s] of [['L', 1], ['R', -1]]) {
        const ear = by[`ear${side}`];
        ear.quaternion.identity();
        const twitch = Math.max(0, Math.sin(clock * 0.9 + s * 2.1) - 0.97) * 7;
        spin(ear.name, 'x', -1.0 * face.ears - twitch * 0.5);
        spin(ear.name, 'z', -s * (0.45 * face.ears + twitch * 0.3));
      }
      const { swing = 0.16, pace = 2.2, lift = 0, still = false } = tail;
      for (let i = 0; i < 5; i++) {
        const bone = by[`tail${i}`];
        bone.quaternion.identity();
        if (still) continue;
        spin(bone.name, 'y', Math.sin(clock * pace - i * 0.7) * swing);
        spin(bone.name, 'x', lift * 0.3 + Math.sin(clock * pace * 0.6 - i * 0.5) * swing * 0.25);
      }
      root.position.copy(at);
      root.rotation.set(lean, yaw + Math.PI, 0, 'YXZ');
      root.updateMatrixWorld(true);
      // In the movements of rest the staff stands upright and the shield looks ahead; in a blow they go with the arm.
      held += ((RESTING.includes(clip) ? 1 : 0) - held) * ease;
      parts.forEach((part, i) => {
        if (!part.isWorn) return;
        if (part.rest) {
          part.bone_.parent.getWorldQuaternion(rotation).invert();
          wantedWay.copy(part.rest).normalize().applyQuaternion(root.quaternion).applyQuaternion(rotation);
          turn.setFromUnitVectors(wantedWay2.copy(part.axis).normalize(), wantedWay);
          part.bone_.quaternion.identity().slerp(turn, held);
          part.bone_.updateMatrixWorld(true);
        }
        if (part.piece.state !== 'solid') { takeOff(part); return; } // something has taken it off him
        follow(part);
        paint.uniforms.frost.value[i + 1] = part.piece.frost;
      });
    },

    has: (group) => parts.some((p) => p.group === group && p.isWorn),
    // The pieces of a group come off and fall. Returns them.
    breakOff(group, velocity = v(0, 0, 0), spread = 1.5) {
      const off = [];
      for (const part of parts) {
        if (part.group !== group || !part.isWorn) continue;
        follow(part);
        takeOff(part);
        place.set((Math.random() - 0.5) * spread, Math.random() * spread * 0.6, (Math.random() - 0.5) * spread).add(velocity);
        loosen(part.piece, place);
        off.push(part.piece);
      }
      return off;
    },
    // 2: his mane shines gold
    setForm(next) { paint.uniforms.mane.value = next === 2 ? 1 : 0; },
    jointAt: (name, out) => out.setFromMatrixPosition(by[name].matrixWorld),
    set isVisible(value) { root.visible = value; },
    get isVisible() { return root.visible; },
    dispose() {
      scene.remove(root);
      if (!figure.merged) mesh.geometry.dispose(); // the shared one stays for the next
      mesh.skeleton.dispose(); // the picture of the bones is its own
      paint.material.dispose();
    },
  };
}
