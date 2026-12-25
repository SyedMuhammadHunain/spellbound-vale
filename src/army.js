// An army: many soldiers are seen, at most 8 of them are real creatures that fight, and when one of those is
// gone the next one steps forward. A spell that hits a wide ring fells the drawn ones too. It is the foe of a fight:
//
//   const army = createArmy({ pack: combat.pack, structures: world.structures, scene, kind: 'goblin',   // see groups.js
//     ranks: [{ x, z, facing }, ...],               // where they stand, at most 72
//     floorAt, geometry, material,                  // drawn as one InstancedMesh, feet at 0, looking along -z
//     // or draw(soldiers, dt): your own drawing. soldier: { x, y, z, facing, state, age }
//   });
//   combat.meet({ place, foe: army, onWon() { ... } });   // won when none is left standing
//   army.dispose();                                       // when the region is put away
//
// A boss that brings an army calls army.update(dt, her) and army.leave() itself and reads army.left.
// state: 'standing' | 'stepping' (walks to the front) | 'real' (a creature, not drawn by the army) | 'fallen' | 'gone'
import * as THREE from 'three';
import { MOST } from './creatures.js';
import { createPiece } from './debris.js';
import { groundHeight } from './ground.js';

export const MOST_DRAWN = 72;
const STEP = 3.5; // metres a second of one that steps forward
const FRONT = 9; // metres from her: there it becomes real
const WAITS = 0.6; // seconds between one that steps and the next
const LIES = 2.2; // seconds a fallen one is seen
const MIDDLE = 0.6; // metres above its feet: where spells find it
const HALF = 0.5; // and its half width
// metres round where it works, in which a spell fells the drawn ones; heal fells nobody
export const FELLS = { fireball: 3, lightning: 1.5, telekinesis: 0.6, storm: 4.5, slash: 2.5, ice: 3, hole: 4.5, ball: 1.2, flame: 6 };

