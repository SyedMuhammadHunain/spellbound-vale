// What is seen of the King: the Royal Contraption, a throne on four unlike wheels, and later the Very Tall King,
// his bath on two stilts. All scrap is pieces (debris.js), so it falls apart piece by piece. Also his runners,
// his porridge and the flour sacks into which he falls.
import * as THREE from 'three';
import { createBuilder } from './building-parts.js';
import { createPiece, loosen } from './debris.js';
import { createKingBody, poseKing } from './goblin-king-body.js';
import { helpers } from './goblin-town.js';
import { createGoblinView } from './goblin-view.js';
import { BRAVE, PORRIDGE, WHEELS } from './goblin-king.js';
import { FACES, HATS, PROPS } from './goblin-shapes.js';

const WOOD = '#9a6436';
const BEAM = '#6b4128';
const BRASS = '#e2b044';
const IRON = '#59606c';
const CREAM = '#f6e7c2';
const RED = '#c8473a';
export const SEAT = { one: 1.95, two: 4.1 }; // metres: where he sits, on the Contraption and in the bath
export const STILT = { hip: 4.3, wide: 0.85 };
const ASSEMBLE = 2.2; // seconds in which the goblins nail the bits together
// The wheels, no two alike: [x, z, radius, colour]
const HUBS = [[-1.75, 1.35, 0.95, '#b9513f'], [1.75, 1.35, 0.7, '#3f7f86'], [-1.75, -1.35, 0.72, '#c98a32'], [1.75, -1.35, 1.12, '#7a5a92']];
export const HORN_AT = new THREE.Vector3(1.2, 2.6, 1.7);

const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const way = new THREE.Vector3();
const { lerp, clamp, smoothstep } = THREE.MathUtils;

