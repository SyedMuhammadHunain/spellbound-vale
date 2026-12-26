// What her spells sound like, and when. The sounds themselves are in sounds/spells.js.
// spells.js tells what happens once (a cast, a hit); what goes on (a flight, a storm) is asked for in every picture,
// so that a loop can never outlive what it belongs to.

export const FLIES = ['fireball', 'ice', 'ball', 'flame']; // a loop that moves with it
export const LASTS = ['telekinesis', 'storm', 'hole', 'flame']; // a loop while it is there
export const END = ['hole', 'ball']; // heard when it is over
export const NO_HIT = ['storm', 'hole'];

const KEY_HELD = 0.25; // seconds: a short press does not hum
const APART = 0.15; // seconds between two hits of one spell; more would be noise
const FADE = { fly: 0.15, loop: 1.2 }; // the soft end

export function createSpellSounds({ sound, page = globalThis.document }) {
  const things = new Map(); // what flies or lasts → { voice, spell, at }
  const lastHit = new Map();
  let hum = null; // { spell, voice }
  let heldSince = null;
  let isHurt = false; // until the sign is let go

  function stopHum() {
    hum?.voice.stop(0.15);
    hum = null;
  }
  function stop() {
    stopHum();
    for (const { voice } of things.values()) voice.stop(0.15);
    things.clear();
  }
  page?.addEventListener('visibilitychange', () => { if (page.hidden) stop(); });

  // Which spell the wand hums for, and how far it has grown, from 0 to 1
  function wanted({ caster, slasher, button, now }) {
    heldSince = button ? heldSince ?? now : null;
    const { line } = slasher;
    if (line) return ['slash', Math.min(1, Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y) / 2)];
    if (caster.isHolding) return [null]; // what she holds has its own loop
    const charge = caster.charge(now);
    if (charge > 0 && caster.drawing) return [caster.drawing, charge];
    const { selected } = caster;
    if (heldSince !== null && now - heldSince >= KEY_HELD && selected !== 'slash') return [selected, 1 - caster.cooldownLeft(selected, now)];
    return [null];
  }

  function updateHum(state) {
    let [spell, charge] = wanted(state);
    if (!spell) isHurt = false;
    if (isHurt) spell = null;
    if (hum && hum.spell !== spell) stopHum();
    if (!spell) return;
    const change = { at: state.at, loud: 0.3 + 0.7 * charge, pitch: 0.85 + 0.3 * charge };
    if (hum) hum.voice.set(change, 0.05);
    else hum = { spell, voice: sound.loop(`spell-${spell}-hum`, { ...change, fadeIn: 0.1 }) };
  }

  function updateThings(list) {
    const seen = new Set();
    for (const { key, spell, kind, at, loud = 1, size = 1 } of list) {
      seen.add(key);
      const one = things.get(key);
      if (one) {
        one.voice.set({ at, loud, size });
        one.at = at;
      } else things.set(key, { spell, kind, at, voice: sound.loop(`spell-${spell}-${kind}`, { at, loud, size, fadeIn: 0.15 }) });
    }
    for (const [key, { voice, spell, kind, at }] of things) {
      if (seen.has(key)) continue;
      voice.stop(FADE[kind]);
      things.delete(key);
      if (END.includes(spell)) sound.play(`spell-${spell}-end`, { at });
    }
  }

  return {
    stop,
    // Something that happens once: 'cast' or 'hit'
    told(what, spell, at, size) {
      const name = `spell-${spell}-${what}`;
      if (what === 'hit') {
        if (sound.now - (lastHit.get(name) ?? -Infinity) < APART) return;
        lastHit.set(name, sound.now);
      }
      sound.play(name, { at, size });
    },
    // The sign failed, or the spell is not ready
    no() { sound.play('spell-no'); },
    hurt() {
      stopHum();
      isHurt = true;
    },
    // Once for each picture. at: the tip of the wand
    update(state) {
      if (state.isPaused) {
        heldSince = null;
        return stop();
      }
      updateHum(state);
      updateThings(state.spells.heardNow);
    },
  };
}
