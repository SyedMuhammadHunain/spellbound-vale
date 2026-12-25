// Rolf, the charcoal burner. He sits in the hollow tree, walks behind her on the way when she has found him,
// waits at the last quiet place, and goes home when all is over. Nothing can hurt him. people-view.js draws him.
import { WAY } from './dark-places.js';
import { isDamaged } from './debris.js';
import { groundHeight, VILLAGES } from './ground.js';
import { SEAT } from './hollow-tree.js';

const BEHIND_HER = 6; // metres
const LOST = 24; // so far from the way, and he does not know where she went: he waits
const WALKS = 5; // metres a second
const RUNS = 8;
const FAR_BEHIND = 14; // then he runs
const UNSEEN = 45; // metres from her; so far away he may be somewhere else in a moment
const TURNS = 7;

export const ROLF_HOME = { x: VILLAGES.forest.x + 2.5, z: VILLAGES.forest.z + 6 };
// Out of the hollow tree, and along the way to the gate
const PATH = [SEAT, ...WAY.slice(1)];
const LONG = PATH.slice(1).map((b, i) => Math.hypot(b.x - PATH[i].x, b.z - PATH[i].z));
const WHOLE = LONG.reduce((a, b) => a + b);

function placeAt(far) {
  let rest = far;
  let i = 0;
  while (i < LONG.length - 1 && rest > LONG[i]) rest -= LONG[i++];
  const share = Math.min(1, rest / LONG[i]);
  const [a, b] = [PATH[i], PATH[i + 1]];
  return { x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share };
}
// How far along the way a place is, and how far beside it
function along({ x, z }) {
  let best = { far: 0, off: Infinity };
  let before = 0;
  LONG.forEach((long, i) => {
    const [a, b] = [PATH[i], PATH[i + 1]];
    const share = Math.min(1, Math.max(0, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (long * long)));
    const off = Math.hypot(a.x + (b.x - a.x) * share - x, a.z + (b.z - a.z) * share - z);
    if (off < best.off) best = { far: before + share * long, off };
    before += long;
  });
  return best;
}

export function rolfStage(quests) {
  if (quests.stateOf('dark') === 'done') return 'home';
  if (quests.doneOf('dark') < 2) return 'hollow';
  return quests.haveOf('flame').length < 3 ? 'follows' : 'waits';
}

// quests: see quests.js. people: see people.js. tree: the site of the hollow tree
export function createRolf({ quests, people, tree = {} }) {
  const person = people.join({
    id: 'rolf', isLed: true, x: 0, y: 0, z: 0, facing: 0, mode: 'work', does: 'stand',
    clip: 'idle', gesture: null, mood: 'calm', pace: 1, isTalking: false, see: null, point: null, isInside: false, shown: 0,
  });
  let stage = null;
  let far = 0; // along the way

  const put = ({ x, z }) => Object.assign(person, { x, z, y: groundHeight(x, z) });

  // A story that was kept begins where he would be by now.
  function begin() {
    const reached = Math.max(0, ...quests.haveOf('quiet').map(Number));
    far = stage === 'waits' ? WHOLE : stage === 'follows' && reached === 1 ? LONG[0] : stage === 'follows' && reached === 2 ? WHOLE : 0;
    put(stage === 'home' ? ROLF_HOME : placeAt(far));
    person.facing = stage === 'hollow' ? SEAT.turn : 0;
  }

  function turnTo(x, z, dt) {
    const wanted = Math.atan2(x - person.x, z - person.z);
    person.facing += Math.atan2(Math.sin(wanted - person.facing), Math.cos(wanted - person.facing)) * (1 - Math.exp(-dt * TURNS));
  }

  function walk(dt, goal) {
    const rest = goal - far;
    if (Math.abs(rest) < 0.1) return false;
    const speed = Math.abs(rest) > FAR_BEHIND ? RUNS : WALKS;
    far += Math.sign(rest) * Math.min(Math.abs(rest), speed * dt);
    const next = placeAt(far);
    turnTo(next.x, next.z, dt);
    put(next);
    Object.assign(person, { clip: speed === RUNS ? 'run' : 'walk', mood: 'calm', see: null });
    return true;
  }

  return {
    person,
    // isFighting: somewhere near is a fight
    update(dt, { feet, isFighting = false }) {
      const now = rolfStage(quests);
      const isAway = (place) => Math.hypot(place.x - feet.x, place.z - feet.z) > UNSEEN;
      // Home he goes when she does not see it; all else is as it is told.
      if (now !== stage && !(now === 'home' && stage !== null && !(isAway(person) && isAway(ROLF_HOME)))) {
        const before = stage;
        stage = now;
        if (before === null || now === 'home' || now === 'hollow') begin();
      }
      person.isInside = quests.stateOf('dark') === 'hidden'; // nobody has missed him yet
      if (person.mode === 'talk') {
        Object.assign(person, { clip: stage === 'hollow' ? 'sitTalk' : 'talk', gesture: null, mood: person.feels ?? 'calm', isTalking: true, see: { ...feet, y: feet.y + 1.5 } });
        if (stage !== 'hollow') turnTo(feet.x, feet.z, dt);
        return;
      }
      Object.assign(person, { mode: 'work', gesture: null, isTalking: false, pace: 1, mood: 'calm', see: null });
      if (stage === 'hollow') {
        const isBroken = tree.isAwake && isDamaged(tree.structure); // the stump he sat on may be gone
        Object.assign(person, { clip: isBroken ? 'crouch' : 'sit', mood: 'afraid' });
        return;
      }
      if (isFighting && stage !== 'home') {
        Object.assign(person, { clip: 'crouch', gesture: 'hold', mood: 'afraid' });
        return;
      }
      if (stage === 'follows') {
        const hers = along(feet);
        if (hers.off < LOST && walk(dt, Math.max(0, hers.far - BEHIND_HER))) return;
      }
      if (stage === 'waits' && walk(dt, WHOLE)) return;
      person.clip = 'idle';
      if (Math.hypot(feet.x - person.x, feet.z - person.z) > 12) return;
      person.see = { x: feet.x, y: feet.y + 1.5, z: feet.z };
      turnTo(feet.x, feet.z, dt);
    },
  };
}
