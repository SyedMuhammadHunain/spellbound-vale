// The attacks of the goblins: the ladle whack of a grubber and the roll of a barrel-belly. The drummers give the
// others the courage for it (see goblin-crowd.js). Every attack is announced first, and at most two run at once
// (fight.takeTurn, see fight.js).
import { FACES } from './goblin-shapes.js';

export const LADLE = { announces: 0.9, lasts: 0.45, strikes: 0.35, from: 1.75, ahead: 0.8, reach: 1.1, life: 6 };
export const ROLL = { announces: 1.1, lasts: 1.4, pace: 7.5, from: 3, to: 9, reach: 1.1, life: 12 };
const RESTS = [1.2, 3]; // seconds

export function createAttacks({ goblins, fight, go, step, head, random, tell }) {
  let time = 0;
  const own = (goblin) => (goblin.kind === 'barrel' ? ROLL : LADLE);

  function strike(goblin, at, attack, feet) {
    goblin.hasStruck = true;
    const result = fight.strike({ at, reach: attack.reach, life: attack.life, from: goblin }, feet);
    if (result !== 'missed') tell(result, goblin);
  }

  function done(goblin) {
    goblin.pitch = 0;
    goblin.roll = 0;
    const rest = RESTS[0] + random() * (RESTS[1] - RESTS[0]);
    goblin.nextAt = time + rest * 2;
    go(goblin, 'rest', rest);
  }

  return {
    // One that runs at her: is it near enough, and has it the courage and its turn?
    consider(goblin, far) {
      if (!goblin.isBrave || !fight.isOn || time < (goblin.nextAt ?? 0)) return;
      const isNear = goblin.kind === 'barrel' ? far > ROLL.from && far < ROLL.to : far < LADLE.from;
      if (!isNear || !fight.takeTurn(goblin)) return;
      go(goblin, 'announcing', fight.announceTime(own(goblin).announces));
      goblin.announce = 0;
    },
    announcing(goblin, dt, her) {
      goblin.announce = Math.min(1, goblin.age / goblin.lasts);
      head(goblin, her.feet.x, her.feet.z, 0, dt);
      goblin.face = goblin.kind === 'barrel' ? FACES.shout : FACES.angry;
      if (goblin.kind === 'barrel') { // curls up and rocks
        goblin.clip = 'cower';
        goblin.roll = Math.sin(goblin.age * 16) * 0.3 * goblin.announce;
      } else {
        goblin.clip = 'raise';
        goblin.clipTime = goblin.announce * 0.999;
      }
      if (goblin.age < goblin.lasts) return;
      goblin.hasStruck = false;
      const [dx, dz] = [her.feet.x - goblin.at.x, her.feet.z - goblin.at.z];
      const far = Math.hypot(dx, dz) || 1;
      goblin.velocity.set(dx / far, 0, dz / far);
      goblin.roll = 0;
      tell('strikes', goblin);
      go(goblin, 'attacking', own(goblin).lasts);
    },
    attacking(goblin, dt, her) {
      const { velocity, at } = goblin;
      const share = goblin.age / goblin.lasts;
      if (goblin.kind === 'barrel') {
        goblin.clip = 'cower';
        goblin.pitch += dt * 13; // head over heels
        if (!step(goblin, velocity.x * ROLL.pace * dt, velocity.z * ROLL.pace * dt)) { // against a wall
          goblin.pitch = 0;
          goblin.face = FACES.dizzy;
          return go(goblin, 'dizzy', 2.5);
        }
        if (!goblin.hasStruck && Math.hypot(her.feet.x - at.x, her.feet.z - at.z) < ROLL.reach) strike(goblin, at.clone(), ROLL, her.feet);
      } else {
        goblin.clip = 'whack';
        goblin.clipTime = Math.min(0.999, share) * 0.45;
        if (share < 0.6) step(goblin, velocity.x * dt * 1.4, velocity.z * dt * 1.4);
        if (!goblin.hasStruck && share >= LADLE.strikes) {
          const blow = at.clone();
          blow.x += velocity.x * LADLE.ahead;
          blow.z += velocity.z * LADLE.ahead;
          strike(goblin, blow, LADLE, her.feet);
        }
      }
      if (share >= 1) done(goblin);
    },
    update(dt) { time += dt; },
    // For the marks at the edge of the picture
    get dangers() {
      return goblins.filter((g) => g.state === 'announcing' || (g.state === 'attacking' && g.kind === 'barrel')).map((g) => ({ at: g.at, near: g.announce }));
    },
  };
}
