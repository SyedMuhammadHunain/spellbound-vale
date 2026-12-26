// What the goblins of Clatterburg do: at home they drum, hammer, cheer and pull faces; in a fight a few run at her.
// Only rules, nothing is drawn (goblin-view.js does that). Nobody is ever taken away: who is hit flies,
// bounces, sits up dizzy, and after some hits he has had enough. Attacks: goblin-attacks.js, spells: goblin-magic.js.
import * as THREE from 'three';
import { createAttacks } from './goblin-attacks.js';
import { FACES, HATS, PROPS } from './goblin-shapes.js';

export const COUNT = 72;
export const THINKERS = 8; // at once
const THINKS_EVERY = 0.25; // seconds
const SEES = 28; // metres: from there one joins the fight
const BRAVE_NEAR = 11; // metres from a drum
const PACE = { walk: 1.1, run: 3.6, flee: 4.6 };
export const KEEPS = 1.25; // metres that a grubber keeps to her
const APART = 0.7; // metres between two that run
const GRAVITY = 17;
const BOUNCES_FROM = 6; // metres a second, downwards
const LIES = 0.5;
const DIZZY = 2.2;
const BOWLS_WITHIN = 0.85; // metres
const HIGH_AS_WALL = 3; // metres: who flies higher gets over

// One of every so many of each kind, so that they are well mixed
const KIND_OF = (i) => (i % 8 === 3 ? 'drummer' : i % 5 === 1 ? 'barrel' : 'grubber');
const SKINS = ['#8fbf4d', '#a9c646', '#6fae62', '#bdb84a', '#7cc476', '#97b556', '#5f9f6e', '#c3ad52'];
const CLOTHS = ['#c0512f', '#e0a52c', '#8a4e8c', '#2f8a8a', '#9a7038', '#b23a44', '#4f6fb0', '#d06a86', '#6f8f3a'];
const SECONDS = ['#6b4a38', '#4d5c7a', '#7a3f3a', '#56683c', '#8a7350', '#5a4668'];
const AT_HOME = { drum: 'drum', work: 'work', cheer: 'cheer', tease: 'tease', idle: 'idle' };
const DOES = ['idle', 'work', 'cheer', 'idle', 'tease', 'work', 'idle'];

const { clamp } = THREE.MathUtils;
export const headingTo = (dx, dz) => Math.atan2(-dx, -dz); // as facing is everywhere: 0 is towards -z
const turnTo = (from, to, most) => from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);

// Whether the way from a to b crosses a wall [x0, z0, x1, z1]
export function crosses([x0, z0, x1, z1], ax, az, bx, bz) {
  const side = (px, pz, qx, qz, rx, rz) => Math.sign((qx - px) * (rz - pz) - (qz - pz) * (rx - px));
  return side(x0, z0, x1, z1, ax, az) !== side(x0, z0, x1, z1, bx, bz) && side(ax, az, bx, bz, x0, z0) !== side(ax, az, bx, bz, x1, z1);
}

// Without homes, they stand in loose rings around the middle.
function ringHomes(count, middle, radius, random) {
  return Array.from({ length: count }, (_, i) => {
    const angle = i * 2.4;
    const far = 4 + Math.sqrt(i / count) * Math.min(18, radius - 5) + random();
    return { x: middle.x + Math.cos(angle) * far, z: middle.z + Math.sin(angle) * far };
  });
}

