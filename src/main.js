// Puts everything together and runs the game loop.
import * as THREE from 'three';
import { makeLandMap } from './land-maps.js';
import { createWorld } from './world.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createDizzyStars } from './dizzy-stars.js';
import { createDay } from './day.js';
import { createPlayer, THROW_SPEED } from './player.js';
import { createView } from './view.js';
import { createButterflies, createButterflyView } from './butterflies.js';
import { createBroom } from './broom.js';
import { createGirl } from './girl.js';
import { createNearMiss } from './near-miss.js';
import { fallAt } from './falling-water.js';
import { CASTLE, dryAt, floorAt, groundHeight, waterAt, waterHeight, setElsewhere } from './ground.js';
import { FALL } from './mountains.js';
import { createPicture } from './glow.js';
import { createChimneySmoke } from './chimney-smoke.js';
import { createFallingLeaves, createLeavesView, createPetals } from './falling-leaves.js';
import { createFogHoles } from './fog.js';
import { answerInFog } from './fog-shader.js';
import { createFruit, createFruitView } from './fruit.js';
import { animate, createParrotView, readParrots } from './parrot-view.js';
import { COUNT, createParrots } from './parrots.js';
import { flowersAt } from './meadow.js';
import { BLOSSOM_COLORS } from './plants.js';
import { createEffects, createRuneCircle, createSlashLine } from './effects.js';
import { createScenes } from './scenes.js';
import { createSceneView } from './scene-view.js';
import { createSpells } from './spells.js';
import { createSound } from './sound.js';
import { createBreakingSounds } from './breaking-sounds.js';
import { createSpellSounds } from './spell-sounds.js';
import { createSoundMenu } from './sound-menu.js';
import { createVoices } from './voices.js';
import { createTownSounds } from './town-sounds.js';
import { createSteps } from './steps.js';
import { createListener, createMusic } from './music.js';
import { createNature, createSurroundings } from './nature.js';
import { createCreatureSounds } from './creature-sounds.js';
import { isAtStone } from './stone-ring.js';
import { createSlasher } from './slash.js';
import { createCaster, SPELLS } from './gestures.js';
import { createPieceRenderer, pushOf, updateStructures } from './debris.js';
import { createLivingSky } from './living-sky.js';
import { createCrowd } from './people-crowd.js';
import { readPeople } from './people-view.js';
import { createPeople } from './people.js';
import { createStory } from './quest-game.js';
import { createPhysics } from './physics.js';
import { createMenu } from './menu.js';
import { createRewards } from './save.js';
import { createGusts } from './gusts.js';
import { createHint } from './hint.js';
import { createBook } from './book.js';
import { createPause } from './pause.js';
import { createSettings, lookSpeed } from './settings.js';
import { FIGHT, HINTS, SKY_NAMES, REWARD } from './words.js';
import { handSign } from './icons.js';
import { LOOKS } from './crop-looks.js';
import { createThunder, darkness } from './storm.js';
import { createStrikePlaces, createStrikes } from './storm-strikes.js';
import { createVegetables } from './vegetables.js';
import { createWells } from './wells.js';
import { createTownLife } from './clock.js';
import { createCombat } from './combat.js';
import { LANDING } from './dark-forest.js';
import { HALL } from './dark-places.js';
import { createDarkGroups } from './dark-groups.js';
import { createRealm } from './realm.js';
import { createRegionLoader } from './region-loader.js';
import { createRaja } from './raja-boss.js';
import { createBossGame } from './boss-game.js';
import { createLooseLimit } from './loose-limit.js';
import { looks } from './trees.js';
import { createWake, waveHeight } from './waves.js';
import { createWeather } from './weather.js';
import { createWindLines } from './wind-lines.js';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#game');
const realTime = () => performance.now() / 1000;
const settings = createSettings(localStorageOrNone(), { calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
function localStorageOrNone() {
  try { return localStorage; } catch { return null; } // a browser can forbid it
}
const CAST_TIME = 1.2; // seconds she goes on facing her target after a spell
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };

const renderer = new THREE.WebGLRenderer({ canvas });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 2500);
scene.add(camera);
// What goes with her when she leaves the land, see realm.js; all else in the scene is land.
const hers = new Set([camera]);
function taken(make) {
  const before = scene.children.length;
  const made = make();
  for (const object of scene.children.slice(before)) hers.add(object);
  return made;
}
const picture = createPicture(renderer, scene, camera);
const sound = createSound(); // silent until the first click or key
const spellSounds = createSpellSounds({ sound });

const day = createDay();
const world = await createWorld(scene, day.look, makeLandMap());
for (const object of world.skyThings) hers.add(object);
day.shade = world.darkAir.shade; // darker and more purple in the dark forest
const pieceRenderer = createPieceRenderer(scene, world.pieceMaterials);
const effects = taken(() => createEffects(scene, world.wind.storm, day.look.cloud, camera.position));
const livingSky = createLivingSky(scene, world, effects, day.look);
const chimneySmoke = createChimneySmoke(world.sleepers.sites, effects.chimney);
const petals = createPetals(world.plantSites, effects.petals);
const fallingLeaves = createFallingLeaves(world.plantSites);
const petalColors = BLOSSOM_COLORS.map((color) => new THREE.Color(color).multiplyScalar(0.7)); // single ones are drawn lighter
const leavesView = createLeavesView(scene, fallingLeaves);
const breaking = createBreakingSounds({ sound, field: () => world.fieldFire.places });
const physics = createPhysics(world.structures, {
  ...breaking.physics,
  onHit(point, strength) {
    if (Math.random() < strength / 20) effects.puff(point, Math.min(24, 1 + strength / 12), 1.2, 1.6);
  },
  onSplash(point, speed) {
    effects.splash(point, Math.min(7, 0.5 + speed * 0.5));
    world.addRings(point, speed);
  },
  onPlayerHit(push) {
    nearMiss.hit();
    pushPlayer(push);
  },
  onQuench: (point) => effects.puff(point, 3, 0.4, 0.8, 'chimney'), // steam
  wakeNear: world.sleepers.wakeNear,
});
function forget(structure) {
  physics.forget(structure);
  pieceRenderer.forget(structure);
}
world.onSleep = forget;
world.onHouseWakes = pieceRenderer.forget;
const fruit = createFruit(world.plantSites, world.structures, { forget });
const vegetables = createVegetables(world.crops.patches, world.structures, {
  forget,
  isThere: world.isGrown,
  onPull: world.pullPlant,
  onBurst(point, kind, size) {
    const [dark, light] = LOOKS[kind].fruit ?? LOOKS[kind].leaf;
    effects.pulp(point, kind === 'watermelon' ? ['#d8283c', '#f2606a'] : [dark, light], size);
  },
});
world.onRegrow = (point, reach) => {
  fruit.regrow(point, reach);
  vegetables.regrow(point, reach);
};
const fruitView = createFruitView(scene, world.pieceMaterials.solid, fruit);
const player = createPlayer(camera, physics);
const view = createView(camera, physics);
const broom = taken(() => createBroom(scene, effects));
const windLines = taken(() => createWindLines(scene));
const weather = createWeather(scene, world.groundUniforms, physics.isUnderRoof);
let girl = null; // she is there a moment after the start
new GLTFLoader().loadAsync('/models/girl.glb').then((model) => {
  girl = createGirl(model);
  applyView();
  taken(() => scene.add(girl.root, girl.clothes, girl.wand.object, girl.glow, girl.extras));
}, (error) => console.warn('The girl could not be loaded:', error));

