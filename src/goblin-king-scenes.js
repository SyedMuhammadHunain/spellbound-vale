// The King's two scenes: how he rolls into his yard, and the end. He goes over like a tall tree into the flour
// sacks, his crown rolls into the mud, the drums stop one after the other, every goblin looks from the crown to
// her, and the smallest one holds it up: "Are you the Queen now?"
import * as THREE from 'three';
import { FACES, PROPS } from './goblin-shapes.js';

// What the scenes need of the town; goblin-content.js sets it.
export const stage = { crowd: null, effects: null, camera: null, say: () => {}, look: () => {}, her: () => null, finale: null, hasLooked: false, floorAt: () => 0 };

export const WORDS = {
  queen: 'Are you the Queen now?',
  titles: ['I am King Gobbo the Magnificent!', 'Lord of Spoons, Owner of the Only Bath, Tamer of the Left Boot...', '...Finder of Things That Were Not Lost, and so on, and so on!'],
  last: 'Not the flour... NOT THE FLOUR!',
};

// Seconds after the golden line
export const END = { snap: 0.2, falls: 1.9, crownLands: 3.6, gather: 2.2, drums: { first: 3.2, apart: 0.42 }, turn: 7, steps: 7.8, lifts: 9.3, comes: 9.9, asks: 12, long: 15 };
export const ENTRANCE = { wall: 3, rolls: 3.2, stops: 5.4, titles: 6 };
const CLEAR = 2.2; // metres that they keep from where he lies
const STANDS = 1.7; // metres before her, the smallest one with the crown

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const way = new THREE.Vector3();
const side = new THREE.Vector3();
const headingTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);
const turnTo = (from, to, most) => from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);

// age: of the entrance. isShort: after a lost fight he only rolls in.
export function entrancePose(age, shape, { isShort = false } = {}) {
  const t = isShort ? age + ENTRANCE.wall : age;
  const rolls = smoothstep(t, ENTRANCE.rolls, ENTRANCE.stops);
  shape.state.offset = -7 * (1 - rolls);
  const combing = t > ENTRANCE.rolls && t < ENTRANCE.titles;
  const reading = !isShort && t >= ENTRANCE.titles;
  shape.king.comb.visible = combing;
  const pose = { time: age, look: 0, brows: -0.5, ears: combing ? 0.1 : 0.3, armL: [0.1, -0.35], armR: [0.1, 0.35] };
  if (combing) Object.assign(pose, { tilt: 0.2, armR: [-2.55 + Math.sin(age * 9) * 0.16, 0.6] });
  if (reading) Object.assign(pose, { nod: -0.1, shout: Math.sin(age * 11) > 0, armL: [-1.45, -0.1], armR: [-2.3, 0.5 + Math.sin(age * 4) * 0.2], titles: 0.2 + smoothstep(t, ENTRANCE.titles, ENTRANCE.titles + 2.4) * 2.1 });
  return pose;
}

