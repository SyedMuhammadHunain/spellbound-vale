// What happens in the great forest for the sixth quest: the purple flames, the gate, the fight at the third flame,
// the place where she stands up again, and the lanterns that the town lights for her. No graphics.
import * as THREE from 'three';
import { setLifted } from './dark-forest.js';
import { FLAMES, HALL, QUIET } from './dark-places.js';
import { groundHeight } from './ground.js';
import { createPurpleFlames } from './purple-flames.js';
import { STORY } from './story.js';
import { TOWN } from './town.js';

const TOUCHES = 3.6; // metres; so near she can reach into the third flame
const REACHED = 7; // metres; so near a quiet place counts
const KINDS = ['wolf', 'ghost', 'knight']; // that the third flame calls
const LIFTS = 9; // seconds until the forest is light again, once the Raja is beaten

const spotOf = ({ x, z }) => new THREE.Vector3(x, groundHeight(x, z), z);
// Where the golden light stands for a flame, asked in every picture, so worked out once
const FLAME_SPOTS = Object.fromEntries(Object.entries(FLAMES).map(([id, place]) => [id, spotOf(place)]));

// say(words, seconds). meet: see combat.js. openGate(isAtOnce), closeGate(): the castle. lanterns: see sky-lanterns.js
export function createDarkStory({ quests, say, meet, isFighting, isFrozenAt, openGate, closeGate, lanterns }) {
  const isOut = (id) => quests.haveOf('flame').includes(id);
  const canPut = () => quests.stateOf('dark') !== 'hidden';
  const flames = createPurpleFlames({
    isOut, canPut, isFighting,
    onOut(id) {
      say(STORY.out[id], 4);
      quests.happened('flame', id);
    },
    onWrong: (kind) => say(STORY.flame[kind], 4),
  });
  let isOpen = false;
  let wasNight = false; // since it was all over

  function keepGate(isAtOnce = false) {
    const wants = flames.list.every(({ id }) => isOut(id));
    if (wants === isOpen) return;
    isOpen = wants;
    if (!wants) return closeGate();
    openGate(isAtOnce);
    if (!isAtOnce) say(STORY.gate, 5);
  }
  quests.listen(() => keepGate());
  keepGate(true);

  const isFree = () => quests.haveOf('raja').length > 0;
  let light = isFree() ? 1 : 0; // how far the darkness has gone from the forest
  setLifted(light);

  // The last of the quiet places that she has reached, or where she is
  function quiet(feet) {
    const reached = quests.haveOf('quiet').map(Number);
    return spotOf(reached.length > 0 ? QUIET[Math.max(...reached)] : feet);
  }

  const { x, z, r } = FLAMES.fight;
  let here = { x: 0, z: 0 }; // her feet
  const flame = {
    isNear(feet) {
      here = feet;
      return canPut() && !isOut('fight') && !isFighting() && Math.hypot(feet.x - x, feet.z - z) < TOUCHES && Math.abs(feet.y - FLAME_SPOTS.fight.y) < 3;
    },
    words: STORY.touch,
    use() {
      meet({
        place: { middle: spotOf(FLAMES.fight), radius: r, stones: [{ x, z, r: 0.9 }], endsAt: r + 12, endsAbove: 18, tidy() {} },
        kinds: KINDS,
        from: quiet(here),
        onWon() {
          say(STORY.out.fight, 4);
          quests.happened('flame', 'fight');
        },
      });
    },
  };

  function feast(isNight) {
    const isOwed = quests.stateOf('dark') === 'done' && quests.haveOf('feast').length === 0;
    lanterns.feast = isOwed && isNight ? TOWN : null;
    if (!isOwed) wasNight = false;
    else if (isNight) wasNight = true;
    else if (wasNight) quests.happened('feast');
  }

  return {
    flames, flame, isOut,
    get quiet() { return quiet(here); },

    // Where the golden light stands for what only this part knows, or null
    placeOf(event, feet) {
      if (event === 'raja') return HALL.doors;
      return event === 'flame' ? FLAME_SPOTS[flames.nearest(feet)?.id] ?? null : null;
    },

    update(dt, { feet, storm, isNight }) {
      here = feet;
      flames.update(dt, { storm, isFrozenAt });
      if (canPut()) QUIET.forEach((place, i) => { if (Math.hypot(place.x - feet.x, place.z - feet.z) < REACHED) quests.happened('quiet', String(i)); });
      feast(isNight);
      light = isFree() ? Math.min(1, light + dt / LIFTS) : 0;
      setLifted(light);
    },
  };
}
