// The sky: its colours, sun, moon and stars, painted clouds that drift, and the haze over the land.
// Which colours it has at this time of the day comes from day.js.
import * as THREE from 'three';
import { lightDirection } from './day.js';
import { updateFog } from './fog-shader.js';
import { chance, noise, PONDS, regionAt, shoreDistance, smooth } from './ground.js';
import { updateCloudShadows } from './cloud-shadows.js';
import { createFallingStars } from './falling-stars.js';
import { createFarShape } from './far-shape.js';
import { SKY_COLORS } from './sky-colors.js';
import { createSkyEvents } from './sky-events.js';
import { createWonders } from './sky-wonders.js';
import { createBand, createStars } from './stars.js';

const HAZE = 0.00135;
const FAR = 1900; // metres to the clouds
const CLOUD_KINDS = 4;
const STROKE_KINDS = 3;
const [WIDE, HIGH] = [384, 192]; // points of one cloud picture
const PUFFS = 64;
const DRIFT = 0.0035; // radians per second

// How thick the air is here: clear on the hills, a little misty in the forest and over lakes.
export function hazeAt(x, z) {
  const { forest, wood, hills } = regionAt(x, z);
  let lake = 0;
  for (const pond of PONDS) if (pond.wobble) lake = Math.max(lake, smooth((shoreDistance(pond, x, z) + 40) / 50));
  return HAZE * (1 + forest * 0.9 + wood * 0.2 + lake * 0.7 - hills * 0.25);
}

// Paints one cloud: big round puffs over a flat base, white above and bluish below, with a bright edge.
// The light comes from the left.
export function paintCloud(kind, wide = WIDE, high = HIGH) {
  const luck = (n) => chance(n, kind, 60);
  const heaps = [0, 1, 2].map((n) => ({ x: 0.55 + n * 0.45 + (luck(n) - 0.5) * 0.3, high: 0.3 + 0.36 * luck(n + 10), wide: 0.2 + 0.14 * luck(n + 20) }));
  const heightAt = (x) => Math.max(0.1, ...heaps.map((heap) => heap.high * Math.exp(-(((x - heap.x) / heap.wide) ** 2))));
  const puffs = Array.from({ length: PUFFS }, (_, i) => {
    const share = i / PUFFS; // later puffs lie further to the front, and lower
    const x = 0.3 + 1.4 * luck(i + 100);
    const edge = 1 - ((x - 1) / 0.85) ** 2; // smaller towards both ends
    const y = 0.12 + heightAt(x) * (1 - share) ** 0.7;
    return { x, y, radius: (0.1 + 0.1 * luck(i + 200)) * (0.45 + 0.55 * edge) * (0.75 + share * 0.5) };
  });
  const data = new Uint8Array(wide * high * 4);
  for (let j = 0, n = 0; j < high; j++) {
    for (let i = 0; i < wide; i++, n += 4) {
      const ragged = (noise(i / 11, j / 11, 70 + kind) - 0.5) * 0.014;
      const [x, y] = [(i / wide) * 2, j / high];
      let [light, alpha] = [0, 0];
      for (const puff of puffs) {
        const [dx, dy] = [(x - puff.x) / puff.radius, (y - puff.y) / puff.radius];
        const inside = 1 - Math.hypot(dx, dy) + ragged / puff.radius;
        if (inside <= 0) continue;
        const cover = smooth(inside / 0.12);
        const sunny = smooth((dy * 0.8 - dx * 0.45 + 0.55) / 0.95);
        const edge = smooth((0.3 - inside) / 0.2) * sunny * 0.25; // the light shines through the thin edge
        const lit = Math.min(1, sunny * 0.5 + smooth((y - 0.08) * 2.2) * 0.32 + edge);
        light += (lit - light) * cover;
        alpha = Math.max(alpha, cover);
      }
      alpha *= smooth((y - 0.07 + ragged) / 0.09); // the flat base
      data[n] = 142 + 113 * light;
      data[n + 1] = 180 + 73 * light;
      data[n + 2] = 228 + 22 * light;
      data[n + 3] = alpha * 255;
    }
  }
  return data;
}

