// How she is built: the tall girl as the model came, or the small witch. All numbers in one place.
// The small one is a grown-up of a small kind: about four heads tall, with a round body in a long robe.
import * as THREE from 'three';

const { lerp, clamp, smoothstep } = THREE.MathUtils;

// As the model came. Nothing is changed for her.
export const TALL = { name: 'tall', size: 1, hips: 1, legs: 1, arms: 1, eyeHeight: 1.75 };

// Shares of the tall girl. body: [aside, up, ahead], for the bones that match.
const BODY = [
  [/^(thigh|calf)/, [1, 0.6, 1]],
  [/^(foot|ball)/, [1.12, 1.12, 1.05]],
  [/^(pelvis|spine)/, [0.96, 0.8, 1]],
  [/^neck/, [0.8, 1.05, 0.8]],
  [/^Head/, [1.48, 1.42, 1.44]],
  [/^clavicle/, [0.86, 0.8, 0.9]],
  [/^(upperarm|lowerarm)/, [0.8, 1, 1]], // she stands with stretched arms
  [/^(hand|thumb|index|middle|ring|pinky)/, [1.08, 1.12, 1.12]],
];
const SIZE = 0.9; // and then all of her
const shareOf = (name) => BODY.find(([bones]) => bones.test(name))?.[1] ?? [1, 1, 1];

// Some heights and widths of the tall girl, while she stands with stretched arms
const HEAD_AT = [0, 1.55, -0.011];
const HEIGHTS = { sole: 0, hips: 0.932, chest: 1.291, neck: 1.485, head: 1.55 };
const WIDTHS = [0, 0.029, 0.152, 0.392, 0.641, 0.8];

// The same heights and widths for the small one
const [, LEG] = shareOf('thigh_l');
const [, TRUNK] = shareOf('spine_01');
const [, NECK] = shareOf('neck_01');
const hips = HEIGHTS.hips * LEG + 0.009;
const chest = hips + (HEIGHTS.chest - HEIGHTS.hips) * TRUNK;
const neck = chest + (HEIGHTS.neck - HEIGHTS.chest) * TRUNK;
const head = neck + (HEIGHTS.head - HEIGHTS.neck) * NECK;
const shoulder = 0.029 * 0.96 + (0.152 - 0.029) * 0.86;
const SMALL_WIDTHS = [0, 0.028, shoulder, shoulder + 0.24 * 0.8, shoulder + 0.489 * 0.8, shoulder + 0.489 * 0.8 + 0.16 * 1.08];
const SMALL_HEIGHTS = [0, hips, chest, neck, head];

// Reads a value between known ones, and goes on straight after the last.
function between(from, to, value) {
  let i = from.findIndex((known) => known > value);
  if (i === -1) i = from.length - 1;
  i = Math.max(1, i);
  return lerp(to[i - 1], to[i], (value - from[i - 1]) / (from[i] - from[i - 1]));
}
const upTo = (y) => between(Object.values(HEIGHTS), SMALL_HEIGHTS, y);
const outTo = (x) => Math.sign(x) * between(WIDTHS, SMALL_WIDTHS, Math.abs(x));
const onHead = ([x, y, z]) => {
  const [wide, high, deep] = shareOf('Head');
  return [x * wide, head + (y - HEAD_AT[1]) * high, HEAD_AT[2] + (z - HEAD_AT[2]) * deep];
};
const BLUSH = { at: [0, 0], size: 0.03, least: 0.6 };
const sized = (place) => place.map((value) => value * SIZE);

// Where a place of the tall girl is on the small one. bone: what it hangs on
function placeOn(bone, [x, y, z]) {
  if (bone === 'Head' && y > 1.7) return sized(CLOTHES.hat([x, y + 0.074, z - 0.008])); // the band goes along with the hat
  if (bone === 'Head') return sized(onHead([x, y, z]));
  if (/arm|hand/.test(bone)) return sized([outTo(x), chest + (y - HEIGHTS.chest) * TRUNK, z]);
  if (bone === 'spine_03' && y > HEIGHTS.neck) return sized([x * 0.96, neck + (y - HEIGHTS.neck) * 0.4 - 0.012, z]); // her collar, below her round chin
  return sized([x * 0.96, upTo(y), z]);
}

