// The purple fires of the black castle: the flames, their glow and the light they throw on the floor.
// All of them are one call for the graphics card, which also moves them.
import * as THREE from 'three';

const [FLAME, HALO, POOL] = [0, 1, 2];
const SEEN = 240; // metres

const VERTEX = `
  attribute vec3 place;
  attribute vec4 tint; // colour, and size
  attribute float kind;
  uniform float time;
  varying vec2 at;
  varying vec3 color;
  varying float shape;
  varying float own;
  void main() {
    at = position.xy;
    color = tint.rgb;
    shape = kind;
    own = fract(place.x * 7.3 + place.z * 3.1) * 40.0;
    vec4 world = vec4(place, 1.0);
    if (kind > 1.5) world.xz += position.xy * tint.w;
    vec4 seen = viewMatrix * world;
    if (kind < 0.5) seen.xy += vec2(position.x * 0.55, position.y * 0.9 + 0.55) * tint.w;
    else if (kind < 1.5) {
      seen.xy += position.xy * tint.w * (1.0 + 0.06 * sin(time * 7.0 + own));
      seen.z += 0.5; // before the wall that it lights
    }
    gl_Position = projectionMatrix * seen;
  }`;

const FRAGMENT = `
  uniform float time;
  varying vec2 at;
  varying vec3 color;
  varying float shape;
  varying float own;
  void main() {
    float light;
    vec3 tone = color;
    if (shape < 0.5) { // a flame: a drop with a torn, moving edge
      float up = at.y * 0.5 + 0.5;
      float sway = sin(up * 6.0 - time * 7.0 + own) * 0.22 * up + sin(up * 13.0 - time * 11.0 + own * 2.0) * 0.1 * up;
      float wide = 0.95 * sqrt(max(0.0, up)) * (1.0 - up) * 1.9;
      float inside = wide - abs(at.x + sway);
      light = smoothstep(0.0, 0.16, inside);
      tone = mix(color, color * 1.6 + vec3(0.9, 0.7, 1.0), smoothstep(0.3, 0.55, inside) * (1.0 - up)); // a pale heart
    } else {
      float far = length(at);
      light = pow(max(0.0, 1.0 - far), 2.0) * (shape < 1.5 ? 0.3 : 0.34) * (0.93 + 0.07 * sin(time * 9.0 + own));
    }
    if (light < 0.004) discard;
    gl_FragColor = vec4(tone * light, 1.0);
  }`;

// lights: { position, color, share, size, floor (its height; null: no pool), isLit() }
export function createFlames(scene, lights) {
  const fires = lights.flatMap((light) => [[light, FLAME], [light, HALO], ...(light.floor === null ? [] : [[light, POOL]])]);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const attribute = (name, size) => {
    const own = new THREE.InstancedBufferAttribute(new Float32Array(fires.length * size), size);
    geometry.setAttribute(name, own);
    return own;
  };
  const [place, tint, kind] = [attribute('place', 3), attribute('tint', 4), attribute('kind', 1)];
  geometry.instanceCount = fires.length;
  fires.forEach(([{ position, floor }, what], i) => {
    place.setXYZ(i, position.x, what === POOL ? floor : position.y + (what === HALO ? 0.3 : 0), position.z);
    kind.setX(i, what);
  });
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({ uniforms: { time }, vertexShader: VERTEX, fragmentShader: FRAGMENT, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const middle = lights[0].position;

  return function update(dt, feet) {
    mesh.visible = !feet || Math.hypot(feet.x - middle.x, feet.z - middle.z) < SEEN;
    if (!mesh.visible) return;
    time.value += dt;
    for (let i = 0; i < fires.length; i++) {
      const [light, what] = fires[i];
      const { color, size } = light;
      const share = light.isLit() ? light.share : 0;
      const [wide, bright] = what === FLAME ? [size * share, 1.25] : what === HALO ? [size * 3.4, share] : [size * 5.5, share * 0.8];
      tint.setXYZW(i, color.r * bright, color.g * bright, color.b * bright, wide);
    }
    tint.needsUpdate = true;
  };
}
