// The rare and beautiful things in the sky, drawn in the shader of its dome: rainbow, lights over the snow,
// rays of the morning sun, the ring around it in fog, and the tear in the clouds of a storm.
// When and how bright each of them is, comes from sky-events.js.
import * as THREE from 'three';
import { lightDirection } from './day.js';

export const RAINBOW = { first: 0.73, second: 0.92, wide: 0.05 }; // radians from its middle; wide: half
const f = (number) => number.toFixed(3);

// Needs SKY_COLORS before it. The figure behind the mountains melts into this sky too, see far-shape.js.
export const WONDERS = `
  uniform vec4 rainbow; // where its middle is, and how bright
  uniform float lights;
  uniform vec4 ripple; // which way, how old, how strong
  uniform vec4 tear;
  uniform vec3 through; // the light behind the clouds
  uniform float rays;
  uniform float halo;
  uniform vec4 behind; // the light of sun or moon that comes through a cover of clouds
  uniform vec3 behindAt;
  // From violet inside (0) to red outside (1), in soft bands
  vec3 bowColor(float at) {
    vec3 color = mix(vec3(0.5, 0.25, 0.85), vec3(0.2, 0.5, 1.0), smoothstep(0.08, 0.28, at));
    color = mix(color, vec3(0.2, 0.85, 0.5), smoothstep(0.28, 0.46, at));
    color = mix(color, vec3(1.0, 0.9, 0.3), smoothstep(0.46, 0.62, at));
    color = mix(color, vec3(1.0, 0.55, 0.2), smoothstep(0.62, 0.78, at));
    return mix(color, vec3(0.95, 0.25, 0.3), smoothstep(0.78, 0.94, at));
  }
  // One curtain of light. where: its middle and its foot, wide: to both sides
  vec3 curtain(vec3 to, float azimuth, vec2 where, float wide, float seed, float pushed) {
    float side = azimuth - where.x;
    float folds = side + 0.09 * sin(side * 6.0 + time * 0.11 + seed) + 0.04 * sin(side * 15.0 - time * 0.17 + seed * 2.0);
    float foot = where.y + 0.055 * sin(folds * 3.1 + seed + time * 0.05) + 0.03 * sin(folds * 8.3 - time * 0.09) + 0.075 * pushed;
    float over = to.y - foot;
    if (over < 0.0 || abs(side) > wide) return vec3(0.0);
    float high = 0.3 + 0.1 * sin(folds * 4.7 + time * 0.07 + seed);
    float share = over / high;
    if (share > 2.2) return vec3(0.0); // nothing is left of it up here
    float strands = 0.42 + 0.58 * smoothstep(-0.7, 0.8, sin(folds * 31.0 + 2.4 * sin(folds * 11.0 + time * 0.11 + seed) + share * 0.7) + 0.35 * sin(folds * 73.0 - time * 0.2));
    float fine = 0.87 + 0.13 * sin(folds * 150.0 + 3.0 * sin(folds * 41.0 + seed));
    float shown = smoothstep(0.0, 0.035, over) * exp(-share * 2.3) * strands * fine * smoothstep(wide, wide * 0.45, abs(side)) * (1.0 + 0.9 * pushed);
    vec3 color = mix(vec3(0.12, 1.0, 0.5), vec3(0.08, 0.72, 0.9), smoothstep(0.12, 0.5, share));
    return mix(color, vec3(0.62, 0.22, 0.95), smoothstep(0.45, 1.2, share)) * shown;
  }
  float wrapped(float angle) { return mod(angle + 3.14159, 6.28319) - 3.14159; }

  vec3 withWonders(vec3 to, vec3 color) {
    if (rainbow.w > 0.0) {
      float far = acos(clamp(dot(to, rainbow.xyz), -1.0, 1.0));
      float stands = rainbow.w * smoothstep(-0.02, 0.1, to.y);
      float first = (far - ${f(RAINBOW.first - RAINBOW.wide)}) / ${f(RAINBOW.wide * 2)};
      float second = (far - ${f(RAINBOW.second - RAINBOW.wide)}) / ${f(RAINBOW.wide * 2)};
      color += vec3(0.07, 0.07, 0.06) * stands * smoothstep(0.1, -0.5, first); // lighter inside
      if (first > 0.0 && first < 1.0) color = mix(color, bowColor(first) * 1.05, 0.62 * stands * smoothstep(0.0, 0.16, first) * smoothstep(1.0, 0.84, first));
      if (second > 0.0 && second < 1.0) color = mix(color, bowColor(1.0 - second), 0.25 * stands * smoothstep(0.0, 0.25, second) * smoothstep(1.0, 0.75, second));
    }
    if (lights > 0.0 && to.y > 0.0) {
      float azimuth = atan(to.x, -to.z);
      float past = abs(wrapped(azimuth - ripple.x)) - ripple.y * 0.55;
      float pushed = ripple.z * exp(-past * past * 26.0) * (1.0 + 0.5 * sin(past * 22.0));
      vec3 shine = curtain(to, wrapped(azimuth - 0.35), vec2(0.1, 0.2), 1.25, 1.0, pushed);
      shine += curtain(to, wrapped(azimuth - 0.35), vec2(0.45, 0.31), 1.0, 4.2, pushed) * 0.75;
      shine += curtain(to, wrapped(azimuth - 0.35), vec2(-0.55, 0.37), 0.85, 7.7, pushed) * 0.65;
      color += shine * lights * 0.85;
    }
    if (behind.w > 0.0) {
      float near = dot(to, behindAt);
      if (near > 0.3 && to.y > 0.0) {
        float thin = 1.0 - 0.72 * blanketAt(to); // thick clouds stay dark before it
        float shine = 0.38 * smoothstep(0.55, 1.0, near) + 0.5 * smoothstep(0.9, 1.0, near) + 0.5 * smoothstep(0.985, 0.999, near);
        color = mix(color, behind.rgb, min(0.92, behind.w * shine * thin) * smoothstep(0.0, 0.12, to.y));
      }
    }
    if (rays > 0.0 && to.y > -0.05) {
      vec3 right = normalize(cross(sun, vec3(0.0, 1.0, 0.0)));
      vec2 at = vec2(dot(to, right), dot(to, cross(right, sun)));
      float far = length(at);
      vec2 turn = at / max(far, 0.001); // no angle, which would have a seam
      float wide = hills(turn * 3.2 + vec2(4.0, 9.0 + time * 0.012)) * 0.6 + hills(turn * 7.3 + vec2(20.0 - time * 0.017, 12.0)) * 0.4;
      color += vec3(1.0, 0.74, 0.44) * rays * 0.42 * smoothstep(0.4, 0.72, wide) * smoothstep(0.03, 0.16, far) * smoothstep(1.15, 0.2, far) * step(0.0, dot(to, sun));
    }
    if (halo > 0.0) {
      float far = acos(clamp(dot(to, sun), -1.0, 1.0));
      float ring = smoothstep(0.34, 0.37, far) * smoothstep(0.47, 0.385, far);
      vec3 pale = mix(vec3(1.12, 0.9, 0.78), vec3(1.0, 1.06, 1.14), smoothstep(0.36, 0.42, far)) * (0.35 + 0.75 * max(low.r, low.b));
      color = mix(color, pale, halo * (0.5 * ring + 0.22 * smoothstep(0.16, 0.05, far) + 0.55 * smoothstep(0.055, 0.045, far)));
    }
    if (tear.w > 0.0) {
      vec3 right = normalize(cross(tear.xyz, vec3(0.0, 1.0, 0.0)));
      vec2 at = vec2(dot(to, right), to.y - tear.y);
      float ragged = hills(at * vec2(9.0, 22.0) + tear.xz * 9.0) - 0.5;
      float off = length(at / vec2(0.36, 0.085)) + ragged * 0.9;
      float open = smoothstep(1.0, 0.8, off) * tear.w * step(0.0, dot(to, tear.xyz));
      color = mix(color, through * (0.75 + 0.35 * smoothstep(0.8, 0.2, off)), open * 0.92);
      color += through * 0.22 * smoothstep(1.7, 0.95, off) * (1.0 - open) * tear.w;
      // One broad ray falls down through it.
      float down = -at.y;
      float aside = (at.x + down * 0.32 - 0.02) / (0.085 + down * 0.17);
      float beam = smoothstep(1.0, 0.62, abs(aside)) * smoothstep(0.02, 0.1, down) * smoothstep(-0.02, 0.06, to.y) * step(0.0, dot(to, tear.xyz));
      color += through * 0.34 * beam * (0.75 + 0.25 * smoothstep(0.4, 0.6, hills(vec2(aside * 3.0, 3.0)))) * tear.w;
    }
    return color;
  }`;

