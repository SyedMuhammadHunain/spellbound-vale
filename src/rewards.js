// Gifts that she keeps for good and that work everywhere, not only in the region that gave them. A region names its
// gifts in its data file (region-list.js), so that they are known at the start:
//   gifts: [{ id: 'star-hat', name: 'The star hat', about: 'One line for the book.', always: () => import('./star-hat.js') }]
// The id is that of the reward of its boss (BOSS.reward.id): beating him wins it. The module of `always` is loaded
// once the gift is won, at once or at the next start, and stays:
//   export default function gift(kit) { return { update(dt, now) {} }; }  // update may be left out, or all of it
//     dt: the world's; now: { feet, velocity, isPlaying, night, realDt }
// kit holds scene, world, effects, combat, fight, player, camera, spells, bosses, quests, day, scenes, say, clock,
// isCalm, wand(), girl() (null for a moment at the start). The hooks that gifts have:
//   player.leap(true) through kit.combat.leap(true)   a leap without waiting for the last one (second leap)
//   spells.grip = 6                                   telekinesis lifts whole stones up to so many metres
//   bosses.addHelper({ below, hits, come })           a friend in each boss fight, see boss-world.js
import { REGIONS } from './region-list.js';

const gifts = new Map(REGIONS.flatMap((region) => region.gifts ?? []).map((gift) => [gift.id, gift]));
export const addGift = (gift) => gifts.set(gift.id, gift);

const keptAs = (id) => `gift-${id}`;

// store: createRewards of save.js, which keeps them also when the story begins anew
export function createGifts({ store, kit }) {
  const running = new Map(); // id → what the module gave
  async function run(gift) {
    if (running.has(gift.id)) return;
    running.set(gift.id, {});
    try {
      const { default: begin } = await gift.always();
      running.set(gift.id, begin(kit) ?? {});
    } catch (error) {
      running.delete(gift.id);
      console.warn(`The gift ${gift.id} could not be loaded:`, error);
    }
  }
  const has = (id) => store.has(keptAs(id));
  return {
    has,
    // Returns whether there is such a gift.
    win(id) {
      const gift = gifts.get(id);
      if (!gift) return false;
      if (store.unlock(keptAs(id))) kit.sound?.play('story-gift', { delay: 1 }); // after the end of the quest
      run(gift);
      return true;
    },
    // For the book
    won: () => [...gifts.values()].filter((gift) => has(gift.id)),
    // Those that were won before; call when the game is put together
    start: () => Promise.all([...gifts.values()].filter((gift) => has(gift.id)).map(run)),
    update(dt, now) {
      for (const one of running.values()) one.update?.(dt, now);
    },
  };
}
