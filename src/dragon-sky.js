// The life of the good dragons: they circle over mountains and lakes, land, look about, stretch, yawn, sleep and take
// off again. Near her they look at her, let her stroke their noses, or come beside her broom and roll.
// Pure rules: no drawing. What they move like is written into dragon.pose, see dragon-view.js.
// Nothing here can hurt them: they are no structures, so no spell finds them; magic only startles them or makes them dance.
import { createPose } from './dragon-view.js';
import { CASTLE, groundHeight, VILLAGES } from './ground.js';
import { BIG } from './mountains.js';

// Sizes from nose to tail in metres, build (0 long, 1 round, 2 broad) and colour of the twelve
export const DRAGONS = [
  [14, 0, 2], [11, 2, 0], [9.5, 0, 5], [8.5, 2, 4], [7.5, 0, 1], [6.5, 2, 3],
  [5.5, 0, 0], [4.5, 1, 1], [3.6, 2, 5], [2.8, 1, 3], [2.0, 1, 4], [1.5, 1, 2],
];
// Where they circle: [x, z, radius, how high above the ground]
export const CIRCLES = [
  [BIG.x, BIG.z, 80, 38], [20, -40, 85, 42], [205, 60, 55, 34], [-150, 215, 62, 36], [95, -130, 34, 40], [320, 235, 70, 36], [-40, 390, 60, 40],
];
// Flat places on shores and hill tops with nothing round them, found once; a test sees that they stay free.
export const SPOTS = [
  [33, -22], [4, -44], [-48, 7], [41, -104], [118, -186], [246, 88], [224, 14], [-201, 222], [-128, 271],
  [-194, 256], [304, 237], [337, 280], [49, -400], [-322, -88], [-334, -110], [-84, 349], [-56, 316], [362, 288],
];
const TEMPLE = { x: -95, z: -335, r: 90 }; // the temple above the north lake, see SPEC-goddess.md
const FIRST_RESTING = [0, 1, 2, 3].map((i) => [9, 6, 11, 4][i]); // which of them begin on the ground
const WAKES_AT = 18; // metres from her
const BESIDE_AT = 34;
const BESIDE_FOR = 14;
const BESIDE_AGAIN = 30;
const STARTLED_AT = 16;
const STROKE_AT = 4.5; // metres from her to the nose
const SLOW_FAR = 250; // beyond that they are moved ten times a second

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const round = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // an angle from -PI to PI

// Where a dragon must not be: low over roofs, round the dark cloud of the castle, by the temple
export function keepsAway(x, y, z) {
  if (Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE.r + 80) return true;
  if (Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < TEMPLE.r) return true;
  return Object.values(VILLAGES).some((v) => Math.hypot(x - v.x, z - v.z) < v.r + 5 && y < groundHeight(x, z) + 24);
}

// Height of a circle at an angle: clear of the land below, and waving a little
function circleHeight(dragon, circle, angle) {
  const [cx, cz, , high] = circle;
  const [x, z] = [cx + Math.cos(angle) * dragon.radius, cz + Math.sin(angle) * dragon.radius];
  return Math.max(groundHeight(x, z) + 14 + dragon.size, groundHeight(cx, cz) + high) + Math.sin(angle * 2 + dragon.number) * 4;
}

const speedOf = (dragon) => 7 + dragon.size * 0.45;

