// Decides when a spell is cast. No graphics here, so it is easy to test.

export const SPELLS = {
  fireball: { key: '1', name: 'Fireball', icon: '🔥', color: '#ff8a2b', cooldown: 0.8, hint: 'Khuli hatheli' },
  lightning: { key: '2', name: 'Bijli', icon: '⚡', color: '#59b8ff', cooldown: 1.2, hint: 'Victory ✌️' },
  telekinesis: { key: '3', name: 'Uthao, phenko', icon: '🌀', color: '#b86bff', cooldown: 0.5, hint: 'Mutthi ✊' },
  storm: { key: '4', name: 'Toofan', icon: '🌪️', color: '#dfe7ee', cooldown: 8, hint: 'Ungli upar ☝️' },
  heal: { key: '5', name: 'Jorna, ugana', icon: '🌿', color: '#5fe37a', cooldown: 2.5, hint: 'Thumbs up 👍' },
};

const SHORTCUTS = {
  Victory: 'lightning',
  Closed_Fist: 'telekinesis',
  Pointing_Up: 'storm',
  Thumb_Up: 'heal',
};

const HOLD_TIME = 0.2; // a gesture must last this long before it counts

export function createCaster({ cast, release }) {
  const names = Object.keys(SPELLS);
  const readyAt = Object.fromEntries(names.map((n) => [n, 0]));
  let selected = 'fireball';
  let gesture = null; // the accepted gesture; null means no hand
  let candidate = null;
  let candidateSince = 0;
  let blocked = false; // after a throw, the new gesture must not cast
  let buttonWasDown = false;
  let holding = null; // 'hand' or 'button' while telekinesis is active

  function tryCast(spell, source, now) {
    if (holding || now < readyAt[spell]) return;
    readyAt[spell] = now + SPELLS[spell].cooldown;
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

    select(spell) { selected = spell; },

    selectNext(step) {
      const i = names.indexOf(selected) + step;
      selected = names[(i + names.length) % names.length];
    },

    cooldownLeft: (spell, now) => Math.max(0, readyAt[spell] - now) / SPELLS[spell].cooldown,

    update(seenGesture, buttonDown, now) {
      if (seenGesture !== candidate) {
        candidate = seenGesture;
        candidateSince = now;
      }
      if (candidate !== gesture && now - candidateSince >= HOLD_TIME) {
        gesture = candidate;
        blocked = endHold('hand', gesture !== null);
      }
      const gestureSpell = gesture === 'Open_Palm' ? selected : SHORTCUTS[gesture];
      if (gestureSpell && !blocked && candidate === gesture) tryCast(gestureSpell, 'hand', now);

      if (buttonDown) tryCast(selected, 'button', now);
      else if (buttonWasDown) endHold('button', true);
      buttonWasDown = buttonDown;
    },
  };
}
