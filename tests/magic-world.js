// Real spells, buildings, plants and physics for the tests of the new spells; only the pictures are left out.
import * as THREE from 'three';
import { createScenes } from '../src/scenes.js';
import { createSpells } from '../src/spells.js';
import { createFieldFire } from '../src/field-fire.js';
import { createMeadow } from '../src/meadow.js';
import { createPhysics } from '../src/physics.js';
import { createSleepers } from '../src/sleepers.js';
import { updateStructures } from '../src/debris.js';
import { groundHeight } from '../src/ground.js';
import { updateMotion } from '../src/motion.js';

const DT = 1 / 60;

// at: where she stands. sites: things that sleep at first.
export function magicWorld({ at = [0, 8], structures = [], sites = [], hasPhysics = true, withScenes = false, draw } = {}) {
  const calls = {}; // name of each effect → how often it was asked for
  const count = (name) => { calls[name] = (calls[name] ?? 0) + 1; };
  const handle = { fly() {}, end() {}, isAlive: () => true };
  const effects = new Proxy({}, { get: (own, name) => own[name] ?? (() => { count(name); return name === 'mark' ? [] : handle; }) });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(at[0], groundHeight(...at) + 1.75, at[1]);
  camera.updateMatrixWorld();
  const meadow = createMeadow();
  const fieldFire = createFieldFire(meadow);
  const sleepers = createSleepers(structures, sites);
  const storm = new THREE.Vector4();
  const world = {
    structures, sleepers, meadow, fieldFire,
    burnPlants(point, radius) { meadow.burn(point, radius); fieldFire.ignite(point, radius); },
    regrowPlants(point, reach) { meadow.regrow(point, reach); fieldFire.putOut(point, reach); },
    meltSnow: meadow.melt,
    cutPlants: meadow.cut,
    addRings() { count('addRings'); },
    setStorm(position, strength) { storm.set(position.x, position.z, 0, strength); },
  };
  const heard = []; // where birds are frightened
  const scenes = withScenes ? createScenes({ isOnWay: () => spells.isOnWay, draw }) : undefined;
  const spells = createSpells({
    scenes,
    camera, world, effects, hand: { fingertip: camera },
    aimStart: (point) => point.copy(camera.position),
    onMagic: (point) => heard.push(point.clone()),
  });
  const physics = hasPhysics ? createPhysics(structures) : { update() {} };
  const moving = sites.filter((site) => site.motion);
  let time = 0;
  return {
    camera, structures, sleepers, meadow, fieldFire, world, effects, storm, spells, scenes, physics, calls, heard,
    aimAt(x, up, z) {
      camera.lookAt(x, groundHeight(x, z) + up, z);
      camera.updateMatrixWorld();
    },
    run(seconds, each = () => {}) {
      for (let t = 0; t < seconds - 1e-6; t += DT) {
        scenes?.update(DT);
        const [slow, magic] = [DT * (scenes?.world ?? 1), DT * (scenes?.magic ?? 1)]; // as in main.js
        spells.update(DT, (time += DT), { world: slow, magic });
        updateStructures(structures, slow, 0, spells.shatter);
        physics.update(slow);
        updateMotion(moving, slow);
        fieldFire.update(slow, { rain: 0, wet: 0 });
        each(time);
      }
    },
  };
}

export const states = (thing, state) => thing.pieces.filter((p) => p.state === state).length;
