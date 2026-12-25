// The hill that breathes: where Orrud lies asleep, and the moment in which it stands up. The quest, Marn and the hill
// after the fight are not here yet, see tasks/plan-stone-giant.md.
import { createStoneGiantBoss, PLACE } from './stone-giant-boss.js';

const NEAR = 150; // metres from its middle: there the hill is built,
const FAR = 220; // and there it is put away
const BREATHES = 3.5; // seconds that she stands at the hut before it wakes

export const REGION = {
  id: 'stone-giant',
  place: { x: PLACE.x, z: PLACE.z },
  radius: PLACE.endsAt,
  level: [{ x: PLACE.x, z: PLACE.z, r: PLACE.radius }], // the land under him stays flat
  free: [{ x: PLACE.x, z: PLACE.z, r: 25 }], // no forest tree and no pack stone
  content: () => Promise.resolve({ build }),
};

// kit: see createStoneGiantBoss(); it also has camera, the view of him when he rises.
export function build(kit) {
  const boss = createStoneGiantBoss(kit);
  boss.camera = kit.camera;
  let waited = 0;
  return {
    boss,
    update(dt) {
      const { feet } = kit.player;
      const far = Math.hypot(feet.x - PLACE.x, feet.z - PLACE.z);
      if (boss.rules?.state === 'waiting' || !boss.shape) {
        if (far < NEAR) boss.lie();
        else if (far > FAR) boss.remove();
      }
      if (!boss.rules) return;
      boss.idle(dt);
      if (boss.rules.state !== 'waiting') return;
      // At the hut the hill breathes deeper, dust runs from its sides, and then it stands up.
      waited = boss.rider.deck === 'plateau' ? waited + dt : 0;
      if (waited === 0) return;
      const share = waited / BREATHES;
      boss.rules.pose.hips[1] += Math.sin(waited * 3.2) * share * 0.5;
      if (Math.random() < dt * 14 * share) {
        const angle = Math.random() * 6.28;
        kit.effects.puff({ x: PLACE.x + Math.cos(angle) * 16, y: boss.rules.at.y + 1, z: PLACE.z + Math.sin(angle) * 16 }, 2, 1.5, 2.5);
      }
      if (waited >= BREATHES && boss.rise()) waited = 0;
    },
    dispose: () => boss.remove(),
  };
}