// The parts of the two machines, each built as the town is (goblin-town.js). +z is ahead.
const CONTRAPTION = {
  deck(h) {
    for (let i = 0; i < 6; i++) h.box([(i - 2.5) * 0.52, 1.25, 0], [0.5, 0.22, 3.5], i % 2 ? WOOD : '#c38d52');
    for (const side of [-1, 1]) {
      h.box([side * 1.6, 1.05, 0], [0.22, 0.3, 3.7], BEAM);
      for (const z of [-1.7, 1.7]) h.box([0, 1.1, z], [3.2, 0.26, 0.18], BEAM);
    }
    for (const [x, z] of [[-1.45, 1.65], [1.45, 1.65]]) h.box([x, 1.55, z], [0.14, 0.5, 0.14], BRASS);
  },
  throne(h) {
    h.box([0, 1.66, -0.55], [1.7, 0.6, 1.1], RED, { matter: 'plain' });
    h.box([0, 1.98, -0.55], [1.6, 0.14, 1.0], BRASS);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.4;
      const high = 2.1 - Math.abs(i - 2) * 0.28;
      h.box([x, 1.9 + high / 2, -1.25], [0.38, high, 0.18], i % 2 ? RED : '#e8a93a', { matter: 'plain' });
      h.add('cap', [x, 2.02 + high, -1.25], [0.34, 0.34, 0.34], BRASS, { matter: 'plain' });
    }
    for (const side of [-1, 1]) h.box([side * 0.98, 2.2, -0.6], [0.22, 0.2, 1.1], BRASS);
  },
  canopy(h) {
    for (const x of [-1.35, 1.35]) for (const z of [-1.55, 0.35]) for (let r = 0; r < 3; r++) h.log([x, 1.9 + r, z], [0.13, 1, 0.13], BEAM);
    h.stripes({ x: 0, z: -0.6, width: 3.2, depth: 2.4, high: 5.45, fall: 0.35, colors: ['#7a4f9c', CREAM] });
    for (const x of [-1.35, 1.35]) h.box([x, 5.75, -1.55], [0.3, 0.3, 0.3], BRASS, { turn: [0.6, 0.6, 0] });
  },
  mirror(h) {
    for (let r = 0; r < 2; r++) h.log([-1.6, 1.7 + r * 0.7, 1.45], [0.14, 0.72, 0.14], BRASS);
    h.add('pane', [-1.6, 3.15, 1.45], [0.82, 1.15, 0.07], '#cfe9ff', { turn: [0, 0.35, 0], isWindow: true, matter: 'plain' });
    for (const x of [-0.48, 0.48]) h.box([-1.6 + x * 0.94, 3.15, 1.45 - x * 0.34], [0.13, 1.28, 0.16], BRASS, { turn: [0, 0.35, 0] });
    for (const y of [2.55, 3.75]) h.box([-1.6, y, 1.45], [1.02, 0.14, 0.16], BRASS, { turn: [0, 0.35, 0] });
    h.add('cap', [-1.6, 3.96, 1.45], [0.34, 0.34, 0.34], BRASS, { matter: 'plain' });
  },
  horn(h) {
    h.log([1.2, 1.75, 1.6], [0.14, 0.8, 0.14], BEAM);
    for (let i = 0; i < 4; i++) h.log([1.2, 2.25 + i * 0.1, 1.45 + i * 0.3], [0.24 + i * 0.17, 0.32, 0.24 + i * 0.17], BRASS, { turn: [1.3, 0, 0] });
    h.box([1.2, 2.18, 1.2], [0.34, 0.34, 0.34], RED, { matter: 'plain' });
  },
  kettle(h) {
    for (const x of [-0.45, 0.45]) h.box([0.05 + x * 0.7, 1.45, 1.45], [0.14, 0.3, 0.14], IRON);
    h.log([0.05, 1.7, 1.45], [0.85, 0.55, 0.85], '#3f4450');
    h.log([0.05, 2.0, 1.45], [0.92, 0.1, 0.92], IRON);
    h.log([0.05, 2.05, 1.45], [0.74, 0.05, 0.74], '#e9dcae', { matter: 'plain' });
    h.add('cap', [0.2, 2.1, 1.38], [0.26, 0.14, 0.26], '#f4e9c2', { matter: 'plain' });
    h.log([-0.38, 2.28, 1.45], [0.08, 0.7, 0.08], WOOD, { turn: [0, 0, 0.6] });
  },
  catapult(h) {
    for (const x of [1.0, 1.55]) h.box([x, 2.0, -1.3], [0.14, 1.3, 0.2], BEAM);
    h.log([1.27, 2.65, -1.3], [0.16, 0.8, 0.16], IRON, { turn: [0, 0, Math.PI / 2] });
  },
  arm(h) {
    for (let i = 0; i < 4; i++) h.box([1.27, 2.68 + i * 0.3, -1.3 - i * 0.26], [0.16, 0.42, 0.16], WOOD, { turn: [-0.72, 0, 0] });
    h.log([1.27, 3.86, -2.35], [0.62, 0.22, 0.62], IRON);
    h.add('cap', [1.27, 4.1, -2.35], [0.55, 0.44, 0.55], '#a7dd5a', { matter: 'plain' });
    h.box([1.27, 2.3, -1.0], [0.45, 0.45, 0.45], IRON);
  },
  flags(h) {
    for (const side of [-1, 1]) {
      h.log([side * 1.55, 2.6, -1.8], [0.09, 2.6, 0.09], BEAM);
      for (let i = 0; i < 3; i++) h.box([side * 1.55, 3.6 - i * 0.04, -2.05 - i * 0.42], [0.05, 0.6 - i * 0.13, 0.44], side > 0 ? '#2f8f8f' : RED, { dry: true, matter: 'plain' });
    }
  },
};
for (const [i, name] of WHEELS.entries()) CONTRAPTION[name] = (h) => h.wheel([0, 0, 0], HUBS[i][2], 1, HUBS[i][3]);