// How each piece of her clothes is changed. Each takes a corner of the tall girl's.
const CLOTHES = {
  // Round like a bell: wide soon below the belt, and closing a little at the hem
  robe: ([x, y, z]) => {
    const down = clamp((1.09 - y) / 0.96, 0, 1);
    const wide = lerp(1.04, 0.86, down) + 0.3 * Math.sin(Math.PI * down ** 0.75);
    return [x * wide, lerp(upTo(1.09), 0.085, down), (z + 0.02) * wide - 0.02];
  },
  // Short, and round over her shoulders
  cape: ([x, y, z]) => {
    const down = clamp((1.54 - y) / 0.34, 0, 1);
    return [x * lerp(1.02, 0.94, down), lerp(neck + 0.004, upTo(1.225), down), (z + 0.03) * lerp(1, 1.16, down) - 0.03];
  },
  // Too large for her: a wide brim that sinks towards her eyes
  hat: ([x, y, z]) => {
    const [ax, ay, az] = onHead([x, y, z]);
    const up = clamp((y - 1.72) / 0.4, 0, 1);
    const wide = lerp(1.16, 1.28, up);
    return [ax * wide, ay - 0.028 + 0.02 * up, (az + 0.03) * wide - 0.03];
  },
  // Wide sleeves that reach over her wrists
  sleeve: ([x, y, z]) => {
    const down = clamp((Math.abs(x) - 0.35) / 0.275, 0, 1);
    const wide = lerp(1, 1.12, down);
    return [Math.sign(x) * lerp(outTo(0.35), outTo(0.645), down), chest + (1.42 - HEIGHTS.chest) * TRUNK + (y - 1.42) * wide, (z + 0.055) * wide - 0.055];
  },
};

// Her shoulders are small, so the cape may lie close to them.
const CAPE = {
  avoid: [
    ['upperarm_l', 'upperarm_r', 0.075], ['spine_02', 'spine_03', 0.16],
    ['upperarm_l', 'lowerarm_l', 0.07], ['upperarm_r', 'lowerarm_r', 0.07],
  ],
};

// Her hair falls from under the hat and becomes one thick plait with a golden ribbon.
const HAIR = { color: '#6d3f24', light: '#8d5832', dark: '#4c2b1a', ribbon: '#e0ab45' };
const PLAIT = { from: 0.3, ribbon: 0.86, turns: 5 };
const hair = {
  isOwn: true,
  rows: 27,
  columns: 14,
  stiff: 0.05,
  shape(t, angle) {
    const plait = smoothstep(t, PLAIT.from - 0.12, PLAIT.from + 0.03);
    const along = clamp((t - PLAIT.from) / (PLAIT.ribbon - PLAIT.from), 0, 1);
    const lump = Math.abs(Math.sin(along * PLAIT.turns * Math.PI));
    let wide = lerp(0.19 * (1 - 0.25 * smoothstep(t, 0.1, 0.3)), lerp(0.074, 0.05, along) * (0.72 + 0.4 * lump), plait);
    let deep = lerp(0.07, wide * 0.8, plait);
    if (t > PLAIT.ribbon - 0.02) wide = deep = t < PLAIT.ribbon + 0.02 ? 0.026 : 0.05 * Math.sin(Math.PI * (0.25 + 0.75 * (t - PLAIT.ribbon) / (1 - PLAIT.ribbon)));
    const y = lerp(head + 0.17, upTo(1.0), t);
    const back = -0.115 - 0.09 * Math.sin(Math.PI * Math.min(1, t * 1.15));
    const zigzag = plait * (t < PLAIT.ribbon ? 0.012 * Math.sin(along * PLAIT.turns * Math.PI) : 0);
    return sized([Math.sin(angle) * wide + zigzag, y, back + Math.cos(angle) * deep]);
  },
  draw(u, t) {
    if (Math.abs(t - PLAIT.ribbon) < 0.03) return HAIR.ribbon;
    const along = clamp((t - PLAIT.from) / (PLAIT.ribbon - PLAIT.from), 0, 1);
    const strand = t < PLAIT.from || t > PLAIT.ribbon ? Math.cos(u * 44) : Math.cos(u * 30 + along * PLAIT.turns * Math.PI * 2);
    return strand > 0.6 ? HAIR.light : strand < -0.72 ? HAIR.dark : HAIR.color;
  },
};

