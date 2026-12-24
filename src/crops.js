// Draws the plants of the fields: with all their leaves near her, simple ones far away. The graphics chip
// bends them in the wind and away from her, and reads from the meadow's map which are mown or burnt.
import * as THREE from 'three';
import { BROWN, LOOKS } from './crop-looks.js';
import { AGES, FIELDS, plantsOf } from './fields.js';
import { groundHeight } from './ground.js';
import { extend } from './ground-shader.js';
import { cropShapes } from './crop-shapes.js';
import { createPaint } from './paint.js';
import { GROUND_BELOW, SWAY } from './plants.js';

const PATCH = 6; // metres; plants of one patch are shown alike
const UNTIL = [11, 30, 190]; // metres for near, further and far shapes

// All plants, in patches of { kind, age, places, center, radius }
export function patchesOf(fields = FIELDS) {
  return fields.flatMap((field) => plantsOf(field).flatMap((group) => {
    const cells = new Map();
    for (let i = 0; i < group.places.length; i += 4) {
      const key = `${Math.floor(group.places[i] / PATCH)},${Math.floor(group.places[i + 1] / PATCH)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(...group.places.slice(i, i + 4));
    }
    return [...cells.values()].map((places) => {
      const [x, z] = [0, 1].map((axis) => places.filter((_, i) => i % 4 === axis).reduce((sum, v) => sum + v, 0) / (places.length / 4));
      return { kind: group.kind, age: group.age, places: Float32Array.from(places), center: new THREE.Vector3(x, groundHeight(x, z) + 0.6, z), radius: PATCH * 0.8 + 1 };
    });
  }));
}

const linear = (hex) => { const { r, g, b } = new THREE.Color(hex); return `vec3(${[r, g, b].map((v) => v.toFixed(4))})`; };
const between = ([low, high], by) => `mix(${linear(low)}, ${linear(high)}, ${by})`;

function createLook(kind, age, uniforms, storm) {
  const { leaf, ripe, second, fruit = leaf, sways } = LOOKS[kind];
  const isDry = Boolean(ripe) && age === AGES - 1;
  const material = createPaint({ side: THREE.DoubleSide });
  return extend(material, { ...uniforms, storm }, {
    vertexHead: `
      attribute vec4 spot;
      attribute float part;
      uniform vec4 storm;
      uniform sampler2D pressedMap;
      uniform float tall;
      varying vec4 painted;`,
    replaceInVertex: {
      beginnormal_vertex: `
        vec2 seat = spot.xy;
        ${GROUND_BELOW}
        vec3 own = normal;
        own.xz = turn * own.xz;
        float isLeaf = step(part, 0.5) + step(2.5, part) * step(part, 3.5);
        objectNormal = normalize(mix(own, objectNormal, 0.35 + 0.35 * isLeaf)); // leaves are lit softly, vegetables look round`,
      begin_vertex: `
        ${SWAY}
        float isPicked = step(spot.w, 0.0); // its vegetable has been pulled out
        float size = abs(spot.w) * mix(0.12, 1.0, scar.a);
        float isCut = step(scar.r, 0.7); // only the stubble is left
        vec3 transformed = vec3(seat.x, floorHeight - 0.03, seat.y);
        transformed.xz += turn * position.xz * size * mix(1.0, 0.7, isCut) + push * bend * size * tall * mix(${sways.toFixed(2)}, 0.75, down);
        transformed.y += min(position.y, scar.r) * size * tall * (1.0 - ${(0.18 * sways).toFixed(3)} * gust * bend) * (1.0 - 0.4 * down);
        if ((isPicked + isCut > 0.5 && part > 0.5 && part < 2.5)) transformed = vec3(0.0, -1000.0, 0.0);
        float high = position.y;
        vec3 color = ${between(isDry ? ripe : leaf, 'smoothstep(0.05, 0.95, high)')};
        if (part > 3.5) color = ${linear(BROWN)};
        else if (part > 2.5) color = ${linear(second ?? leaf[1])} * (0.75 + 0.35 * high);
        else if (part > 1.5) color = ${linear(second ?? leaf[0])};
        else if (part > 0.5) color = ${between(fruit, 'clamp(normal.y * 0.5 + 0.5, 0.0, 1.0)')};
        color *= (0.86 + 0.28 * luck) * mix(0.62, 1.0, smoothstep(0.0, 0.35, high)); // dark near the earth
        color *= mix(vec3(1.0), vec3(1.07, 1.0, 0.86), fract(luck * 7.7));
        color += color * gust * bend * ${(0.35 * sways).toFixed(3)}; // the waves of the wind shine
        painted = vec4(mix(BURNT, color, scar.g), 0.0);`,
    },
    fragmentHead: 'varying vec4 painted;',
    weather: 'grass',
    replaceInFragment: {
      color_fragment: 'diffuseColor.rgb = painted.rgb;',
      normal_fragment_begin: 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;', // both sides are lit alike
    },
  });
}

// One mesh for each kind, age and distance. Only the patches that are seen are given to it.
export function createCrops(scene, uniforms, storm) {
  const patches = patchesOf();
  const groups = Object.entries(Object.groupBy(patches, ({ kind, age }) => `${kind}-${age}`)).map(([name, own]) => {
    const { kind, age } = own[0];
    const shapes = cropShapes[name];
    const tall = { value: shapes[0].high };
    const count = own.reduce((sum, patch) => sum + patch.places.length / 4, 0);
    const looks = shapes.map((shape) => {
      const material = createLook(kind, age, { ...uniforms, tall }, storm);
      const geometry = new THREE.InstancedBufferGeometry();
      const position = shape.points.map((v, i) => (i % 3 === 1 ? v / tall.value : v));
      geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(shape.normals, 3));
      geometry.setAttribute('part', new THREE.BufferAttribute(Float32Array.from(shape.parts), 1));
      geometry.setIndex(shape.index);
      const spots = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
      geometry.setAttribute('spot', spots);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return { mesh, geometry, spots, shown: '' };
    });
    return { patches: own, looks };
  });

  const view = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  const ball = new THREE.Sphere();
  const seen = UNTIL.map(() => []);
  function fill(look, list) {
    const { mesh, geometry, spots, shown } = look;
    const now = list.map(({ id, changes }) => `${id}.${changes}`).join();
    mesh.visible = list.length > 0;
    if (now === shown) return;
    look.shown = now;
    let count = 0;
    for (const { places } of list) {
      spots.array.set(places, count * 4);
      count += places.length / 4;
    }
    geometry.instanceCount = count;
    spots.clearUpdateRanges();
    spots.addUpdateRange(0, count * 4);
    spots.needsUpdate = count > 0;
  }
  patches.forEach((patch, id) => Object.assign(patch, { id, changes: 0 })); // changes: counts, so that a new look is given to the chip

  let drawn = 0;
  return {
    patches,
    groups,
    draw(camera) {
      drawn++;
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const group of groups) {
        for (const list of seen) list.length = 0;
        for (const patch of group.patches) {
          const distance = patch.center.distanceTo(camera.position) - PATCH / 2;
          const n = UNTIL.findIndex((until) => distance < until);
          patch.step = Math.floor(distance / PATCH);
          if (n >= 0 && view.intersectsSphere(ball.set(patch.center, patch.radius))) seen[n].push(patch);
        }
        for (const list of seen) list.sort((a, b) => a.step - b.step); // the nearest first: what they hide costs nothing
        if (drawn < 4) for (const list of seen) if (list.length === 0) list.push(group.patches[0]); // all once, behind the menu
        group.looks.forEach((look, n) => fill(look, seen[n]));
      }
    },
  };
}
