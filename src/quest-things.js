// The things of the quests: Pim's hat on the clock tower, the wheel that is stuck, and five lanterns on the lake.
// Only where they are and what becomes of them; quest-view.js draws them. None of them can be broken or lost.
import * as THREE from 'three';
import { isDamaged } from './debris.js';
import { groundHeight, VILLAGES, waterAt, waterHeight } from './ground.js';
import { smooth } from './noise.js';

const TOP = 25.2; // metres; the tip of the clock tower
const LANDS = [[164.2, -19.6], [160.6, -21]]; // here the hat comes down
const TAKES = 2.6; // metres; so near she takes a thing
const WIND = 15; // metres around the whirlwind
const PULLS = 90; // metres
const SHARP = Math.cos(0.075); // how well she must aim to pull the hat
const SINKS = 2.1; // metres per second
const COMES = 17; // when it flies to her

// Where the lanterns swim, and where they are at home: on the posts of the long jetty
const LAKE = VILLAGES.lake.shore;
const LOST = [[-0.9, 21], [0.5, 30], [1.9, 24], [3.1, 32], [4.4, 27]].map(([angle, away]) => [LAKE.x + Math.cos(angle) * away, LAKE.z + Math.sin(angle) * away]);
const HOMES = [0, 1, 2, 3, 4].map((i) => [VILLAGES.lake.x - 13 - i * 4.4, VILLAGES.lake.z + 2.8 + (i % 2 ? 0.95 : -0.95)]);
const FLIES = 7; // metres per second
const RISES = 3.2;

const isBroken = (site) => site.isAwake && isDamaged(site.structure);
const isNearTo = (place, feet, reach = TAKES) => Math.hypot(place.x - feet.x, place.z - feet.z) < reach && place.y > feet.y - 1.5 && place.y < feet.y + 3.4;