export function createFinale(shape, b) {
  const { crowd, effects, floorAt } = stage;
  const her = stage.her();
  const toHer = new THREE.Vector3(her.x - b.at.x, 0, her.z - b.at.z).normalize();
  // He falls sideways as she sees it, so that nothing of him comes down on her.
  b.facing = Math.atan2(toHer.z, -toHer.x);
  const ahead = new THREE.Vector3(-Math.sin(b.facing), 0, -Math.cos(b.facing));
  const lands = b.at.clone().addScaledVector(ahead, 4.6);
  lands.y = floorAt(lands.x, lands.z);
  // The mud: between him and her
  const mud = b.at.clone().lerp(her, 0.45);
  mud.y = floorAt(mud.x, mud.z);
  const sacks = createSacks(shape, lands);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.15, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6b4a30', transparent: true, opacity: 0.9, depthWrite: false }));
  puddle.position.copy(mud).y += 0.05;
  shape.rig.parent.add(puddle);

  let crown = null;
  const from = new THREE.Vector3();
  let small = null;
  let walkFrom = null;
  let others = [];
  const done = new Set();
  const once = (name) => !done.has(name) && Boolean(done.add(name));

  // The town comes to see: rows in a half ring behind the crown, so that she sees every face.
  function gather() {
    if (!crowd) return;
    const all = [...crowd.goblins].sort((a, c) => a.size - c.size);
    small = all.find((g) => g.kind === 'grubber') ?? all[0];
    others = all.filter((g) => g !== small);
    const back = way.copy(toHer).negate();
    const middle = Math.atan2(back.z, back.x);
    // Nobody stands where he lies.
    const lying = new THREE.Line3(b.at.clone().setY(0), lands.clone().setY(0));
    const spot = new THREE.Vector3();
    const nearest = new THREE.Vector3();
    let i = 0;
    for (let row = 0; i < others.length; row++) {
      const r = 3.2 + row * 1.15;
      const room = Math.floor((r * 3.5) / 0.85);
      for (let k = 0; k < room && i < others.length; k++) {
        const a = middle + ((k + 0.5 + (row % 2) * 0.3) / room - 0.5) * 3.7;
        spot.set(mud.x + Math.cos(a) * r, 0, mud.z + Math.sin(a) * r);
        if (lying.closestPointToPoint(spot, true, nearest).distanceTo(spot) < CLEAR) continue;
        others[i++].seat = spot.clone();
      }
    }
    for (const goblin of all) {
      crowd.go(goblin, 'crown');
      Object.assign(goblin, { up: 0, roll: 0, pitch: 0, hits: 0, isDisarmed: false, hat: goblin.own.hat, prop: goblin.kind === 'drummer' ? PROPS.weapon : PROPS.none });
      goblin.skin.copy(goblin.own.skin);
      // Those that are far come in at the edge of the yard, where she does not look.
      if (goblin.seat && goblin.at.distanceTo(goblin.seat) > 9) {
        way.subVectors(goblin.seat, mud).setLength(10).add(mud);
        goblin.at.set(way.x, floorAt(way.x, way.z), way.z);
      }
    }
    small.size = 0.74;
    small.hat = 0;
    small.seat = mud.clone().addScaledVector(toHer, -1.6);
  }

  function walkTo(goblin, to, dt, pace) {
    const [dx, dz] = [to.x - goblin.at.x, to.z - goblin.at.z];
    const far = Math.hypot(dx, dz);
    if (far < 0.12) return true;
    const go = Math.min(far, pace * dt);
    goblin.at.x += (dx / far) * go;
    goblin.at.z += (dz / far) * go;
    goblin.at.y = floorAt(goblin.at.x, goblin.at.z);
    goblin.facing = turnTo(goblin.facing, Math.atan2(-dx, -dz), 9 * dt);
    goblin.clip = pace > 2 ? 'run' : 'walk';
    return false;
  }

  function watch(age, dt) {
    if (!crowd) return;
    const herNow = stage.her();
    const drummers = others.filter((g) => g.kind === 'drummer');
    const drumsStopped = Math.floor((age - END.drums.first) / END.drums.apart) + 1; // nine drums, one after the other
    for (const goblin of others) {
      if (goblin.state !== 'crown') continue; // her spell has sent it flying
      const isThere = walkTo(goblin, goblin.seat, dt, 5);
      if (!isThere) { goblin.face = FACES.shout; continue; }
      const sees = age < END.turn + (goblin.id % 9) * 0.06 ? mud : herNow;
      goblin.facing = turnTo(goblin.facing, headingTo(goblin.at, age > END.steps && small && goblin.id % 3 === 0 ? small.at : sees), 5 * dt);
      if (goblin.kind === 'drummer') {
        const isStill = drummers.indexOf(goblin) < drumsStopped; // one drum, then the next
        goblin.clip = isStill ? 'idle' : 'drum';
        goblin.face = isStill ? FACES.shout : FACES.grin;
      } else {
        goblin.clip = 'idle';
        goblin.face = age > END.turn ? FACES.shout : FACES.grin;
      }
      goblin.clipTime = goblin.clip === 'idle' && age > END.turn ? goblin.id * 0.37 : goblin.clipTime; // they hold their breath
    }
  }

  function smallOne(age, dt) {
    if (!small || !crown) return;
    const herNow = stage.her();
    if (age < END.steps) {
      if (walkTo(small, small.seat, dt, 5)) {
        small.facing = turnTo(small.facing, headingTo(small.at, mud), 5 * dt);
        small.clip = 'idle';
      }
      return;
    }
    if (age < END.lifts) { // to the crown
      if (walkTo(small, way.copy(mud).addScaledVector(toHer, -0.45), dt, 1.1)) {
        small.clip = 'work';
        small.facing = turnTo(small.facing, headingTo(small.at, mud), 6 * dt);
      }
      small.face = FACES.grin;
      return;
    }
    walkFrom ??= small.at.clone();
    const come = smoothstep(age, END.comes, END.asks);
    way.subVectors(walkFrom, herNow).setY(0).setLength(STANDS).add(herNow);
    small.at.lerpVectors(walkFrom, way, come);
    small.at.y = floorAt(small.at.x, small.at.z);
    small.facing = turnTo(small.facing, headingTo(small.at, herNow), 6 * dt);
    small.clip = 'offer';
    small.face = age > END.asks ? FACES.shout : FACES.grin;
    // The crown is as big as he is; he holds it high in both hands.
    side.set(-Math.sin(small.facing), 0, -Math.cos(small.facing));
    const up = smoothstep(age, END.lifts, END.lifts + 0.7);
    way.copy(small.at).addScaledVector(side, lerp(0.45, 0.14, up));
    way.y += lerp(0.12, 1.3, up) * small.size + (come > 0 && come < 1 ? Math.abs(Math.sin(age * 9)) * 0.03 : 0);
    crown.position.copy(way);
    crown.quaternion.setFromAxisAngle(side.set(0, 1, 0), small.facing);
    crown.scale.setScalar(lerp(1, 0.55, up));
    stage.look(way.copy(small.at).setY(small.at.y + 0.9), dt);
  }

  function update(age, dt) {
    const fall = clamp((age - END.snap) / (END.falls - END.snap), 0, 1);
    if (age > END.snap && once('snap')) {
      shape.breakOff('stiltR', way.set(-ahead.z * 4, 2, ahead.x * 4));
      effects.puff(b.at, 10, 1, 1.2);
    }
    // He goes over like a tall tree, slowly and then all at once.
    shape.state.topple = fall ** 2.4 * 1.45;
    shape.state.offset = 0;
    if (fall >= 1 && once('flour')) {
      for (let i = 0; i < 4; i++) effects.puff(way.copy(lands).setY(lands.y + 0.4 + i * 0.5), 22, 2.4 - i * 0.3, 2.4, 'chimney');
      effects.burst(way.copy(lands).setY(lands.y + 1), '#fffaf0', 90, 9, 0.5, 1.2, 4);
      stage.say(WORDS.last, 2.5);
      shape.breakOff('pipe', way.set(0, 5, 0));
      shape.breakOff('flag', way.set(1, 5, 1));
      shape.breakOff('tap', way.set(-1, 5, 1));
    }
    if (age > END.falls - 0.25 && !crown) {
      crown = shape.dropCrown();
      from.copy(crown.position);
    }
    if (crown && age < END.lifts) { // it flies off, then rolls on its edge and comes to lie in the mud
      const t = clamp((age - END.falls + 0.25) / (END.crownLands - END.falls), 0, 1);
      crown.position.lerpVectors(from, mud, smoothstep(t, 0, 1));
      crown.position.y = lerp(from.y, mud.y + 0.2, t * t) + Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 1.4;
      crown.rotation.set((1 - t) * t * 30, t * 9, (1 - t) * 1.4 + Math.sin(t * 30) * 0.3 * (1 - t));
      if (t >= 1) crown.rotation.set(0.14, 0.6, 0.32);
      if (t >= 1 && once('mud')) effects.burst(mud, '#8a6038', 24, 4, 0.25, 0.7, 9);
    }
    if (age > END.gather && once('gather')) gather();
    if (done.has('gather')) {
      watch(age, dt);
      smallOne(age, dt);
    }
    if (age > END.asks && once('asks')) stage.say(WORDS.queen, 6);
  }

  return (stage.finale = {
    shape,
    update,
    mud,
    lands,
    get small() { return small; },
    get crown() { return crown; },
    // The town goes back to its business.
    release() {
      for (const goblin of crowd?.goblins ?? []) {
        if (goblin.state !== 'crown') continue;
        delete goblin.seat;
        crowd.heal(goblin);
      }
      sacks.dispose();
      puddle.parent?.remove(puddle);
    },
  });
}

