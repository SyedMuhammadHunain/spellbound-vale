// Draws the picture, and adds a soft glow around everything brighter than white.
// Ordinary surfaces stay below GLOWS_ABOVE; magic and the sun are made brighter on purpose.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const STRENGTH = 0.4;
const RADIUS = 0.5;
const GLOWS_ABOVE = 1.4;
const WATCH_TIME = 2; // seconds
const SLOW = 1 / 35; // seconds per picture

// Calls onSlow each time the last two seconds were too slow on average.
export function createSpeedWatch(onSlow) {
  let time = 0;
  let pictures = 0;
  return (dt) => {
    time += dt;
    pictures++;
    if (time < WATCH_TIME) return;
    if (time / pictures > SLOW) onSlow();
    time = pictures = 0;
  };
}

export function createPicture(renderer, scene, camera) {
  const lighter = [1, 0.75, 0.6]; // sharpness to try on a slow computer
  let sharpness = Math.min(devicePixelRatio, 1.5);
  const composer = new EffectComposer(renderer);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), STRENGTH, RADIUS, GLOWS_ABOVE);
  const setBloomSize = bloom.setSize.bind(bloom);
  bloom.setSize = (width, height) => setBloomSize(width / 2, height / 2); // soft anyway, and faster
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new FXAAPass()); // smooth edges
  composer.setPixelRatio(sharpness);

  const watchSpeed = createSpeedWatch(() => {
    const next = lighter.find((value) => value < sharpness);
    if (!next) return;
    sharpness = next;
    composer.setPixelRatio(sharpness);
  });

  return {
    get sharpness() { return sharpness; },
    draw(dt) {
      watchSpeed(dt);
      composer.render();
    },
    setSize: (width, height) => composer.setSize(width, height),
  };
}
