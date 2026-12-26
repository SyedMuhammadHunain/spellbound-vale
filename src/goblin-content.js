// The town at work: the goblins, how they are drawn, how spells reach them, and their fight with her.
// build(kit) is what the kit's region loader calls (region-goblin-king.js); createGoblinTown does the same for
// whoever brings the parts of the game by hand.
import * as THREE from 'three';
import { createGoblins } from './goblin-crowd.js';
import { createGoblinFoes } from './goblin-foes.js';
import { BOSS } from './goblin-king-boss.js';
import { stage } from './goblin-king-scenes.js';
import { createGoblinStory } from './goblin-story.js';
import { createGoblinMarks } from './goblin-marks.js';
import { createMending } from './goblin-mend.js';
import { goblinPlaces, MARKET, MIDDLE, STALLS, WALL, YARD } from './goblin-places.js';
import { townSites } from './goblin-town.js';
import { createGoblinView } from './goblin-view.js';
import { groundHeight } from './ground.js';

const FIGHT_AT = 12; // metres: so near to an armed goblin inside the walls and they are on to her
const CALM_AFTER = 9; // seconds without any that stands near: the fight is over
const STAYS = 10; // seconds that the end of the King stays to be looked at

// bosses and say: for the King (kit's boss-world.js). Without them the town is only the town.
export function createGoblinTown({ scene, structures, effects, combat, fight, player, camera, forget, bosses = null, say = () => {}, mayFight = () => true, places = goblinPlaces() }) {
  const crowd = createGoblins({
    places, fight, floorAt: groundHeight,
    tell(what, goblin) {
      if (what === 'lands' || what === 'bounces') effects.puff(goblin.at, 2, 0.3, 0.5);
      if (what === 'just in time') effects.light(player.feet, '#ffe08a', 40, 1);
    },
  });
  const foes = createGoblinFoes({ crowd, structures, effects, floorAt: groundHeight, forget });
  const view = createGoblinView(scene, crowd.goblins.length);
  const marks = createGoblinMarks(scene);
  const mending = createMending({ crowd, structures });
  const middle = new THREE.Vector3(places.middle.x, groundHeight(places.middle.x, places.middle.z), places.middle.z);
  let isFighting = false;
  let calmFor = 0;

  // The goblins as an enemy of combat.meet. They are never beaten for good.
  const foe = {
    isAlive: true,
    isInDanger: false,
    get dangers() { return crowd.dangers; },
    update() {},
    follow: (pieces) => foes.follow(pieces),
    leave() { isFighting = false; },
    givesUp: true, // when a boss is to begin, see makeWay in combat.js
  };
  const place = { middle, radius: WALL + 14, stones: [], endsAt: WALL + 26, endsAbove: 40, tidy() {} };

  const yard = { x: MIDDLE.x + YARD.x, z: MIDDLE.z + YARD.z };
  let staysFor = 0;
  if (bosses) {
    bosses.add(BOSS);
    Object.assign(stage, {
      crowd, effects, camera, say, floorAt: groundHeight,
      her: () => player.feet,
      // She is turned to the smallest one, once, as he lifts the crown.
      look(point) {
        if (stage.hasLooked) return;
        stage.hasLooked = true;
        player.lookTo?.(Math.atan2(player.feet.x - point.x, player.feet.z - point.z));
      },
    });
  }

  function won() {
    town.isHostile = false;
    staysFor = STAYS;
  }

  function goHome() {
    stage.finale?.release();
    stage.finale?.shape.dispose();
    stage.finale = null;
    stage.hasLooked = false;
    staysFor = 0;
  }

  // In his yard the King waits. Returns whether this is his hour: then the town only looks on.
  function king(dt, her) {
    if (staysFor > 0 && (staysFor -= dt) <= 0) goHome();
    // Fought once more from the book: the end of last time is cleared, and this end stays a while too.
    if (bosses?.isBusy && bosses.current?.isAlive && stage.finale) goHome();
    else if (stage.finale && !bosses?.isBusy && staysFor <= 0) staysFor = STAYS;
    if (!bosses) return false;
    town.isHostile = !bosses.record(BOSS.id).beaten;
    if (bosses.isBusy) return true;
    const far = Math.hypot(her.feet.x - yard.x, her.feet.z - yard.z);
    // His goblins stay out of his yard: who stands up there after a fall is left in peace.
    if (!town.isHostile || !mayFight() || far >= YARD.r - 1.5) return staysFor > 0 || (town.isHostile && mayFight() && far < YARD.r + 5);
    if (isFighting) foe.isAlive = false; // the town's own scuffle ends first
    else bosses.start(BOSS.id, { onWon: won });
    return true;
  }

  function watch(dt, her) {
    const inside = Math.hypot(her.feet.x - middle.x, her.feet.z - middle.z) < WALL;
    const near = inside && crowd.goblins.some((g) => g.kind !== 'drummer' && crowd.isStanding(g) && g.hits < crowd.limit(g) && g.at.distanceTo(her.feet) < FIGHT_AT);
    if (!isFighting) {
      if (near && !crowd.isCalm && combat.meet({ place, foe, from: her.feet })) isFighting = true;
      return;
    }
    calmFor = near ? 0 : calmFor + dt;
    if (calmFor > CALM_AFTER) foe.isAlive = false; // combat takes it as won
    if (!fight.isOn || !foe.isAlive) {
      if (fight.isOn) return; // combat ends it in its own update
      isFighting = false;
      calmFor = 0;
      foe.isAlive = true;
    }
  }

  const town = {
    crowd,
    foes,
    view,
    isHostile: true, // until their King is beaten, see the quest
    // now: { feet, velocity, camera }, as the kit gives it
    update(dt, now) {
      const her = { feet: now.feet ?? player.feet, velocity: now.velocity ?? player.velocity };
      crowd.isCalm = king(dt, her) || !town.isHostile;
      if (crowd.isCalm && isFighting) foe.isAlive = false;
      watch(dt, her);
      crowd.isPeaceful = !town.isHostile && !town.isKingBusy;
      mending.update(dt, crowd.isPeaceful && !fight.isOn);
      crowd.update(dt, her);
      foes.update(dt, her);
      view.draw(crowd.goblins, now.camera ?? camera, dt);
      marks.update(dt, crowd.goblins, now.camera ?? camera);
    },
    hear(point, radius) { crowd.scare(point, radius + 2); },
    get isKingBusy() { return Boolean(bosses?.isBusy) || staysFor > 0; },
    fightAgain: () => bosses?.start(BOSS.id, { onWon: won, again: true }),
    dispose() {
      foe.isAlive = false;
      foes.clear();
      goHome();
      view.dispose();
      marks.dispose();
    },
  };
  return town;
}

