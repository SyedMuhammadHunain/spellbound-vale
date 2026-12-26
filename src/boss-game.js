// Puts the bosses and the gifts into the game, so that main.js needs only a few lines: the bosses of the regions
// (boss-world.js), fighting one once more from the book, the gifts (rewards.js), and the line for "no flying here".
import { createBosses } from './boss-world.js';
import { groundHeight } from './ground.js';
import { createGifts } from './rewards.js';
import { FIGHT } from './words.js';

const FROM_MIDDLE = 0.7; // of the radius: there she stands when she comes to fight once more

// kit: what a region's content gets (see region-loader.js). regions(): the region loader, made after this.
// rewards: createRewards of save.js. isPlaying(): the book is closed.
export function createBossGame({ kit, scene, rewards, regions, isPlaying = () => true, document = globalThis.document, target = globalThis }) {
  const { combat, player, quests, say } = kit;
  let gifts = null;
  let isComing = false;
  const bosses = createBosses({
    ...kit, scene, document, kept: (id) => quests.boss(id), keep: (id, record) => quests.keepBoss(id, record),
    onReward: (reward) => gifts.win(reward.id), speak: (id, text, seconds) => kit.voices?.speak(id, text, seconds),
  });
  Object.assign(kit, { bosses, scene });
  gifts = createGifts({ store: rewards, kit });

  target.addEventListener?.('keydown', (event) => {
    if (event.code !== 'KeyF' || event.repeat || !player.noFly || !isPlaying()) return;
    say(typeof player.noFly === 'string' ? player.noFly : FIGHT.noFly, 3);
  });

  function carry({ middle, radius, standAt, floorAt }) {
    const x = standAt?.x ?? middle.x;
    const z = standAt?.z ?? middle.z + radius * FROM_MIDDLE;
    player.standAt({ x, y: standAt?.y ?? floorAt?.(x, z) ?? groundHeight(x, z), z, clone() { return { ...this }; } });
    player.lookTo(Math.atan2(x - middle.x, z - middle.z)); // towards him
    if (standAt?.flying) player.takeOff();
  }

  // From the page "Quests": the region comes, she is brought there, and the fight begins.
  async function again(id) {
    if (isComing || combat.fight.isOn || bosses.isBusy) return say(FIGHT.busy, 3);
    isComing = true;
    try {
      await regions().load(id);
      await bosses.ready(id);
      const boss = bosses.def(id);
      if (!boss) throw new Error(`the region ${id} brought no boss`);
      if (boss.bring) await boss.bring(); // a region that has its own way there, such as the island of the Rani
      else carry(boss.arena);
      if (!bosses.start(id, { again: true, exact: true })) say(FIGHT.busy, 3);
    } catch (error) {
      console.warn('He could not be called again:', error);
      say(FIGHT.busy, 3);
    } finally {
      regions().release(id);
      isComing = false;
    }
  }

  return {
    bosses,
    gifts,
    again,
    // dt: the world's; now: { feet, velocity, isPlaying, night, realDt }
    update(dt, now) { gifts.update(dt, now); },
  };
}
