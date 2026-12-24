// What the people wear and carry, and their heads and hair. All made in code, put on the bodies of people.bin.
// Every part goes on one bone, or on several with shares. Metres; the person stands with arms stretched out, looking to +z.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const FRONT = new THREE.Vector3(0, 0, 1);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
export const WHITE = [0.03, 0.03]; // here the picture of each face is white

// Collects parts into one geometry. bones: { name: THREE.Vector3 }, where they are.
export function createMould(names, bones) {
  const data = { position: [], normal: [], color: [], uv: [], skinIndex: [], skinWeight: [], index: [] };
  const color = new THREE.Color();
  const normal = new THREE.Vector3();
  const place = new THREE.Vector3();

  // on: the name of a bone, or a function that gives [[name, share], ...] for a place
  function add(geometry, tint, on, { at = null, turn = null, size = null, isFace = false } = {}) {
    const matrix = new THREE.Matrix4().compose(
      at ? new THREE.Vector3(...at) : new THREE.Vector3(),
      turn?.isQuaternion ? turn : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turn ?? [0, 0, 0]))),
      size ? new THREE.Vector3(...[size].flat(), ...(Array.isArray(size) ? [] : [size, size])) : new THREE.Vector3(1, 1, 1),
    );
    const normals = new THREE.Matrix3().getNormalMatrix(matrix);
    const { position, normal: flat, uv } = geometry.attributes;
    const first = data.position.length / 3;
    for (let i = 0; i < position.count; i++) {
      place.fromBufferAttribute(position, i).applyMatrix4(matrix);
      normal.fromBufferAttribute(flat, i).applyMatrix3(normals).normalize();
      data.position.push(place.x, place.y, place.z);
      data.normal.push(normal.x, normal.y, normal.z);
      color.set(typeof tint === 'function' ? tint(place) : tint);
      data.color.push(color.r, color.g, color.b);
      data.uv.push(...(isFace ? [uv.getX(i), uv.getY(i)] : WHITE));
      const shares = typeof on === 'function' ? on(place) : [[on, 1]];
      const whole = shares.reduce((sum, [, share]) => sum + share, 0);
      for (let k = 0; k < 4; k++) {
        data.skinIndex.push(shares[k] ? names.indexOf(shares[k][0]) : 0);
        data.skinWeight.push(shares[k] ? shares[k][1] / whole : 0);
      }
    }
    const corners = geometry.index ? [...geometry.index.array] : Array.from({ length: position.count }, (_, i) => i);
    for (const corner of corners) data.index.push(first + corner);
  }

  return {
    bones, add,
    // A body of the file: its corners keep their own shares.
    addBody({ position, normal: flat, joints, weights, region, shade, index }, { skirt, belly = 0, ...look }) {
      const tints = tintsOf(look);
      const isSleeve = (i) => region[i] === 2 && bones.upperarm_l.x + 0.1 > Math.abs(position[i * 3] / 16000) && look.body === 'manPeasant'; // his shirt must not look through the coat
      const waist = bones.spine_01.y;
      const isHidden = (i) => skirt && region[i] === 3 && position[i * 3 + 1] / 16000 > waist - skirt[1] * 0.7; // legs under a skirt
      const first = data.position.length / 3;
      const palette = tints.map((tint) => new THREE.Color(tint));
      for (let i = 0; i < region.length; i++) {
        const [x, y, z] = [0, 1, 2].map((k) => position[i * 3 + k] / 16000);
        const round = Math.abs(x) < 0.25 ? belly * Math.exp(-((y - waist - 0.04) ** 2) / 0.022) : 0;
        data.position.push(x * (1 + round * 0.22), y, z + round * (z > -0.02 ? 0.13 * (1 - (x / 0.22) ** 2) : 0));
        const isNeck = region[i] === 0 && y > waist + 0.2 && Math.abs(x) < 0.11;
        const way = [flat[i * 3] / 127, (flat[i * 3 + 1] / 127) * (isNeck ? 0.3 : 1), flat[i * 3 + 2] / 127 + (isNeck ? 0.5 : 0)];
        const long = Math.hypot(...way) || 1;
        data.normal.push(...way.map((n) => n / long));
        color.copy(palette[isSleeve(i) ? 1 : region[i]]).multiplyScalar(region[i] === 0 || region[i] === 7 ? 1 : Math.max(0.6, shade[i] / 180));
        data.color.push(color.r, color.g, color.b);
        data.uv.push(...WHITE);
        for (let k = 0; k < 4; k++) {
          data.skinIndex.push(joints[i * 4 + k]);
          data.skinWeight.push(weights[i * 4 + k] / 255);
        }
      }
      for (let i = 0; i < index.length; i += 3) {
        if (isHidden(index[i]) && isHidden(index[i + 1]) && isHidden(index[i + 2])) continue;
        data.index.push(first + index[i], first + index[i + 1], first + index[i + 2]);
      }
    },
    finish() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(data.skinIndex, 4));
      geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(data.skinWeight, 4));
      geometry.setIndex(data.index);
      return geometry;
    },
  };
}

