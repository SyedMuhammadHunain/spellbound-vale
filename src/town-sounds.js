// The living town and the animals: what is seen to move is heard in the same moment. The sounds are in sounds/town.js.
// It only looks at the game, once in each picture, and nothing in the game waits for it. What a region shows of its
// own it tells by `watch`. What is broken, burnt or cut down says nothing.
import { isDamaged } from './debris.js';
import { dryAt } from './ground.js';
import { PLACE } from './ring-place.js';
import { createSecrets, SECRETS } from './secrets.js';
import { TOWN } from './town.js';

// Sounds of every kind of building and thing that has one, see buildings.js and things.js
export const KIND_SOUNDS = {
  clockTower: ['town-bell', 'town-flags', 'town-lamp'], windmill: ['town-mill'], waterWheel: ['town-wheel', 'town-wheel-stuck'],
  sign: ['town-creak'], smithy: ['town-forge'], well: ['town-well', 'town-well-bucket'], roundWell: ['town-well', 'town-well-bucket'],
  leverWell: ['town-well', 'town-well-bucket'], boat: ['town-boat'], scarecrow: ['town-flags'], stall: ['town-market'], marketHall: ['town-market', 'town-flags'],
  lantern: ['town-lamp'], streetLamp: ['town-lamp'], ruinedTower: ['town-flags'], mill: ['town-flags'], weaver: ['town-flags'],
  // houses: their doors, shutters, lanterns, signs and washing, see HOUSE_PARTS
  inn: ['town-door-open'], cornerHouse: ['town-door-open'], gableHouse: ['town-door-open'], jettyHouse: ['town-door-open'], pottery: ['town-door-open'],
  candleShop: ['town-door-open'], bakery: ['town-door-open'], farmhouse: ['town-door-open'], barn: ['town-door-open'], shed: ['town-door-open'],
  greenhouse: ['town-door-open'], stiltHouse: ['town-door-open'], smokehouse: ['town-door-open'], cabin: ['town-door-open'], stoneHouse: ['town-door-open'],
};
const still = 'nothing of it moves; when it breaks, breaking is heard';
export const SILENT = {
  paving: still, bed: still, basket: still, field: 'its plants are heard in the wind, by the part of nature', fence: still, haystack: still, bale: still,
  cart: still, barrel: still, crate: still, jetty: still, fishRack: still, woodPile: still, stoneWall: still, bench: still, fallenWall: still,
  lookout: still, chapel: 'its little bell hangs still; a still bell is silent', gate: still, hall: still,
  fountain: 'its water is heard by the part of nature', springing: 'the water of the fountain, by the part of nature',
  // parts of a house
  room: 'a room is only the dark behind a door', still: 'the beam or arm that something hangs from', curtain: 'soft cloth indoors makes no sound',
  plant: 'vines and flowers rustle with the wind of the part of nature',
  butterfly: 'butterflies are silent', firefly: 'fireflies are silent',
};
export const MOTION_SOUNDS = {
  turning: ['town-mill'], wheeling: ['town-wheel'], telling: ['town-bell'], hanging: ['town-creak'], glowing: ['town-forge'],
  drawing: ['town-well'], tilting: ['town-well'], rocking: ['town-boat'], fluttering: ['town-flags'],
};
export const HOUSE_PARTS = {
  door: ['town-door-open', 'town-door-shut'], shutter: ['town-shutter', 'town-shutter-shut'], lantern: ['town-lamp', 'town-creak'],
  cloth: ['town-flags'], flag: ['town-flags'], sign: ['town-creak'],
};
export const ANIMALS = {
  parrot: ['animal-parrot', 'animal-parrot-flap'], 'white-deer': ['animal-deer', 'animal-deer-flees'], camel: ['animal-camel'],
  'stone-bird': ['animal-stone-birds', 'animal-stone-birds-up'],
  dragon: ['animal-dragon-wing', 'animal-dragon-yawn', 'animal-dragon-breath', 'animal-dragon-purr'],
};
// All else that is watched
export const WATCHED = {
  castle: ['town-gate-open', 'town-gate-shut', 'town-thorns'], pyramid: ['town-stone-door'], goblins: ['town-goblin-drum', 'town-goblin-hammer'],
  lying: ['town-shimmer'], quest: ['town-lantern-fly'],
  flames: ['town-flame', 'town-flame-flare', 'town-flame-out'], ring: ['town-ring-stone'],
  mirrors: ['town-mirror'], traps: ['town-trap-warn', 'town-trap-sand', 'town-trap-weight'],
  // heard from main.js, where they happen
  water: ['town-splash'], harvest: ['town-grass-cut'],
  // the gift of the King under the Sand, see golden-scarab.js
  scarab: ['animal-scarab'],
};