// Paints a high, thin cloud: a few long strokes of a dry brush that end in points.
export function paintStroke(kind, wide = WIDE, high = HIGH) {
  const luck = (n) => chance(n, kind, 61);
  const bend = 0.16 * (luck(50) - 0.35);
  const strokes = Array.from({ length: 7 }, (_, n) => { // the first ones are broad, the others thin hairs beside them
    const from = 0.04 + 0.45 * luck(n);
    return { from, long: Math.min(0.96 - from, 0.45 + 0.5 * luck(n + 10)), y: 0.34 + 0.24 * luck(n + 20), wide: (n < 3 ? 0.055 : 0.016) + 0.025 * luck(n + 30) };
  });
  const data = new Uint8Array(wide * high * 4).fill(255);
  for (let j = 0, n = 0; j < high; j++) {
    for (let i = 0; i < wide; i++, n += 4) {
      const [x, y] = [i / wide, j / high];
      const hairs = 0.72 + 0.3 * noise(x * 6 + y * 8, y * 60, 62 + kind);
      let alpha = 0;
      for (const stroke of strokes) {
        const along = (x - stroke.from) / stroke.long;
        if (along <= 0 || along >= 1) continue;
        const thick = stroke.wide * smooth(along * 4) * (1 - along) ** 0.6;
        const off = Math.abs(y - stroke.y - bend * x * x) / Math.max(thick, 0.001);
        alpha += (1 - alpha) * smooth((1 - off) * 0.95) * hairs * smooth((1 - along) * 2);
      }
      data[n + 3] = Math.min(1, alpha) * 225;
    }
  }
  return data;
}

// look is changed in place, so the sky always has the colours of this moment.
function createDome(look, band, wonders) {
  const uniforms = Object.fromEntries(['sun', 'moon', 'low', 'middle', 'high', 'glow', 'cloud'].map((name) => [name, { value: look[name] }]));
  uniforms.stars = { value: 0 };
  uniforms.cover = { value: 0 };
  uniforms.time = { value: 0 };
  uniforms.flash = { value: new THREE.Vector4(0, 1, 0, 0) }; // where lightning lights up the clouds from inside, and how brightly
  uniforms.burns = { value: new THREE.Vector4() };
  Object.assign(uniforms, band.uniforms, wonders.uniforms);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 way;
      void main() {
        way = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition; // also right when she flies high
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      ${SKY_COLORS}
      uniform vec3 moon;
      varying vec3 way;
      ${band.head}
      ${wonders.head}
      // A pale disc with a few round, darker places
      vec3 moonAt(vec2 at) {
        float dark = 0.0;
        dark += smoothstep(0.34, 0.3, length(at - vec2(-0.3, 0.25)));
        dark += smoothstep(0.24, 0.2, length(at - vec2(0.32, 0.42)));
        dark += smoothstep(0.28, 0.24, length(at - vec2(0.18, -0.38)));
        dark += smoothstep(0.15, 0.11, length(at - vec2(-0.45, -0.32)));
        return mix(vec3(0.86, 0.9, 0.86), vec3(0.5, 0.62, 0.8), min(dark, 1.0) * 0.75);
      }
      void main() {
        vec3 to = normalize(way);
        float up = max(to.y, 0.0);
        vec3 color = skyAt(to);
        if (stars > 0.0 && to.y > 0.03) {
          float nearMoon = max(dot(to, moon), 0.0);
          color += bandAt(to) * stars * smoothstep(0.03, 0.3, up) * smoothstep(0.998, 0.93, nearMoon);
          color += vec3(0.16, 0.24, 0.42) * stars * (0.4 * pow(nearMoon, 12.0) + 0.6 * pow(nearMoon, 120.0));
          vec3 right = normalize(cross(moon, vec3(0.0, 1.0, 0.0)));
          vec2 at = vec2(dot(to, right), dot(to, cross(right, moon))) / 0.075;
          if (nearMoon > 0.9) color += vec3(0.09, 0.14, 0.23) * stars * smoothstep(2.3, 1.2, length(at)); // a soft ring
          if (nearMoon > 0.9) color = mix(color, moonAt(at), stars * smoothstep(1.0, 0.97, length(at)));
        }
        gl_FragColor = vec4(withWonders(to, color), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(FAR * 1.1, 32, 24), material);
  dome.renderOrder = 100; // last of all solid things, so that only what is seen of it costs time
  return { dome, uniforms };
}

function createClouds() {
  const pictures = [...Array.from({ length: CLOUD_KINDS }, (_, kind) => paintCloud(kind)), ...Array.from({ length: STROKE_KINDS }, (_, kind) => paintStroke(kind))];
  const materials = pictures.map((picture) => {
    const map = new THREE.DataTexture(picture, WIDE, HIGH);
    map.colorSpace = THREE.SRGBColorSpace;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.generateMipmaps = map.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  });
  const clouds = new THREE.Group();
  const add = (angle, up, width, material) => {
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).translate(0, 0.42, 0), material);
    cloud.position.setFromSphericalCoords(FAR, Math.PI / 2 - up, angle);
    cloud.lookAt(0, 0, 0);
    // The painted light is on the left; turn the picture so that this is where the sun is
    const isSunLeft = cloud.localToWorld(new THREE.Vector3(-1, 0, 0)).sub(cloud.position).dot(lightDirection) > 0;
    cloud.scale.set(isSunLeft ? width : -width, width, width);
    cloud.renderOrder = -1;
    clouds.add(cloud);
  };
  for (let i = 0; i < 11; i++) add((i + noise(i, 3, 90)) * 0.571, 0.05 + noise(i, 9, 91) * 0.05, 520 + noise(i, 5, 92) * 420, materials[i % CLOUD_KINDS]); // great ones near the horizon
  for (let i = 0; i < 9; i++) add((i + noise(i, 4, 93)) * 0.698, 0.33 + noise(i, 7, 94) * 0.4, 430 + noise(i, 2, 95) * 190, materials[CLOUD_KINDS + (i % STROKE_KINDS)]); // strokes high above
  return { clouds, materials };
}

