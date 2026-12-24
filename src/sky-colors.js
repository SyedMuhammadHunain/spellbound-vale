// The sky without stars and moon, in any direction. The figure behind the mountains melts into the same colours, see far-shape.js.
export const SKY_COLORS = `
  uniform vec3 sun;
  uniform vec3 low;
  uniform vec3 middle;
  uniform vec3 high;
  uniform vec3 glow;
  uniform float stars;
  uniform float cover;
  uniform vec3 cloud;
  uniform float time;
  uniform vec4 flash;
  uniform vec4 burns; // the light that is left at the horizon where the sun is, and how much of it
  float dice(vec3 at) { return fract(sin(dot(at, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float hills(vec2 at) {
    vec3 cell = vec3(floor(at), 5.0);
    vec2 t = smoothstep(0.0, 1.0, at - cell.xy);
    return mix(mix(dice(cell), dice(cell + vec3(1.0, 0.0, 0.0)), t.x),
      mix(dice(cell + vec3(0.0, 1.0, 0.0)), dice(cell + vec3(1.0, 1.0, 0.0)), t.x), t.y);
  }
  // A thick blanket of clouds in three clean tones
  float blanketAt(vec3 to) {
    vec2 at = to.xz / (to.y + 0.18) * 1.1 + time * vec2(0.02, 0.01);
    float high = hills(at) * 0.55 + hills(at * 2.3 + 9.0) * 0.3 + hills(at * 5.1 + 4.0) * 0.15;
    return 0.5 * smoothstep(0.4, 0.45, high) + 0.5 * smoothstep(0.55, 0.6, high);
  }
  vec3 skyAt(vec3 to) {
    float up = max(to.y, 0.0);
    vec3 color = mix(low, middle, smoothstep(0.0, 0.3, up));
    color = mix(color, high, smoothstep(0.2, 0.95, up));
    float near = max(dot(to, sun), 0.0);
    color += glow * (0.13 * pow(near, 7.0) + 0.16 * pow(near, 120.0));
    color += glow * 0.17 * smoothstep(0.9945, 0.9982, near) * (1.0 - cover); // a soft ring
    color = mix(color, vec3(1.38, 1.3, 1.08), smoothstep(0.99865, 0.99885, near) * (1.0 - cover));
    if (burns.w > 0.0) color = mix(color, burns.rgb * 0.75, burns.w * (1.0 - cover) * 0.4 * smoothstep(0.4, 0.0, up) * smoothstep(-0.1, 1.0, dot(to, sun)));
    if (cover > 0.0 && to.y > 0.0) {
      color = mix(color, cloud * (0.42 + 0.4 * blanketAt(to)), cover * smoothstep(0.02, 0.3, up) * 0.75);
      if (flash.w > 0.0) color += vec3(0.34, 0.4, 0.52) * flash.w * (0.35 + 0.65 * blanketAt(to)) * smoothstep(0.55, 1.0, dot(to, flash.xyz));
    }
    if (burns.w > 0.0) { // long strokes of cloud that are lit from below
      vec2 flatSun = normalize(sun.xz);
      float side = dot(to.xz, flatSun);
      float around = atan(dot(to.xz, vec2(-flatSun.y, flatSun.x)), side); // from the sun, so that the seam lies behind, where no stroke is
      float torn = hills(vec2(around * 5.0 + time * 0.01, up * 26.0)) * 0.6 + hills(vec2(around * 13.0, up * 60.0 + 7.0)) * 0.4;
      float strip = smoothstep(0.02, 0.05, up) * smoothstep(0.42, 0.1, up) * smoothstep(-0.2, 0.75, side);
      color = mix(color, burns.rgb * mix(0.85, 1.25, smoothstep(0.62, 0.66, torn)), burns.w * strip * smoothstep(0.47, 0.52, torn - 0.35 * up) * 0.75);
      color = mix(color, burns.rgb * 1.1, burns.w * cover * 0.7 * smoothstep(0.17, 0.0, up) * smoothstep(0.1, 0.95, side)); // under a cover of clouds only a glowing gap is left
    }
    return color;
  }`;
