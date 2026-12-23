// The waterfall at the big mountain: sheets of water that leap from the ledge and break into strands.
import * as THREE from 'three';
import { fallAt, fallingWaterAt, FALL_TIME, HALF, OUT, seenFromFall } from './falling-water.js';
import { extend } from './ground-shader.js';
import { createPaint } from './paint.js';
import { BUMPS } from './river-view.js';
import { createSpray } from './spray.js';

const ACROSS = 12; // parts of a sheet
const DOWN = 44;
const LAYERS = [ // out: metres in front of the first one, thick: how much water it carries
  { out: 0, thick: 1, wide: 1 },
  { out: 0.45, thick: 0.45, wide: 1.06 },
  { out: -0.5, thick: 0.3, wide: 0.94 },
];

const GAPS = 6; // so many things can part the water at once
const THIN = 0.15; // metres; thinner things do not part it
const HER = { radius: 0.5, height: 1.75 };
const HOLE_LASTS = 1.3; // seconds
const WALL_LASTS = 2.4;

// fall: metres to the side, seconds since the ledge
export function sheetGeometry(layer) {
  const { out, wide } = LAYERS[layer];
  const [position, normal, fall, index] = [[], [], [], []];
  const place = new THREE.Vector3();
  for (let j = 0; j <= DOWN; j++) {
    const share = j / DOWN;
    const age = FALL_TIME * Math.sqrt(share * (0.25 + 0.75 * share)); // more places where it bends
    for (let i = 0; i <= ACROSS; i++) {
      const across = (i / ACROSS) * 2 - 1;
      const side = across * HALF * wide * (1 - 0.1 * Math.sin(share * Math.PI) + 0.08 * share);
      fallAt(age, side, place);
      const bulge = out * Math.min(1, age * 1.4) + (1 - across * across) * 0.5 * Math.min(1, age);
      position.push(place.x + OUT.x * bulge, place.y, place.z + OUT.z * bulge);
      normal.push(OUT.x, 0, OUT.z);
      fall.push(side, age);
      if (i === 0 || j === 0) continue;
      const n = j * (ACROSS + 1) + i;
      index.push(n - ACROSS - 2, n - 1, n - ACROSS - 1, n - ACROSS - 1, n - 1, n);
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('fall', new THREE.Float32BufferAttribute(fall, 2));
  return geometry;
}

// Clear and blue at the ledge; further down the air tears it into white strands.
function createSheetMaterial(uniforms, layer) {
  const seed = (layer * 17.3).toFixed(1);
  return extend(createPaint({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), uniforms, {
    weather: 'water',
    vertexHead: 'attribute vec2 fall; varying vec2 drop; varying vec3 spot; uniform vec4 storm;',
    replaceInVertex: {
      begin_vertex: `
        drop = fall;
        vec3 transformed = position;
        float loose = smoothstep(0.3, 3.0, fall.y);
        transformed += normal * loose * 0.35 * sin(fall.x * 1.3 + (fall.y - time) * 5.0 + ${seed});
        vec2 toStorm = storm.xy - transformed.xz; // the storm bends it to its side
        float pull = storm.w * exp(-dot(toStorm, toStorm) / 260.0) * loose;
        transformed.xz += (normalize(toStorm + 0.01) * 5.5 * loose + normalize(toStorm + 0.01).yx * vec2(-1.0, 1.0) * sin(time * 4.0 + fall.y * 2.0)) * pull;
        spot = transformed;`,
    },
    fragmentHead: `
      varying vec2 drop;
      varying vec3 spot;
      uniform vec3 bow;
      uniform float moon;
      uniform vec4 gaps[${GAPS}]; // side, top, half as wide, how open
      uniform vec4 hole; // side, height, radius, how open
      ${BUMPS}`,
    replaceInFragment: {
      normal_fragment_maps: 'normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);', // light from the sky, on both sides alike
      color_fragment: `
        float gone = drop.y - time;
        float torn = smoothstep(0.25, 2.2, drop.y); // 0 at the ledge, 1 where the air has torn it
        float seen = 1.0 - smoothstep(110.0, 170.0, length(cameraPosition - spot)); // fine strands only from near
        float bend = bumps(vec2(drop.x * 0.6 + ${seed}, gone * 1.1)) * 1.6;
        float strands = bumps(vec2(drop.x * 1.5 + bend + ${seed}, gone * 1.7));
        if (seen > 0.0) strands = mix(strands, strands * 0.45 + bumps(vec2(drop.x * 5.0 + bend * 1.5, gone * 2.6 + ${seed})) * 0.35 + bumps(vec2(drop.x * 12.0 - bend, gone * 4.5)) * 0.2, seen);
        float rim = 1.0 - smoothstep(0.72, 1.0, abs(drop.x) / ${HALF.toFixed(1)} + (bumps(vec2(sign(drop.x) * 9.0, gone * 2.2)) - 0.5) * 0.5 * (0.3 + torn));
        float white = smoothstep(0.62 - 0.2 * torn, 0.72 - 0.14 * torn, strands);
        float open = 0.0;
        float torn2 = (bumps(vec2(drop.x * 4.0, gone * 3.0)) - 0.5);
        for (int i = 0; i < ${GAPS}; i++) {
          float below = gaps[i].y - spot.y;
          if (gaps[i].w < 0.01 || below < -0.4) continue;
          float wide = gaps[i].z * (1.0 - smoothstep(gaps[i].z * 4.0, gaps[i].z * 11.0, below)) + torn2 * 0.25;
          float off = abs(drop.x - gaps[i].x);
          open = max(open, gaps[i].w * smoothstep(0.0, 0.12, below) * (1.0 - smoothstep(wide - 0.12, wide, off)));
          white = max(white, gaps[i].w * (1.0 - smoothstep(0.12, 0.4, abs(max(off - wide, -below)))) * smoothstep(-0.4, 0.0, below)); // it jumps up there
        }
        float away = length(vec2(drop.x - hole.x, (spot.y - hole.y) * 0.8)) + torn2 * 2.0;
        open = max(open, hole.w * (1.0 - smoothstep(hole.z * 0.7, hole.z, away)));
        white = max(white, hole.w * (1.0 - smoothstep(0.1, 1.2, abs(away - hole.z))));
        vec3 water = mix(vec3(0.1, 0.56, 0.78), vec3(0.42, 0.8, 0.93), smoothstep(0.35, 0.6, strands) * 0.6 + 0.4 * torn);
        diffuseColor.rgb = mix(water, vec3(0.95, 1.0, 1.0), white * 0.92);
        float body = mix(0.92, 0.5, torn);
        float threads = smoothstep(0.24 * torn, 0.24 * torn + 0.16, strands);
        diffuseColor.a = ${LAYERS[layer].thick.toFixed(2)} * rim * max(body * threads, white * 0.95) * (1.0 - open);`,
      emissivemap_fragment: `
        float spark = smoothstep(0.8, 0.9, bumps(vec2(drop.x * 7.0 + bend, gone * 3.0)));
        totalEmissiveRadiance += bow * moon * white * (0.8 + 3.0 * spark * seen); // under the moon`,
    },
  });
}

// look: the colours of this moment, see day.js
export function createWaterfall(scene, groundUniforms, look) {
  const landing = fallAt(FALL_TIME, 0);
  const spray = createSpray(scene, groundUniforms, look, landing, HALF);
  Object.assign(spray.uniforms, {
    gaps: { value: Array.from({ length: GAPS }, () => new THREE.Vector4()) },
    hole: { value: new THREE.Vector4() },
  });
  const sheets = LAYERS.map((_, layer) => {
    const sheet = new THREE.Mesh(sheetGeometry(layer), createSheetMaterial(spray.uniforms, layer));
    sheet.renderOrder = 2;
    scene.add(sheet);
    return sheet;
  });
  const { gaps: { value: gaps }, hole: { value: hole }, burst: { value: burst } } = spray.uniforms;
  const sources = gaps.map(() => null); // what stands in each gap
  const top = new THREE.Vector3();
  let holeAge = HOLE_LASTS;
  let holeStart = 0;
  burst.w = WALL_LASTS;

  // Is this thing in the water? Then the water parts at its top.
  function noticeIn(source, x, y, z, radius, found) {
    const seen = seenFromFall(top.set(x, y, z));
    if (seen && Math.abs(seen.front) < 0.7 + radius && Math.abs(seen.side) < HALF + radius) found.set(source, { side: seen.side, y, radius });
  }

  function partWater(dt, { feet, structures }) {
    const found = new Map();
    noticeIn('her', feet.x, feet.y + HER.height, feet.z, HER.radius, found);
    for (const { center, pieces, site } of structures) {
      if (site?.isFixed || Math.hypot(center.x - landing.x, center.z - landing.z) > 30) continue;
      for (const piece of pieces) {
        const { position: { x, y, z }, scale } = piece;
        const radius = (scale.x + scale.z) / 4;
        if (radius > THIN && !piece.leaf) noticeIn(piece, x, y + scale.y / 2, z, radius, found);
      }
    }
    gaps.forEach((gap, i) => {
      const place = found.get(sources[i]);
      found.delete(sources[i]);
      if (place) gap.set(place.side, place.y, place.radius, Math.min(1, gap.w + dt * 5));
      else gap.w = Math.max(0, gap.w - dt * 2.5);
      if (gap.w === 0) sources[i] = null;
    });
    const largest = [...found].sort(([, a], [, b]) => b.radius - a.radius);
    for (const [source, { side, y, radius }] of largest) {
      const free = sources.indexOf(null);
      if (free < 0) return;
      sources[free] = source;
      gaps[free].set(side, y, radius, 0.01);
    }
  }

  return {
    sheets,
    spray,
    gaps,
    hole,
    // Is this place behind the falling water?
    isBehind({ x, y, z }) {
      const seen = seenFromFall(top.set(x, y + 1, z));
      return Boolean(seen) && Math.abs(seen.side) < HALF && seen.front < 0 && seen.front > -9; // as far as the rock
    },
    get isOverHer() { return sources.includes('her'); },

    // An explosion. Returns whether it was in the water.
    hit(point, radius) {
      const seen = seenFromFall(point);
      if (!seen || !fallingWaterAt(point, radius * 0.6)) return false;
      holeAge = 0;
      holeStart = seen.age;
      hole.set(seen.side, point.y, radius * 0.75, 1);
      burst.set(point.x, point.y, point.z, 0);
      return true;
    },

    // now: { feet: where she stands, storm: as in effects, structures: everything that is awake }
    update(dt, now) {
      partWater(dt, now);
      holeAge = Math.min(HOLE_LASTS, holeAge + dt);
      hole.w = 1 - THREE.MathUtils.smoothstep(holeAge, HOLE_LASTS * 0.4, HOLE_LASTS);
      if (hole.w > 0) hole.y = fallAt(holeStart + holeAge, 0, top).y; // it falls with the water
      burst.w = Math.min(WALL_LASTS, burst.w + dt);
      spray.update(now.feet, now.storm);
      spray.parts.wall.visible &&= burst.w < WALL_LASTS;
    },
  };
}