// places: { middle, radius, homes: [{ x, z, does, face, kind }], walls: [[x0, z0, x1, z1]], circles: [{ x, z, r }], water: { x, z } }
// fight: see fight.js. tell(what, goblin) for pictures.
export function createGoblins({ places, fight, floorAt, random = Math.random, count = COUNT, tell = () => {} }) {
  const { middle, radius, walls = [], circles = [], water = middle } = places;
  const homes = places.homes ?? ringHomes(count, middle, radius, random);
  const pick = (list) => list[Math.floor(random() * list.length)];
  let untilThink = 0;
  let time = 0;

  const goblins = Array.from({ length: count }, (_, i) => {
    const home = homes[i % homes.length];
    const kind = home.kind ?? KIND_OF(i);
    const does = home.does ?? (kind === 'drummer' ? 'drum' : DOES[i % DOES.length]);
    const size = 0.86 + random() * 0.28;
    return {
      id: i, kind, does, home,
      size: does === 'small' ? 0.82 : size,
      at: new THREE.Vector3(home.x, floorAt(home.x, home.z), home.z),
      velocity: new THREE.Vector3(),
      up: 0, vy: 0, facing: home.face ?? random() * 6.28, roll: 0, pitch: 0,
      state: 'home', age: 0, lasts: 0, announce: 0,
      hits: 0, isDisarmed: false, isThinking: false, isBrave: false,
      clip: 'idle', clipTime: random() * 3,
      hat: pick([HATS.pot, HATS.cap, HATS.cap, HATS.feather, HATS.tuft, HATS.none]),
      face: FACES.grin, prop: PROPS.weapon,
      looks: [0.82 + random() * 0.5, 0.75 + random() * 0.65, 0.92 + random() * 0.2, 0.85 + random() * 0.4],
      skin: new THREE.Color(pick(SKINS)), cloth: new THREE.Color(pick(CLOTHS)), second: new THREE.Color(pick(SECONDS)),
      spot: new THREE.Vector2(home.x, home.z), // where it wanders to
      bowls: false,
    };
  });
  for (const goblin of goblins) goblin.own = { hat: goblin.hat, skin: goblin.skin.clone() };

  const limit = (goblin) => (goblin.kind === 'grubber' ? 2 : 3);
  const isStanding = (goblin) => ['home', 'wander', 'chase', 'rest', 'scatter', 'mending'].includes(goblin.state);

  function go(goblin, state, lasts = Infinity) {
    if (state !== 'attacking' && state !== 'announcing') fight.endTurn(goblin);
    Object.assign(goblin, { state, age: 0, lasts });
    tell(state, goblin);
  }

  // Walls stop one, but one may slide along them.
  function step(goblin, dx, dz) {
    const { at } = goblin;
    const blocked = (bx, bz) => walls.some((wall) => crosses(wall, at.x, at.z, bx, bz));
    // It looks a little further than it goes, so that it stops before the wall and not in it.
    const free = (x, z) => !blocked(at.x + x + Math.sign(x) * 0.25, at.z + z + Math.sign(z) * 0.25) && !blocked(at.x + x, at.z + z);
    let done = true;
    if (!free(dx, dz)) {
      done = false;
      if (free(dx, 0)) dz = 0;
      else if (free(0, dz)) dx = 0;
      else return false;
    }
    at.x += dx;
    at.z += dz;
    for (const c of circles) { // round what stands there
      const apart = Math.hypot(at.x - c.x, at.z - c.z);
      if (apart >= c.r || apart < 0.01) continue;
      at.x = c.x + ((at.x - c.x) / apart) * c.r;
      at.z = c.z + ((at.z - c.z) / apart) * c.r;
    }
    const [ox, oz] = [at.x - middle.x, at.z - middle.z];
    const out = Math.hypot(ox, oz);
    if (out > radius) {
      at.x = middle.x + (ox / out) * radius;
      at.z = middle.z + (oz / out) * radius;
    }
    at.y = floorAt(at.x, at.z);
    return done;
  }

  // Runs or walks to a place. Returns how far it still is.
  function head(goblin, x, z, pace, dt, keep = 0) {
    const [dx, dz] = [x - goblin.at.x, z - goblin.at.z];
    const far = Math.hypot(dx, dz);
    if (far > 0.05) goblin.facing = turnTo(goblin.facing, headingTo(dx, dz), 9 * dt);
    const go = clamp(far - keep, 0, pace * dt);
    if (go > 0) step(goblin, (dx / far) * go, (dz / far) * go);
    return far;
  }

  // Off it goes. bowls: it knocks over who it meets.
  function launch(goblin, velocity, { bowls = false } = {}) {
    goblin.velocity.set(velocity.x, 0, velocity.z);
    goblin.vy = velocity.y;
    goblin.bowls = bowls;
    goblin.face = FACES.shout;
    goblin.spinsBy = (random() < 0.5 ? -1 : 1) * (6 + random() * 5);
    goblin.up = Math.max(goblin.up, 0.05);
    go(goblin, 'flying');
  }

  function land(goblin) {
    Object.assign(goblin, { up: 0, roll: 0, pitch: 0, vy: 0, bowls: false });
    goblin.velocity.set(0, 0, 0);
    goblin.face = FACES.dizzy;
    tell('lands', goblin);
    go(goblin, 'down', LIES);
  }

  function fly(goblin, dt) {
    goblin.vy -= GRAVITY * dt;
    goblin.up += goblin.vy * dt;
    goblin.pitch += goblin.spinsBy * dt;
    goblin.roll += goblin.spinsBy * 0.4 * dt;
    const { velocity } = goblin;
    if (goblin.up > HIGH_AS_WALL) {
      goblin.at.x += velocity.x * dt;
      goblin.at.z += velocity.z * dt;
      goblin.at.y = floorAt(goblin.at.x, goblin.at.z);
    } else if (!step(goblin, velocity.x * dt, velocity.z * dt)) velocity.multiplyScalar(-0.4);
    if (goblin.bowls) bowl(goblin);
    if (goblin.up > 0) return;
    goblin.up = 0;
    if (-goblin.vy < BOUNCES_FROM) return land(goblin);
    goblin.vy *= -0.42;
    velocity.multiplyScalar(0.55);
    tell('bounces', goblin);
  }

  // Whoever is in the way goes over too.
  function bowl(goblin) {
    const speed = goblin.velocity.length();
    if (speed < 3 || goblin.up > 1.4) return;
    for (const other of goblins) {
      if (other === goblin || !isStanding(other) && other.state !== 'announcing') continue;
      if (Math.hypot(other.at.x - goblin.at.x, other.at.z - goblin.at.z) > BOWLS_WITHIN) continue;
      const side = random() - 0.5;
      launch(other, { x: goblin.velocity.x * 0.6 - goblin.velocity.z * side, y: 4 + random() * 2, z: goblin.velocity.z * 0.6 + goblin.velocity.x * side });
      other.hits += 1;
      tell('bowled', other);
    }
  }

  // Up again, or enough for today
  function getUp(goblin) {
    goblin.hat = goblin.own.hat;
    goblin.skin.copy(goblin.own.skin);
    if (goblin.hits >= limit(goblin) || goblin.isDisarmed) {
      goblin.face = FACES.grin;
      return go(goblin, 'hiding');
    }
    goblin.face = FACES.grin;
    goblin.prop = PROPS.weapon;
    go(goblin, 'home');
  }

  const attacks = createAttacks({ goblins, fight, go, step, head, random, tell });

  // Who fights: the nearest that can. All others stay at their things.
  function think(her) {
    const able = goblins.filter((g) => (isStanding(g) || g.state === 'announcing' || g.state === 'attacking') && g.kind !== 'drummer' && g.hits < limit(g) && !g.isDisarmed);
    const far = (g) => Math.hypot(g.at.x - her.feet.x, g.at.z - her.feet.z) - (g.isThinking ? 4 : 0); // who has begun stays with it
    const chosen = fight.isOn && !crowd.isCalm ? able.filter((g) => far(g) < SEES).sort((a, b) => far(a) - far(b)).slice(0, THINKERS) : [];
    const drums = goblins.filter((g) => g.kind === 'drummer' && g.clip === 'drum');
    for (const goblin of goblins) {
      const is = chosen.includes(goblin);
      if (goblin.isThinking && !is && ['chase', 'rest'].includes(goblin.state)) go(goblin, 'home');
      goblin.isThinking = is;
      if (!is) continue;
      goblin.isBrave = drums.some((d) => d.at.distanceTo(goblin.at) < BRAVE_NEAR);
      if (goblin.state === 'home' || goblin.state === 'wander') go(goblin, 'chase');
    }
  }

  // Those that run do not stand in one another.
  function spread() {
    const running = goblins.filter((g) => g.isThinking && g.state === 'chase');
    for (let i = 0; i < running.length; i++) for (let j = i + 1; j < running.length; j++) {
      const [a, b] = [running[i], running[j]];
      const [dx, dz] = [b.at.x - a.at.x, b.at.z - a.at.z];
      const far = Math.hypot(dx, dz);
      if (far >= APART || far < 0.001) continue;
      const push = (APART - far) / far / 2;
      step(a, -dx * push, -dz * push);
      step(b, dx * push, dz * push);
    }
  }

  function atHome(goblin, dt, her) {
    const { home } = goblin;
    if (goblin.state === 'wander') {
      const far = head(goblin, goblin.spot.x, goblin.spot.y, PACE.walk, dt);
      goblin.clip = 'walk';
      if (far < 0.3 || goblin.age > 5) go(goblin, 'home');
      return;
    }
    const far = Math.hypot(home.x - goblin.at.x, home.z - goblin.at.z);
    if (far > 1.6) {
      head(goblin, home.x, home.z, PACE.run * 0.7, dt);
      goblin.clip = 'run';
      if (goblin.age > 12) goblin.age = 0;
      return;
    }
    // In peace some of them take up a broom.
    const sweeps = crowd.isPeaceful && goblin.id % 3 === 0 && goblin.kind !== 'drummer';
    goblin.prop = sweeps ? PROPS.broom : PROPS.weapon;
    goblin.clip = sweeps ? 'sweep' : AT_HOME[goblin.does] ?? 'idle';
    goblin.face = goblin.does === 'cheer' ? FACES.shout : goblin.does === 'tease' ? FACES.tongue : FACES.grin;
    if (home.face !== undefined) goblin.facing = turnTo(goblin.facing, home.face, 3 * dt);
    else if (goblin.does === 'cheer' || goblin.does === 'tease') goblin.facing = turnTo(goblin.facing, headingTo(her.feet.x - goblin.at.x, her.feet.z - goblin.at.z), 2 * dt);
    if (goblin.does === 'idle' && goblin.age > 3 && random() < dt * 0.3) {
      goblin.spot.set(home.x + (random() - 0.5) * 3, home.z + (random() - 0.5) * 3);
      go(goblin, 'wander');
    }
  }

  const DOING = {
    home: atHome,
    wander: atHome,
    chase(goblin, dt, her) {
      const keep = goblin.kind === 'barrel' ? 5 : goblin.isBrave ? KEEPS : 3.2; // without a drum they only dare so far
      const far = head(goblin, her.feet.x, her.feet.z, PACE.run, dt, keep);
      const isThere = far < keep + 0.35;
      goblin.clip = isThere ? (goblin.isBrave ? 'idle' : 'tease') : 'run';
      goblin.face = isThere && !goblin.isBrave ? FACES.tongue : FACES.angry;
      attacks.consider(goblin, far, her);
    },
    rest(goblin, dt, her) {
      goblin.clip = 'tease';
      goblin.face = FACES.tongue;
      goblin.facing = turnTo(goblin.facing, headingTo(her.feet.x - goblin.at.x, her.feet.z - goblin.at.z), 4 * dt);
      if (goblin.age > goblin.lasts) go(goblin, goblin.isThinking ? 'chase' : 'home');
    },
    announcing: (goblin, dt, her) => attacks.announcing(goblin, dt, her),
    attacking: (goblin, dt, her) => attacks.attacking(goblin, dt, her),
    scatter(goblin, dt) {
      head(goblin, goblin.spot.x, goblin.spot.y, PACE.flee, dt);
      goblin.clip = 'run';
      goblin.face = FACES.shout;
      if (goblin.age > goblin.lasts) go(goblin, 'home');
    },
    flying(goblin, dt) {
      goblin.clip = 'fly';
      fly(goblin, dt);
    },
    down(goblin) {
      goblin.clip = 'dizzy';
      if (goblin.age > goblin.lasts) go(goblin, 'dizzy', DIZZY);
    },
    dizzy(goblin) {
      goblin.clip = 'dizzy';
      if (goblin.age > goblin.lasts) getUp(goblin);
    },
    // He has had enough: home, and there he hides.
    hiding(goblin, dt) {
      const far = head(goblin, goblin.home.x, goblin.home.z, PACE.run, dt);
      goblin.clip = far > 1.2 ? 'run' : goblin.id % 2 ? 'cower' : 'dizzy';
      goblin.face = far > 1.2 ? FACES.shout : FACES.grin;
      goblin.prop = PROPS.none;
      if (!fight.isOn && goblin.age > 6) heal(goblin);
    },
    // Up with the arms: at her magic, or because the old drum says so
    cheering(goblin, dt, her) {
      goblin.clip = 'cheer';
      goblin.face = FACES.shout;
      goblin.facing = turnTo(goblin.facing, headingTo(her.feet.x - goblin.at.x, her.feet.z - goblin.at.z), 4 * dt);
      if (goblin.age > goblin.lasts) go(goblin, 'home');
    },
    // To the hole in the wall, and there it hammers, see goblin-mend.js
    mending(goblin, dt) {
      const far = head(goblin, goblin.spot.x, goblin.spot.y, PACE.run * 0.6, dt);
      goblin.prop = PROPS.weapon;
      goblin.face = FACES.grin;
      goblin.clip = far < 1.2 ? 'work' : 'run';
      if (goblin.age > goblin.lasts) go(goblin, 'home');
    },
    // goblin-magic.js moves it, or a scene does
    held() {},
  };

  function heal(goblin) {
    Object.assign(goblin, { hits: 0, isDisarmed: false, prop: PROPS.weapon, hat: goblin.own.hat, face: FACES.grin });
    goblin.skin.copy(goblin.own.skin);
    go(goblin, 'home');
  }

  const crowd = {
    isCalm: false, // the King's hour, or peace: nobody is after her
    isPeaceful: false, // their King is beaten: they sweep and mend
    goblins,
    water,
    get dangers() { return attacks.dangers; },
    launch,
    go,
    step,
    head,
    heal,
    getUp,
    bowl,
    limit,
    isStanding,
    cheer(point, reach, seconds) {
      for (const goblin of goblins) {
        if (!['home', 'wander'].includes(goblin.state) || Math.hypot(goblin.at.x - point.x, goblin.at.z - point.z) > reach) continue;
        go(goblin, 'cheering', seconds + random() * 0.5);
      }
    },
    // Her magic is near: they run from it.
    scare(point, reach) {
      for (const goblin of goblins) {
        if (!isStanding(goblin)) continue;
        const [dx, dz] = [goblin.at.x - point.x, goblin.at.z - point.z];
        const far = Math.hypot(dx, dz);
        if (far > reach) continue;
        goblin.spot.set(goblin.at.x + (dx / (far || 1)) * 5, goblin.at.z + (dz / (far || 1)) * 5);
        go(goblin, 'scatter', 1 + random());
      }
    },
    get time() { return time; },
    update(dt, her) {
      time += dt;
      if ((untilThink -= dt) <= 0) {
        untilThink = THINKS_EVERY;
        think(her);
      }
      for (const goblin of goblins) {
        goblin.age += dt;
        goblin.clipTime += dt;
        (DOING[goblin.state] ?? DOING.held)(goblin, dt, her);
      }
      spread();
      attacks.update(dt, her);
    },
  };
  return crowd;
}
