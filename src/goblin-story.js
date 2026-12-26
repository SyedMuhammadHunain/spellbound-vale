// "Give it back": Nell's stolen things, Snib the cook, the three war drums, the way to the market and the King.
// Also what is left to do afterwards: Snib's market, the King in his bath, the drum that makes them dance.
// The steps and the words are data, in region-goblin-king.js; here is what happens in the town.
import * as THREE from 'three';
import { colorOf, nextDye } from './goblin-gift.js';
import { createKingBody, poseKing } from './goblin-king-body.js';
import { CATAPULTS, DRUMS, MARKET, MIDDLE, TOWERS } from './goblin-places.js';

export const ID = 'goblin-king';
export const THING = 'goblin-king-thing';
export const DRUM = 'goblin-king-drum';
const REACH = 3.2; // metres, for E
const DRUM_HIT = 2.6; // metres from a great drum that her magic must strike
const DANCE_TAPS = 3;
const DANCES = 8; // seconds
export const LIGHTS = [['rose', '#ff7ab8'], ['sea', '#5ff0d8'], ['lime', '#c6ff5a'], ['sun', '#ffd24a'], ['violet', '#b58cff']];

const world = (x, z) => ({ x: x + MIDDLE.x, z: z + MIDDLE.z });
const [tower] = TOWERS.slice(2);
// Nell's things: on a tower, under the great wheel of the gate, in the basket of a catapult
export const FINDS = [
  { name: 'kettle', ...world(tower.x, tower.z), up: tower.high + 4.2, color: '#d98a4a' },
  { name: 'tools', ...world(37, 0), up: 0.5, color: '#4f8fd0' },
  { name: 'wheel', ...world(CATAPULTS[0].x - 1.6, CATAPULTS[0].z), up: 2.2, color: '#c9a24a' },
];
export const DRUM_AT = DRUMS.map((d, i) => ({ name: `drum ${i + 1}`, ...world(d.x, d.z) }));
export const NELL = world(46, 7);
export const SNIB = world(27, -3.4);
export const SHOP = world(MARKET.x + 5, MARKET.z - 1.5);
// Beside the lights, along the front of the market
export const HATS_AT = world(MARKET.x + 5, MARKET.z - 4.5);
export const BROOMS_AT = world(MARKET.x + 5, MARKET.z + 1.5);
export const DRUM_STALL = world(MARKET.x + 5, MARKET.z + 4.5);
const STALL = 1.5; // metres, for E: the stalls stand close
export const BATH = world(-31, -7);
export const DANCER = world(TOWERS[0].x - 3, TOWERS[0].z + 1);

