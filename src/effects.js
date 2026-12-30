// Fireballs, explosions, flames, sparks and flashes. Strokes are drawn in strokes.js, bolts in lightning.js.
import * as THREE from 'three';
import { createHoleView } from './black-hole.js';
import { CASTLE, groundHeight } from './ground.js';
import { createIceView } from './ice.js';
import { createLightning, createMarks } from './lightning.js';
import { createBallView } from './purple-ball.js';
import { createDragonView } from './black-flame-view.js';
import { createStrokes } from './strokes.js';
import { circleAround, createSweep } from './slash.js';

const random = (size) => (Math.random() - 0.5) * 2 * size;
const between = ([least, most]) => least + Math.random() * (most - least);
const FLASHES = 3; // of lightning, at most, in one second
const CLOSE = 14; // metres: a blast nearer than this dazzles her,
const DAZZLE_PACE = 2.2; // and this is how quickly it is over
const STILL = new THREE.Vector3();

function createParticles(scene, count) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const sizes = new Float32Array(count);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(colors, 4));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { screen: { value: innerHeight } },
    vertexShader: `
      attribute vec4 tint; attribute float size; uniform float screen; varying vec4 vTint;
      void main() {
        vTint = tint;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(size / max(-view.z, 0.1), 0.05) * screen; // one that flies past her eyes stays small
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec4 vTint;
      void main() {
        float soft = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vTint.rgb, vTint.a * soft);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  const items = Array.from({ length: count }, () => ({ life: 0, velocity: new THREE.Vector3(), color: new THREE.Color() }));
  let next = 0;

  return {
    add(position, velocity, color, size, life, gravity = 0) {
      const i = next;
      next = (next + 1) % count;
      const item = items[i];
      item.velocity.copy(velocity);
      item.color.set(color);
      Object.assign(item, { size, life, maxLife: life, gravity });
      position.toArray(positions, i * 3);
    },
    update(dt) {
      material.uniforms.screen.value = innerHeight;
      items.forEach((item, i) => {
        if (item.life <= 0) {
          sizes[i] = 0;
          return;
        }
        item.life -= dt;
        const left = Math.max(0, item.life / item.maxLife);
        item.velocity.y -= item.gravity * dt;
        positions[i * 3] += item.velocity.x * dt;
        positions[i * 3 + 1] += item.velocity.y * dt;
        positions[i * 3 + 2] += item.velocity.z * dt;
        item.color.toArray(colors, i * 4);
        colors[i * 4 + 3] = left;
        sizes[i] = item.size * (1.6 - left * 0.6);
      });
      for (const name of ['position', 'tint', 'size']) geometry.attributes[name].needsUpdate = true;
    },
  };
}

// The lamp must not turn the land right before her eyes white. far: metres from her eyes to the lamp
export const softLamp = (power, far) => Math.min(power, 6 + 4 * far);

// eyes: where the camera is
export function createEffects(scene, storm, daylight, eyes = null) {
  const strokes = createStrokes(scene, storm, daylight);
  const glow = createParticles(scene, 2500);
  const flash = new THREE.PointLight('#ffffff', 0, 45, 1.4);
  scene.add(flash);
  const lightning = createLightning(scene);
  const marks = createMarks(scene);
  const ice = createIceView(scene);
  const ball = createBallView(scene);
  const dragon = createDragonView(scene);
  const hole = createHoleView(scene);
  const fire = { place: new THREE.Vector3(), power: 0, wanted: 0 }; // the big fire that has the lamp
  const lantern = { place: new THREE.Vector3(), color: '', wanted: 0, hasLamp: false }; // a steady lamp of some place, when nothing is brighter
  let glare = 0;
  let flashes = []; // seconds since each of the last flashes of lightning
  const velocity = new THREE.Vector3();
  const place = new THREE.Vector3();

  // Strokes that fly away from a point in all directions. speed, size, life and delay are [least, most].
  function throwOut(kind, point, count, { spread = 0, speed, size, life, up = 0.3, delay = [0, 0] }) {
    for (let i = 0; i < count; i++) {
      velocity.set(random(1), random(1) + up, random(1)).normalize();
      place.copy(point).addScaledVector(velocity, spread * Math.random());
      strokes.add(kind, place, velocity.multiplyScalar(between(speed)), between(size), between(life), between(delay));
    }
  }

  const effects = {
    strokes,
    glow,
    lamp: flash, // the one light that all magic shares
    petals: { add: (...petal) => strokes.add('petal', ...petal) }, // see falling-leaves.js
    chimney: { add: (...puff) => strokes.add('chimney', ...puff) }, // see chimney-smoke.js

    burst(point, color, count, speed, size = 0.35, life = 0.8, gravity = 6) {
      for (let i = 0; i < count; i++) {
        velocity.set(random(1), random(1) + 0.3, random(1)).normalize().multiplyScalar(speed * (0.3 + Math.random()));
        glow.add(point, velocity, color, size, life * (0.5 + Math.random() * 0.5), gravity);
      }
    },

    // A vegetable bursts. size: how high it was
    pulp(point, colors, size) {
      for (const color of colors) this.burst(point, color, Math.round(5 + size * 14), 3 + size * 4, 0.12 + size * 0.3, 0.7, 11);
      this.puff(point, 1, 0.1, 0.25 + size * 0.5);
    },

    // How much bright magic there is before her eyes now, from 0 to 1. The more, the less each of it glows, see glow.js.
    get glare() { return glare; },
    dazzle(point) { if (eyes) glare = Math.min(1, glare + 0.7 * Math.max(0, 1 - point.distanceTo(eyes) / CLOSE)); },

    haze: 1, // how much smoke and dust there is, from 0 to 1; less in a fight

    // Dust
    puff(point, count, spread, size, kind = 'dust') {
      // In the black castle it is dark, small and thin, so that it never stands white in her face.
      if (kind === 'dust' && Math.hypot(point.x - CASTLE.x, point.z - CASTLE.z) < CASTLE.r + CASTLE.edge) {
        [kind, count, size] = ['gloom', count * 0.25, size * 0.5];
      }
      for (let i = 0; i < Math.ceil(count * effects.haze); i++) {
        place.copy(point).add(velocity.set(random(spread), random(spread), random(spread)));
        strokes.add(kind, place, velocity.set(random(1.2), between([1, 3]), random(1.2)), size * between([0.4, 0.8]), between([0.9, 1.8]));
      }
    },

    // The turning cloud of the storm. point is its foot.
    // grown: how much of it stands already, from 0 to 1
    whirl(point, time, dt, grown = 1) {
      for (let i = 0; i < 300 * dt; i++) {
        const height = Math.random() * 16 * grown;
        const radius = 0.7 + height * 0.3;
        const angle = Math.random() * 6.28 + time * 6;
        place.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius).add(point);
        velocity.set(-Math.sin(angle) * 9, 2, Math.cos(angle) * 9);
        strokes.add('storm', place, velocity, 0.75 + height * 0.075, between([0.4, 0.65]));
      }
    },

    // One flame on a burning piece. radius is the size of the piece.
    flame(point, radius) {
      place.copy(point).add(velocity.set(random(radius * 0.6), radius * random(0.4), random(radius * 0.6)));
      strokes.add('flame', place, STILL, Math.min(0.55, 0.24 + radius * 0.5) * between([0.7, 1.15]), between([0.4, 0.7]));
      if (Math.random() < 0.14) strokes.add('ember', place, velocity.set(random(0.8), between([1.5, 3.5]), random(0.8)), between([0.03, 0.06]), between([0.8, 1.6]));
      if (Math.random() < 0.05) strokes.add('smoke', place, velocity.set(random(0.5), between([2.5, 4]), random(0.5)), between([0.5, 0.8]), between([1.6, 2.6]), 0.3);
    },

    // One flame in a field. count: how many places burn
    fieldFlame(point, tall, count) {
      place.set(point.x + random(0.6), point.y + tall * 0.25, point.z + random(0.6));
      strokes.add(Math.random() < 0.2 ? 'blaze' : 'flame', place, STILL, (0.32 + tall * 0.3) * between([0.8, 1.3]), between([0.4, 0.75]));
      if (Math.random() < 0.16) strokes.add('ember', place, velocity.set(1 + random(1), between([1.5, 4]), 0.6 + random(1)), between([0.03, 0.06]), between([0.9, 1.8]));
      if (Math.random() < Math.min(0.12, 14 / count)) strokes.add('smoke', place, velocity.set(1.2 + random(0.6), between([3, 5]), 0.7 + random(0.6)), between([0.8, 1.4]), between([1.8, 2.8]), 0.3);
    },

    // A tall flame, in which those of a big fire join. count is how many pieces burn.
    blaze(point, count) {
      const size = Math.min(1.5, 0.75 + Math.sqrt(count) * 0.05) * between([0.75, 1.1]);
      strokes.add('blaze', point, STILL, size, between([0.45, 0.75]));
      if (Math.random() < 0.45) strokes.add('smoke', place.copy(point).setY(point.y + size * 2.5), velocity.set(random(1.5), between([5, 8]), random(1.5)), size * between([0.9, 1.4]), between([2, 3]), 0.2);
    },

    // Hung high, a light reaches far without turning the ground below it white.
    light(point, color, power, height = 1) {
      lantern.hasLamp = false;
      flash.position.copy(point);
      flash.position.y += height;
      flash.color.set(color);
      flash.intensity = power;
      if (!eyes) return;
      const far = flash.position.distanceTo(eyes);
      flash.position.y += 2.5 * Math.max(0, 1 - far / CLOSE); // higher, so that there is no white pool below it
      flash.intensity = softLamp(power, far);
    },

    // The light of a big fire. The lamp is hers when nothing else flashes. Call it for every picture.
    fireLight(point, count) {
      const dark = 1 - (daylight?.r ?? 1); // by day nobody would see it
      fire.wanted = Math.min(75, 25 + count * 2) * dark;
      if (fire.power < 1) fire.place.copy(point);
      else fire.place.lerp(point, 0.05);
    },

    // The lamp of a place, such as a camp by night. The brightest one gets it. Call it for every picture.
    // Never add a light of your own to the scene: every material would have to be made anew, and the game stands still.
    lantern(point, color, power) {
      if (power <= lantern.wanted) return;
      lantern.place.copy(point);
      lantern.color = color;
      lantern.wanted = power;
    },

    // A white-hot ball with flames that lick backwards. Call fly() while it flies and end() when it hits.
    fireball(from, speed) {
      const start = from.clone();
      const parts = [
        strokes.add('core', from, speed, 0.4, 9),
        strokes.add('comet', from, speed, 0.62, 9),
        strokes.add('comet', from, speed, 0.45, 9),
      ];
      return {
        fly(position) {
          for (let i = 0; i < 2; i++) {
            place.copy(position).add(velocity.set(random(0.25), random(0.25), random(0.25)));
            strokes.add('trail', place, velocity.copy(speed).multiplyScalar(-0.06), 0.2 + Math.random() * 0.2, 0.09 + Math.random() * 0.08);
          }
          effects.light(position, '#ff8a2b', 60 * Math.min(1, 0.15 + position.distanceTo(start) / 8)); // soft at the wand
        },
        end() { for (const part of parts) part.end(); },
      };
    },

    // A splinter of ice, with small ones behind it. Used like fireball().
    icicle(from, speed) {
      const parts = [strokes.add('icicle', from, speed, 0.2, 9), strokes.add('icicle', from, speed, 0.11, 9)];
      return {
        fly(position) {
          place.copy(position).add(velocity.set(random(0.2), random(0.2), random(0.2)));
          strokes.add('shard', place, velocity.copy(speed).multiplyScalar(0.05), between([0.03, 0.07]), between([0.2, 0.45]));
        },
        end() { for (const part of parts) part.end(); },
      };
    },

    // Where ice has hit
    frost(point, radius) {
      strokes.add('iceStar', point, STILL, 1.7, 0.18);
      strokes.add('iceRing', point, STILL, radius * 1.15, 0.45);
      throwOut('shard', point, 26, { spread: 0.6, speed: [4, 12], size: [0.06, 0.16], life: [0.35, 0.8], up: 0.6 });
      effects.light(point, '#8fe4ff', 28, 2);
    },

    // A frozen piece bursts. size: how big it was
    shatter(point, size) {
      const count = Math.random() < 0.5 ? 1 : 2;
      throwOut('shard', point, count, { spread: size * 0.5, speed: [2, 7], size: [0.07 + size * 0.1, 0.14 + size * 0.28], life: [0.6, 1.2], up: 0.5 });
      if (Math.random() < 0.06) strokes.add('iceStar', point, STILL, 0.9, 0.16);
    },
    showIce: ice.draw,

    // The purple ball draws strokes into itself while it grows; dark ones run over it.
    ballGrows(point, radius, dt) {
      for (let i = 0; i < dt * 70; i++) {
        velocity.set(random(1), random(1), random(1)).normalize();
        place.copy(point).addScaledVector(velocity, radius + between([0.5, 1.1]));
        strokes.add('violet', place, velocity.multiplyScalar(-3.2), between([0.012, 0.03]), between([0.2, 0.35]));
      }
      if (Math.random() < dt * 14) effects.darkBolt(point, radius);
      effects.light(point, '#c04bff', 14, 0.5);
    },
    darkBolt(point, radius) {
      velocity.set(random(1), random(1), random(1)).normalize();
      place.copy(point).addScaledVector(velocity, radius * 1.03);
      velocity.cross(new THREE.Vector3(random(1), random(1), random(1))).setLength(radius * 2.5);
      strokes.add('darkBolt', place, velocity, radius * 0.085, between([0.14, 0.28]));
    },
    ballTrail(point, speed, radius, dt) {
      for (let i = 0; i < dt * 60; i++) {
        velocity.set(random(1), random(1), random(1)).normalize();
        place.copy(point).addScaledVector(velocity, radius);
        strokes.add('violet', place, velocity.multiplyScalar(1.5).addScaledVector(speed, 0.12), between([0.08, 0.17]), between([0.35, 0.7]));
      }
      if (Math.random() < dt * 22) effects.darkBolt(point, radius);
      effects.light(point, '#c04bff', 60, 1);
    },
    // A piece is gone
    erased(point, speed) {
      for (let i = 0; i < 2; i++) strokes.add('violet', point, velocity.set(random(4), random(4) + 1, random(4)).addScaledVector(speed, 0.25), between([0.05, 0.1]), between([0.3, 0.6]));
    },
    // Its end: a silent ring of light
    ballEnd(point, radius) {
      strokes.add('violetRing', point, STILL, radius * 4, 0.7);
      strokes.add('violetRing', point, STILL, radius * 2.4, 0.5, 0.1);
      throwOut('violet', point, 40, { spread: radius, speed: [3, 10], size: [0.08, 0.17], life: [0.5, 1] });
    },
    // Water is thrown to both sides.
    wake(point, speed, radius) {
      for (const side of [-1, 1]) {
        velocity.set(-speed.z * side, 0, speed.x * side).setLength(6).addScaledVector(speed, 0.2).setY(7);
        this.spray(place.set(-speed.z * side, 0, speed.x * side).setLength(radius * 0.6).add(point).clone(), velocity.clone(), 9, 0.2);
      }
      effects.splash(point, 3);
    },
    // Strokes run into the black hole in a spiral.
    holePull(point, reach, dt) {
      for (let i = 0; i < dt * 190; i++) {
        velocity.set(random(1), random(0.45), random(1)).normalize();
        const far = 2.8 + Math.max(2, reach * 0.7) * Math.random() ** 2; // most of them near it
        place.copy(point).addScaledVector(velocity, far);
        if (place.y < groundHeight(place.x, place.z)) continue;
        const speed = between([9, 16]);
        velocity.multiplyScalar(-speed).add(new THREE.Vector3(velocity.z, 0, -velocity.x).multiplyScalar(-speed * 0.7));
        strokes.add(Math.random() < 0.45 ? 'darkPull' : 'pull', place, velocity, between([0.06, 0.15]), Math.min(0.5, (far - 1.5) / speed));
      }
      effects.light(point, '#ff6a4a', 45, 0);
    },
    holeEnd(point) {
      strokes.add('holeRing', point, STILL, 9, 0.6);
      throwOut('pull', point, 24, { speed: [8, 18], size: [0.04, 0.09], life: [0.25, 0.5] });
    },
    showHole: hole.show,
    track: ball.lay,
    showBall: ball.show,
    showDragon: dragon.show,
    darkFlame: dragon.flame,

    // Strokes that run round something that is held in the air
    grip(center, radius, dt) {
      if (Math.random() > dt * (20 + radius * 14)) return; // more for a bigger thing
      const angle = Math.random() * 6.28;
      const tilt = random(0.5);
      place.set(Math.cos(angle), Math.sin(angle + 1) * tilt, Math.sin(angle)).setLength(radius * between([0.95, 1.2])).add(center);
      velocity.set(-Math.sin(angle), Math.cos(angle + 1) * tilt, Math.cos(angle)).multiplyScalar(3 + radius * 1.5);
      strokes.add('grip', place, velocity, 0.045 + radius * 0.035, between([0.3, 0.5]));
    },

    leaves(point, count) {
      throwOut('leaf', point, count, { spread: 0.4, speed: [0.6, 1.8], size: [0.07, 0.13], life: [0.8, 1.5], up: 1 });
    },

    // A ring of leaves that rises from the ground
    heal(point, radius) {
      strokes.add('bloom', point, STILL, radius * 1.3, 0.5);
      const count = Math.round(16 + radius * 5);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * 6.28 + random(0.15);
        const [x, z] = [Math.cos(angle), Math.sin(angle)];
        place.set(x, 0.1, z).multiplyScalar(radius * between([0.8, 1.05])).add(point);
        velocity.set(-z * 1.6, between([2, 5]), x * 1.6);
        strokes.add('leaf', place, velocity, between([0.1, 0.2]), between([1, 1.7]), Math.random() * 0.25);
      }
    },

    // Small sharp ones, at the fingertip
    sparks(point, kind = 'boltRay') {
      throwOut(kind, point, 12, { speed: [0.8, 2.6], size: [0.006, 0.014], life: [0.12, 0.3] });
    },

    // Water that jumps up. strength is about 1 for a small thing, 10 for an explosion.
    // isQuiet: another sound tells of it already, such as her step or the waterfall
    splash(point, strength, isQuiet = false) {
      if (!isQuiet) this.onSplash?.(point, strength);
      const count = Math.round(4 + strength * 4);
      const reach = 0.15 + strength * 0.13;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * 6.28 + random(0.2);
        const [x, z] = [Math.cos(angle), Math.sin(angle)];
        if (i % 2 === 0) strokes.add('crown', place.set(x, 0, z).multiplyScalar(reach).add(point), STILL, between([0.06, 0.09]) * strength ** 0.75, between([0.35, 0.6]));
        const speed = 1.5 + strength * between([0.15, 0.75]);
        velocity.set(x * speed * 0.55 + random(0.4), speed * between([0.9, 1.4]), z * speed * 0.55 + random(0.4));
        strokes.add('drop', place.set(x, 0, z).multiplyScalar(reach).add(point), velocity, between([0.05, 0.08]) * (1 + strength * 0.12), between([0.6, 1.1]));
      }
    },

    // Water shoots out of a well.
    fountain(point) {
      for (let i = 0; i < 70; i++) {
        velocity.set(random(1.6), between([5, 13]), random(1.6));
        strokes.add('drop', place.set(random(0.5), random(0.4), random(0.5)).add(point), velocity, between([0.12, 0.34]), between([1, 1.9]));
      }
      this.splash(point, 5);
    },

    // Drops that are thrown to one side, from her knees or from the furrow below her
    spray(point, speed, count, size = 0.05) {
      for (let i = 0; i < count; i++) {
        velocity.copy(speed).multiplyScalar(between([0.5, 1.2]));
        strokes.add('drop', place.copy(point).add(velocity.clone().multiplyScalar(0.03)), velocity, size * between([0.7, 1.5]), between([0.4, 0.8]));
      }
    },

    // A whirlwind draws water up in a turning column.
    waterspout(point, dt) {
      for (let i = 0; i < dt * 130; i++) {
        const angle = Math.random() * 6.28;
        const [x, z] = [Math.cos(angle), Math.sin(angle)];
        const out = between([0.4, 1.9]);
        velocity.set(-z * 5 - x * 1.5, between([6, 14]), x * 5 - z * 1.5);
        strokes.add('drop', place.set(x * out, 0, z * out).add(point), velocity, between([0.14, 0.32]), between([0.7, 1.3]));
      }
    },

    // One place of the line where a slash has opened the water. It closes again at once.
    waterCut(point) {
      place.copy(point).add(velocity.set(random(0.12), 0, random(0.12)));
      strokes.add('crown', place, STILL, 0.1 + 0.45 * Math.random() ** 2, between([0.3, 0.6]), Math.random() * 0.06);
      for (let i = 0; i < 3; i++) strokes.add('drop', place, velocity.set(random(1.4), between([1.5, 6.5]), random(1.4)), between([0.05, 0.13]), between([0.5, 0.9]));
    },

    // kind is fire or lightning
    explosion(point, kind, isInWater = false) {
      const isFire = kind === 'fire';
      effects.dazzle(point);
      if (isInWater) {
        effects.splash(point, 10);
        effects.puff(point, 12, 1.5, 1.6, 'chimney');
        strokes.add('boltRing', point, STILL, 4.5, 0.32);
        if (!isFire) throwOut('boltRay', point, 24, { speed: [9, 18], size: [0.09, 0.18], life: [0.3, 0.6], up: 1 });
        return;
      }
      strokes.add(isFire ? 'star' : 'boltStar', point, STILL, isFire ? 4.4 : 3.4, 0.15);
      strokes.add(isFire ? 'ring' : 'boltRing', point, STILL, isFire ? 6 : 4.5, 0.32);
      throwOut(isFire ? 'ray' : 'boltRay', point, isFire ? 26 : 34, { speed: [9, 22], size: [0.09, 0.2], life: [0.35, 0.8] });
      if (isFire) throwOut('fire', point, 22, { spread: 1.2, speed: [3, 13], size: [0.7, 1.5], life: [0.3, 0.55], delay: [0.03, 0.1] });
      throwOut('smoke', point, Math.round((isFire ? 22 : 10) * effects.haze), { spread: 1.4, speed: [1.5, 5.5], size: [0.7, 1.5], life: effects.haze < 1 ? [0.5, 0.9] : [1.3, 2.2], up: 0.7, delay: [0.12, 0.35] });
    },

    mark: marks.add,
    healMarks: marks.heal,

    // A bolt from the sky, and small ones from there to things nearby.
    // Others run over the water to places. look: see lightning.js. Returns whether the land was lit up by it.
    lightning(sky, point, things, places, power = 130, look = {}) {
      lightning.strike(sky, point, look);
      for (const place of places) lightning.strike(point.clone().setY(place.y), place, { thick: 0.4, branches: 3, isFlat: true });
      for (const thing of things) lightning.strike(point, thing, { thick: 0.35, branches: 2 });
      if (!effects.mayFlash()) return false;
      effects.light(point, '#7cc8ff', power, 5);
      return true;
    },

    // The thin line that finds the way for a great bolt
    leader(sky, point, seconds) {
      lightning.strike(sky, point, { thick: 0.1, branches: 4, holds: seconds });
    },
    // The light that is drawn into the tip of the wand before a fireball. share: from 0 to 1. Call it for every picture.
    smallSun(point, share) {
      strokes.add('core', point, STILL, 0.03 + 0.2 * share, 0.05);
      effects.light(point, '#ff9a3a', 5 * share, 0.3);
    },
    // Rubble goes home on a thread of light.
    thread(from, to) {
      const life = between([0.35, 0.6]);
      strokes.add('thread', from, velocity.copy(to).sub(from).divideScalar(life), between([0.04, 0.07]), life, Math.random() * 0.25);
    },
    // Two lights that circle and melt into the purple ball
    twin(kind, point, size) {
      strokes.add(kind, point, STILL, size, 0.17);
    },
    melted(point) {
      strokes.add('violetRing', point, STILL, 1.5, 0.35);
      strokes.add('violetRing', point, STILL, 0.9, 0.25);
    },

    // Asks before every flash of lightning, and counts it: flickering light can make people ill.
    mayFlash() {
      if (flashes.length >= FLASHES) return false;
      flashes.push(0);
      return true;
    },

    // dt can be slowed down by the scene of a spell, see scenes.js; realDt cannot.
    update(dt, realDt = dt) {
      strokes.update(dt);
      glow.update(dt);
      flash.intensity *= Math.exp(-dt * 7);
      glare *= Math.exp(-dt * DAZZLE_PACE);
      // It swells and sinks slowly, so that it never flickers
      const isFlashing = !lantern.hasLamp && flash.intensity > fire.power + 5; // a spell, which goes before a fire
      fire.power = isFlashing ? 0 : fire.power + (fire.wanted - fire.power) * Math.min(1, dt * 3);
      fire.wanted = 0;
      if (fire.power > flash.intensity) effects.light(fire.place, '#ff8a3a', fire.power, 2.5);
      if (lantern.wanted > flash.intensity) {
        effects.light(lantern.place, lantern.color, lantern.wanted, 0);
        lantern.hasLamp = true;
      }
      lantern.wanted = 0;
      lightning.update(dt);
      marks.update(dt);
      ice.update();
      ball.update(dt);
      dragon.update(dt);
      hole.update(dt);
      flashes = flashes.map((age) => age + realDt).filter((age) => age <= 1);
    },
  };
  return effects;
}

// The bright line that follows a slash, drawn just in front of the eyes.
export function createSlashLine(camera, color) {
  const STEPS = 40;
  const FLASH_TIME = 0.35;
  const positions = new Float32Array((STEPS + 1) * 6);
  const index = [];
  for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(2.5), transparent: true, depthTest: false, side: THREE.DoubleSide, fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.visible = false;
  camera.add(mesh);
  let flash = 0;
  let sweep = null;
  const ends = [new THREE.Vector3(), new THREE.Vector3()];

  // Draws the line where it lies in the world, also when the player has turned away from it.
  function shapeSweep(share, width) {
    sweep.at(share, ...ends);
    const halfHeight = Math.tan((camera.fov * Math.PI) / 360);
    const isBehind = ends.map((end) => camera.worldToLocal(end).z > -0.05);
    if (isBehind[0] && isBehind[1]) return false;
    shape(ends.map(({ x, y, z }) => {
      const depth = Math.max(-z, 0.05) * halfHeight;
      return { x: x / depth / camera.aspect, y: y / depth };
    }), width);
    return true;
  }

  function shape(path, width) {
    const halfHeight = Math.tan((camera.fov * Math.PI) / 360);
    const points = path.map((p) => [p.x * halfHeight * camera.aspect, p.y * halfHeight]);
    for (let i = 0; i <= STEPS; i++) {
      const place = (i / STEPS) * (points.length - 1);
      const a = points[Math.floor(place)];
      const b = points[Math.min(Math.floor(place) + 1, points.length - 1)];
      const t = place % 1;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = (width * Math.sin((i / STEPS) * Math.PI)) / length;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const side = [-(b[1] - a[1]) * w, (b[0] - a[0]) * w];
      positions.set([x + side[0], y + side[1], -1, x - side[0], y - side[1], -1], i * 6);
    }
    geometry.attributes.position.needsUpdate = true;
  }

  return {
    flash(from, to) {
      flash = FLASH_TIME;
      shape([from, to], 0.022);
    },
    // moment is the time from letting go to the cut, see slash.js.
    update(dt, line, moment) {
      const { place } = moment;
      if (moment.purple > 0 && place) {
        if (sweep?.place !== place) {
          const { eyes, from, to, target } = place;
          sweep = { place, at: createSweep(eyes, from, to, target.center.distanceTo(eyes)) };
        }
        const afterCut = Math.max(0, moment.sinceCut) / FLASH_TIME;
        const width = moment.sinceCut < 0 ? 0.007 : 0.03 * (1 - afterCut);
        mesh.visible = afterCut < 1 && shapeSweep(moment.stretch, width);
        material.opacity = 1;
        return;
      }
      flash = Math.max(0, flash - dt);
      if (line && line.path.length > 1) shape(line.path, 0.009);
      mesh.visible = flash > 0 || (line?.path.length ?? 0) > 1;
      material.opacity = line ? 1 : flash / FLASH_TIME;
    },
  };
}

// One sign of our own: an upright stroke with a few strokes and dots around it.
function drawSign(pen, number) {
  const has = (bit) => (number >> bit) & 1;
  pen.beginPath();
  pen.moveTo(0, -20);
  pen.lineTo(0, 20);
  if (has(0)) { pen.moveTo(0, -20); pen.lineTo(13, -8); }
  if (has(1)) { pen.moveTo(0, -4); pen.lineTo(-13, -16); }
  if (has(2)) { pen.moveTo(-12, 8); pen.lineTo(12, 0); }
  if (has(3)) { pen.moveTo(0, 20); pen.lineTo(-13, 10); }
  if (has(4)) { pen.moveTo(13, 14); pen.arc(9, 14, 4, 0, Math.PI * 2); }
  pen.stroke();
}

function drawRunes() {
  const SIZE = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const pen = canvas.getContext('2d');
  pen.translate(SIZE / 2, SIZE / 2);
  pen.strokeStyle = pen.fillStyle = '#fff';
  pen.lineCap = 'round';
  const ring = (radius, width) => {
    pen.lineWidth = width;
    pen.beginPath();
    pen.arc(0, 0, radius, 0, Math.PI * 2);
    pen.stroke();
  };
  ring(496, 16);
  ring(470, 6);
  ring(378, 11);
  ring(258, 8);
  ring(236, 4);
  const SIGNS = 20;
  for (let i = 0; i < SIGNS; i++) {
    pen.save();
    pen.rotate((i / SIGNS) * Math.PI * 2);
    pen.translate(0, -424);
    pen.scale(1.55, 1.55);
    pen.lineWidth = 6.5;
    drawSign(pen, 5 + ((i * 11) % 26));
    pen.restore();
  }
  // Two triangles between the rings, with a small circle on every corner
  for (let triangle = 0; triangle < 2; triangle++) {
    const corners = [0, 1, 2].map((i) => ((i / 3) + triangle / 6) * Math.PI * 2);
    pen.lineWidth = 9;
    pen.beginPath();
    for (const angle of corners) pen.lineTo(Math.sin(angle) * 378, -Math.cos(angle) * 378);
    pen.closePath();
    pen.stroke();
    for (const angle of corners) {
      pen.beginPath();
      pen.arc(Math.sin(angle) * 327, -Math.cos(angle) * 327, 20, 0, Math.PI * 2);
      pen.stroke();
    }
  }
  const picture = new THREE.CanvasTexture(canvas);
  picture.anisotropy = 8; // stays sharp when seen from the side
  return picture;
}

// The golden circle that opens around the target of a slash.
export function createRuneCircle(scene, color) {
  const OPENS_AT = 1.3; // radians from the sheet of the cut: almost facing the player
  const LIES_AT = 0.46; // not quite flat, because the player looks along the cut and would see a line
  const TURN_SPEED = 1.1;
  const HIDDEN = 0.3; // how much of the circle shines through the building
  const material = new THREE.MeshBasicMaterial({
    map: drawRunes(), color: new THREE.Color(color).multiplyScalar(5), transparent: true,
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const throughWalls = material.clone();
  throughWalls.depthTest = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.add(new THREE.Mesh(mesh.geometry, throughWalls));
  mesh.visible = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  const basis = new THREE.Matrix4();
  const up = new THREE.Vector3();
  const facing = new THREE.Vector3();
  let place = null;
  let circle = null;
  let turned = 0;

  return {
    update(dt, moment) {
      mesh.visible = moment.circle > 0;
      if (!mesh.visible) return;
      if (place !== moment.place) {
        place = moment.place;
        circle = circleAround(place.target, place.eyes, place.from, place.to);
        // The near side hangs down, but not into the ground.
        const drop = Math.sin(LIES_AT) * circle.radius + 0.6;
        const { x, y, z } = circle.center;
        circle.tip = y - groundHeight(x, z) > drop ? 1 : -1;
      }
      const isOpening = moment.sinceCut < 0;
      const open = isOpening ? moment.circle : 1;
      const angle = THREE.MathUtils.lerp(OPENS_AT, LIES_AT, open) * circle.tip;
      facing.copy(circle.normal).applyAxisAngle(circle.side, angle);
      up.crossVectors(facing, circle.side);
      mesh.quaternion.setFromRotationMatrix(basis.makeBasis(circle.side, up, facing));
      mesh.rotateZ((turned += dt * TURN_SPEED));
      mesh.position.copy(circle.center);
      mesh.scale.setScalar(circle.radius * (0.35 + 0.65 * open + Math.max(0, moment.sinceCut) * 0.5));
      material.opacity = Math.min(1, moment.circle * 2);
      throughWalls.opacity = material.opacity * HIDDEN;
    },
  };
}