// needs(event): is a quest waiting for it now? haveOf(event): what has happened already. onHappen(event, name)
export function createQuestThings({ sites, needs, haveOf, onHappen }) {
  const tower = sites.find(({ kind }) => kind === 'clockTower');
  const wheel = sites.find(({ kind }) => kind === 'waterWheel');
  const hat = { state: 'up', place: new THREE.Vector3(tower.x + 0.1, tower.y + TOP, tower.z), turn: 0, tilt: 0.3, to: null, time: 0 };
  const lanterns = LOST.map(([x, z], i) => ({ name: String(i), state: 'lost', place: new THREE.Vector3(x, waterHeight(LAKE), z), from: new THREE.Vector3(), start: [x, z], light: 0, isShown: false, time: i * 1.7 }));
  const homeOf = ({ name }) => { const [x, z] = HOMES[name]; return { x, y: waterHeight(LAKE) + 1.75, z }; };
  let wasStuck = false;

  function begin() {
    if (haveOf('hat').length > 0) hat.state = 'taken';
    else Object.assign(hat, { state: 'up', tilt: 0.3, turn: 0 }).place.set(tower.x + 0.1, tower.y + TOP, tower.z);
    wasStuck = wheel.isStuck = haveOf('wheel').length === 0;
    for (const lantern of lanterns) {
      const isHome = haveOf('lantern').includes(lantern.name);
      Object.assign(lantern, { state: isHome ? 'home' : 'lost', light: isHome ? 1 : 0 });
      if (isHome) lantern.place.copy(homeOf(lantern));
      else lantern.place.set(lantern.start[0], waterHeight(LAKE), lantern.start[1]);
    }
  }
  begin();

  function letFall() {
    if (hat.state !== 'up') return;
    const { x, z } = hat.place;
    const [toX, toZ] = LANDS.find(([a, b]) => !waterAt(a, b)) ?? [x, z];
    Object.assign(hat, { state: 'falling', to: [toX, toZ], time: 0 });
  }
  function wake(lantern) {
    if (lantern.state !== 'lost' || !lantern.isShown) return;
    lantern.state = 'flying';
    lantern.time = 0;
    lantern.from.copy(lantern.place);
    onHappen('lantern', lantern.name);
  }

  function moveHat(dt, feet) {
    const { place } = hat;
    hat.time += dt;
    if (hat.state === 'falling') {
      // It sails from side to side, as a leaf does
      const [dx, dz] = [hat.to[0] - place.x, hat.to[1] - place.z];
      const far = Math.hypot(dx, dz);
      const left = Math.max(0.3, (place.y - groundHeight(...hat.to)) / SINKS);
      if (far > 0.05) {
        const pace = Math.min(far, (far / left) * dt * 1.4);
        place.x += (dx / far) * pace;
        place.z += (dz / far) * pace;
      }
      hat.tilt = 0.45 * Math.sin(hat.time * 2.4);
      hat.turn += dt * 1.6;
      place.y -= SINKS * dt * (0.6 + 0.8 * Math.abs(Math.cos(hat.time * 2.4)));
      const floor = groundHeight(place.x, place.z) + 0.12;
      if (place.y <= floor) {
        place.y = floor;
        Object.assign(hat, { state: 'lying', tilt: 0.12 });
      }
    } else if (hat.state === 'coming') {
      const [dx, dy, dz] = [feet.x - place.x, feet.y + 1.2 - place.y, feet.z - place.z];
      const far = Math.hypot(dx, dy, dz);
      const step = Math.min(1, (COMES * dt) / Math.max(far, 0.01));
      place.set(place.x + dx * step, place.y + dy * step, place.z + dz * step);
      hat.turn += dt * 7;
    }
    if (hat.state !== 'taken' && isNearTo(place, feet)) {
      hat.state = 'taken';
      onHappen('hat');
    }
  }

  function moveLantern(lantern, dt, { feet, isNight }) {
    const { place } = lantern;
    lantern.time += dt;
    const isAsked = lantern.state !== 'lost' || needs('lantern');
    lantern.isShown = isAsked && (isNight || lantern.state !== 'lost');
    lantern.light += ((lantern.state === 'lost' ? 0.18 : isNight || lantern.state === 'flying' ? 1 : 0.12) - lantern.light) * Math.min(1, dt * 2);
    if (lantern.state === 'lost') {
      const drift = lantern.time * 0.13 + Number(lantern.name) * 2;
      place.x = lantern.start[0] + Math.sin(drift) * 2.2;
      place.z = lantern.start[1] + Math.cos(drift * 0.8) * 2.2;
      if (lantern.isShown && isNearTo(place, feet, 3)) wake(lantern);
    } else if (lantern.state === 'flying') {
      const home = homeOf(lantern);
      const { from } = lantern;
      const share = Math.min(1, (lantern.time * FLIES) / (Math.hypot(home.x - from.x, home.z - from.z) + 6));
      const way = smooth(share);
      place.set(from.x + (home.x - from.x) * way, from.y + (home.y - from.y) * way + Math.sin(share * Math.PI) * RISES * 2, from.z + (home.z - from.z) * way);
      if (share === 1) lantern.state = 'home';
    } else place.copy(homeOf(lantern));
  }

  return {
    hat, lanterns, wheel, begin,

    // now: { feet, storm: see world.wind, isNight }
    update(dt, now) {
      const { storm } = now;
      if (hat.state === 'up' && (isBroken(tower) || (storm.w > 0.2 && Math.hypot(storm.x - tower.x, storm.y - tower.z) < WIND))) letFall();
      moveHat(dt, now.feet);
      if (wheel.isStuck && (isBroken(wheel) || (storm.w > 0.2 && Math.hypot(storm.x - wheel.x, storm.y - wheel.z) < WIND))) wheel.isStuck = false;
      if (wasStuck && !wheel.isStuck) onHappen('wheel');
      wasStuck = wheel.isStuck;
      for (const lantern of lanterns) {
        moveLantern(lantern, dt, now);
        if (lantern.state === 'lost' && storm.w > 0.2 && Math.hypot(storm.x - lantern.place.x, storm.y - lantern.place.z) < 5) wake(lantern);
      }
    },

    // Some spell works here.
    magic(point, radius) {
      if (hat.place.distanceTo(point) < radius + 5) letFall();
      if (Math.hypot(point.x - wheel.x, point.z - wheel.z) < radius + 5) wheel.isStuck = false;
      for (const lantern of lanterns) if (lantern.place.distanceTo(point) < radius + 3) wake(lantern);
    },
    // Telekinesis. Returns whether she has got hold of the hat.
    pull(eyes, way) {
      if (hat.state === 'taken') return false;
      const to = hat.place.clone().sub(eyes);
      const far = to.length();
      if (far > PULLS || to.dot(way) / far < SHARP) return false;
      hat.state = 'coming';
      return true;
    },

    // Where the thing is that a quest waits for, or null
    placeOf(event, feet) {
      if (event === 'hat') return hat.place;
      if (event === 'wheel') return wheel;
      if (event !== 'lantern') return null;
      const lost = lanterns.filter(({ state }) => state === 'lost');
      const away = ({ place }) => Math.hypot(place.x - feet.x, place.z - feet.z);
      return lost.reduce((best, lantern) => (!best || away(lantern) < away(best) ? lantern : best), null)?.place ?? null;
    },
  };
}
