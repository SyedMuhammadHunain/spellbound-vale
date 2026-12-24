// The wave that runs outwards when a giant hits the ground: earth and stones are thrown up, and light runs along them.
// In the air there is only the light. Where it is and whom it hits is worked out in creatures.js.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { chance, groundHeight } from './ground.js';

const MOST = 3; // rings at the same time
const PARTS = 64; // around each ring
const CLODS = 54;
const LIP = 0.55; // metres, how high the wave stands
const [INNER, OUTER] = [1.5, 0.45]; // metres behind and before its crest

export function createSlamRings(scene) {
  const clock = { value: 0 };
  const places = new Float32Array(MOST * (PARTS + 1) * 3 * 3);
  const spots = new Float32Array(MOST * (PARTS + 1) * 3 * 3); // across: -1 behind, 0 crest, 1 before; around; how strong
  const index = [];
  for (let ring = 0; ring < MOST; ring++) for (let i = 0; i < PARTS; i++) for (let row = 0; row < 2; row++) {
    const a = (ring * (PARTS + 1) + i) * 3 + row;
    index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
  geometry.setAttribute('spot', new THREE.BufferAttribute(spots, 3));
  geometry.setIndex(index);
  const wave = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { clock },
    vertexShader: `
      attribute vec3 spot;
      varying vec3 at;
      void main() { at = spot; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    // Flat tongues of light, drawn 12 times a second, as all magic here is
    fragmentShader: `
      uniform float clock;
      varying vec3 at;
      void main() {
        float drawn = floor(clock * 12.0) / 12.0;
        float jagged = 0.5 * sin(at.y * 23.0 + drawn * 9.0) + 0.3 * sin(at.y * 51.0 - drawn * 14.0) + 0.2 * sin(at.y * 87.0);
        float edge = at.x < 0.0 ? 1.0 + at.x * (1.25 + 0.55 * jagged) : 1.0 - at.x * 1.3;
        edge *= at.z;
        if (edge < 0.12) discard;
        vec3 color = edge > 0.82 ? vec3(1.5, 1.6, 0.95) : edge > 0.5 ? vec3(0.62, 1.05, 0.38) : vec3(0.13, 0.4, 0.2);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  wave.frustumCulled = false;
  const clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), createPaint({ color: '#8a6b46' }), MOST * CLODS);
  clods.castShadow = true;
  clods.frustumCulled = false;
  scene.add(wave, clods);
  let isFirst = true;
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const size = new THREE.Vector3();

  return {
    // rings: see creatures.js. strengthOf(ring) goes from 1 to 0 at its end.
    update(dt, rings, strengthOf) {
      clock.value += dt;
      wave.visible = clods.visible = isFirst || rings.length > 0; // the first picture prepares them, behind the menu
      isFirst = false;
      clods.count = 0;
      geometry.setDrawRange(0, Math.min(MOST, rings.length) * PARTS * 12);
      rings.slice(0, MOST).forEach((ring, n) => {
        const strong = strengthOf(ring);
        const { at, r, up } = ring;
        for (let i = 0; i <= PARTS; i++) {
          const around = (i / PARTS) * Math.PI * 2;
          const [x, z] = [Math.cos(around), Math.sin(around)];
          for (let row = 0; row < 3; row++) {
            const out = Math.max(0.05, r + [-INNER, 0, OUTER][row]);
            const [px, pz] = [at.x + x * out, at.z + z * out];
            const k = ((n * (PARTS + 1) + i) * 3 + row) * 3;
            const high = up > 0 ? up + (row === 1 ? 0.25 : -0.15) : row === 1 ? LIP * (0.4 + 0.6 * strong) : 0.08;
            places.set([px, groundHeight(px, pz) + high, pz], k);
            spots.set([row - 1, around, strong], k);
          }
        }
        if (up > 0) return;
        for (let i = 0; i < CLODS; i++) {
          const around = ((i + chance(i, n, 5) * 0.8) / CLODS) * Math.PI * 2;
          const phase = (r * 0.42 + chance(i, 3, 6)) % 1; // each one hops, and another follows
          const out = r - 0.75 + 0.9 * chance(i, Math.floor(r * 0.42 + chance(i, 3, 6)), 7);
          place.set(at.x + Math.cos(around) * out, 0, at.z + Math.sin(around) * out);
          place.y = groundHeight(place.x, place.z) - 0.1 + Math.sin(phase * Math.PI) * (0.35 + 0.75 * chance(i, 1, 8)) * strong;
          size.setScalar((0.16 + 0.34 * chance(i, 2, 9) ** 2) * (0.3 + 0.7 * strong));
          clods.setMatrixAt(clods.count++, matrix.compose(place, turned.setFromEuler(angles.set(phase * 5 + i, i, phase * 3)), size));
        }
      });
      if (rings.length === 0) return;
      geometry.attributes.position.needsUpdate = geometry.attributes.spot.needsUpdate = true;
      clods.instanceMatrix.needsUpdate = true;
    },
  };
}