const [DAY, EVENING, NIGHT] = [new THREE.Color(1.2, 1.06, 0.78), new THREE.Color(1.3, 0.62, 0.32), new THREE.Color(0.72, 0.95, 1.4)]; // what shines through the clouds

const THROUGH = { rain: [new THREE.Color(1.2, 1.08, 0.86), new THREE.Color(0.55, 0.8, 1.3)], snow: [new THREE.Color(1.35, 1.12, 0.86), new THREE.Color(0.92, 0.76, 1.35)] }; // by day and at night

export function createWonders() {
  const [color, snowy] = [new THREE.Color(), new THREE.Color()];
  const vector = () => ({ value: new THREE.Vector4(0, 0, 1, 0) });
  const uniforms = { rainbow: vector(), lights: { value: 0 }, ripple: vector(), tear: vector(), through: { value: new THREE.Color() }, rays: { value: 0 }, halo: { value: 0 }, behind: vector(), behindAt: { value: lightDirection } };
  return {
    uniforms,
    head: WONDERS,
    update(dt, { rainbow, rainbowAt, lights, ripple, tear, own }, look) {
      uniforms.rainbow.value.set(rainbowAt.x, rainbowAt.y, rainbowAt.z, rainbow);
      uniforms.lights.value = lights;
      uniforms.ripple.value.set(Math.atan2(ripple.x, -ripple.z), ripple.age, ripple.power, 0);
      uniforms.tear.value.set(tear.x, tear.y, tear.z, tear.power);
      uniforms.through.value.copy(DAY).lerp(EVENING, own.ember).lerp(NIGHT, look.windows * (1 - own.ember)).multiplyScalar(0.55 + 0.45 * (1 - look.windows) + 0.2 * own.ember);
      uniforms.rays.value = own.rays;
      uniforms.halo.value = own.halo * 0.9;
      const [dark, snow] = [look.windows, look.snow / (look.snow + look.rain || 1)];
      color.lerpColors(...THROUGH.rain, dark).lerp(snowy.lerpColors(...THROUGH.snow, dark), snow);
      const power = look.cover * (1 - 0.8 * Math.max(own.ember, own.rose)) * (1 - 0.6 * look.storm) * (1 - look.fog) * (1 - 0.25 * dark);
      uniforms.behind.value.set(color.r, color.g, color.b, power);
    },
  };
}
