// The anime look: every surface has two clean tones, lit and in shadow, with a soft edge.
import * as THREE from 'three';

const TONES = 64;
const SHADOW = 0.1; // how much sunlight is left on the side turned away
const EDGE_FROM = 0.5; // 0 is turned away from the sun, 0.5 sideways, 1 straight towards it
const EDGE_TO = 0.62;

export const SKY_LIGHT = '#cfdcff'; // shadows are lit by the sky, which makes them bluish
export const GROUND_LIGHT = '#93a9b8';

export function toneAt(towardsSun) {
  return SHADOW + (1 - SHADOW) * THREE.MathUtils.smoothstep(towardsSun, EDGE_FROM, EDGE_TO);
}

const tones = new THREE.DataTexture(
  Uint8Array.from({ length: TONES }, (_, i) => Math.round(toneAt(i / (TONES - 1)) * 255)), TONES, 1, THREE.RedFormat);
tones.minFilter = tones.magFilter = THREE.LinearFilter;
tones.needsUpdate = true;

export const createPaint = (options) => new THREE.MeshToonMaterial({ gradientMap: tones, ...options });