const parrots = createParrots([...world.plantSites, ...world.buildingSites], fruit.lying, vegetables.lying, vegetables.pecks);
const gusts = createGusts([fruit.lying, vegetables.lying]);
const butterflies = createButterflies();
const wells = createWells(world.buildingSites, {
  onDrop: (point) => effects.splash(point, 1, true), // the bucket is heard
  onShoot: (point) => effects.fountain(point),
});
const thrown = new THREE.Vector3();
const townLife = createTownLife(world.buildingSites, {
  onSpray: (point, strength, turn) => effects.spray(point, thrown.set(Math.cos(turn) * strength, 0.8 + strength * 0.6, -Math.sin(turn) * strength), 2, 0.05 + strength * 0.012),
  onFlame(point, size, hasSparks) {
    effects.flame(point, size);
    if (hasSparks) effects.sparks(point, 'ember');
  },
  onDrop(point, force) {
    const angle = Math.random() * 6.28;
    effects.spray(point, thrown.set(Math.cos(angle) * force * 0.24, force, Math.sin(angle) * force * 0.24), 2, 0.06 + force * 0.006);
  },
  onShoot: (point) => effects.fountain(point),
});
const butterflyView = createButterflyView(scene, butterflies);
let parrotView = null;
let parrotClips = null;
fetch('/models/parrots.bin').then((answer) => answer.arrayBuffer()).then((buffer) => {
  const flock = readParrots(buffer);
  parrotClips = flock.clips;
  parrotView = createParrotView(scene, flock, COUNT);
}).catch((error) => console.warn('The parrots could not be loaded:', error));

function updateParrots(dt) {
  if (!parrotView) return;
  const { storm } = world.wind;
  if (storm.w > 0) parrots.frighten(stormPlace.set(storm.x, player.feet.y, storm.y), player.feet);
  parrots.update(dt, {
    feet: player.feet, velocity: player.velocity, speed: player.velocity.length(), wind: world.wind, isInAir: player.flightMode !== 'walk',
    isRough: day.look.stars > 0.5 || day.look.rain > 0.2 || day.look.snow > 0.2,
  });
  for (const bird of parrots.birds) animate(bird, parrotClips, dt);
  parrotView.draw(parrots.birds, camera.position);
}
const stormPlace = new THREE.Vector3();

const people = createPeople({ sites: world.buildingSites, plants: world.plantSites, needs: (id) => story.quests.needs(id) });
let crowd = null; // they are there a moment after the start
fetch('/models/people.bin').then((answer) => answer.arrayBuffer()).then((buffer) => {
  crowd = createCrowd(scene, readPeople(buffer), people);
}).catch((error) => console.warn('The people could not be loaded:', error));
function updatePeople(dt) {
  const { storm } = world.wind;
  const dangers = storm.w > 0.1 ? [{ x: storm.x, z: storm.y, r: 9 }] : [];
  if (spells.hole) dangers.push({ ...spells.hole.position, r: 10 });
  people.update(dt, { feet: player.feet, eyes: player.eyes, night: day.look.stars > 0.5, rain: day.look.rain > 0.3, dangers });
  crowd?.draw(dt, camera.position);
}

// Where spells start: her wand, or the one on the screen
const magicHand = { fingertip: new THREE.Object3D() };
taken(() => scene.add(magicHand.fingertip));
const sceneView = taken(() => createSceneView(scene, effects, camera.position));
const scenes = createScenes({ mayFlash: effects.mayFlash, isOnWay: () => spells.isOnWay, draw: sceneView.draw });
const spells = taken(() => createSpells({ scenes, camera, aimStart: view.aimStart, world, effects, hand: magicHand, onBlast, onMagic, onReach: (point, radius, spell) => regions.hear(point, radius, false, spell), onBallFlies, onPull: fallingLeaves.drawIn, onHeal: (point) => combat.heal(point), onThrow: (pieces) => combat.follow(pieces), onSound: spellSounds.told }));
let lastCast = -Infinity;
// What she has won for good: unlock('flame') once the Demon Raja is beaten.
const rewards = createRewards(localStorageOrNone());
const hasSpell = (id) => !SPELLS[id].isReward || rewards.has(id);
function unlock(name) {
  if (!rewards.unlock(name)) return;
  menu.add(name);
  sound.play('story-spell');
  book.write('spells', { has: hasSpell });
  hint.say(REWARD, 6);
}
const caster = createCaster({
  has: hasSpell,
  cast(spell) {
    girl?.reactions.stop();
    lastCast = pause.now();
    girl?.reactions.cast(spell);
    player.hand.castMotion(spell);
    voices.cast();
    if (!realm.isAway) story.cast(spell);
    if (spell !== 'telekinesis' || realm.isAway || !story.things.pull(player.eyes, aheadOf(1).sub(player.eyes))) spells.cast(spell);
    else spellSounds.told('cast', spell);
    if (realm.isAway) return;
    people.wonder(magicHand.fingertip.position);
    livingSky.answer(player.yaw);
  },
  release(isThrown) {
    player.hand.castMotion('release');
    spells.release(isThrown);
    scenes.letGo();
  },
  failed: spellSounds.no,
  refuse(spell) {
    spellSounds.no();
    menu.shake(spell);
    girl?.reactions.react('refused');
  },
});

