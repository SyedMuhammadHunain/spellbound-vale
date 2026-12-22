// Draws the picture, and adds a soft glow around everything brighter than white.
// Ordinary surfaces stay below GLOWS_ABOVE; magic and the sun are made brighter on purpose.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const STRENGTH = 0.4;
const RADIUS = 0.5;
const GLOWS_ABOVE = 1.4;

export function createPicture(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), STRENGTH, RADIUS, GLOWS_ABOVE));
  composer.addPass(new OutputPass());

  return {
    draw: () => composer.render(),
    setSize: (width, height) => composer.setSize(width, height),
    setSharpness: (pixelRatio) => composer.setPixelRatio(pixelRatio),
  };
}
