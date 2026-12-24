// What turns, swings, burns and splashes in the town: the hands and the bell of the clock tower, the water wheel,
// the fire of the smith, the fountain, and the signs.
// It gives each such site the angles of its parts; motion.js turns them. While something is broken, it stands still.
import { NIGHT_FROM, DAY_LENGTH } from './day.js';
import * as THREE from 'three';
import { isDamaged } from './debris.js';
import { smooth } from './noise.js';

const ROUND = Math.PI * 2;
const FINDS = 5; // seconds until the hands show the time again
const NEAR = 7; // metres that a blast is felt at the tower, beyond its own radius

// The hour from 0 to 24: the sun comes up at 6 and goes down at 18.
export const hourAt = (clock) => (clock < NIGHT_FROM ? 6 + (12 * clock) / NIGHT_FROM : 18 + (12 * (clock - NIGHT_FROM)) / (DAY_LENGTH - NIGHT_FROM)) % 24;

// Something that hangs. pace: how quickly it swings, calm: how soon it stops, most: how far it can go
export function createSwing({ pace, calm, most }) {
  let [angle, speed] = [0, 0];
  return {
    get angle() { return angle; },
    push(more) { speed += more; },
    stop() { angle = speed = 0; },
    update(dt, pull = 0) {
      for (let left = dt; left > 0; left -= 0.02) { // in small steps, so that it is the same on every computer
        const step = Math.min(left, 0.02);
        speed += (pull - angle * pace * pace - speed * calm) * step;
        angle += speed * step;
        if (Math.abs(angle) > most) [angle, speed] = [Math.sign(angle) * most, -speed * 0.4];
      }
    },
  };
}

const isBroken = (site) => site.isAwake && isDamaged(site.structure);
// Whole, but held by ice, see ice.js
const isIcy = (site) => site.isAwake && site.structure.pieces.some((p) => p.thawed) && site.structure.pieces.every((p) => p.state === 'solid' && !p.charred && !(p.burning > 0));

function createTower(site) {
  const bell = createSwing({ pace: 2.6, calm: 0.45, most: 0.95 });
  let ahead = 0; // hours that the hands are away from the time
  let age = FINDS;
  let shown = 12;
  const wrong = () => ahead * (1 - smooth(age / FINDS));
  let side = 1;
  site.angles = {};

  return {
    update(dt, { hour }) {
      if (isIcy(site)) { // after the thaw its hands find the time again
        [ahead, age] = [shown - hour, 0];
        return;
      }
      if (isBroken(site)) { // healed, its hands start at 12
        [ahead, age] = [-(hour % 12), 0];
        bell.stop();
      }
      age = Math.min(FINDS, age + dt);
      bell.update(dt);
      shown = hour + wrong();
      for (let face = 0; face < 4; face++) {
        site.angles[`hour${face}`] = -(shown / 12) * ROUND;
        site.angles[`minute${face}`] = -(shown % 1) * ROUND;
      }
      site.angles.bell = bell.angle;
    },
    hit(point, radius) {
      const up = Math.min(site.y + site.height, Math.max(site.y, point.y));
      if (Math.hypot(point.x - site.x, point.y - up, point.z - site.z) > radius + NEAR) return;
      [ahead, age] = [wrong() + 12, 0]; // once round
      bell.push(side * 2.4);
      side = -side;
    },
  };
}

const spot = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
// A place dx, dy, dz from the middle of a site, seen from its front
const placeOn = ({ x, y, z, turn }, dx, dy, dz) => spot.set(dx, dy, dz).applyAxisAngle(UP, turn).add({ x, y, z });
const farFrom = (site, { x, z }) => Math.hypot(site.x - x, site.z - z);
const SEEN = 75; // metres; further away nobody sees drops and flames
const STORM = 14; // metres around the wind spell

// 0 without the wind spell, 1 in the middle of it
const stormAt = (site, storm) => storm.w * smooth((STORM - Math.hypot(site.x - storm.x, site.z - storm.y)) / (STORM * 0.6));

const [FLOWS, HURRIES, FASTEST] = [0.62, 0.35, 7]; // radians per second: by the stream, when she is near, by magic

