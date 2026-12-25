// The huge carved sign in the middle of the island. It glows gold while she rests; before each of her powers it
// takes that power's colour and shape, so that a fight can be read from the ground. Two at once: the first large
// in the middle, the second small all round it. Nothing on it is a holy sign of anybody.
import * as THREE from 'three';

export const SIGN_WIDE = 15; // metres from its middle
export const SIGNS = {
  rest: { kind: 0, color: '#ffb23a' },
  meteors: { kind: 1, color: '#ff6a10' }, // circles
  army: { kind: 2, color: '#3dff5a' }, // claws
  statues: { kind: 3, color: '#eef2ff' }, // squares
  hand: { kind: 4, color: '#a345ff' }, // a hand
  ray: { kind: 5, color: '#ff1a28' }, // a line
  upside: { kind: 6, color: '#2d8cff' }, // a spiral
};

const SHAPES = `
  float ringLine(float d, float wide) { return smoothstep(wide, wide * 0.4, abs(d)); }
  float capsule(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r;
  }
  // p: within a circle of 1
  float shape(float kind, vec2 p, float t) {
    float r = length(p);
    float a = atan(p.y, p.x);
    float lit = 0.0;
    if (kind < 1.5) { // circles that close in
      for (int i = 0; i < 5; i++) {
        float w = float(i) * 1.2566 + 1.5708;
        float d = length(p - vec2(cos(w), sin(w)) * 0.6);
        lit = max(lit, max(ringLine(d - 0.27, 0.05), ringLine(d - 0.12, 0.04)));
      }
      lit = max(lit, ringLine(r - 0.17, 0.06));
    } else if (kind < 2.5) { // three claws torn out of the ground, three times
      for (int i = 0; i < 3; i++) {
        float w = float(i) * 2.0944 - 0.5236 + t * 0.25;
        vec2 q = mat2(cos(w), -sin(w), sin(w), cos(w)) * p;
        for (int j = -1; j <= 1; j++) {
          float along = clamp((q.x - 0.15) / 0.8, 0.0, 1.0);
          float d = abs(q.y - float(j) * 0.19 - 0.3 * along * along);
          lit = max(lit, smoothstep(0.075 * sin(along * 3.14159), 0.01, d) * step(0.15, q.x) * step(q.x, 0.95));
        }
      }
    } else if (kind < 3.5) { // squares in squares
      vec2 q = abs(p);
      lit = max(ringLine(max(q.x, q.y) - 0.64, 0.055), ringLine(max(q.x, q.y) - 0.34, 0.05));
      vec2 turned = abs(mat2(0.7071, -0.7071, 0.7071, 0.7071) * p);
      lit = max(lit, ringLine(max(turned.x, turned.y) - 0.64, 0.05));
    } else if (kind < 4.5) { // an open hand
      float d = length((p - vec2(0.0, -0.3)) / vec2(1.0, 1.05)) - 0.3;
      d = min(d, capsule(p, vec2(-0.21, -0.14), vec2(-0.45, 0.45), 0.075));
      d = min(d, capsule(p, vec2(-0.08, -0.07), vec2(-0.14, 0.72), 0.08));
      d = min(d, capsule(p, vec2(0.08, -0.07), vec2(0.14, 0.75), 0.08));
      d = min(d, capsule(p, vec2(0.21, -0.13), vec2(0.42, 0.57), 0.072));
      d = min(d, capsule(p, vec2(0.2, -0.38), vec2(0.7, -0.02), 0.085));
      lit = max(smoothstep(0.03, 0.0, d) * 0.55, ringLine(d, 0.045));
    } else if (kind < 5.5) { // one line, and the way it will go
      lit = smoothstep(0.1, 0.05, abs(p.x)) * step(r, 0.93);
      lit = max(lit, ringLine(r - 0.72, 0.035) * step(0.0, p.y) * step(abs(p.x), 0.62));
      lit = max(lit, smoothstep(0.02, 0.0, capsule(p, vec2(0.62, 0.37), vec2(0.66, 0.66), 0.045)));
      lit = max(lit, smoothstep(0.02, 0.0, capsule(p, vec2(0.62, 0.37), vec2(0.36, 0.48), 0.045)));
    } else { // a spiral that draws upwards
      float arm = abs(fract(a / 3.14159 + r * 2.1 - t * 0.6) - 0.5) * 2.0;
      lit = smoothstep(0.62, 0.85, arm) * smoothstep(0.95, 0.75, r) * smoothstep(0.06, 0.18, r);
    }
    return lit;
  }`;

