// What the region of the beast people brings with it: the buildings, and the wild things that sleep on the way.
import { beastSites } from './beast-buildings.js';
import { BEAST_KINDS } from './beast-creatures.js';
import { createGroups, registerKind } from './groups.js';

const GROUPS = [
  { x: 345, z: 172, r: 12, wakes: 9, kinds: ['stone-ram', 'stone-ram'] },
  { x: 300, z: 234, r: 12, wakes: 9, kinds: ['dust-whirler', 'dust-whirler', 'dust-whirler'] },
];
let isKnown = false; // kinds are registered once, however often she comes

export function build(kit) {
  if (!isKnown) BEAST_KINDS.forEach(registerKind);
  isKnown = true;
  kit.sites(beastSites());
  const groups = createGroups({
    scene: { add: (look) => kit.add(look), remove: (look) => look.removeFromParent() }, combat: kit.combat, player: kit.player,
    groups: GROUPS, sites: kit.world.plantSites, structures: kit.structures, isTalking: kit.isTalking,
  });
  return { update: (dt) => groups.update(dt), dispose: () => groups.dispose() };
}