// A little pouch at her belt and golden earrings
const EAR = [0.112, 1.61, -0.055];
function addMore({ attach, solid }) {
  const [gold, leather, stone] = ['#e0ab45', '#7a4b2a', '#c04bd8'].map(solid);
  for (const side of [-1, 1]) {
    const place = placeOn('Head', [EAR[0] * side, EAR[1], EAR[2]]);
    attach('Head', new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0026, 6, 16).rotateY(Math.PI / 2), gold), ...place);
    attach('Head', new THREE.Mesh(new THREE.OctahedronGeometry(0.0072).scale(1, 1.5, 1), stone), place[0], place[1] - 0.026, place[2]);
  }
  const belt = placeOn('pelvis', [-0.125, 1.035, 0.1]);
  attach('pelvis', new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10).scale(1, 1.05, 0.75), leather), ...belt);
  attach('pelvis', new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 14).rotateX(Math.PI / 2), gold), belt[0], belt[1] + 0.045, belt[2]);
}

export const SMALL = {
  name: 'small',
  size: SIZE,
  hips: (hips / HEIGHTS.hips) * SIZE, // how high her hips are
  legs: LEG * SIZE,
  arms: 0.8 * SIZE,
  eyeHeight: 1.4,
  hairColor: HAIR.color,
  parts: { hair, cape: CAPE },
  calm: { smile: 0.5, open: 0.05 }, // she is always a little glad
  addMore,
  band: 0.95, // her hat band sits higher, where the hat is narrower
  blush: BLUSH,
  place: placeOn,
  shareOf,
  clothes: (name, corner) => sized(CLOTHES[name.replace(/_[lr]$/, '')](corner)),
  girth: (bone) => SIZE * (bone === 'Head' ? 1.44 * 1.19 : /arm/.test(bone) ? 1.06 : 1.04), // of rings around her
};

// Her face, seen from her head. Larger eyes that sit lower, round cheeks, a small chin.
const EYE = { x: 0.047, y: 0.104, wide: 1.2, high: 1.3, near: 0.03, far: 0.062, out: 0.004, down: 0.004 };
const CHEEK = { x: 0.066, y: 0.052, size: 0.055, out: 0.0085 };
export function warpFace(place) {
  const side = Math.sign(place.x) || 1;
  const aside = Math.abs(place.x);
  const ahead = smoothstep(place.z, -0.02, 0.045); // not the back of her head
  const [dx, dy] = [aside - EYE.x, place.y - EYE.y];
  const inEye = ahead * (1 - smoothstep(Math.hypot(dx, dy), EYE.near, EYE.far)) * smoothstep(aside, 0, 0.02);
  let x = aside + inEye * (dx * (EYE.wide - 1) + EYE.out);
  let y = place.y + inEye * (dy * (EYE.high - 1) - EYE.down);
  const cheek = ahead * Math.exp(-(((aside - CHEEK.x) ** 2 + (place.y - CHEEK.y) ** 2) / CHEEK.size ** 2));
  x += CHEEK.out * cheek * smoothstep(aside, 0.02, 0.06);
  const chin = 1 - smoothstep(place.y, -0.002, 0.03);
  y += 0.006 * chin * ahead;
  return place.set(side * x, y, place.z + 0.002 * cheek);
}

