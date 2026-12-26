// When the creatures are heard. The sounds themselves are in sounds/creatures.js. No graphics here.
// Nothing is told by the game: every picture it looks at what each one does, so that a warning begins in the very
// picture in which its sign is first seen (call update() after the fight has moved and before the picture is drawn),
// and no loop can outlive its owner.
import { KINDS } from './creatures.js';

const HURT = 3; // life: less than this at once is not cried about (fire eats slowly)
const AGAIN = { hurt: 0.45, call: 0.4, goblin: 0.25, end: 0.3 }; // seconds
const IDLE = [6, 14]; // seconds between the calls of one that goes about
const BIG = 100; // life: those breathe and step
const STRIDE = 2; // metres
const WARN = 0.03; // seconds in which a warning is there
const CROWD = 30; // metres: the goblins that make the murmur
const BUSY = ['chase', 'announcing', 'attacking', 'cheering', 'scatter'];

const goblinName = (goblin) => (goblin.kind === 'barrel' ? 'goblin-barrel' : 'goblin');
// As the sign fills, the warning grows and climbs
const grown = (share) => ({ loud: 0.6 + 0.4 * share, pitch: 0.9 + 0.25 * share });

export function createCreatureSounds({ sound, combat, player, random = Math.random }) {
  const known = new Map(); // creature → what it was, and its loops
  const goblins = new Map(); // goblin → { state, warn }
  let list = null; // of goblins, see watch
  let murmur = null;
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
      else if (c.state === 'attacking') sound.play(`creature-${c.kind}-blow`, { at });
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
      else if (g.state === 'attacking') sound.play(`creature-${name}-blow`, { at: g.at });
      else if (g.state === 'flying') play('hurt', 'goblin', AGAIN.goblin);
      else if (g.state === 'hiding') play('end', 'end', AGAIN.end);
      else if (g.state === 'chase' && (one.state === 'home' || one.state === 'wander')) play('call', 'call', AGAIN.call);
      one.state = g.state;
    }
    one.warn?.set({ at: g.at, ...grown(g.announce ?? 0) }, 0.03);
  }

  // All of them together: one murmur in the middle of those near her, louder when they are up and about
  function crowd() {
    let count = 0;
    let busy = 0;
    const middle = { x: 0, y: 0, z: 0 };
    for (const g of list) {
      goblin(g);
      if (Math.hypot(g.at.x - player.feet.x, g.at.z - player.feet.z) > CROWD) continue;
      count++;
      if (BUSY.includes(g.state)) busy++;
      middle.x += g.at.x;
      middle.y += g.at.y;
      middle.z += g.at.z;
    }
    const at = count ? { x: middle.x / count, y: middle.y / count + 1, z: middle.z / count } : undefined;
    const loud = count < 3 ? 0 : Math.min(1, 0.2 + busy / 10);
    if (!murmur && loud > 0) murmur = sound.loop('creature-goblin-crowd', { at, loud, fadeIn: 1 });
    else murmur?.set({ at, loud }, 0.6);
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
    // Once for each picture, after the fight has moved
    update() {
      creatures();
      if (list) crowd();
    },
  };
}