const slashLine = createSlashLine(camera, SPELLS.slash.color);
const runeCircle = taken(() => createRuneCircle(scene, SPELLS.slash.color));
const slasher = createSlasher((from, to) => {
  const now = pause.now();
  girl?.reactions.stop();
  if (!caster.spend('slash', now)) {
    spellSounds.no();
    menu.shake('slash');
    girl?.reactions.react('refused');
    return;
  }
  lastCast = now;
  girl?.reactions.cast('slash');
  voices.cast();
  if (!realm.isAway) story.cast('slash');
  const inWorld = ({ x, y }) => new THREE.Vector3(x, y, 0.5).unproject(camera);
  player.hand.castMotion('release');
  if (!realm.isAway) livingSky.answer(player.yaw);
  caster.pauseUntil(now + spells.slash(inWorld(from), inWorld(to)));
  slashLine.flash(from, to);
  if (!realm.isAway) people.scare(aheadOf(9), 5);
}, spellSounds.no);
const aheadOf = (far) => camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(far).add(player.eyes);
let mouseLine = null; // where the mouse has drawn to, while slash is held

let playingSince = 0;
let hasCamera = false;
let lookAtHand = () => NO_HAND;
let mouseDown = false;
let spaceDown = false;

const isLocked = () => document.pointerLockElement === canvas;
const book = createBook($('#start'), { settings, play: (name) => sound.play(name) });
// The mouse, the book, and the time of the game, see pause.js
const pause = createPause({
  clock: realTime,
  lockMouse: () => canvas.requestPointerLock()?.catch?.(() => {}),
  freeMouse: () => document.exitPointerLock(),
  open() {
    mouseDown = spaceDown = false;
    mouseLine = null;
    sound.setPaused(true); // only music and the book are heard
    slasher.cancel();
    story.write();
    caster.stop(pause.now() + 0.3); // an old hand sign must not cast when it closes
    book.open();
  },
  close() {
    playingSince = pause.now();
    sound.setPaused(false);
    book.close();
  },
});
const menu = createMenu($('#menu'), (spell) => {
  caster.select(spell);
  if (pause.isPlaying) pause.takeMouse();
}, hasSpell, () => soundMenu.spell());
book.write('spells', { has: hasSpell });

// Who is heard when, see voices.js. people and the story are looked at only in the loop.
const voices = createVoices({ sound, shown: () => story.talk.shown, people, player, girl: () => girl });
let bossGame = null; // made with the regions, below
const story = createStory({ scene, store: localStorageOrNone(), world, people, player, day, camera, effects, settings, book, say: (text, seconds) => hint.say(text, seconds), dress: (id, look) => crowd && (crowd.dress(id, look), true), clock: realTime,
  meet: (fight) => combat.meet(fight), play: resume, isFighting: () => combat.fight.isOn, isFrozenAt: (point) => spells.isFrozenAt(point), lanterns: livingSky.lanterns,
  openGate: (isAtOnce) => world.castle.gate.open(isAtOnce), fightRaja: () => fightRaja(), regionPlace: (event, feet) => regions.placeOf(event, feet),
  fightAgain: (id) => bossGame.again(id), gifts: () => bossGame?.gifts.won() ?? [], closeGate() {
    world.castle.gate.close();
    // Not shut in: she stands before the gate again
    if (Math.hypot(player.feet.x - CASTLE.x, player.feet.z - CASTLE.z) < CASTLE.r) player.feet.set(LANDING.x, groundHeight(LANDING.x, LANDING.z), LANDING.z);
  } });

// Sliders, M, and the sounds of buttons and story
const soundMenu = createSoundMenu({ sound, settings, quests: story.quests });
const hint = createHint();
const dizzyStars = taken(() => createDizzyStars(scene));
const combat = taken(() => createCombat({
  scene, camera, world, effects, player, forget,
  say: (text, seconds) => hint.say(text, seconds),
  elements: { life: $('#life'), dangers: $('#dangers'), hurt: $('#hurt') },
  onHurt(push, isGround) {
    view.shake(push.length());
    if (!isGround) {
      girl?.reactions.react('stagger');
      spellSounds.hurt();
      voices.hurt();
    }
  },
  onLastBlow: scenes.full,
  onFall() {
    const isSeen = girl && view.isBehind && !view.isInEyes;
    player.swoon(isSeen ? physics.addLimpBody(girl.limbs(), player.velocity.clone().multiplyScalar(0.4)) : null);
  },
  onStand: player.standAt,
  onGift: () => caster.gift(),
  onWon() {
    story.quests.happened('ring');
    girl?.reactions.react('dance');
  },
}));

const creatureSounds = createCreatureSounds({ sound, combat, player, bosses: () => bossGame?.bosses.current, raja: () => raja.fight?.rules });
const darkGroups = createDarkGroups({ scene, combat, player, sites: world.plantSites, structures: world.structures, isTalking: () => story.talk.shown !== null });
// Away from the land, see realm.js
const realm = createRealm({ scene, world, physics, player, forget, kept: (object) => hers.has(object), setElsewhere, isFighting: () => combat.fight.isOn || !combat.foes.isEmpty, onSwitch: () => { spells.letGo(); spellSounds.stop(); } });
// What a region's content and a gift get, see region-loader.js and rewards.js
const kit = {
  sound, realm, world, effects, combat, fight: combat.fight, player, camera, view, spells, quests: story.quests, day, scenes, forget, unlock,
  voices, creatureSounds, say: (text, seconds) => { hint.say(text, seconds); voices.heard(text, seconds); }, clock: () => pause.now(), isCalm: () => view.isCalm,
  isTalking: () => story.talk.shown !== null, wand: () => magicHand.fingertip.position, girl: () => girl,
};
bossGame = createBossGame({ kit, scene, rewards, regions: () => regions, isPlaying: () => pause.isPlaying && !pause.isOpen });
// The regions of the far lands come and go as she draws near, see region-loader.js
const regions = createRegionLoader({
  scene, sleepers: world.sleepers, structures: world.structures, people, materials: world.pieceMaterials, forestMaterials: world.forestMaterials, forget,
  compile: (group) => picture.prepare(group), isFighting: () => combat.fight.isOn, dropPerson: (id) => crowd?.drop(id),
  kit,
});
bossGame.gifts.start().then(() => story.write());
day.shade = (look) => {
  world.darkAir.shade(look);
  regions.shade(look);
};

