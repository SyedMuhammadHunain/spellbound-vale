// What things are made of, and how that looks: grain in wood, soft spots on stone, tiles on roofs.
// It is painted in each piece's own space, so it moves with the piece when a building breaks.
import * as THREE from 'three';
import { chance, LAND_CELL, LAND_SIZE } from './ground.js';
import { FALL } from './mountains.js';

export const MATTERS = ['plain', 'wood', 'stone', 'plaster', 'tiles', 'bark', 'rock', 'round', 'mossy']; // round: logs without bark, mossy: rock with moss on top
const FILL = 0.012; // metres that a piece is drawn larger, so that no light comes through between two
const MAP_POINTS = LAND_SIZE / LAND_CELL + 1;

export const landHeights = { value: null }; // the map of the land, set by plants.js

// One number: its whole part says what it is made of, the rest is luck, so that no two pieces are painted alike.
export const matterNumber = (name, { x, y, z }) => MATTERS.indexOf(name) + 0.9 * chance(Math.round(x * 20), Math.round(z * 20), 90 + Math.round(y * 20));

// How large a piece is drawn
export const drawnScale = (scale, isLeaf, target) => (isLeaf ? target.copy(scale) : target.copy(scale).addScalar(scale.x < 0.02 ? 0 : FILL));

// Tells the shader where each corner lies inside its piece, and how large the piece is.
export function markSurface(geometry, scale = new THREE.Vector3(1, 1, 1), matter = null) {
  const { position } = geometry.attributes;
  const [inside, size] = [new Float32Array(position.count * 3), new Float32Array(position.count * 3)];
  for (let i = 0; i < position.count; i++) {
    inside.set([position.getX(i) * scale.x, position.getY(i) * scale.y, position.getZ(i) * scale.z], i * 3);
    size.set([scale.x, scale.y, scale.z], i * 3);
  }
  geometry.setAttribute('inside', new THREE.BufferAttribute(inside, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 3));
  if (matter !== null) geometry.setAttribute('matter', new THREE.BufferAttribute(new Float32Array(position.count).fill(matter), 1));
  return geometry;
}

const IN_VERTEX = `
  attribute vec3 inside;
  attribute vec3 size;
  attribute float matter;
  attribute float moss; // only stones from the pack have it
  varying float mossy;
  varying vec3 spotIn;
  flat varying vec3 wide;
  flat varying float madeOf;`;

const IN_FRAGMENT = `
  uniform sampler2D landHeights;
  varying float mossy;
  varying vec3 spotIn;
  flat varying vec3 wide;
  flat varying float madeOf;
  float soft(float from, float value) { return smoothstep(from, from + 0.07, value); }

  float grainOf(vec3 p, float luck) {
    // x along the piece, y across it
    vec2 at = wide.x >= wide.y && wide.x >= wide.z ? vec2(p.x, p.y + p.z * 1.37) : wide.y >= wide.z ? vec2(p.y, p.x + p.z * 1.37) : vec2(p.z, p.x + p.y * 1.37);
    float grain = weatherNoise(vec2(at.x * 0.9 + luck * 17.0, at.y * 8.0 + luck * 31.0));
    float tone = 1.05 - 0.17 * soft(0.56, grain) - 0.09 * soft(0.72, grain);
    float middle = max(min(wide.x, wide.y), min(max(wide.x, wide.y), wide.z));
    if (middle > 0.5) { // wide pieces are boards side by side
      float board = at.y / 0.3 + 0.25;
      tone *= 0.95 + 0.1 * weatherDice(vec2(floor(board), floor(luck * 50.0)));
      tone *= 1.0 - 0.3 * smoothstep(0.44, 0.47, abs(fract(board) - 0.5));
    }
    return tone;
  }

  float tilesOf(vec3 p, float luck) {
    vec2 count = max(vec2(1.0), floor(wide.xz / vec2(0.27, 0.31) + 0.5));
    vec2 at = (p.xz / wide.xz + 0.5) * count;
    at.x += 0.5 * mod(floor(at.y), 2.0);
    vec2 cell = floor(at);
    vec2 f = fract(at) - vec2(0.5, 0.0);
    float below = f.y - (1.0 - 1.1 * f.x * f.x); // under the round end of a tile
    float tone = mix(0.92, 1.1, f.y) + 0.15 * (weatherDice(cell + floor(luck * 60.0)) - 0.5);
    return tone * (1.0 - 0.3 * smoothstep(-0.05, 0.03, below)) * (1.0 - 0.15 * smoothstep(0.42, 0.47, abs(f.x)));
  }

  // Large blocks are a wall of smaller stones
  float stonesOf(vec3 p, float luck) {
    float high = floor(wide.y / 0.45 + 0.4);
    bool isAlongX = wide.x > wide.z;
    float long_ = isAlongX ? wide.x : wide.z;
    float many = floor(long_ / 0.55 + 0.4);
    if (high * many < 1.5) return 1.0;
    vec2 at = vec2((isAlongX ? p.x : p.z) / long_ + 0.5, p.y / wide.y + 0.5) * vec2(max(many, 1.0), max(high, 1.0));
    float row = floor(at.y);
    at.x += mod(row, 2.0) * (0.25 + 0.3 * luck);
    vec2 rim = (0.5 - abs(fract(at) - 0.5)) * 0.5; // metres to the next stone
    float tone = 0.93 + 0.14 * weatherDice(vec2(floor(at.x), row) + floor(luck * 70.0));
    return tone * (1.0 - 0.2 * (1.0 - smoothstep(0.012, 0.03, min(rim.x, rim.y))));
  }

  float barkOf(vec3 p, float luck, float many) {
    vec2 around = normalize(p.xz + 0.0001) * many;
    float grain = weatherNoise(vec2(around.x + p.y * 0.35 + luck * 23.0, around.y - p.y * 0.2 + luck * 11.0));
    return 1.08 - 0.2 * soft(0.45, grain) - 0.14 * soft(0.66, grain);
  }

  float paintOf(vec3 p, float close) {
    float luck = fract(madeOf);
    int kind = int(madeOf) == 8 ? 6 : int(madeOf);
    float spots = weatherNoise(vec2(p.x + p.z, p.y - p.z * 0.6) * 2.6 + luck * 40.0);
    float tone = 1.0;
    if (kind == 1) tone = grainOf(p, luck);
    else if (kind == 2 || kind == 6) tone = 0.97 + 0.09 * soft(0.55, spots) - 0.1 * soft(0.62, 1.0 - spots);
    if (kind == 2) tone *= stonesOf(p, luck);
    else if (kind == 4) return tilesOf(p, luck);
    else if (kind == 5) return barkOf(p, luck, 2.6);
    else if (kind == 7) {
      float out_ = length(p.xz) / wide.x * 2.0;
      if (wide.y * 0.5 - abs(p.y) < 0.012 && wide.x > 0.15) return 1.2 - 0.16 * step(0.5, fract(out_ * 2.6 + 0.2)) - 0.2 * step(0.86, out_);
      return barkOf(p, luck, 3.4);
    }
    vec3 rim = wide * 0.5 - abs(p);
    float edge = max(min(rim.x, rim.y), min(max(rim.x, rim.y), rim.z)); // metres to the nearest edge
    if (kind == 3) return 1.0 - 0.05 * soft(0.55, weatherNoise(vec2((p.x + p.z) * 1.3, p.y * 7.0) + luck * 40.0)) * smoothstep(0.0, 0.12, edge);
    if (kind != 6) tone += 0.17 * close * (1.0 - smoothstep(0.012, 0.03, edge + 0.02 * (spots - 0.5)));
    return tone;
  }`;

