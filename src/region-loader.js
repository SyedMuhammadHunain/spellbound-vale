// Regions come and go: the content of a region is loaded when she is within 150 m of its edge, built in small steps
// over several pictures, and put away beyond 220 m (never during a fight in it). At most 2 are here at a time.
// The data of a region is described in region-list.js. Its content file, loaded by content() or always(), is:
//
//   export function* build(kit) {          // may also be a plain or an async function. A generator may `yield` between
//     kit.sites(houses); yield;            // parts (one part in each picture), and `const x = yield aPromise` waits.
//     const file = yield fetch('/models/x.bin').then((r) => r.arrayBuffer());
//     const beacon = kit.add(new THREE.Mesh(geometry, material));
//     return {                             // everything here may be left out
//       update(dt, now) {},                // dt: the world's; now: { feet, velocity, isPlaying, camera, night, rain, realDt }
//       hear(point, radius, isBlast, spell) {},   // her magic strikes here. isBlast: an explosion, which pushes.
//                                            // spell: 'slash' or 'telekinesis' for these two, else not given
//       placeOf(event, feet) {},           // where the golden light stands for a quest event or boss: { x, z, y? } or null
//       things: [{ isNear(feet), use(), words }], // what the key E works on
//       dispose() {},                      // only what the kit cannot know of; all that the kit gave is taken back by it
//     };
//   }
//
// kit holds
//   region                   the data of region-list.js
//   add(object3d) → it       puts it in the world. Removed, and its geometry and own materials disposed, when the region goes
//   sites(list)              sleeping buildings and things, as in sleepers.js: { x, y, z, reach, height, isBuilding, create() }
//                            where create() gives { kind, center, pieces, site } (see villages.js). Drawn by the kit,
//                            woken by magic and by her. A site with motion (see motion.js) moves. At most 200
//   plants(list)             trees and stones: plantedTree(look, x, z, i, j) of forest.js. Drawn by the kit
//   structure(s) → s         something awake that spells and physics meet at once, e.g. { kind, center, pieces, site, foe }
//   person(fields) → person  somebody to talk to, led by the content (see rolf.js): give id (as in people of the region),
//                            x, y, z, facing, clip. people-view.js draws them with people.<id>.look, if there is one
//   floor({ x, z, r, y }) → remove   a floor in the air, besides those of the region data
//   structures               all that is awake (to read, or for groups of creatures)
//   world, effects, combat, fight, player, camera, quests, people, day, scenes    the parts of the game, see main.js
//   say(text, seconds), clock() (seconds; stands still when the book is open), isCalm(), isTalking()
//   forget(structure), unlock(name), wand() (where her spells start), girl()
//   regions                  { load(id) → promise, release(id), isHere(id) }: for a place one is carried to: load it
//                            by name, move her when the promise is kept, and release it when she is gone again
// Creatures and bosses are made from the content with combat.meet and the files of the kit for them.
import * as THREE from 'three';
import { updateMotion } from './motion.js';
import { FLOORS } from './ground.js';
import { createPaint } from './paint.js';
import { REGIONS } from './region-list.js';
import { createSiteView } from './region-view.js';
import { createForestView } from './forest-view.js';
import { createVillageView } from './village-view.js';

export const COMES_AT = 150; // metres from the edge
export const GOES_AT = 220;
export const MOST_HERE = 2;
const NEAR_FIGHT = 60; // metres from the edge; a fight so near is one in the region
const BUDGET = [4, 14]; // milliseconds of building in one picture; the second when she is nearly there
const HURRY = 50; // metres from the edge
const AIR = { soft: 60, tint: '#ffffff', amount: 0.35, haze: 1, power: 1 };
const TINTED = ['light', 'above', 'below', 'low', 'middle', 'high', 'cloud'];

const brightness = ({ r, g, b }) => 0.3 * r + 0.55 * g + 0.15 * b;