// So that a long fire does not make the game stutter, see loose-limit.js
const looseLimit = createLooseLimit(world.structures, { onCrumble: (point) => effects.puff(point, 3, 0.5, 0.8) });
// The Demon Raja, on the throne of the black castle
const raja = createRaja({
  scene, world, effects, fight: combat.fight, combat, scenes, player, camera, forget, say: (text, seconds) => { hint.say(text, seconds); voices.speak('raja', text, seconds); },
  clock: () => pause.now(), wand: () => magicHand.fingertip.position, girl: () => girl, isCalm: () => view.isCalm,
  kept: () => story.quests.story.raja, keep: (record) => story.quests.keep('raja', record),
});
const enterHall = {
  onWon() {
    story.quests.happened('raja');
    unlock('flame');
  },
};
if (raja.isBeaten) enterHall.onWon(); // the page was closed just as he fell
// Once more, from the book: she stands inside the doors of his hall.
function fightRaja() {
  const before = player.feet.clone();
  player.feet.set(HALL.x, groundHeight(HALL.x, HALL.doors.z) + 0.05, HALL.doors.z - 3);
  if (raja.enter(enterHall)) return player.lookTo(0);
  player.feet.copy(before);
  hint.say(FIGHT.busy, 3);
}

// What the key E works on. Each has isNear(feet), use(), and words for the line at the bottom; the first that is near answers.
const things = [story.talk, combat.stone, story.flame, regions.thing];
const nearThing = () => (player.isUp ? (realm.isAway ? [regions.thing] : things).find((thing) => thing.isNear(player.feet)) : null);
const useNear = () => nearThing()?.use();
function updateHint(now, seesHand) {
  const text = nearThing()?.words ?? hint.at({
    now, hasCamera, seesHand,
    selected: caster.selected,
    isHolding: caster.isHolding,
    isDrawing: Boolean(slasher.line),
    isGrowing: spells.isGrowing,
    isMouseFree: !isLocked() && now - playingSince > 0.5, // the browser needs a moment to lock it
  });
  const line = $('#hint');
  if (text && text !== line.textContent) line.textContent = text;
  line.classList.toggle('shown', text !== ''); // the old words stay while it fades
  $('#hand-sign').classList.toggle('seen', seesHand);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  picture.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  mustDraw = true;
}
let mustDraw = true; // while the world stands still, a new picture is only drawn for a reason
addEventListener('resize', resize);
resize();

// From the book into the game, the way that was chosen last
function resume() {
  $(pause.isOpen ? '#go-on' : settings.get('camera') ? '#with-camera' : '#without-camera').click();
}

addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && !event.repeat) pause.escape();
  if (!pause.isPlaying || pause.isOpen) {
    // On a button, Enter presses that button; else the way to play that was chosen last
    if (event.code === 'Enter' && [document.body, $('#start')].includes(document.activeElement)) {
      event.preventDefault();
      resume();
    }
    return;
  }
  if (event.code === 'Escape') return;
  if (!event.repeat) girl?.reactions.stop(); // she never makes the player wait
  if (event.code !== 'Tab') pause.anyKey();
  else if (!event.repeat && pause.tab()) event.preventDefault();
  if (event.code === 'KeyV' && !event.repeat && girl) {
    view.toggle();
    settings.set('view', view.isBehind ? 'behind' : 'eyes', false); // only for now
  }
  if (event.code === 'KeyC' && !event.repeat) hint.say(player.changePace() ? HINTS.slow : HINTS.normal, 3);
  if (event.code === 'KeyF' && !event.repeat) player.changeFlight();
  if (event.code === 'KeyQ' && !event.repeat) combat.leap();
  if (event.code === 'KeyT' && !event.repeat) hint.say(SKY_NAMES[day.nextTime()], 3);
  if (event.code === 'KeyG' && !event.repeat) hint.say(SKY_NAMES[day.nextWeather()], 3);
  if (event.code === 'KeyE' && !event.repeat) useNear();
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat) {
      spaceDown = true;
      caster.press();
    }
  }
  const spell = Object.keys(SPELLS).find((id) => event.code === `Digit${SPELLS[id].key}`);
  if (spell) caster.select(spell);
});
addEventListener('keyup', (event) => { if (event.code === 'Space') spaceDown = false; });
addEventListener('blur', () => { spaceDown = mouseDown = false; });
canvas.addEventListener('mousedown', (event) => {
  if (!pause.isPlaying || pause.isOpen || event.button !== 0) return;
  if (!isLocked()) {
    pause.takeMouse(); // this click only takes the mouse back
    return;
  }
  mouseDown = true;
  girl?.reactions.stop();
  caster.press();
});
addEventListener('mouseup', () => { mouseDown = false; });
addEventListener('mousemove', (event) => {
  if (!isLocked()) return;
  if (!mouseLine) {
    const quick = lookSpeed(settings.get('mouse'));
    player.look(event.movementX * quick, event.movementY * quick);
    return;
  }
  const clamp = (value) => THREE.MathUtils.clamp(value, -0.95, 0.95);
  mouseLine.x = clamp(mouseLine.x + (event.movementX / innerWidth) * 2);
  mouseLine.y = clamp(mouseLine.y - (event.movementY / innerHeight) * 2);
});
addEventListener('wheel', (event) => { if (pause.isPlaying && !pause.isOpen) caster.selectNext(Math.sign(event.deltaY)); });
document.addEventListener('pointerlockchange', () => {
  mouseDown = false;
  $('#menu').classList.toggle('open', !isLocked());
  pause.lockChanged(isLocked());
});

function start(withCamera) {
  playingSince = pause.now();
  book.close();
  pause.start();
  settings.set('camera', withCamera);
  applyCamera();
}
$('#without-camera').addEventListener('click', () => start(false));
$('#with-camera').addEventListener('click', () => start(true));
$('#go-on').addEventListener('click', () => pause.goOn());