// Lets the shader of solid pieces show what they are made of. Call it before weathered().
export function painted(shader) {
  shader.uniforms.landHeights = landHeights;
  shader.vertexShader = `${IN_VERTEX}\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
    wide = size * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    spotIn = inside * wide / max(size, vec3(0.0001));
    madeOf = matter;
    mossy = moss;`);
  shader.fragmentShader = `${IN_FRAGMENT}\n${shader.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
    float farAway = length(vViewPosition);
    vec3 standsAt = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
    if (madeOf >= 8.0) {
      float tufts = weatherNoise(vec2(spotIn.x + spotIn.y * 0.7, spotIn.z - spotIn.y * 0.5) * 3.4) * 0.6 + weatherNoise(vec2(spotIn.x - spotIn.y, spotIn.z + spotIn.y) * 9.0) * 0.4;
      float grown = mossy + (tufts - 0.5) * 0.45;
      vec3 green = mix(vec3(0.13, 0.27, 0.07), vec3(0.3, 0.46, 0.12), smoothstep(0.35, 0.7, tufts + mossy * 0.2));
      diffuseColor.rgb = mix(diffuseColor.rgb, green, smoothstep(0.32, 0.42, grown));
    }
    if (int(madeOf) == 6 || int(madeOf) == 8) { // the spray of the waterfall keeps the rocks around it wet and dark
      float spray = 1.0 - smoothstep(13.0, 27.0, distance(standsAt.xz, vec2(${FALL.x(FALL.pool).toFixed(1)}, ${FALL.z(FALL.pool).toFixed(1)})));
      if (spray > 0.0) diffuseColor.rgb *= 1.0 - 0.3 * spray * (1.0 - wet) * (0.7 + 0.6 * weatherNoise(standsAt.xz * 1.3 + standsAt.y));
    }
    if (farAway < 80.0) {
      if (madeOf >= 1.0) diffuseColor.rgb *= mix(1.0, paintOf(spotIn, 1.0 - smoothstep(10.0, 30.0, farAway)), 1.0 - smoothstep(30.0, 78.0, farAway));
      // Everything is a little darker and cooler where it stands on the land.
      float land = texture2D(landHeights, (standsAt.xz / ${LAND_CELL.toFixed(1)} + ${((MAP_POINTS - 1) / 2).toFixed(1)} + 0.5) / ${MAP_POINTS.toFixed(1)}).r;
      diffuseColor.rgb *= mix(vec3(0.68, 0.76, 0.88), vec3(1.0), max(smoothstep(-0.1, 1.3, standsAt.y - land), smoothstep(40.0, 78.0, farAway)));
    }`);
}
