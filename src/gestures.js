// Decides when a spell is cast. No graphics here, so it is easy to test.
import { SPELL_WORDS } from './words.js';

const spell = (id, look) => ({ ...look, name: SPELL_WORDS[id].name, hints: SPELL_WORDS[id].hints });
export const SPELLS = {
  fireball: spell('fireball', { key: '1', color: '#ff8a2b', cooldown: 0.8 }),
  lightning: spell('lightning', { key: '2', color: '#59b8ff', cooldown: 1.2 }),
  telekinesis: spell('telekinesis', { key: '3', color: '#b86bff', cooldown: 0.5 }),
  storm: spell('storm', { key: '4', color: '#dfe7ee', cooldown: 8 }),
  heal: spell('heal', { key: '5', color: '#5fe37a', cooldown: 2.5 }),
  slash: spell('slash', { key: '6', color: '#ffd24a', cooldown: 1.5 }),
  ice: spell('ice', { key: '7', color: '#a8f0ff', cooldown: 1.5 }),
  hole: spell('hole', { key: '8', color: '#ff6a5a', cooldown: 10 }),
  ball: spell('ball', { key: '9', color: '#e04bff', cooldown: 10 }),
  flame: spell('flame', { key: '0', color: '#9d3bff', cooldown: 12, isReward: true }), // hers once the Demon Raja is beaten
};

const SHORTCUTS = {
  Victory: 'lightning',
  Closed_Fist: 'telekinesis',
  Pointing_Up: 'storm',
  Thumb_Up: 'heal',
  ILoveYou: 'ice', // thumb, index and little finger up
  Thumb_Down: 'hole',
  Three_Up: 'flame', // index, middle and ring finger up, see hand.js; only when the flame is hers
};

const HOLD_TIME = 0.2; // a gesture must last this long before it counts
const QUIET_TIME = 1; // after a pinch, the opening hand must not cast
// An opening hand can look like these for a moment. So they must last longer, and do not count after a pinch or a throw.
const CAREFUL = ['ILoveYou', 'Thumb_Down', 'Three_Up'];
const CAREFUL_TIME = 0.35;
const holdTime = (gesture) => (CAREFUL.includes(gesture) ? CAREFUL_TIME : HOLD_TIME);

// refuse is told of a press that came before the spell was ready.
// has(spell): whether she has it yet; one that she has not cannot be chosen.
// failed is told of a hand sign for a spell that is not ready.
export function createCaster({ cast, release, refuse = () => {}, has = () => true, failed = () => {} }) {
  const names = Object.keys(SPELLS);
  const readyAt = Object.fromEntries(names.map((n) => [n, 0]));
  let selected = 'fireball';
  let gesture = null; // the accepted gesture; null means no hand
  let candidate = null;
  let candidateSince = 0;
  let blocked = false; // after a throw, the new gesture must not cast
  let isPressed = false; // since the last update
  let buttonWasDown = false;
  let lastPinch = -Infinity;
  let lastThrow = -Infinity;
  let pausedUntil = 0;
  let isGift = false; // the next spell needs no waiting
  let holding = null; // 'hand' or 'button' while telekinesis is active

  const spellOf = (sign) => (sign === 'Open_Palm' ? selected : SHORTCUTS[sign]);

  // Starts the cooldown. Returns false if the spell is not ready yet.
  function spend(spell, now) {
    if (now < readyAt[spell] && !isGift) return false;
    isGift = false;
    readyAt[spell] = now + SPELLS[spell].cooldown;
    return true;
  }

  function tryCast(spell, source, now) {
    if (spell === 'slash') return; // needs a drawn line, see slash.js
    if (holding || now < pausedUntil || !spend(spell, now)) return;
    if (spell === 'telekinesis') holding = source;
    cast(spell);
  }

  function endHold(source, thrown) {
    if (holding !== source) return false;
    holding = null;
    release(thrown);
    return true;
  }

  return {
    get selected() { return selected; },
    get isHolding() { return Boolean(holding); },
    get drawing() { return spellOf(candidate) ?? null; }, // the spell of the sign that is shown now

    spend,
    // For a leap at the last moment, see fight.js
    gift() { isGift = true; },

    // The button went down. It counts even if it is up again before the next update.
    press() { isPressed = true; },

    // For every picture in which nothing can be cast. What is held drops.
    stop(now) {
      if (holding) release(false);
      holding = null;
      isPressed = false;
      pausedUntil = Math.max(pausedUntil, now + 0.05);
    },

    // No spell starts before this time.
    pauseUntil(time) { pausedUntil = time; },

    select(spell) { if (has(spell)) selected = spell; },

    selectNext(step) {
      const hers = names.filter((name) => has(name));
      const i = hers.indexOf(selected) + step;
      selected = hers[((i % hers.length) + hers.length) % hers.length];
    },

    cooldownLeft: (spell, now) => (isGift ? 0 : Math.max(0, readyAt[spell] - now) / SPELLS[spell].cooldown),

    // How far a gesture is on its way to a cast, from 0 to 1. What is held stays at 1.
    charge(now) {
      if (holding) return 1;
      const spell = spellOf(candidate);
      if (candidate === gesture || !spell || spell === 'slash' || (now < readyAt[spell] && !isGift)) return 0;
      return Math.min(1, (now - candidateSince) / holdTime(candidate));
    },

    update(seenGesture, buttonDown, now, isThreeUp = false) {
      if (isThreeUp && has('flame')) seenGesture = 'Three_Up';
      if (seenGesture === 'Pinch') lastPinch = now;
      if (seenGesture !== candidate) {
        candidate = seenGesture;
        candidateSince = now;
      }
      if (candidate !== gesture && now - candidateSince >= holdTime(candidate)) {
        const wasQuiet = blocked && CAREFUL.includes(gesture);
        gesture = candidate;
        const isReleased = endHold('hand', gesture !== null);
        if (isReleased) lastThrow = now;
        blocked = isReleased
          || (gesture === 'Open_Palm' && (wasQuiet || now - lastPinch < QUIET_TIME))
          || (CAREFUL.includes(gesture) && now - Math.max(lastPinch, lastThrow) < QUIET_TIME);
        const drawn = spellOf(gesture);
        if (drawn && drawn !== 'slash' && !blocked && !holding && !isGift && now < readyAt[drawn]) failed(drawn);
      }
      const gestureSpell = spellOf(gesture);
      if (gestureSpell && !blocked && candidate === gesture) tryCast(gestureSpell, 'hand', now);

      if (isPressed && now < readyAt[selected] && !isGift && selected !== 'slash') refuse(selected);
      if (buttonDown || isPressed) tryCast(selected, 'button', now);
      else if (buttonWasDown) endHold('button', true);
      buttonWasDown = buttonDown || isPressed;
      isPressed = false;
    },
  };
}
