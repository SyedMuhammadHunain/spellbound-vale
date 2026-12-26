// The good dragons, over the whole land and at all times: their life (dragon-sky.js) and their looks (dragon-view.js).
// See region-loader.js for what a region's content is given and gives back.
import * as THREE from 'three';
import { createDragonCreatures } from './dragon-creatures.js';
import { createDragonSky } from './dragon-sky.js';
import { createDragonStory } from './dragon-story.js';
import { BOSS } from './dragons-boss.js';
import { createLair } from './dragon-lair.js';
import { createDragonView } from './dragon-view.js';
import { createSkyFight } from './sky-fight.js';

export const STROKE_WORDS = 'Stroke the dragon';
export const WAKE_WORDS = 'Wake the Storm Wyrm';
const WAKES_WITHIN = 18; // metres of the middle of the top
const FAR_OFF = 110; // metres from the top
const LOW = 2.5; // metres over the top, when he is down on it
const CLOSE = 11; // metres round him then

// What a fight in the air needs to know of him now, or null
function him(kit) {
  const rules = kit.bosses.current;
  const shape = kit.bosses.shape;
  if (!rules || !shape || !rules.data.wings) return null;
  const structure = kit.structures?.find((one) => one.pieces.includes(shape.pieces[0]));
  return { at: rules.at, velocity: rules.velocity, pieces: shape.pieces, structure, isFalling: rules.state === 'changing',
    // down on the top he is fought from close and low, where his tail, teeth and lightning can reach her
    ...(rules.form > 1 && rules.state !== 'changing' ? { least: rules.arena.middle.y + LOW, round: CLOSE } : {}) };
}

export function build(kit) {
  // the kit takes what it was given back out of the world by itself
  const view = createDragonView({ add: (...meshes) => meshes.forEach((mesh) => kit.add(mesh)), remove() {} });
  const sky = createDragonSky({ nosePlace: (dragon) => view.placeOf(dragon, 'nose', new THREE.Vector3()) });
  const lair = createLair((...meshes) => meshes.forEach((mesh) => kit.add(mesh)));
  const story = createDragonStory(kit);
  const creatures = kit.combat && createDragonCreatures(kit); // on the path up, see dragon-creatures.js
  let time = 0;
  let skyFight = null;
  let isMounted = false;
  kit.town?.watch('dragons', () => sky.dragons);
  kit.bosses?.add(BOSS);
  const { x, z } = BOSS.arena.middle;
  const wake = {
    isNear: (feet) => Boolean(kit.bosses) && !kit.bosses.isBusy && Math.hypot(feet.x - x, feet.z - z) < WAKES_WITHIN && feet.y > BOSS.arena.endsAbove,
    use: () => kit.bosses.start(BOSS.id, {}),
    words: WAKE_WORDS,
  };
  return {
    update(dt, { feet, camera }) {
      lair.update((time += dt));
      creatures?.update(dt);
      const { player } = kit;
      sky.update(dt, { place: feet, yaw: player.yaw, isFlying: player.flightMode !== 'walk' });
      const isFought = Boolean(kit.bosses && him(kit));
      story.update(dt, feet, isFought);
      // in a fight the good dragons keep far off
      const others = isFought ? sky.dragons.filter((d) => Math.hypot(d.x - x, d.z - z) > FAR_OFF) : sky.dragons;
      view.draw([...others, ...story.dragons], camera.position);
      // she takes her broom by herself, also when the entrance was short or skipped
      const state = kit.bosses?.current?.state;
      if (isFought && !isMounted && state !== 'waiting') {
        for (let i = 0; i < 3 && player.flightMode !== 'broom'; i++) player.changeFlight();
        isMounted = true;
      }
      isMounted &&= isFought;
      if (isFought && !skyFight) skyFight = createSkyFight({ player, spells: kit.spells, combat: kit.combat, camera: kit.camera, him: () => him(kit) });
      if (!isFought && skyFight) {
        skyFight.end();
        skyFight = null;
      }
      skyFight?.update(dt);
    },
    // a blast startles them, a Heal makes them dance
    hear(point, radius, isBlast, spell = isBlast ? 'fireball' : 'heal') {
      sky.magic(point, spell);
      if (spell === 'heal') story.heal(point);
    },
    placeOf: (event) => story.placeOf(event),
    things: [{ isNear: (feet) => Boolean(sky.strokable(feet)), use: () => sky.stroke(kit.player.feet), words: STROKE_WORDS }, wake],
    dispose() {
      skyFight?.end();
      creatures?.dispose();
      view.dispose();
    },
  };
}
