// The people: they work, walk, talk, go home in the evening and in the rain, look at her and her magic, and run away
// when it gets dangerous. They are never hurt: nothing here can do it. No graphics; people-view.js draws them.
import { isDamaged } from './debris.js';
import { groundHeight } from './ground.js';
import { smooth } from './noise.js';
import { AREAS, LIVES } from './people-lives.js';
import { createWays } from './people-ways.js';
import { looks } from './trees.js';

const NEAR = 130; // metres; further away nobody is moved
const TALKS = 2.9; // metres
const GREETS = 9;
const GREETS_AGAIN = 50; // seconds
const SEES_MAGIC = 45;
const AFRAID = 9; // metres beyond what a spell reaches
const RUNS_TO = [15, 27]; // metres from the danger
const WALKS = 1.25; // metres per second
const RUNS = 4.6;
const HIDES = 5; // seconds, at least
const ROOM = 0.78; // metres they leave her
const TURNS = 7;
const LEARNS = 45; // cells in each picture

// What somebody does at a place, for people-view.js
const DOES = {
  stand: { clip: 'idle' }, talk: { clip: 'talk', isTalking: true }, sell: { clip: 'talk', isTalking: true }, think: { clip: 'idle', gesture: 'think' },
  despair: { clip: 'idle', gesture: 'hold', mood: 'sad', up: 19 }, work: { clip: 'interact' }, knead: { clip: 'interact' },
  hammer: { clip: 'swing', pace: 0.8 }, chop: { clip: 'swing', pace: 0.65 }, sweep: { clip: 'idle', gesture: 'sweep' }, rake: { clip: 'idle', gesture: 'sweep' },
  carry: { clip: 'kneel' }, fix: { clip: 'kneel' }, gather: { clip: 'kneel', pace: 0.7 }, guard: { clip: 'torch', pace: 0.6 }, fish: { clip: 'idle', gesture: 'fish' }, sit: { clip: 'sit' },
};

// Before the door of a house
export function doorOf({ x, z, turn = 0, depth = 0, door = [0, depth / 2] }) {
  const long = Math.hypot(...door) || 1;
  const [dx, dz] = door.map((v) => v * (1 + 1.1 / long));
  return [x + dx * Math.cos(turn) + dz * Math.sin(turn), z - dx * Math.sin(turn) + dz * Math.cos(turn)];
}