// A surface from a function of two numbers from 0 to 1, which returns a place, and perhaps uv after it
export function surface(across, down, at) {
  const [position, uv, index] = [[], [], []];
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const [x, y, z, u = 0, v = 0] = at(i / across, j / down);
    position.push(x, y, z);
    uv.push(u, v);
    if (i === 0 || j === 0) continue;
    const n = j * (across + 1) + i;
    index.push(n - across - 2, n - 1, n - across - 1, n - across - 1, n - 1, n);
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// Something round about the upright axis. line: [radius, height]... from the top down
const round = (line, sides = 14, bend = null) => surface(sides, line.length - 1, (u, v) => {
  const [r, y] = line[Math.round(v * (line.length - 1))];
  const angle = u * Math.PI * 2;
  const place = [Math.sin(angle) * r, y, Math.cos(angle) * r];
  return bend ? bend(place, angle) : place;
});

// A lock of hair, or anything that gets thinner along a bent line through three places
function lock(from, over, to, thick, { sides = 6, steps = 5, flat = 1, end = 0.12 } = {}) {
  const curve = new THREE.QuadraticBezierCurve3(...[from, over, to].map((p) => new THREE.Vector3(...p)));
  const [middle, way, side, out] = Array.from({ length: 4 }, () => new THREE.Vector3());
  return surface(sides, steps, (u, v) => {
    curve.getPoint(v, middle);
    curve.getTangent(v, way);
    side.crossVectors(way, Math.abs(way.z) > 0.95 ? UP : FRONT).normalize();
    out.crossVectors(side, way);
    const r = thick * lerp(1, end, v ** 1.6) * (v === 0 ? 0.4 : 1);
    const angle = u * Math.PI * 2;
    return middle.clone().addScaledVector(side, Math.cos(angle) * r).addScaledVector(out, Math.sin(angle) * r * flat).toArray();
  });
}
const ball = (r, detail = 8) => new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7));
const rod = (r, long, sides = 6, top = r) => new THREE.CylinderGeometry(top, r, long, sides);
const box = (...size) => new THREE.BoxGeometry(...size);

// ---- The head. jaw: how much narrower it gets below, chin: how far down it goes, nose and cheeks: how big
const HEAD = { wide: 0.118, high: 0.145, deep: 0.124 };
export const headMiddle = ({ Head }) => [0, Head.y + 0.115, Head.z + 0.045];

// Where the skin of a head is, for a direction from its middle
export function headAt(x, y, z, { jaw = 0.34, chin = 0, nose = 1, cheeks = 0, wide = 1 } = {}) {
  const low = Math.max(0, -y);
  const taper = 1 - jaw * low ** 1.7 + cheeks * 0.12 * Math.exp(-((y + 0.35) ** 2) / 0.06);
  const px = x * HEAD.wide * wide * taper;
  const py = y * HEAD.high * (1 + chin * 0.16 * low * low);
  let pz = z * HEAD.deep * (z > 0 ? 0.92 + 0.08 * Math.abs(y) : 1.04);
  if (z > 0) {
    pz += low * low * 0.018 * z; // the chin comes forward a little
    pz += 0.021 * nose * Math.exp(-(x * x) / 0.011 - ((y + 0.2) ** 2) / 0.02) * z;
  }
  return [px, py, pz];
}
const directionOf = (u, v) => {
  const [around, down] = [u * Math.PI * 2, v * Math.PI];
  return [-Math.sin(around) * Math.sin(down), Math.cos(down), -Math.cos(around) * Math.sin(down)]; // the seam is behind
};
// Where a place of the front is on the picture of the face
export function faceUv(px, py, isBehind) {
  let [u, v] = [px / (HEAD.wide * 2.5), py / (HEAD.high * 2.5)];
  if (isBehind) {
    const far = Math.max(Math.abs(u), Math.abs(v), 0.01);
    if (far < 0.44) [u, v] = [(u / far) * 0.44, (v / far) * 0.44];
  }
  return [0.5 + u, 0.5 + v];
}