const [EMBER, ROSE] = [new THREE.Color(1.25, 0.42, 0.12), new THREE.Color(1.1, 0.66, 0.5)]; // the sky at the horizon in the evening, and in the morning under clouds

export function createSky(scene, look) {
  scene.fog = new THREE.FogExp2(look.low, HAZE);
  const band = createBand();
  const wonders = createWonders();
  const { dome, uniforms } = createDome(look, band, wonders);
  const stars = createStars(FAR * 1.05, band);
  const { clouds, materials } = createClouds();
  const sky = new THREE.Group();
  sky.add(dome, stars.points, clouds);
  sky.traverse((part) => { part.frustumCulled = part.isMesh && part.parent === clouds; });
  scene.add(sky);
  const farShape = createFarShape(scene, look, uniforms);
  const events = createSkyEvents();
  const falling = createFallingStars(sky);
  const burning = new THREE.Color();
  const ahead = new THREE.Vector3(0, 0, -1); // where she looks

  return {
    things: [sky],
    farShape,
    events,
    update(dt, { x, z }, clock) {
      updateFog(dt, look);
      stars.update(dt, look);
      farShape.update(dt);
      events.update(dt, look, Math.atan2(-ahead.x, -ahead.z), clock);
      falling.update(events, dt);
      wonders.update(dt, events, look);
      updateCloudShadows(dt, events.own);
      const { ember, rose } = events.own;
      const share = Math.max(ember, rose);
      burning.copy(EMBER).lerp(ROSE, share > 0 ? rose / (ember + rose) : 0);
      uniforms.burns.value.set(burning.r, burning.g, burning.b, share * (1 - 0.6 * look.fog));
      clouds.rotation.y += dt * DRIFT * (1 + 3 * look.storm);
      uniforms.stars.value = look.stars;
      uniforms.cover.value = look.cover;
      uniforms.time.value += dt * (1 + 1.5 * look.storm); // the clouds hurry
      for (const material of materials) {
        material.color.copy(look.cloud);
        material.opacity = (1 - 0.8 * look.cover) * (1 - 0.6 * look.fog); // they get lost in the blanket
      }
      scene.fog.color.copy(look.low);
      scene.fog.density += (hazeAt(x, z) * look.haze - scene.fog.density) * Math.min(1, dt * 0.8);
    },
    // way: where in the clouds. power: from 0 to 1
    flash({ x, y, z }, power) {
      if (power > 0) events.flashed();
      uniforms.flash.value.set(x, y, z, 0).normalize().setW(power);
    },
    // Nobody can come closer to the sky.
    // isShapeSeen: the one behind the mountains is not drawn where she herself stands before the witch
    draw(camera, isShapeSeen = true) {
      sky.position.copy(camera.position);
      if (isShapeSeen) farShape.draw(camera);
      camera.getWorldDirection(ahead);
    },
  };
}