const stilt = (side) => (h) => {
  const x = side * STILT.wide;
  for (let i = 0; i < 5; i++) h.log([x + Math.sin(i * 2.2) * 0.04, 0.35 + i * 0.82, 0], [0.3 - i * 0.012, 0.84, 0.3 - i * 0.012], i % 2 ? WOOD : BEAM);
  for (const y of [0.95, 2.6]) h.log([x, y, 0], [0.38, 0.14, 0.38], IRON);
  h.box([x, 0.12, 0.18], [0.55, 0.24, 0.85], '#5b3a2a'); // his old boot, or somebody's
};
const TALL = {
  stiltL: stilt(-1),
  stiltR: stilt(1),
  bath(h) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const turn = [0, Math.PI / 2 - Math.atan2(Math.sin(a) / 0.95, Math.cos(a) / 1.45), 0];
      h.box([Math.cos(a) * 1.45, 4.75, Math.sin(a) * 0.95], [0.62, 0.95, 0.18], '#f4f1ea', { turn, matter: 'stone' });
      h.box([Math.cos(a) * 1.52, 5.27, Math.sin(a) * 1.0], [0.66, 0.16, 0.28], BRASS, { turn });
    }
    h.box([0, 4.32, 0], [2.7, 0.2, 1.7], '#f4f1ea', { matter: 'stone' });
    for (const [x, z] of [[-1.05, -0.65], [1.05, -0.65], [1.05, 0.65], [-1.05, 0.65]]) h.box([x, 4.12, z], [0.24, 0.3, 0.24], BRASS);
  },
  // What the goblins nailed on: a flag, a tap, a stove pipe
  pipe(h) {
    for (let i = 0; i < 3; i++) h.log([-1.62, 5.0 + i * 0.55, -0.4], [0.28, 0.56, 0.28], IRON);
    h.log([-1.45, 6.6, -0.4], [0.27, 0.55, 0.27], IRON, { turn: [0, 0, -0.9] });
  },
  flag(h) {
    h.log([1.62, 5.7, -0.5], [0.09, 1.9, 0.09], BEAM);
    for (let i = 0; i < 3; i++) h.box([1.62, 6.45 - i * 0.04, -0.75 - i * 0.4], [0.05, 0.55 - i * 0.12, 0.42], '#e8a93a', { dry: true, matter: 'plain' });
  },
  tap(h) {
    h.log([0, 5.4, 1.12], [0.16, 0.4, 0.16], BRASS);
    h.log([0, 5.58, 1.28], [0.15, 0.4, 0.15], BRASS, { turn: [Math.PI / 2, 0, 0] });
    h.box([0, 5.72, 1.12], [0.46, 0.09, 0.09], BRASS);
  },
};
export const TORN = ['canopy', 'mirror', 'horn', 'catapult', 'kettle', 'flags', ...WHEELS, 'pipe', 'flag', 'tap'];
const WITH = { catapult: ['catapult', 'arm'] };

function hitPiece(radius) {
  const piece = createPiece({ shape: 'glow-ball', position: new THREE.Vector3(), scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } });
  piece.radius = radius;
  piece.worn = true; // nothing draws it: it is him
  return piece;
}

