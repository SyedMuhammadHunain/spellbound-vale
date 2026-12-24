// The wind of a storm rolls what lies loose on the ground near her.
import { loosen } from './debris.js';
import { gustPower, WIND_WAY } from './storm.js';

const REACH = 25; // metres
const EVERY = 0.35; // seconds
const STRONG = 0.45; // weaker wind moves nothing
const PUSH = 3; // metres per second

// lists: things on the ground, see lying.js
export function createGusts(lists) {
  let wait = 0;
  let time = 0;
  return {
    // storm: the third number is the wind of the weather, see world.js
    update(dt, feet, storm) {
      time += dt;
      const power = gustPower(storm.z, time);
      if (power < STRONG || (wait -= dt) > 0) return;
      wait = EVERY;
      const near = lists.flat().filter(({ pieces: [piece] }) => piece.state === 'resting' && !(piece.burning > 0)
        && Math.hypot(piece.position.x - feet.x, piece.position.z - feet.z) < REACH);
      const piece = near[Math.floor(Math.random() * near.length)]?.pieces[0];
      if (!piece) return;
      const speed = PUSH * power * (0.7 + 0.5 * Math.random());
      loosen(piece, piece.velocity.set(WIND_WAY.x * speed, 0.8 * power, WIND_WAY.z * speed));
    },
  };
}