// Where her red cheeks are, on the changed face
const [blushX, blushY] = (() => {
  const [wide, high] = shareOf('Head');
  const place = warpFace(new THREE.Vector3(0.06, 0.066, 0.06));
  return [place.x * wide * SIZE, place.y * high * SIZE];
})();
BLUSH.at = [blushX, blushY];

// Builds the model anew after a look. Call it while she stands with stretched arms, at the middle of the world.
export function reshape(root, bones, animations, look) {
  if (root.userData.look === look.name) return root.userData.clips;
  if (root.userData.look) throw new Error('This model has another shape already.');
  root.userData.look = look.name;
  const vector = () => new THREE.Vector3();
  const share = (bone) => vector().fromArray(look.shareOf(bone.name));
  const before = new Map(Object.values(bones).map((bone) => [bone, bone.getWorldPosition(vector())]));
  const after = new Map([[bones.root, vector()]]);
  bones.root.traverse((bone) => {
    if (!bone.isBone || bone === bones.root) return;
    after.set(bone, before.get(bone).clone().sub(before.get(bone.parent)).multiply(share(bone.parent)).add(after.get(bone.parent)));
  });
  // Her soles are on the ground
  const [from, to] = ['ball_l', 'pelvis'].map((name) => bones[name]);
  const lift = before.get(from).y * share(from).y - after.get(from).y;
  for (const [bone, place] of after) if (bone !== bones.root) place.y += lift;
  const hipShare = after.get(to).y / before.get(to).y;

  // The skin goes along with its bones.
  const [at, moved, sum] = [vector(), vector(), vector()];
  const hung = [];
  root.traverse((mesh) => {
    if (mesh.isSkinnedMesh) {
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
      const parts = mesh.skeleton.bones.map((bone) => ({ old: before.get(bone) ?? vector(), now: after.get(bone) ?? vector(), size: share(bone) }));
      for (let i = 0; i < position.count; i++) {
        at.fromBufferAttribute(position, i);
        sum.set(0, 0, 0);
        for (let k = 0; k < 4; k++) {
          const weight = skinWeight.getComponent(i, k);
          if (weight === 0) continue;
          const { old, now, size } = parts[skinIndex.getComponent(i, k)];
          sum.addScaledVector(moved.subVectors(at, old).multiply(size).add(now), weight);
        }
        position.setXYZ(i, ...sum.multiplyScalar(look.size).toArray());
      }
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
    } else if (mesh.isMesh) hung.push(mesh);
  });
  const toHead = (place) => place.multiply(share(bones.Head)).multiplyScalar(look.size);
  for (const { geometry, position: place } of hung) {
    place.multiply(share(bones.Head)).multiplyScalar(look.size);
    const { position } = geometry.attributes;
    const moves = geometry.morphAttributes.position ?? [];
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i);
      const rest = toHead(warpFace(moved.copy(at))).clone();
      position.setXYZ(i, rest.x, rest.y, rest.z);
      for (const move of moves) {
        warpFace(moved.fromBufferAttribute(move, i).add(at));
        move.setXYZ(i, ...toHead(moved).sub(rest).toArray());
      }
    }
    for (const attribute of [position, ...moves]) attribute.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  const turn = new THREE.Quaternion();
  for (const [bone, place] of after) {
    if (bone === bones.root) continue;
    bone.parent.getWorldQuaternion(turn).invert();
    bone.position.copy(place).sub(after.get(bone.parent)).multiplyScalar(look.size).applyQuaternion(turn);
  }
  root.updateMatrixWorld(true);
  root.traverse((mesh) => { if (mesh.isSkinnedMesh) mesh.skeleton.calculateInverses(); });

  // Only her hips are moved by the clips. They bob less on short legs.
  root.userData.clips = animations.map((clip) => {
    const copy = clip.clone();
    for (const track of copy.tracks) if (track.name.endsWith('.position')) track.values = track.values.map((value) => value * hipShare * look.size);
    return copy;
  });
  return root.userData.clips;
}