// kit: what every content gets besides what is made here for it. keep: materials that are shared and never disposed.
// compile(group): prepares its shaders, returns a promise. isFighting(): a fight is on. dropPerson(id): stop drawing them.
export function createRegionLoader({ regions = REGIONS, scene, sleepers, structures, people, materials, forestMaterials, kit: shared = {}, keep = [], compile = () => null, isFighting = () => false, dropPerson = () => {}, forget = () => {} }) {
  const records = regions.flatMap((region) => [
    ...(region.content ? [{ region, load: region.content, isAlways: false }] : []),
    ...(region.always ? [{ region, load: region.always, isAlways: true }] : []),
  ]).map((record) => ({ ...record, state: 'away', own: null, held: false, waiting: [] }));
  const kept = new Set([materials, forestMaterials].flatMap((set) => Object.values(set ?? {})).flatMap((m) => [m, m?.shadow]).concat(keep));
  const feet = new THREE.Vector3(1e9, 0, 0);
  const tone = new THREE.Color();

  for (const region of regions) if (region.far) scene.add(region.far({ createPaint }));

  const distanceTo = ({ region }) => Math.hypot(region.x - feet.x, region.z - feet.z) - region.r;
  const recordOf = (id) => records.find((record) => record.region.id === id && !record.isAlways);

  function kitFor(record) {
    const own = record.own;
    return {
      ...shared,
      region: record.region,
      structures, people,
      add(object) { own.group.add(object); return object; },
      sites(list) { own.sites.push(...list); },
      plants(list) { own.plants.push(...list); },
      structure(structure) {
        structures.push(structure);
        own.structures.push(structure);
        return structure;
      },
      person(fields) {
        const person = people.join({ isLed: true, x: 0, y: 0, z: 0, facing: 0, mode: 'work', does: 'stand', clip: 'idle', gesture: null, mood: 'calm', pace: 1, isTalking: false, see: null, point: null, isInside: false, shown: 0, ...fields });
        own.people.push(person.id);
        return person;
      },
      floor(floor) {
        FLOORS.add(floor);
        own.floors.add(floor);
        return () => FLOORS.delete(floor);
      },
      regions: { load, release, isHere },
    };
  }

  function start(record) {
    record.state = 'coming';
    const own = record.own = { group: new THREE.Group(), sites: [], plants: [], structures: [], people: [], floors: new Set(), views: [], moving: [], content: null, work: null };
    record.load().then(({ build }) => {
      if (record.own !== own) return; // she has gone again meanwhile
      own.work = working(record, build);
      record.state = 'building';
    }, (error) => {
      console.warn(`The region ${record.region.id} could not be loaded:`, error);
      record.state = 'failed';
    });
  }

  // All that is to be done to bring a region, one part after the other. Yields after each part, or a promise to wait for.
  function* working(record, build) {
    const { own, region } = record;
    let result = build(kitFor(record));
    if (result?.next) result = yield* result;
    if (result?.then) result = yield result;
    own.content = result ?? {};
    yield;
    const moving = own.sites.filter((site) => site.motion || site.seenWithin);
    const still = own.sites.filter((site) => !moving.includes(site));
    if (still.length > 0) {
      const view = createSiteView(own.group, still, materials, region);
      yield* view.build();
      own.views.push(view);
    }
    for (const site of moving) {
      const view = createVillageView(own.group, [site], materials);
      own.views.push({ draw: view.draw });
      own.moving.push(...(site.motion ? [site] : []));
      yield;
    }
    if (own.plants.length > 0) {
      const view = createForestView(own.group, own.plants, forestMaterials);
      own.views.push({ draw: view.draw });
      yield;
    }
    const compiled = compile(own.group);
    if (compiled) yield compiled;
  }

  function arrive(record) {
    const { own, region } = record;
    scene.add(own.group);
    sleepers.add([...own.sites, ...own.plants]);
    for (const { x = region.x, z = region.z, r, y } of region.floor ?? []) {
      const floor = { x, z, r, y };
      FLOORS.add(floor);
      own.floors.add(floor);
    }
    record.state = 'here';
    record.waiting.splice(0).forEach((done) => done());
  }

  function carryOn(record, milliseconds) {
    const { own } = record;
    if (own.isWaiting) return;
    const until = performance.now() + milliseconds;
    do {
      const step = own.work.next(own.answer);
      if (step.done) return arrive(record);
      if (step.value?.then) {
        own.isWaiting = true;
        step.value.then((answer) => Object.assign(own, { answer, isWaiting: false }), (error) => {
          console.warn(`The region ${record.region.id} could not be built:`, error);
          putAway(record);
          record.state = 'failed';
        });
        return;
      }
    } while (performance.now() < until);
  }

  function dispose(object) {
    object.traverse((part) => {
      part.geometry?.dispose();
      for (const material of [part.material ?? []].flat()) {
        if (kept.has(material)) continue;
        // Its pictures go from the graphics card too; one that somebody else still uses is put there again by itself
        for (const value of [...Object.values(material), ...Object.values(material.uniforms ?? {}).map((u) => u.value)]) if (value?.isTexture) value.dispose();
        material.dispose();
      }
      if (part.isInstancedMesh || part.isBatchedMesh) part.dispose();
    });
  }

  function putAway(record) {
    const { own } = record;
    if (!own) return;
    own.content?.dispose?.();
    sleepers.remove([...own.sites, ...own.plants]);
    for (const structure of own.structures) {
      const at = structures.indexOf(structure);
      if (at >= 0) structures.splice(at, 1);
      forget(structure);
    }
    for (const id of own.people) {
      people.leave(id);
      dropPerson(id);
    }
    for (const floor of own.floors) FLOORS.delete(floor);
    scene.remove(own.group);
    dispose(own.group);
    record.own = null;
    record.state = 'away';
  }

  // To build a region costs pictures: not in the midst of a fight that is somewhere else
  const mayCome = (record) => !isFighting() || record.isAlways || record.held || distanceTo(record) < NEAR_FIGHT;

  // Which of them should be here now
  function choose() {
    const near = records.filter((record) => !record.isAlways).map((record) => ({ record, far: distanceTo(record), isHere: record.own !== null }))
      .filter(({ record, far, isHere: here }) => record.held || far < (here ? GOES_AT : COMES_AT))
      .sort((a, b) => Number(b.record.held) - Number(a.record.held) || a.far - b.far);
    const wanted = new Set(near.slice(0, MOST_HERE).map(({ record }) => record));
    if (isFighting()) for (const record of records) if (record.own && distanceTo(record) < NEAR_FIGHT) wanted.add(record);
    for (const record of records) {
      if (record.isAlways || wanted.has(record)) {
        if (record.state === 'away' && mayCome(record)) start(record);
      } else if (record.own) putAway(record);
    }
  }

  function load(id) {
    // One that has only a part that is always there is never held; it is here once that is built.
    const record = recordOf(id) ?? records.find((r) => r.region.id === id);
    if (!record) return Promise.reject(new Error(`no region ${id}`));
    record.held = true;
    if (record.state === 'here') return Promise.resolve();
    return new Promise((done) => record.waiting.push(done));
  }
  function release(id) {
    const record = recordOf(id);
    if (record) record.held = false;
  }
  const isHere = (id) => (recordOf(id) ?? records.find((r) => r.region.id === id))?.state === 'here';
  const contents = () => records.filter((record) => record.state === 'here').map((record) => record.own.content);
  let used = null; // the thing that is near, for E

  return {
    load, release, isHere,
    get states() { return Object.fromEntries(records.map(({ region, state, isAlways }) => [isAlways ? `${region.id}+` : region.id, state])); },

    // dt: the world's. now: see update of a content, with realDt
    update(dt, now) {
      feet.copy(now.feet);
      if (!now.isAway) choose(); // on the island of the Rani no region comes or goes, see realm.js
      for (const record of records) {
        if (record.state === 'building' && !now.isAway && mayCome(record)) carryOn(record, distanceTo(record) < HURRY || record.held ? BUDGET[1] : BUDGET[0]);
        if (record.state !== 'here') continue;
        const { own } = record;
        updateMotion(own.moving, dt);
        own.content.update?.(dt, now);
      }
    },
    draw(camera) {
      for (const { state, own } of records) if (state === 'here') own.views.forEach((view) => view.draw(camera));
    },
    hear(point, radius, isBlast = false, spell) {
      for (const content of contents()) content.hear?.(point, radius, isBlast, spell);
    },
    placeOf(event, at) {
      for (const content of contents()) {
        const place = content.placeOf?.(event, at);
        if (place) return place;
      }
      return null;
    },
    // What the key E works on, as the other things in main.js
    thing: {
      isNear(at) {
        used = contents().flatMap((content) => content.things ?? []).find((thing) => thing.isNear(at)) ?? null;
        return used !== null;
      },
      use: () => used?.use(),
      get words() { return used?.words ?? ''; },
    },
    // Changes the colours of this moment where the air of a region is, see day.js
    shade(look) {
      for (const region of regions) {
        if (!region.air) continue;
        const { r = region.r, x = region.x, z = region.z, soft, tint, amount, haze, power } = { ...AIR, ...region.air };
        const share = THREE.MathUtils.smoothstep(r + soft - Math.hypot(x - feet.x, z - feet.z), 0, soft);
        if (share === 0) continue;
        for (const name of TINTED) {
          tone.set(tint);
          tone.multiplyScalar(brightness(look[name]) / brightness(tone));
          look[name].lerp(tone, amount * share);
        }
        look.haze *= 1 + (haze - 1) * share;
        look.power *= 1 + (power - 1) * share;
      }
    },
  };
}
