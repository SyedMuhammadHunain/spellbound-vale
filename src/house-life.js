// What makes a house live: doors open when she comes near, shutters and lanterns follow the time of day, and wind
// and blasts move curtains, washing, flags and signs. A piece says in lives which part it is:
// { part, hinge, axis, way, n, hangs }. It turns around the axis through its hinge; n tells doors, windows or
// cloths of one house apart. hangs: the wall holds it. It carries nothing itself, and falls when its wall goes.
// Asleep and awake houses ask the same function where a part is, so nothing jumps when a house wakes up.
import * as THREE from 'three';
import { ignite, loosen, sendHome } from './debris.js';
import { chance } from './noise.js';

const NEAR_DOOR = 3; // metres
const DOOR_TIME = 0.55; // seconds until it is open
const DOOR_WAITS = 2; // seconds after she has left
const DOOR_ANGLE = 1.85;
const SHUTTER_TIME = 2.5;
const SHUTTERS = [-0.03, 0.08]; // how high the sun stands when they close and open; each window has its own moment
const LAMPS = [0.09, 0.2]; // the same for lanterns, which are earlier
const LAMP_TIME = 0.8;
const SEEN_MOVING = 70; // metres; further away nobody sees a curtain move
const SETTLES = 1; // seconds; a healed part goes softly to where the others are
const [STIFF, SLOWS] = [34, 1.5]; // how things swing back after a blast, and calm down
const SHAKEN = 3; // times the radius of a blast; so far it shakes things
const TORN = 1.7; // times the radius of a blast; so far it tears washing off its line
const TEARS_FROM = 1; // this much wind, as in a heavy storm or her wind spell
const FLIES_FOR = 2.4; // seconds that the wind carries a piece of washing
const HANGS_AGAIN = 0.1; // when the sun is so high in the morning, washing hangs on its line again
const FIRE_LOOKS = 0.5; // seconds; so often fire tries to jump between a house and its garden
const [FIRE_JUMPS, JUMPS_IN_RAIN] = [0.6, 0.05]; // how often it does then
const FIRE_REACH = 2.4; // metres
const FALLS = new THREE.Vector3(0, -0.5, 0);

const WITH_BODY = ['room', 'still']; // the others stop nobody, so she cannot get stuck in an open door
export const isSoft = ({ lives }) => Boolean(lives) && !WITH_BODY.includes(lives.part);

const NOON = { sun: { y: 0.55 }, rain: 0, snow: 0 };
const NO_STORM = new THREE.Vector4();
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const approach = (value, goal, step) => (value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step));
const spin = new THREE.Quaternion();
const arm = new THREE.Vector3();
const { sin } = Math;

// How far each part is turned now, in radians. wind: 0.3 in calm air, 1 and more in a storm.
const TURNS = {
  door: ({ doors }, { n, way }) => way * DOOR_ANGLE * smoothstep(doors[n].open, 0, 1),
  shutter({ windows, wind, swing, time }, { n, way }) {
    const bangs = Math.max(0, wind - 0.6) * 0.5 * Math.abs(sin(time * 5.3 + n * 2 + way)) + Math.abs(swing) * 0.7;
    const closed = smoothstep(windows[n].closed, 0, 1);
    return -way * clamp(closed * Math.PI + (closed > 0.5 ? -bangs * 0.5 : bangs), 0, Math.PI);
  },
  curtain({ windows, wind, swing, time }, { n }) {
    const blown = wind * (0.4 + 0.24 * sin(time * 1.9 + n * 1.7) + 0.1 * sin(time * 4.7 + n)) + Math.abs(swing) * 0.6;
    return clamp(blown * (1 - windows[n].closed), 0, 1.3);
  },
  cloth: ({ wind, swing, time }, { n }) => clamp(wind * (0.45 * sin(time * 1.7 + n * 0.7) + 0.2 * sin(time * 4.3 + n)) + wind * wind * 0.4 + swing, -1.4, 1.4),
  flag: ({ wind, swing, time }, { n }) => clamp(wind * 0.45 * sin(time * 4 - n * 0.9) + swing * 0.5, -0.9, 0.9),
  lantern: ({ wind, swing, time }, { n = 0 }) => wind * 0.16 * sin(time * 2.3 + n) + swing * 0.8,
  sign: ({ wind, swing, time }, { n = 0 }) => wind * 0.2 * sin(time * 2 + n) + swing,
};

