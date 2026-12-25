// What the region of the beast people brings with it: the buildings, warm light at night, Tuva and the drum keeper, the
// wild things that sleep on the way, the three who must be stood before, and the feast and the call that follow.
import * as THREE from 'three';
import { beastSites } from './beast-buildings.js';
import { BEAST_KINDS } from './beast-creatures.js';
import { createCampFloor, createFeast } from './beast-feast.js';
import { ARENAS } from './beast-places.js';
import { shove } from './beast-rules.js';
import { createBeastShape, loadBeast } from './beast-shape.js';
import { createGroups, registerKind } from './groups.js';
import { floorAt, groundHeight } from './ground.js';
import { ODRAN } from './lion.js';
import region from './region-beast-people.js';

const GROUPS = [
  { x: 345, z: 172, r: 12, wakes: 9, kinds: ['stone-ram', 'stone-ram'] },
  { x: 300, z: 234, r: 12, wakes: 9, kinds: ['dust-whirler', 'dust-whirler', 'dust-whirler'] },
];
// who draws them
const PEOPLE = { 'beast-people-tuva': 'tuva', 'beast-people-marok': 'hesk' };
const FIGHTS = { hesk: ARENAS.camp, sorrel: ARENAS.grove, 'beast-people': ARENAS.court };
// where the lights of the evening burn
const LIGHTS = [ARENAS.camp, ARENAS.grove, ARENAS.court];
let isKnown = false; // kinds are registered once, however often she comes
const CALL = { below: 0.3, hits: 45 }; // the Pride's Call: at this share of her life, so hard
const LEAPS = 1.6; // seconds a friend is seen
const called = new WeakSet(); // who has the call already

// Whose turn it is: the first of the three she has not stood before
export const turnOf = (beaten) => Object.keys(FIGHTS).find((id) => !beaten(id)) ?? null;
// That fight, when she has come into its arena; or null
export function fightAt(id, feet) {
  const arena = FIGHTS[id];
  return arena && Math.hypot(feet.x - arena.x, feet.z - arena.z) < arena.radius * 0.75 ? id : null;
}

export function build(kit) {
  if (!isKnown) BEAST_KINDS.forEach(registerKind);
  isKnown = true;
  kit.sites(beastSites());
  const groups = createGroups({
    scene: { add: (look) => kit.add(look), remove: (look) => look.removeFromParent() }, combat: kit.combat, player: kit.player,
    groups: GROUPS, sites: kit.world.plantSites, structures: kit.structures, isTalking: kit.isTalking,
  });
  const { bosses } = kit;
  bosses?.add(ODRAN);
  const hasStood = () => Boolean(bosses?.record(ODRAN.id).beaten);
  // The Pride's Call: once he has been stood before, a friend springs in when she is nearly beaten, once in each fight
  let friend = null; // { from, to, age }
  if (bosses && !called.has(bosses)) {
    called.add(bosses);
    bosses.addHelper({
      ...CALL,
      isReady: () => bosses.record(ODRAN.id).beaten,
      come(feet, b) {
        kit.say('Hesk springs in beside you!', 2.5);
        friend = { from: feet.clone().add(new THREE.Vector3(1.6, 0, 0)), to: b.at.clone(), age: 0 };
      },
    });
  }
  const floorMats = createCampFloor(ARENAS.camp);
  kit.add(floorMats.look);
  const feast = createFeast();
  kit.add(feast.look).visible = false;
  let ally = null; // the friend's figure

  const lamps = LIGHTS.map(({ x, z }) => {
    const lamp = kit.add(new THREE.PointLight('#ffb45a', 0, 30, 1.4));
    lamp.position.set(x, groundHeight(x, z) + 4, z);
    return lamp;
  });

  const folk = Object.entries(PEOPLE).map(([id, who]) => {
    const { at } = region.people[id];
    const person = kit.person({ id, x: at.x, y: groundHeight(at.x, at.z), z: at.z, facing: Math.PI });
    return { id, who, person, at, shape: null };
  });
  let file = null;
  let isGone = false;
  if (kit.camera?.parent) loadBeast().then((loaded) => { file = loaded; }, (error) => console.warn('The beast people could not be loaded:', error));

  return {
    update(dt, now) {
      groups.update(dt);
      // the lamps by night, and the court's also by day while the feast lasts
      feast.look.visible = hasStood() && !kit.combat?.fight?.isOn;
      feast.update(dt);
      lamps.forEach((lamp, i) => { lamp.intensity = 22 * (now?.night ?? 0) + (i === 2 && feast.look.visible ? 6 : 0); });
      if (bosses?.current) shove.update(bosses.current.data, kit.player, dt);
      const { feet } = kit.player;
      if (file && !isGone) {
        for (const one of folk) {
          const { x, z } = one.person;
          one.shape ??= createBeastShape(kit.camera.parent, file, one.who);
          // they turn to her when she is near
          const near = Math.hypot(feet.x - x, feet.z - z) < 8;
          const yaw = near ? Math.atan2(x - feet.x, z - feet.z) : 0;
          one.shape.update(dt, { at: new THREE.Vector3(x, floorAt(x, z, one.person.y), z), facing: yaw, clip: one.person.isTalking ? 'talk' : 'idle' });
        }
      }
      if (friend && file) {
        friend.age += dt;
        ally ??= createBeastShape(kit.camera.parent, file, 'hesk');
        const t = Math.min(1, friend.age / (LEAPS * 0.7));
        const at = friend.from.clone().lerp(friend.to, t * 0.8);
        at.y += Math.sin(t * Math.PI) * 2.2;
        ally.update(dt, { at, facing: Math.atan2(friend.from.x - friend.to.x, friend.from.z - friend.to.z), clip: t < 1 ? 'jump' : 'attack', time: friend.age });
        if (friend.age > LEAPS) {
          kit.effects.burst?.(at.setY(at.y + 1), '#ffd27a', 24, 4, 0.2, 0.6, 1);
          ally.dispose();
          ally = friend = null;
        }
      }
      const asked = bosses && fightAt(turnOf((id) => bosses.record(id).beaten), feet);
      if (asked && !bosses.isBusy && !kit.combat.fight.isOn && !kit.isTalking()) bosses.start('beast-people', {});
    },
    dispose() {
      isGone = true;
      groups.dispose();
      for (const one of folk) one.shape?.dispose();
      ally?.dispose();
    },
  };
}
