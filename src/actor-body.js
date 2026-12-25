// A creature of a region's kind that wears a ready model (actor.js) in place of pieces on bones. See groups.js:
//
//   registerKind({ id: 'bearfolk', ..., body: (creature) => createActorBody(creature, {
//     scene, file,                                   // see loadActor
//     look: { size: 1.4, colors: [...], pieces: [...] },  // as createActorShape takes them
//     hits: [['pelvis', 0.5], ['spine_03', 0.55], ['Head', 0.35]],  // [bone, radius]: where spells find it
//     clips: { idle: 'idle', walk: 'walk', swipe: 'attack', stunned: 'hit', dead: 'death' },  // by state or attack
//   }) })
import * as THREE from 'three';
import { createActorShape } from './actor.js';
import { createPiece, vanish } from './debris.js';

const WALKS = 0.3; // metres a second from which it is seen to walk
const PACE = 2; // metres a second of the walking movement
const DIES_FOR = 2.4; // seconds it is seen to fall, then it sinks
const SINKS = 1.5;
const WARN = new THREE.Color('#ff5a3c');
const tint = new THREE.Color();
const where = new THREE.Vector3();

export function createActorBody(creature, { scene, file, look = {}, hits, clips = {} }) {
  const shape = createActorShape(scene, file, look);
  const size = look.size ?? 1;
  const spots = (hits ?? [[file.bones[0], 0.6]]).map(([bone, radius]) => {
    const piece = createPiece({ shape: 'glow-ball', position: creature.at, scale: new THREE.Vector3(1, 1, 1).multiplyScalar(radius * 2), color: '#ffffff', moves: true, lives: { part: 'creature' } });
    piece.radius = radius;
    piece.worn = true; // never drawn
    return { bone, piece, limb: 'body' };
  });
  const pieces = [...spots.map((s) => s.piece), ...shape.pieces];
  const structure = { kind: 'creature', center: creature.at.clone(), pieces, site: {} };
  const last = creature.at.clone();
  let speed = 0;
  let rises = null; // { age, seconds, way: 1 up, -1 down }
  let dead = null; // seconds since its end

  function place(dt, clip, time) {
    where.copy(creature.at);
    where.y += creature.up ?? 0;
    if (rises) {
      rises.age += dt;
      const t = Math.min(1, rises.age / rises.seconds);
      where.y -= (rises.way > 0 ? 1 - t : t) * shape.height;
      if (t === 1 && rises.way > 0) rises = null;
    }
    shape.update(dt, { at: where, facing: creature.facing, clip, time, loops: time === undefined, pace: clip === clips.walk ? speed / PACE / size : 1 });
    for (const { bone, piece } of spots) {
      if (piece.state !== 'solid') continue;
      shape.jointAt(bone, piece.position);
      piece.changed = false;
    }
  }

  const body = {
    creature, structure, pieces, shape,
    isOwn: true,
    onLight: null,
    middleOf: () => creature.at.clone().setY(creature.at.y + (creature.up ?? 0) + shape.height * 0.5),

    update(dt) {
      if (dt > 0) speed = Math.hypot(creature.at.x - last.x, creature.at.z - last.z) / dt;
      last.copy(creature.at);
      structure.center.copy(creature.at);
      shape.frost = Math.max(0, ...spots.map((s) => s.piece.frost ?? 0));
      if (creature.isStill) return;
      shape.flash(tint.copy(WARN).multiplyScalar(0.35 * (creature.announce ?? 0)));
      const { state, move, share } = creature;
      const attacks = state === 'attacking' || state === 'announcing';
      const clip = (attacks ? clips[move] ?? clips.attacking : clips[state]) ?? (speed > WALKS ? clips.walk ?? 'walk' : clips.idle ?? 'idle');
      // An attack: the first third of the movement while it announces, the rest while it strikes
      const long = attacks && file.clips[clip]?.long;
      place(dt, clip, long ? long * (state === 'announcing' ? share * 0.33 : 0.33 + share * 0.66) : undefined);
    },
    gather({ time = 0.8 } = {}) { rises = { age: 0, seconds: time, way: 1 }; },
    sink(seconds) { rises = { age: 0, seconds, way: -1 }; },
    breakNear(point, count) {
      if (count < 3) return;
      const worn = shape.parts.filter((p) => p.isWorn).sort((a, b) => a.piece.position.distanceToSquared(point) - b.piece.position.distanceToSquared(point));
      if (worn.length) shape.breakOff(worn[0].group, where.set(0, 3, 0).clone());
    },
    burn() {},
    putOut() {},
    dropLimb() {},
    countLosses: () => ({ gone: 0, lost: [] }),
    fallApart() {
      for (const { group } of shape.parts) shape.breakOff(group, new THREE.Vector3(0, 3, 0));
      for (const { piece } of spots) vanish(piece);
      shape.flash('#000');
      dead = 0;
    },
    // Called till it is gone: it falls, lies, and sinks into the ground.
    dying(dt) {
      if (dead === null) return;
      dead += dt;
      if (dead > DIES_FOR && !rises) rises = { age: 0, seconds: SINKS, way: -1 };
      place(dt, clips.dead ?? 'death', Math.min(dead, file.clips[clips.dead ?? 'death']?.long * 0.999 || 0));
    },
    crumble() {
      shape.dispose();
      return true;
    },
    dispose() { shape.dispose(); },
  };
  return body;
}
