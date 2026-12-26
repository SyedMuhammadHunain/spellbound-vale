// What the sky sends down to her: rays, dew and glitter, fireflies and lanterns, the light of meteors, and the clouds at the edge of the world.
import * as THREE from 'three';
import { createFireflies, createFireflyView } from './fireflies.js';
import { CASTLE, groundHeight, WALK_RADIUS, waterAt } from './ground.js';
import { grassAt } from './meadow.js';
import { smooth } from './noise.js';
import { plantGlow } from './plants.js';
import { createLanternView, createSkyLanterns } from './sky-lanterns.js';
import { createSparkles } from './sparkles.js';
import { createSunRays } from './sun-rays.js';
import { DESERT } from './region-mummy-king.js';

const METEOR = { color: '#ffcf8a', power: 58, away: 13, high: 11 }; // metres from her, where their light falls on the land
const EDGE = 70; // metres before the end of the world, where the wind begins
const CLOUDS = 13; // each second, at the very edge
const STEP = 0.16; // seconds between two sprays of dew or glitter
const GLITTER = ['#ffffff', '#bfe6ff', '#ffe9b8'];

// world and effects: see world.js and effects.js. look: the colours of this moment, see day.js
export function createLivingSky(scene, world, effects, look) {
  const { skyEvents: events } = world;
  const place = new THREE.Vector3();
  const speed = new THREE.Vector3();
  const random = (size) => (Math.random() - 0.5) * 2 * size;
  const rays = createSunRays(scene, world.groundUniforms);
  const sparkles = createSparkles(scene, world.groundUniforms);
  const [fireflies, lanterns] = [createFireflies(), createSkyLanterns()];
  const [fireflyView, lanternView] = [createFireflyView(scene, fireflies), createLanternView(scene, lanterns)];
  let untilStep = 0;

  // Dew sprays from the grass where she walks, and glitter flies up from the snow.
  function sprayAtFeet(dt, { x, y, z }, velocity) {
    const pace = Math.hypot(velocity.x, velocity.z);
    if ((untilStep -= dt) > 0 || pace < 1 || y - groundHeight(x, z) > 0.4) return;
    untilStep = STEP;
    if (waterAt(x, z)) return;
    place.set(x + random(0.25), y + 0.12, z + random(0.25));
    if (look.white > 0.5) throwGlitter(place, 5, 1.1 + pace * 0.09);
    else if (events.own.dew > 0.3 && grassAt(x, z) > 0.25) {
      effects.spray(place, speed.set(velocity.x * 0.3 + random(0.9), 1.5 + pace * 0.08, velocity.z * 0.3 + random(0.9)), 4, 0.03);
      effects.burst(place, '#ffffff', 2, 1, 0.09, 0.5, 5);
    }
  }
  function throwGlitter(point, count, force) {
    const power = 0.45 + 0.55 * Math.min(1, look.light.r);
    for (const color of GLITTER) effects.burst(point, shine.set(color).multiplyScalar(power), Math.ceil(count / 3), force, 0.07 + Math.random() * 0.04, 1.1, 1.6);
  }
  const shine = new THREE.Color();

  // All magic shares one lamp, and magic goes first.
  function lightLand({ x, y, z }) {
    const power = METEOR.power * events.light;
    if (power < 1 || effects.lamp.intensity > power + 1) return;
    const { lightAt } = events;
    const flat = Math.hypot(lightAt.x, lightAt.z) || 1;
    effects.light(place.set(x + (lightAt.x / flat) * METEOR.away, y, z + (lightAt.z / flat) * METEOR.away), METEOR.color, power, METEOR.high);
  }

  // Torn clouds blow against her where the land ends.
  function blowAtEdge(dt, { x, y, z }) {
    const far = Math.hypot(x, z);
    const share = smooth((far - WALK_RADIUS + EDGE) / EDGE);
    // None through the walls of the black castle, which stands near that end of the world
    if (Math.random() > share * CLOUDS * dt || Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE.r + 30) return;
    if (Math.hypot(x - DESERT.x, z - DESERT.z) < DESERT.rim) return; // nor in the desert: its pyramid stands near the end too
    const [outX, outZ] = [x / far, z / far];
    const [ahead, aside] = [9 + Math.random() * 12, random(11)];
    place.set(x + outX * ahead - outZ * aside, y + 0.5 + Math.random() * 6, z + outZ * ahead + outX * aside);
    speed.set(-outX * 9, 0.4, -outZ * 9);
    effects.strokes.add('chimney', place, speed, 0.9 + Math.random() * 1.1, 1.5 + Math.random());
  }

  return {
    events, fireflies, lanterns,
    answer: (yaw) => events.answer({ x: -Math.sin(yaw), z: -Math.cos(yaw) }), // she casts a spell this way
    // Magic burst at a place.
    hit(point, radius) {
      fireflies.frighten(point, radius);
      lanterns.push(point, radius);
      if (look.white > 0.5 && point.y - groundHeight(point.x, point.z) < 4) throwGlitter(point, 24 + radius * 4, 5);
    },
    // feet, eyes and velocity: hers
    update(dt, { feet, eyes = feet, velocity }) {
      rays.update(dt, eyes, look, events.own);
      sparkles.update(dt, eyes, look, events.own);
      plantGlow.value = events.own.glow * (1 - 0.7 * look.white);
      const { storm } = world.wind;
      fireflies.update(dt, { feet, share: events.own.fireflies, storm });
      lanterns.update(dt, { feet, share: events.own.lanterns, storm });
      fireflyView.draw();
      lanternView.draw(dt, eyes);
      if (dt === 0) return;
      sprayAtFeet(dt, feet, velocity);
      lightLand(feet);
      blowAtEdge(dt, feet);
    },
  };
}