function addHead(mould, look, isNear) {
  const at = headMiddle(mould.bones);
  const skull = surface(isNear ? 22 : 10, isNear ? 18 : 8, (u, v) => {
    const [x, y, z] = directionOf(u, v);
    const place = headAt(x, y, z, look.head);
    return [...place, ...faceUv(place[0], place[1], z < 0)];
  });
  const { normal } = skull.attributes; // what looks down does so less, or there would be a hard shadow under the chin
  for (let i = 0; i < normal.count; i++) if (normal.getY(i) < 0) normal.setY(i, normal.getY(i) * 0.3);
  mould.add(skull, '#ffffff', 'Head', { at, isFace: true });
  if (isNear) for (const side of [-1, 1]) mould.add(ball(0.03, 7), look.skin, 'Head', { at: [at[0] + side * HEAD.wide * 0.97 * (look.head?.wide ?? 1), at[1] - 0.012, at[2] - 0.006], size: [0.45, 1.05, 0.75], turn: [0, side * 0.4, side * -0.15] });
}

// ---- Hair: a shell over the head down to a line, with a torn edge. line(angle) gives how far down, as y of the direction; 0 is in front.
function shell(line, { thick = 1.09, torn = 0.1, spikes = 9, head, sides = 26, rows = 7, lift = 0 }) {
  return surface(sides, rows, (u, v) => {
    const angle = (u - 0.5) * Math.PI * 2;
    const zigzag = Math.abs(((u * spikes) % 1) - 0.5) * 2;
    const low = line(angle) + torn * zigzag;
    const isIn = v === 1;
    const y = Math.cos(Math.min(1, v / ((rows - 1) / rows)) * Math.acos(clamp(low, -0.98, 0.98)));
    const flat = Math.sqrt(1 - y * y);
    const place = headAt(Math.sin(angle) * flat, y, Math.cos(angle) * flat, { ...head, nose: 0 });
    const out = isIn ? 0.95 : thick + 0.025 * zigzag * v;
    return [place[0] * out, place[1] * out + (isIn ? 0 : lift * Math.max(0, y)), place[2] * out];
  });
}
const front = (angle) => (1 + Math.cos(angle)) / 2; // 1 in front, 0 behind
const LINES = {
  short: (angle) => lerp(-0.45, 0.42, smoothstep(front(angle), 0.45, 0.8)),
  long: (angle) => lerp(-0.86, 0.36, smoothstep(front(angle), 0.55, 0.85)),
  bald: (angle) => lerp(-0.4, 1.4, smoothstep(front(angle), 0.35, 0.62)), // only at the back and the sides
  pulled: (angle) => lerp(-0.6, 0.55, smoothstep(front(angle), 0.4, 0.75)),
};

