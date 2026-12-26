// The attacks of King Gobbo, as the kit's boss.js asks for them (see its top comment): each has its warning,
// warn(b, marks), and works through b. Only rules, nothing is drawn: goblin-king-shape.js shows it.
import * as THREE from 'three';

export const CABBAGE = { count: 3, flies: 1.3, apart: 0.22, high: 3.6, gravity: 9, back: 130 };
export const CHARGE = { pace: 11, slow: 0.82, half: 1.7, stuck: 2.5 }; // slow: for each wheel that is gone
export const PORRIDGE = { wide: 3.6, stays: 7, drags: 0.45 };
export const BRAVE = { count: 8, apart: 1.25, pace: 7, far: 24, life: 10, height: 1 };
export const STOMP = { pace: 10, far: 17 };
export const JUNK = { count: 9, round: 4.5, high: 11, falls: 1.1, apart: 0.16, gravity: 6 };
export const WHEELS = ['wheelA', 'wheelB', 'wheelC', 'wheelD'];

const way = new THREE.Vector3();
const side = new THREE.Vector3();
const ahead = (facing, out) => out.set(-Math.sin(facing), 0, -Math.cos(facing));
export const wheelsGone = (b) => WHEELS.filter((w) => b.broken.has(w)).length;
const has = (b, group) => !b.broken.has(group);

// The catapult lays its cabbages on three places: where she is, where she goes, and beside her.
const cabbages = {
  announces: 1.2, lasts: 1, life: 12,
  can: (b) => has(b, 'catapult'),
  begin(b, her) {
    ahead(b.facing, way);
    side.set(way.z, 0, -way.x);
    const lead = her.velocity.clone().setY(0).multiplyScalar(0.8);
    b.data.spots = [0, 1, 2].map((i) => {
      const spot = her.feet.clone();
      if (i === 1) spot.add(lead.lengthSq() > 1 ? lead : side.clone().multiplyScalar(3.2));
      if (i === 2) spot.addScaledVector(side, -3.2);
      spot.y = b.floorAt(spot.x, spot.z);
      return spot;
    });
    b.data.thrown = 0;
  },
  warn(b, marks) {
    for (const spot of b.data.spots) marks.circle(spot, 1.5, b.state === 'announcing' ? b.announce : 1);
  },
  during(b) {
    const { data } = b;
    while (data.thrown < CABBAGE.count && b.age >= data.thrown * CABBAGE.apart) {
      const to = data.spots[data.thrown++];
      const from = b.at.clone().setY(b.at.y + CABBAGE.high);
      const velocity = to.clone().setY(to.y + 0.5).sub(from).divideScalar(CABBAGE.flies);
      velocity.y += (CABBAGE.gravity * CABBAGE.flies) / 2; // an arc that ends there
      b.shoot({ at: from, velocity, gravity: CABBAGE.gravity, reach: 1.2, life: cabbages.life, back: CABBAGE.back, color: '#a7dd5a', size: 0.75, radius: 0.8 });
    }
  },
};

// Straight at her and past her; at the end of the yard he is stuck.
const charge = {
  announces: 1.2, lasts: 1.6, life: 20,
  begin(b, her) {
    b.face(1, her.feet, 99);
    b.data.from = b.at.clone();
    b.data.struck = b.data.stuck = false;
  },
  warn(b, marks) {
    const share = b.state === 'announcing' ? b.announce : 1;
    marks.line(b.data.from, b.facing, b.arena.radius * 2, CHARGE.half, share);
  },
  during(b, dt, her) {
    const { data } = b;
    if (data.stuck) return;
    const pace = CHARGE.pace * CHARGE.slow ** wheelsGone(b);
    ahead(b.facing, way);
    const before = way.copy(b.at);
    b.at.addScaledVector(ahead(b.facing, side), pace * dt);
    const wanted = side.copy(b.at);
    b.keepIn();
    b.at.y = b.floorAt(b.at.x, b.at.z);
    if (!data.struck && b.flat(b.at, her.feet) < CHARGE.half + 0.6) {
      data.struck = true;
      b.strike({ at: b.at.clone().lerp(her.feet, 0.9), reach: 1.4, life: charge.life });
    }
    // The wall, or porridge that she has turned to ice
    const isOnIce = data.puddle?.isIced && b.flat(b.at, data.puddle.at) < PORRIDGE.wide && b.flat(before, data.puddle.at) >= 0;
    if (wanted.distanceTo(b.at) > 0.05 || isOnIce) {
      data.stuck = true;
      b.openFor(CHARGE.stuck);
      data.stuckFor = CHARGE.stuck;
      b.tell(isOnIce ? 'skids' : 'crashes', { at: b.at.clone() });
    }
  },
};

// The kettle tips: a patch that holds her feet, and that ice turns into a slide for him
const porridge = {
  announces: 1.3, lasts: 0.5, life: 14,
  can: (b) => has(b, 'kettle'),
  begin(b, her) {
    b.data.spot = her.feet.clone().setY(b.floorAt(her.feet.x, her.feet.z));
    b.data.poured = false;
  },
  warn(b, marks) {
    marks.circle(b.data.spot, PORRIDGE.wide, b.state === 'announcing' ? b.announce : 1);
  },
  during(b) {
    if (b.data.poured || b.share < 0.5) return;
    b.data.poured = true;
    const at = b.data.spot.clone();
    b.strike({ at, reach: PORRIDGE.wide, life: porridge.life });
    let left = PORRIDGE.stays;
    const puddle = b.add({
      kind: 'porridge', at, r: PORRIDGE.wide * 0.7, isIced: false,
      hit(spell) { if (spell === 'ice') puddle.isIced = true; },
      update(dt, hazard, own, her) {
        left -= dt;
        if (!puddle.isIced && own.flat(her.feet, at) < PORRIDGE.wide && her.feet.y - at.y < 0.8) own.slow(PORRIDGE.drags);
        return left <= 0;
      },
    });
    b.data.puddle = puddle;
    b.tell('pours', { at });
  },
};

