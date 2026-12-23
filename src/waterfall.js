// The waterfall at the big mountain: sheets of water that leap from the ledge and break into strands.
import * as THREE from 'three';
import { PONDS, waterHeight } from './ground.js';
import { extend } from './ground-shader.js';
import { FALL } from './mountains.js';
import { createPaint } from './paint.js';
import { BUMPS } from './river-view.js';
import { createSpray } from './spray.js';

const GRAVITY = 9.8;
const LEAP = 4.6; // metres per second away from the rock
const HALF = 4; // half as wide as it is at the top
const ACROSS = 12; // parts of a sheet
const DOWN = 44;
const LAYERS = [ // out: metres in front of the first one, thick: how much water it carries
  { out: 0, thick: 1, wide: 1 },
  { out: 0.45, thick: 0.45, wide: 1.06 },
  { out: -0.5, thick: 0.3, wide: 0.94 },
];

const bottom = waterHeight(PONDS.at(-1));
export const FALL_TIME = Math.sqrt((2 * (FALL.top - bottom)) / GRAVITY); // seconds

// Where water is that left the ledge age seconds ago, side metres from the middle
export function fallAt(age, side, out = new THREE.Vector3()) {
  const away = FALL.lip + LEAP * age;
  return out.set(FALL.x(away, side), FALL.top - (GRAVITY / 2) * age * age, FALL.z(away, side));
}

// fall: metres to the side, seconds since the ledge
export function sheetGeometry(layer) {
  const { out, wide } = LAYERS[layer];
  const [position, normal, fall, index] = [[], [], [], []];
  const place = new THREE.Vector3();
  const [outX, outZ] = [FALL.x(1) - FALL.x(0), FALL.z(1) - FALL.z(0)];
  for (let j = 0; j <= DOWN; j++) {
    const share = j / DOWN;
    const age = FALL_TIME * Math.sqrt(share * (0.25 + 0.75 * share)); // more places where it bends
    for (let i = 0; i <= ACROSS; i++) {
      const across = (i / ACROSS) * 2 - 1;
      const side = across * HALF * wide * (1 - 0.1 * Math.sin(share * Math.PI) + 0.08 * share);
      fallAt(age, side, place);
      const bulge = out * Math.min(1, age * 1.4) + (1 - across * across) * 0.5 * Math.min(1, age);
      position.push(place.x + outX * bulge, place.y, place.z + outZ * bulge);
      const [up, ahead] = [LEAP, GRAVITY * age];
      const long = Math.hypot(up, ahead);
      normal.push((outX * ahead) / long, up / long, (outZ * ahead) / long);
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
    vertexHead: 'attribute vec2 fall; varying vec2 drop; varying vec3 spot;',
    replaceInVertex: {
      begin_vertex: `
        drop = fall;
        vec3 transformed = position;
        float loose = smoothstep(0.3, 3.0, fall.y);
        transformed += normal * loose * 0.35 * sin(fall.x * 1.3 + (fall.y - time) * 5.0 + ${seed});
        spot = transformed;`,
    },
    fragmentHead: `
      varying vec2 drop;
      varying vec3 spot;
      uniform vec3 bow;
      uniform float moon;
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
        vec3 water = mix(vec3(0.1, 0.56, 0.78), vec3(0.42, 0.8, 0.93), smoothstep(0.35, 0.6, strands) * 0.6 + 0.4 * torn);
        diffuseColor.rgb = mix(water, vec3(0.95, 1.0, 1.0), white * 0.92);
        float body = mix(0.92, 0.5, torn);
        float gaps = smoothstep(0.24 * torn, 0.24 * torn + 0.16, strands);
        diffuseColor.a = ${LAYERS[layer].thick.toFixed(2)} * rim * max(body * gaps, white * 0.95);`,
      emissivemap_fragment: `
        float spark = smoothstep(0.8, 0.9, bumps(vec2(drop.x * 7.0 + bend, gone * 3.0)));
        totalEmissiveRadiance += bow * moon * white * (0.8 + 3.0 * spark * seen); // under the moon`,
    },
  });
}

// look: the colours of this moment, see day.js
export function createWaterfall(scene, groundUniforms, look) {
  const spray = createSpray(scene, groundUniforms, look, fallAt(FALL_TIME, 0), HALF);
  const sheets = LAYERS.map((_, layer) => {
    const sheet = new THREE.Mesh(sheetGeometry(layer), createSheetMaterial(spray.uniforms, layer));
    sheet.renderOrder = 2;
    scene.add(sheet);
    return sheet;
  });
  return { sheets, spray, update: spray.update };
}
