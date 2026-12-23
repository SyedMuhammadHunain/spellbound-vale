// White water around every stone that stands in the river or the stream, with a tail behind it.
import * as THREE from 'three';
import { extend } from './ground-shader.js';
import { riverAt } from './ground.js';
import { createPaint } from './paint.js';
import { BUMPS } from './river-view.js';
import { looks } from './trees.js';

const SIDES = 20;
const [INNER, OUTER] = [0.7, 1.75]; // compared with the stone
const TAIL = 1.5; // how much longer it is behind the stone

// A flat ring. ring: 0 at the stone, 1 outside; how far behind it the place lies, from -1 to 1
function ringGeometry() {
  const [position, normal, ring, index] = [[], [], [], []];
  for (let i = 0; i <= SIDES; i++) {
    const angle = (i / SIDES) * Math.PI * 2;
    const behind = Math.cos(angle);
    for (const share of [0, 1]) {
      const far = share ? OUTER + TAIL * Math.max(0, behind) ** 3 : INNER;
      position.push(Math.sin(angle) * (share ? OUTER : INNER), 0, behind * far);
      normal.push(0, 1, 0);
      ring.push(share, behind);
    }
    if (i < SIDES) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry.setAttribute('ring', new THREE.Float32BufferAttribute(ring, 2));
}

export function createStoneFoam(scene, groundUniforms, sites) {
  const wet = sites.filter(({ x, z, isStep, isInWater }) => (isStep || isInWater) && riverAt(x, z)?.off < riverAt(x, z)?.half + 0.3);
  const material = extend(createPaint({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), groundUniforms, {
    weather: 'water',
    vertexHead: 'attribute vec2 ring; varying vec2 onRing; varying vec3 onWater;',
    replaceInVertex: { begin_vertex: 'vec3 transformed = position; onRing = ring; onWater = (instanceMatrix * vec4(position, 1.0)).xyz;' },
    fragmentHead: `varying vec2 onRing; varying vec3 onWater; ${BUMPS}`,
    replaceInFragment: {
      color_fragment: `
        float torn = bumps(onWater.xz * 2.4 + vec2(time * 0.5, -time * 0.4)) * 0.6 + bumps(onWater.xz * 6.0 - time * 0.9) * 0.4;
        float reach = 0.42 + 0.22 * onRing.y; // more behind it
        diffuseColor.rgb = vec3(0.93, 1.0, 1.0);
        diffuseColor.a = 0.9 * (1.0 - smoothstep(reach, reach + 0.12, onRing.x + (torn - 0.5) * 0.9));`,
    },
  });
  const rings = new THREE.InstancedMesh(ringGeometry(), material, wet.length);
  const [matrix, turn, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
  const isThere = wet.map(() => null);
  rings.renderOrder = 2; // on the water

  // Where a stone was broken or carried away, its foam goes too.
  function update() {
    wet.forEach((site, i) => {
      const stands = !site.isAwake || site.structure.pieces[0].state === 'solid';
      if (stands === isThere[i]) return;
      isThere[i] = stands;
      const { flow, height } = riverAt(site.x, site.z);
      const wide = stands ? looks[site.look].reach * site.size : 0;
      turn.setFromAxisAngle(up, Math.atan2(flow.x, flow.z));
      rings.setMatrixAt(i, matrix.compose(new THREE.Vector3(site.x, height + 0.04, site.z), turn, new THREE.Vector3(wide, 1, wide)));
      rings.instanceMatrix.needsUpdate = true;
    });
  }
  update();
  rings.computeBoundingSphere();
  scene.add(rings);
  return { rings, wet, update };
}
