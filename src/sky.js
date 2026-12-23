// The sky: its colours, the sun, painted clouds that drift, and the haze over the land.
// Which colours it has at this time of the day comes from day.js.
import * as THREE from 'three';
import { lightDirection } from './day.js';
import { chance, noise, PONDS, regionAt, shoreDistance, smooth } from './ground.js';

const HAZE = 0.00135;
const FAR = 1900; // metres to the clouds
const CLOUD_KINDS = 4;
const [WIDE, HIGH] = [384, 192]; // points of one cloud picture
const PUFFS = 90;
const DRIFT = 0.0035; // radians per second

// How thick the air is here: clear on the hills, a little misty in the forest and over lakes.
export function hazeAt(x, z) {
  const { forest, wood, hills } = regionAt(x, z);
  let lake = 0;
  for (const pond of PONDS) if (pond.wobble) lake = Math.max(lake, smooth((shoreDistance(pond, x, z) + 40) / 50));
  return HAZE * (1 + forest * 0.9 + wood * 0.2 + lake * 0.7 - hills * 0.25);
}

// Paints one cloud: round puffs over a flat base, white above and bluish below. The light comes from the left.
export function paintCloud(kind, wide = WIDE, high = HIGH) {
  const luck = (n) => chance(n, kind, 60);
  const heaps = [0, 1, 2].map((n) => ({ x: 0.55 + n * 0.45 + (luck(n) - 0.5) * 0.3, high: 0.3 + 0.36 * luck(n + 10), wide: 0.2 + 0.14 * luck(n + 20) }));
  const heightAt = (x) => Math.max(0.1, ...heaps.map((heap) => heap.high * Math.exp(-(((x - heap.x) / heap.wide) ** 2))));
  const puffs = Array.from({ length: PUFFS }, (_, i) => {
    const share = i / PUFFS; // later puffs lie further to the front, and lower
    const x = 0.3 + 1.4 * luck(i + 100);
    const edge = 1 - ((x - 1) / 0.85) ** 2; // smaller towards both ends
    const y = 0.12 + heightAt(x) * (1 - share) ** 0.7;
    return { x, y, radius: (0.07 + 0.09 * luck(i + 200)) * (0.45 + 0.55 * edge) * (0.75 + share * 0.5) };
  });
  const data = new Uint8Array(wide * high * 4);
  for (let j = 0, n = 0; j < high; j++) {
    for (let i = 0; i < wide; i++, n += 4) {
      const ragged = (noise(i / 9, j / 9, 70 + kind) - 0.5) * 0.028 + (noise(i / 3.5, j / 3.5, 80) - 0.5) * 0.012;
      const [x, y] = [(i / wide) * 2, j / high];
      let [light, alpha] = [0, 0];
      for (const puff of puffs) {
        const [dx, dy] = [(x - puff.x) / puff.radius, (y - puff.y) / puff.radius];
        const inside = 1 - Math.hypot(dx, dy) + ragged / puff.radius;
        if (inside <= 0) continue;
        const cover = smooth(inside / 0.16);
        const lit = smooth((dy * 0.8 - dx * 0.45 + 0.55) / 0.95) * 0.6 + smooth((y - 0.08) * 2.2) * 0.4;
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

// look is changed in place, so the sky always has the colours of this moment.
function createDome(look) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: Object.fromEntries(['sun', 'low', 'middle', 'high', 'glow'].map((name) => [name, { value: look[name] }])),
    vertexShader: `
      varying vec3 way;
      void main() {
        way = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 sun;
      uniform vec3 low;
      uniform vec3 middle;
      uniform vec3 high;
      uniform vec3 glow;
      varying vec3 way;
      void main() {
        vec3 to = normalize(way);
        float up = max(to.y, 0.0);
        vec3 color = mix(low, middle, smoothstep(0.0, 0.3, up));
        color = mix(color, high, smoothstep(0.2, 0.95, up));
        float near = max(dot(to, sun), 0.0);
        color += glow * (0.22 * pow(near, 7.0) + 0.45 * pow(near, 90.0));
        color = mix(color, vec3(2.6, 2.3, 1.7), smoothstep(0.99905, 0.9993, near));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(FAR * 1.1, 32, 24), material);
  dome.renderOrder = -2;
  return dome;
}

function createClouds() {
  const materials = Array.from({ length: CLOUD_KINDS }, (_, kind) => {
    const map = new THREE.DataTexture(paintCloud(kind), WIDE, HIGH);
    map.colorSpace = THREE.SRGBColorSpace;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.generateMipmaps = map.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  });
  const clouds = new THREE.Group();
  const add = (angle, up, width, n) => {
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).translate(0, 0.42, 0), materials[n % CLOUD_KINDS]);
    cloud.position.setFromSphericalCoords(FAR, Math.PI / 2 - up, angle);
    cloud.lookAt(0, 0, 0);
    // The painted light is on the left; turn the picture so that this is where the sun is
    const isSunLeft = cloud.localToWorld(new THREE.Vector3(-1, 0, 0)).sub(cloud.position).dot(lightDirection) > 0;
    cloud.scale.set(isSunLeft ? width : -width, width, width);
    cloud.renderOrder = -1;
    clouds.add(cloud);
  };
  for (let i = 0; i < 11; i++) add((i + noise(i, 3, 90)) * 0.571, 0.05 + noise(i, 9, 91) * 0.05, 520 + noise(i, 5, 92) * 420, i); // great ones near the horizon
  for (let i = 0; i < 9; i++) add((i + noise(i, 4, 93)) * 0.698, 0.33 + noise(i, 7, 94) * 0.4, 170 + noise(i, 2, 95) * 190, i + 2);
  return { clouds, materials };
}

export function createSky(scene, look) {
  scene.fog = new THREE.FogExp2(look.low, HAZE);
  const { clouds, materials } = createClouds();
  const sky = new THREE.Group();
  sky.add(createDome(look), clouds);
  sky.traverse((part) => { part.frustumCulled = part.isMesh && part.parent === clouds; });
  scene.add(sky);

  return {
    update(dt, { x, z }) {
      clouds.rotation.y += dt * DRIFT;
      for (const { color } of materials) color.copy(look.cloud);
      scene.fog.color.copy(look.low);
      scene.fog.density += (hazeAt(x, z) * look.haze - scene.fog.density) * Math.min(1, dt * 0.8);
    },
    // Nobody can come closer to the sky.
    draw: (camera) => sky.position.copy(camera.position),
  };
}
