// What turns and swings in the town: the hands and the bell of the clock tower.
// It gives each such site the angles of its parts; motion.js turns them. While something is broken, it stands still.
import { NIGHT_FROM, DAY_LENGTH } from './day.js';
import { isDamaged } from './debris.js';
import { smooth } from './noise.js';

const ROUND = Math.PI * 2;
const FINDS = 5; // seconds until the hands show the time again
const NEAR = 7; // metres that a blast is felt at the tower, beyond its own radius

// The hour from 0 to 24: the sun comes up at 6 and goes down at 18.
export const hourAt = (clock) => (clock < NIGHT_FROM ? 6 + (12 * clock) / NIGHT_FROM : 18 + (12 * (clock - NIGHT_FROM)) / (DAY_LENGTH - NIGHT_FROM)) % 24;

// Something that hangs. pace: how quickly it swings, calm: how soon it stops, most: how far it can go
export function createSwing({ pace, calm, most }) {
  let [angle, speed] = [0, 0];
  return {
    get angle() { return angle; },
    push(more) { speed += more; },
    stop() { angle = speed = 0; },
    update(dt, pull = 0) {
      for (let left = dt; left > 0; left -= 0.02) { // in small steps, so that it is the same on every computer
        const step = Math.min(left, 0.02);
        speed += (pull - angle * pace * pace - speed * calm) * step;
        angle += speed * step;
        if (Math.abs(angle) > most) [angle, speed] = [Math.sign(angle) * most, -speed * 0.4];
      }
    },
  };
}

const isBroken = (site) => site.isAwake && isDamaged(site.structure);

function createTower(site) {
  const bell = createSwing({ pace: 2.6, calm: 0.45, most: 0.95 });
  let ahead = 0; // hours that the hands are away from the time
  let age = FINDS;
  const wrong = () => ahead * (1 - smooth(age / FINDS));
  let side = 1;
  site.angles = {};

  return {
    update(dt, { hour }) {
      if (isBroken(site)) { // healed, its hands start at 12
        [ahead, age] = [-(hour % 12), 0];
        bell.stop();
      }
      age = Math.min(FINDS, age + dt);
      bell.update(dt);
      const shown = hour + wrong();
      for (let face = 0; face < 4; face++) {
        site.angles[`hour${face}`] = -(shown / 12) * ROUND;
        site.angles[`minute${face}`] = -(shown % 1) * ROUND;
      }
      site.angles.bell = bell.angle;
    },
    hit(point, radius) {
      const up = Math.min(site.y + site.height, Math.max(site.y, point.y));
      if (Math.hypot(point.x - site.x, point.y - up, point.z - site.z) > radius + NEAR) return;
      [ahead, age] = [wrong() + 12, 0]; // once round
      bell.push(side * 2.4);
      side = -side;
    },
  };
}

const LIVES = { telling: createTower };

export function createTownLife(sites) {
  const lives = sites.filter(({ motion }) => motion in LIVES).map((site) => LIVES[site.motion](site));
  return {
    // clock: seconds since sunrise
    update(dt, { clock, ...now }) {
      const all = { hour: hourAt(clock), ...now };
      for (const life of lives) life.update(dt, all);
    },
    hit(point, radius) { for (const life of lives) life.hit(point, radius); },
  };
}
