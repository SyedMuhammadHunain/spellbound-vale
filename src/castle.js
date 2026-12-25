// The black ruined castle in the great forest: where its parts stand, its gate and its throne hall.
// The places are in dark-places.js, the shapes in castle-shapes.js. Its parts are sites like those of the villages:
// they sleep, are drawn cheaply from far, and wake as pieces that break, burn, freeze, fall and are healed.
//
// The world makes one: world.castle = createCastle(sites, { sleepers, scene }). Use it like this:
//   castle.gate.isOpen            false at first. While closed, the gate, the outer wall and the towers cannot be
//                                 broken, and thorns fill the gaps, so nobody gets into the yard on foot.
//   castle.gate.open()            the wings swing in within 2 s and the thorns wither. From now on all breaks.
//   castle.gate.open(true)        the same at once, for a saved game.
//   castle.gate.close()           shut and warded again at once, thorns grown, the outer parts whole: for the quests
//                                 begun anew. Whoever stands inside has to be moved out by the caller.
//   castle.hall.pillars           [{ x, z, r, high }], to hide behind
//   castle.hall.torches           [{ position, setColor(color), light(share) }]; share 0 is out, 1 is full
//   castle.hall.openRoof(point)   the whole roof flies off in pieces, away from point; after about 3 s they are gone
//   castle.hall.mend()            all of the hall goes back to its place, within 2 s
//   castle.update(dt, feet)       every picture; world.update does this
import * as THREE from 'three';
import { putTogether } from './building-parts.js';
import { createFlames } from './castle-flames.js';
import * as part from './castle-shapes.js';
import { GATE, HALL } from './dark-places.js';
import { isDamaged, loosen, rebuild, sendHome, vanish } from './debris.js';
import { CASTLE, DITCH, groundHeight } from './ground.js';
import { motionOf } from './motion.js';

const OPEN_TIME = 2; // seconds
const OPEN_ANGLE = 1.62; // radians that each wing turns
const INSIDE_SEEN = 120; // metres; further away nobody sees what is inside the hall
const SUPPORT_EVERY = 0.4; // seconds
const FLY = { out: [10, 14], up: [6, 11] }; // metres per second
const DUST = [2.2, 3.2]; // seconds after which a flying piece of roof turns to nothing, before the pile gets slow
const LIT = new THREE.Color('#8a4fd0'); // what the torches throw on the stone near them
const LIT_REACH = 7; // metres
const PURPLE = new THREE.Color(1.1, 0.28, 2.4);
const UP_AXIS = [0, 1, 0];

const X = CASTLE.x;
const LEVEL = groundHeight(CASTLE.x, CASTLE.z);
const BACK = HALL.z - HALL.long / 2 - part.HALL_DEEP / 2; // the middle of the hall's back wall, which is also the outer one
const FRONT = HALL.doors.z + part.HALL_DEEP / 2;
const SIDE = HALL.wide / 2 + part.HALL_DEEP / 2; // from the middle of the hall to the middle of its side walls
export const DOOR_HALF = 3.2;

// The outer wall goes through these corners, seen from the yard: the gate, then round by the right.
const CORNERS = [[-18, GATE.z], [18, GATE.z], [28, -348], [28, -382], [18, BACK], [-18, BACK], [-28, -382], [-28, -348]].map(([x, z]) => ({ x: X + x, z }));
const TOWERS = [
  { x: 23, z: -341, radius: 3.5, rows: 9, point: [2, 1.8, 1.6, 1.4, 1.2] }, // front right
  { x: 23, z: -388.8, radius: 4, rows: 17, point: [2.8, 2.6, 2.4, 2.2, 2, 1.8], crystal: true }, // the great one
  { x: -23, z: -388.8, radius: 3.5, rows: 12, point: [2.4, 2.2, 2, 1.8, 1.5] }, // back left
  { x: -23, z: -341, radius: 3.5, rows: 8, broken: 3 }, // the one that fell
];

// Whether a place is inside the outer wall
export function isInCastle(x, z) {
  return CORNERS.every((from, i) => {
    const to = CORNERS[(i + 1) % CORNERS.length];
    return (to.x - from.x) * (z - from.z) - (to.z - from.z) * (x - from.x) < 0;
  });
}

