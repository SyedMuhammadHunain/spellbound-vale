// Brings the rules of the three fights and their bodies together: which movement and which face goes with what a
// fighter does, and the places of its body that spells aim at. This is the `shape` of each BOSS, see boss.js.
import * as THREE from 'three';
import { createPiece } from './debris.js';
import { createBeastShape } from './beast-shape.js';
import { createRoarSigns } from './beast-scenes.js';

const v = () => new THREE.Vector3();
const { min, max, sin } = Math;
const smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);

// A place that spells can aim at: it is not drawn (as hitPiece of boss-world.js).
function aim(radius) {
  const piece = createPiece({ shape: 'glow-ball', position: v(), scale: new THREE.Vector3(1, 1, 1), color: '#ffffff', matter: 'plain', moves: true, lives: { part: 'creature' } });
  piece.radius = radius;
  return piece;
}

// What the body does in each attack: told (as it is announced, t = 0..1) and done (as it lasts)
const ACTS = {
  hesk: {
    swings: { told: (t) => ({ clip: 'attack', time: 0.42 * smooth(t, 0, 0.6), show: { ears: 0.3 } }), done: (t) => ({ clip: 'attack', time: 0.42 + 0.55 * t }) },
    spring: { told: (t) => ({ clip: 'crouch', show: { ears: 1, jaw: 0.2 * t }, lean: 0.2 * t }), done: () => ({ clip: 'jump', show: { ears: 1, jaw: 0.5 }, lean: 0.35 }) },
    howl: { told: (t) => ({ clip: 'idle', show: { headUp: smooth(t, 0, 0.7), chest: t, lids: 0.6 * t } }), done: () => ({ clip: 'idle', show: { headUp: 1, chest: 0.4, jaw: 0.9, lids: 1, ears: 0.6 } }) },
  },
  sorrel: {
    images: { told: (t) => ({ clip: 'raise', time: 0.53 * t }), done: (t) => ({ clip: 'shoot', time: 0.5 * t, show: { jaw: 0.2 } }) },
    change: { told: () => ({ clip: 'cast' }), done: () => ({ clip: 'cast', show: { lids: 1 } }) },
    'false-fire': { told: (t) => ({ clip: 'raise', time: 0.53 * t, show: { headUp: 0.2 } }), done: () => ({ clip: 'cast', show: { jaw: 0.3 } }) },
  },
  odran: {
    sweep: { told: (t) => ({ clip: 'attack', time: 0.45 * smooth(t, 0, 0.7) }), done: (t) => ({ clip: 'attack', time: 0.45 + 0.65 * t, show: { jaw: 0.4 } }) },
    ring: { told: (t) => ({ clip: 'raise', time: 0.53 * t, show: { headUp: 0.3 * t } }), done: (t) => ({ clip: 'attack', time: 0.6 + 0.3 * t, lean: 0.25 }) },
    roar: { told: (t) => ({ clip: 'idle', show: { chest: t, ears: t, jaw: 0.15 * t, mane: t } }), done: () => ({ clip: 'idle', show: { chest: 0.2, ears: 0.8, jaw: 1, headUp: 0.35, lids: 0.6, mane: 1 }, lean: 0.12 }) },
    paws: { told: (t) => ({ clip: 'crouch', show: { ears: 0.8 }, lean: 0.15 * t }), done: (t) => ({ clip: 'cross', time: 0.2 + 0.55 * t, show: { jaw: 0.5, ears: 0.8 }, lean: 0.2 }) },
    leap: { told: (t) => ({ clip: 'crouch', show: { ears: 1, chest: t }, lean: 0.2 }), done: () => ({ clip: 'jump', show: { jaw: 0.8, ears: 1 }, lean: 0.4 }) },
    circles: { told: (t) => ({ clip: 'raise', time: 0.53 * t, show: { headUp: 0.5 * t, mane: t } }), done: () => ({ clip: 'cast', show: { headUp: 0.4, mane: 1, jaw: 0.3 } }) },
  },
};

