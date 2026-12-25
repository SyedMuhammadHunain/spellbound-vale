// A small stand-in for what the region kit does for a boss (SPEC-region-kit.md): announcing, the turns, her life and
// forms, learning, and a spell that staggers. For the tests and for trying her in the browser; the game uses the kit.
import * as THREE from 'three';
import { AURELLE } from '../src/goddess.js';

const LEARNS_AT = 0.3;
const LEARNED = 0.15;
const KEEPS_ITS_FEET = 5;

export function createStandIn({ fight, floorAt, random = Math.random, tell = () => {}, boss = AURELLE, push, wake, standing }) {
  const arena = boss.arena();
  const dealt = {};
  let lasts = Infinity;
  let next = 0;
  let inARow = 0;
  let steady = 0;
  let tears = 0;
  let her = null;

  const b = {
    at: new THREE.Vector3(arena.middle.x, arena.middle.y, arena.middle.z - 8), up: 0, facing: Math.PI, velocity: new THREE.Vector3(),
    life: boss.life, full: boss.life, form: 1, state: 'waiting', attack: null, age: 0, share: 0, isStill: false,
    own: {}, broken: new Set(), arena, floorAt: floorAt ?? arena.floorAt, random, push, wake, standing,
    tell: (what, more) => tell(what, more, b),
    strike(blow, feet) {
      const result = fight.strike({ ...blow, from: b }, feet);
      if (result !== 'missed') b.tell(result, blow);
      return result;
    },
    begin() { if (b.state === 'waiting') go('roaming', Infinity); },
    hit,
    update,
  };
  let waits = 1.5;

  function go(state, seconds) {
    if (state === 'announcing') fight.takeTurn(b);
    else if (state !== 'attacking') fight.endTurn(b);
    Object.assign(b, { state, age: 0, share: 0 });
    b.isStill = state !== 'roaming' && state !== 'resting';
    lasts = seconds;
    b.tell(state);
  }

  function clear() {
    for (const name of ['lance', 'wind', 'ring', 'halos', 'mornings', 'statues']) delete b.own[name];
    fight.endTurn(b);
  }

  function hurt(life) {
    if (b.life <= 0 || b.state === 'changing' || b.state === 'waiting') return 0;
    const floor = b.form === 1 ? b.full * boss.forms[1].from : 0;
    const taken = Math.min(life, b.life - floor);
    b.life -= taken;
    if (b.life > floor) return taken;
    clear();
    b.attack = null;
    if (floor > 0) {
      b.form = 2;
      next = inARow = 0;
      go('changing', boss.change.long);
    } else {
      b.life = 0;
      go('dead', Infinity);
    }
    return taken;
  }

  // strength is 1 for a full hit; what lasts gives seconds. from: where the witch stands.
  function hit(point, spell, strength = 1, from = her?.feet ?? arena.middle) {
    const answer = boss.answers[spell];
    if (b.life <= 0 || b.state === 'waiting' || b.state === 'changing') return { ...answer, tears: 0, taken: 0 };
    const own = boss.onHit(b, point, spell, strength, from);
    const learned = (dealt[spell] ?? 0) >= b.full * LEARNS_AT ? LEARNED : 1;
    const form = b.form;
    const taken = hurt(answer.life * strength * learned * own.factor);
    dealt[spell] = (dealt[spell] ?? 0) + taken;
    tears += (answer.tears ?? 0) * strength * (answer.each ? 1 : learned) * (own.factor > 0 ? 1 : 0);
    for (; tears >= 1; tears -= 1) {
      const what = boss.breaks.find((group) => !b.broken.has(group));
      if (!what) break;
      b.broken.add(what);
      b.tell('loses', { what });
    }
    if (b.form === form && b.life > 0 && own.factor > 0 && !answer.each && (own.isFound || (steady <= 0 && strength > 0.3))) {
      const seconds = own.isFound ? 2.2 : answer.freezes ?? answer.calms ?? (answer.stuns > 0.5 ? answer.stuns : 0);
      if (seconds) {
        steady = seconds + KEEPS_ITS_FEET;
        clear();
        go(answer.freezes ? 'frozen' : answer.calms ? 'calm' : 'stunned', seconds);
      }
    }
    return { ...answer, taken, isImage: own.isImage };
  }

  const names = () => boss.forms[b.form - 1].order;
  function announce() {
    let name = names()[next % names().length];
    if (boss.attacks[name].can && !boss.attacks[name].can(b)) name = names()[++next % names().length];
    b.attack = name;
    go('announcing', fight.announceTime(boss.attacks[name].announces));
    boss.attacks[name].begin(b, her);
  }

  function update(dt, witch) {
    her = witch;
    if (b.state === 'waiting') return;
    b.age += dt;
    b.share = Math.min(1, b.age / lasts);
    steady -= dt;
    boss.move(b, dt, her);
    const attack = boss.attacks[b.attack];
    const form = boss.forms[b.form - 1];
    const isOver = b.age >= lasts;
    if (b.state === 'roaming') {
      if ((waits -= dt) <= 0 && fight.isOn) {
        inARow = 0;
        announce();
      }
    } else if (b.state === 'announcing') {
      attack.warn?.(b, dt, her);
      if (isOver) go('attacking', attack.lasts);
    } else if (b.state === 'attacking') {
      attack.during(b, dt, her);
      if (!isOver) return;
      clear();
      next += 1;
      inARow += 1;
      if (inARow < form.inARow) announce();
      else go('resting', form.rests);
    } else if (isOver && b.state !== 'dead') {
      waits = 0;
      go('roaming', Infinity);
    }
  }
  return b;
}
