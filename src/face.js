// What her face does: blinking, shutting her eyes, opening her mouth, and her eight looks.
import * as THREE from 'three';

const BLINK_EVERY = [1.8, 5.5]; // seconds
const BLINK_TIME = 0.2;
const MOUTH = 0.55; // how far it opens for a spell
const PACE = 14;
const { smoothstep, lerp, clamp } = THREE.MathUtils;

// parts: the meshes of the face. Each has the movements 'blink' and 'open'.
// The model cannot smile, so the corners of her mouth are lifted here.
const MOUTH_AT = new THREE.Box3(new THREE.Vector3(-0.042, 0.012, 0.05), new THREE.Vector3(0.042, 0.062, 0.12));
const SMILE_UP = 0.0065; // metres
export function addSmile({ geometry }) {
  if (!geometry?.morphAttributes.position || geometry.morphAttributes.position.length > 2) return;
  const { position } = geometry.attributes;
  const lifted = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const place = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (!MOUTH_AT.containsPoint(place.fromBufferAttribute(position, i))) continue;
    const side = Math.abs(place.x) / 0.02;
    const near = smoothstep(0.042 - Math.abs(place.x), 0, 0.02) * (1 - smoothstep(Math.abs(place.y - 0.037), 0.01, 0.025));
    lifted.setXYZ(i, 0, SMILE_UP * Math.min(side * side, 1.4) * near, 0);
  }
  geometry.morphAttributes.position.push(lifted);
}

// Where things are, seen from her head as the model came
const EYE = { x: 0.0466, y: 0.1043 };
const BROW = { x: 0.055, y: 0.147 };
const CHEEK = { x: 0.057, y: 0.058 };
const MIDDLE_OF_MOUTH = 0.041;

// What a corner of the face belongs to. In the picture of the face each thing has its own place.
function kindOf(isLines, u, v) {
  if (isLines) {
    if (u > 0.76) return 'brow';
    if (v < 0.71) return 'glint';
    return 'lash';
  }
  if (u < 0.5) return 'skin';
  if (u < 0.755 && v < 0.42) return 'iris';
  if (v < 0.42) return 'iris';
  return v < 0.75 ? 'white' : 'mouth';
}

// More movements, made here. Each moves a corner: at is where it is (aside is always positive), move is
// filled with the way it goes. A share below 0 goes the other way.
const nearEye = (at) => 1 - smoothstep(Math.hypot(at.aside - EYE.x, (at.y - EYE.y) * 1.15), 0.03, 0.058);
const MOVEMENTS = {
  browUp: (at, move) => { if (at.kind === 'brow') move.y = 0.0085; },
  // The inner ends of the brows up: worried. Below 0 they go down: angry.
  worry: (at, move) => { if (at.kind === 'brow') move.y = -0.3 * (at.aside - BROW.x); },
  oneBrow: (at, move) => { if (at.kind === 'brow') move.y = at.side > 0 ? 0.013 : -0.004; },
  // Thicker brows in front of her fringe, as in a drawing. Without this the hair hides them.
  brow: (at, move) => {
    if (at.kind !== 'brow') return;
    move.y = (at.y - BROW.y) * 0.9 - 0.006;
    move.z = 0.02;
  },
  // The mouth goes to one side
  aslant: (at, move) => {
    const near = at.kind === 'mouth' ? 1 : at.kind !== 'skin' ? 0
      : (1 - smoothstep(at.aside, 0.02, 0.045)) * (1 - smoothstep(Math.abs(at.y - MIDDLE_OF_MOUTH), 0.008, 0.024)) * smoothstep(at.z, 0.03, 0.05);
    move.x = 0.009 * near * at.side; // both halves the same way
    move.y = 0.2 * at.aside * at.side * near;
  },
  // Eyes wide open
  wide: (at, move) => {
    if (at.kind === 'brow' || at.kind === 'mouth') return;
    const near = nearEye(at);
    move.y = (at.y - EYE.y) * 0.24 * near;
    move.x = (at.aside - EYE.x) * 0.08 * near;
  },
  // The coloured part larger; below 0 it gets small with fear
  iris: (at, move) => {
    if (at.kind !== 'iris' && at.kind !== 'glint') return;
    move.y = (at.y - EYE.y) * 0.3;
    move.x = (at.aside - EYE.x) * 0.3;
  },
  // Large lights in her eyes
  shine: (at, move) => {
    if (at.kind !== 'glint') return;
    move.y = (at.y - EYE.y - 0.006) * 0.55;
    move.x = (at.aside - EYE.x) * 0.55;
    move.z = 0.0012;
  },
  // For eyes that are shut: the line of the lid becomes a bow, as when one laughs
  bow: (at, move) => {
    if (at.kind !== 'lash') return;
    const across = clamp((at.aside - EYE.x) / 0.036, -1.3, 1.3);
    move.y = 0.013 * (1 - across * across) + 0.001;
    move.z = 0.009;
  },
  puff: (at, move) => {
    if (at.kind !== 'skin') return;
    const far = ((at.aside - CHEEK.x) ** 2 + (at.y - 0.047) ** 2) / 0.034 ** 2;
    const near = Math.exp(-far) * smoothstep(at.z, 0, 0.04);
    move.x = 0.017 * near;
    move.z = 0.011 * near;
  },
  // A small round mouth
  round: (at, move) => {
    const near = at.kind === 'mouth' ? 1 : at.kind !== 'skin' ? 0
      : (1 - smoothstep(at.aside, 0.022, 0.045)) * (1 - smoothstep(Math.abs(at.y - MIDDLE_OF_MOUTH), 0.01, 0.026)) * smoothstep(at.z, 0.03, 0.05);
    move.x = -at.aside * 0.45 * near;
  },
};
export const NAMES = ['blink', 'open', 'smile', ...Object.keys(MOVEMENTS)];