// "Charge, my brave ones!": a line of eight runs across the yard at her. She can leap over it or blow it away.
const brave = {
  announces: 1.4, lasts: 1.2, life: BRAVE.life,
  can: (b) => has(b, 'horn') && !b.data.line,
  begin(b, her) {
    ahead(Math.atan2(b.at.x - her.feet.x, b.at.z - her.feet.z), way);
    const dir = way.clone();
    const start = her.feet.clone().addScaledVector(dir, -11);
    side.set(dir.z, 0, -dir.x);
    b.data.waiting = Array.from({ length: BRAVE.count }, (_, i) => {
      const at = start.clone().addScaledVector(side, (i - (BRAVE.count - 1) / 2) * BRAVE.apart);
      at.y = b.floorAt(at.x, at.z);
      return at;
    });
    b.data.dir = dir;
  },
  warn(b, marks) {
    if (b.state !== 'announcing') return;
    const middle = b.data.waiting[3].clone().lerp(b.data.waiting[4], 0.5);
    marks.line(middle, Math.atan2(-b.data.dir.x, -b.data.dir.z), BRAVE.far, (BRAVE.count * BRAVE.apart) / 2, b.announce);
  },
  during(b) {
    if (!b.data.waiting) return;
    const { dir } = b.data;
    const line = { struck: false, gone: 0, runners: [] };
    for (const at of b.data.waiting) {
      // Each one is found by her spells and flies off on its own.
      const runner = b.add({
        kind: 'runner', at, r: 0.6, dir, up: 0, vy: 0, spin: 0, velocity: new THREE.Vector3(), isDown: false,
        hit(spell) {
          if (runner.isDown) return;
          runner.isDown = true;
          runner.spell = spell;
          runner.vy = 7;
          runner.velocity.copy(dir).multiplyScalar(-6).add(side.set((b.random() - 0.5) * 8, 0, (b.random() - 0.5) * 8));
        },
        warn(marks) { if (!runner.isDown) marks.circle(at, 0.55, 0.5); },
        update(dt, hazard, own, her) {
          if (runner.isDown) {
            runner.vy -= 16 * dt;
            runner.up += runner.vy * dt;
            runner.spin += dt * 12;
            at.addScaledVector(runner.velocity, dt);
            if (runner.up > 0) return false;
            line.runners.splice(line.runners.indexOf(runner), 1);
            return true;
          }
          at.addScaledVector(dir, BRAVE.pace * dt);
          at.y = own.floorAt(at.x, at.z);
          line.gone += dt * BRAVE.pace;
          const isClose = own.flat(at, her.feet) < 0.85 && her.feet.y - at.y < BRAVE.height;
          if (isClose && !line.struck) line.struck = own.strike({ at: at.clone(), reach: 1.2, life: BRAVE.life }) !== 'missed';
          if (line.gone < BRAVE.far * BRAVE.count) return false;
          line.runners.splice(line.runners.indexOf(runner), 1);
          return true;
        },
      });
      line.runners.push(runner);
    }
    b.data.line = line;
    b.data.waiting = null;
  },
};

// One stilt goes high up and comes down: a ring to leap over
const stomp = {
  announces: 1.3, lasts: 0.8, life: 18,
  begin(b) { b.data.stomped = false; },
  warn(b, marks) {
    if (b.state !== 'announcing') return;
    marks.ring(b.at, 2.4);
    marks.circle(b.at, 3.2, b.announce);
  },
  during(b) {
    if (b.data.stomped || b.share < 0.25) return;
    b.data.stomped = true;
    b.wave(b.at.clone(), { pace: STOMP.pace, far: STOMP.far, reach: 0.9, life: stomp.life });
    b.tell('stomps', { at: b.at.clone() });
  },
};

// He bails out his bath, and everything in it comes down around her.
const junk = {
  announces: 1.6, lasts: 1.8, life: 14,
  begin(b, her) {
    b.data.spots = Array.from({ length: JUNK.count }, (_, i) => {
      const spot = her.feet.clone();
      if (i > 0) {
        const a = i * 2.4 + b.random();
        const far = 2.4 + (i % 3) * (JUNK.round / 3);
        spot.x += Math.cos(a) * far;
        spot.z += Math.sin(a) * far;
      }
      spot.y = b.floorAt(spot.x, spot.z);
      return spot;
    });
    b.data.thrown = 0;
  },
  warn(b, marks) {
    for (const spot of b.data.spots) marks.circle(spot, 1.1, b.state === 'announcing' ? b.announce : 1);
  },
  during(b) {
    const { data } = b;
    while (data.thrown < data.spots.length && b.age >= data.thrown * JUNK.apart) {
      const spot = data.spots[data.thrown++];
      const at = spot.clone().setY(spot.y + JUNK.high);
      const colors = ['#f4f1ea', '#e2b044', '#c8503c', '#7fb3d9'];
      b.shoot({ at, velocity: new THREE.Vector3(0, -(JUNK.high - 0.4) / JUNK.falls + (JUNK.gravity * JUNK.falls) / 2, 0), gravity: JUNK.gravity, reach: 1.1, life: junk.life, back: 90, color: colors[data.thrown % 4], size: 0.65, radius: 0.8 });
    }
  },
};

export const ATTACKS = { cabbages, charge, porridge, brave, stomp, junk };