function createWheel(site, { onSpray }) {
  let angle = 0;
  let extra = 0; // of magic, gets less
  let pace = FLOWS;
  let wait = 0;
  let held = 0;
  site.angles = {};
  return {
    get pace() { return pace; },
    update(dt, { feet, storm }) {
      if (isIcy(site)) {
        [extra, pace] = [0, 0];
        return;
      }
      if (isBroken(site)) {
        [angle, extra, pace, site.angles.wheel] = [0, 0, 0, 0]; // healed, it begins slowly
        return;
      }
      if (site.isStuck) { // see quest-things.js: it wants to turn, and cannot
        [extra, pace] = [0, 0];
        site.angles.wheel = angle + 0.022 * Math.sin((held += dt) * 9) * Math.max(0, Math.sin(held * 1.7));
        return;
      }
      const far = farFrom(site, feet);
      extra = Math.max(extra * Math.exp(-dt * 0.55), stormAt(site, storm) * FASTEST * 0.7);
      const wish = FLOWS + (far < 7 ? HURRIES : 0) + extra;
      pace += (wish - pace) * Math.min(1, dt * (wish > pace ? 5 : 1.5));
      angle = (angle + pace * dt) % ROUND;
      site.angles.wheel = angle;
      wait -= dt * (0.6 + pace);
      if (wait > 0 || far > SEEN) return;
      wait = 0.16;
      // Drops where the paddles come up out of the water, thrown further when it is quick
      const at = -0.9 + Math.random() * 0.9;
      onSpray(placeOn(site, Math.cos(at) * 1.8, Math.sin(at) * 1.8, Math.random() - 0.5), 0.6 + pace * 0.55, site.turn);
    },
    hit(point, radius) {
      const far = placeOn(site, 0, 0, 0).distanceTo(point);
      if (far < radius + 6) extra = FASTEST * Math.min(1, 1.3 - (far / (radius + 6)) * 0.7);
    },
  };
}

// hearth: the middle of the fire. It goes out when the forge is broken.
function createForge(site, { onFlame }) {
  let wait = 0;
  let blown = 0; // seconds that it still flares up
  return {
    update(dt, { feet }) {
      wait -= dt;
      blown -= dt;
      if (wait > 0 || farFrom(site, feet) > SEEN || isBroken(site)) return;
      wait = blown > 0 ? 0.03 : 0.11;
      onFlame(placeOn(site, ...site.hearth), blown > 0 ? 0.9 : 0.42, Math.random() < (blown > 0 ? 0.4 : 0.05));
    },
    hit(point, radius) { if (placeOn(site, ...site.hearth).distanceTo(point) < radius + 5) blown = 2.5; },
  };
}

const [CALM, HIGH] = [2.6, 5.2]; // metres per second: how the fountain throws its drops

function createFountain(site, { onDrop, onShoot }) {
  let force = CALM;
  let jet = 0; // of magic: 1 at first, then less
  let wait = 0;
  return {
    get force() { return force + jet * 6; },
    update(dt, { feet, storm }) {
      jet = isBroken(site) ? 0 : Math.max(jet * Math.exp(-dt * 0.6), stormAt(site, storm) * 0.7);
      const far = farFrom(site, feet);
      force += ((far < 6.5 ? HIGH : CALM) - force) * Math.min(1, dt * 1.6);
      wait -= dt;
      if (wait > 0 || far > SEEN || isBroken(site)) return;
      wait = 0.05;
      onDrop(placeOn(site, 0, site.spout, 0), force + jet * 6);
    },
    hit(point, radius) {
      const place = placeOn(site, 0, 1.5, 0);
      if (place.distanceTo(point) > radius + 2.5) return;
      jet = 1;
      onShoot(place);
    },
  };
}

function createSign(site) {
  const swing = createSwing({ pace: 3.4, calm: 0.7, most: 1.25 });
  let time = site.x * 3;
  site.angles = {};
  return {
    update(dt, { storm }) {
      time += dt;
      if (isIcy(site)) return;
      if (isBroken(site)) swing.stop();
      const near = stormAt(site, storm);
      swing.update(dt, 0.35 * Math.sin(time * 1.9) + 0.25 * Math.sin(time * 3.1) + near * (7 + 9 * Math.sin(time * 5)));
      site.angles.board = swing.angle;
    },
    hit(point, radius) {
      const place = placeOn(site, 0, 2, 0);
      const far = place.distanceTo(point);
      if (far > radius + 7) return;
      const across = (place.x - point.x) * Math.sin(site.turn) + (place.z - point.z) * Math.cos(site.turn); // from which side it comes
      swing.push((across < 0 ? 1 : -1) * 5 * (1.2 - far / (radius + 7)));
    },
  };
}

const LIVES = { springing: createFountain, hanging: createSign, telling: createTower, wheeling: createWheel, glowing: createForge };

// onSpray(place, strength, turn): drops of the wheel. onFlame(place, size, hasSparks): the fire of the smith.
// onDrop(place, force): of the fountain. onShoot(place): a blast has hit it.
export function createTownLife(sites, { onSpray = () => {}, onFlame = () => {}, onDrop = () => {}, onShoot = () => {} } = {}) {
  const on = { onSpray, onFlame, onDrop, onShoot };
  const lives = sites.filter(({ motion }) => motion in LIVES).map((site) => LIVES[site.motion](site, on));
  return {
    lives,
    // clock: seconds since sunrise
    update(dt, { clock, ...now }) {
      const all = { hour: hourAt(clock), ...now };
      for (const life of lives) life.update(dt, all);
    },
    hit(point, radius) { for (const life of lives) life.hit(point, radius); },
  };
}
