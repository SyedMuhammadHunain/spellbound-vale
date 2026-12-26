// What the player has chosen. It is kept on this computer only, and nothing else is.
const KEPT_AS = 'wizard-hands';

const oneOf = (...choices) => (value) => (choices.includes(value) ? value : undefined);
const between = (least, most) => (value) => (Number.isFinite(value) ? Math.min(most, Math.max(least, value)) : undefined);

// Each returns a value that is allowed, or undefined.
const ALLOWED = {
  graphics: oneOf('low', 'medium', 'high'),
  mouse: between(0, 100),
  camera: oneOf(true, false),
  view: oneOf('eyes', 'behind'),
  calm: oneOf(true, false),
  guide: oneOf(true, false),
  sound: oneOf(true, false),
  music: between(0, 100),
  sounds: between(0, 100),
  voices: between(0, 100),
};
export const NORMAL = { graphics: 'high', mouse: 50, camera: false, view: 'eyes', calm: false, guide: true, sound: true, music: 60, sounds: 80, voices: 70 };

// How much quicker than normal the view turns; the middle of the slider is 1.
export const lookSpeed = (mouse) => 4 ** ((mouse - 50) / 50);

function read(store) {
  try {
    const kept = JSON.parse(store.getItem(KEPT_AS));
    return typeof kept === 'object' && kept !== null ? kept : {};
  } catch {
    return {}; // broken, or the browser keeps nothing
  }
}

// store: localStorage. wishes: what this computer asks for as long as nothing is chosen.
export function createSettings(store, wishes = {}) {
  const normal = { ...NORMAL, ...wishes };
  const kept = {};
  for (const [name, value] of Object.entries(read(store))) {
    const allowed = Object.hasOwn(ALLOWED, name) ? ALLOWED[name](value) : undefined;
    if (allowed !== undefined) kept[name] = allowed;
  }
  const values = { ...normal, ...kept };
  const listeners = [];

  function save() {
    try {
      store.setItem(KEPT_AS, JSON.stringify(kept));
    } catch {
      // then it holds until the page is closed
    }
  }
  function change(name, value) {
    if (values[name] === value) return;
    values[name] = value;
    for (const listener of listeners) listener(name, value);
  }

  return {
    get: (name) => values[name],
    // isKept: false holds only until the page is closed.
    set(name, wanted, isKept = true) {
      const value = ALLOWED[name](wanted);
      if (value === undefined) return;
      if (isKept) {
        kept[name] = value;
        save();
      }
      change(name, value);
    },
    reset() {
      for (const name of Object.keys(kept)) delete kept[name];
      save();
      for (const [name, value] of Object.entries(normal)) change(name, value);
    },
    // listener(name, value) is called for every change.
    listen(listener) { listeners.push(listener); },
  };
}
