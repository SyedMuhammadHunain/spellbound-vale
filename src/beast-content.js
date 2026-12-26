// What the region of the beast people brings with it: the buildings, warm light at night, Tuva and the drum keeper, the
// wild things that sleep on the way, the three who must be stood before, and the feast that follows.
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
  // "Fight him again" sets her down where she came in, looking up the court at him and his palace
  bosses?.add({
    ...ODRAN,
    bring() {
      const { x, z } = ARENAS.court.standAt;
      kit.player.standAt(new THREE.Vector3(x, floorAt(x, z, groundHeight(x, z)), z));
      kit.player.lookTo(Math.PI);
    },
  });
  const hasStood = () => Boolean(bosses?.record(ODRAN.id).beaten);
  const floorMats = createCampFloor(ARENAS.camp);
  kit.add(floorMats.look);
  const feast = createFeast();
  kit.add(feast.look).visible = false;

  const lamps = LIGHTS.map(({ x, z }) => new THREE.Vector3(x, groundHeight(x, z) + 4, z));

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
      lamps.forEach((lamp, i) => {
        const power = 22 * (now?.night ?? 0) + (i === 2 && feast.look.visible ? 6 : 0);
        const near = 1 - THREE.MathUtils.smoothstep(lamp.distanceTo(kit.player.feet), 16, 28); // the next one is 50 m away: she never sees the light jump
        if (power * near > 0) kit.effects?.lantern(lamp, '#ffb45a', power * near);
      });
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
      const asked = bosses && fightAt(turnOf((id) => bosses.record(id).beaten), feet);
      if (asked && !bosses.isBusy && !kit.combat.fight.isOn && !kit.isTalking()) bosses.start('beast-people', {});
    },
    dispose() {
      isGone = true;
      groups.dispose();
      for (const one of folk) one.shape?.dispose();
    },
  };
}