export function createArmy({ pack, structures, scene, kind, ranks, floorAt = groundHeight, geometry, material, draw, real = MOST, onFall = () => {} }) {
  if (ranks.length > MOST_DRAWN) throw new Error(`an army is at most ${MOST_DRAWN}, not ${ranks.length}`);
  const soldiers = ranks.map(({ x, z, facing = 0 }, n) => ({ n, x, z, y: floorAt(x, z), facing, state: 'standing', age: 0, creature: null, piece: null }));
  let time = 0;
  let next = 0; // when the next may step

  for (const one of soldiers) {
    one.piece = createPiece({ shape: 'glow-ball', position: new THREE.Vector3(one.x, one.y + MIDDLE, one.z), scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', moves: true, lives: { part: 'creature' } });
    one.piece.radius = HALF;
    one.piece.worn = true; // never drawn by itself
    one.piece.changed = false;
  }

  const drawn = () => soldiers.filter((s) => s.state === 'standing' || s.state === 'stepping');

  function fell(one) {
    one.state = 'fallen';
    one.age = 0;
    onFall(one);
  }
  function fellNear(point, reach) {
    let count = 0;
    for (const one of drawn()) {
      if (one.piece.position.distanceTo(point) - HALF > reach) continue;
      fell(one);
      count += 1;
    }
    return count;
  }

  // One structure for all who are drawn, so that a spell meets them as one foe
  const pieces = soldiers.map((s) => s.piece);
  const center = new THREE.Vector3(soldiers.reduce((a, s) => a + s.x, 0), 0, soldiers.reduce((a, s) => a + s.z, 0)).divideScalar(soldiers.length || 1);
  center.y = floorAt(center.x, center.z);
  const reach = Math.max(0, ...soldiers.map((s) => Math.hypot(s.x - center.x, s.z - center.z))) + 30; // they walk, too
  const structure = { kind: 'creature', center, pieces: [...pieces], site: {} };
  structure.foe = {
    get isAlive() { return structure.pieces.length > 0; },
    state: 'army',
    announce: 0,
    reach,
    get middle() { return (drawn()[0] ?? soldiers[0]).piece.position; },
    isWhole: true,
    keeps: () => true,
    hit(point, spell) { if (spell !== 'heal') fellNear(point, FELLS[spell] ?? 1); },
    freeze(point) { fellNear(point, FELLS.ice); return []; },
    cut(plane) {
      const crossed = drawn().filter((s) => plane.isCrossed(s.piece.position, HALF + 0.3));
      crossed.forEach(fell);
      return crossed.map((s) => s.piece);
    },
    lift(point) { fellNear(point, FELLS.telekinesis); return []; },
  };
  structures.push(structure);

  const mesh = draw || !geometry ? null : new THREE.InstancedMesh(geometry, material, soldiers.length);
  if (mesh) {
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const [at, spin, angle, one3, matrix] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Euler(0, 0, 0, 'YXZ'), new THREE.Vector3(), new THREE.Matrix4()];
  function show(dt) {
    if (draw) return draw(soldiers, dt);
    if (!mesh) return;
    for (const s of soldiers) {
      const isSeen = s.state !== 'real' && s.state !== 'gone';
      const falls = s.state === 'fallen' ? Math.min(1, s.age / 0.45) : 0;
      const hop = s.state === 'stepping' ? Math.abs(Math.sin(time * 9 + s.n)) * 0.14 : s.state === 'standing' ? Math.max(0, Math.sin(time * 2.2 + s.n * 1.7)) * 0.04 : Math.sin(falls * Math.PI) * 0.8;
      // A fallen one flies back, lies, and at last shrinks away
      angle.set(falls * 1.5, s.facing, 0);
      matrix.compose(at.set(s.x, s.y + hop, s.z), spin.setFromEuler(angle), one3.setScalar(!isSeen ? 0 : s.state === 'fallen' ? Math.min(1, (LIES - s.age) * 3) : 1));
      mesh.setMatrixAt(s.n, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  show(0);

  function stepForward(dt, { feet }) {
    const busy = soldiers.filter((s) => s.state === 'stepping' || (s.state === 'real' && s.creature.isAlive)).length;
    if (time >= next && busy < Math.min(real, MOST)) {
      let best = null;
      let near = Infinity;
      for (const s of soldiers) {
        if (s.state !== 'standing') continue;
        const far = Math.hypot(s.x - feet.x, s.z - feet.z);
        if (far < near) [best, near] = [s, far];
      }
      if (best) {
        best.state = 'stepping';
        next = time + WAITS;
      }
    }
    for (const s of soldiers) {
      if (s.state !== 'stepping') continue;
      const dx = feet.x - s.x;
      const dz = feet.z - s.z;
      const far = Math.hypot(dx, dz);
      s.facing = Math.atan2(-dx, -dz);
      if (far > FRONT) {
        const go = Math.min(STEP * dt, far - FRONT);
        s.x += (dx / far) * go;
        s.z += (dz / far) * go;
        s.y = floorAt(s.x, s.z);
        s.piece.position.set(s.x, s.y + MIDDLE, s.z);
        continue;
      }
      const creature = pack.add(kind, at.set(s.x, s.y, s.z), { state: 'roaming', stepped: true, facing: s.facing });
      if (creature) Object.assign(s, { state: 'real', creature });
    }
  }

  return {
    soldiers,
    mesh,
    get isAlive() { return soldiers.some((s) => s.state === 'standing' || s.state === 'stepping' || (s.state === 'real' && s.creature.isAlive)); },
    get left() { return soldiers.filter((s) => s.state === 'standing' || s.state === 'stepping' || (s.state === 'real' && s.creature.isAlive)).length; },
    isInDanger: false,
    dangers: [],
    update(dt, her) {
      time += dt;
      for (const s of soldiers) {
        if (s.state === 'real' && !s.creature.isAlive) s.state = 'gone'; // its body falls, see foes.js
        if (s.state !== 'fallen') continue;
        s.age += dt;
        if (s.age >= LIES) s.state = 'gone';
      }
      stepForward(dt, her);
      for (const s of soldiers) { // spells meet only those who are drawn
        const isDrawn = s.state === 'standing' || s.state === 'stepping';
        const i = structure.pieces.indexOf(s.piece);
        if (!isDrawn && i >= 0) structure.pieces.splice(i, 1);
        else if (isDrawn) {
          if (i < 0) structure.pieces.push(s.piece);
          if (s.piece.state !== 'solid' && s.piece.state !== 'held') fell(s);
        }
      }
      show(dt);
    },
    // She fell or went away: they stand again where they stood.
    leave() {
      soldiers.forEach((s, i) => {
        const { x, z, facing = 0 } = ranks[i];
        Object.assign(s, { x, z, y: floorAt(x, z), facing, state: 'standing', age: 0, creature: null });
        Object.assign(s.piece, { state: 'solid', part: null });
        s.piece.position.set(x, s.y + MIDDLE, z);
      });
      structure.pieces = [...pieces];
      show(0);
    },
    dispose() {
      const i = structures.indexOf(structure);
      if (i >= 0) structures.splice(i, 1);
      if (mesh) {
        scene.remove(mesh);
        mesh.dispose();
      }
    },
  };
}
