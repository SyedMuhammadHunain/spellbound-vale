// The old ring of stones in the wild, where the creatures sleep. Its stones break and are healed as all stones are.
import * as THREE from 'three';
import { isDamaged, rebuild, vanish } from './debris.js';
import { forms } from './creature-forms.js';
import { createPiece } from './debris.js';
import { groundHeight } from './ground.js';
import { PLACE } from './ring-place.js';
import { matterNumber } from './surface.js';
import { createPlant } from './trees.js';

export { PLACE };
export const ARENA = 23; // metres; the creatures never come further out
export const ENDS_AT = 27; // metres from the middle, and
export const ENDS_ABOVE = 16; // metres above it: there the fight is over
const RADIUS = 15.5;
const TOUCHES = 3.2; // metres from the middle stone
const SIGN = '#7dffc4';
const GREY = ['#a7aca6', '#9aa19c', '#b0b3a8'];

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = vec(0, 1, 0);

// angle: where in the ring. high: metres. wide, thick: compared with the stone. gate: two with a third one on top. lies: it has fallen
const STONES = [
  { angle: 0.1, look: 'slab0', high: 4.6 }, { angle: 0.72, gate: true, high: 4.4 }, { angle: 1.4, look: 'slab2', high: 3.7 }, { angle: 1.95, look: 'column1', high: 5 },
  { angle: 2.55, gate: true, high: 4.7 }, { angle: 3.2, look: 'slab1', high: 4.1 }, { angle: 3.72, look: 'round2', high: 1.5, lies: true }, { angle: 4.25, gate: true, high: 4.2 },
  { angle: 4.95, look: 'slab0', high: 5.1 }, { angle: 5.5, look: 'column2', high: 3.4 }, { angle: 5.95, look: 'slab2', high: 4.4 },
];
const WIDE = { slab: vec(2.1, 1, 0.62), column: vec(1.75, 1, 1.5), round: vec(1, 1, 1) };

// Stones that something can stand behind: { x, z, r, high }
export const standing = [];

function stonePieces(look, x, z, { size, stretch, angle, up = 0, layerFrom = 0, n = 0 }) {
  const y = groundHeight(x, z) + up;
  const { pieces } = createPlant({ look, x, y: y - (up ? 0 : 0.25), z, size, angle, stretch, tint: new THREE.Color(GREY[n % 3]).multiplyScalar(1.15) });
  for (const piece of pieces) {
    piece.layer += layerFrom;
    piece.matter = matterNumber('mossy', piece.home.position);
  }
  return pieces;
}

// A spiral that somebody has cut into it, on the side that looks to the middle
function sign(x, y, z, angle, size, layer, turn = [0, 0, 0]) {
  const form = forms['glow-spiral'];
  const rotation = new THREE.Quaternion().setFromAxisAngle(UP, angle).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)));
  const piece = createPiece({ shape: 'glow-spiral', position: vec(x, y, z), rotation: new THREE.Euler().setFromQuaternion(rotation), scale: form.size.clone().multiplyScalar(size), color: SIGN, layer });
  piece.isSign = true;
  return piece;
}

function siteOf(x, z, reach, height, build) {
  const site = { kind: 'ringStone', x, z, y: groundHeight(x, z), turn: 0, reach, height, isBuilding: false, structure: null };
  site.create = () => ({ kind: 'stone', center: vec(x, site.y, z), pieces: build(), site });
  return site;
}

function ringStone({ angle, look, high, gate, lies }, n) {
  const at = (along, out) => { // along the ring, and outwards
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    return [PLACE.x + s * (RADIUS + out) + c * along, PLACE.z + c * (RADIUS + out) - s * along];
  };
  const [x, z] = at(0, 0);
  if (!gate) {
    const stretch = WIDE[look.replace(/\d/, '')];
    standing.push({ x, z, r: lies ? 1 : 0.95, high });
    return siteOf(x, z, 1.4, high, () => {
      const pieces = stonePieces(look, x, z, { size: high, stretch, angle: angle + Math.PI / 2 * (look.startsWith('slab') ? 1 : 0), n });
      if (!lies) pieces.push(sign(...withHeight(at(0, -0.62), high * 0.56), angle, 1.9, Math.max(...pieces.map((p) => p.layer)) - 1));
      return pieces;
    });
  }
  const feet = [-1.45, 1.45].map((along) => at(along, 0));
  for (const [fx, fz] of feet) standing.push({ x: fx, z: fz, r: 0.8, high: high + 0.8 });
  return siteOf(x, z, 2.6, high + 1, () => {
    const pieces = feet.flatMap(([fx, fz], i) => stonePieces(i ? 'column0' : 'column3', fx, fz, { size: high, stretch: vec(1.5, 1, 1.4), angle: angle + i * 2, n: n + i }));
    const top = Math.max(...pieces.map((p) => p.layer)) + 1;
    const level = Math.max(...feet.map(([fx, fz]) => groundHeight(fx, fz))) + high - 0.42;
    const lintel = stonePieces('great0', x, z, { size: 1, stretch: vec(1.65, 1.7, 4.7), angle: angle + Math.PI / 2, up: level - groundHeight(x, z), layerFrom: top, n: n + 2 });
    return [...pieces, ...lintel, sign(...withHeight(at(0, -0.62), level - groundHeight(x, z) + 0.36), angle, 0.95, top)];
  });
}
const withHeight = ([x, z], up) => [x, groundHeight(x, z) + up, z];

function middleStone() {
  const { x, z } = PLACE;
  standing.push({ x, z, r: 1.25, high: 1.1 });
  return siteOf(x, z, 1.6, 1.2, () => [
    ...stonePieces('flat0', x, z, { size: 2.5, stretch: vec(1, 1.35, 1), angle: 0.4 }),
    sign(x, groundHeight(x, z) + 0.93, z, 0, 2.3, 1, [-Math.PI / 2, 0, 0]),
  ]);
}

let sites = null;
export const ringSites = () => (sites ??= [middleStone(), ...STONES.map(ringStone)]);
export const isAtStone = ({ x, y, z }) => Math.hypot(x - PLACE.x, z - PLACE.z) < TOUCHES && y - groundHeight(x, z) < 3;

function stoneUnder(sign, { pieces }) {
  const far = (p) => p.home.position.distanceToSquared(sign.home.position);
  return (sign.stone ??= pieces.filter((p) => !p.isSign).reduce((best, p) => (far(p) < far(best) ? p : best)));
}

// When all is quiet again the old stones set themselves up. Returns the middles of those that were broken.
export function mendRing() {
  const broken = (sites ?? []).filter(({ structure }) => structure && isDamaged(structure));
  for (const { structure } of broken) rebuild(structure);
  return broken.map(({ structure }) => structure.center);
}

// The signs shine brighter while the ring is awake. power: from 0 to 1
const color = new THREE.Color();
export function lightSigns(power, time) {
  sites?.forEach(({ structure }, n) => {
    if (!structure) return;
    for (const piece of structure.pieces) {
      if (piece.isSign && piece.state === 'solid' && stoneUnder(piece, structure).state !== 'solid') vanish(piece); // it was cut into that stone
      if (!piece.isSign || piece.state !== 'solid' || piece.thawed) continue;
      const bright = 0.75 + power * (1.5 + 0.7 * Math.sin(time * 2.4 - n * 0.6));
      piece.color.copy(color.set(SIGN)).multiplyScalar(bright);
      piece.changed = true;
    }
  });
}
