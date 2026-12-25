// The rules of a fight: her life, hits, dodging, falling, and whose turn it is to attack. Nothing is drawn here.

const FULL = 100;
const RESTS = 6; // seconds without a hit, then life comes back by itself
const GROWS = 10; // a second
const HEALS = 40; // at once, by the spell
const SPARED = 0.8; // seconds after a hit in which nothing else hurts her
const LIES = 1.6; // seconds on the ground; getting up takes another one, see player.js
const ATTACKERS = 2; // at the same moment
const FOR_CAMERA = 1.4; // a hand sign needs longer than a key
const SLOW = 0.22; // how fast the world goes after a leap at the last moment
const SLOW_TIME = 0.4; // seconds
const SLOW_ENDS = 0.12; // the last part of it, in which the world gets faster again
export const LEAP_TIME = 0.35; // seconds in which nothing hits her
export const LAST_MOMENT = 0.25; // seconds from the leap to the hit

// onHurt(blow) for each hit, onFall(blow) when her life is empty, onStand(place) when she may get up there.
export function createFight({ onHurt = () => {}, onFall = () => {}, onStand = () => {} } = {}) {
  let time = 0; // her own, which is never slowed
  let life = FULL;
  let isOn = false;
  let place = null; // where the fight began
  let hurtAt = -Infinity;
  let leaptAt = -Infinity;
  let leaptFrom = null;
  let slowAt = -Infinity;
  let fellAt = null;
  const attackers = new Set();

  const reaches = ({ at, reach }, body) => body.distanceTo(at) <= reach;

  return {
    hasCamera: false,
    get life() { return life; },
    get isOn() { return isOn; },
    get isShown() { return isOn || life < FULL; },
    get hasFallen() { return fellAt !== null; },
    get sinceHurt() { return time - hurtAt; },
    // How fast the world goes, 1 is as always
    get pace() {
      const left = slowAt + SLOW_TIME - time;
      return left <= 1e-9 ? 1 : SLOW + (1 - SLOW) * Math.max(0, 1 - left / SLOW_ENDS);
    },
    announceTime(seconds) { return seconds * (this.hasCamera ? FOR_CAMERA : 1); },

    begin(where) {
      isOn = true;
      place = where.clone();
      attackers.clear();
    },
    end() {
      isOn = false;
      attackers.clear();
    },

    // Whoever wants to attack asks first, and says when it is done.
    takeTurn(who) {
      if (!attackers.has(who) && attackers.size >= ATTACKERS) return false;
      attackers.add(who);
      return true;
    },
    endTurn(who) { attackers.delete(who); },

    leap(from) {
      leaptAt = time;
      leaptFrom = from.clone();
    },

    // Something strikes: blow is { at, reach, life }, and body where she is. Returns what came of it.
    strike(blow, body) {
      if (!isOn || time - hurtAt < SPARED) return 'spared';
      const since = time - leaptAt;
      const isInTime = leaptFrom !== null && since <= LAST_MOMENT && (reaches(blow, leaptFrom) || reaches(blow, body));
      if (isInTime) {
        leaptFrom = null; // one leap slows the world once
        slowAt = time;
        return 'just in time';
      }
      if (!reaches(blow, body)) return 'missed';
      if (since <= LEAP_TIME) return 'dodged';
      life = Math.max(0, life - blow.life);
      hurtAt = time;
      onHurt(blow);
      if (life === 0) {
        fellAt = time;
        this.end();
        onFall(blow);
      }
      return 'hurt';
    },

    // What is no blow, such as a fall out of the arena. It never takes the last of her life.
    hurt(amount) {
      life = Math.max(1, life - amount);
      hurtAt = time;
    },

    // Returns whether it did any good.
    heal() {
      if (life === FULL || fellAt !== null) return false;
      life = Math.min(FULL, life + HEALS);
      return true;
    },

    update(dt) {
      time += dt;
      if (fellAt !== null) {
        if (time - fellAt < LIES) return;
        fellAt = null;
        life = FULL;
        onStand(place);
      } else if (life < FULL && time - hurtAt > RESTS) life = Math.min(FULL, life + GROWS * dt);
    },
  };
}
