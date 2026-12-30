// What breaking, falling, fire, ice and healing sound like, and when. The sounds are in sounds/breaking.js.
// physics.js tells what breaks, falls and strikes; debris.js what begins to burn, freezes, bursts and goes home.
// What happens in one short moment is gathered by place and matter, and only the few that count are played.
import { creatureShapes } from './creature-forms.js';
import { onTold } from './debris.js';
import { groundHeight } from './ground.js';
import SOUNDS from './sounds/breaking.js';
import { MATTERS } from './surface.js';

export const KINDS = ['stone', 'plaster', 'wood', 'tiles', 'glass', 'ice', 'leaves', 'crops', 'cloth', 'metal'];
// Each matter of surface.js. null: it does not say, the piece itself does.
export const OF_MATTER = {
  plain: null, wood: 'wood', stone: 'stone', plaster: 'plaster', tiles: 'tiles', bark: 'wood', rock: 'stone', round: 'wood', mossy: 'stone',
};
const IRON = ['4a4f57', '3f434c']; // there is no matter for metal, only its colour
const CLOTH = ['cloth', 'curtain', 'flag'];

export function kindOf(piece) {
  if (piece.frozen > 0) return 'ice';
  if (piece.shape === 'pane' || piece.shape === 'room') return 'glass';
  if (piece.leaf) return 'leaves';
  if (piece.shape === 'fruit' || piece.shape.startsWith('crop-')) return 'crops';
  if (CLOTH.includes(piece.lives?.part) || piece.waves > 0) return 'cloth';
  const known = OF_MATTER[MATTERS[Math.floor(piece.matter)]];
  if (known) return known;
  if (IRON.includes(piece.home.color.getHexString())) return 'metal';
  if (piece.dry) return 'crops'; // plants and hay
  return piece.burns ? 'wood' : 'stone';
}

const volumeOf = ({ scale: { x, y, z } }) => x * y * z;
export const sizeOf = (volume) => Math.min(4, Math.max(0.35, 1.3 * Math.cbrt(volume)));

const KNOCK = 1.2; // metres a second lost at once: a strike
const PLACE = 10; // metres: what happens within one of these squares is one sound
const FIRE_PLACE = 9;
const MOMENT = 0.08; // seconds that are gathered
const MOST = { break: 3, strike: 2, ring: 1 }; // sounds of one moment
const AGAIN = { break: 0.1, strike: 0.12, ring: 0.3 }; // seconds until the same matter is heard again
const BUSY = 10; // so many still sounding: no more strikes
const MANY = 25; // pieces in one moment: a heap comes down
const FIRES = 4; // crackling places at once
const BIG = 6; // cubic metres: what falls in one and is so large rumbles
const HEAP = 40; // pieces of one thing that come loose together, over this height, fall like a tower too
const TALL = 5; // metres
const SOON = 0.6; // seconds in which they count as together
const ONCE = 6; // seconds after a heap has landed in which the same thing does not begin again
const RUMBLES = 2; // at once
const LOOK = 0.2; // seconds between two looks at what burns

