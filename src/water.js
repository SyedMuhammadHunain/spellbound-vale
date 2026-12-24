// The surface of the ponds and lakes, and the rings on it after a splash.
import * as THREE from 'three';
import { lightDirection } from './day.js';
import { pondRadius, PONDS, waterAt, waterHeight } from './ground.js';
import { extend } from './ground-shader.js';
import { createPaint } from './paint.js';
import { createRiverView, STEPS } from './river-view.js';
import { ANSWERS, answerUniforms, lapOf, roundShare, SWELL, swellShare, swellUniforms, updateWaves } from './waves.js';

const RING_COUNT = 12;
const RING_TIME = 2.2;

// Rings from the middle to the uneven shore, fine enough for the waves. swell: how much of the waves is there, and of the round ones
function waterGeometry(pond) {
  const [around, rings] = pond.wobble ? [160, Math.round(pond.r)] : [64, 8];
  const [position, normal, swell, index] = [[], [], [], []];
  for (let r = 0; r <= rings; r++) {
    for (let i = 0; i <= around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const radius = pondRadius(pond, angle) * (r / rings);
      const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      position.push(x, 0, z);
      normal.push(0, 1, 0);
      swell.push(swellShare(pond, pond.x + x, pond.z + z), roundShare(pond, pond.x + x, pond.z + z));
      if (r === 0 || i === 0) continue;
      const n = r * (around + 1) + i;
      index.push(n, n - 1, n - around - 2, n, n - around - 2, n - around - 1);
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry.setAttribute('swell', new THREE.Float32BufferAttribute(swell, 2));
}

// Turquoise where it is shallow, blue where it is deep, a white line along the shore, and
// glints of the sun. groundUniforms tell how deep it is.
function createWaterMaterial(groundUniforms, glint, path, rain, night) {
  return extend(createPaint({ transparent: true }), { ...groundUniforms, ...swellUniforms, ...answerUniforms, sun: { value: lightDirection }, glint: { value: glint }, path, rain, ...night }, {
    weather: 'water',
    vertexHead: `attribute vec2 swell; varying vec2 swellHere; varying vec3 spot; ${SWELL} ${ANSWERS}`,
    replaceInVertex: {
      begin_vertex: `
        vec3 transformed = position;
        spot = (modelMatrix * vec4(position, 1.0)).xyz;
        swellHere = swell;
        float up = swell.x * swellAt(spot.xz).y + swell.y * roundsAt(spot.xz).y;
        transformed.y += up;
        spot.y += up;`,
    },
    fragmentHead: `
      varying vec3 spot;
      varying vec2 swellHere;
      ${SWELL}
      ${ANSWERS}
      uniform vec3 sun;
      uniform vec3 glint;
      uniform float path;
      uniform float rain;
      uniform float stars;
      uniform float lights; // over the snow
      uniform vec4 meteor; // where one flies, and how bright it is
      // The stars as soft, upright strokes of light. ray: where the eye looks over the water
      vec3 starsIn(vec3 ray, float bent) {
        vec2 at = vec2(atan(ray.x, ray.z) * 26.0, ray.y * 9.0 + bent);
        vec2 cell = floor(at);
        float luck = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
        vec2 off = abs(fract(at) - vec2(0.3 + 0.4 * fract(luck * 91.0), 0.5));
        float shown = step(luck, 0.2) * smoothstep(0.09, 0.0, off.x + bent * 0.03) * smoothstep(0.5, 0.05, off.y);
        return mix(vec3(0.75, 0.88, 1.1), vec3(1.1, 0.9, 0.7), step(0.13, luck)) * shown * (0.75 + 0.25 * sin(time * (1.0 + luck * 9.0) + luck * 300.0));
      }
      ${STEPS}
      // Small rings where drops fall: one after the other in every cell
      float dropsAt(vec2 at) {
        vec2 cell = floor(at);
        float luck = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
        float turn = time * 1.3 + luck * 7.0;
        vec2 middle = 0.5 + 0.22 * sin(vec2(1.7, 2.9) * floor(turn) + luck * 40.0);
        float age = fract(turn);
        return step(fract(luck * 7.0), rain) * (1.0 - age) * (1.0 - smoothstep(0.02, 0.06, abs(length(at - cell - middle) - age * 0.28)));
      }
      vec2 cellPoint(vec2 cell) {
        vec2 h = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);
        return 0.5 + 0.38 * sin(time * 0.9 + 6.2831 * h);
      }
      // Bright lines between wandering cells, as on the painted water of a cartoon
      float netAt(vec2 at) {
        vec2 cell = floor(at);
        vec2 inside = fract(at);
        float first = 9.0;
        float second = 9.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 side = vec2(float(i), float(j));
            float far = length(side + cellPoint(cell + side) - inside);
            if (far < first) { second = first; first = far; } else if (far < second) { second = far; }
          }
        }
        return 1.0 - smoothstep(0.02, 0.11, second - first);
      }`,
    replaceInFragment: {
      color_fragment: `
        float deep = max(spot.y - texture2D(heightMap, onMap(spot.xz)).r, 0.0);
        vec3 toEye = normalize(cameraPosition - spot);
        float away = length(cameraPosition - spot);
        vec3 round_ = roundsAt(spot.xz) * swellHere.y;
        vec3 wave = swellAt(spot.xz) * swellHere.x;
        vec3 crest = normalize(vec3(-wave.x - round_.x, 1.0, -wave.z - round_.z));
        float flatness = pow(1.0 - clamp(dot(toEye, normalize(crest * vec3(2.0, 1.0, 2.0))), 0.0, 1.0), 3.0);
        float shade = inSteps(0.6 * min(deep / 1.4, 1.0) + 0.42 * swellHere.x + 0.02 * sin(spot.x * 0.7 + 2.0 * sin(spot.z * 0.5)) + 0.015 * sin(time * 0.5 + spot.z * 1.1));
        vec3 water = mix(vec3(0.2, 0.8, 0.7), vec3(0.03, 0.36, 0.64), shade);
        water = mix(water, vec3(0.36, 0.7, 0.93), flatness * 0.55);
        float raised = wave.y / 0.2;
        water *= 1.0 + 0.3 * smoothstep(0.1, 0.5, raised) - 0.2 * smoothstep(-0.1, -0.5, raised);
        float torn = sin(spot.x * 5.1 + 2.0 * sin(spot.z * 2.3)) * sin(spot.z * 4.3 - 2.0 * sin(spot.x * 1.7 + time * 0.5));
        float comb = smoothstep(0.42, 0.5, raised + 0.12 * torn) * smoothstep(0.085, 0.06, length(wave.xz) + 0.03 * torn); // thin white crests in rough water
        comb = max(comb, smoothstep(0.045, 0.09, round_.y + 0.02 * torn));
        water *= 1.0 - 0.25 * smoothstep(0.02, 0.1, -round_.y);
        float near = 1.0 - smoothstep(25.0, 90.0, away);
        float net = near > 0.0 ? netAt(spot.xz * 0.55 + sin(spot.zx * 0.4 + time * 0.3) * 0.25) * near : 0.0;
        water += vec3(0.12, 0.2, 0.18) * net * (1.0 - 0.6 * smoothstep(0.4, 1.6, deep));
        if (rain > 0.0 && away < 50.0) water += vec3(0.35, 0.42, 0.45) * (dropsAt(spot.xz * 1.4) + dropsAt(spot.xz * 2.3 + 7.3)) * smoothstep(50.0, 20.0, away);
        float lap = 0.1 + 0.05 * sin(time * 1.1 + spot.x * 0.35 + spot.z * 0.27);
        float foam = max(1.0 - smoothstep(lap, lap + 0.05, deep), max(comb * 0.75, wakeAt(spot.xz)));
        diffuseColor.rgb = mix(water, vec3(0.93, 1.0, 1.0), foam * 0.85);
        diffuseColor.a = max(mix(0.62, 0.93, smoothstep(0.0, 1.3, deep)), max(foam * 0.8, flatness));`,
      emissivemap_fragment: `
        vec2 ripple = vec2(sin(spot.x * 2.1 + time * 1.7) + sin(spot.z * 3.3 - time * 1.3 + spot.x), sin(spot.z * 2.6 + time * 1.5) + sin(spot.x * 2.9 + time * 1.1 - spot.z));
        vec3 face = normalize(vec3(ripple.x * 0.07 - wave.x - round_.x, 1.0, ripple.y * 0.07 - wave.z - round_.z));
        float mirror = pow(max(dot(reflect(-toEye, face), sun), 0.0), 160.0);
        totalEmissiveRadiance += glint * smoothstep(0.35, 0.6, mirror);
        // Flat strokes of light towards a low sun or the moon
        float towards = dot(normalize(-toEye.xz), normalize(sun.xz));
        float stroke = sin(spot.x * 1.3 + ripple.y * 1.2 + time * 0.6) + sin(spot.z * 1.7 - ripple.x + time * 0.8);
        float wide = smoothstep(0.988, 0.9995, towards - 0.003 * stroke);
        totalEmissiveRadiance += glint * path * 0.75 * wide * smoothstep(1.35 - wide, 1.5 - wide, stroke) * smoothstep(4.0, 14.0, away);
        if (stars > 0.01) {
          float open = stars * flatness * smoothstep(3.0, 12.0, away) * smoothstep(420.0, 160.0, away);
          totalEmissiveRadiance += starsIn(-toEye, 0.18 * stroke) * open * 1.1;
          totalEmissiveRadiance += mix(vec3(0.05, 0.1, 0.24), vec3(0.06, 0.5, 0.34), lights) * open * (0.6 + 0.4 * sin(atan(toEye.x, toEye.z) * 3.0)); // the band of stars
          float below = dot(normalize(-toEye.xz), normalize(meteor.xz));
          totalEmissiveRadiance += vec3(1.3, 0.85, 0.42) * meteor.w * smoothstep(0.985, 0.9995, below - 0.004 * stroke) * smoothstep(0.4, 1.2, stroke + 0.5) * smoothstep(4.0, 14.0, away);
        }`,
    },
  });
}

// Rings that spread after a splash. Only a picture; they push nothing.
function createRings(scene, daylight) {
  const geometry = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
  // They lie on the waves.
  const onWaves = (material, share) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, swellUniforms, { share });
      shader.vertexShader = `uniform float share; ${SWELL}\n${shader.vertexShader}`
        .replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += share * swellAt((modelMatrix * vec4(position, 1.0)).xz).y;');
    };
    return material;
  };
  const rings = Array.from({ length: RING_COUNT }, () => {
    const share = { value: 0 };
    const material = onWaves(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), share);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.age = Infinity;
    mesh.share = share;
    scene.add(mesh);
    return mesh;
  });
  let next = 0;
  return {
    add(point, strength) {
      for (let i = 0; i < 3; i++) {
        const ring = rings[next++ % RING_COUNT];
        ring.position.copy(point);
        ring.age = -i * 0.3;
        ring.strength = Math.min(1, strength / 8);
      }
    },
    update(dt) {
      for (const ring of rings) {
        ring.age += dt;
        const pond = waterAt(ring.position.x, ring.position.z);
        ring.visible = Boolean(pond) && ring.age > 0 && ring.age < RING_TIME;
        if (!ring.visible) continue;
        ring.position.y = waterHeight(pond) + lapOf(pond) + 0.03;
        const wide = 0.3 + ring.age * (1 + ring.strength);
        ring.scale.set(wide, 1, wide);
        ring.share.value = swellShare(pond, ring.position.x, ring.position.z);
        ring.material.color.set('#e8fbff').multiply(daylight);
        ring.material.opacity = 0.6 * (1 - ring.age / RING_TIME) * (0.4 + ring.strength);
      }
    },
  };
}