// places: nosePlace(dragon) → {x, y, z}, from the view. random: a function like Math.random
export function createDragonSky({ nosePlace, random = Math.random } = {}) {
  const between = (low, high) => low + random() * (high - low);
  const taken = new Set();

  const dragons = DRAGONS.map(([size, build, color], number) => ({
    number, size, build, color,
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, pose: createPose(),
    state: 'circle', age: 0, lasts: 0, circle: number % CIRCLES.length, angle: number * 2.4, turn: number % 2 ? 1 : -1,
    radius: 0, spot: -1, beat: number * 1.7, clock: number * 5.3, act: 'idle', actFor: 0, rolling: null, waits: 0, owed: 0,
  }));
  for (const d of dragons) {
    d.radius = CIRCLES[d.circle][2] * between(0.75, 1.15);
    d.lasts = between(25, 90);
    onCircle(d, 0);
  }
  FIRST_RESTING.forEach((n, i) => {
    const d = dragons[n];
    settle(d, i);
    d.lasts = between(20, 60);
    Object.assign(d.pose, { stand: 1, fold: 1 });
  });

  function begin(d, state, lasts) {
    d.state = state;
    d.age = 0;
    d.lasts = lasts;
    d.act = 'idle';
    d.actFor = 0;
    d.rolling = null;
  }

  function settle(d, spot) {
    taken.add(spot);
    d.spot = spot;
    const [x, z] = SPOTS[spot];
    Object.assign(d, { x, z, y: groundHeight(x, z), yaw: between(-3, 3), pitch: 0, roll: 0 });
    begin(d, 'rest', between(30, 70));
  }

  function onCircle(d, dt) {
    const circle = CIRCLES[d.circle];
    const [cx, cz] = circle;
    d.angle += (d.turn * speedOf(d) * dt) / d.radius;
    const x = cx + Math.cos(d.angle) * d.radius;
    const z = cz + Math.sin(d.angle) * d.radius;
    const y = circleHeight(d, circle, d.angle);
    d.yaw = Math.atan2(-Math.sin(d.angle) * d.turn, Math.cos(d.angle) * d.turn);
    d.pitch = clamp(dt > 0 ? (y - d.y) / (speedOf(d) * dt) : 0, -0.25, 0.25);
    Object.assign(d, { x, y, z });
  }

  // A soft way from here to there, over a third point. Ends with the dragon looking the way it came.
  function setPath(d, state, over, to, pace) {
    const from = { x: d.x, y: d.y, z: d.z };
    const long = Math.hypot(over.x - from.x, over.y - from.y, over.z - from.z) + Math.hypot(to.x - over.x, to.y - over.y, to.z - over.z);
    begin(d, state, Math.max(3, long / pace));
    d.path = { from, over, to };
  }

  function alongPath(d, share) {
    const { from, over, to } = d.path;
    const before = { x: d.x, y: d.y, z: d.z };
    const at = (k) => lerp(lerp(from[k], over[k], share), lerp(over[k], to[k], share), share);
    Object.assign(d, { x: at('x'), y: at('y'), z: at('z') });
    const [dx, dy, dz] = [d.x - before.x, d.y - before.y, d.z - before.z];
    const flat = Math.hypot(dx, dz);
    if (flat > 0.001) {
      const wanted = Math.atan2(dx, dz);
      d.roll = clamp(-round(wanted - d.yaw) * 6, -0.5, 0.5);
      d.yaw = wanted;
      d.pitch = clamp(Math.atan2(dy, flat), -0.6, 0.6);
    }
  }

  function freeSpot(d) {
    let best = -1;
    let most = Infinity;
    for (let i = 0; i < SPOTS.length; i++) {
      if (taken.has(i)) continue;
      const far = Math.hypot(SPOTS[i][0] - d.x, SPOTS[i][1] - d.z);
      if (far < most) [best, most] = [i, far];
    }
    return best;
  }

  function land(d) {
    const spot = freeSpot(d);
    if (spot < 0) return;
    taken.add(spot);
    d.spot = spot;
    const [x, z] = SPOTS[spot];
    const ground = groundHeight(x, z);
    const [dx, dz] = [d.x - x, d.z - z];
    const far = Math.hypot(dx, dz) || 1;
    const over = { x: x + (dx / far) * 30, y: ground + 16 + d.size, z: z + (dz / far) * 30 };
    setPath(d, 'land', over, { x, y: ground, z }, speedOf(d) * 1.1);
  }

  // Back up to a circle: the nearest one, ahead of where it is
  function climbTo(d, circle, lift) {
    d.circle = circle;
    const [cx, cz, r] = CIRCLES[circle];
    d.radius = r * between(0.75, 1.15);
    d.angle = Math.atan2(d.z - cz, d.x - cx) + d.turn * 0.9;
    const to = { x: cx + Math.cos(d.angle) * d.radius, y: circleHeight(d, CIRCLES[circle], d.angle), z: cz + Math.sin(d.angle) * d.radius };
    setPath(d, 'climb', { x: lerp(d.x, to.x, 0.3), y: Math.max(to.y, d.y + lift), z: lerp(d.z, to.z, 0.3) }, to, speedOf(d));
  }

  const nearestCircle = (d) => CIRCLES.reduce((best, [x, z], i) => (Math.hypot(x - d.x, z - d.z) < Math.hypot(CIRCLES[best][0] - d.x, CIRCLES[best][1] - d.z) ? i : best), 0);

  function takeOff(d) {
    taken.delete(d.spot);
    d.spot = -1;
    climbTo(d, nearestCircle(d), 14 + d.size);
  }

  // ---- What the body does in each state ----
  const wanted = createPose(); // the pose it moves towards, softly

  function fly(d, strength, dt) {
    const p = d.pose;
    const rate = (2 * Math.PI) / (0.75 + d.size * 0.09); // big ones beat slowly
    d.beat += rate * dt;
    const cycle = (d.clock % 9) / 9;
    const beats = strength ?? smooth(clamp(Math.min(cycle, 0.42 - cycle) * 9, 0, 1)); // a few beats, then a long glide
    p.flap = beats * 0.62 * Math.sin(d.beat) + (1 - beats) * 0.17;
    p.tip = beats * 0.5 * Math.sin(d.beat - 1.15) - (1 - beats) * 0.12;
    wanted.tailPitch = 0.05 - beats * 0.12 * Math.sin(d.beat - 2);
    wanted.neckPitch = -0.55 + beats * 0.06 * Math.sin(d.beat + 1.4);
    wanted.headPitch = 0.42;
    d.bob = -Math.cos(d.beat) * beats * d.size * 0.035;
  }

  function lookAt(d, her) {
    const scale = d.size / 10;
    const [dx, dz] = [her.x - d.x, her.z - d.z];
    const aside = clamp(round(Math.atan2(dx, dz) - d.yaw), -1.7, 1.7);
    const up = clamp(Math.atan2(her.y + 1.4 - (d.y + 3.9 * scale), Math.hypot(dx, dz)), -0.7, 0.6);
    wanted.neckYaw = aside * 0.55;
    wanted.headYaw = aside * 0.4;
    wanted.neckPitch = up * 0.4;
    wanted.headPitch = up * 0.45;
    wanted.tailYaw = Math.sin(d.clock * 1.7) * 0.35;
  }

  function newAct(d) {
    const pick = random();
    d.act = pick < 0.4 ? 'look' : pick < 0.55 ? 'stretch' : pick < 0.7 ? 'yawn' : 'idle';
    d.actFor = d.act === 'look' ? between(3, 6) : d.act === 'idle' ? between(2, 5) : 3;
    d.gaze = between(-1.3, 1.3);
  }

  function rest(d, dt, her) {
    d.actFor -= dt;
    const near = her && Math.hypot(her.x - d.x, her.y - d.y, her.z - d.z) < WAKES_AT + d.size / 2;
    if (near) {
      lookAt(d, her);
      return;
    }
    if (d.actFor <= 0) newAct(d);
    const t = Math.min(1, Math.sin(clamp(1 - d.actFor / 3, 0, 1) * Math.PI) * 1.6); // in and out again
    if (d.act === 'look') {
      wanted.neckYaw = d.gaze * 0.6;
      wanted.headYaw = d.gaze * 0.45;
      wanted.neckPitch = 0.08;
    } else if (d.act === 'stretch') {
      wanted.fold = 1 - t * 0.75;
      wanted.neckPitch = 0.3 * t;
      wanted.tailPitch = 0.25 * t;
      d.pose.flap = 0.5 * t;
      d.pose.tip = 0.35 * t;
    } else if (d.act === 'yawn') {
      wanted.jaw = 0.75 * t;
      wanted.neckPitch = 0.25 * t;
      wanted.headPitch = 0.45 * t;
      wanted.blink = t > 0.5 ? 1 : 0;
    }
  }

  function sleep(d) {
    wanted.neckPitch = -1.15;
    wanted.neckYaw = 1.15;
    wanted.headPitch = 0.55;
    wanted.headYaw = 0.6;
    wanted.tailYaw = 1.3;
    wanted.blink = 1;
    d.pose.breath = Math.sin(d.clock * 1.4);
  }

  function dance(d) {
    const hop = Math.abs(Math.sin(d.age * 5));
    d.y = groundHeight(d.x, d.z) + hop * (0.25 + d.size * 0.07);
    d.yaw += 0.02 * Math.sin(d.age * 1.3) + 0.012;
    wanted.fold = 0.25;
    wanted.neckPitch = 0.3;
    wanted.neckYaw = Math.sin(d.age * 5) * 0.45;
    wanted.tailYaw = -Math.sin(d.age * 5) * 0.7;
    wanted.jaw = 0.3;
    d.pose.flap = Math.sin(d.age * 10) * 0.45;
    d.pose.tip = Math.sin(d.age * 10 - 1) * 0.35;
  }

  // Beside her broom: to the side of her, as fast as she
  function beside(d, dt, her) {
    const side = d.turn * (5 + d.size * 0.65);
    const to = { x: her.x + Math.cos(her.yaw) * side - Math.sin(her.yaw) * 3, y: her.y + 1.5, z: her.z - Math.sin(her.yaw) * side - Math.cos(her.yaw) * 3 };
    const share = 1 - Math.exp(-dt * 2.2);
    const [dx, dy, dz] = [(to.x - d.x) * share, (to.y - d.y) * share, (to.z - d.z) * share];
    Object.assign(d, { x: d.x + dx, y: d.y + dy, z: d.z + dz });
    const moving = Math.hypot(dx, dz) / Math.max(dt, 0.001);
    const ahead = her.yaw + Math.PI; // her yaw looks along -z
    const way = moving > 9 ? Math.atan2(dx, dz) : ahead;
    d.yaw += round(way - d.yaw) * (1 - Math.exp(-dt * 3));
    d.pitch = clamp(Math.atan2(dy, Math.max(0.01, Math.hypot(dx, dz))), -0.4, 0.4) * clamp(moving / 10, 0, 1);
    if (d.rolling === null && d.age > 4) d.rolling = 0;
    if (d.rolling !== null && d.rolling < 1) {
      d.rolling = Math.min(1, d.rolling + dt / 2);
      d.roll = smooth(d.rolling) * Math.PI * 2 * d.turn;
    } else d.roll *= Math.exp(-dt * 3);
  }

  const POSED = ['fold', 'stand', 'neckPitch', 'neckYaw', 'headPitch', 'headYaw', 'tailPitch', 'tailYaw', 'jaw', 'blink'];

  function move(d, dt, her) {
    d.age += dt;
    d.clock += dt;
    d.waits -= dt;
    for (const name of POSED) wanted[name] = 0;
    d.bob = 0;
    const herNow = her?.place;
    if (d.state === 'circle') {
      d.roll += (0.32 * d.turn - d.roll) * (1 - Math.exp(-dt * 1.5));
      onCircle(d, dt);
      fly(d, null, dt);
      wanted.neckYaw = -0.2 * d.turn;
      wanted.tailYaw = -0.28 * d.turn;
      if (her?.isFlying && d.waits <= 0 && Math.hypot(herNow.x - d.x, herNow.y - d.y, herNow.z - d.z) < BESIDE_AT) begin(d, 'beside', BESIDE_FOR);
      else if (d.age > d.lasts) land(d);
    } else if (d.state === 'land') {
      const share = Math.min(1, d.age / d.lasts);
      alongPath(d, 1 - (1 - share) ** 1.8);
      const flare = smooth(clamp((share - 0.7) / 0.3, 0, 1));
      fly(d, flare > 0 ? 1 : null, dt);
      d.pitch = lerp(d.pitch, 0.55 * Math.sin(flare * Math.PI), flare); // it rears up to brake
      d.roll *= 1 - flare;
      wanted.stand = flare;
      wanted.neckPitch = lerp(wanted.neckPitch, -0.1, flare);
      wanted.headPitch = lerp(0.42, 0, flare);
      if (share >= 1) settle(d, d.spot);
    } else if (d.state === 'climb') {
      const share = Math.min(1, d.age / d.lasts);
      alongPath(d, share * share * (1.6 - 0.6 * share));
      fly(d, share < 0.6 ? 1 : null, dt);
      if (share >= 1) {
        d.waits = Math.max(d.waits, 0);
        begin(d, 'circle', between(40, 100));
      }
    } else if (d.state === 'beside') {
      fly(d, null, dt);
      beside(d, dt, { x: herNow.x, y: herNow.y, z: herNow.z, yaw: her.yaw });
      if (!her.isFlying || d.age > d.lasts || keepsAway(d.x, d.y, d.z)) {
        d.waits = BESIDE_AGAIN;
        climbTo(d, nearestCircle(d), 8);
      }
    } else {
      wanted.stand = 1;
      wanted.fold = 1;
      d.pose.flap *= Math.exp(-dt * 4);
      d.pose.tip *= Math.exp(-dt * 4);
      d.pose.breath = Math.sin(d.clock * 2);
      if (d.state === 'rest') {
        d.y = groundHeight(d.x, d.z);
        rest(d, dt, herNow);
        if (d.age > d.lasts) {
          if (random() < 0.4) begin(d, 'sleep', between(25, 45));
          else takeOff(d);
        }
      } else if (d.state === 'sleep') {
        sleep(d);
        if (herNow && Math.hypot(herNow.x - d.x, herNow.z - d.z) < WAKES_AT * 0.7 + d.size / 2) begin(d, 'rest', 30);
        else if (d.age > d.lasts) begin(d, 'rest', between(10, 25));
      } else if (d.state === 'dance') {
        dance(d);
        if (d.age > d.lasts) begin(d, 'rest', between(20, 40));
      } else if (d.state === 'stroked') {
        wanted.neckPitch = -0.75;
        wanted.headPitch = 0.45;
        wanted.blink = 0.8;
        wanted.tailYaw = Math.sin(d.age * 3) * 0.6;
        wanted.tailPitch = 0.2;
        if (d.age > d.lasts) begin(d, 'rest', between(20, 40));
      }
    }
    const share = 1 - Math.exp(-dt * 3.5);
    for (const name of POSED) d.pose[name] += (wanted[name] - d.pose[name]) * share;
    d.pose.phase = d.clock * 1.6;
    if ((d.state === 'rest' || d.state === 'stroked') && d.clock % 4.3 < 0.16 && d.act !== 'yawn') d.pose.blink = 1; // a blink
    d.y += d.bob - (d.lastBob ?? 0);
    d.lastBob = d.bob;
  }

  const isDown = (d) => d.state === 'rest' || d.state === 'sleep' || d.state === 'stroked' || d.state === 'dance';

  return {
    dragons,
    // her: { place: her feet, yaw, isFlying }, or nothing
    update(dt, her) {
      for (const d of dragons) {
        const isFar = her && Math.hypot(d.x - her.place.x, d.z - her.place.z) > SLOW_FAR;
        d.owed += dt;
        if (isFar && d.owed < 0.1) continue;
        move(d, Math.min(d.owed, 0.2), her);
        d.owed = 0;
      }
    },
    // Her magic strikes here. Heal makes them dance; anything else makes resting ones spring into the air.
    magic(point, spell) {
      for (const d of dragons) {
        if (!isDown(d) || Math.hypot(point.x - d.x, point.y - d.y, point.z - d.z) > STARTLED_AT + d.size / 2) continue;
        if (spell === 'heal') {
          if (d.state !== 'dance') begin(d, 'dance', 6);
        } else takeOff(d);
      }
    },
    // The dragon whose nose she could stroke from here, or null
    strokable(place) {
      return dragons.find((d) => {
        if (d.state !== 'rest' && d.state !== 'sleep') return false;
        const nose = nosePlace(d);
        return Math.hypot(nose.x - place.x, nose.z - place.z) < STROKE_AT + d.size * 0.12;
      }) ?? null;
    },
    stroke(place) {
      const d = this.strokable(place);
      if (d) begin(d, 'stroked', 4);
      return d;
    },
  };
}
