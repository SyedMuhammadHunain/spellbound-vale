import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFoliage } from '../src/foliage.js';

test('every material of sleeping buildings knows where each one stands in a shared mesh', () => {
  const pictures = { leaves: new THREE.Texture(), needles: new THREE.Texture() };
  const materials = createFoliage(pictures, { time: { value: 0 }, storm: { value: new THREE.Vector4() } }, false);
  const all = [...Object.values(materials), ...['solid', 'leaves', 'fir'].map((name) => materials[name].shadow)];
  for (const material of all) {
    const lib = THREE.ShaderLib[material.isMeshDepthMaterial ? 'depth' : material.isMeshBasicMaterial ? 'basic' : 'toon'];
    const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
    material.onBeforeCompile(shader);
    const code = shader.vertexShader.slice(shader.vertexShader.indexOf('void main'));
    const first = code.indexOf('instanceMatrix');
    const declared = code.indexOf('mat4 instanceMatrix = batchingMatrix');
    if (material !== materials.glow) assert.equal(first, declared + 'mat4 '.length, material.type); // said before its first use
  }
});
