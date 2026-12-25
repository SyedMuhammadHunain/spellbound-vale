import beastPeople from './region-beast-people.js';
// All regions, and the rules that the data of a region and of a boss must keep.
//
// A REGION is one small file, src/region-<id>.js, read at the start. Add one import and one name to REGIONS below.
// Such a file is DATA. It may import only 'three' and './noise.js' (ground.js reads this list, so anything that
// imports ground.js would make a circle). Everything heavy is in another file, loaded with import() by content().
// All places are in metres. Everything except id, x, z, r may be left out.
//
//   export default {
//     id: 'mummy-king', x: -360, z: 245, r: 90,          // the region's circle
//     content: () => import('./mummy-king-content.js'),  // exports build(kit), see region-loader.js
//     always: () => import('./mummy-king-always.js'),    // the same, but built at the start and never put away
//     // Land. In every disc x and z default to the region's; "soft" or "edge" are metres beyond r where it fades.
//     level:  [{ x, z, r, edge: 8, height }],            // flat ground, also without trees and stones. height: else as at its middle
//     clear:  [{ x, z, r }],                             // no trees or stones here
//     ground: [{ r, soft: 20, color: '#e2cf95' }],       // colour of the land; later ones over earlier ones
//     grows:  [{ r, soft: 20, trees: 0.1, stones: 1, grass: 0, small: 0 }], // share of what would grow, 0..1.
//                                                        // small: flowers, ferns, bushes, clover, mushrooms. Later ones win.
//     dunes:  { r, soft: 30, high: 2.5, wide: 24 },      // waves of sand, high metres, one every wide metres
//     pond:   { x, z, r: 9 },                            // a small round pond (no wobble); it is level round it by itself
//     dry:    { r },                                     // no rain or snow falls or lies here, and no lightning strikes
//     floor:  [{ x, z, r, y }],                          // a round floor in the air at height y, while the region is here.
//                                                        // To know the floor anywhere: floorAt(x, z, y) of ground.js
//     // Air and light: tint pulls all colours of sky and light to it (their brightness stays), haze and power multiply.
//     air:    { r, soft: 60, tint: '#ffb070', amount: 0.35, haze: 1, power: 1 },
//     path:   [{ x, z }, ...],                           // a trodden path through these places; it joins the paths of the world
//     far:    ({ createPaint }) => object3d,             // a few far shapes, seen always
//     // The story
//     quest: {                                           // its id is the region's id
//       steps: [{ talk: 'oren', feels: 'sad' }, { event: 'mummy-lens', count: 3 }, { near: { x, z, r } },
//               { look: { x, y, z } }, { beat: 'mummy-king' }],        // beat: that boss was beaten
//       words: { name, about, waits, steps: [{ goal, say: ['page', 'page'] }] }, // one per step; say for talk
//       places: { 'mummy-lens': { x, z } },              // where the golden light points while content says nothing
//     },
//     people: { oren: { name: 'Oren, who sells water', at: { x, z }, chats: { any: ['..', '..'], night: ['..'] },
//                       look: {...} } },                 // look: as in people-looks.js. Content puts them there: kit.person
//     secrets: { 'mummy-eye': { x, z, up: 1.1, name, clue, text, drawing: '<path d="..."/>', light: '#..', after } },
//   };
//
// Event names, people ids and secret ids must be new in the whole game: begin them with the region's name.
// Events are told with kit.quests.happened(event, name). The boss of a region has the region's id.
//
// A BOSS is src/<id>-boss.js with `export const BOSS = {...}`; checkBoss(BOSS) must give [] (put that in your test):
//   { id, name, life,
//     forms: [{ from: 1, order: ['slam'], rests: 1.5 }, { from: 0.5, order: ['slam', 'breath'], rests: 1 }],
//     attacks: { slam: { announces: 1.3, lasts: 0.5, life: 20, begin(b, her), during(b, dt, her), warn(b, marks) } },
//     answers: { fireball: { does: '..', life, each, stuns, freezes, calms, slows, drags, burns, tears }, ...all ten },
//     move(b, dt, her), shape(scene, files),
//     arena: { middle: { x, z }, radius, stones, endsAt, endsAbove, endsBelow, floorAt, box, ceiling, pull, standAt },
//     entrance: { long, again, lines, at(age) }, ending: { kind: 'bursts'|'kneels'|'sinks'|'falls', words } (or { during }),
//     reward: { id, name, about } }

export const REGIONS = [beastPeople];

// The order of the story. A quest opens when the nearest one before it that is built is done, the first after quest 6.
export const STORY_ORDER = ['dragons', 'goddess', 'goblin-king', 'beast-people', 'stone-giant', 'mummy-king', 'demon-rani'];

export const SPELL_IDS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];
const ENDINGS = ['bursts', 'kneels', 'sinks', 'falls'];
const STEPS = ['talk', 'near', 'look', 'event', 'beat'];
const STEEPEST = 0.16; // of dunes: high for each metre of wide