// The camera goes on and off as the setting says.
let reader = null; // { look, stop }, while it runs
let isStarting = false;
function say(text, seconds) {
  hint.say(text, seconds);
  book.say(text);
}
async function applyCamera() {
  if (!settings.get('camera')) {
    reader?.stop();
    if (reader) say('', 0);
    reader = null;
    hasCamera = false;
    lookAtHand = () => NO_HAND;
    $('#hand-sign').innerHTML = '';
    return;
  }
  if (reader || isStarting) return;
  isStarting = true;
  say(HINTS.cameraStarts, Infinity);
  try {
    const { startHand } = await import('./hand.js');
    reader = await startHand($('#camera'));
    lookAtHand = reader.look;
    hasCamera = true;
    $('#hand-sign').innerHTML = handSign();
    say(HINTS.cameraReady, 5);
  } catch (error) {
    console.warn('Camera could not start:', error);
    settings.set('camera', false);
    say(error.name === 'NotAllowedError' ? HINTS.cameraDenied : HINTS.cameraFailed, 7);
  }
  isStarting = false;
  if (!settings.get('camera')) applyCamera(); // turned off again meanwhile
}

function applyView() {
  if (girl && view.isBehind !== (settings.get('view') === 'behind')) view.toggle();
}
function applyCalm() {
  view.isCalm = scenes.isCalm = settings.get('calm');
  document.body.classList.toggle('calm', view.isCalm);
}
function applyGraphics() {
  picture.level = settings.get('graphics');
  mustDraw = true;
}
const APPLY = { camera: applyCamera, view: applyView, calm: applyCalm, graphics: applyGraphics };
settings.listen((name) => APPLY[name]?.());
applyCalm();
if (settings.get('graphics') !== 'high') applyGraphics();

function updateSlash(seen, button, now, dt) {
  const isDrawing = button && caster.selected === 'slash';
  if (isDrawing) mouseLine ??= { x: 0, y: 0 };
  if (mouseLine) {
    slasher.update(mouseLine, isDrawing, now, true);
    if (!isDrawing && !slasher.line) mouseLine = null;
  } else {
    slasher.update(seen.fingertips, seen.gesture === 'Pinch', now);
  }
  if (slasher.line && Math.random() < 0.5) {
    const { x, y } = slasher.line.to;
    const fingertips = new THREE.Vector3(x, y, 0.5).unproject(camera).sub(camera.position).setLength(1.3);
    effects.burst(fingertips.add(camera.position), SPELLS.slash.color, 1, 0.6, 0.06, 0.4);
  }
  slashLine.update(dt, slasher.line, spells.moment);
  runeCircle.update(dt, spells.moment);
  $('#edges').classList.toggle('charging', Boolean(slasher.line));
  $('#edges').classList.toggle('hole', Boolean(spells.hole)); // it gets dark round a black hole
}

// Something pushed the player this fast. Seen from behind, a strong push throws her over.
// Through her eyes it only shakes, because a tumbling view makes people sick.
function pushPlayer(push) {
  const isSeen = girl && view.isBehind && !view.isInEyes;
  if (!isSeen) view.shake(push.length());
  else if (push.length() >= THROW_SPEED && player.canFall) {
    if (player.flightMode !== 'walk') push = push.clone().add(player.velocity); // she flies on as she falls
    player.goLimp(physics.addLimpBody(girl.limbs(), push));
  }
}

// Where something stands in the waterfall, drops jump off it.
const inFall = new THREE.Vector3();
function splashInFall(dt) {
  for (const { x: side, y, w } of world.waterfall.gaps) {
    if (w < 0.3 || Math.random() > dt * 9) continue;
    const age = Math.sqrt(Math.max(0, FALL.top - y) / 4.9);
    effects.splash(fallAt(age, side + (Math.random() - 0.5) * 0.6, inFall), 0.9, true); // the fall is heard
  }
}

const GREAT = 4; // metres: a blast this wide amazes her,
const AMAZES = 45; // so near
const STARTLES = 16; // metres: a blast nearer than this makes her turn her face away
function amaze(point, radius) {
  if (radius >= GREAT && point.distanceTo(player.feet) < AMAZES) girl?.reactions.react('blast');
}
function onBlast(point, radius, force) {
  regions.hear(point, radius, true);
  if (realm.isAway) return struck(point, radius, force);
  strikes.touched(point, radius);
  livingSky.hit(point, radius);
  fogHoles.open(point);
  fruit.shake(point, radius);
  vegetables.blow(point, radius, force);
  butterflies.frighten(point, radius);
  wells.hit(point, radius);
  townLife.hit(point, radius);
  story.things.magic(point, radius);
  story.blast(point, radius);
  world.houseLife.hit(point, radius);
  people.scare(point, radius);
  world.waterfall.hit(point, radius);
  fallingLeaves.blow(point, radius);
  world.lilies.blow(point, radius);
  fallingLeaves.tearPetals(point, radius, flowersAt, petalColors);
  world.pressed.wave(point, radius);
  parrots.frighten(point, player.feet);
  struck(point, radius, force);
}
// What a blast does to her
function struck(point, radius, force) {
  const [x, z] = [point.x - player.feet.x, point.z - player.feet.z];
  if (girl && Math.hypot(x, z) < STARTLES) girl.moves.startle(Math.sin(Math.atan2(-x, -z) - player.facing));
  amaze(point, radius);
  const push = pushOf(point, radius, force, player.feet.clone().setY(player.feet.y + 1));
  if (push.length() > 0) pushPlayer(push);
}

// The lightning of a storm. It does not call onBlast, so it never pushes her.
const fogHoles = createFogHoles();
const thunder = createThunder();
const findStrike = createStrikePlaces(world.plantSites.filter((site) => !looks[site.look].isStone), world.buildingSites);
const strikes = createStrikes(world, effects, {
  onStrike(point, radius) {
    fogHoles.open(point);
    fruit.shake(point, radius);
    world.lilies.blow(point, radius);
    parrots.frighten(point, player.feet);
    const [x, z] = [point.x - player.feet.x, point.z - player.feet.z];
    if (girl && Math.hypot(x, z) < SEES_BOLT) girl.moves.startle(Math.sin(Math.atan2(-x, -z) - player.facing));
  },
});
const SEES_BOLT = 90; // metres; she turns her face away
function updateThunder(dt) {
  const night = darkness(day.look);
  if (thunder.update(dt, { storm: day.look.storm, night }, effects.mayFlash)) strike();
  world.flash(thunder.way, thunder.power);
  strikes.update(dt, player.feet);
}
function strike() {
  const place = findStrike(player.eyes, player.yaw);
  if (!place) return;
  const { x, z } = place.point;
  const [dx, dz] = [x - player.feet.x, z - player.feet.z];
  const far = Math.hypot(dx, dz);
  thunder.way = { x: dx / far, y: 0.3, z: dz / far };
  strikes.strike(place, darkness(day.look));
  nature.thunder(place.point);
}

