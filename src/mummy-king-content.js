// What stands and lives in the desert of Oshenne, built by the region kit when she comes near: the pyramid with its
// puzzles and traps, the camp and the oasis, the sun lenses, the living sand, the king, and the first rain.
import * as THREE from 'three';
import { createCamp } from './desert-camp.js';
import { createDesertCreatures } from './desert-creatures.js';
import { createDesertSand } from './desert-sand.js';
import { createFirstRain } from './first-rain.js';
import { floorAt as landAt, groundHeight } from './ground.js';
import { BOSS } from './mummy-king-boss.js';
import { createPlay } from './pyramid-play.js';
import { PYRAMID, roomAt } from './pyramid-plan.js';
import { nextToDo } from './light-puzzle.js';
import { createPyramid } from './pyramid.js';
import region, { DESERT, LENSES } from './region-mummy-king.js';

const HALL = [0, 8]; // the middle of the King's hall, from the middle of the pyramid
const HALL_FAR = 60; // metres the camera sees from inside the King's hall

export const SAYS = {
  noFlying: 'The stones are too heavy with sand. You cannot fly in here.',
  caught: 'The sand has brought you back to the door.',
  solved: 'Somewhere a stone door sinks into the floor.',
  freed: 'Something bright comes up out of its hiding place.',
  lens: 'A sun lens. It is warm in your hand.',
  rain: 'Rain.',
};

const isSand = (x, z) => Math.hypot(x - DESERT.x, z - DESERT.z) < DESERT.bare + 6 && !roomAt(x, z);
const broken = (structure) => structure.pieces.filter((p) => p.state !== 'solid').length > structure.pieces.length / 2;