function addHair(mould, { hair, head = {}, hairColor, hat }, isNear) {
  if (!hair) return;
  const at = headMiddle(mould.bones);
  const put = (geometry, own = {}) => mould.add(geometry, own.color ?? hairColor, own.on ?? 'Head', { at, ...own });
  const kind = { short: 'short', messy: 'short', long: 'long', plait: 'pulled', bun: 'pulled', tail: 'pulled', bald: 'bald', curls: 'short' }[hair];
  const grid = isNear ? {} : { sides: 12, rows: 4 };
  if (kind === 'bald') {
    put(surface(isNear ? 18 : 8, 5, (u, v) => { // a wreath of hair from ear to ear
      const angle = Math.PI + (u - 0.5) * Math.PI * 1.25;
      const y = lerp(0.3, -0.42, v);
      const flat = Math.sqrt(1 - y * y);
      const place = headAt(Math.sin(angle) * flat, y, Math.cos(angle) * flat, head);
      const out = v === 0 || v === 1 || u === 0 || u === 1 ? 0.97 : 1.13;
      return place.map((n) => n * out);
    }));
    return;
  }
  put(shell(LINES[kind], { head, torn: hair === 'messy' ? 0.2 : 0.12, spikes: hair === 'messy' ? 11 : 8, thick: hat ? 1.06 : 1.1, lift: hat ? 0 : 0.012, ...grid }));
  const w = HEAD.wide * (head.wide ?? 1);
  const under = hat ? 0.045 : 0; // or they would stick out of the hat
  if (isNear) { // locks over the forehead and before the ears
    const fringe = { short: [-0.6, -0.2, 0.25, 0.65], messy: [-0.75, -0.35, 0.05, 0.4, 0.75], curls: [], long: [-0.7, -0.3, 0.35, 0.75], plait: [-0.75, 0.75], bun: [-0.8, 0.8], tail: [-0.6, 0.1, 0.7] }[hair];
    for (const x of fringe) put(lock([x * w * 0.7, 0.115 - under, 0.075], [x * w * 1.05, 0.1 - under, 0.135 - under * 0.3], [x * w * 1.2, 0.035 - Math.abs(x) * 0.03, 0.128 - Math.abs(x) * 0.045], 0.026, { flat: 0.6 }));
    if (kind !== 'short') for (const side of [-1, 1]) put(lock([side * w * 0.86, 0.07, 0.07], [side * w * 1.22, 0, 0.075], [side * w * 0.98, -0.13, 0.06], 0.021, { flat: 0.7 }));
  }
  if (hair === 'messy' && !hat && isNear) for (const [x, z, h] of [[-0.05, 0, 0.19], [0.03, 0.02, 0.2], [0.07, -0.05, 0.17], [-0.01, -0.07, 0.18]]) put(lock([x, 0.12, z], [x * 1.4, h, z], [x * 2.1 + 0.02, h + 0.012, z - 0.03], 0.03));
  if (hair === 'curls') for (let i = 0; i < (isNear ? 26 : 9); i++) {
    const [y, angle] = [1 - ((i + 0.5) / (isNear ? 26 : 9)) * 1.25, i * 2.4];
    if (y < 0.25 && Math.cos(angle) > 0.35) continue;
    const flat = Math.sqrt(1 - y * y);
    put(ball(0.042, 6), { at: headAt(Math.sin(angle) * flat, y, Math.cos(angle) * flat, head).map((n, k) => n * 1.08 + at[k]) });
  }
  if (hair === 'long') for (const x of isNear ? [-0.8, -0.4, 0, 0.4, 0.8] : [0]) put(lock([x * w, 0, -0.09], [x * w * 1.35, -0.13, -0.15], [x * w * 1.1, -0.3 + Math.abs(x) * 0.05, -0.1], isNear ? 0.05 : 0.09, { flat: 0.6, end: 0.25 }), { on: (p) => [['Head', smoothstep(p.y, at[1] - 0.28, at[1] - 0.05) + 0.25], ['spine_03', 1 - smoothstep(p.y, at[1] - 0.3, at[1] - 0.12)]] });
  if (hair === 'bun') put(ball(0.062, isNear ? 10 : 6), { at: [0, at[1] + 0.09, at[2] - 0.125], size: [1.05, 0.95, 0.9] });
  if (hair === 'tail') put(lock([0, 0.07, -0.11], [0, 0.06, -0.26], [0, -0.24, -0.2], 0.048, { end: 0.2 }));
  if (hair === 'plait') for (let i = 0; i < 8; i++) put(ball(0.036 - i * 0.0018, isNear ? 7 : 5), { at: [0.075 + Math.sin(i) * 0.006, at[1] - 0.085 - i * 0.042, at[2] - 0.06 + Math.min(1, i / 3) * 0.13], size: [1, 1.05, 0.85], on: i < 3 ? 'Head' : 'spine_03' });
}