// One part. name says what it is; build(builder, site) adds its pieces around x, the level of the castle, z.
function site(name, x, z, { turn = 0, reach, height, build, ...more }) {
  const own = { kind: name, part: name, x, y: LEVEL, z, turn, reach, height, seed: 7, isBuilding: true, isDark: true, ...more };
  own.create = () => {
    if (own.isWithered) return { kind: 'house', center: new THREE.Vector3(x, LEVEL, z), pieces: [], site: own };
    const structure = putTogether({ ...own, build: (b) => build(b, own) });
    structure.site = own;
    if (own.isLit) light(structure.pieces);
    for (const piece of structure.pieces) piece.isFixed = own.isWarded;
    if (own.axes) {
      for (const piece of structure.pieces) piece.closed = { position: piece.home.position.clone(), rotation: piece.home.rotation.clone() };
      pose(own, structure.pieces);
    }
    return structure;
  };
  return own;
}

const torchPlaces = [-373.5, -379, -385, -390.5].flatMap((z) => [-1, 1].map((way) => ({ way, z, position: new THREE.Vector3(X + way * (HALL.wide / 2 - 0.55), LEVEL + part.TORCH_HIGH + 0.3, z) })));
const braziers = [[-3.9, DITCH.z + 4.6], [3.9, DITCH.z + 4.6], [-9.5, -364.5], [9.5, -364.5], [-3.55, HALL.z - HALL.long / 2 + 1.2], [3.55, HALL.z - HALL.long / 2 + 1.2]]
  .map(([x, z]) => new THREE.Vector3(X + x, LEVEL + part.BOWL_HIGH, z));

// Purple light on the stones near the torches, painted into their colour
function light(pieces) {
  for (const piece of pieces) {
    if (piece.color.r > 1 || piece.color.b > 1) continue; // it shines itself
    let near = Infinity;
    for (const { position } of torchPlaces) near = Math.min(near, position.distanceToSquared(piece.position));
    const share = 0.55 * Math.max(0, 1 - Math.sqrt(near) / LIT_REACH);
    piece.color.lerp(LIT, share);
    piece.home.color.copy(piece.color);
  }
}

// The wings of the gate where its angles have them
function pose(gate, pieces) {
  const turned = new THREE.Quaternion();
  for (const piece of pieces) {
    const matrix = motionOf(gate, piece.moves);
    piece.home.position.copy(piece.closed.position).applyMatrix4(matrix);
    piece.home.rotation.copy(piece.closed.rotation).premultiply(turned.setFromRotationMatrix(matrix));
    if (piece.state !== 'solid') continue;
    piece.position.copy(piece.home.position);
    piece.rotation.copy(piece.home.rotation);
    piece.changed = true;
  }
}

// A wall from one corner to the next, cut into parts of at most 12 m. skip: from where to where a tower stands in it.
// gaps: which of its parts have fallen down in one place
function outerWall(from, to, { gaps = [], skip = null } = {}) {
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  const turn = Math.atan2(-(to.z - from.z), to.x - from.x);
  const count = Math.ceil(long / 12);
  const spans = skip ? [[0, skip[0]], [skip[1], long]] : Array.from({ length: count }, (_, i) => [(i * long) / count, ((i + 1) * long) / count]);
  return spans.flatMap(([a, c], i) => {
    const [x, z] = [from.x + ((to.x - from.x) * (a + c)) / 2 / long, from.z + ((to.z - from.z) * (a + c)) / 2 / long];
    const span = c - a;
    const gap = gaps.includes(i) ? { at: 0, wide: Math.min(2.6, span - 3.5) } : null;
    const wall = site('wall', x, z, { turn, reach: span / 2 + 0.8, height: 11, isWarded: true, build: (b) => part.outerWall(b, { long: span, gap, supports: gap ? [] : [span / 2 - 1.5] }) });
    if (!gap) return [wall];
    return [wall, site('thorns', x, z, { turn, reach: 4, height: 5, isWarded: true, build: (b) => part.thorns(b, gap) })];
  });
}

