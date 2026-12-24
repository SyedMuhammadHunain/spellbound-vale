// What makes a house live: doors that open when she comes near. A piece says in lives which part it is:
// { part, hinge, axis, way, n, hangs }. It turns around the axis through its hinge; n tells doors or windows
// of one house apart. hangs: it is held by the wall, carries nothing itself, and falls when its wall goes.
// Asleep and awake houses ask the same function where a part is, so nothing jumps when a house wakes up.
import * as THREE from 'three';

const NEAR_DOOR = 3; // metres
const DOOR_TIME = 0.55; // seconds until it is open
const DOOR_WAITS = 2; // seconds after she has left
const DOOR_ANGLE = 1.85;
const SEEN_MOVING = 70; // metres; further away nobody sees a curtain move
const SETTLES = 1; // seconds; a healed part goes softly to where the others are

const WITH_BODY = ['room', 'still']; // the others stop nobody, so she cannot get stuck in an open door
export const isSoft = ({ lives }) => Boolean(lives) && !WITH_BODY.includes(lives.part);

const { smoothstep } = THREE.MathUtils;
const spin = new THREE.Quaternion();
const arm = new THREE.Vector3();

// How far each part is turned now, in radians
const TURNS = {
  door: ({ doors }, { n, way }) => way * DOOR_ANGLE * smoothstep(doors[n].open, 0, 1),
};

// Puts a whole piece where its house has it now.
export function pose(piece, state) {
  const { lives, home } = piece;
  const angle = (TURNS[lives.part]?.(state, lives) ?? 0) * (piece.settled ?? 1);
  if (angle === piece.angle) return;
  piece.angle = angle;
  spin.setFromAxisAngle(lives.axis, angle);
  piece.position.copy(home.position).add(arm.copy(home.position).sub(lives.hinge).applyQuaternion(spin)).sub(arm.copy(home.position).sub(lives.hinge));
  piece.rotation.copy(home.rotation).premultiply(spin);
  piece.changed = true;
}

// sites: everything that sleeps, see sleepers.js. always: buildings that never sleep.
// onWake(house) is called when a sleeping picture is not needed any more.
export function createHouseLife(sites, always, { onWake = () => {} } = {}) {
  const homes = [];
  function addHome(structure, site) {
    const pieces = structure.pieces.filter((piece) => piece.lives);
    if (pieces.length === 0) return;
    const doors = [];
    for (const { lives, home } of pieces) if (lives.part === 'room') doors[lives.n] = { place: home.position, open: 0, wait: 0 };
    homes.push({ site, center: structure.center, state: { doors }, asleep: { kind: 'house', center: structure.center, pieces }, structure: site ? null : structure, isPosed: false });
  }
  for (const site of sites) if (site.isBuilding || site.isGarden) addHome(site.create(), site);
  for (const structure of always) addHome(structure, null);

  function moveDoors({ doors }, dt, feet) {
    for (const door of doors) {
      const isNear = Math.hypot(door.place.x - feet.x, door.place.z - feet.z) < NEAR_DOOR && Math.abs(door.place.y - 0.9 - feet.y) < 2;
      door.wait = isNear ? DOOR_WAITS : door.wait - dt;
      door.open = Math.min(1, Math.max(0, door.open + (door.wait > 0 ? dt : -dt) / DOOR_TIME));
    }
  }

  // The living pieces of an awake house, except those that are broken or on their way home
  function poseAwake({ structure, state }, dt) {
    for (const piece of structure.pieces) {
      if (!piece.lives) continue;
      if (piece.state !== 'solid') {
        piece.settled = 0;
        piece.angle = undefined;
        continue;
      }
      if (piece.settled < 1) piece.settled = Math.min(1, piece.settled + dt / SETTLES);
      pose(piece, state);
    }
  }

  return {
    homes,
    // What piece-renderers draw of the houses that sleep
    get asleep() { return homes.filter((home) => !home.structure).map((home) => home.asleep); },

    update(dt, feet) {
      for (const home of homes) {
        const { site, state, center } = home;
        moveDoors(state, dt, feet);
        if (site && site.isAwake !== Boolean(home.structure)) {
          home.structure = site.isAwake ? site.structure : null;
          home.isPosed = false;
          if (home.structure) onWake(home.asleep);
        }
        if (home.structure) poseAwake(home, dt);
        else if (!home.isPosed || Math.hypot(center.x - feet.x, center.z - feet.z) < SEEN_MOVING) {
          for (const piece of home.asleep.pieces) pose(piece, state);
          home.isPosed = true;
        }
      }
    },
  };
}