function addBeard(mould, { beard, head = {}, hairColor }, isNear) {
  if (!beard) return;
  const at = headMiddle(mould.bones);
  const put = (geometry, own = {}) => mould.add(geometry, hairColor, 'Head', { at, ...own });
  const isLong = beard === 'long';
  if (beard === 'full' || isLong) {
    put(surface(isNear ? 16 : 8, isNear ? 7 : 4, (u, v) => { // from ear to ear and down over the chin
      const angle = (u - 0.5) * Math.PI * 1.08;
      const middle = Math.cos(angle);
      const top = lerp(-0.02, -0.5, smoothstep(middle, 0.35, 0.9));
      const y = lerp(top, -0.97, Math.min(1, v * 1.15));
      const flat = Math.sqrt(1 - y * y);
      const place = headAt(Math.sin(angle) * flat, y, Math.cos(angle) * flat, { ...head, nose: 0 });
      const out = v === 0 || u === 0 || u === 1 ? 0.98 : 1.1 + 0.05 * Math.abs(((u * 6) % 1) - 0.5);
      const hang = (isLong ? 0.02 : 0.012) * v;
      return [place[0] * out, place[1] * out - hang, place[2] * out + 0.012 * middle * v];
    }));
    if (isLong) for (const [x, down, thick] of isNear ? [[0, -0.42, 0.055], [-0.05, -0.34, 0.042], [0.05, -0.35, 0.042], [-0.075, -0.25, 0.03], [0.075, -0.26, 0.03]] : [[0, -0.4, 0.07]]) {
      put(lock([x, -0.09, 0.09], [x * 1.3, down * 0.6, 0.155], [x * 0.5, down, 0.1], thick, { flat: 0.6 }));
    }
  }
  for (const side of [-1, 1]) { // and above the mouth
    const long = { full: 0.055, long: 0.075, moustache: 0.095, curled: 0.1 }[beard];
    if (!long) continue;
    const up = beard === 'curled' ? 0.03 : -0.03;
    put(lock([side * 0.003, -0.05, 0.127], [side * long * 0.6, -0.052, 0.137], [side * long, -0.058 + up, 0.098], beard === 'moustache' ? 0.021 : 0.017, { flat: 0.7 }));
  }
}