// sites: all buildings and things. plants: trees and stones, which are walked around.
// needs(id): has this person something to say for a quest? luck(): from 0 to 1
export function createPeople({ sites, plants = [], needs = () => false, luck = Math.random }) {
  const trees = plants.map(({ x, z, look, reach = 0.5 }) => ({ x, z, thick: looks[look]?.isStone ? reach : 0.45 }));
  const ways = {};
  const waysOf = (area) => (ways[area] ??= createWays(AREAS[area], sites, trees));
  const learnt = new Set(); // areas all of whose cells are known
  const benches = sites.filter(({ kind }) => kind === 'bench');
  const houses = sites.filter(({ isBuilding }) => isBuilding);
  const nearestOf = (list, x, z) => list.reduce((best, site) => (Math.hypot(site.x - x, site.z - z) < Math.hypot(best.x - x, best.z - z) ? site : best));
  const isWhole = (site) => !(site.isAwake && isDamaged(site.structure));
  const asked = []; // people who wait for their way, see findWay

  const list = Object.entries(LIVES).map(([id, life]) => {
    const [x, z, see] = life.first ?? life.spots[0];
    return {
      id, area: life.area, x, z, y: groundHeight(x, z), facing: Math.atan2(see[0] - x, see[1] - z),
      home: nearestOf(houses, ...life.home), spot: 0, mode: 'arrive', left: 0, way: null, next: 'work', does: 'stand',
      clip: 'idle', gesture: null, mood: 'calm', pace: 1, isTalking: false, see: null, point: null,
      isInside: false, isHomeBroken: false, isNear: false, greeted: -99, shown: 0, untilLook: luck(),
    };
  });
  const by = Object.fromEntries(list.map((person) => [person.id, person]));
  let time = 0;
  let listened = null; // who is talking to her

  const spotsOf = ({ id }) => (needs(id) && LIVES[id].first ? [LIVES[id].first] : LIVES[id].spots);
  const spotOf = (person) => spotsOf(person)[person.spot % spotsOf(person).length];

  // They ask for a way, and get it a moment later: only one is looked for in each picture. Who is afraid comes first.
  function go(person, to, next) {
    Object.assign(person, { mode: next === 'hide' ? 'flee' : 'walk', to, next, way: null, does: 'walk' });
    if (asked.includes(person)) asked.splice(asked.indexOf(person), 1);
    if (next === 'hide') asked.unshift(person);
    else asked.push(person);
  }
  function findWay() {
    const person = asked.shift();
    if (!person) return;
    person.way = waysOf(person.area).find([person.x, person.z], person.to);
    if (!person.way && person.next === 'hide' && person.others.length > 0) {
      person.to = person.others.shift();
      asked.unshift(person);
    } else if (!person.way) person.mode = person.next === 'hide' ? 'hide' : 'arrive'; // then they stay where they are
    if (person.mode === 'hide') person.left = HIDES;
  }
  function toWork(person, isNext = true) {
    if (isNext) person.spot += 1;
    const [x, z] = spotOf(person);
    go(person, [x, z], 'arrive');
  }

  function flee(person, danger, reach) {
    if (person.isInside || danger.x === undefined) return;
    const safe = (x, z) => Math.hypot(x - danger.x, z - danger.z);
    if (person.mode === 'flee' && safe(...person.to) > reach + AFRAID) return; // on the way already
    const here = waysOf(person.area);
    const away = Math.atan2(person.x - danger.x, person.z - danger.z);
    const places = [];
    for (let i = 0; i < 18; i++) {
      const angle = away + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 11;
      const far = Math.max(reach + AFRAID + 1, RUNS_TO[0]) + (i % 3) * ((RUNS_TO[1] - RUNS_TO[0]) / 3);
      const [x, z] = [danger.x + Math.sin(angle) * far, danger.z + Math.cos(angle) * far];
      if (!here.isFree(x, z)) continue;
      places.push({ cost: Math.hypot(x - person.x, z - person.z) + i * 0.6, to: [x, z] });
    }
    places.sort((a, b) => a.cost - b.cost);
    Object.assign(person, { danger: { x: danger.x, y: danger.y ?? person.y + 1.3, z: danger.z }, greeted: time, others: places.slice(1, 6).map(({ to }) => to) });
    if (person.does === 'sit') standUp(person);
    if (places.length > 0) go(person, places[0].to, 'hide');
    else Object.assign(person, { mode: 'hide', left: HIDES });
  }
  function standUp(person) {
    const place = waysOf(person.area).nearest(person.x, person.z);
    if (place) [person.x, person.z] = place;
    person.does = 'stand';
  }

  function turnTo(person, x, z, dt) {
    const wanted = Math.atan2(x - person.x, z - person.z);
    const rest = Math.atan2(Math.sin(wanted - person.facing), Math.cos(wanted - person.facing));
    person.facing += rest * (1 - Math.exp(-dt * TURNS));
  }

  function walk(person, dt) {
    const isRunning = person.mode === 'flee';
    Object.assign(person, { clip: person.way ? (isRunning ? 'run' : 'walk') : 'idle', pace: isRunning ? 1.05 : 1, gesture: isRunning ? 'panic' : null, mood: isRunning ? 'afraid' : 'calm', isTalking: false });
    if (!person.way) return;
    let left = (isRunning ? RUNS : WALKS) * dt;
    while (left > 0 && person.way.length > 0) {
      const [x, z] = person.way[0];
      const far = Math.hypot(x - person.x, z - person.z);
      if (far > 0.05) turnTo(person, x, z, dt);
      if (far <= left) {
        [person.x, person.z] = [x, z];
        person.way.shift();
        left -= far;
      } else {
        person.x += ((x - person.x) / far) * left;
        person.z += ((z - person.z) / far) * left;
        left = 0;
      }
    }
    if (person.way.length > 0) return;
    person.way = null;
    person.mode = person.next;
    if (person.mode === 'hide') person.left = HIDES + luck() * 3;
  }

  function arrive(person) {
    const [x, z, see, does, seconds = 20] = spotOf(person);
    Object.assign(person, { mode: 'work', left: seconds * (0.7 + luck() * 0.6), looksAt: see, does, untilThere: null });
    if (does !== 'sit') return;
    const bench = nearestOf(benches, x, z);
    person.bench = bench;
    if (!isWhole(bench)) person.does = 'stand';
    else [person.x, person.z] = [bench.x + Math.sin(bench.turn) * 0.06, bench.z + Math.cos(bench.turn) * 0.06];
  }

  function work(person, dt, wantsHome) {
    if (person.does === 'sit' && !isWhole(person.bench)) standUp(person);
    const { up, ...does } = DOES[person.does];
    Object.assign(person, { pace: 1, gesture: null, mood: 'calm', isTalking: false }, does);
    const [x, z] = person.looksAt;
    person.see = up ? { x, y: person.y + up, z } : null;
    if (person.does === 'sit') person.facing = person.bench.turn;
    else turnTo(person, x, z, dt);
    if (wantsHome) {
      if (person.does === 'sit') standUp(person);
      go(person, doorOf(person.home), 'home');
      return;
    }
    if ((person.left -= dt) > 0) return;
    if (spotsOf(person).length === 1) person.left = 10;
    else {
      if (person.does === 'sit') standUp(person);
      toWork(person);
    }
  }

  // A look at her, a wave, and wonder at magic, on top of whatever they are doing
  function notice(person, feet, eyes) {
    const far = Math.hypot(feet.x - person.x, feet.z - person.z);
    if (far < GREETS) person.see = eyes;
    if (far < GREETS && person.mode === 'work' && time - person.greeted > GREETS_AGAIN) Object.assign(person, { greeted: time, shown: 2.3, shows: { gesture: 'wave', mood: 'happy' } });
    if (person.shown <= 0) return;
    Object.assign(person, person.shows);
    if (person.does !== 'sit' && person.mode === 'work') person.clip = 'idle';
  }

  function stepAside(person, feet) {
    const [dx, dz] = [person.x - feet.x, person.z - feet.z];
    const far = Math.hypot(dx, dz);
    if (far > ROOM || person.does === 'sit' || Math.abs(feet.y - person.y) > 2) return;
    const here = waysOf(person.area);
    const away = far > 0.01 ? Math.atan2(dx, dz) : person.facing;
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
      const [x, z] = [person.x + Math.sin(away + turn) * 0.09, person.z + Math.cos(away + turn) * 0.09];
      if (!here.isFree(x, z)) continue;
      [person.x, person.z] = [x, z];
      return;
    }
  }

  function lookAtHome(person) {
    const isBroken = !isWhole(person.home);
    if (isBroken === person.isHomeBroken) return;
    person.isHomeBroken = isBroken;
    if (isBroken && person.isInside) { // they come running out
      person.isInside = false;
      flee(person, person.home, 4);
    }
    if (!isBroken) Object.assign(person, { shown: 4.5, mended: time, shows: { gesture: 'cheer', mood: 'happy' } });
  }

  function live(person, dt, now) {
    const { feet, eyes = feet, night, rain, dangers = [] } = now;
    if ((person.untilLook -= dt) < 0) {
      person.untilLook = 0.5;
      lookAtHome(person);
    }
    for (const danger of dangers) if (Math.hypot(danger.x - person.x, danger.z - person.z) < danger.r + 5) flee(person, danger, danger.r);
    person.shown -= dt;
    const isLate = (night && !LIVES[person.id].isAwake) || (rain && !LIVES[person.id].isAwake);
    const wantsHome = isLate && !needs(person.id) && !person.isHomeBroken;
    if (person.isInside) {
      if (!wantsHome) {
        person.isInside = false;
        toWork(person);
      }
      return;
    }
    person.see = null;
    if (person.mode === 'talk') {
      const isSitting = person.does === 'sit' && isWhole(person.bench);
      Object.assign(person, { clip: isSitting ? 'sitTalk' : 'talk', gesture: null, mood: person.feels ?? 'calm', isTalking: person.speaks ?? true, pace: 1, see: eyes });
      if (person.point) Object.assign(person, { gesture: 'point', see: { x: person.x + person.point.x * 50, y: person.y + 1.6 + person.point.y * 50, z: person.z + person.point.z * 50 } });
      if (!isSitting) turnTo(person, feet.x, feet.z, dt);
    } else if (person.mode === 'walk' || person.mode === 'flee') {
      if (person.mode === 'walk' && person.next === 'home' && !wantsHome) toWork(person);
      walk(person, dt);
    } else if (person.mode === 'arrive') arrive(person);
    else if (person.mode === 'home') person.isInside = true;
    else if (person.mode === 'hide') {
      Object.assign(person, { clip: 'crouch', gesture: 'hold', mood: 'afraid', pace: 1, see: person.danger, isTalking: false });
      if ((person.left -= dt) < 0) toWork(person, false);
    } else work(person, dt, wantsHome);
    if (person.mode === 'work' || person.mode === 'walk') notice(person, feet, eyes);
    if (person.isHomeBroken && person.mode === 'work' && person.shown <= 0 && person.does !== 'despair') Object.assign(person, { mood: 'sad', gesture: person.gesture ?? 'think' });
    stepAside(person, feet);
    const high = groundHeight(person.x, person.z);
    person.y += (high - person.y) * Math.min(1, dt * 12);
    if (Math.abs(high - person.y) > 0.25) person.y = high;
  }

  return {
    list, by,
    // Somebody who is led from outside, see rolf.js: drawn and talked to like the others, moved by nobody here.
    join(person) {
      list.push(person);
      by[person.id] = person;
      return person;
    },

    // Somebody who joined has gone again, see region-loader.js
    leave(id) {
      if (listened?.id === id) listened = null;
      if (by[id]) list.splice(list.indexOf(by[id]), 1);
      delete by[id];
    },

    // now: { feet, eyes, night, rain, dangers: [{ x, z, r }], isEverywhere: moves all, for tests }
    update(dt, now) {
      time += dt;
      const unknown = Object.keys(AREAS).find((area) => !learnt.has(area) && Math.hypot(AREAS[area].x - now.feet.x, AREAS[area].z - now.feet.z) < NEAR + AREAS[area].r);
      if (unknown && waysOf(unknown).learn(LEARNS)) learnt.add(unknown);
      findWay();
      for (const person of list) {
        person.isNear = now.isEverywhere || Math.hypot(person.x - now.feet.x, person.z - now.feet.z) < NEAR;
        if (person.isNear && !person.isLed) live(person, dt, now);
      }
    },

    // Magic at a place: who is close to it runs, the others look and wonder.
    scare(point, radius) {
      for (const person of list) {
        if (!person.isNear || person.isInside || person.isLed) continue;
        const far = Math.hypot(point.x - person.x, point.z - person.z);
        if (far < radius + AFRAID) {
          if (person.mode === 'talk') this.listen(null);
          flee(person, point, radius);
        } else this.wonder(point, person);
      }
    },
    wonder(point, only = null) {
      for (const person of only ? [only] : list) {
        const far = Math.hypot(point.x - person.x, point.z - person.z);
        if (!person.isNear || person.isLed || far > SEES_MAGIC || person.mode !== 'work' || person.shown > 0) continue;
        Object.assign(person, { shown: 1.8 + smooth(luck()) * 1.6, shows: { gesture: person.id.length % 2 ? 'cheer' : 'think', mood: 'happy', see: { x: point.x, y: point.y, z: point.z } } });
      }
    },

    // Who she can talk to here, or null
    near(feet) {
      let [best, nearest] = [null, TALKS];
      for (const person of list) {
        const far = Math.hypot(person.x - feet.x, person.z - feet.z);
        if (person.isInside || ['flee', 'hide'].includes(person.mode) || far > nearest || Math.abs((feet.y ?? person.y) - person.y) > 2.5) continue;
        [best, nearest] = [person, far];
      }
      return best;
    },
    // From now on this person stands still and talks to her; null: it is over.
    listen(id) {
      if (listened && listened.id !== id && listened.mode === 'talk') {
        Object.assign(listened, { mode: listened.looksAt ? 'work' : 'arrive', left: 6, point: null, feels: null });
        if (listened.does === 'walk' && !listened.isLed) toWork(listened, false); // was on the way somewhere
      }
      listened = id ? by[id] : null;
      if (!listened) return;
      if (asked.includes(listened)) asked.splice(asked.indexOf(listened), 1);
      Object.assign(listened, { mode: 'talk', way: null, shown: 0, greeted: time });
    },
    get talking() { return listened?.mode === 'talk' ? listened : null; },
    // Has she mended this person's home a short while ago?
    isThankful: ({ mended = -999 }) => time - mended < 90,
  };
}