// look: the colours of this moment, see day.js
export function createWater(scene, groundUniforms, look, skyEvents) {
  const path = { value: 0 };
  const rain = { value: 0 };
  const night = { stars: { value: 0 }, lights: { value: 0 }, meteor: { value: new THREE.Vector4(0, 1, 1, 0) } };
  const material = createWaterMaterial(groundUniforms, look.glint, path, rain, night);
  const rings = createRings(scene, look.cloud);
  const surfaces = PONDS.map((pond) => {
    const surface = new THREE.Mesh(waterGeometry(pond), material);
    surface.position.set(pond.x, waterHeight(pond), pond.z);
    surface.receiveShadow = true;
    scene.add(surface);
    return surface;
  });
  createRiverView(scene, groundUniforms, look.glint);
  return {
    addRings: rings.add,
    update(dt, time) {
      updateWaves(dt, time, look);
      path.value = look.path;
      rain.value = look.rain;
      night.stars.value = look.stars;
      const { lightAt, light, lights } = skyEvents;
      night.lights.value = lights;
      night.meteor.value.set(lightAt.x, lightAt.y, lightAt.z, light);
      surfaces.forEach((surface, i) => { surface.position.y = waterHeight(PONDS[i]) + lapOf(PONDS[i]); });
      rings.update(dt);
    },
  };
}