// ---- Hats. Each is made at the top of a head that is 1 wide; the middle of the head is 0.
const HATS = {
  // of straw, wide, with a band
  straw: (put, [color, band]) => {
    put(round([[0.004, 0.2], [0.07, 0.195], [0.108, 0.165], [0.122, 0.08]]), color);
    put(round([[0.126, 0.105], [0.129, 0.072]]), band);
    put(round([[0.12, 0.082], [0.2, 0.07], [0.272, 0.048], [0.272, 0.04], [0.2, 0.058], [0.11, 0.066]], 20, ([x, y, z], a) => [x, y + 0.016 * Math.sin(a * 3 + 1), z]), color);
  },
  // tall and soft, of a baker
  toque: (put, [color]) => {
    put(round([[0.004, 0.31], [0.09, 0.305], [0.145, 0.27], [0.152, 0.225], [0.115, 0.17], [0.121, 0.165], [0.124, 0.07]], 18, ([x, y, z], a) => {
      const puff = 1 + 0.05 * Math.sin(a * 6) * smoothstep(y, 0.17, 0.23);
      return [x * puff + 0.03 * smoothstep(y, 0.16, 0.3), y, z * puff];
    }), color);
  },
  // flat, with a peak
  cap: (put, [color, band]) => {
    put(round([[0.004, 0.168], [0.08, 0.165], [0.138, 0.14], [0.146, 0.115], [0.123, 0.08], [0.118, 0.06]], 16, ([x, y, z]) => [x * 1.02, y - z * 0.12, z * 1.06]), color);
    put(surface(8, 2, (u, v) => { const a = (u - 0.5) * 2.1; const r = lerp(0.115, 0.185, v); return [Math.sin(a) * r * 0.92, 0.072 - v * 0.022 - 0.01 * Math.cos(a * 2), Math.cos(a) * r]; }), band, THREE.DoubleSide);
  },
  // of iron, with a brim, of a watchman
  kettle: (put, [color, band]) => {
    put(round([[0.004, 0.198], [0.055, 0.19], [0.1, 0.16], [0.126, 0.11], [0.13, 0.076]]), color);
    put(round([[0.128, 0.084], [0.165, 0.062], [0.205, 0.036], [0.205, 0.028], [0.12, 0.066]], 18), color);
    put(round([[0.132, 0.104], [0.134, 0.082]]), band);
    put(ball(0.014, 6), band, { at: [0, 0.2, 0] });
  },
  // soft and wide, with a long feather
  feather: (put, [color, band, plume]) => {
    put(round([[0.004, 0.185], [0.06, 0.2], [0.104, 0.182], [0.118, 0.13], [0.124, 0.075]], 16, ([x, y, z]) => [x, y - 0.02 * Math.exp(-(x * x) / 0.0012), z]), color);
    put(round([[0.128, 0.112], [0.13, 0.078]]), band);
    put(round([[0.12, 0.086], [0.18, 0.078], [0.232, 0.076], [0.234, 0.066], [0.18, 0.066], [0.11, 0.07]], 20, ([x, y, z], a) => [x, y + 0.045 * Math.max(0, Math.sin(a)) ** 2 - 0.012 * Math.cos(a), z]), color);
    put(lock([0.118, 0.09, 0.03], [0.2, 0.26, -0.03], [0.13, 0.32, -0.2], 0.03, { flat: 0.3, steps: 7 }), plume);
  },
  // old and floppy, with a bent top
  floppy: (put, [color, band]) => {
    put(round([[0.004, 0.31], [0.03, 0.3], [0.062, 0.235], [0.098, 0.16], [0.124, 0.075]], 16, ([x, y, z]) => { const up = smoothstep(y, 0.12, 0.31); return [x + 0.05 * up * up, y - 0.03 * up, z - 0.09 * up * up]; }), color);
    put(round([[0.128, 0.108], [0.131, 0.076]]), band);
    put(round([[0.12, 0.084], [0.19, 0.066], [0.262, 0.03], [0.262, 0.022], [0.19, 0.054], [0.11, 0.068]], 20, ([x, y, z], a) => [x, y + 0.022 * Math.sin(a * 2 + 0.7) + 0.01 * Math.sin(a * 5), z]), color);
  },
  // a cloth bound around the hair, with a knot behind
  kerchief: (put, [color], head) => {
    put(shell((angle) => lerp(-0.42, 0.5, smoothstep(front(angle), 0.3, 0.75)), { head, thick: 1.13, torn: 0, sides: 20, rows: 6 }), color);
    put(ball(0.028, 7), color, { at: [0, -0.045, -0.145] });
    for (const side of [-1, 1]) put(lock([0, -0.045, -0.145], [side * 0.04, -0.07, -0.18], [side * 0.05, -0.16, -0.165], 0.026, { flat: 0.35, end: 0.6 }), color);
  },
  // a cap of wool that is too long
  wool: (put, [color, band]) => {
    put(round([[0.004, 0.225], [0.045, 0.215], [0.095, 0.175], [0.126, 0.11], [0.132, 0.05]], 16, ([x, y, z]) => [x, y, z - 0.05 * smoothstep(y, 0.14, 0.225)]), color);
    put(round([[0.128, 0.075], [0.142, 0.066], [0.142, 0.022], [0.12, 0.012]], 16), band);
    put(ball(0.028, 7), band, { at: [0, 0.232, -0.055] });
  },
};
export function addHat(mould, { hat, head = {} }) {
  if (!hat) return;
  const [kind, ...colors] = hat;
  const middle = headMiddle(mould.bones);
  const wide = Math.max(1, head.wide ?? 1);
  HATS[kind]((geometry, color, { at = [0, 0, 0] } = {}) => mould.add(geometry, color, 'Head', { at: at.map((n, i) => n * (i === 0 ? wide : 1) + middle[i]), size: kind === 'kerchief' ? 1 : [wide * 1.02, 1, 1.06], turn: [kind === 'kerchief' ? 0 : -0.1, 0, 0] }), colors, head);
}
// A hat of its own, that somebody has lost
export function hatGeometry(hat) {
  const mould = createMould(['Head'], { Head: new THREE.Vector3(0, -0.2, -0.045) });
  addHat(mould, { hat });
  return mould.finish();
}

