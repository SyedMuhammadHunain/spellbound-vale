// The story so far: quests, secrets and the colours she has found. It is kept on this computer only.
const KEPT_AS = 'wizard-hands-story'; // the first name of the game: with another one, players would lose what they have

const isPlain = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const names = (value) => (Array.isArray(value) ? [...new Set(value.filter((name) => typeof name === 'string'))] : []);

// The good entries of an object, each made clean by check, which returns undefined for a bad one
function entries(value, check) {
  const good = {};
  for (const [name, own] of Object.entries(isPlain(value) ? value : {})) {
    const kept = name in Object.prototype ? undefined : check(own);
    if (kept !== undefined) good[name] = kept;
  }
  return good;
}

function clean(kept) {
  const { steps, have, followed, secrets, colors, raja, bosses } = isPlain(kept) ? kept : {};
  const count = (value, least) => (Number.isInteger(value) && value >= least && value < 1000 ? value : least);
  const beaten = entries(bosses, (boss) => (isPlain(boss) ? { lost: count(boss.lost, 0), beaten: boss.beaten === true, form: count(boss.form, 1) } : undefined));
  return {
    steps: entries(steps, (step) => (Number.isInteger(step) && step > 0 && step < 1000 ? step : undefined)), // how many steps of a quest are done
    have: entries(have, (list) => (names(list).length > 0 ? names(list) : undefined)), // what has happened, see quests.js
    followed: typeof followed === 'string' ? followed : null, // the quest whose way is shown
    secrets: names(secrets),
    colors: entries(colors, (color) => (typeof color === 'string' ? color : undefined)), // chosen for her things
    ...(isPlain(raja) && { raja: { lost: Number.isInteger(raja.lost) && raja.lost > 0 && raja.lost < 1000 ? raja.lost : 0, beaten: raja.beaten === true } }),
    ...(Object.keys(beaten).length > 0 && { bosses: beaten }), // of the regions, see quests.js
  };
}

// store: localStorage
export function createSave(store) {
  return {
    read() {
      try {
        return clean(JSON.parse(store.getItem(KEPT_AS)));
      } catch {
        return clean(null); // broken, or the browser keeps nothing: a new story
      }
    },
    write(story) {
      try {
        store.setItem(KEPT_AS, JSON.stringify(story));
      } catch {
        // then it holds until the page is closed
      }
    },
  };
}

const REWARDS_AS = 'wizard-hands-rewards';

// What she has won for good, such as the black flame. Kept on its own, so that the story cannot write over it.
export function createRewards(store) {
  let won = [];
  try {
    won = names(JSON.parse(store.getItem(REWARDS_AS)));
  } catch {
    // broken, or the browser keeps nothing
  }
  return {
    has: (name) => won.includes(name),
    // Returns whether it is new
    unlock(name) {
      if (won.includes(name)) return false;
      won = [...won, name];
      try {
        store.setItem(REWARDS_AS, JSON.stringify(won));
      } catch {
        // then it holds until the page is closed
      }
      return true;
    },
  };
}