function perimeter() {
  const [gateLeft, gateRight] = [-7, 7].map((x) => ({ x: X + x, z: GATE.z }));
  const [frontLeft, frontRight, right, backRight, cornerRight, cornerLeft, backLeft, left] = CORNERS;
  // A tower stands in the middle of each slanting wall
  const around = (from, to) => { const half = Math.hypot(to.x - from.x, to.z - from.z) / 2; return { skip: [half - 2.8, half + 2.8] }; };
  return [
    ...outerWall(gateRight, frontRight), ...outerWall(frontRight, right, around(frontRight, right)), ...outerWall(right, backRight, { gaps: [0] }),
    ...outerWall(backRight, cornerRight, { ...around(backRight, cornerRight), gaps: [0] }),
    ...outerWall(cornerRight, { x: X + SIDE + 0.3, z: BACK }), ...outerWall({ x: X - SIDE - 0.3, z: BACK }, cornerLeft),
    ...outerWall(cornerLeft, backLeft, around(cornerLeft, backLeft)), ...outerWall(backLeft, left, { gaps: [1] }),
    ...outerWall(left, frontLeft, { ...around(left, frontLeft), gaps: [1] }), ...outerWall(frontLeft, gateLeft),
  ];
}

function gateHouse() {
  const turrets = [-1, 1].map((way) => site('turret', X + way * 4.9, GATE.z, { reach: 4.5, height: 17, isWarded: true, build: (b) => part.turret(b, { way }) }));
  const arch = site('arch', X, GATE.z, { reach: 3.5, height: 14, isWarded: true, build: part.arch });
  const wings = site('gate', X, GATE.z, {
    reach: 3.5, height: 7, isWarded: true, build: part.wings,
    axes: { left: { at: [-part.GATE_HALF, 0, 0], axis: UP_AXIS }, right: { at: [part.GATE_HALF, 0, 0], axis: UP_AXIS } }, angles: { left: 0, right: 0 },
  });
  const [from, to] = [GATE.z - 0.4, DITCH.z + DITCH.floor + DITCH.side + 0.4]; // the bridge, along z
  const middle = (from + to) / 2;
  const bridge = site('bridge', X, middle, { reach: 5.5, height: 3, build: (b) => part.bridge(b, { from: from - middle, to: to - middle, deep: DITCH.deep }) });
  const lamps = site('braziers', X, DITCH.z + 4.6, { reach: 4.5, height: 3, build: (b) => [-3.9, 3.9].forEach((x) => part.brazier(b, [x, 0])) });
  return [...turrets, arch, wings, bridge, lamps];
}

function towers() {
  return TOWERS.map(({ x, z, ...options }) => site('tower', X + x, z, { reach: options.radius + 2.5, height: options.rows * 1.5 + 20, isWarded: true, build: (b) => part.tower(b, options) }));
}

function yard() {
  const fallen = [[-18.5, -346], [-14.5, -352], [-10.5, -358]];
  const shafts = [0, 1].map((i) => {
    const [from, to] = [fallen[i], fallen[i + 1]];
    const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    return site('fallen', X + x, z, { reach: 7, height: 8, build: (b) => part.fallenShaft(b, { from: [from[0] - x, from[1] - z], to: [to[0] - x, to[1] - z], radius: 2.9 - i * 0.2 }) });
  });
  // The pointed roof of the fallen tower lies on its side at the end
  const cap = site('fallen', X - 8, -361.5, {
    reach: 4, height: 4,
    build: (b) => {
      for (let i = 0; i < 4; i++) b.add('log', [i * 0.75, 1.3 - i * 0.22, -i * 0.9], [2.6 - i * 0.6, 1.2, 2.6 - i * 0.6], '#323866', { turn: [-Math.PI / 2 - 0.2, -0.7, 0, 'YXZ'], layer: 0, burns: true, matter: 'tiles' });
      part.rubble(b, { at: [0, 0], count: 12, spread: 6 });
    },
  });
  const columns = [[-6.5, -342, 5], [6.5, -342, 5], [-6.5, -350, 2], [6.5, -350, 5], [-6.5, -358, 5], [6.5, -358, 3]]
    .map(([x, z, rows]) => site('column', X + x, z, { reach: 1.5, height: 7, build: (b) => part.column(b, [0, 0], rows) }));
  const trees = [[15, -347], [19, -366], [-19, -370], [-13, -340]].map(([x, z]) => site('deadTree', X + x, z, { reach: 4, height: 8, build: (b) => part.deadTree(b, [0, 0]) }));
  const well = site('well', X + 15, -357, { reach: 2.5, height: 3, build: (b) => part.well(b, [0, 0]) });
  const lamps = [-9.5, 9.5].map((x) => site('braziers', X + x, -364.5, { reach: 2, height: 3, build: (b) => part.brazier(b, [0, 0]) }));
  const rubble = [[-19, -385], [20, -376], [12, -338], [-16, -364], [-23, -346]]
    .map(([x, z], i) => site('rubble', X + x, z, { reach: 4, height: 2, build: (b) => part.rubble(b, { at: [0, 0], count: 9 + (i % 3) * 3, spread: 5 }) }));
  return [...shafts, cap, ...columns, ...trees, well, ...lamps, ...rubble];
}