export function createBreakingSounds({ sound, field = () => [] }) {
  const gathered = new Map(); // 'break wood 3 -2' → what happened there
  const last = new Map(); // when something was last heard
  const fires = new Map(); // burning piece → how long it still burned at the last look
  const crackling = new Map(); // place → loop
  const falls = new Map(); // part, or heap → what is known about it
  const loosened = new WeakMap(); // structure → what has just come loose of it
  let voices = [];
  let lastFlush = -Infinity;
  let lastNow = sound.now;
  let stood = 0; // seconds that the world has stood still in all, while the book was open
  const clock = () => sound.now - stood; // for what falls
  let lastLook = -Infinity;
  let scrape = null; // { voice, until }
  let isAsked = false; // for the recordings

  const isCreature = (piece) => piece.shape in creatureShapes; // creatures have sounds of their own
  const due = (key, apart) => {
    if (sound.now - (last.get(key) ?? -Infinity) < apart) return false;
    last.set(key, sound.now);
    return true;
  };
  const play = (name, options) => {
    const voice = sound.play(name, options);
    if (voice) voices.push(voice);
  };

  function gather(action, kind, piece, speed = 0, volume = volumeOf(piece)) {
    const { x, y, z } = piece.position;
    const key = `${action} ${kind} ${Math.floor(x / PLACE)} ${Math.floor(z / PLACE)}`;
    let one = gathered.get(key);
    if (!one) gathered.set(key, one = { action, kind, count: 0, volume: 0, speed: 0, x: 0, y: 0, z: 0 });
    one.count++;
    one.volume += volume;
    one.speed = Math.max(one.speed, speed);
    one.x += x;
    one.y += y;
    one.z += z;
  }

  const middle = ({ x, y, z, count }) => ({ x: x / count, y: y / count, z: z / count });
  const weight = ({ volume, speed }) => Math.sqrt(volume) * (0.3 + speed / 8);

  function flush() {
    if (gathered.size === 0 || sound.now - lastFlush < MOMENT) return;
    lastFlush = sound.now;
    voices = voices.filter((voice) => voice.isOn);
    const all = [...gathered.values()].sort((a, b) => weight(b) - weight(a));
    gathered.clear();
    const played = { break: 0, strike: 0, ring: 0, home: 0 };
    const heap = { count: 0, volume: 0, x: 0, y: 0, z: 0 };
    for (const one of all) {
      const { action, kind, count, volume, speed } = one;
      if (action === 'home') {
        const at = middle(one);
        if (played.home < 2 && due(`home ${Math.floor(at.x / PLACE)} ${Math.floor(at.z / PLACE)}`, 1.5)) {
          play('heal-gather', { at, size: sizeOf(volume) });
          played.home++;
        }
        continue;
      }
      if (action !== 'ring') for (const key of Object.keys(heap)) heap[key] += one[key];
      if (played[action] >= MOST[action] || (action === 'strike' && voices.length >= BUSY) || !due(`${action} ${kind}`, AGAIN[action])) continue;
      played[action]++;
      const loud = action === 'strike' ? Math.min(1, Math.max(0.2, speed / 9)) : Math.min(1, 0.6 + count / 20);
      play(action === 'ring' ? 'ice-ring' : `${kind}-${action}`, { at: middle(one), size: sizeOf(volume), loud });
    }
    if (heap.count >= MANY && due('heap', 0.6)) play('rubble-pile', { at: middle(heap), size: sizeOf(heap.volume / 4) });
  }

  function scraping(piece) {
    const at = piece.position;
    if (!scrape) scrape = { voice: sound.loop('scrape', { at, size: sizeOf(volumeOf(piece)), fadeIn: 0.1 }) };
    else scrape.voice.set({ at });
    scrape.until = sound.now + 0.35;
  }

  // Where a part is: the middle of a few of its pieces
  function placeOf({ pieces }) {
    const at = { x: 0, y: 0, z: 0 };
    const step = Math.ceil(pieces.length / 10);
    let count = 0;
    for (let i = 0; i < pieces.length; i += step, count++) for (const axis of ['x', 'y', 'z']) at[axis] += pieces[i].position[axis];
    for (const axis of ['x', 'y', 'z']) at[axis] /= count;
    return at;
  }

  function lands(part, fall) {
    if (fall.isHeap) part.over = clock();
    fall.voice?.stop(1.2);
    falls.delete(part);
    play(fall.isTree ? 'tree-thud' : 'tower-crash', { at: placeOf(part), size: fall.size });
  }

  // A wide tower does not tip as one: it folds into many loose pieces, see slash.js
  function loose(piece, structure) {
    let heap = loosened.get(structure);
    const isOver = heap?.over !== undefined && clock() - heap.over < ONCE;
    if (isOver) return;
    if (!heap || (!falls.has(heap) && (heap.over !== undefined || clock() - heap.since > SOON))) {
      loosened.set(structure, heap = { pieces: [], since: clock(), low: Infinity, high: -Infinity, volume: 0 });
    }
    heap.pieces.push(piece);
    heap.volume += volumeOf(piece);
    heap.low = Math.min(heap.low, piece.position.y);
    heap.high = Math.max(heap.high, piece.position.y);
    if (falls.has(heap) || heap.pieces.length < HEAP || heap.high - heap.low < TALL) return;
    const size = sizeOf(heap.volume / 4);
    const voice = rumble(heap, size, 0.5);
    if (voice) falls.set(heap, { isHeap: true, size, born: clock(), voice });
  }

  function rumble(part, size, loud) {
    if ([...falls.values()].filter((fall) => fall.voice).length >= RUMBLES) return null;
    return sound.loop('tower-rumble', { at: placeOf(part), size, loud, fadeIn: 0.3 });
  }

  function updateHeap(heap, fall) {
    const step = Math.ceil(heap.pieces.length / 30);
    let count = 0;
    let fast = 0;
    let taken = 0;
    for (let i = 0; i < heap.pieces.length; i += step, count++) {
      const piece = heap.pieces[i];
      if (piece.state === 'returning' || piece.state === 'gone' || piece.state === 'swallowed') taken++;
      else if (piece.state === 'loose' && piece.velocity.length() > 2.5) fast++;
    }
    if (taken > count / 2) { // magic has it, nothing lands
      heap.over = clock();
      fall.voice.stop(0.4);
      return falls.delete(heap);
    }
    fall.voice.set({ at: placeOf(heap), loud: Math.min(1, 0.4 + fast / count) }, 0.2);
    if (clock() - fall.born > 0.6 && (fast < count / 4 || clock() - fall.born > 8)) lands(heap, fall);
  }

  function updateFalls() {
    for (const [part, fall] of falls) {
      if (fall.isHeap) {
        updateHeap(part, fall);
        continue;
      }
      const { pieces } = part;
      if (!pieces.some((p) => p.state === 'joined' && p.part === part)) {
        if (pieces.some((p) => p.state === 'returning' || p.state === 'gone' || p.state === 'swallowed')) { // magic has it, nothing lands
          fall.voice?.stop(0.4);
          falls.delete(part);
        } else lands(part, fall);
        continue;
      }
      const speed = part.velocity.length() + 4 * (part.spin?.length() ?? 0);
      if (speed > 1) fall.moved = clock();
      fall.voice?.set({ at: placeOf(part), loud: Math.min(1, 0.3 + speed / 12) }, 0.2);
      // It may come to rest in one piece
      if (fall.moved !== null && clock() - fall.moved > 0.8) lands(part, fall);
      else if (clock() - fall.born > 15) {
        fall.voice?.stop(1);
        falls.delete(part);
      }
    }
  }

  function updateFires(rain) {
    if (sound.now - lastLook < LOOK) return;
    lastLook = sound.now;
    const places = new Map();
    const hissed = new Set();
    const keyOf = ({ x, z }) => `${Math.floor(x / FIRE_PLACE)} ${Math.floor(z / FIRE_PLACE)}`;
    const add = ({ x, y, z }) => {
      const key = keyOf({ x, z });
      let one = places.get(key);
      if (!one) places.set(key, one = { key, count: 0, x: 0, y: 0, z: 0 });
      one.count++;
      one.x += x;
      one.y += y;
      one.z += z;
    };
    const hiss = (at) => {
      const key = keyOf(at);
      if (hissed.size < 3 && !hissed.has(key) && due(`hiss ${key}`, 0.5)) play('fire-hiss', { at: { x: at.x, y: at.y, z: at.z } });
      hissed.add(key);
    };
    for (const [piece, before] of fires) {
      const isTaken = piece.state === 'returning' || piece.state === 'gone' || piece.state === 'swallowed';
      if (!isTaken && piece.burning > 0.002) {
        fires.set(piece, piece.burning);
        add(piece.position);
        continue;
      }
      // Water and ice take much at once; what burns out has little left
      if (!isTaken && before > 0.75) hiss(piece.position);
      else if (!isTaken && rain > 0.3) hiss(piece.position);
      fires.delete(piece);
    }
    for (const { x, z } of field()) add({ x, y: groundHeight(x, z), z });

    const worth = (one) => one.count + (crackling.has(one.key) ? 5 : 0);
    const heard = [...places.values()].sort((a, b) => worth(b) - worth(a)).slice(0, FIRES);
    for (const one of heard) {
      const change = { at: middle(one), loud: 0.35 + 0.65 * Math.min(1, one.count / 20), size: Math.min(3, 0.6 + Math.sqrt(one.count) / 4) };
      const loop = crackling.get(one.key);
      if (loop) loop.set(change, 0.3);
      else crackling.set(one.key, sound.loop('fire-crackle', { ...change, fadeIn: 0.4 }));
    }
    for (const [key, loop] of crackling) {
      if (heard.some((one) => one.key === key)) continue;
      loop.stop(0.8);
      crackling.delete(key);
    }
  }

  onTold((what, piece) => {
    if (isCreature(piece) && what !== 'burns') return;
    if (what === 'burns') fires.set(piece, piece.burning);
    else if (what === 'freezes') gather('ring', 'ice', piece);
    else if (what === 'shatters') gather('break', 'ice', piece);
    else gather('home', 'any', piece);
  });

  return {
    // Spread into the options of createPhysics
    physics: {
      onBreak(piece, structure) {
        if (structure?.foe || isCreature(piece)) return;
        gather('break', kindOf(piece), piece);
        if (structure && !piece.leaf) loose(piece, structure);
      },
      // change: how much speed it lost at once. part: it is one of many that move as one
      onStrike(piece, change, part) {
        if (isCreature(piece)) return;
        const volume = part ? Math.min(30, part.pieces.length * volumeOf(piece)) : volumeOf(piece);
        const { x, y, z } = part ? part.velocity : piece.velocity;
        if (change < 1.6 && volume > 0.12 && Math.hypot(x, z) > 0.8 && Math.abs(y) < 0.6) scraping(piece);
        else if (change >= KNOCK) gather('strike', kindOf(piece), piece, change, volume);
      },
      onFall(part) {
        const { pieces, direction } = part;
        if (isCreature(pieces[0])) return;
        const isTree = pieces.some((p) => p.leaf);
        const volume = pieces.reduce((sum, p) => sum + volumeOf(p), 0);
        if (!isTree && volume < BIG) return;
        const fall = { isTree, size: sizeOf(volume / 4), born: clock(), moved: null, voice: null };
        falls.set(part, fall);
        if (!direction) return; // it is thrown, nothing leans
        const at = placeOf(part);
        if (isTree) play('tree-creak', { at, size: fall.size });
        else fall.voice = rumble(part, fall.size, 0.3);
      },
      onForget(pieces) {
        for (const piece of pieces) fires.delete(piece);
        const taken = new Set(pieces);
        for (const [part, fall] of falls) {
          if (!taken.has(part.pieces[0])) continue;
          fall.voice?.stop(0.4);
          falls.delete(part);
        }
      },
    },

    // Once for each picture. isPlaying: the game has begun; in the menu before it nothing is fetched
    update({ rain = 0, isPaused = false, isPlaying = true } = {}) {
      if (isPaused) stood += sound.now - lastNow;
      lastNow = sound.now;
      if (!isAsked && isPlaying && sound.now) { // before the first tower falls, or it falls in silence
        isAsked = true;
        sound.load?.(Object.keys(SOUNDS));
      }
      flush();
      if (!isPaused) updateFalls();
      updateFires(rain);
      if (scrape && sound.now > scrape.until) {
        scrape.voice.stop(0.2);
        scrape = null;
      }
    },
  };
}