// Fat flour sacks in the market's yard, where he comes down
function createSacks(shape, at) {
  const body = new THREE.SphereGeometry(0.55, 10, 8).scale(1, 0.78, 0.85);
  const neck = new THREE.CylinderGeometry(0.16, 0.26, 0.24, 8);
  const paint = new THREE.MeshToonMaterial({ color: '#efe4c4' });
  const group = new THREE.Group();
  const spots = [[0, 0.4, 0], [1.05, 0.4, 0.2], [-1, 0.4, -0.25], [0.25, 0.4, 1], [-0.3, 0.4, -1.05], [0.45, 1.15, 0.2], [-0.5, 1.1, 0.15]];
  spots.forEach(([x, y, z], i) => {
    for (const [geometry, up] of [[body, 0], [neck, 0.46]]) {
      const mesh = new THREE.Mesh(geometry, paint);
      mesh.position.set(x, y + up, z);
      mesh.rotation.set(Math.sin(i * 3) * 0.2, i, Math.cos(i * 5) * 0.2);
      mesh.castShadow = true;
      group.add(mesh);
    }
  });
  group.position.copy(at);
  shape.rig.parent.add(group);
  return {
    dispose() {
      group.parent?.remove(group);
      body.dispose();
      neck.dispose();
      paint.dispose();
    },
  };
}