// Puts a whole piece where its house has it now.
export function pose(piece, state) {
  const { lives, home } = piece;
  if (piece.isWindow && lives.part === 'lantern' && !(piece.burning > 0 || piece.charred)) {
    if (piece.lamp !== state.lamp) piece.color.copy(UNLIT).lerp(home.color, state.lamp);
    piece.changed ||= piece.lamp !== state.lamp;
    piece.lamp = state.lamp;
  }
  const angle = lerp(piece.stoodAt ?? 0, TURNS[lives.part]?.(state, lives) ?? 0, piece.settled ?? 1); // stoodAt: how far it was turned in the ice
  if (angle === piece.angle) return;
  piece.angle = angle;
  spin.setFromAxisAngle(lives.axis, angle);
  arm.copy(home.position).sub(lives.hinge);
  piece.position.copy(home.position).sub(arm).add(arm.applyQuaternion(spin));
  piece.rotation.copy(home.rotation).premultiply(spin);
  piece.changed = true;
}
const UNLIT = new THREE.Color('#2b2620'); // the glass of a lantern that does not burn

// Doors, windows and the rest of one house, and what it alone does: when its shutters close, and which stay open.
function createState(pieces, { x, z }) {
  const luck = (n) => chance(Math.round(x * 3), Math.round(z * 3), 200 + n);
  const state = { doors: [], windows: [], lamp: 0, lampAt: lerp(...LAMPS, luck(1)), swing: 0, speed: 0, wind: 0.3, time: 0, phase: luck(2) * 60 };
  for (const { lives, home } of pieces) {
    if (lives.part === 'room') state.doors[lives.n] = { place: home.position, open: 0, wait: 0 };
    if (lives.part === 'shutter' || lives.part === 'curtain') state.windows[lives.n] ??= { closed: 0, at: lerp(...SHUTTERS, luck(10 + lives.n)), canClose: false, staysOpen: false };
    if (lives.part === 'shutter') state.windows[lives.n].canClose = true;
  }
  // One or two windows shine all night, one of them in front
  const shut = state.windows.filter((window) => window?.canClose);
  const first = Math.floor(luck(3) * Math.min(2, shut.length));
  for (let i = 0; i < 1 + Math.round(luck(4)); i++) if (shut.length > 0) shut[(first + i * 2) % shut.length].staysOpen = true;
  return state;
}

