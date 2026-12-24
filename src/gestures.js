// Decides when a spell is cast. No graphics here, so it is easy to test.

export const SPELLS = {
  fireball: { key: '1', name: 'Fireball', color: '#ff8a2b', cooldown: 0.8,
    hints: { camera: 'Khuli hatheli dikhao', keys: 'Click ya Space' } },
  lightning: { key: '2', name: 'Bijli', color: '#59b8ff', cooldown: 1.2,
    hints: { camera: 'Victory ka ishara karo', keys: 'Click ya Space' } },
  telekinesis: { key: '3', name: 'Uthao, phenko', color: '#b86bff', cooldown: 0.5,
    hints: { camera: 'Mutthi band karo, phir kholo', keys: 'Dabaye rakho, phir chhoro' } },
  storm: { key: '4', name: 'Toofan', color: '#dfe7ee', cooldown: 8,
    hints: { camera: 'Ek ungli upar karo', keys: 'Click ya Space' } },
  heal: { key: '5', name: 'Jorna, ugana', color: '#5fe37a', cooldown: 2.5,
    hints: { camera: 'Angootha upar karo', keys: 'Click ya Space' } },
  slash: { key: '6', name: 'Slash', color: '#ffd24a', cooldown: 1.5,
    hints: { camera: 'Chutki banao, kheencho, phir chhoro', keys: 'Dabao, kheencho, phir chhoro' } },
  ice: { key: '7', name: 'Baraf', color: '#a8f0ff', cooldown: 1.5,
    hints: { camera: 'Angootha, pehli aur chhoti ungli kholo', keys: 'Click ya Space' } },
  hole: { key: '8', name: 'Black hole', color: '#ff6a5a', cooldown: 10,
    hints: { camera: 'Angootha neeche karo', keys: 'Click ya Space' } },
  ball: { key: '9', name: 'Jamni gola', color: '#e04bff', cooldown: 10,
    hints: { camera: 'Khuli hatheli dikhao', keys: 'Click ya Space' } },
};

const SHORTCUTS = {
  Victory: 'lightning',
  Closed_Fist: 'telekinesis',
  Pointing_Up: 'storm',
  Thumb_Up: 'heal',
  ILoveYou: 'ice', // thumb, index and little finger up
  Thumb_Down: 'hole',
};

const HOLD_TIME = 0.2; // a gesture must last this long before it counts
const QUIET_TIME = 1; // after a pinch, the opening hand must not cast
// An opening hand can look like these for a moment. So they must last longer, and do not count after a pinch or a throw.
const CAREFUL = ['ILoveYou', 'Thumb_Down'];
const CAREFUL_TIME = 0.35;
const holdTime = (gesture) => (CAREFUL.includes(gesture) ? CAREFUL_TIME : HOLD_TIME);

// refuse is told of a press that came before the spell was ready.
export function createCaster({ cast, release, refuse = () => {} }) {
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
  let holding = null; // 'hand' or 'button' while telekinesis is active

  // Starts the cooldown. Returns false if the spell is not ready yet.
  function spend(spell, now) {
    if (now < readyAt[spell]) return false;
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

    spend,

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

    select(spell) { selected = spell; },

    selectNext(step) {
      const i = names.indexOf(selected) + step;
      selected = names[(i + names.length) % names.length];
    },

    cooldownLeft: (spell, now) => Math.max(0, readyAt[spell] - now) / SPELLS[spell].cooldown,

    // How far a gesture is on its way to a cast, from 0 to 1. What is held stays at 1.
    charge(now) {
      if (holding) return 1;
      const spell = candidate === 'Open_Palm' ? selected : SHORTCUTS[candidate];
      if (candidate === gesture || !spell || spell === 'slash' || now < readyAt[spell]) return 0;
      return Math.min(1, (now - candidateSince) / holdTime(candidate));
    },

    update(seenGesture, buttonDown, now) {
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
      }
      const gestureSpell = gesture === 'Open_Palm' ? selected : SHORTCUTS[gesture];
      if (gestureSpell && !blocked && candidate === gesture) tryCast(gestureSpell, 'hand', now);

      if (isPressed && now < readyAt[selected] && selected !== 'slash') refuse(selected);
      if (buttonDown || isPressed) tryCast(selected, 'button', now);
      else if (buttonWasDown) endHold('button', true);
      buttonWasDown = buttonDown || isPressed;
      isPressed = false;
    },
  };
}