export function createSign() {
  const uniforms = {
    kind: { value: 0 }, second: { value: 0 }, share: { value: 0 }, time: { value: 0 },
    color: { value: new THREE.Color(SIGNS.rest.color) }, colorB: { value: new THREE.Color(SIGNS.rest.color) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: `varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float kind;
      uniform float second;
      uniform float share;
      uniform float time;
      uniform vec3 color;
      uniform vec3 colorB;
      varying vec2 at;
      ${SHAPES}
      void main() {
        float r = length(at);
        if (r > 1.0) discard;
        float a = atan(at.y, at.x);
        // the carving that is always there: rings, spokes and small notches
        float carved = max(max(ringLine(r - 0.97, 0.012), ringLine(r - 0.86, 0.008)), ringLine(r - 0.56, 0.008));
        carved = max(carved, ringLine(sin(a * 12.0), 0.09) * step(0.86, r) * step(r, 0.97));
        float notch = step(0.55, fract(sin(floor(a * 28.6479) * 91.7) * 437.5)) * step(abs(fract(a * 28.6479) - 0.5), 0.3);
        carved = max(carved, notch * step(abs(r - 0.915), 0.026));
        float first = 0.0;
        float other = 0.0;
        if (kind > 0.5) {
          first = shape(kind, at / 0.54, time) * step(r, 0.54);
          float one = floor(a / 1.0472 + 0.5) * 1.0472;
          vec2 middle = vec2(cos(one), sin(one)) * 0.71;
          if (second > 0.5) other = shape(second, (at - middle) / 0.14, time) * step(length(at - middle), 0.14);
          else first = max(first, shape(kind, (at - middle) / 0.14, time) * step(length(at - middle), 0.14));
        } else {
          first = max(ringLine(r - 0.3, 0.02), smoothstep(0.05, 0.02, abs(r - 0.43 - 0.05 * cos(a * 8.0 + time * 0.2))));
        }
        float beat = 0.82 + 0.18 * sin(time * (kind > 0.5 ? 9.0 : 1.3) - r * 7.0);
        vec3 glow = color * (first * (1.1 + share * 1.1) + carved * 0.75) * beat + colorB * other * 2.0 * beat;
        float solid = clamp(max(max(first, other), carved * 0.8), 0.0, 1.0);
        float haze = (1.0 - r * r) * (0.08 + 0.2 * share);
        gl_FragColor = vec4(glow + color * haze, max(solid * 0.95, haze));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(SIGN_WIDE, 64).rotateX(-Math.PI / 2), material);
  mesh.position.y = 0.04;
  const wanted = new THREE.Color();

  return {
    mesh, uniforms,
    get color() { return uniforms.color.value; },
    // names: of SIGNS, none while she rests. share: how far the warning has come, 0 to 1
    show(names, share, dt) {
      const [first = 'rest', other] = names;
      uniforms.kind.value = SIGNS[first].kind;
      uniforms.second.value = other ? SIGNS[other].kind : 0;
      uniforms.color.value.lerp(wanted.set(SIGNS[first].color), 1 - Math.exp(-dt * 12));
      uniforms.colorB.value.set(SIGNS[other ?? first].color);
      uniforms.share.value = share;
      uniforms.time.value += dt;
    },
  };
}