// sites: everything that sleeps, see sleepers.js. always: buildings that never sleep. look: see day.js.
// onWake(house) is called when a sleeping picture is not needed any more. wake(site) wakes one up.
export function createHouseLife(sites, always, { look = NOON, onWake = () => {}, wake = () => {} } = {}) {
  const homes = [];
  const flying = new Set(); // washing
  const push = new THREE.Vector3();
  let sunBefore = look.sun.y;
  let asleep = null; // the list for the renderer, made again when a house wakes up or falls asleep
  let time = 0;

  function addHome(structure, site) {
    const pieces = structure.pieces.filter((piece) => piece.lives);
    if (pieces.length === 0) return;
    const state = createState(pieces, structure.center);
    homes.push({ site, center: structure.center, state, asleep: { kind: 'house', center: structure.center, pieces }, structure: site ? null : structure, hasWashing: pieces.some(({ lives }) => lives.isWashing), holders: null, isPosed: false });
    followDay(state, Infinity);
  }
  for (const site of sites) if (site.isBuilding || site.isGarden) addHome(site.create(), site);
  for (const structure of always) addHome(structure, null);
  // Each garden with its house
  const pairs = homes.filter(({ site }) => site?.isGarden).map((garden) => [garden, homes.find(({ site, center }) => !site?.isGarden && center.x === garden.site.home.x && center.z === garden.site.home.z)]).filter(([, house]) => house);
  let untilJump = FIRE_LOOKS;

  function moveDoors({ doors }, dt, feet) {
    for (const door of doors) {
      if (!door) continue;
      const isNear = Math.hypot(door.place.x - feet.x, door.place.z - feet.z) < NEAR_DOOR && Math.abs(door.place.y - 0.9 - feet.y) < 2;
      door.wait = isNear ? DOOR_WAITS : door.wait - dt;
      door.open = Math.min(1, Math.max(0, door.open + (door.wait > 0 ? dt : -dt) / DOOR_TIME));
    }
  }

  // Shutters and lanterns follow the sun, whether clouds hide it or not. Returns whether something moved.
  function followDay(state, dt) {
    let hasMoved = false;
    for (const window of state.windows) {
      if (!window?.canClose || window.staysOpen) continue;
      const before = window.closed;
      window.closed = approach(before, look.sun.y < window.at ? 1 : 0, dt / SHUTTER_TIME);
      hasMoved ||= window.closed !== before;
    }
    const before = state.lamp;
    state.lamp = approach(before, look.sun.y < state.lampAt ? 1 : 0, dt / LAMP_TIME);
    return hasMoved || state.lamp !== before;
  }

  function blow(state, center, dt, storm) {
    const near = storm.w * Math.exp(-((center.x - storm.x) ** 2 + (center.z - storm.y) ** 2) / 150);
    const gusts = 1 + 0.25 * sin(time * 0.6 + center.x * 0.1) + 0.15 * sin(time * 1.4 + center.z * 0.1);
    const goal = Math.min(1.6, (0.3 + 0.3 * look.rain + 0.9 * (look.storm ?? 0)) * gusts + near * 1.3);
    state.wind += (goal - state.wind) * (1 - Math.exp(-dt * 1.5));
    state.time = time + state.phase;
    if (state.swing === 0 && state.speed === 0) return;
    for (let left = Math.min(dt, 0.1); left > 0; left -= 0.02) {
      const step = Math.min(left, 0.02);
      state.speed += (-STIFF * state.swing - SLOWS * state.speed) * step;
      state.swing += state.speed * step;
    }
    if (Math.abs(state.swing) + Math.abs(state.speed) < 0.004) state.swing = state.speed = 0;
  }

  // Which piece holds each part that hangs
  function findHolders(pieces) {
    const walls = pieces.filter((piece) => !piece.lives?.hangs);
    return new Map(pieces.filter((piece) => piece.lives?.hangs).map((piece) => {
      const far = (wall) => wall.home.position.distanceToSquared(piece.home.position);
      return [piece, walls.reduce((best, wall) => (far(wall) < far(best) ? wall : best))];
    }));
  }

  // The living pieces of an awake house, except those that are broken or on their way home
  function poseAwake(home, dt) {
    const { structure, state } = home;
    home.holders ??= findHolders(structure.pieces);
    for (const piece of structure.pieces) {
      if (!piece.lives) continue;
      if (piece.state !== 'solid') {
        piece.settled = piece.stoodAt = 0;
        piece.angle = piece.lamp = undefined;
        continue;
      }
      const holder = home.holders.get(piece);
      if (holder && holder.state !== 'solid' && holder.state !== 'returning') {
        loosen(piece, FALLS);
        continue;
      }
      if (piece.thawed) { // ice holds it
        piece.stoodAt = piece.angle ?? 0;
        piece.settled = 0;
        continue;
      }
      if (piece.settled < 1) piece.settled = Math.min(1, piece.settled + dt / SETTLES);
      pose(piece, state);
    }
  }

  function jumpFire(from, to) {
    const burning = from.structure?.pieces.filter((piece) => piece.burning > 0) ?? [];
    if (burning.length === 0 || Math.random() > lerp(FIRE_JUMPS, JUMPS_IN_RAIN, look.rain)) return;
    const { position } = burning[Math.floor(Math.random() * burning.length)];
    if (!to.structure) {
      if (to.asleep.pieces.some((piece) => piece.position.distanceTo(position) < FIRE_REACH)) wake(to.site);
      return; // it catches fire the next time
    }
    const near = to.structure.pieces.filter((piece) => piece.burns && !piece.charred && !(piece.burning > 0) && piece.position.distanceTo(position) < FIRE_REACH);
    if (near.length > 0) ignite(near[Math.floor(Math.random() * near.length)]);
  }

  // Tears washing off its line. What hangs on one peg goes together. away: where it is blown to, for each piece
  function tear({ structure }, away) {
    const speeds = new Map();
    for (const piece of structure.pieces) {
      if (!piece.lives?.isWashing || piece.state !== 'solid' || piece.thawed) continue;
      const { n } = piece.lives;
      if (!speeds.has(n)) speeds.set(n, away(piece)?.clone() ?? null);
      if (!speeds.get(n)) continue;
      loosen(piece, speeds.get(n));
      flying.add({ piece, left: FLIES_FOR * (0.6 + Math.random() * 0.6), swing: Math.random() * 6 });
    }
  }

  // Torn washing sails on the wind before it comes down.
  function fly(dt) {
    for (const one of flying) {
      const { piece, swing } = one;
      one.left -= dt;
      if (one.left <= 0 || piece.state !== 'loose' || piece.burning > 0) {
        flying.delete(one);
        continue;
      }
      piece.velocity.x += (3.2 + sin(one.left * 5 + swing) * 3 - piece.velocity.x) * dt * 1.6;
      piece.velocity.z += (1.4 + sin(one.left * 4 + swing * 2) * 3 - piece.velocity.z) * dt * 1.6;
      piece.velocity.y += (9.81 + 4 * sin(one.left * 3) * Math.min(1, one.left) - piece.velocity.y * 0.8) * dt;
    }
  }

  // In the morning somebody hangs up again what the weather tore off, if the line is still there.
  function hangUp({ holders }) {
    for (const [piece, line] of holders ?? []) {
      if (piece.lives.isWashing && ['loose', 'resting'].includes(piece.state) && !piece.charred && line.state === 'solid') sendHome(piece);
    }
  }

  return {
    homes,
    // What the renderer of pieces draws of the houses that sleep
    get asleep() { return asleep ??= homes.filter((home) => !home.structure).map((home) => home.asleep); },

    // storm holds the x and z of her wind spell, and its strength in w.
    update(dt, feet, storm = NO_STORM) {
      time += dt;
      fly(dt);
      untilJump -= dt;
      if (untilJump <= 0) {
        untilJump = FIRE_LOOKS;
        for (const [garden, house] of pairs) {
          jumpFire(garden, house);
          jumpFire(house, garden);
        }
      }
      const isMorning = sunBefore < HANGS_AGAIN && look.sun.y >= HANGS_AGAIN;
      sunBefore = look.sun.y;
      for (const home of homes) {
        const { site, state, center } = home;
        moveDoors(state, dt, feet);
        const hasMoved = followDay(state, dt);
        blow(state, center, dt, storm);
        if (site && site.isAwake !== Boolean(home.structure)) {
          home.structure = site.isAwake ? site.structure : null;
          home.holders = null;
          home.isPosed = false;
          asleep = null;
          if (home.structure) onWake(home.asleep);
        }
        if (home.structure) {
          poseAwake(home, dt);
          if (isMorning) hangUp(home);
          if (state.wind > TEARS_FROM && home.hasWashing) {
            tear(home, () => (Math.random() < dt * 0.5 * (state.wind - TEARS_FROM) ? push.set(3, 3.5, 1.5) : null));
          }
        }
        else if (hasMoved || !home.isPosed || Math.hypot(center.x - feet.x, center.z - feet.z) < SEEN_MOVING) {
          for (const piece of home.asleep.pieces) pose(piece, state);
          home.isPosed = true;
        }
      }
    },

    // A blast shakes everything that hangs loosely.
    hit(point, radius) {
      for (const home of homes) {
        const { center, state, site } = home;
        const close = 1 - Math.max(0, center.distanceTo(point) - 4) / (radius * SHAKEN);
        if (close > 0) state.speed += (state.speed < 0 ? -7 : 7) * close;
        const hanging = home.asleep.pieces.filter(({ lives, home: at }) => lives.isWashing && at.position.distanceTo(point) < radius * TORN);
        if (hanging.length === 0) continue;
        wake(site);
        const isTorn = new Set(hanging.map(({ lives }) => lives.n));
        tear({ structure: site.structure }, ({ lives, position }) => (isTorn.has(lives.n) ? push.copy(position).sub(point).setLength(6).setY(6) : null));
      }
    },
  };
}