// The new spells do not push. Birds and butterflies fly up, and lilies rock.
function onMagic(point, radius) {
  regions.hear(point, radius, false);
  amaze(point, radius);
  if (realm.isAway) return; // no birds, people or lilies there
  strikes.touched(point, radius);
  livingSky.hit(point, radius);
  fogHoles.open(point);
  butterflies.frighten(point, radius);
  world.lilies.blow(point, radius * 0.4);
  world.pressed.wave(point, radius * 0.6);
  parrots.frighten(point, player.feet);
  world.waterfall.hit(point, radius);
  people.scare(point, radius);
  story.things.magic(point, radius);
}

function onBallFlies() {
  lastCast = pause.now();
  player.hand.castMotion('fireball'); // a thrust
}

// What is around her that she answers to, see girl-moves.js. A new look for birds twice a second.
const SEES_BIRD = 13; // metres
const around = { rain: 0, snow: 0, depth: 0, isBehindFall: false, sees: null };
let untilLook = 0;
function lookAround(dt) {
  const { feet, facing } = player;
  const isDry = weather.dryRadius > 1 || dryAt(feet.x, feet.z) > 0.5; // a roof keeps rain and snow off
  around.rain = isDry ? 0 : day.look.rain;
  around.snow = isDry ? 0 : day.look.snow;
  const water = waterAt(feet.x, feet.z);
  around.depth = water ? waterHeight(water) - feet.y : 0;
  around.isBehindFall = world.waterfall.isBehind(feet);
  if ((untilLook -= dt) > 0) return around;
  untilLook = 0.5;
  around.sees = null;
  let nearest = SEES_BIRD;
  for (const { position } of parrots.birds) {
    const [x, z] = [position.x - feet.x, position.z - feet.z];
    const far = Math.hypot(x, z);
    const isAhead = -x * Math.sin(facing) - z * Math.cos(facing) > far * 0.1;
    if (far < nearest && isAhead) [nearest, around.sees] = [far, position];
  }
  return around;
}

// How she answers what happens, see reactions.js. Keys and spells end it where they are read.
const nearMiss = createNearMiss();
let wasUp = true;
let lastChosen = null;
// What shines in the sky and which way it is: { kind: 'star' or 'rainbow', direction }, or null
const SHINES = { meteor: 'star', shootingStar: 'star', rainbow: 'rainbow' };
function shiningInSky() {
  const { now } = world.skyEvents;
  return SHINES[now?.kind] ? { kind: SHINES[now.kind], direction: now.direction } : null;
}
function updateReactions(dt) {
  if (!girl) return;
  const { reactions } = girl;
  if (lastChosen !== caster.selected) {
    if (lastChosen) {
      reactions.stop();
      reactions.react('chosen');
    }
    lastChosen = caster.selected;
  }
  if (player.isUp && !wasUp) reactions.react('thrown');
  wasUp = player.isUp;
  if (combat.isInDanger) reactions.react('afraid');
  if (nearMiss.update(dt, world.structures, player.feet) && player.isUp) reactions.react('miss');
  const shining = shiningInSky();
  around.star = shining?.kind === 'star' ? shining.direction : null;
  around.rainbow = shining?.kind === 'rainbow' ? shining.direction : null;
}

// Places the camera, and shows her or only her hand.
function updateView(dt, now) {
  const isCasting = caster.isHolding || slasher.line || mouseLine || spells.isGrowing || now - lastCast < CAST_TIME;
  player.face(dt, !view.isBehind || isCasting);
  const turned = (1 - Math.cos(player.yaw - player.facing)) / 2; // 0: the camera is behind her, 1: in front of her
  view.update(dt, player.eyes, player.yaw, player.pitch, { speed: player.velocity.length(), turned, pull: scenes.pull, quake: scenes.shake, sink: raja.sink, away: combat.fight.isOn ? (combat.arena.pull ?? 0) : 0 });
  windLines.update(dt, player.eyes, player.velocity, player.rush);
  const { rain, snow } = lookAround(dt);
  girl?.damp.update(dt, { rain, snow, speed: player.velocity.length(), isInFall: world.waterfall.isOverHer });
  player.hand.isVisible = view.isInEyes;
  if (girl) {
    const isVisible = !view.isInEyes && view.isGirlVisible;
    for (const part of [girl.root, girl.clothes, girl.glow, girl.extras]) part.visible = isVisible;
    if (!view.isInEyes) {
      const { feet, facing, velocity, hand, fall, flightMode: mode, lean: turnLean } = player;
      const pitch = player.pitch * (1 - turned); // looked at from the front, she does not nod with the camera
      girl.update(dt, { feet, yaw: facing, pitch, velocity, hand, fall, mode, turnLean, isCasting: spells.isGrowing || now - lastCast < 0.6, isHolding: caster.isHolding || spells.isGrowing, time: now, wind: world.wind, floorAt: (x, z) => floorAt(x, z, feet.y), around, eyes: camera.position });
    }
    girl.wand.object.visible = isVisible && player.hand.wandShare > 0;
  }
  broom.update(dt, {
    isRiding: player.flightMode === 'broom',
    under: view.isInEyes ? null : girl.broom,
    eyes: player.eyes, yaw: player.yaw, pitch: player.pitch, velocity: player.velocity, lean: player.lean,
  });
  const from = view.isInEyes ? player.hand : girl;
  from.fingertip.getWorldPosition(magicHand.fingertip.position);
  magicHand.fingertip.updateMatrixWorld();
}