const inHall = { isHall: true, isLit: true };

function hall() {
  const third = (HALL.long + 2 * part.HALL_DEEP) / 3;
  const zOf = (i) => BACK - part.HALL_DEEP / 2 + (i + 0.5) * third; // from the back
  const windows = [-387.75, -381.75, -376.2];
  const sides = [-1, 1].flatMap((way) => [0, 1, 2].map((i) => {
    const z = zOf(i);
    // x of the wall runs to -z on the right side and to +z on the left; its +z is outwards
    const along = (worldZ) => (z - worldZ) * way;
    return site('hallSide', X + way * SIDE, z, {
      ...inHall, turn: (way * Math.PI) / 2, reach: third / 2 + 1.6, height: 17, side: way, section: i, torches: [],
      build: (b, own) => {
        const window = windows[i];
        part.hallWall(b, { long: third, windows: [along(window)] });
        if ((i + (way > 0)) % 2 === 0) part.windowThorns(b, along(window));
        torchPlaces.forEach((torch, n) => {
          if (torch.way !== way || Math.abs(torch.z - z) > third / 2) return;
          own.torches[n] = part.torch(b, along(torch.z), -part.HALL_DEEP / 2, -1);
          part.banner(b, [along(torch.z), 10.6, -part.HALL_DEEP / 2 - 0.45], n, { wide: 1.9, long: 5.2 });
        });
        part.chain(b, [along(z + third / 2 - 0.9), part.EAVES - 0.4, -part.HALL_DEEP / 2 - 0.45], 12 + i * 4, i);
      },
    });
  }));

  const frontLong = HALL.wide / 2 + part.HALL_DEEP - DOOR_HALF;
  const fronts = [-1, 1].map((way) => site('hallFront', X + way * (DOOR_HALF + frontLong / 2), FRONT, {
    ...inHall, isLit: false, reach: 6.8, height: 15,
    build: (b) => {
      part.hallWall(b, { long: frontLong, windows: [way * 0.3] });
      part.doorLeaf(b, way, -frontLong / 2);
    },
  }));
  const arch = site('hallArch', X, FRONT, { ...inHall, isLit: false, reach: 3.8, height: 14, build: (b) => part.doorArch(b, { half: DOOR_HALF }) });

  const backLong = SIDE + 0.3;
  const backs = [-1, 1].map((way) => site('hallBack', X + (way * backLong) / 2, BACK, {
    ...inHall, isWarded: true, turn: Math.PI, reach: backLong / 2 + 1, height: 17,
    build: (b) => {
      part.hallWall(b, { long: backLong });
      for (const x of [-2.9, 2]) part.banner(b, [x * way, 11.4, -part.HALL_DEEP / 2 - 0.45], 9 + x, { wide: 2.2, long: 6.5 });
      part.chain(b, [way * -0.3, part.EAVES - 0.3, -part.HALL_DEEP / 2 - 0.5], 14, way);
    },
  }));

  const pillarPlaces = [-373.5, -379, -384.5, -390].flatMap((z) => [-6, 6].map((x) => ({ x: X + x, z })));
  const pillars = pillarPlaces.map(({ x, z }) => site('pillar', x, z, { ...inHall, seenWithin: INSIDE_SEEN, reach: 2, height: part.EAVES, build: part.pillar }));

  const back = HALL.z - HALL.long / 2;
  const throne = site('throne', X, HALL.throne.z, {
    ...inHall, seenWithin: INSIDE_SEEN, reach: 5.8, height: 9, build: (b) => part.throne(b, { back: back - HALL.throne.z }),
  });

  const [wide, long] = [HALL.wide / 2, HALL.long / 3];
  const floors = [-1, 1].flatMap((way) => [0, 1, 2].map((i) => {
    const [x, z] = [X + (way * wide) / 2, back + (i + 0.5) * long];
    const isFree = (dx, dz) => Math.abs(x + dx - X) > 4 || z + dz > back + 6.4; // not under the steps of the throne
    return site('floor', x, z, { ...inHall, seenWithin: INSIDE_SEEN, reach: 7.2, height: 1, build: (b) => part.floor(b, { wide, long, x0: x - X, isFree }) });
  }));

  const x0 = part.ROOF.half / 2;
  const roofs = [-1, 1].flatMap((way) => [0, 1, 2].map((i) => {
    const z = zOf(i);
    return site('roof', X + way * x0, z, {
      isHall: true, isRoof: true, reach: 8, height: 26, side: way, section: i,
      build: (b) => {
        part.roof(b, { side: way, x0: way * x0, long: third, tie: i === 1 });
        if (i !== 1) part.gable(b, { side: way, x0: way * x0, z: (i === 0 ? BACK : FRONT) - z, out: i === 0 ? -1 : 1 });
      },
    });
  }));
  return { sites: [...sides, ...fronts, arch, ...backs, ...pillars, throne, ...floors, ...roofs], pillarPlaces };
}