// ---- Clothes that the bodies of the file do not have
// Where a skirt, an apron or a coat hangs: from the hips it follows the legs
const hangs = (top, long) => (p) => {
  const down = clamp((top - p.y) / long, 0, 1);
  const side = smoothstep(p.x, -0.14, 0.14);
  const legs = down * 0.75;
  return [['pelvis', 1 - legs + 0.001], ['thigh_l', legs * side], ['thigh_r', legs * (1 - side)]];
};
function addClothes(mould, look, isNear) {
  const { skirt, apron, cloak, scarf, belly = 0 } = look;
  const waist = mould.bones.spine_01.y - 0.015;
  const sides = isNear ? 24 : 10;
  const folds = (angle, down) => 1 + 0.055 * Math.sin(angle * 9) * down;
  if (look.body.endsWith('Ranger')) mould.add(round([[0.122, 0.2], [0.124, 0.1], [0.13, -0.02]], isNear ? 14 : 7, ([x, y, z]) => [x, y, z * 0.78]), look.colors.leather, 'spine_01', { at: [0, waist, -0.012] }); // or one would look through between the belts
  if (skirt) {
    const [color, long, hem = color] = skirt;
    for (const [tint, from, to, rows] of [[color, 0, 0.9, isNear ? 7 : 3], [hem, 0.9, 1, 1]]) mould.add(surface(sides, rows, (u, v) => {
      const angle = u * Math.PI * 2;
      const down = lerp(from, to, v);
      const r = lerp(0.15, 0.31, down ** 0.7) * folds(angle, down);
      return [Math.sin(angle) * r * (1 + belly * 0.15 * (1 - down)), waist + 0.01 - down * long, Math.cos(angle) * r * 0.92 - 0.02 + belly * 0.1 * (1 - down) * Math.max(0, Math.cos(angle))];
    }), tint, hangs(waist, long));
  }
  if (apron) {
    const [color, long, hasBib] = apron;
    const top = hasBib ? waist + 0.28 : waist + 0.02;
    mould.add(surface(isNear ? 10 : 4, isNear ? 9 : 4, (u, v) => {
      const y = lerp(top, waist - long, v);
      const down = clamp((waist - y) / 0.6, 0, 1);
      const up = clamp((y - waist) / 0.28, 0, 1);
      const angle = (u - 0.5) * lerp(2.1, 1.1, up);
      const r = (skirt ? lerp(0.165, 0.335, down ** 0.7) : lerp(0.17, 0.215, down)) + belly * 0.12 * (1 - down) * (1 - up * 0.7);
      return [Math.sin(angle) * r, y, Math.cos(angle) * r * (skirt ? 0.93 : 1) - 0.008 - up * 0.03];
    }), color, (p) => (p.y > waist ? [['spine_02', 1]] : hangs(waist, 0.6)(p)));
    if (isNear) mould.add(round([[0.158, 0.02], [0.166, 0], [0.158, -0.022]], 18, ([x, y, z]) => [x * (1 + belly * 0.3), y, z * (0.9 + belly * 0.5)]), color, 'spine_01', { at: [0, waist, -0.012] });
  }
  if (cloak) {
    const [color, long, inside = color] = cloak;
    const top = mould.bones.neck_01.y - 0.02;
    for (const [tint, out] of [[color, 0], [inside, -0.012]]) {
      const cloth = surface(isNear ? 16 : 7, isNear ? 8 : 4, (u, v) => {
        const angle = Math.PI + (u - 0.5) * lerp(3.9, 3.4, v);
        const shoulder = smoothstep(v, 0, 0.16);
        const r = lerp(0.075, 0.2, shoulder) + 0.13 * v + out;
        const fold = 1 + 0.05 * Math.sin(angle * 8) * v;
        return [Math.sin(angle) * r * fold * lerp(1, 1.12, shoulder * (1 - v)), top - (v * long) ** 1.05 + 0.02 * (1 - shoulder), Math.cos(angle) * r * fold * 0.95 - 0.045];
      });
      if (out < 0) cloth.setIndex([...cloth.index.array].reverse());
      mould.add(cloth, tint, (p) => { const down = clamp((top - p.y) / long, 0, 1); return [['spine_03', Math.max(0.001, 1 - down * 1.6)], ['pelvis', down]]; });
    }
  }
  if (scarf) {
    const neck = mould.bones.neck_01;
    mould.add(new THREE.TorusGeometry(0.082, 0.034, isNear ? 7 : 4, isNear ? 14 : 7), scarf, 'spine_03', { at: [0, neck.y + 0.005, neck.z + 0.022], turn: [Math.PI / 2 + 0.25, 0, 0], size: [1.05, 1.15, 1] });
    if (isNear) mould.add(lock([0.05, neck.y - 0.01, 0.07], [0.07, neck.y - 0.12, 0.17], [0.06, neck.y - 0.27, 0.14], 0.035, { flat: 0.4, end: 0.8 }), scarf, 'spine_03');
  }
}