// The wand dissolves into sparks, and comes out of them again.
const edge = new THREE.Vector3();
function sparkWand() {
  const { wandShare, wand } = player.hand;
  if (wandShare === 0 || wandShare === 1) return;
  (view.isInEyes ? wand : girl.wand).findEdge(edge);
  effects.burst(edge, SPELLS.slash.color, 3, 0.5, view.isInEyes ? 0.035 : 0.025, 0.45, -0.5);
}

// In the fast run her feet throw up dust, or drops where it is wet.
const KICK_EVERY = 0.13; // seconds
const heel = new THREE.Vector3();
let untilKick = 0;
function kickDust(dt) {
  if ((untilKick -= dt) > 0 || player.rush < 0.3) return;
  untilKick = KICK_EVERY;
  heel.copy(player.velocity).multiplyScalar(-0.04).add(player.feet);
  heel.y += 0.1;
  if (waterAt(heel.x, heel.z) || day.look.wet > 0.4) effects.splash(heel, 1.2, true); // her steps are heard
  else effects.puff(heel, 1, 0.25, 0.55);
}

// The water opens behind her when she wades or flies low.
const wake = createWake();
const SPRAY_EVERY = { wade: 0.12, flight: 0.035 }; // seconds
const spraySpeed = new THREE.Vector3();
let untilSpray = 0;
let spraySide = 1;
function sprayWake(dt) {
  const { feet, velocity } = player;
  wake.update(dt, feet, player.isUp ? velocity : spraySpeed.set(0, 0, 0));
  if ((untilSpray -= dt) > 0 || !wake.kind || wake.power < 0.3) return;
  untilSpray = SPRAY_EVERY[wake.kind];
  const isFlight = wake.kind === 'flight';
  const speed = Math.hypot(velocity.x, velocity.z);
  const out = (isFlight ? 3 : 1.1) * Math.sqrt(wake.power) * (spraySide = -spraySide);
  spraySpeed.set((-velocity.z / speed) * out, (isFlight ? 6.5 : 2.4) * Math.sqrt(wake.power), (velocity.x / speed) * out).addScaledVector(velocity, isFlight ? 0.12 : 0.4);
  heel.set(feet.x, waveHeight(waterAt(feet.x, feet.z), feet.x, feet.z) + 0.05, feet.z);
  effects.spray(heel, spraySpeed, isFlight ? 9 : 3, isFlight ? 0.17 : 0.07);
}

// Stalks and leaves fly where a slash has mown a field.
const CHAFF = 60;
const chaffColor = new THREE.Color();
const chaffPlace = new THREE.Vector3();
world.onGrass = (at, count) => sound.play('town-grass-cut', { at, size: Math.min(3, 0.5 + count / 8) });
effects.onSplash = (at, strength) => sound.play('town-splash', { at, size: Math.min(4, 0.35 + strength / 3) });
world.onMown = (mown) => {
  const [{ x, z }] = mown;
  sound.play('crops-break', { at: { x, y: groundHeight(x, z) + 0.5, z }, size: Math.min(3, 0.5 + mown.length / 8) });
  for (let i = 0; i < Math.min(CHAFF, mown.length * 2); i++) {
    const { x, z, kind, tall, isDry } = mown[Math.floor(Math.random() * mown.length)];
    const { leaf, ripe } = LOOKS[kind];
    chaffPlace.set(x + Math.random() - 0.5, groundHeight(x, z) + tall * (0.3 + Math.random() * 0.6), z + Math.random() - 0.5);
    spraySpeed.set(Math.random() * 3 - 1.5, 1.5 + Math.random() * 2.5, Math.random() * 3 - 1.5);
    fallingLeaves.add(chaffPlace, chaffColor.set((isDry ? ripe : leaf)[1]), { velocity: spraySpeed, isNeedle: isDry });
  }
};

// Bushes lose leaves when she runs through them.
const BRUSH_EVERY = 0.12; // seconds
let untilBrush = 0;
function brushBushes(dt) {
  const { feet, velocity } = player;
  if ((untilBrush -= dt) > 0 || Math.hypot(velocity.x, velocity.z) < 7 || feet.y - groundHeight(feet.x, feet.z) > 1) return;
  untilBrush = BRUSH_EVERY;
  const bush = world.bushAt(feet, 1);
  if (bush) fallingLeaves.brush(bush, velocity);
}

