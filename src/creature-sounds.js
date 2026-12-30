// When the creatures and the bosses are heard, and what a boss leaves behind. The sounds themselves are in
// sounds/creatures.js and sounds/bosses.js. No graphics here.
// Nothing is told by the game: every picture it looks at what each one does, so that a warning begins in the very
// picture in which its sign is first seen (call update() after the fight has moved and before the picture is drawn),
// and no loop can outlive its owner.
import { KINDS } from './creatures.js';
import { ATTACKS } from './raja.js';
import bossList, { BLOWS, BODIES } from './sounds/bosses.js';
import creatureList from './sounds/creatures.js';

const HURT = 3; // life: less than this at once is not cried about (fire eats slowly)
const AGAIN = { hurt: 0.45, call: 0.4, goblin: 0.25, end: 0.3 }; // seconds
const IDLE = [6, 14]; // seconds between the calls of one that goes about
const BIG = 100; // life: those breathe and step
const STRIDE = 2; // metres
const WARN = 0.03; // seconds in which a warning is there
const CROWD = 30; // metres: the goblins that make the murmur
const BUSY = ['chase', 'announcing', 'attacking', 'cheering', 'scatter'];
const CHATTER = { busy: [0.35, 0.9], calm: [2, 5] }; // seconds from one voice of the crowd to the next
const TRAILS = 3; // hazards heard at once

// What a hazard of a boss is, see boss.js. A wave has only a place and a size.
const hazardName = (h) => `hazard-${h.statue ? 'walker' : h.isImage ? 'image' : h.kind ?? (typeof h.r === 'number' && !h.hit ? 'wave' : '')}`;
const recorded = (list, start = '') => Object.keys(list).filter((name) => name.startsWith(start) && list[name].files);

const goblinName = (goblin) => (goblin.kind === 'barrel' ? 'goblin-barrel' : 'goblin');
// As the sign fills, the warning grows and climbs
const grown = (share) => ({ loud: 0.6 + 0.4 * share, pitch: 0.9 + 0.25 * share });

const HIM = { hurt: 1.2, laugh: 9 }; // seconds between two cries of a boss, and two laughs
const BOSS_HURT = 0.005; // share of his life: less at once is not cried about
const STOPPED = ['stunned', 'frozen', 'calm', 'changing', 'dead']; // his attack is broken off

