// How the Demon Rani is painted: her own light, so that her face is always beautiful and terrible, by day and by
// night. The key light falls from above her, the sign of the island lights her from below, and the sky runs as a
// cool rim along her edges. Her face is painted here, on the places of the standing body.
import * as THREE from 'three';

export const PARTS = 40; // room for so many pieces that break off

export function createLight() {
  return {
    keyDir: { value: new THREE.Vector3(-0.35, 0.55, 0.76).normalize() },
    keyColor: { value: new THREE.Color(1.0, 0.93, 0.86) },
    skyColor: { value: new THREE.Color(0.34, 0.33, 0.52) }, // what lies in shadow takes this
    rimColor: { value: new THREE.Color(0.55, 0.62, 1.0) },
    underColor: { value: new THREE.Color(1.0, 0.45, 0.12) }, // the sign in the ground
    under: { value: 0.55 },
    raniClock: { value: 0 },
    wake: { value: 1 }, // 0: she is a shape in the dark, 1: fully lit
    zap: { value: 0 }, // lightning in her golden things
    burn: { value: 0 }, // fire in hair and cloak
    blackFire: { value: 0 },
    gust: { value: 0 }, // wind that blows hair over her face
    cut: { value: new THREE.Vector4(0, 1, 0, 0) }, // a slash: up direction and height in the standing body
    cutShare: { value: 0 },
    gone: { value: 0 }, // she falls apart into red light
    purple: { value: 0 }, // the world at the end
    cracks: { value: 0.7 },
    headTurn: { value: new THREE.Matrix3() }, // as her head stands in the world
    frost: { value: new Float32Array(PARTS + 1) },
  };
}

// How she is lit in peace, and in the dark red of the fight. See setMood in rani-shape.js.
export const MOODS = {
  calm: { keyColor: [1.0, 0.93, 0.86], skyColor: [0.34, 0.33, 0.52], rimColor: [0.55, 0.62, 1.0] },
  fight: { keyColor: [1.05, 0.72, 0.68], skyColor: [0.24, 0.07, 0.17], rimColor: [1.0, 0.34, 0.2] },
};