const music = createMusic({ sound, listen: createListener({ pause, day, combat, raja, bosses: bossGame.bosses, story, player }) });
const nature = createNature({ sound, listen: createSurroundings({ player, camera, day, thunder, realm, waterfall: world.waterfall, isUnderRoof: physics.isUnderRoof, combat, trees: world.plantSites.filter((site) => !looks[site.look].isStone) }) });
// The town and the animals, see town-sounds.js. A region tells it what it shows by kit.town.
const townSounds = kit.town = createTownSounds({ sound, sites: world.buildingSites, houses: world.houseLife.homes, parrots, deer: story.deer, things: story.things, quests: story.quests, gate: world.castle.sites.find(({ part }) => part === 'gate'), flames: story.flames.list, ring: () => isAtStone(player.feet) });
const steps = createSteps({ sound, player, girl: () => (view.isInEyes ? null : girl), under: physics.underFoot, look: () => day.look, isAway: () => realm.isAway, isSheltered: () => physics.isUnderRoof(player.eyes), isTalking: () => story.talk.shown !== null, hasWings: () => rewards.has('gift-wings-of-dawn') }); // her steps and her broom
let drawn = 0;
await picture.prepare().catch(console.warn); // else the page stands still while the first picture is drawn
let lastTime = pause.now();
renderer.setAnimationLoop(() => {
  sound.update(camera.position, player.yaw); // in the book too
  spellSounds.update({ caster, slasher, spells, button: mouseDown || spaceDown, now: pause.now(), at: magicHand.fingertip.position, isPaused: pause.isOpen });
  voices.update({ isOpen: pause.isOpen });
  music.update();
  nature.update();
  townSounds.update({ feet: player.feet, look: day.look, isRough: day.look.stars > 0.5 || day.look.rain > 0.2 || day.look.snow > 0.2, isAway: realm.isAway, isPlaying: pause.isPlaying });
  steps.update(pause.now(), pause.isOpen);
  breaking.update({ rain: day.look.rain, isPaused: pause.isOpen, isPlaying: pause.isPlaying });
  if (pause.isOpen) { // the world stands still, and the last picture stays
    lookAtHand(realTime()); // so that no old sign is left when it goes on
    if (mustDraw) picture.draw(0, spells.purple, day.look.stars, scenes.look);
    mustDraw = false;
    return;
  }
  const { isPlaying } = pause;
  const now = pause.now();
  const dt = Math.min(now - lastTime, 0.05); // a long pause must not make things jump
  lastTime = now;

  let seen = lookAtHand(realTime());
  if (isPlaying) updateHint(now, seen.gesture !== null);
  let button = mouseDown || spaceDown;
  if (!player.isUp) { // she lies on the ground: no spells
    caster.stop(now);
    slasher.cancel();
    spells.letGo();
    mouseLine = null;
    seen = NO_HAND;
    button = false;
  }
  if (isPlaying) caster.update(seen.gesture, button, now, seen.isThreeUp);
  const { selected } = caster;
  player.hand.setMagic({
    spell: selected, color: story.wandLight ?? SPELLS[selected].color, night: day.look.stars,
    left: caster.cooldownLeft(selected, now), charge: caster.charge(now),
  });
  player.hand.isSlash = selected === 'slash';
  // While the mouse draws a slash, the hand on the screen pinches and follows the line.
  player.update(dt, mouseLine ? { ...NO_HAND, gesture: 'Pinch', fingertips: mouseLine } : seen, now);
  updateReactions(isPlaying ? dt : 0);
  updateView(dt, now);
  if (isPlaying) updateSlash(seen, button, now, dt);
  // Her own steps, her mouse and what she has cast go on in real time; the world can hold its breath.
  scenes.update(dt);
  const worldDt = dt * scenes.world * combat.fight.pace; // slower too after a leap at the last moment
  const magicDt = dt * scenes.magic * combat.fight.pace;
  spells.update(dt, now, { world: worldDt, magic: magicDt });
  realm.update();
  const isHome = !realm.isAway; // else the land stands still, see realm.js
  if (isPlaying && isHome) raja.watch(player.feet, enterHall);
  combat.update(worldDt, dt, { hasCamera, isCalm: view.isCalm });
  if (isHome) darkGroups.update(worldDt);
  dizzyStars.update(dt, { hasFallen: combat.fight.hasFallen, head: girl && !view.isInEyes ? girl.headAt : null, camera });
  updateStructures(world.structures, worldDt, day.look.rain, spells.shatter);
  looseLimit.update(worldDt);
  physics.update(worldDt);
  if (isHome && isPlaying) day.update(worldDt);
  if (isHome) updateThunder(isPlaying ? worldDt : 0);
  regions.update(worldDt, { feet: player.feet, velocity: player.velocity, isPlaying, camera, night: day.look.stars, rain: day.look.rain, realDt: dt, isAway: !isHome });
  if (isHome) {
    world.update(worldDt, player.feet, player.velocity, day.clock);
    livingSky.update(worldDt, player);
    splashInFall(worldDt);
    chimneySmoke.update(worldDt, player.feet);
    petals.update(worldDt, player.feet);
    brushBushes(dt);
    wells.update(worldDt, player.feet);
    townLife.update(worldDt, { clock: day.clock, feet: player.feet, storm: world.wind.storm });
    world.burnFields(worldDt, effects);
    fallingLeaves.update(worldDt, player.feet, player.velocity, world.wind.storm);
    fruit.update(worldDt, player.feet, player.velocity.length());
    vegetables.update(worldDt, world.wind.storm);
    gusts.update(worldDt, player.feet, world.wind.storm);
  } else world.updateAloft(worldDt, player.feet, day.clock);
  kickDust(dt);
  sprayWake(dt);
  sparkWand();
  pieceRenderer.draw(isHome ? [...world.structures, ...world.houseLife.asleep] : world.structures, world.wind);
  if (isHome) world.draw(camera);
  else world.drawAloft(camera);
  regions.draw(camera);
  bossGame.update(dt * scenes.world, { feet: player.feet, velocity: player.velocity, isPlaying, night: day.look.stars, realDt: dt });
  creatureSounds.update({ isPlaying: pause.isPlaying }); // after all that moves, before the picture: warnings begin with their signs
  if (isHome) {
    leavesView.draw();
    updateParrots(worldDt);
    updatePeople(worldDt);
    story.update(dt, isPlaying);
    butterflies.update(worldDt, { feet: player.feet, isDay: day.look.stars < 0.35 && day.look.rain < 0.1 && day.look.snow < 0.1, storm: world.wind.storm });
    butterflyView.draw();
    fruitView.draw(camera.position, world.wind);
    weather.update(worldDt, camera.position, day.look);
  } else story.aloft(dt);
  effects.update(magicDt, dt);
  sceneView.update(magicDt);
  if (isHome) {
    fogHoles.update(worldDt, { storm: world.wind.storm, feet: player.feet, velocity: player.velocity });
    answerInFog(fogHoles.list, effects.lamp);
  }
  picture.fog = day.look.fog * Math.min(1, day.look.stars * 2.2); // fog leaves half of the stars
  menu.update(caster.selected, (spell) => caster.cooldownLeft(spell, now));
  picture.glare = effects.glare;
  picture.draw(isPlaying ? dt : 0, spells.purple, day.look.stars, scenes.look, scenes.magic);
  if (++drawn === 3) book.unfold(); // the first pictures take long
});

if (import.meta.env.DEV) {
  window.game = { sound, nature, voices, music, looseLimit, bossGame, realm, regions, openQuest: (id) => story.quests.open(id), unlock, combat, scenes, livingSky, story, people, get crowd() { return crowd; }, pause, settings, book, fogHoles, strike, strikes, thunder, camera, day, fruit, vegetables, butterflies, fallingLeaves, parrots, view, effects, get girl() { return girl; }, player, world, physics, caster, spells, renderer, picture, slasher, useHand(look) { lookAtHand = look; } };
  // The Demon Raja on open ground, for scripts only; in the game he waits in the castle.
  window.game.raja = Object.assign(raja, {
    meetHere(options = {}) {
      const middle = player.feet.clone().add(new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)).multiplyScalar(11));
      middle.y = groundHeight(middle.x, middle.z);
      return raja.start(combat, { place: { middle, radius: 17, stones: [], endsAt: 34, endsAbove: 30, tidy() {} }, ...options });
    },
  });
}