export function createKingShape(scene) {
  const king = createKingBody();
  const rig = new THREE.Group(); // carries him; the pieces follow its matrix
  rig.add(king.root);
  scene.add(rig);

  // All pieces, with where they belong on their machine
  const parts = [];
  for (const [machine, groups] of [[1, CONTRAPTION], [2, TALL]]) {
    for (const [n, [group, build]] of Object.entries(groups).entries()) {
      const builder = createBuilder(77 + n * 13 + machine, () => 0);
      build(helpers(builder));
      for (const made of builder.parts) {
        if (made.scale.x <= 0.02) continue;
        const piece = createPiece({ ...made, lives: null, moves: true });
        // What is nailed on later is not yet there to be torn off.
        const own = { group, machine, piece, isWorn: machine === 1, isWaiting: machine === 2, position: piece.position.clone(), rotation: piece.rotation.clone(), scale: piece.scale.clone(), from: null };
        if (machine === 2) piece.scale.setScalar(0.001);
        parts.push(own);
      }
    }
  }
  const belly = hitPiece(1.15);
  const face = hitPiece(0.8);
  const pieces = [belly, face, ...parts.map((p) => p.piece)];

  // His runners, goblins like all the others
  const runnerView = createGoblinView(scene, BRAVE.count);
  const colours = ['#8fbf4d', '#a9c646', '#6fae62', '#bdb84a'].map((c) => new THREE.Color(c));
  const tunic = new THREE.Color(RED);
  const trousers = new THREE.Color(BEAM);
  const runners = Array.from({ length: BRAVE.count }, (_, i) => ({
    kind: 'grubber', at: new THREE.Vector3(), up: 0, facing: 0, roll: 0, pitch: 0, size: 0.95 + (i % 3) * 0.08, clip: 'run', clipTime: i * 0.13,
    hat: i % 3 ? HATS.pot : HATS.feather, face: FACES.angry, prop: PROPS.weapon, looks: [1 + (i % 4) * 0.1, 0.9 + (i % 3) * 0.2, 1, 1], skin: colours[i % 4], cloth: tunic, second: trousers,
  }));

  const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const porridge = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), flat('#efe1a8', 0.92));
  porridge.visible = false;
  scene.add(porridge);

  const rigTurn = new THREE.Quaternion();
  const turned = new THREE.Quaternion();
  const local = new THREE.Vector3();
  const groupTurn = new THREE.Quaternion();
  const pivot = new THREE.Vector3();
  let time = 0;
  let form = 1;
  let assembled = 0;
  let wheelTurn = 0;
  let lastAt = null;

  // How each group of pieces moves on its machine: it turns about a pivot, and may be set elsewhere.
  const moves = {};
  const still = { turn: new THREE.Quaternion(), pivot: new THREE.Vector3(), move: new THREE.Vector3() };
  const moveOf = (group) => (moves[group] ??= { turn: new THREE.Quaternion(), pivot: new THREE.Vector3(), move: new THREE.Vector3() });
  WHEELS.forEach((name, i) => moveOf(name).move.set(HUBS[i][0], HUBS[i][2], HUBS[i][1]));

  const state = {
    stand: 0, // of him, on his seat
    offset: 0, // metres ahead or behind, for the entrance
    topple: 0, // radians that the tall one has gone over
    snapped: false,
    legs: [0, 0], // swing of the stilts
    lift: [0, 0],
  };

  function place(part, dt) {
    const { piece } = part;
    if ((!part.isWorn && !part.isWaiting) || piece.state !== 'solid') return;
    const m = moves[part.group] ?? still;
    local.copy(part.position);
    if (WHEELS.includes(part.group)) { // built at the origin, facing ahead
      local.applyQuaternion(m.turn).add(m.move);
      turned.copy(m.turn).multiply(part.rotation);
    } else {
      local.sub(m.pivot).applyQuaternion(m.turn).add(m.pivot).add(m.move);
      turned.copy(m.turn).multiply(part.rotation);
    }
    if (part.machine === 2 && assembled < 1) { // the bits fly together
      const share = smoothstep(assembled * 1.6 - ((part.position.y / 9) * 0.6), 0, 1);
      part.from ??= new THREE.Vector3((Math.random() - 0.5) * 9, 0.2, (Math.random() - 0.5) * 9);
      local.lerpVectors(part.from, local, share);
      local.y += Math.sin(share * Math.PI) * 2.5;
      piece.scale.copy(part.scale).multiplyScalar(Math.max(0.02, share));
    } else piece.scale.copy(part.scale);
    piece.position.copy(local).applyMatrix4(rig.matrix);
    piece.rotation.copy(rigTurn).multiply(turned);
    piece.changed = true;
  }

  function breakOff(group, velocity) {
    for (const part of parts) {
      if (!part.isWorn || !(WITH[group] ?? [group]).includes(part.group)) continue;
      part.isWorn = false;
      way.copy(velocity).add(local.set((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4));
      loosen(part.piece, way);
    }
  }

  function setForm(n) {
    if (n === form) return;
    form = n;
    for (const group of Object.keys(CONTRAPTION)) breakOff(group, way.set(0, 6, 0).clone());
    assembled = 0;
    for (const part of parts) if (part.isWaiting) Object.assign(part, { isWaiting: false, isWorn: true });
  }

  // What he and his machine do, from the rules
  function act(dt, b) {
    const { state: doing, attack, announce, share, data = {} } = b;
    const is = (name) => (doing === 'announcing' || doing === 'attacking') && attack === name;
    const speed = lastAt ? b.at.distanceTo(lastAt) / Math.max(dt, 1e-4) : 0;
    (lastAt ??= new THREE.Vector3()).copy(b.at);
    const spins = is('charge') && doing === 'announcing' ? 16 * announce : speed;
    wheelTurn += dt * spins;
    WHEELS.forEach((name, i) => moveOf(name).turn.setFromAxisAngle(X, wheelTurn / HUBS[i][2]).multiply(turned.setFromAxisAngle(UP, Math.PI / 2)));
    const arm = moveOf('arm');
    arm.pivot.set(1.27, 2.65, -1.3);
    arm.turn.setFromAxisAngle(X, is('cabbages') ? (doing === 'announcing' ? -0.6 * announce : lerp(-0.6, 1.5, Math.min(1, share * 4))) : 0);
    const kettle = moveOf('kettle');
    kettle.pivot.set(0.05, 1.6, 1.9);
    kettle.turn.setFromAxisAngle(X, is('porridge') ? (doing === 'announcing' ? 0.4 * announce : 1.15) : 0);
    const horn = moveOf('horn');
    horn.move.y = is('brave') || (is('charge') && doing === 'announcing') ? Math.abs(Math.sin(time * 22)) * 0.14 : 0;

    // The stilts walk
    const stride = form === 2 ? clamp(speed / 3, 0, 1) : 0;
    ['stiltL', 'stiltR'].forEach((name, i) => {
      const m = moveOf(name);
      let swing = Math.sin(time * 4.2 + i * Math.PI) * 0.22 * stride;
      let lift = Math.max(0, Math.cos(time * 4.2 + i * Math.PI)) * 0.3 * stride;
      if (i === 1 && is('stomp')) {
        swing = doing === 'announcing' ? -0.55 * announce : -0.55 * Math.max(0, 1 - share * 4);
        lift = doing === 'announcing' ? 1.3 * announce : 1.3 * Math.max(0, 1 - share * 4);
      }
      state.legs[i] = swing;
      state.lift[i] = lift;
      m.pivot.set((i ? 1 : -1) * STILT.wide, STILT.hip, 0);
      m.turn.setFromAxisAngle(X, swing);
      m.move.y = lift;
    });

    // Him
    const calm = doing === 'calm';
    const stuck = (data.stuckFor ?? 0) > 0 || doing === 'stunned';
    const p = { time, look: 0, ears: 0, brows: 0 };
    let stand = form === 2 ? 0.2 : 0;
    if (doing === 'roaming' || doing === 'resting' || doing === 'waiting') {
      // He cannot help it: he looks into the mirror.
      const isAdmiring = !b.broken.has('mirror') && form === 1 && Math.sin(time * 0.7) > 0.35;
      p.look = isAdmiring ? -0.65 : Math.sin(time * 0.8) * 0.2;
      p.brows = isAdmiring ? -0.8 : 0;
      p.armR = isAdmiring ? [-2.4, 0.5] : [-0.3, 0.35];
      king.comb.visible = isAdmiring;
    } else king.comb.visible = false;
    if (doing === 'announcing') Object.assign(p, { brows: 0.9, shout: announce > 0.35, ears: 0.3 * announce });
    if (is('brave') || is('charge')) Object.assign(p, { armR: [-1.6 - 0.2 * Math.sin(time * 9), 0.15], shout: true }), stand = 0.55;
    if (is('cabbages')) p.armL = [-2.4 * (doing === 'announcing' ? announce : 1), -0.5];
    if (is('porridge')) Object.assign(p, { armL: [-1.3, -0.2], armR: [-1.3, 0.2] });
    if (is('stomp')) Object.assign(p, { armL: [-0.4, -1.4], armR: [-0.4, 1.4] });
    if (is('junk')) Object.assign(p, { armL: [-1.2 - Math.sin(time * 11) * 1.5, -0.5], armR: [-1.2 + Math.sin(time * 11) * 1.5, 0.5], nod: 0.25 });
    if (stuck) Object.assign(p, { tilt: Math.sin(time * 6) * 0.3, shout: true, brows: -0.6, ears: -0.4, armL: [-0.2, -1], armR: [-0.2, 1] });
    if (doing === 'frozen') Object.assign(p, { time: 0, shout: true, brows: -1 });
    if (calm) Object.assign(p, { nod: -0.15, brows: -0.9, shout: false, armR: [-2.7, 0.4] }); // admiring his curl
    if (doing === 'changing') Object.assign(p, { shout: true, armL: [-2.6, -0.6], armR: [-2.6, 0.6], ears: Math.sin(time * 12) * 0.4 });
    if (doing === 'dead') Object.assign(p, { shout: true, brows: -1, armL: [-2.8, -0.8], armR: [-2.8, 0.8], ears: Math.sin(time * 14) * 0.5 });
    king.hair.visible = (data.curls ?? 0) > 0 || calm;
    state.stand += (stand - state.stand) * (1 - Math.exp(-dt * 6));
    return p;
  }

  const shape = {
    pieces,
    parts,
    king,
    rig,
    state,
    isVisible: true,
    breakOff,
    setForm,
    get form() { return form; },
    // The crown comes off his head and is a thing of its own.
    dropCrown() {
      if (king.crown.parent !== scene) scene.attach(king.crown);
      return king.crown;
    },
    update(dt, b) {
      time += dt;
      assembled = Math.min(1, assembled + (form === 2 ? dt / ASSEMBLE : 0));
      if (b.state !== 'waiting' && state.pose) { // the entrance is over, or was skipped
        state.pose = null;
        state.offset = 0;
      }
      const pose = state.pose ?? act(dt, b);
      rigTurn.setFromAxisAngle(UP, b.facing + Math.PI);
      // Going over like a tall tree, about its feet
      rigTurn.multiply(groupTurn.setFromAxisAngle(X, state.topple));
      const rocks = (b.data?.rocking ?? 0) > 0 ? Math.sin(time * 9) * 0.06 : 0;
      rigTurn.multiply(groupTurn.setFromAxisAngle(way.set(0, 0, 1), rocks));
      way.set(0, 0, state.offset).applyAxisAngle(UP, b.facing + Math.PI);
      rig.position.copy(b.at).add(way);
      if (state.offset !== 0) rig.position.y += Math.abs(Math.sin(state.offset * 2.6)) * 0.12; // it bumps along
      rig.quaternion.copy(rigTurn);
      rig.updateMatrix();
      for (const part of parts) place(part, dt);

      const seat = form === 1 ? SEAT.one : lerp(SEAT.one, SEAT.two + 0.35, smoothstep(assembled, 0.3, 1));
      king.root.position.set(0, seat + state.stand, form === 1 ? -0.45 : 0);
      king.root.visible = shape.isVisible;
      poseKing(king, pose);
      king.titles.visible = Boolean(pose.titles);
      if (pose.titles) king.titles.scale.y = pose.titles;
      rig.updateMatrixWorld(true);
      king.belly.getWorldPosition(belly.position);
      belly.position.y += 0.8;
      king.neck.getWorldPosition(face.position);
      face.position.y += 0.4;
      pivot.copy(belly.position);

      // Porridge and runners, from the rules
      let n = 0;
      porridge.visible = false;
      for (const hazard of b.hazards ?? []) {
        if (hazard.kind === 'porridge') {
          porridge.visible = true;
          porridge.position.copy(hazard.at).y += 0.06;
          porridge.scale.setScalar(PORRIDGE.wide * (0.96 + Math.sin(time * 3) * 0.04));
          porridge.material.color.set(hazard.isIced ? '#c8f0ff' : '#efe1a8');
        } else if (hazard.kind === 'runner' && n < runners.length) {
          const runner = runners[n++];
          runner.at.copy(hazard.at);
          runner.up = hazard.up;
          runner.pitch = hazard.spin;
          runner.facing = Math.atan2(-hazard.dir.x, -hazard.dir.z);
          runner.clip = hazard.isDown ? 'fly' : 'run';
          runner.face = hazard.isDown ? FACES.shout : FACES.angry;
          runner.clipTime += dt;
        }
      }
      // While he points, they stand and wait.
      if (n === 0 && b.data?.waiting && b.state === 'announcing') {
        for (const at of b.data.waiting) {
          const runner = runners[n++];
          runner.at.copy(at);
          Object.assign(runner, { up: 0, pitch: 0, facing: Math.atan2(-b.data.dir.x, -b.data.dir.z), clip: 'raise', face: FACES.angry });
          runner.clipTime = b.announce * 0.99;
        }
      }
      if (shape.camera) runnerView.draw(runners.slice(0, n), shape.camera, dt);
    },
    jointAt(name, out) {
      return out.copy(name === 'crown' ? king.crown.getWorldPosition(way) : belly.position);
    },
    dispose() {
      scene.remove(rig, porridge, king.crown);
      runnerView.dispose();
      porridge.geometry.dispose();
      porridge.material.dispose();
      king.dispose();
    },
  };
  return shape;
}