export function build(kit) {
  const floor = groundHeight(PYRAMID.x, PYRAMID.z);
  const floorUnder = (x, z) => landAt(x, z);
  // The kit puts away what it was given, so nothing is taken back by hand here.
  const scene = { add: kit.add, remove() {} };
  const pyramid = createPyramid({ scene, structures: { push: (...all) => all.forEach(kit.structure), indexOf: () => -1 }, floor });
  const play = createPlay({ scene, pyramid });
  const inPyramid = (x, z) => ({ x: PYRAMID.x + x, y: pyramid.floor + 1, z: PYRAMID.z + z });
  kit.town?.watch('mirrors', () => play.puzzles.flatMap(({ rules, mirrors }) => mirrors.map(({ id, x, z }) => ({ turns: rules.turns[id], at: inPyramid(x, z) }))));
  kit.town?.watch('traps', () => play.traps.traps.map(({ id, state, x0, x1, z0, z1 }) => ({ id, state, at: inPyramid((x0 + x1) / 2, (z0 + z1) / 2) })));
  const sand = createDesertSand({ scene, floorAt: floorUnder, isSand });
  const camp = createCamp({ floorAt: groundHeight });
  kit.sites?.(camp.sites);
  kit.plants?.(camp.plants);
  kit.add(camp.camels);
  kit.town?.watch('camels', () => camp.camels.children.map((camel) => camel.position));
  kit.town?.watch('stone-doors', () => Object.values(pyramid.doors).map(({ share, pieces }) => ({ share, at: pieces[0].position })));
  const rain = createFirstRain({ floorAt: floorUnder });
  kit.add(rain.group);
  kit.town?.watch('first-rain', () => rain.isOn);
  kit.bosses?.add(BOSS);

  // The people of the camp stand and turn to her
  const people = Object.entries(region.people).map(([id, { at }]) => kit.person?.({ id, x: at.x, z: at.z, y: groundHeight(at.x, at.z), facing: -1.9 })).filter(Boolean);

  // The sun lenses: hidden until magic strikes near, then they float and can be taken
  const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.6) });
  const rim = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.85, 0.25) });
  const taken = new Set(kit.quests?.haveOf('mummy-lens') ?? []);
  const lenses = LENSES.filter(({ id }) => !taken.has(id)).map(({ id, x, z, isGuarded }) => {
    const lens = new THREE.Group();
    lens.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12).scale(1, 1, 0.35), glass), new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 6, 6), rim));
    const ground = groundHeight(x, z);
    lens.position.set(x, ground, z);
    kit.add(lens);
    return { id, lens, ground, isGuarded, isFree: false, rise: 0 };
  });
  kit.town?.watch('shimmer:mummy', () => lenses.filter((own) => own.isFree).map((own) => own.lens.position));
  const free = (own) => {
    own.isFree = true;
    kit.say(SAYS.freed, 3);
  };

  // The sand eels, the scarabs and the wrapped guards. Who beats the eels of the far dune wins their lens.
  const creatures = createDesertCreatures(kit, {
    onWon(group) {
      for (const own of lenses) if (own.isGuarded && !own.isFree && Math.hypot(group.x - own.lens.position.x, group.z - own.lens.position.z) < 20) free(own);
    },
  });

  // Deep in the King's hall nothing of the land outside can be seen, and no sun comes in: the camera then ends behind
  // the walls, and the sun's shadows are not drawn anew.
  const mark = kit.add(new THREE.Group());
  let sun = null;
  let farBefore = null;
  function shutOut(isDeep) {
    if (isDeep === (farBefore !== null)) return;
    sun ??= mark.parent?.parent?.children.find((o) => o.isDirectionalLight) ?? null;
    if (isDeep) farBefore = kit.camera.far;
    kit.camera.far = isDeep ? HALL_FAR : farBefore;
    if (!isDeep) farBefore = null;
    kit.camera.updateProjectionMatrix();
    if (sun) sun.shadow.autoUpdate = !isDeep;
  }

  let wake = 0;
  let wasBeaten = Boolean(kit.quests?.boss(BOSS.id).beaten);
  let isWoken = false;
  let wasInside = false;
  let clock = 0;

  return {
    update(dt, now) {
      const { feet, night } = now;
      clock += dt;
      for (const happened of play.update(dt, { feet, night, camera: now.camera?.position ?? now.camera })) {
        if (happened.what === 'solved') {
          kit.say(SAYS.solved, 4);
          kit.quests?.happened('mummy-mirrors', happened.door);
        } else {
          kit.player.feet.copy(happened.back);
          kit.player.eyes.set(happened.back.x, happened.back.y + 1.4, happened.back.z);
          kit.say(SAYS.caught, 3);
        }
      }
      const isInside = pyramid.isInside(feet);
      if (isInside !== wasInside) {
        wasInside = isInside;
        kit.player.noFly = isInside; // set only when she comes or goes: a fight has its own say
        if (isInside) kit.say(SAYS.noFlying, 3);
      }

      for (let i = lenses.length - 1; i >= 0; i--) {
        const own = lenses[i];
        const { position } = own.lens;
        own.rise = own.isFree ? Math.min(1, own.rise + dt) : 0;
        // Hidden, only its top glints now and then
        position.y = own.ground + (own.isFree ? own.rise * 1.1 + Math.sin(clock * 2) * 0.08 : -0.16 + Math.max(0, Math.sin(clock * 2.3 + i * 2)) * 0.07);
        own.lens.rotation.y = clock * (own.isFree ? 2 : 0.4);
        if (own.isFree && Math.hypot(feet.x - position.x, feet.z - position.z) < 2.2) {
          kit.quests?.happened('mummy-lens', own.id);
          kit.say(SAYS.lens, 3);
          own.lens.visible = false;
          lenses.splice(i, 1);
        }
      }

      for (const person of people) {
        const isTalking = person.mode === 'talk';
        const isNear = Math.hypot(feet.x - person.x, feet.z - person.z) < 12;
        Object.assign(person, { clip: isTalking ? 'talk' : 'idle', isTalking, see: isNear ? { x: feet.x, y: feet.y + 1.5, z: feet.z } : null });
        if (isNear) person.facing = Math.atan2(feet.x - person.x, feet.z - person.z);
      }

      // He sleeps until she comes into his hall. Then two golden eyes open, and all statues turn their heads to her.
      const isInHall = isInside && roomAt(feet.x, feet.z)?.id === 'king';
      // Out of his hall and no fight any more: she has fallen or fled, and he sleeps again
      if (isWoken && !isInHall && !kit.fight?.isOn) isWoken = false;
      if (!isWoken && isInHall && !kit.quests?.boss(BOSS.id).beaten) {
        isWoken = Boolean(kit.bosses?.start(BOSS.id));
      }
      // The first rain falls when he is beaten for the first time, however the fight was begun
      const isBeaten = Boolean(kit.quests?.boss(BOSS.id).beaten);
      if (isBeaten && !wasBeaten) {
        rain.begin();
        kit.say(SAYS.rain, 4);
      }
      wasBeaten = isBeaten;
      const eye = now.camera?.position;
      shutOut(isInHall && (!eye || roomAt(eye.x, eye.z)?.id === 'king'));
      wake += ((isWoken ? 1 : 0) - wake) * Math.min(1, dt * 0.7);
      pyramid.update(dt, { look: kit.player.eyes, wake });
      creatures.update(dt);
      sand.update(dt, { feet, night });
      rain.update(dt, { feet, camera: now.camera?.position ?? now.camera ?? feet });
    },
    hear(point, radius, isBlast) {
      play.hear(point, radius, isBlast);
      sand.hear(point, radius);
      for (const own of lenses) {
        if (own.isFree || own.isGuarded || Math.hypot(point.x - own.lens.position.x, point.z - own.lens.position.z) > radius + 3) continue;
        free(own);
      }
      const wall = pyramid.structures.find((s) => s.name === 'beamwall');
      if (wall && broken(wall)) play.breakWall('statues', 'crack');
    },
    // The golden light stands at the nearest lens not yet taken, at the next mirror to turn, or in the King's hall
    placeOf(event, at) {
      const inside = ([x, z]) => ({ x: PYRAMID.x + x, y: floor, z: PYRAMID.z + z });
      if (event === BOSS.id) return inside(HALL);
      if (event === 'mummy-mirrors') {
        const next = play.puzzles.map((puzzle) => nextToDo(puzzle.rules)).find(Boolean);
        return next ? inside(next.at) : null;
      }
      if (event !== 'mummy-lens') return null;
      const far = ({ lens }) => Math.hypot(lens.position.x - at.x, lens.position.z - at.z);
      const next = lenses.reduce((best, own) => (!best || far(own) < far(best) ? own : best), null);
      return next && { x: next.lens.position.x, y: next.ground, z: next.lens.position.z };
    },
    things: [{ isNear: (feet) => play.isNear(feet), use: () => play.turnNear(kit.player.feet), words: 'E: turn the mirror' }],
    dispose() {
      shutOut(false);
      creatures.dispose();
    },
  };
}
