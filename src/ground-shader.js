// Lets shaders read the land: how high it is, its colour, and what magic has done to the plants there.
import * as THREE from 'three';
import { LAND_CELL, LAND_SIZE } from './ground.js';
import { MAP_SIZE } from './land.js';
import { weathered } from './paint.js';

// What the ground, the plants and the water need to know
export const COMMON = `
  uniform sampler2D heightMap; // y: how much of the sky the trees hide
  uniform sampler2D colorMap; // how much grass there is stands in its alpha
  uniform sampler2D scarMap; // x: height that is left, y: 0 is burnt
  uniform float time;
  vec2 onMap(vec2 place) { return (place / ${LAND_CELL.toFixed(1)} + ${((MAP_SIZE - 1) / 2).toFixed(1)} + 0.5) / ${MAP_SIZE.toFixed(1)}; }
  vec2 onScars(vec2 place) { return place / ${LAND_SIZE.toFixed(1)} + 0.5; }
  // Waves of wind that run over the grass, from 0 to 1
  float gustAt(vec2 place) {
    float bend = sin(place.x * 0.021 + place.y * 0.047) * 2.2 + sin(place.y * 0.11 - time * 0.3) * 0.5;
    return smoothstep(0.25, 1.0, sin(dot(place, vec2(0.085, 0.05)) - time * 1.25 + bend));
  }
  const vec3 BURNT = vec3(0.021, 0.016, 0.012);`;

// Lets a painted material take part in this file's own shader code.
// weather: 'water' never gets wet, 'puddles' keeps some of the rain, 'grass' looks out of the snow.
export function extend(material, uniforms, { vertexHead = '', replaceInVertex = {}, fragmentHead = '', replaceInFragment = {}, weather = '' }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const swap = (code, changes) => Object.entries(changes).reduce((text, [part, own]) => text.replace(`#include <${part}>`, own), code);
    shader.vertexShader = `${COMMON}\n${vertexHead}\n` + swap(shader.vertexShader, replaceInVertex);
    shader.fragmentShader = `${COMMON}\n${fragmentHead}\n` + swap(shader.fragmentShader, replaceInFragment);
    if (weather !== 'water') weathered(shader, { hasPuddles: weather === 'puddles', isGrass: weather === 'grass' });
  };
  // three.js would otherwise take all of these for one and the same shader
  material.customProgramCacheKey = () => JSON.stringify([vertexHead, replaceInVertex, fragmentHead, replaceInFragment, weather]);
  return material;
}

export function createTexture(data, size, format, type, colorSpace = THREE.NoColorSpace) {
  const texture = new THREE.DataTexture(data, size, size, format, type);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = colorSpace;
  texture.needsUpdate = true;
  return texture;
}