const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createGoblinStory({ kit, town, floorAt }) {
  const { quests } = kit;
  const stepNow = () => (quests.stateOf(ID) === 'done' ? null : quests.stepOf(ID));
  const isNow = (event) => stepNow()?.event === event && quests.stateOf(ID) !== 'hidden';
  const taken = (name) => quests.haveOf(THING).includes(name);
  const paint = (color) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35 });
  const add = (object, at, up = 0) => {
    object.position.set(at.x, floorAt(at.x, at.z) + up, at.z);
    return kit.add(object);
  };

  // The three stolen things
  const shapes = {
    kettle: new THREE.SphereGeometry(0.45, 12, 9).scale(1, 0.8, 1),
    tools: new THREE.BoxGeometry(0.9, 0.45, 0.5),
    wheel: new THREE.TorusGeometry(0.55, 0.11, 8, 16),
  };
  const finds = FINDS.map((find) => ({ ...find, mesh: add(new THREE.Mesh(shapes[find.name], paint(find.color)), find, find.up) }));

  const person = (id, at, look) => kit.person({ id, x: at.x, y: floorAt(at.x, at.z), z: at.z, facing: look });
  const people = [person('goblin-king-nell', NELL, Math.PI / 2), person('goblin-king-snib', SNIB, Math.PI / 2)];

  // The King after the end: in the only bath, polishing his spoons
  const bath = new THREE.Group();
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.2, 1.1, 18, 1, true), new THREE.MeshLambertMaterial({ color: '#f4f1ea', side: THREE.DoubleSide }));
  tub.position.y = 0.75;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.11, 8, 24).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e2b044' }));
  rim.position.y = 1.3;
  const foam = new THREE.Mesh(new THREE.CircleGeometry(1.52, 20).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#dff4ff' }));
  foam.position.y = 1.05;
  const king = createKingBody();
  king.root.position.y = 0.55;
  king.comb.visible = true;
  bath.add(tub, rim, foam, king.root);
  bath.rotation.y = Math.PI / 2; // he looks east, at those who come
  add(bath, BATH);

  let time = 0;
  let taps = 0;
  let dancesFor = 0;
  const isBeaten = () => quests.boss(ID).beaten;

  const things = [
    ...finds.map((find) => ({
      isNear: (feet) => isNow(THING) && !taken(find.name) && away(feet, find) < REACH,
      use: () => {
        quests.happened(THING, find.name);
        kit.say(`Nell's ${find.name}! (${quests.haveOf(THING).length} of ${FINDS.length})`, 3);
      },
      words: `E: take the ${find.name}`,
    })),
    {
      isNear: (feet) => away(feet, DANCER) < REACH,
      use: () => {
        taps += 1;
        if (taps < DANCE_TAPS) return kit.say(taps === 1 ? 'Boom.' : 'Boom, boom.', 1.5);
        taps = 0;
        dancesFor = DANCES;
        kit.say('Every goblin has to dance!', 3);
      },
      words: 'E: beat the old drum',
    },
    {
      isNear: (feet) => isBeaten() && away(feet, SHOP) < STALL,
      use: () => {
        const at = LIGHTS.findIndex(([, color]) => color === quests.story.colors.light);
        const [name, color] = LIGHTS[(at + 1) % LIGHTS.length];
        quests.wear('light', color);
        kit.say(`Snib: A ${name} light for your wand. Very fine. No charge for Queens.`, 4);
      },
      words: 'E: another light for your wand',
    },
    ...[['hat', HATS_AT, 'hat'], ['broom', BROOMS_AT, 'broom']].map(([thing, at, word]) => ({
      isNear: (feet) => isBeaten() && away(feet, at) < STALL,
      use: () => {
        const name = nextDye(quests.story.colors[thing]);
        quests.wear(thing, name);
        kit.say(colorOf(name) ? `Snib: A ${name} ${word}. It suits a Queen.` : `Snib: Your own ${word} again.`, 4);
      },
      words: `E: another colour for your ${word}`,
    })),
    {
      isNear: (feet) => isBeaten() && away(feet, DRUM_STALL) < STALL,
      use: () => {
        const isOff = quests.story.colors.drum === 'off';
        quests.wear('drum', isOff ? 'on' : 'off');
        kit.say(isOff ? 'Snib: The drum is on your broom again.' : 'Snib: I will keep the drum for you.', 4);
      },
      words: 'E: the drum on your broom, on or off',
    },
    {
      isNear: (feet) => isBeaten() && !town.isKingBusy && away(feet, BATH) < REACH + 1,
      use: () => town.fightAgain(),
      words: 'E: ask the King for another fight',
    },
  ];

  return {
    things,
    finds,
    bath,
    update(dt) {
      time += dt;
      for (const find of finds) {
        find.mesh.visible = !taken(find.name) && quests.stateOf(ID) !== 'done';
        find.mesh.rotation.y += dt * 1.5;
      }
      bath.visible = isBeaten() && !town.isKingBusy;
      if (bath.visible) poseKing(king, { time, nod: 0.18, brows: -0.5, armL: [-1.2, -0.1], armR: [-1.3 + Math.sin(time * 7) * 0.12, 0.1] });
      if (dancesFor > 0) {
        dancesFor -= dt;
        town.crowd.cheer(DANCER, 80, 0.4);
      }
    },
    // Her magic strikes somewhere
    hear(point, radius, isBlast) {
      if (isNow(DRUM)) {
        for (const drum of DRUM_AT) {
          if (away(point, drum) > DRUM_HIT + Math.min(radius, 3) || quests.haveOf(DRUM).includes(drum.name)) continue;
          quests.happened(DRUM, drum.name);
          kit.say(`One war drum is quiet. (${quests.haveOf(DRUM).length} of ${DRUM_AT.length})`, 3);
        }
      }
      // Friends cheer what is pretty and run from what bangs.
      if (town.isHostile || isBlast) town.crowd.scare(point, radius + 2);
      else town.crowd.cheer(point, 14, 2.5);
    },
    // Where the golden light stands
    placeOf(event, feet) {
      const nearest = (list) => list.sort((a, b) => away(a, feet) - away(b, feet))[0] ?? null;
      if (event === THING) return nearest(finds.filter((f) => !taken(f.name)));
      if (event === DRUM) return nearest(DRUM_AT.filter((d) => !quests.haveOf(DRUM).includes(d.name)));
      return null;
    },
    dispose() {
      for (const shape of Object.values(shapes)) shape.dispose();
      king.dispose();
    },
  };
}