export const NOISE = `
  float dice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dice(i), dice(i + vec3(1, 0, 0)), f.x), mix(dice(i + vec3(0, 1, 0)), dice(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(dice(i + vec3(0, 0, 1)), dice(i + vec3(1, 0, 1)), f.x), mix(dice(i + vec3(0, 1, 1)), dice(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

// The light all her things share. Colours are reckoned as they look, and turned linear at the end.
export const LIGHT = `
  uniform vec3 keyDir;
  uniform vec3 keyColor;
  uniform vec3 skyColor;
  uniform vec3 rimColor;
  uniform vec3 underColor;
  uniform float under;
  uniform float raniClock;
  uniform float wake;
  uniform float zap;
  uniform float burn;
  uniform float blackFire;
  uniform float gone;
  uniform float purple;
  uniform float cracks;
  ${NOISE}
  // base: its colour in the light; shade: in shadow. Returns it lit, with the rim and the light from below.
  vec3 lit(vec3 base, vec3 shade, vec3 n, vec3 view, float rimmed) {
    float key = dot(n, keyDir);
    float side = smoothstep(-0.12, 0.22, key);
    vec3 color = mix(shade * (0.55 + skyColor), base * keyColor, side);
    color += base * keyColor * 0.22 * smoothstep(0.6, 0.85, key);
    color += base * underColor * under * 1.5 * smoothstep(-0.05, 0.75, -n.y + 0.25 * n.z);
    float edge = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 3.0);
    color += rimColor * rimmed * smoothstep(0.25, 0.75, edge) * smoothstep(-0.55, 0.4, n.y - 0.6 * key);
    color += underColor * under * 0.7 * smoothstep(0.35, 0.8, edge) * smoothstep(0.1, -0.6, n.y);
    return color;
  }
  // What the end and the sleeping sky lay over everything. at: a place on the standing body.
  vec4 finish(vec3 color, vec3 at) {
    color = mix(color * vec3(0.16, 0.13, 0.24), color, wake);
    if (blackFire > 0.0) {
      float lick = noise3(at * 16.0 - vec3(0.0, raniClock * 2.4, 0.0)) * smoothstep(1.0, 1.35, at.y + 0.3 * noise3(at * 5.0));
      color = mix(color, vec3(0.02, 0.0, 0.05), blackFire * smoothstep(0.42, 0.56, lick));
      color += vec3(0.9, 0.2, 1.7) * blackFire * smoothstep(0.05, 0.0, abs(lick - 0.42));
    }
    color = mix(color, color * vec3(0.55, 0.3, 1.0) + vec3(0.05, 0.0, 0.14), purple);
    if (gone > 0.0) {
      float left = noise3(at * 14.0) * 0.6 + noise3(at * 43.0) * 0.4 + (1.55 - at.y) * 0.25 - gone * 1.35 + 0.2;
      if (left < 0.0) discard;
      color = mix(vec3(2.4, 0.25, 0.12), color, smoothstep(0.0, 0.09, left));
    }
    return vec4(pow(max(color, 0.0), vec3(2.2)), 1.0);
  }`;

// ---- Body, face and armour in one ----
const VERTEX = `
  attribute float matter;
  attribute float crack;
  attribute float part;
  uniform float frost[${PARTS + 1}];
  varying vec3 atRest;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying float vMatter;
  varying float vCrack;
  varying float vFrost;
  #include <common>
  #include <skinning_pars_vertex>
  void main() {
    atRest = position;
    vMatter = matter;
    vCrack = crack;
    vFrost = frost[int(part + 0.5)];
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vNormalW = normalize(mat3(modelMatrix) * objectNormal);
    vec4 world = modelMatrix * vec4(transformed, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

// Her face, painted on the standing head: x to the sides, y up. The mouth lies at y 1.601, the eyes at 1.656.
const FACE = `
  // Her hands (at rest they point to the sides, palm down): creases at the joints, shade between the fingers,
  // dark nails, a lined palm and a line of gold, so that a hand in the sky is never one flat red
  vec3 handAt(vec3 p, vec3 n, vec3 view) {
    float ax = abs(p.x);
    float across = p.z;
    float crease = max(smoothstep(0.0022, 0.0004, abs(ax - 0.729)), smoothstep(0.0018, 0.0003, abs(ax - 0.763)));
    float between = smoothstep(0.0045, 0.0008, min(min(abs(across + 0.030), abs(across + 0.054)), abs(across + 0.076))) * smoothstep(0.69, 0.73, ax);
    float palm = smoothstep(1.415, 1.4, p.y) * smoothstep(0.73, 0.71, ax);
    float lines = smoothstep(0.0022, 0.0004, abs(across + 0.03 + 0.5 * (ax - 0.68) + 0.006 * sin(ax * 90.0)));
    lines = max(lines, smoothstep(0.0022, 0.0004, abs(across + 0.056 - 0.3 * (ax - 0.68))));
    lines = max(lines, smoothstep(0.002, 0.0004, abs(ax - 0.668 - 0.25 * (across + 0.05)))) * palm;
    float nail = smoothstep(0.783, 0.787, ax);
    float dark = clamp(crease * 0.4 + between * 0.35 + lines * 0.22, 0.0, 1.0);
    vec3 base = mix(mix(vec3(0.6, 0.07, 0.13), vec3(0.9, 0.24, 0.22), palm), vec3(0.24, 0.0, 0.09), dark); // the palm is paler than the back
    base = mix(base, vec3(0.08, 0.0, 0.05), nail);
    vec3 color = lit(base, base * 0.3, n, view, 0.6);
    color *= mix(0.6, 1.0, smoothstep(0.0, 0.85, abs(dot(n, view)))); // round: dark towards its edges
    color += vec3(1.0, 0.45, 0.2) * pow(1.0 - abs(dot(n, view)), 3.0) * 0.55; // and a warm rim, so that each finger stands free
    float gold = smoothstep(0.0016, 0.0003, abs(across + 0.044 - 0.25 * (ax - 0.69))) * smoothstep(0.64, 0.66, ax) * smoothstep(0.725, 0.69, ax);
    return min(color, vec3(0.92)) * (1.0 - dark * 0.3) + vec3(1.0, 0.6, 0.2) * gold * 0.6;
  }
  vec3 skinAt(vec3 p, vec3 n, vec3 view) {
    float ax = abs(p.x);
    if (ax > 0.62) return handAt(p, n, view);
    vec3 base = vec3(0.7, 0.1, 0.15);
    vec3 shade = vec3(0.34, 0.022, 0.12);
    float front = smoothstep(0.03, 0.065, p.z);
    // warmth high on the cheek bones and a soft light down the nose
    float cheek = smoothstep(1.0, 0.0, length(vec2((ax - 0.044) / 0.024, (p.y - 1.634 - (ax - 0.044) * 0.4) / 0.012))) * front;
    base = mix(base, vec3(0.98, 0.27, 0.24), cheek * 0.8);
    float bridge = smoothstep(0.0045, 0.0, ax) * smoothstep(1.624, 1.636, p.y) * smoothstep(1.678, 1.656, p.y) * front;
    base = mix(base, vec3(1.0, 0.38, 0.3), bridge * 0.6);
    // shadow round the eyes, drawn out and up
    vec2 eye = vec2(ax - 0.035, p.y - 1.657);
    float wing = clamp((eye.x + 0.004) / 0.036, 0.0, 1.0);
    float lift = eye.y - wing * wing * 0.012;
    float shadow = smoothstep(1.0, 0.4, length(vec2(eye.x / (0.022 + 0.012 * step(0.0, eye.x)), (lift - 0.005) / (0.011 + 0.003 * wing)))) * front;
    base = mix(base, vec3(0.36, 0.015, 0.2), shadow);
    shade = mix(shade, vec3(0.19, 0.0, 0.13), shadow);
    base = mix(base, vec3(0.95, 0.58, 0.22), smoothstep(0.0028, 0.0006, abs(lift - 0.0135 - 0.002 * wing)) * smoothstep(0.02, 0.006, abs(eye.x - 0.006)) * front * 0.55);
    // the long line from the corner of each eye, and a fine one below it
    float tail = clamp((eye.x - 0.011) / 0.025, 0.0, 1.0);
    float line = smoothstep(0.0028 * (1.0 - tail) + 0.0004, 0.0, abs(eye.y - 0.001 - tail * tail * 0.011 - tail * 0.002)) * step(0.011, eye.x) * step(eye.x, 0.037);
    line = max(line, smoothstep(0.0011, 0.0002, abs(eye.y + 0.0098 - eye.x * eye.x * 26.0 - eye.x * 0.12)) * smoothstep(0.017, 0.012, abs(eye.x - 0.002))) * front;
    // thin arched brows, high at their outer third
    float along = clamp((ax - 0.011) / 0.052, 0.0, 1.0);
    float arch = 1.6765 + 0.024 * along - 0.0155 * along * along + 0.004 * max(0.0, 1.0 - abs(along - 0.7) * 4.0);
    float brow = smoothstep(0.0024 * (1.0 - along * 0.8), 0.0004, abs(p.y - arch)) * step(0.011, ax) * step(ax, 0.063) * front;
    line = max(line, brow);
    base = mix(base, vec3(0.1, 0.0, 0.05), line);
    shade = mix(shade, vec3(0.06, 0.0, 0.035), line);
    // two fine lines of gold run down from the eyes: the mark of a queen
    float run = clamp((1.64 - p.y) / 0.045, 0.0, 1.0);
    // (they end high on the cheek; the first edge of smoothstep stays above the second, or the line runs over all her chin)
    float gold = smoothstep(0.0012 * (1.0 - run) + 0.0002, 0.0001, abs(ax - 0.035 - 0.012 * run * run)) * step(0.001, run) * step(run, 0.62) * front;
    // the lips: clean and full, a bow above, a gloss on the lower one
    float t = clamp(p.x / 0.0205, -1.0, 1.0);
    float round1 = 1.0 - t * t;
    float mouth = 1.6008 + 0.0024 * t * t - 0.0006 * exp(-p.x * p.x / 0.000014);
    float top = 1.601 + 0.0072 * pow(round1, 0.8) - 0.0022 * exp(-p.x * p.x / 0.000016) + 0.0018 * t * t;
    float bottom = 1.6006 - 0.0122 * pow(round1, 0.75) + 0.0028 * t * t;
    float inLip = min(top - p.y, p.y - bottom);
    float lips = smoothstep(-0.0003, 0.0004, inLip) * step(ax, 0.0205) * step(0.07, p.z);
    if (lips > 0.0) {
      vec3 lip = p.y > mouth ? vec3(0.14, 0.0, 0.09) : vec3(0.24, 0.0, 0.13); // dark wine, read from far
      lip += vec3(0.22, 0.14, 0.24) * smoothstep(1.0, 0.25, length(vec2((abs(p.x - 0.002)) / 0.008, (p.y - 1.5945) / 0.0022)));
      lip = mix(lip, vec3(0.2, 0.0, 0.08), smoothstep(0.0009, 0.0001, abs(p.y - mouth)));
      base = mix(base, lip, lips);
      shade = mix(shade, lip * 0.6, lips);
    }
    // a light edge above the upper lip
    base = mix(base, vec3(1.0, 0.36, 0.3), smoothstep(0.0012, 0.0, abs(p.y - top - 0.0012)) * step(ax, 0.012) * step(0.07, p.z) * 0.6);
    // form: hollows under the cheek bones, the crease of the lids, the sides of the nose, under lip and jaw
    float hollow = smoothstep(1.0, 0.0, length(vec2((ax - 0.047) / 0.02, (p.y - 1.611 - (ax - 0.047) * 0.55) / 0.011)));
    float crease = smoothstep(0.0026, 0.0002, abs(p.y - 1.6665 - 0.0035 * (1.0 - pow(clamp((ax - 0.035) / 0.02, -1.0, 1.0), 2.0)))) * smoothstep(0.022, 0.012, abs(ax - 0.035));
    float side = smoothstep(0.005, 0.0, abs(ax - 0.011)) * smoothstep(1.622, 1.636, p.y) * smoothstep(1.674, 1.656, p.y);
    float under = smoothstep(1.0, 0.0, length(vec2(p.x / 0.015, (p.y - 1.5835) / 0.0045)));
    float jaw = smoothstep(1.592, 1.565, p.y - ax * 0.35);
    float form = clamp(hollow * 0.8 + crease * 0.7 + side * 0.55 + under * 0.5 + jaw * 0.6, 0.0, 1.0) * front * (1.0 - lips);
    base = mix(base, vec3(0.3, 0.012, 0.1), form);
    shade = mix(shade, vec3(0.13, 0.0, 0.07), form);
    // the face is lit as a smooth oval, so that no dark patches lie on it
    vec3 oval = normalize(vec3(p.x / 0.0058, (p.y - 1.655) / 0.0095, (p.z + 0.01) / 0.0062));
    vec3 soft = normalize(mix(n, normalize(headTurn * oval), 0.62 * front));
    vec3 color = lit(base, shade, soft, view, 0.5);
    color = mix(color, base, lips * 0.75); // the light never washes her mouth out
    color += base * 0.09 * front; // a fill, so that she is read in any light
    color = min(color, vec3(1.0)) * (1.0 - form * 0.28);
    color += vec3(1.0, 0.62, 0.22) * gold * (0.55 + 0.2 * sin(raniClock * 1.3 + p.y * 120.0));
    return color;
  }`;

const FRAGMENT = `
  varying vec3 atRest;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying float vMatter;
  varying float vCrack;
  varying float vFrost;
  uniform vec4 cut;
  uniform float cutShare;
  uniform mat3 headTurn;
  ${LIGHT}
  ${FACE}
  void main() {
    vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 view = normalize(cameraPosition - vWorld);
    vec3 half_ = normalize(keyDir + view);
    float spark = dot(n, half_);
    vec3 mirror = reflect(-view, n);
    vec3 color;
    if (vMatter < 0.5) color = skinAt(atRest, n, view);
    else if (vMatter < 1.5) color = lit(vec3(0.17, 0.05, 0.1), vec3(0.05, 0.012, 0.045), n, view, 0.5);
    else if (vMatter < 2.5) color = lit(vec3(0.15, 0.025, 0.05), vec3(0.04, 0.0, 0.02), n, view, 0.2);
    else if (vMatter > 8.5) color = lit(vec3(0.42, 0.02, 0.2), vec3(0.24, 0.0, 0.13), n, view, 0.2); // her lids
    else if (vMatter > 7.5) color = vec3(0.07, 0.0, 0.03); // lashes
    else if (vMatter < 3.5) { // black iron, which mirrors sky and fire
      color = lit(vec3(0.19, 0.145, 0.2), vec3(0.055, 0.035, 0.08), n, view, 0.75);
      color += rimColor * 0.2 * smoothstep(0.2, 0.75, mirror.y) + underColor * under * 0.25 * smoothstep(0.0, -0.7, mirror.y);
      color += vec3(0.4, 0.34, 0.4) * smoothstep(0.96, 0.99, spark);
    } else if (vMatter < 4.5) { // gold
      color = lit(vec3(0.72, 0.47, 0.14), vec3(0.28, 0.12, 0.06), n, view, 0.3);
      color += vec3(1.0, 0.75, 0.35) * 0.14 * smoothstep(0.1, 0.55, mirror.y) + vec3(0.45, 0.36, 0.2) * smoothstep(0.95, 0.985, spark);
      color = min(color, vec3(0.93, 0.76, 0.45));
      color += vec3(1.2, 1.5, 2.6) * zap * step(0.3, noise3(atRest * 30.0 + raniClock * 9.0));
    } else if (vMatter < 5.5) { // the red stone
      float face = 0.45 + 0.55 * dice(floor(n * 2.6 + 5.0));
      color = vec3(1.25, 0.03, 0.06) * face * (0.9 + 0.35 * sin(raniClock * 1.7)) + vec3(1.3, 0.7, 0.6) * smoothstep(0.93, 0.98, spark);
    } else if (vMatter < 6.5) { // horn: dark, ringed
      float ring = smoothstep(0.35, 0.65, abs(fract(length(atRest - vec3(0.0, 1.75, 0.0)) * 62.0) - 0.5) * 2.0);
      color = lit(mix(vec3(0.21, 0.085, 0.09), vec3(0.3, 0.14, 0.11), ring), vec3(0.07, 0.015, 0.04), n, view, 0.9);
      color += vec3(0.7, 0.5, 0.45) * smoothstep(0.96, 0.99, spark) * 0.5;
    } else color = lit(vec3(0.3, 0.02, 0.07), vec3(0.09, 0.0, 0.035), n, view, 0.5);
    if (vCrack > 0.01) { // red light in the cracks, as if lava were inside
      float seam = abs(noise3(atRest * 34.0) - 0.5) + 0.2 * abs(noise3(atRest * 97.0) - 0.5);
      float where_ = smoothstep(0.45, 0.7, noise3(atRest * 11.0 + 7.0));
      float beat = 0.75 + 0.25 * sin(raniClock * 2.1 - atRest.y * 18.0);
      color += vec3(2.6, 0.32, 0.06) * smoothstep(0.045, 0.012, seam) * where_ * min(vCrack, 1.0) * cracks * beat;
    }
    if (cutShare > 0.0) color += vec3(1.9, 0.5, 2.6) * cutShare * smoothstep(0.012, 0.0, abs(dot(atRest, cut.xyz) - cut.w));
    color = mix(color, vec3(0.55, 0.85, 1.0) * (0.55 + 0.55 * smoothstep(-0.2, 0.6, dot(n, keyDir))), vFrost * 0.85);
    gl_FragColor = finish(color, atRest);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const createPaint = (light) => new THREE.ShaderMaterial({ uniforms: { ...light }, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide });

// ---- Eyes: a warm dark white, an iris of molten gold with a red rim, and a light that stays where it is ----
export function createEyePaint(light) {
  return new THREE.ShaderMaterial({
    uniforms: { ...light, narrow: { value: 0 } },
    vertexShader: `
      varying vec3 own;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      void main() {
        own = normalize(position);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 own;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      uniform float narrow;
      ${LIGHT}
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 view = normalize(cameraPosition - vWorld);
        float r = length(own.xy) / 0.43;
        vec3 color = mix(vec3(0.93, 0.8, 0.76), vec3(0.45, 0.13, 0.16), smoothstep(0.35, 0.85, length(own.xy)));
        color *= 0.6 + 0.4 * smoothstep(-0.3, 0.5, dot(n, keyDir));
        if (own.z > 0.0 && r < 1.0) {
          float angle = atan(own.y, own.x);
          float fibre = noise3(vec3(angle * 9.0, r * 3.0, 0.0));
          vec3 iris = mix(vec3(1.6, 1.15, 0.2), vec3(1.15, 0.25, 0.03), smoothstep(0.2, 0.8, r + (fibre - 0.5) * 0.3));
          iris = mix(iris, vec3(0.22, 0.0, 0.02), smoothstep(0.78, 0.97, r));
          iris *= 0.85 + 0.15 * sin(raniClock * 0.9);
          float slit = length(own.xy / vec2(mix(0.11, 0.055, narrow), 0.27));
          iris = mix(vec3(0.02, 0.0, 0.0), iris, smoothstep(0.85, 1.05, slit));
          color = iris * (1.0 - 0.35 * smoothstep(0.0, 0.4, own.y));
        }
        vec3 half_ = normalize(keyDir + view);
        color += vec3(1.2, 1.15, 1.05) * smoothstep(0.978, 0.99, dot(n, half_));
        color += vec3(0.9, 0.85, 0.9) * smoothstep(0.991, 0.997, dot(n, normalize(view + vec3(0.25, -0.2, 0.0))));
        gl_FragColor = finish(color, vec3(0.0, 1.66, 0.06) + own * 0.016);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