// All parts of the castle, new each time, like villageSites()
export function castleSites() {
  return [...gateHouse(), ...perimeter(), ...towers(), ...yard(), ...hall().sites].map((own, seed) => Object.assign(own, { seed: seed + 1, village: 'castle' }));
}

const between = ([least, most]) => least + Math.random() * (most - least);

// sites: those of castleSites() that sleepers looks after. scene: for the flames; without it there are none.
export function createCastle(sites, { sleepers, scene = null }) {
  const gateSite = sites.find((own) => own.part === 'gate');
  const hallSites = sites.filter((own) => own.isHall);
  const roofs = sites.filter((own) => own.isRoof);
  const sideWalls = sites.filter((own) => own.part === 'hallSide');
  const thorns = sites.filter((own) => own.part === 'thorns');
  for (const own of sites) own.isOuter = own.isWarded; // those that the closed gate wards
  let isOpen = false;
  let swing = 0; // from closed to open
  let untilSupport = SUPPORT_EVERY;
  let flying = []; // pieces of the roof on their way, each with the seconds it has left

  // A light whose flame goes out when the piece that holds it has left its place
  function fire(position, size, floor, holder) {
    return {
      position, size, floor, color: PURPLE.clone(), share: 1,
      setColor(color) { this.color.set(color).multiplyScalar(1.7); },
      light(share) { this.share = THREE.MathUtils.clamp(share, 0, 1); },
      isLit: () => !holder || holder(),
    };
  }
  const torches = torchPlaces.map(({ position }, n) => {
    const wall = sideWalls.find((own) => Math.abs(own.z - position.z) <= own.reach - 1.6 && Math.sign(own.x - X) === Math.sign(position.x - X));
    return fire(position, 0.55, LEVEL + 0.09, () => {
      const piece = wall.structure?.pieces[wall.torches[n]];
      return !piece || piece.state === 'solid';
    });
  });
  const bowls = braziers.map((position) => fire(position, 0.85, Math.abs(position.z - DITCH.z - 4.6) < 1 ? null : LEVEL + 0.08));
  const drawFlames = scene && createFlames(scene, [...torches, ...bowls]);

  function turnWings(share) {
    const eased = THREE.MathUtils.smoothstep(share, 0, 1) * OPEN_ANGLE;
    gateSite.angles.left = eased;
    gateSite.angles.right = -eased;
    if (gateSite.structure) pose(gateSite, gateSite.structure.pieces);
  }

  // The thorns shrink into the ground; then there is nothing of them any more.
  function wither(share) {
    for (const own of thorns) {
      for (const piece of own.structure?.pieces ?? []) {
        piece.grown ??= { position: piece.home.position.clone(), scale: piece.home.scale.clone() };
        piece.scale.copy(piece.home.scale).multiplyScalar(Math.max(0.001, 1 - share));
        piece.position.copy(piece.home.position).setY(LEVEL + (piece.home.position.y - LEVEL) * (1 - share));
        piece.changed = true;
        if (share >= 1) {
          piece.home.position.copy(piece.position);
          piece.home.scale.copy(piece.scale);
        }
      }
      if (share >= 1) own.isWithered = own.isHidden = true;
    }
  }

  // A piece of the outer parts, back in its place in this very moment
  function restore(piece) {
    if (piece.grown) {
      piece.home.position.copy(piece.grown.position);
      piece.home.scale.copy(piece.grown.scale);
    }
    sendHome(piece); // it forgets fire, frost and char
    piece.position.copy(piece.home.position);
    piece.rotation.copy(piece.home.rotation);
    piece.scale.copy(piece.home.scale);
    piece.color.copy(piece.home.color);
    Object.assign(piece, { state: 'solid', delay: 0, part: null, isFixed: true, changed: true });
  }

  const gate = {
    get isOpen() { return isOpen; },
    open(isAtOnce = false) {
      if (isOpen) return;
      isOpen = true;
      for (const own of sites) {
        if (!own.isWarded) continue;
        own.isWarded = false;
        for (const piece of own.structure?.pieces ?? []) piece.isFixed = false;
      }
      if (!isAtOnce) {
        for (const own of thorns) sleepers.wake({ site: own }); // so that they are seen to wither
        return;
      }
      swing = 1;
      turnWings(1);
      wither(1);
    },
    close() {
      isOpen = false;
      swing = 0;
      turnWings(0);
      for (const own of sites) {
        if (!own.isOuter) continue;
        const wasWithered = own.isWithered;
        own.isWarded = true;
        own.isWithered = own.isHidden = false;
        const { structure } = own;
        if (!structure) continue;
        if (wasWithered && structure.pieces.length === 0) { // made when there was nothing left of it
          if (own.isAwake) structure.pieces.push(...own.create().pieces);
          else own.structure = null;
        } else structure.pieces.forEach(restore);
      }
    },
  };

  // Every part of the roof rests on the wall below it. Without that wall it falls.
  function holdRoof() {
    for (const roof of roofs) {
      const wall = sideWalls.find((own) => own.side === roof.side && own.section === roof.section);
      const pieces = wall.structure?.pieces;
      if (!pieces) continue;
      const top = pieces.filter((p) => p.layer === part.HALL_ROWS - 1);
      if (top.filter((p) => p.state === 'solid' || p.state === 'returning').length >= top.length / 2) continue;
      if (!roof.isAwake) sleepers.wake({ site: roof });
      for (const piece of roof.structure.pieces) if (piece.state === 'solid') loosen(piece, new THREE.Vector3(), Math.random() * 0.3);
    }
  }

  const hallOf = {
    pillars: hall().pillarPlaces.map(({ x, z }) => ({ x, z, r: part.PILLAR_R, high: part.EAVES })),
    torches,
    openRoof(point) {
      const away = new THREE.Vector3();
      for (const own of roofs) {
        sleepers.wake({ site: own });
        for (const piece of own.structure.pieces) {
          if (piece.state !== 'solid' && piece.state !== 'returning') continue;
          away.set(piece.position.x - HALL.x, 0, piece.position.z - HALL.z).normalize();
          away.x += (piece.position.x - point.x) * 0.02;
          away.z += (piece.position.z - point.z) * 0.02;
          away.normalize().multiplyScalar(between(FLY.out)).setY(between(FLY.up));
          piece.state = 'solid';
          piece.passes = true; // see physics.js
          loosen(piece, away, 0); // all at once, or they stop one another
          piece.spin.multiplyScalar(0.15);
          flying.push({ piece, left: between(DUST) });
        }
      }
    },
    mend() {
      flying = [];
      for (const own of hallSites) {
        const { structure } = own;
        if (!structure || !(isDamaged(structure) || structure.pieces.some((p) => p.state !== 'solid'))) continue;
        for (const piece of structure.pieces) Object.assign(piece, { delay: 0, passes: false });
        rebuild(structure);
      }
    },
  };

  return {
    gate,
    hall: hallOf,
    sites,
    update(dt, feet = null) {
      if (isOpen && swing < 1) {
        swing = Math.min(1, swing + dt / OPEN_TIME);
        turnWings(swing);
        wither(swing);
      }
      if ((untilSupport -= dt) <= 0) {
        untilSupport = SUPPORT_EVERY;
        holdRoof();
      }
      if (flying.length) {
        for (const one of flying) if ((one.left -= dt) <= 0 && (one.piece.state === 'loose' || one.piece.state === 'resting')) vanish(one.piece);
        flying = flying.filter((one) => one.left > 0);
      }
      drawFlames?.(dt, feet);
    },
  };
}
