// A soft golden light in the distance, over the place where the story goes on. It is gone when she is there.
import * as THREE from 'three';

const TALL = 46; // metres
const GONE = 9; // metres; nearer than this it is not needed
const FULL = 34;
const COLOR = new THREE.Color('#ffca62');

// How strong it is so far away: nothing close by, and never glaring
export const strengthAt = (far) => THREE.MathUtils.smoothstep(far, GONE, FULL);
// How wide it is, so that it can still be seen from very far
export const widthAt = (far) => 1.1 + far * 0.011;

export function createGuideLight(scene) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { color: { value: COLOR }, strength: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 color; uniform float strength; uniform float time; varying vec2 vAt;
      void main() {
        float side = abs(vAt.x * 2.0 - 1.0);
        float beam = exp(-side * side * 9.0) * 0.5 + exp(-side * side * 70.0) * 0.5;
        float up = smoothstep(0.0, 0.05, vAt.y) * pow(1.0 - vAt.y, 1.5);
        float drift = 0.88 + 0.12 * sin(vAt.y * 22.0 - time * 1.4 + sin(time * 0.6) * 2.0);
        gl_FragColor = vec4(color * beam * up * drift * strength, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const geometry = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0);
  const beam = new THREE.Mesh(geometry, material);
  beam.frustumCulled = false;
  beam.renderOrder = 5;
  beam.visible = false;
  scene.add(beam);
  let shown = 0;

  return {
    beam,
    // at: { x, y, z }, or null for none. night: from 0 to 1
    update(dt, at, eyes, night) {
      if (at && (Math.hypot(at.x - beam.position.x, at.z - beam.position.z) < 12 || shown < 0.02)) beam.position.set(at.x, at.y, at.z);
      const far = Math.hypot(beam.position.x - eyes.x, beam.position.z - eyes.z);
      const isRight = at && Math.hypot(at.x - beam.position.x, at.z - beam.position.z) < 12;
      const wanted = isRight ? strengthAt(far) : 0;
      shown += (wanted - shown) * Math.min(1, dt * 2.5);
      beam.visible = shown > 0.01;
      if (!beam.visible) return;
      beam.rotation.y = Math.atan2(eyes.x - beam.position.x, eyes.z - beam.position.z);
      beam.scale.set(widthAt(far), TALL + far * 0.12, 1);
      material.uniforms.time.value += dt;
      material.uniforms.strength.value = shown * (0.75 - night * 0.35);
    },
  };
}