// bosses(), raja(): the rules of the one who is fought now, or nothing (see boss.js and raja.js)
export function createCreatureSounds({ sound, combat, player, bosses = () => null, raja = () => null, random = Math.random }) {
  const known = new Map(); // creature → what it was, and its loops
  const goblins = new Map(); // goblin → { state, warn }
  let list = null; // of goblins, see watch
  let murmur = null;
  let chatterAt = 0;
  let isFetched = false; // the recordings of the creatures
  const trails = new Map(); // hazard → its loop
  const last = {};

  const may = (what, apart) => {
    if (sound.now - (last[what] ?? -Infinity) < apart) return false;
    last[what] = sound.now;
    return true;
  };
  const between = ([least, most]) => least + random() * (most - least);

  const placeOf = ({ at, up = 0, kind }) => ({ x: at.x, y: at.y + up + (KINDS[kind]?.half ?? 0.9), z: at.z });
  const warning = (name, at) => sound.loop(`creature-${name}-warn`, { at, ...grown(0), fadeIn: WARN });
  function hush(one) {
    one.warn?.stop(0.08);
    one.warn = null;
  }
  function drop(one) {
    hush(one);
    one.breath?.stop(0.4);
    one.breath = null;
  }

  // A blow, and the recorded voice that goes with it
  function blow(name, at) {
    sound.play(`creature-${name}-blow`, { at });
    if (creatureList[`creature-${name}-cry`]) sound.play(`creature-${name}-cry`, { at });
  }

  function creature(c) {
    const at = placeOf(c);
    let one = known.get(c);
    if (!one) {
      one = { state: null, age: 0, life: c.life, warn: null, breath: null, x: c.at.x, z: c.at.z, walked: 0, idle: sound.now + between(IDLE) };
      known.set(c, one);
      sound.play(`creature-${c.kind}-call`, { at });
      if (c.full >= BIG) one.breath = sound.loop(`creature-${c.kind}-breath`, { at });
    }
    // An attack may follow another at once: the age says that it is a new one
    const isNew = c.state !== one.state || c.age < one.age;
    if (isNew) {
      hush(one);
      if (c.state === 'announcing') one.warn = warning(c.kind, at);
      else if (c.state === 'attacking') blow(c.kind, at);
    }
    one.state = c.state;
    one.age = c.age;
    one.warn?.set({ at, ...grown(c.announce) }, 0.03);
    one.breath?.set({ at });
    if (one.life - c.life >= HURT && c.isAlive) {
      if (sound.now - (one.hurtAt ?? -Infinity) >= AGAIN.hurt) {
        one.hurtAt = sound.now;
        sound.play(`creature-${c.kind}-hurt`, { at });
      }
      one.life = c.life;
    }
    if (c.full >= BIG) {
      one.walked += Math.hypot(c.at.x - one.x, c.at.z - one.z);
      if (one.walked >= STRIDE && c.state === 'roaming') sound.play(`creature-${c.kind}-step`, { at });
      if (one.walked >= STRIDE) one.walked = 0;
    }
    one.x = c.at.x;
    one.z = c.at.z;
    if (c.state === 'roaming' && sound.now >= one.idle) {
      one.idle = sound.now + between(IDLE);
      if (may('idle', 2)) sound.play(`creature-${c.kind}-call`, { at, loud: 0.5 });
    }
    one.at = at;
  }

  function creatures() {
    const awake = combat.pack.creatures;
    for (const c of awake) creature(c);
    for (const [c, one] of known) {
      if (awake.includes(c)) continue;
      drop(one);
      known.delete(c);
      if (!c.isAlive) sound.play(`creature-${c.kind}-end`, { at: placeOf(c) });
    }
  }

  function goblin(g) {
    let one = goblins.get(g);
    if (!one) goblins.set(g, one = { state: g.state, warn: null });
    const name = goblinName(g);
    if (g.state !== one.state) {
      hush(one);
      const play = (part, what, apart) => { if (may(what, apart)) sound.play(`creature-${name}-${part}`, { at: g.at }); };
      if (g.state === 'announcing') one.warn = warning(name, g.at);
      else if (g.state === 'attacking') blow(name, g.at);
      else if (g.state === 'flying') play('hurt', 'goblin', AGAIN.goblin);
      else if (g.state === 'hiding') play('end', 'end', AGAIN.end);
      else if (g.state === 'chase' && (one.state === 'home' || one.state === 'wander')) play('call', 'call', AGAIN.call);
      one.state = g.state;
    }
    one.warn?.set({ at: g.at, ...grown(g.announce ?? 0) }, 0.03);
  }

  // All of them together: one murmur in the middle of those near her, louder when they are up and about
  function crowd() {
    const near = [];
    let busy = 0;
    const middle = { x: 0, y: 0, z: 0 };
    for (const g of list) {
      goblin(g);
      if (Math.hypot(g.at.x - player.feet.x, g.at.z - player.feet.z) > CROWD) continue;
      near.push(g);
      if (BUSY.includes(g.state)) busy++;
      middle.x += g.at.x;
      middle.y += g.at.y;
      middle.z += g.at.z;
    }
    const count = near.length;
    const at = count ? { x: middle.x / count, y: middle.y / count + 1, z: middle.z / count } : undefined;
    const loud = count < 3 ? 0 : Math.min(1, 0.2 + busy / 10);
    if (!murmur && loud > 0) murmur = sound.loop('creature-goblin-crowd', { at, loud, fadeIn: 1 });
    else murmur?.set({ at, loud }, 0.6);
    // and out of it one voice now and then
    const apart = busy ? CHATTER.busy : CHATTER.calm;
    chatterAt = Math.min(chatterAt, sound.now + apart[1]); // when they get up, at once livelier
    if (loud === 0 || sound.now < chatterAt) return;
    chatterAt = sound.now + between(apart);
    sound.play('creature-goblin-chatter', { at: near[Math.floor(random() * count)].at, loud: busy ? 1 : 0.6 });
  }

  // ---- The bosses ----
  let him = null; // the one who is fought: { b, id, state, age, life, breath, signs, blows }

  const placeOfHim = (b, id) => ({ x: b.at.x, y: b.at.y + (b.up ?? 0) + BODIES[id].high, z: b.at.z });

  function endSigns() {
    for (const one of him.signs) one.voice.stop(0.1);
    him.signs = [];
  }
  function leaveHim() {
    endSigns();
    him.breath?.stop(1);
    if (him.b.life <= 0 && him.state !== 'dead') sound.play(`boss-${him.id}-end`, { at: him.at });
    him = null;
  }

  // The attack that begins: a warning for each of them (two may come at once)
  function warn(at) {
    const { b, id } = him;
    for (const name of b.running ?? [b.attack]) {
      const lasts = (b.def?.attacks ?? ATTACKS)[name].lasts;
      him.signs.push({ name, lasts, voice: sound.loop(`boss-${id}-${name}-warn`, { at, ...grown(0), fadeIn: WARN }) });
    }
  }
  function strike(at) {
    him.blows = him.signs.flatMap(({ name, lasts }) => ['blow', 'cry']
      .filter((part) => bossList[`boss-${him.id}-${name}-${part}`])
      .map((part) => sound.play(`boss-${him.id}-${name}-${part}`, { at, delay: BLOWS[him.id][name].hit * lasts })));
  }

  function boss() {
    const b = raja() ?? bosses() ?? null;
    if (him && him.b !== b) leaveHim();
    if (!b) return;
    const id = b.def?.id ?? 'raja';
    const body = BODIES[id];
    if (!body) return;
    const at = placeOfHim(b, id);
    const play = (part, more) => sound.play(`boss-${id}-${part}`, { at, ...more });
    if (!him) {
      him = { b, id, state: b.state, age: b.age, life: b.life, x: b.at.x, z: b.at.z, walked: 0, wing: 0, herLife: combat.fight?.life, signs: [], blows: [], breath: null };
      if (b.state !== 'dead') him.breath = sound.loop(`boss-${id}-breath`, { at, fadeIn: 1 });
    }
    him.at = at;
    if (!him.isFetched && sound.now > 0) {
      him.isFetched = true;
      sound.load(recorded(bossList, `boss-${id}-`));
    }
    const isNew = b.state !== him.state || b.age < him.age;
    if (isNew) {
      if (b.state === 'announcing') {
        endSigns();
        warn(at);
      } else if (b.state === 'attacking') strike(at);
      else if (STOPPED.includes(b.state)) {
        endSigns();
        for (const voice of him.blows) voice?.stop(0.1);
      }
      if (b.state === 'changing' || (him.state === 'waiting' && b.state !== 'waiting')) play('roar');
      if (b.state === 'dead') {
        play('end');
        him.breath?.stop(2);
        him.breath = null;
      }
    }
    // Each warning lasts as long as its sign: through the announcement and as long as its own attack goes on
    him.signs = him.signs.filter((one) => {
      const isOn = b.state === 'announcing' || (b.state === 'attacking' && b.age < one.lasts);
      if (isOn) one.voice.set({ at, ...grown(b.state === 'announcing' ? b.announce : 1) }, 0.03);
      else one.voice.stop(0.1);
      return isOn;
    });
    him.breath?.set({ at });
    const full = b.full ?? 1;
    if (him.life - b.life >= full * BOSS_HURT && b.life > 0) {
      if (may('his hurt', HIM.hurt)) play('hurt');
      him.life = b.life;
    }
    // He laughs when he has hit her
    const herLife = combat.fight?.life;
    if (body.laugh && b.state !== 'dead' && herLife < him.herLife && may('his laugh', HIM.laugh)) play('laugh', { delay: 0.5 });
    him.herLife = herLife;

    const isStill = ['waiting', 'frozen', 'stunned', 'dead'].includes(b.state);
    him.walked += Math.hypot(b.at.x - him.x, b.at.z - him.z);
    if (body.step && him.walked >= body.step) {
      // a leap or a new place is no step
      if (him.walked < body.step * 2 && !(b.up > 0.5) && !(b.data?.up > 0.5) && b.state !== 'changing') play('step');
      him.walked = 0;
    }
    if (body.wing && !isStill && sound.now >= him.wing) {
      him.wing = sound.now + body.wing;
      play('wing');
    }
    him.x = b.at.x;
    him.z = b.at.z;
    him.state = b.state;
    him.age = b.age;
  }

  // What he has left on the floor: the three nearest are heard, each as long as it is there
  function hazards() {
    const b = him?.b;
    const far = (h) => Math.hypot(h.at.x - player.feet.x, h.at.z - player.feet.z);
    const heard = (b && b.state !== 'dead' ? b.hazards ?? [] : [])
      .filter((h) => h.at && !h.isGone && !h.isDown && bossList[hazardName(h)])
      .sort((p, q) => far(p) - far(q))
      .slice(0, TRAILS);
    for (const [hazard, voice] of trails) {
      if (heard.includes(hazard)) continue;
      voice.stop(0.4);
      trails.delete(hazard);
    }
    for (const hazard of heard) {
      const at = { x: hazard.at.x, y: hazard.at.y + 0.5, z: hazard.at.z };
      const loud = hazard.isStopped ? 0.2 : 1;
      if (trails.has(hazard)) trails.get(hazard).set({ at, loud }, 0.1);
      else trails.set(hazard, sound.loop(hazardName(hazard), { at, loud, fadeIn: 0.4 }));
    }
  }

  function forgetGoblins() {
    for (const one of goblins.values()) hush(one);
    goblins.clear();
    murmur?.stop(1);
    murmur = null;
  }

  return {
    // The goblins of the town: a list of { kind, state, at, announce }, or null when they are put away
    watch(next) {
      forgetGoblins();
      list = next;
      // what they are at now is not news
      for (const g of list ?? []) goblins.set(g, { state: g.state, warn: null });
    },
    // Once for each picture, after the fight has moved. isPlaying: the game has begun
    update({ isPlaying = true } = {}) {
      if (!isFetched && isPlaying && sound.now > 0) {
        isFetched = true;
        sound.load(recorded(creatureList));
      }
      creatures();
      if (list) crowd();
      boss();
      hazards();
    },
  };
}