export function* build(kit) {
  const sites = townSites();
  kit.sites(sites);
  // Where the goblins trade: the great market and the stalls
  kit.town?.watch('market', () => sites.filter((site) => [MARKET, ...STALLS].some((p) => site.x === p.x + MIDDLE.x && site.z === p.z + MIDDLE.z)));
  yield;
  const town = createGoblinTown({
    scene: { add: (object) => kit.add(object), remove: () => {} },
    structures: kit.structures, effects: kit.effects, combat: kit.combat, fight: kit.fight, player: kit.player, camera: kit.camera, forget: kit.forget,
    bosses: kit.bosses, say: (text, seconds) => kit.say(text, seconds),
    // The King waits for his part of the story; before it his yard is only a yard.
    mayFight: () => Boolean(kit.quests.stateOf('goblin-king') !== 'hidden' && kit.quests.stepOf('goblin-king')?.beat),
  });
  kit.voices?.watch('goblins', town.crowd.goblins); // heard when they run or cheer
  kit.town?.watch('goblins', () => town.crowd.goblins); // their drums and hammers
  kit.creatureSounds?.watch(town.crowd.goblins);
  yield;
  const story = createGoblinStory({ kit, town, floorAt: groundHeight });
  return {
    update(dt, now) {
      town.update(dt, now);
      story.update(dt);
    },
    hear: (point, radius, isBlast) => story.hear(point, radius, isBlast),
    placeOf: (event, feet) => (event === 'goblin-king' ? { x: MIDDLE.x + YARD.x, z: MIDDLE.z + YARD.z } : story.placeOf(event, feet)),
    things: story.things,
    dispose() {
      kit.creatureSounds?.watch(null);
      story.dispose();
      town.dispose();
    },
  };
}