const isNumber = (value) => Number.isFinite(value);
const isText = (value) => typeof value === 'string' && value.length > 0;
const isShare = (value) => value === undefined || (value >= 0 && value <= 1);
const isDo = (value) => typeof value === 'function';

// What is wrong with a region, as a list of texts; [] when all is well
export function checkRegion(region) {
  const wrong = [];
  const need = (isGood, what) => isGood || wrong.push(`${region.id}: ${what}`);
  const { id, x, z, r, level = [], clear = [], ground = [], grows = [], dunes, pond, dry, floor = [], air, path, quest, people = {}, secrets = {} } = region;
  need(/^[a-z]+(-[a-z]+)*$/.test(id), 'id is small letters and -');
  need(isNumber(x) && isNumber(z) && r > 0, 'x, z, r');
  for (const name of ['content', 'always', 'far']) need(region[name] === undefined || isDo(region[name]), `${name} is a function`);
  const isDisc = (d) => d.r > 0 && [d.x ?? x, d.z ?? z].every(isNumber);
  for (const [name, list] of Object.entries({ level, clear, ground, grows, floor })) need(list.every(isDisc), `${name}: discs with r`);
  need(ground.every((d) => /^#[0-9a-f]{6}$/i.test(d.color)), 'ground: color');
  need(grows.every((d) => [d.trees, d.stones, d.grass, d.small].every(isShare)), 'grows: shares from 0 to 1');
  need(floor.every((d) => isNumber(d.y)), 'floor: y');
  if (dunes) need(isDisc(dunes) && dunes.high > 0 && dunes.high / (dunes.wide ?? 24) <= STEEPEST, 'dunes: too steep to walk');
  if (pond) need(pond.r > 0 && isNumber(pond.x) && isNumber(pond.z) && !pond.wobble && pond.level === undefined, 'pond: x, z, r only');
  if (dry) need(isDisc(dry), 'dry: r');
  if (path) need(path.length > 1 && path.every((p) => isNumber(p.x) && isNumber(p.z)), 'path: two places { x, z } or more');
  if (air) need((air.r ?? r) > 0 && isShare(air.amount), 'air: r, amount');

  if (quest) {
    const { steps = [], words = {} } = quest;
    need(steps.length > 0 && steps.every((s) => STEPS.filter((kind) => s[kind] !== undefined).length === 1), 'quest: each step is one kind');
    need(isText(words.name) && isText(words.about) && isText(words.waits), 'quest words: name, about, waits');
    need(words.steps?.length === steps.length && words.steps.every((w) => isText(w.goal)), 'quest words: a goal for each step');
    need(steps.every((s, i) => !s.talk || words.steps?.[i]?.say?.length > 0), 'quest words: say for each talk');
  }
  need(Object.values(people).every((p) => isText(p.name) && p.chats?.any?.length > 0), 'people: name and chats.any');
  need(Object.values(secrets).every((s) => isNumber(s.x) && isNumber(s.z) && isText(s.name) && isText(s.clue) && isText(s.text)), 'secrets: x, z, name, clue, text');
  return wrong;
}

export function checkBoss(boss) {
  const wrong = [];
  const need = (isGood, what) => isGood || wrong.push(`${boss.id}: ${what}`);
  const { id, name, life, forms = [], attacks = {}, answers = {}, arena = {}, entrance = {}, ending = {}, reward = {} } = boss;
  need(isText(id) && isText(name) && life > 0, 'id, name, life');
  need(forms.length >= 2, '2 forms or more');
  need(forms[0]?.from === 1 && forms.every((f, i) => f.from > 0 && (i === 0 || f.from < forms[i - 1].from)), 'forms begin at 1 and get smaller');
  need(forms.every((f) => f.order?.length > 0 && f.order.every((a) => attacks[a]) && f.rests >= 0), 'forms: order of known attacks, rests');
  need(Object.keys(attacks).length > 0, 'attacks');
  for (const [attack, own] of Object.entries(attacks)) {
    need(own.announces > 0 && isDo(own.warn), `${attack}: without warning`);
    need(own.lasts >= 0 && own.life >= 0 && isDo(own.begin), `${attack}: lasts, life, begin`);
  }
  for (const spell of SPELL_IDS) need(isText(answers[spell]?.does), `no answer to ${spell}`);
  need(isDo(boss.move) && isDo(boss.shape), 'move, shape');
  need(isNumber(arena.middle?.x) && isNumber(arena.middle?.z) && arena.radius > 0, 'arena: middle, radius');
  need(entrance.long > 0 && entrance.again > 0 && entrance.again <= entrance.long && Array.isArray(entrance.lines), 'entrance: long, again, lines');
  need(ENDINGS.includes(ending.kind) || isDo(ending.during), 'ending');
  need(isText(reward.id) && isText(reward.name) && isText(reward.about), 'reward: id, name, about');
  return wrong;
}