const ALL = [KIND_SOUNDS, MOTION_SOUNDS, HOUSE_PARTS, ANIMALS, WATCHED].flatMap((map) => Object.values(map).flat());

const FAR = 70; // metres; further off only the bell is looked at
const HOMES_NEAR = 35;
const QUARTER = Math.PI / 2;
const SAIL_PACE = 0.55; // radians a second, as in motion.js
const DRUM_BEAT = 0.31; // seconds: two beats in one swing of the drummer's arms, see goblin-shapes.js
const HAMMER_BEAT = 0.9;
const LAMPS_AT = 0.15; // height of the sun at which lamps are lit

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const whole = (piece) => piece.state === 'solid' && !piece.charred && !(piece.burning > 0) && !piece.thawed;
const isBroken = (site) => Boolean(site.isAwake && site.structure && isDamaged(site.structure));

export function createTownSounds({ sound, sites = [], houses = [], parrots = null, deer = null, gate = null, quests = null, things = null, flames: bowls = [], ring = () => false, random = Math.random }) {
  const before = new Map(); // key → what was seen last
  const loops = new Map(); // key → handle
  const wanted = new Map(); // key → [name, options], in this picture
  const due = new Map(); // key → time of the next call or knock
  const watched = new Map(); // key → a function that tells what a region shows
  const secrets = quests && createSecrets(quests, () => {});
  const houseParts = new WeakMap();
  const sitePieces = new WeakMap();
  const bunches = bunchesOf(sites.filter(({ kind }) => kind === 'stall' || kind === 'marketHall'));
  let feet = null;
  let isLoaded = false;

  // What it was in the last picture; the first time it is what it is now, so that nothing sounds at the start
  function was(key, now) {
    const old = before.has(key) ? before.get(key) : now;
    before.set(key, now);
    return old;
  }
  // True now and then, never in a regular rhythm: at least `least` seconds apart, and about `more` on top of that
  function now(key, least, more) {
    const next = () => sound.now + least + Math.min(3, -Math.log(1 - random() * 0.999)) * more;
    if (!due.has(key)) due.set(key, sound.now + random() * (least + more));
    if (sound.now < due.get(key)) return false;
    due.set(key, next());
    return true;
  }
  // True at each end of a swing that is wider than `from`
  function turns(key, angle, from) {
    const last = was(`${key}:angle`, angle);
    const way = Math.sign(angle - last);
    const old = was(`${key}:way`, way);
    return way !== 0 && old !== 0 && way !== old && Math.abs(last) > from;
  }
  const loop = (key, name, options) => wanted.set(key, [name, options]);
  const nearest = (list, count) => list.sort((a, b) => flat(a.at, feet) - flat(b.at, feet)).slice(0, count);

  function bunchesOf(stalls) {
    const made = [];
    for (const site of stalls) {
      const isTown = flat(site, TOWN) < TOWN.r;
      let one = made.find((bunch) => (isTown ? bunch.isTown : !bunch.isTown && flat(bunch.stalls[0], site) < 25));
      if (!one) made.push((one = { isTown, stalls: [] }));
      one.stalls.push(site);
    }
    return made.map(({ stalls: own }) => ({
      stalls: own,
      at: { x: own.reduce((s, p) => s + p.x, 0) / own.length, y: (own[0].y ?? 0) + 2, z: own.reduce((s, p) => s + p.z, 0) / own.length },
    }));
  }

  // Strong by day, gone at night, quieter in rain
  const trade = (look) => smooth((look.sun.y - 0.02) / 0.3) * (1 - 0.6 * (look.rain ?? 0));
  function murmur(key, at, share, pitch = 1) {
    if (share > 0.01 && flat(at, feet) < 60) loop(`market:${key}`, 'town-market', { at, loud: share, pitch });
  }

  // The pieces of a building or thing that show in the wind: flags, and the cloths of a scarecrow
  function wavingOf(site) {
    const structure = site.isAwake ? site.structure : null;
    if (structure) return structure.pieces.filter((p) => p.waves && whole(p));
    if (!sitePieces.has(site)) sitePieces.set(site, site.create().pieces.filter((p) => p.waves));
    return sitePieces.get(site);
  }

  const SITE = {
    turning(site, key) {
      const clock = site.clock ?? 0;
      const quarter = Math.floor((clock * SAIL_PACE) / QUARTER);
      const old = was(key, quarter);
      if (quarter > old) sound.play('town-mill', { at: { x: site.x, y: (site.y ?? 0) + (site.hub?.[1] ?? 6), z: site.z } });
    },
    wheeling(site, key) {
      const at = { x: site.x, y: (site.y ?? 0) + 1.5, z: site.z };
      if (site.isStuck) {
        if (now(`${key}:stuck`, 2, 2)) sound.play('town-wheel-stuck', { at });
        return;
      }
      const angle = site.angles?.wheel ?? 0;
      const third = Math.floor(angle / (Math.PI / 3));
      if (third !== was(key, third) && angle !== 0) sound.play('town-wheel', { at });
    },
    telling(site, key) {
      const angle = site.angles?.bell ?? 0;
      if (turns(key, angle, 0.12)) sound.play('town-bell', { at: { x: site.x, y: (site.y ?? 0) + 19, z: site.z }, loud: clamp(0.4 + Math.abs(angle), 0, 1) });
    },
    hanging(site, key) {
      const angle = site.angles?.board ?? 0;
      if (turns(key, angle, 0.16)) sound.play('town-creak', { at: { x: site.x, y: (site.y ?? 0) + 2.4, z: site.z }, loud: clamp(Math.abs(angle) * 1.5, 0.3, 1) });
    },
    glowing(site, key) {
      loop(key, 'town-forge', { at: { x: site.x, y: (site.y ?? 0) + 1.3, z: site.z } });
    },
    // The bucket goes down, is dipped, and comes up again
    drawing(site, key) {
      const at = { x: site.x, y: (site.y ?? 0) + 1.5, z: site.z };
      const isOut = site.since !== null && site.since !== undefined;
      const wasOut = was(`${key}:out`, isOut);
      const wasFull = was(`${key}:full`, Boolean(site.isFull));
      const draw = site.draw ?? 0;
      const rises = draw < was(`${key}:draw`, draw);
      const rose = was(`${key}:rises`, rises);
      if ((isOut && !wasOut) || (rises && !rose)) sound.play('town-well', { at });
      if (site.isFull && !wasFull) sound.play('town-well-bucket', { at });
    },
    rocking(site, key) {
      if (flat(site, feet) < 25 && now(key, 2.5, 3)) sound.play('town-boat', { at: { x: site.x, y: site.y ?? 0, z: site.z } });
    },
  };
  SITE.tilting = SITE.drawing;

  function lookAtSites({ look }) {
    const isLampTime = look.sun.y < LAMPS_AT;
    const isDusk = isLampTime && !was('lamps', isLampTime);
    let lamps = 0;
    const flags = [];
    for (const [i, site] of sites.entries()) {
      const far = flat(site, feet);
      if (far > (site.motion === 'telling' ? 230 : FAR)) continue;
      const key = `site:${i}`;
      if (SITE[site.motion] && !isBroken(site)) SITE[site.motion](site, key);
      if (isDusk && far < 22 && (site.kind === 'lantern' || site.kind === 'streetLamp') && !isBroken(site)) {
        sound.play('town-lamp', { at: { x: site.x, y: (site.y ?? 0) + 2.6, z: site.z }, delay: 0.25 * lamps++ });
      }
      if (far < 35 && KIND_SOUNDS[site.kind]?.includes('town-flags')) {
        const [piece] = wavingOf(site);
        if (piece) flags.push({ key, at: piece.home.position, loud: 0.4 });
      }
    }
    for (const bunch of bunches) {
      const open = bunch.stalls.filter((site) => !isBroken(site)).length / bunch.stalls.length;
      murmur(`${bunch.at.x}:${bunch.at.z}`, bunch.at, trade(look) * open);
    }
    return flags;
  }

  function partsOf(home) {
    const of = home.structure ?? home.asleep;
    if (!houseParts.has(of)) houseParts.set(of, Object.groupBy(of.pieces.filter((p) => p.lives), (p) => (p.lives.isWashing ? 'cloth' : p.lives.part)));
    return houseParts.get(of);
  }

  function lookAtHouses(flags) {
    for (const [i, home] of houses.entries()) {
      if (flat(home.center, feet) > HOMES_NEAR) continue;
      const key = `home:${i}`;
      const { state } = home;
      const parts = partsOf(home);
      const one = (part) => parts[part]?.find(whole);
      for (const piece of parts.door ?? []) {
        const { n } = piece.lives;
        const open = state.doors[n]?.open ?? 0;
        if (!whole(piece)) continue; // the other leaf of a double door may still hang
        const old = was(`${key}:door${n}`, open);
        if (old === 0 && open > 0) sound.play('town-door-open', { at: piece.position });
        if (old > 0 && open === 0) sound.play('town-door-shut', { at: piece.position });
      }
      for (const piece of parts.shutter ?? []) {
        const { n } = piece.lives;
        const closed = state.windows[n]?.closed ?? 0;
        const old = was(`${key}:shutter${n}:${piece.lives.way}`, closed);
        if (!whole(piece) || piece.lives.way < 0) continue; // one for the pair
        if ((old === 0 && closed > 0) || (old === 1 && closed < 1)) sound.play('town-shutter', { at: piece.position });
        if (closed !== old && (closed === 0 || closed === 1)) sound.play('town-shutter-shut', { at: piece.position });
      }
      const lamp = one('lantern');
      const lit = was(`${key}:lamp`, state.lamp > 0);
      if (lamp && state.lamp > 0 && !lit) sound.play('town-lamp', { at: lamp.position });
      const hung = one('sign') ?? lamp;
      if (turns(`${key}:swing`, state.swing, 0.2) && hung) sound.play('town-creak', { at: hung.position, loud: clamp(Math.abs(state.swing)) });
      const cloth = one('cloth') ?? one('flag');
      if (cloth) flags.push({ key, at: cloth.position, loud: clamp(state.wind - 0.15, 0.1, 1) });
      // In a storm the shutters bang
      const shutter = one('shutter');
      if (shutter && state.wind > 0.9 && now(`${key}:bang`, 1.2, 2.5)) sound.play('town-shutter-shut', { at: shutter.position, loud: clamp(state.wind - 0.4) });
    }
    for (const { key, at, loud } of nearest(flags, 3)) loop(`flags:${key}`, 'town-flags', { at, loud });
  }

  function lookAtParrots({ isRough }) {
    for (const [i, flock] of (parrots?.flocks ?? []).entries()) {
      const flies = was(`flock:${i}`, flock.isFlying);
      const lead = flock.birds[Math.floor(random() * flock.birds.length)];
      if (flock.isFlying && !flies) sound.play('animal-parrot', { at: lead.position });
      for (const [j, bird] of flock.birds.entries()) {
        const flew = was(`bird:${i}:${j}`, bird.isFlying);
        if (bird.isFlying !== flew) sound.play('animal-parrot-flap', { at: bird.position, loud: bird.isFlying ? 1 : 0.45 });
      }
      // At night, in rain and in snow they sit close and say nothing
      if (now(`call:${i}`, flock.isFlying ? 1.2 : 2.5, flock.isFlying ? 1.5 : 6) && (flock.isFlying || !isRough)) sound.play('animal-parrot', { at: lead.position });
    }
  }

  function lookAtDeer() {
    if (!deer) return;
    const flees = was('deer', deer.mode === 'flees');
    if (deer.mode === 'flees' && !flees) {
      sound.play('animal-deer-flees', { at: deer });
      sound.play('animal-deer', { at: deer });
    }
    if (deer.alpha > 0 && deer.mode !== 'flees' && deer.mode !== 'gone' && now('deer-call', 8, 9)) sound.play('animal-deer', { at: deer, loud: 0.6 });
  }

  function lookAtGate() {
    if (!gate) return;
    const angle = gate.angles?.left ?? 0;
    const old = was('gate', angle);
    const at = { x: gate.x, y: (gate.y ?? feet.y) + 2, z: gate.z };
    // It swings in little by little; at once, as for a saved game, nothing is seen to move
    if (old === 0 && angle > 0 && angle < 0.3) {
      sound.play('town-gate-open', { at });
      sound.play('town-thorns', { at });
    }
    if (old > 0.5 && angle === 0) sound.play('town-gate-shut', { at });
  }

  // Lost pages, Pim's hat and the lanterns of the lake
  function lookAtLying() {
    const lying = [];
    if (secrets) {
      for (const [id, at] of Object.entries(SECRETS)) if (!secrets.isFound(id) && !secrets.isHidden(id)) lying.push({ key: `page:${id}`, at });
    }
    if (things) {
      const { hat, lanterns } = things;
      if (hat.state === 'falling') loop('hat', 'town-flags', { at: hat.place, loud: 0.5, pitch: 1.5 });
      else if (hat.state !== 'taken') lying.push({ key: 'hat', at: hat.place });
      for (const own of lanterns) {
        const old = was(`lantern:${own.name}`, own.state);
        if (own.state === 'flying' && old === 'lost') sound.play('town-lantern-fly', { at: own.place });
        if (own.state === 'lost' && own.isShown) lying.push({ key: `lantern:${own.name}`, at: own.place });
      }
    }
    return lying;
  }

  // The three purple flames of the sixth quest: they burn, flare at the wrong spell, and go out
  function lookAtFlames() {
    for (const flame of bowls) {
      const isOut = quests?.haveOf('flame').includes(flame.id) ?? false;
      const wasOut = was(`flame:${flame.id}`, isOut);
      const flare = flame.flare ?? 0;
      const rises = flare > was(`flare:${flame.id}`, flare);
      const rose = was(`flare-rises:${flame.id}`, rises);
      const [wentOut, flared] = [isOut && !wasOut, rises && !rose];
      if (flat(flame, feet) > FAR) continue;
      if (wentOut) sound.play('town-flame-out', { at: flame });
      if (flared && !isOut) sound.play('town-flame-flare', { at: flame });
      if (!isOut && flat(flame, feet) < 30) loop(`flame:${flame.id}`, 'town-flame', { at: flame });
    }
  }

  const WATCH = {
    // The first rain in the desert, which no cloud of the land knows of
    'first-rain'(isOn) {
      const share = isOn ? dryAt(feet.x, feet.z) : 0;
      if (share > 0.05) loop('first-rain', 'rain-light', { loud: share });
    },
    // The mirrors of the pyramid: a click for each turn
    mirrors(list) {
      list.forEach(({ turns, at }, i) => {
        if (turns !== was(`mirror:${i}`, turns)) sound.play('town-mirror', { at });
      });
    },
    // Its traps: the sign of each, then what it does
    traps(list) {
      for (const { id, state, at } of list) {
        if (state === was(`trap:${id}`, state)) continue;
        if (state === 'warning') sound.play('town-trap-warn', { at });
        if (state === 'acting') sound.play(id === 'weight' ? 'town-trap-weight' : 'town-trap-sand', { at });
      }
    },
    shimmer(list, key, lying) { list.forEach((at, i) => lying.push({ key: `${key}:${i}`, at })); },
    'stone-doors'(doors) {
      doors.forEach(({ share, at }, i) => {
        const old = was(`stone-door:${i}`, share);
        if ((old === 0 && share > 0) || (old === 1 && share < 1)) sound.play('town-stone-door', { at });
      });
    },
    'temple-bell'({ angle, at }) {
      if (turns('temple-bell', angle, 0.05)) sound.play('town-bell', { at, pitch: 1.9, loud: clamp(angle < 0 ? -angle * 3 : angle * 3, 0.3, 0.7) });
    },
    kites(list) {
      list.forEach((at, i) => loop(`kite:${i}`, 'town-flags', { at, loud: 0.5, pitch: 1.3 }));
    },
    camels(list) {
      list.forEach((at, i) => {
        if (flat(at, feet) < 30 && now(`camel:${i}`, 7, 9)) sound.play('animal-camel', { at });
      });
    },
    'stone-birds'({ up, at }) {
      const old = was('stone-birds', up);
      if (up && !old) sound.play('animal-stone-birds-up', { at });
      if (up && now('stone-birds-call', 1.5, 2.5)) sound.play('animal-stone-birds', { at });
    },
    dragons(list) {
      for (const dragon of list) {
        const key = `dragon:${dragon.number}`;
        const at = dragon;
        if (flat(at, feet) > 220) continue;
        // One stroke of the wings for each time they come down from the top
        const stroke = Math.floor((dragon.beat - QUARTER) / (Math.PI * 2));
        if (stroke > was(`${key}:stroke`, stroke) && dragon.pose.flap > 0.4) sound.play('animal-dragon-wing', { at, size: Math.max(1, (dragon.size ?? 5) / 6) });
        const act = dragon.state === 'rest' ? dragon.act : dragon.state;
        const old = was(`${key}:act`, act);
        if (act !== old && act === 'yawn') sound.play('animal-dragon-yawn', { at });
        if (act !== old && act === 'stroked') sound.play('animal-dragon-purr', { at });
        const breath = Math.floor((dragon.clock * 1.4) / (Math.PI * 2));
        if (breath > was(`${key}:breath`, breath) && dragon.state === 'sleep') sound.play('animal-dragon-breath', { at });
      }
    },
    // The drums and the hammers of the goblins, in step with their arms
    goblins(list) {
      const busy = list.filter((g) => (g.clip === 'drum' || g.clip === 'work') && flat(g.at, feet) < 45);
      for (const [clip, name, beat] of [['drum', 'town-goblin-drum', DRUM_BEAT], ['work', 'town-goblin-hammer', HAMMER_BEAT]]) {
        const heard = [];
        for (const goblin of nearest(busy.filter((g) => g.clip === clip), busy.length)) {
          if (heard.length < 3 && heard.every((other) => flat(other.at, goblin.at) > 6)) heard.push(goblin); // one for each drum
        }
        for (const goblin of heard) {
          const count = Math.floor(goblin.clipTime / beat);
          if (count > was(`goblin:${goblin.id}:${clip}`, count)) sound.play(name, { at: goblin.at });
        }
      }
    },
    // The stalls of the goblin market, as sites of their region
    market(stalls, key, lying, look) {
      const [bunch] = bunchesOf(stalls);
      murmur('goblins', bunch.at, trade(look) * (stalls.filter((site) => !isBroken(site)).length / stalls.length), 1.25);
    },
  };

  function settle() {
    for (const [key, [name, options]] of wanted) {
      const one = loops.get(key);
      if (one) one.set(options);
      else loops.set(key, sound.loop(name, { ...options, fadeIn: 0.8 }));
    }
    for (const [key, one] of loops) {
      if (wanted.has(key)) continue;
      one.stop(0.6);
      loops.delete(key);
    }
    wanted.clear();
  }

  return {
    // read() is asked in every picture for what a region shows. key: a name of WATCH, or 'shimmer:<own>'
    watch(key, read) {
      watched.set(key, read);
    },
    // look: see day.js. isRough: night, rain or snow, as for the parrots. isAway: she is off the land. isPlaying: the game has begun
    update({ feet: her, look, isRough = false, isAway = false, isPlaying = true }) {
      feet = her;
      if (!isLoaded && isPlaying && sound.now > 0) { // else the first door, bell or call would be silent while its file is fetched
        isLoaded = true;
        sound.load?.([...new Set(ALL)]);
      }
      if (!isAway) {
        const flags = lookAtSites({ look });
        lookAtHouses(flags);
        lookAtParrots({ isRough });
        lookAtDeer();
        lookAtGate();
        lookAtFlames();
        if (ring()) loop('ring', 'town-ring-stone', { at: { x: PLACE.x, y: feet.y + 1, z: PLACE.z } });
        const lying = lookAtLying();
        for (const [key, read] of watched) WATCH[key.split(':')[0]](read(), key, lying, look);
        for (const { key, at } of nearest(lying.filter((one) => flat(one.at, feet) < 16 && Math.abs(one.at.y - feet.y) < 30), 2)) loop(`lying:${key}`, 'town-shimmer', { at });
      }
      settle();
    },
  };
}
