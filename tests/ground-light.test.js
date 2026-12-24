import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cloudShadeAt, shadeNumbers, updateCloudShadows } from '../src/cloud-shadows.js';
import { createSunRays, MOST_RAYS } from '../src/sun-rays.js';
import { createSparkles } from '../src/sparkles.js';

const own = (more) => ({ rays: 0, dew: 0, shadows: 0, glitter: 0, ...more });
const look = (more) => ({ white: 0, snow: 0, stars: 0, light: new THREE.Color('#ffdca6'), sun: new THREE.Vector3(0.7, 0.3, -0.5), ...more });

test('shadows of clouds are broad and soft, cover less than half of the land, and wander', () => {
  let [dark, open, steepest, n] = [0, 0, 0, 0];
  for (let x = -480; x < 480; x += 12) {
    for (let z = -480; z < 480; z += 12, n++) {
      const shade = cloudShadeAt(x, z, 0);
      assert.ok(shade >= 0 && shade <= 1);
      if (shade > 0.8) dark++;
      if (shade < 0.05) open++;
      steepest = Math.max(steepest, Math.abs(cloudShadeAt(x + 1, z, 0) - shade));
    }
  }
  assert.ok(dark / n > 0.08 && dark / n < 0.4 && open / n > 0.5, `${dark / n} dark, ${open / n} open`);
  assert.ok(steepest < 0.15, `no hard edge: ${steepest}`);
  const strip = (time) => Array.from({ length: 40 }, (_, i) => cloudShadeAt(i * 20 - 400, 0, time));
  assert.notDeepEqual(strip(0), strip(20));
});

test('every painted material knows the shadows, and they are only there by day', () => {
  for (const kind of ['toon', 'lambert', 'basic']) assert.equal(THREE.ShaderLib[kind].uniforms.shades.value, shadeNumbers, kind);
  assert.ok(THREE.ShaderChunk.lights_fragment_end.includes('vCloudShade'));
  updateCloudShadows(0.1, own({ shadows: 1 }));
  assert.ok(shadeNumbers[0] > 0.3 && shadeNumbers[0] < 0.75, 'the land stays bright enough');
  updateCloudShadows(0.1, own());
  assert.equal(shadeNumbers[0], 0);
});

test('at most 12 rays of the sun stand around her, only in the morning', () => {
  assert.ok(MOST_RAYS <= 12);
  const scene = new THREE.Scene();
  const rays = createSunRays(scene, {});
  const eyes = new THREE.Vector3(0, 2, 0);
  rays.update(0.1, eyes, look(), own()); // the first picture prepares them
  rays.update(0.1, eyes, look(), own());
  assert.equal(scene.children[0].visible, false);
  rays.update(0.1, eyes, look(), own({ rays: 0.5 }));
  assert.ok(scene.children[0].visible && scene.children[0].geometry.instanceCount <= 12);
});

test('dew sparkles in the morning, glitter on lying snow in sun and moon, and nothing else', () => {
  const scene = new THREE.Scene();
  const sparkles = createSparkles(scene, {});
  const eyes = new THREE.Vector3();
  const shown = (ownNow, lookNow) => { sparkles.update(0.1, eyes, look(lookNow), own(ownNow)); return scene.children[0].visible; };
  shown();
  assert.equal(shown(), false);
  assert.equal(shown({ dew: 1 }), true);
  assert.equal(shown({}, { white: 1 }), true);
  assert.equal(scene.children.length, 1);
});
