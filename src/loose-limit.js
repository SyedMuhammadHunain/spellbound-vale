// One limit for the broken pieces of trees and buildings: when too many lie about, the oldest that lie
// still crumble into dust. Without it a long fire makes the game stutter. Heal brings them back.
import { vanish } from './debris.js';

export const MOST_LOOSE = 120;
const RAISED_MOST = 160; // a region may ask for more, see SPEC-region-kit.md
const LOOK_EVERY = 0.15; // seconds
const LIES = 0.5; // so long it has been loose at least, or it has only just stopped at the top of its way
const FLIES = 1.5; // and so long one that still moves is left
const CRAMMED = 2; // times the limit: with so many, not even that is waited for, so a great collapse is thinned at once
const STILL = 0.6; // metres per second
const THROWN = 8; // faster than this it is in the middle of a blow or a throw
const PUFFS = 8; // of dust, at most, in one look

// onCrumble(point) is called for some of the pieces that go, so dust can rise there.
export function createLooseLimit(structures, { onCrumble = () => {} } = {}) {
  const since = new WeakMap(); // piece → when it was first seen loose
  let most = MOST_LOOSE;
  let time = 0;
  let untilLook = 0;

  // Creatures look after their own pieces, and there is a limit for fallen fruit already, see lying.js.
  const counts = (piece) => (piece.state === 'loose' || piece.state === 'resting') && piece.scale.x >= 0.01 && !piece.isFixed && !piece.passes;

  function look() {
    let count = 0;
    const lying = [];
    const flying = [];
    const young = []; // just come loose, or still very fast
    for (const structure of structures) {
      if (structure.foe || structure.kind === 'fruit') continue;
      for (const piece of structure.pieces) {
        if (!counts(piece)) {
          since.delete(piece);
          continue;
        }
        count += 1;
        if (!since.has(piece)) since.set(piece, time);
        const age = time - since.get(piece);
        const speed = piece.state === 'resting' ? 0 : piece.velocity.length();
        if (speed < STILL && age >= LIES) lying.push(piece);
        else if (age < LIES || speed >= THROWN) young.push(piece);
        else flying.push(piece);
      }
    }
    if (count <= most) return;
    const oldest = (list) => list.sort((a, b) => since.get(a) - since.get(b));
    oldest(flying);
    const waited = flying.filter((piece) => time - since.get(piece) >= FLIES);
    const gone = [...oldest(lying), ...waited].slice(0, count - most);
    let spare = count - gone.length - most * CRAMMED; // too many even so
    if (spare > 0) {
      const rest = [...flying.filter((piece) => !gone.includes(piece)), ...young];
      spare = Math.min(spare, rest.length);
      // Here and there all through it, so that no side of a falling house is suddenly missing.
      for (let i = 0; i < spare; i++) gone.push(rest[Math.floor((i * rest.length) / spare)]);
    }
    const step = Math.max(1, Math.ceil(gone.length / PUFFS));
    gone.forEach((piece, i) => {
      if (i % step === 0) onCrumble(piece.position);
      vanish(piece);
      since.delete(piece);
    });
  }

  return {
    get most() { return most; },
    set most(value) { most = Math.min(RAISED_MOST, value); },

    update(dt) {
      time += dt;
      if ((untilLook -= dt) > 0) return;
      untilLook = LOOK_EVERY;
      look();
    },
  };
}