// ---- Tools, in the right hand, along a line through the fist: front is where the thumb points. [geometry, colour, place on that line, own turn]
const WOOD = '#9a6b3f';
const IRON = '#7d8794';
const LINE = new THREE.Quaternion().setFromUnitVectors(UP, FRONT);
const TOOLS = {
  hammer: (put) => { put(rod(0.014, 0.42), WOOD, 0.1); put(box(0.07, 0.075, 0.17), IRON, 0.31); },
  // The long ones are held upright or slanting; their lower end is as far below the fist as the ground is.
  rake: (put) => {
    put(rod(0.015, 1.75), WOOD, -0.34);
    put(box(0.42, 0.03, 0.03), WOOD, -1.21);
    for (let i = 0; i < 6; i++) put(rod(0.008, 0.08, 4), WOOD, -1.215, [-0.18 + i * 0.072, -0.045], [Math.PI / 2, 0, 0]);
  },
  broom: (put) => { put(rod(0.014, 1.35), WOOD, -0.25); put(rod(0.095, 0.3, 9, 0.03), '#d9b25a', -1.05); put(rod(0.034, 0.04, 8), '#a3322a', -0.9); },
  staff: (put) => { put(rod(0.018, 1.75, 7, 0.024), '#7a5334', -0.12); put(ball(0.045, 7), '#7a5334', 0.77); put(ball(0.024, 6), '#8fd0c8', 0.82); },
  spear: (put) => { put(rod(0.016, 2.1), WOOD, 0.05); put(new THREE.ConeGeometry(0.045, 0.24, 4), IRON, 1.21); put(ball(0.03, 6), '#c9553f', 1.07); },
  axe: (put) => { put(rod(0.016, 0.8), WOOD, 0.18); put(box(0.03, 0.15, 0.2), IRON, 0.5, [0, 0.07]); },
  rod: (put) => { put(rod(0.016, 2.3, 5, 0.005), '#a8804a', 0.95); put(rod(0.0022, 1.5, 3), '#eef4f6', 2.08, [0, -0.75], [Math.PI / 2, 0, 0]); put(ball(0.022, 6), '#d8433b', 2.08, [0, -1.5]); },
  spoon: (put) => { put(rod(0.012, 0.42), WOOD, 0.12); put(ball(0.035, 7), WOOD, 0.35); },
};
function addTool(mould, { tool }, isNear) {
  if (!tool || (!isNear && !['staff', 'spear', 'rake', 'rod', 'broom'].includes(tool))) return;
  const hand = mould.bones.hand_r;
  const fist = [hand.x - 0.085, hand.y - 0.028, hand.z + 0.012];
  const turn = new THREE.Quaternion();
  TOOLS[tool]((geometry, color, along, [x, y] = [0, 0], own = null) => {
    turn.copy(LINE);
    if (own) turn.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...own)));
    mould.add(geometry, color, 'hand_r', { at: [fist[0] + x, fist[1] + y, fist[2] + along], turn });
  });
}

// The regions of the bodies: skin, coat, shirt, trousers, leather, boots, metal, hands
export const tintsOf = ({ skin, gloves, colors: { coat, shirt, trousers, leather, boots } }) => [skin, coat, shirt, trousers, leather, boots, '#b9c0c8', gloves ?? skin];

// One person, whole. body: from the file, see people-view.js
export function personGeometry(names, body, look, isNear) {
  const mould = createMould(names, Object.fromEntries(names.map((name, i) => [name, new THREE.Vector3(...body.bones[i])])));
  mould.addBody(isNear ? body : body.far, look);
  addHead(mould, look, isNear);
  addHair(mould, look, isNear);
  addBeard(mould, look, isNear);
  addHat(mould, look);
  addClothes(mould, look, isNear);
  addTool(mould, look, isNear);
  return mould.finish();
}
