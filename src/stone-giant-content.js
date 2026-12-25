// What stands and lives on the stone field, built by the region kit when she comes near: the hill that breathes, the
// three red chips and their crawlers, the three stone faces, Marn, and what the hill is after the fight.
import * as THREE from 'three';
import { createBosses } from './boss-world.js';
import { createGroups } from './groups.js';
import { groundHeight } from './ground.js';
import { CHIPS, FACES, MARN_AT } from './region-stone-giant.js';
import { createStoneGiantBody } from './stone-giant-body.js';
import { giantBoss } from './stone-giant-boss.js';
import { knowCrawlers } from './stone-giant-crawler.js';
import { faceGeometry } from './stone-giant-shape.js';

const ID = 'stone-giant';
const WAKES_FIELD = 75; // metres: nearer, and the hill is heard and may rise
const BREATHES = 3.5; // seconds that she stands at the hut before it rises
const SUNK = 10; // metres that he lies deeper once he sleeps in peace
const PICKS = 2.6; // metres
const FLOWERS = 140;

export function build(kit) {
  const body = createStoneGiantBody(kit);
  const boss = giantBoss(body.stage);
  // Until the game hands every region its `bosses`, the field has its own, which the story saves for it.
  const bosses = kit.bosses ?? createBosses({
    scene: { add: kit.add, remove: (object) => object.removeFromParent() }, world: kit.world, effects: kit.effects, combat: kit.combat, scenes: kit.scenes,
    player: kit.player, camera: kit.camera, forget: kit.forget, say: kit.say, clock: kit.clock, isCalm: kit.isCalm,
    kept: (id) => kit.quests.boss?.(id), keep: (id, record) => kit.quests.keepBoss?.(id, record),
  });
  bosses.add(boss);
  body.stage.record = () => bosses.record(ID);
  knowCrawlers();
  const groups = createGroups({
    scene: { add: kit.add, remove() {} }, combat: kit.combat, player: kit.player, sites: kit.world.plantSites, structures: kit.world.structures, isTalking: kit.isTalking,
    groups: CHIPS.map(({ x, z }) => ({ x: x + 3, z, r: 16, wakes: 9, kinds: ['stone-giant-crawler', 'stone-giant-crawler'] })),
  });

  // The red chips, turning over the ground
  const chipGeometry = new THREE.OctahedronGeometry(0.45);
  const chipMaterial = new THREE.MeshBasicMaterial({ color: '#ff4a32', toneMapped: false });
  const chips = CHIPS.map(({ x, z }, i) => {
    const mesh = kit.add(new THREE.Mesh(chipGeometry, chipMaterial));
    mesh.position.set(x, groundHeight(x, z) + 1, z);
    return { x, z, mesh, name: `chip-${i}` };
  });

  // The stone faces of the field, sunk to their chins, each looking at the hill
  const face = faceGeometry();
  const faceMaterial = new THREE.MeshToonMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const faces = FACES.map(({ x, z }, i) => {
    const mesh = kit.add(new THREE.Mesh(face, faceMaterial));
    mesh.scale.set(4.2, 5, 3.6);
    mesh.position.set(x, groundHeight(x, z) + 1.9, z);
    mesh.rotation.set(-0.12, Math.atan2(x - body.home.x, z - body.home.z), (i - 1) * 0.14);
    return { x, z, mesh, name: `face-${i}` };
  });

  const marn = kit.person({ id: 'stone-giant-marn', x: MARN_AT.x, y: groundHeight(MARN_AT.x, MARN_AT.z), z: MARN_AT.z, facing: Math.PI });

  // Flowers over him once he sleeps in peace
  const flowers = kit.add(new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: '#ffffff' }), FLOWERS));
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  for (let i = 0; i < FLOWERS; i++) {
    const angle = i * 2.39996;
    const far = 3 + Math.sqrt(i / FLOWERS) * 19;
    const [x, z] = [body.home.x + Math.cos(angle) * far, body.home.z + Math.sin(angle) * far];
    flowers.setMatrixAt(i, matrix.makeTranslation(x, groundHeight(x, z) + 0.3, z));
    flowers.setColorAt(i, tint.set(['#ffd9ec', '#fff2a8', '#c9b8ff', '#ffffff'][i % 4]));
  }
  flowers.frustumCulled = false;

  const isBeaten = () => Boolean(bosses.record(ID).beaten);
  const isFound = (event, name) => kit.quests.haveOf(event).includes(name);
  const isNear = (thing) => (feet) => Math.hypot(feet.x - thing.x, feet.z - thing.z) < PICKS + (thing.name.startsWith('face') ? 2 : 0);
  // The hill rises when the story has come so far; before that it only breathes.
  const mayRise = () => !isBeaten() && ['beat', 'done'].some((what) => (what === 'beat' ? kit.quests.stepOf(ID)?.beat === ID : kit.quests.stateOf(ID) === 'done'));
  let waited = 0;
  let time = 0;

  const things = [
    ...chips.map((chip) => ({ isNear: (feet) => !isFound('stone-giant-chip', chip.name) && isNear(chip)(feet), use: () => kit.quests.happened('stone-giant-chip', chip.name), words: 'E: take the red chip' })),
    ...faces.map((one) => ({ isNear: (feet) => !isFound('stone-giant-face', one.name) && isNear(one)(feet), use: () => { kit.quests.happened('stone-giant-face', one.name); kit.say('A face of stone, older than the town. It looks toward the hill, and it is sorry.', 4); }, words: 'E: look into the stone face' })),
  ];

  return {
    update(dt) {
      time += dt;
      for (const chip of chips) {
        chip.mesh.visible = !isFound('stone-giant-chip', chip.name);
        chip.mesh.rotation.y += dt * 1.6;
        chip.mesh.position.y = groundHeight(chip.x, chip.z) + 1 + Math.sin(time * 2 + chip.x) * 0.2;
      }
      groups.update(dt);
      flowers.visible = !body.isFighting && isBeaten();
      // Marn runs to safety while he is up.
      const at = body.isFighting ? { x: body.home.x + 70, z: body.home.z - 50 } : MARN_AT;
      if (marn.x !== at.x) Object.assign(marn, { x: at.x, z: at.z, y: groundHeight(at.x, at.z) });
      if (body.isFighting) return;
      body.sleep(dt, isBeaten() ? SUNK : 0);
      // At the hut the hill breathes deeper, dust runs from its sides, and then it stands up.
      const { feet } = kit.player;
      const atHut = body.rider.deck === 'plateau' && Math.hypot(feet.x - body.home.x, feet.z - body.home.z) < WAKES_FIELD;
      waited = atHut && mayRise() && !kit.isFighting?.() ? waited + dt : 0;
      if (waited === 0) return;
      if (Math.random() < dt * 14 * (waited / BREATHES)) {
        const angle = Math.random() * 6.28;
        kit.effects.puff({ x: body.home.x + Math.cos(angle) * 16, y: body.home.y + 1, z: body.home.z + Math.sin(angle) * 16 }, 2, 1.5, 2.5);
      }
      if (waited >= BREATHES && bosses.start(ID, {})) waited = 0;
    },
    placeOf(event) {
      if (event === 'stone-giant-chip') return chips.find((chip) => !isFound(event, chip.name)) ?? null;
      if (event === 'stone-giant-face') return faces.find((one) => !isFound(event, one.name)) ?? null;
      return event === ID ? { x: body.home.x + 3, z: body.home.z + 9, y: body.home.y + 17 } : null;
    },
    things,
    body,
    dispose() {
      groups.dispose();
      body.dispose();
    },
  };
}