export function addMovements(part) {
  const { geometry } = part;
  const moves = geometry.morphAttributes.position;
  part.morphTargetDictionary = Object.fromEntries(NAMES.map((name, i) => [name, i]));
  part.morphTargetInfluences = NAMES.map(() => 0);
  if (moves.length >= NAMES.length) return;
  const { position, uv } = geometry.attributes;
  const at = {};
  const move = { x: 0, y: 0, z: 0 };
  for (const way of Object.values(MOVEMENTS)) {
    const made = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
      Object.assign(move, { x: 0, y: 0, z: 0 });
      const x = position.getX(i);
      at.side = Math.sign(x);
      Object.assign(at, { aside: Math.abs(x), y: position.getY(i), z: position.getZ(i), kind: kindOf(part.name === 'lines', uv.getX(i), uv.getY(i)) });
      way(at, move);
      made.setXYZ(i, move.x * at.side, move.y, move.z);
    }
    moves.push(made);
  }
}

// Red cheeks. at: where they are, seen from her head. share is changed by her looks.
export function addBlush(material, { at = [CHEEK.x, CHEEK.y], size = 0.02, least = 0 } = {}) {
  const share = { value: least };
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.blush = share;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 onFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nonFace = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 onFace;\nuniform float blush;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 cheek = (vec2(abs(onFace.x), onFace.y) - vec2(${at.map((v) => v.toFixed(5)).join()})) / vec2(${(size * 1.3).toFixed(5)}, ${size.toFixed(5)});
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.21, 0.19), blush * 0.62 * (1.0 - smoothstep(0.25, 1.0, length(cheek))) * step(0.0, onFace.z));`);
  };
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key} blush ${at} ${size}`;
  return { set: (value) => { share.value = Math.max(least, value); }, get share() { return share.value; } };
}

// Her eight looks, as shares of the movements. blush: how red her cheeks are.
export const LOOKS = {
  calm: {},
  glad: { smile: 1, open: 0.3, browUp: 0.4, iris: 0.15, shine: 0.8, blush: 0.7 },
  wow: { browUp: 1, wide: 1, iris: 0.25, shine: 1, open: 0.95, round: 0.55, blush: 0.4 },
  afraid: { brow: 1, worry: 1, browUp: 0.7, wide: 0.7, iris: -0.9, open: 0.4, smile: -0.9, round: -0.2 },
  angry: { brow: 1, worry: -1.5, browUp: -0.5, blink: 0.2, puff: 1.1, smile: -0.7, round: 0.7, blush: 0.9 },
  brave: { brow: 1, worry: -1, browUp: -0.1, smile: 0.75, iris: 0.05, shine: 0.6 },
  tired: { blink: 0.45, worry: 0.6, smile: -0.3 },
  puzzled: { brow: 1, oneBrow: 1, aslant: 1, round: 0.5, smile: -0.5, iris: -0.1 },
};
// Two that belong to a movement: laughing with shut eyes, and a yawn
export const MORE_LOOKS = {
  laugh: { blink: 1, bow: 1, smile: 1, open: 0.6, browUp: 0.6, blush: 0.9 },
  yawn: { blink: 0.92, open: 1, round: 0.45, browUp: 0.7, worry: 0.6 },
  shut: { blink: 1, worry: -0.6, browUp: -0.7, smile: -0.8 },
};
const ALL_LOOKS = { ...LOOKS, ...MORE_LOOKS };
const LOOK_PACE = 11;

// blush: from addBlush, if she has one
// calm: how her face is when nothing happens
export function createFace(parts, blush = null, calm = LOOKS.calm) {
  let untilBlink = 2;
  let shut = 0;
  let mouth = 0;
  const now = Object.fromEntries([...NAMES, 'blush'].map((name) => [name, 0]));
  const has = (part, name) => name in part.morphTargetDictionary;

  return {
    // look: one of her looks, or nothing. squint and smile come from what she does, see girl-moves.js
    update(dt, { isThrown = false, isCasting = false, squint = 0, smile = 0, look = 'calm' } = {}) {
      const follow = 1 - Math.exp(-dt * PACE);
      shut += ((isThrown ? 1 : 0) - shut) * follow;
      mouth += ((isCasting ? MOUTH : 0) - mouth) * follow;
      for (const name in now) now[name] = lerp(now[name], (look === 'calm' ? calm : ALL_LOOKS[look])[name] ?? 0, 1 - Math.exp(-dt * LOOK_PACE));
      untilBlink -= dt;
      if (untilBlink < -BLINK_TIME) untilBlink = THREE.MathUtils.randFloat(...BLINK_EVERY);
      const blink = untilBlink < 0 ? Math.min(1, 1.3 * Math.sin((-untilBlink / BLINK_TIME) * Math.PI)) : 0;
      const eyes = Math.max(shut, blink, squint, now.blink);
      const shown = {
        ...now,
        blink: eyes,
        open: Math.max(mouth, now.open),
        smile: clamp(smile * (1 - Math.min(1, -Math.min(0, now.smile))) + now.smile, -1, 1),
        wide: now.wide * (1 - eyes), // shut eyes are not wide
        bow: now.bow * smoothstep(eyes, 0.6, 1),
      };
      for (const part of parts) for (const name of NAMES) if (has(part, name)) part.morphTargetInfluences[part.morphTargetDictionary[name]] = shown[name];
      blush?.set(now.blush);
    },
  };
}
