// Decides what she does by herself: small movements while she stands, and her answers to the world.
// No graphics here. girl.js turns the shares into movements of her bones.
import * as THREE from 'three';

const WAIT = [8, 15]; // seconds between two small movements
// What she does while she stands, and for how many seconds
export const IDLES = { look: 4, hat: 2.6, wand: 3.4, hair: 3.6 };
const COLD_TIME = 4; // rubbing her arms in the snow
const COLD_WAIT = [3, 7];
const SKY_TIME = 2.8; // looking up when rain begins
const STARTLE_TIME = 1.1;
const LAND_TIME = 0.75;
const STORM = [0.12, 0.35]; // how strong the storm is around her: from here she holds her hat
const DEEP = [0.35, 0.9]; // metres of water: from here she lifts her arms
const SOFT = 6; // how quickly a movement begins
const QUICK = 16; // and how quickly it ends when she has to go

const { smoothstep, randFloat, clamp } = THREE.MathUtils;
const bell = (t) => smoothstep(t, 0, 0.18) * (1 - smoothstep(t, 0.82, 1)); // comes and goes

export function createMoves() {
  // hat, hair, cold, wand: what her hands do. lift: arms out of the water. up, turn: where her head goes, in
  // radians. gaze: how far she follows something with her eyes. squint, smile: her face. brace: against the storm.
  const pose = { hat: 0, hair: 0, cold: 0, wand: 0, lift: 0, up: 0, turn: 0, gaze: 0, squint: 0, smile: 0, brace: 0, startle: 0, land: 0, shift: 0, along: 0 };
  const wanted = { ...pose };
  let playing = null;
  let last = null;
  let age = 0;
  let wait = randFloat(...WAIT);
  let skyFor = 0;
  let wasRaining = false;
  let startleFor = 0;
  let startleTurn = 0;
  let landFor = 0;
  let clock = 0;

  function choose(isSnowing) {
    if (isSnowing) return 'cold';
    const others = Object.keys(IDLES).filter((name) => name !== last);
    return others[Math.floor(Math.random() * others.length)];
  }

  return {
    pose,
    get playing() { return playing; },

    // A blast nearby. turn: on which side of her it is, in radians, 0 is straight ahead
    startle(turn) {
      startleFor = STARTLE_TIME;
      startleTurn = -Math.sign(turn || 1); // she turns her face away from it
    },
    // She touches the ground. hard: from 0 to 1
    land(hard = 1) { landFor = LAND_TIME * clamp(hard, 0, 1); },

    // now: { isStill, isBusy: her hand works, isUp: on her feet on the ground, storm, rain, snow, depth: of the
    // water, isBehindFall, sees: something to look at is near, isPosing: she casts, and nothing turns her eyes away }
    update(dt, { isStill = true, isBusy = false, isUp = true, storm = 0, rain = 0, snow = 0, depth = 0, isBehindFall = false, sees = false, isPosing = false }) {
      clock += dt;
      const isIdle = isStill && !isBusy && isUp && storm < STORM[0];
      if (!isIdle) {
        playing = null;
        wait = Math.max(wait, randFloat(...WAIT) * 0.6);
      } else if (playing) {
        age += dt;
        if (age > (IDLES[playing] ?? COLD_TIME)) {
          last = playing;
          playing = null;
          wait = randFloat(...(snow > 0.3 ? COLD_WAIT : WAIT));
        }
      } else {
        if (snow > 0.3) wait = Math.min(wait, COLD_WAIT[1]);
        if ((wait -= dt) <= 0) {
          playing = choose(snow > 0.3);
          age = 0;
        }
      }
      if (isPosing) startleFor = 0;
      const isRaining = rain > 0.15;
      if (isRaining && !wasRaining) skyFor = SKY_TIME;
      wasRaining = isRaining;
      skyFor -= dt;
      startleFor -= dt;
      landFor -= dt;

      for (const name in wanted) wanted[name] = 0;
      const t = playing ? age / (IDLES[playing] ?? COLD_TIME) : 0;
      if (playing) {
        const share = bell(t);
        if (playing === 'look') {
          wanted.turn = Math.sin(t * Math.PI * 2) * 0.85 * share;
          wanted.up = Math.sin(t * Math.PI * 4) * 0.12 * share;
        } else wanted[playing] = share;
        wanted.along = t;
        if (playing === 'hair' || playing === 'wand') wanted.smile = share;
      }
      wanted.shift = isIdle ? Math.sin(clock * 0.55) : 0;
      wanted.lift = isUp ? smoothstep(depth, ...DEEP) : 0;
      if (isUp) {
        const blown = smoothstep(storm, ...STORM);
        if (blown > 0) Object.assign(wanted, { hat: blown, brace: blown, squint: 0.45 * blown });
        if (skyFor > 0 && blown === 0) {
          wanted.up += 0.5 * bell(1 - skyFor / SKY_TIME);
          wanted.smile = 1;
        } else if (isRaining) wanted.squint = Math.max(wanted.squint, 0.2);
        if (isBehindFall && isStill) {
          wanted.up += 0.45;
          wanted.smile = 1;
        }
        if (sees && !isPosing && blown === 0 && !playing) Object.assign(wanted, { gaze: 1, smile: 1 });
      }
      if (startleFor > 0) {
        const share = bell(1 - startleFor / STARTLE_TIME);
        Object.assign(wanted, { startle: share, turn: startleTurn * 0.9 * share, up: -0.15 * share, squint: 0.75 * share, smile: 0, gaze: 0, hat: Math.max(wanted.hat, 0) });
      }
      wanted.land = landFor > 0 ? Math.sin((1 - landFor / LAND_TIME) * Math.PI) ** 0.7 : 0;

      const isHurried = !isStill || isBusy || !isUp;
      for (const name in pose) {
        const isEnding = Math.abs(wanted[name]) < Math.abs(pose[name]);
        const pace = name === 'startle' || name === 'land' ? 25 : isEnding && isHurried ? QUICK : SOFT;
        pose[name] += (wanted[name] - pose[name]) * (1 - Math.exp(-dt * pace));
      }
      pose.along = playing ? t : pose.along; // a hand on its way back does not jump
      return pose;
    },
  };
}
