// Draws the purple flames of purple-flames.js: tall licks of fire on old mossy bowls of stone, their light on the ground, and embers.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { BOWL_HIGH } from './purple-flames.js';
import { groundHeight } from './ground.js';

const SHOWN = 230; // metres
const EMBERS = 45; // so near they rise
const TALL = 2.7; // metres, of a flame
const WIDE = 1.5;
const DIES = 1.4; // seconds until a flame that is put out is gone

// A bowl on a short pillar: the outline is turned round. Its foot is mossy.
function bowlGeometry() {
  const outline = [[0, 0], [0.72, 0], [0.68, 0.16], [0.36, 0.26], [0.27, 0.62], [0.4, 0.78], [0.78, 0.98], [0.86, 1.18], [0.72, 1.2], [0.58, 1.06], [0, 0.98]];
  const geometry = new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), 11).toNonIndexed();
  geometry.computeVertexNormals();
  const { position } = geometry.attributes;
  const [stone, moss, dark, color] = [new THREE.Color('#8d879a'), new THREE.Color('#5f7a4c'), new THREE.Color('#4a4358'), new THREE.Color()];
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const bumps = Math.sin(x * 9 + z * 4) * Math.sin(z * 8 - y * 5);
    color.copy(y > 1.0 && Math.hypot(x, z) < 0.66 ? dark : stone).lerp(moss, THREE.MathUtils.clamp(0.55 - y + bumps * 0.6, 0, 1)).offsetHSL(0, 0, bumps * 0.04);
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

// It always looks to the camera, and stands upright.
const FLAME_VERTEX = `
  uniform float high; uniform float wide; varying vec2 vAt;
  void main() {
    vAt = vec2(uv.x * 2.0 - 1.0, uv.y);
    vec4 foot = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    vec3 side = normalize(cross(up, -foot.xyz));
    vec3 at = foot.xyz + side * vAt.x * wide * 0.5 + up * (uv.y - 0.12) * high;
    at += normalize(-foot.xyz) * 0.5; // in front of the rim of its bowl
    gl_Position = projectionMatrix * vec4(at, 1.0);
  }`;
const FLAME_FRAGMENT = `
  uniform float time; uniform float strength; uniform float flare; varying vec2 vAt;
  float dice(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
  float noise(vec2 p) {
    vec2 c = floor(p); vec2 f = p - c; f = f * f * (3.0 - 2.0 * f);
    return mix(mix(dice(c), dice(c + vec2(1.0, 0.0)), f.x), mix(dice(c + vec2(0.0, 1.0)), dice(c + 1.0), f.x), f.y);
  }
  void main() {
    float y = vAt.y;
    // Tongues rise: the noise runs upwards, and pulls the sides to and fro more, the higher they are
    float slow = noise(vec2(vAt.x * 2.2, y * 3.0 - time * 1.9));
    float fine = noise(vec2(vAt.x * 5.0 + 7.0, y * 7.0 - time * 3.6));
    float x = vAt.x + (slow - 0.5) * 0.85 * y + sin(y * 6.0 - time * 3.1) * 0.12 * y;
    float wide = 0.74 * pow(max(0.0, 1.0 - y), 0.75) * smoothstep(0.0, 0.2, y + 0.05);
    float body = wide - abs(x) + (fine - 0.55) * 0.34 * smoothstep(0.1, 0.8, y);
    float alpha = smoothstep(0.0, 0.1, body);
    if (alpha < 0.01) discard;
    float core = smoothstep(0.16, 0.5, body) * (1.0 - smoothstep(0.15, 0.62, y));
    vec3 color = mix(vec3(0.24, 0.05, 0.62), vec3(0.64, 0.25, 1.0), smoothstep(0.02, 0.3, body));
    color = mix(color, vec3(0.95, 0.82, 1.0), core);
    color = mix(color, vec3(1.0, 0.45, 0.85), flare * 0.6 * (1.0 - core));
    gl_FragColor = vec4(color, alpha * strength * (0.94 - 0.3 * y));
  }`;