// What to show for the state that b is in. b: see boss.js
export function actOf(who, b) {
  const speed = Math.hypot(b.velocity.x, b.velocity.z);
  const stands = who === 'hesk' ? 'guard' : who === 'odran' && b.form === 1 ? 'guard' : 'idle';
  switch (b.state) {
    case 'waiting': return b.data.act ?? { clip: 'idle' };
    case 'announcing': return { time: null, ...ACTS[who][b.attack]?.told(b.share) };
    case 'attacking': return { time: null, ...ACTS[who][b.attack]?.done(min(1, b.share)) };
    case 'open': return { clip: 'crouch', show: { lids: 0.4, jaw: 0.35 } };
    case 'stunned': return { clip: 'hit', time: 0.16, show: { lids: 0.8, ears: 1 } };
    case 'frozen': return { clip: 'hit', time: 0.1, show: { ears: 0.6 } };
    case 'calm': return { clip: who === 'sorrel' ? 'idle' : 'crouch', show: { lids: 0.9 } };
    case 'changing': {
      const t = min(1, b.age / 4.2);
      return t < 0.35 ? { clip: 'crouch', show: { lids: 1, chest: t } } : { clip: 'idle', show: { jaw: smooth(t, 0.4, 0.5) * (1 - smooth(t, 0.8, 0.95)), headUp: 0.6, chest: 0.6, mane: 1 } };
    }
    case 'dead': return { clip: 'kneel', time: min(1.6, b.age), loops: false, show: { lids: 0.3, ears: 0.5 } };
    default: return { clip: speed > 3.4 ? 'run' : speed > 0.4 ? 'walk' : stands, time: null, lean: who === 'odran' && b.form === 2 ? 0.14 : 0 };
  }
}

export function createFighter(scene, file, who) {
  const body = createBeastShape(scene, file, who);
  const scale = who === 'odran' ? 1.4 : 1;
  const points = [['pelvis', 0.3], ['spine_03', 0.36], ['Head', 0.25]].map(([bone, radius]) => ({ bone, piece: aim(radius * scale) }));
  const signs = who === 'odran' ? createRoarSigns(scene) : null;
  // the false foxes, made when they are first wanted
  const images = [];
  const at = v();
  const image = (i) => {
    if (!images[i]) {
      images[i] = createBeastShape(scene, file, who);
      images[i].mesh.castShadow = false; // only the true one throws a shadow
    }
    return images[i];
  };
  let form = 1;

  function show(shape, dt, b, place, facing, act, more = {}) {
    shape.update(dt, { at: place, facing, clip: act.clip ?? 'idle', time: act.time ?? null, loops: act.loops ?? true, lean: act.lean ?? 0, show: act.show ?? {}, ...more });
  }

  return {
    body,
    get parts() { return body.parts; },
    pieces: points.map((point) => point.piece),
    setForm(next) {
      if (next === form) return;
      form = next;
      body.setForm(next);
      // the coat falls from him, and with it what else still hangs there
      if (next === 2) for (const group of ['coat', 'shield', 'bronze', 'staff']) body.breakOff(group, v().set(0, 2.5, 0), 4);
    },
    breakOff: (group, velocity) => body.breakOff(group, velocity),
    jointAt(name, out) { return body.jointAt({ middle: 'spine_03', head: 'Head' }[name] ?? name, out); },
    set isVisible(value) {
      body.isVisible = value;
      if (!value) for (const one of images) if (one) one.isVisible = false;
    },
    get isVisible() { return body.isVisible; },

    update(dt, b) {
      const act = b.ending && signs ? signs.act(b) : actOf(who, b);
      at.copy(b.at);
      at.y += b.data.up ?? 0;
      const tail = { swing: b.state === 'roaming' ? 0.22 : 0.14, pace: b.state === 'announcing' ? 4.5 : 2.2 };
      show(body, dt, b, at, b.facing, act, { tail });
      body.paint.ice.value = b.state === 'frozen' ? 0.8 : 0;
      body.paint.rim.value = b.data.shown > 0 ? 5 : 1;
      if (who === 'odran') body.paint.mane.value = max(b.form === 2 ? 0.55 + 0.1 * sin(b.age * 3) : 0, act.show?.mane ?? 0);
      for (const { bone, piece } of points) body.jointAt(bone, piece.position);
      if (who === 'sorrel') {
        const list = b.hazards.filter((hazard) => hazard.isImage && !hazard.isGone);
        list.forEach((one, i) => {
          const facing = Math.atan2(one.at.x - b.arena.middle.x, one.at.z - b.arena.middle.z);
          image(i).isVisible = true;
          show(image(i), dt, b, one.at, facing, act, { tail: { still: true } });
        });
        for (let i = list.length; i < images.length; i++) images[i].isVisible = false;
      }
      signs?.update(dt, b, body);
    },

    dispose() {
      body.dispose();
      for (const one of images) one?.dispose();
      signs?.dispose();
    },
  };
}