const roundPicture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  const round = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, alpha] of [[0, 1], [0.25, 0.5], [0.6, 0.14], [1, 0]]) round.addColorStop(at, `rgba(255,255,255,${alpha})`);
  pen.fillStyle = round;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
};

// isOut(id): whether this one has been put out
export function createPurpleFlamesView(scene, flames, effects, isOut) {
  const bowl = bowlGeometry();
  const stone = createPaint({ vertexColors: true, side: THREE.DoubleSide });
  const card = new THREE.PlaneGeometry(1, 1);
  const picture = roundPicture();
  const glowing = { map: picture, color: '#9b4dff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false };
  const own = flames.list.map((flame, i) => {
    const group = new THREE.Group();
    group.position.set(flame.x, groundHeight(flame.x, flame.z), flame.z);
    const stand = new THREE.Mesh(bowl, stone);
    stand.castShadow = stand.receiveShadow = true;
    const uniforms = { time: { value: i * 11 }, strength: { value: 1 }, flare: { value: 0 }, high: { value: TALL }, wide: { value: WIDE } };
    const fire = new THREE.Mesh(card, new THREE.ShaderMaterial({ uniforms, vertexShader: FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, transparent: true, depthWrite: false, fog: false }));
    fire.position.y = BOWL_HIGH;
    fire.frustumCulled = false; // its corners are set in the shader
    const halo = new THREE.Sprite(new THREE.SpriteMaterial(glowing));
    halo.position.y = BOWL_HIGH + 0.8;
    const pool = new THREE.Mesh(card, new THREE.MeshBasicMaterial({ ...glowing, polygonOffset: true, polygonOffsetFactor: -4 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.12;
    pool.scale.setScalar(9);
    group.add(stand, fire, halo, pool);
    scene.add(group);
    return { flame, group, fire, halo, pool, uniforms, strength: isOut(flame.id) ? 0 : 1, untilEmber: 0 };
  });
  const place = new THREE.Vector3();

  return {
    // night: from 0 to 1. isCalm: less movement
    update(dt, eyes, { night = 0, isCalm = false }) {
      for (const one of own) {
        const { flame, group, fire, halo, pool, uniforms } = one;
        const far = Math.hypot(flame.x - eyes.x, flame.z - eyes.z);
        group.visible = far < SHOWN;
        one.strength = Math.max(0, Math.min(1, one.strength + (isOut(flame.id) ? -dt : dt) / DIES));
        if (!group.visible) continue;
        const { strength } = one;
        const swell = Math.sin(Math.min(1, flame.flare) * Math.PI); // up and down again, once
        uniforms.time.value += dt * (isCalm ? 0.35 : 1) * (1 + swell);
        uniforms.strength.value = Math.min(1, strength * 1.6);
        uniforms.flare.value = swell;
        uniforms.high.value = TALL * (0.3 + 0.7 * strength) * (1 + 0.6 * swell);
        uniforms.wide.value = WIDE * (0.5 + 0.5 * strength) * (1 + 0.45 * swell);
        fire.visible = halo.visible = pool.visible = strength > 0;
        halo.scale.setScalar((3.4 + 2.2 * swell) * strength);
        halo.material.opacity = (0.3 + 0.3 * night) * strength;
        pool.material.opacity = (0.2 + 0.4 * night + 0.2 * swell) * strength;
        if (far > EMBERS || (one.untilEmber -= dt) > 0) continue;
        one.untilEmber = isCalm ? 0.5 : 0.14;
        place.set(flame.x + (Math.random() - 0.5) * 0.7, flame.y + 0.3 + Math.random(), flame.z + (Math.random() - 0.5) * 0.7);
        if (strength === 1) effects.burst(place, Math.random() < 0.3 ? '#f0d0ff' : '#b56bff', 1, 0.25, 0.09, 1.6, -0.9);
        else if (strength === 0 && Math.random() < 0.3) effects.puff(place.setY(flame.y), 1, 0.2, 0.5); // the old bowl still smokes
      }
    },
  };
}
