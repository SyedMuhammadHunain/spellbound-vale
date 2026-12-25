// How the good dragons look. All of them are two instanced drawings, near (finely made, with shadows) and far.
// Wings beat and fold, neck and tail bend, jaws yawn and eyes blink in the vertex shader, so that twelve dragons
// cost three draw calls. The body of each comes from dragon-body.js; its points are read from a picture of numbers.
import * as THREE from 'three';
import { BUILDS, DETAIL, dragonBody } from './dragon-body.js';
import { createPaint } from './paint.js';

export const NEAR = 70; // metres; nearer ones are drawn finely
export const NEAR_MOST = 3;
export const FAR_MOST = 700; // farther they are not drawn
const ROOM = 24; // for so many dragons
export const BUILD_NAMES = ['long', 'round', 'broad'];

// skin, belly, wing skin, horn, crest, eye, pupil, spark of light
export const COLORS = {
  jade: ['#4fae84', '#f1e6bc', '#8fd9ae', '#f4e2c0', '#1f7a68', '#ffcf3a', '#10241c', '#ffffff'],
  sky: ['#62a8e8', '#e8f4ff', '#a9d6ff', '#fbf1dd', '#3a6fc0', '#ffd45e', '#11203c', '#ffffff'],
  gold: ['#eab23e', '#fff1c2', '#ffd57a', '#fff6e0', '#d0702a', '#37c8b0', '#3a1e0a', '#ffffff'],
  rose: ['#e47f9e', '#ffe6e2', '#ffb4c4', '#fff0e4', '#b8456f', '#8fe0d0', '#3a1024', '#ffffff'],
  violet: ['#8f73d4', '#eadcff', '#bfa6f0', '#f8ecd8', '#5b3f9e', '#ffd04a', '#1e1038', '#ffffff'],
  snow: ['#e9eef8', '#fbf6ea', '#cfdcf8', '#d9b877', '#8fa8d8', '#3f9df0', '#14233f', '#ffffff'],
};
export const COLOR_NAMES = Object.keys(COLORS);
// and one more, only for the very old one that looks like a ridge of rock
export const MOSSY = COLOR_NAMES.length;
const MOSS = ['#77806a', '#a4a488', '#6c7458', '#b9b39a', '#57703f', '#e8b43a', '#20180c', '#ffffff'];

const PARTS = { body: 0, neck: 1, head: 2, jaw: 3, tail: 4, leg: 5, wing: 6 };
const { clamp, smoothstep, lerp } = THREE.MathUtils;

// ---- The movements, written once for JavaScript and once, the same, in the shader ----
const turnAboutX = (p, at, a) => { // a > 0 lifts what is before the pivot
  const [y, z] = [p.y - at.y, p.z - at.z];
  p.y = at.y + y * Math.cos(a) + z * Math.sin(a);
  p.z = at.z - y * Math.sin(a) + z * Math.cos(a);
};
const turnAboutY = (p, at, a) => { // a > 0 turns what is before the pivot to +x
  const [x, z] = [p.x - at.x, p.z - at.z];
  p.x = at.x + x * Math.cos(a) + z * Math.sin(a);
  p.z = at.z - x * Math.sin(a) + z * Math.cos(a);
};

// pose: see createPose. p: a place of the head in the body of a build at rest; it is moved as the head moves.
export function bendHead(frame, pose, p) {
  turnAboutX(p, frame.head, pose.headPitch);
  turnAboutY(p, frame.head, pose.headYaw);
  turnAboutX(p, frame.neck, pose.neckPitch);
  turnAboutY(p, frame.neck, pose.neckYaw);
  return p;
}

// Everything that changes about one dragon from picture to picture
export const createPose = () => ({
  flap: 0, tip: 0, fold: 0, stand: 0, // wings and legs
  neckPitch: 0, neckYaw: 0, headPitch: 0, headYaw: 0, tailPitch: 0, tailYaw: 0, phase: 0, jaw: 0, blink: 0, breath: 0,
});

// ---- The picture of numbers: for every build and both poses, each point and its way out ----
export function bodiesFor(detail) {
  const bodies = BUILD_NAMES.map((name) => ({ open: dragonBody(name, detail, 'open'), folded: dragonBody(name, detail, 'folded') }));
  const count = bodies[0].open.points.length;
  const data = new Float32Array(count * BUILD_NAMES.length * 4 * 4);
  let row = 0;
  for (const { open, folded } of bodies) {
    for (const made of [open, folded]) {
      for (const from of [made.position, made.normal]) {
        for (let i = 0; i < count; i++) data.set([from[i * 3], from[i * 3 + 1], from[i * 3 + 2], 0], (row * count + i) * 4);
        row++;
      }
    }
  }
  const texture = new THREE.DataTexture(data, count, BUILD_NAMES.length * 4, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return { bodies, count, texture };
}

function geometryFor({ bodies, count }) {
  const { points, index, position } = bodies[0].open;
  const paint = new Float32Array(count * 3);
  const rig = new Float32Array(count * 4);
  points.forEach((p, i) => {
    paint.set([p.slot, p.shade, p.eye !== undefined ? 1 : 0], i * 3);
    rig.set([PARTS[p.part], p.t, p.side ?? 0, p.span ?? 0], i * 4);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(bodies[0].open.normal), 3));
  geometry.setAttribute('paint', new THREE.BufferAttribute(paint, 3));
  geometry.setAttribute('rig', new THREE.BufferAttribute(rig, 4));
  geometry.setIndex(index);
  return geometry;
}

const HEAD = `
  attribute vec3 paint;
  attribute vec4 rig;
  attribute vec4 iWing; // flap, tip, fold, stand
  attribute vec4 iNeck; // neck up, neck aside, head up, head aside
  attribute vec4 iTail; // up, aside, phase, jaw
  attribute vec4 iLook; // build, colour, blink, breath
  uniform highp sampler2D points;
  uniform vec3 tailAt[3];
  uniform vec3 neckAt[3];
  uniform vec3 headAt[3];
  uniform vec3 jawAt[3];
  uniform vec3 wingAt[3];
  uniform vec3 chestAt[3];
  void aboutX(inout vec3 p, inout vec3 n, vec3 at, float a) {
    float c = cos(a), s = sin(a);
    vec2 q = p.yz - at.yz;
    p.yz = at.yz + vec2(q.x * c + q.y * s, -q.x * s + q.y * c);
    n.yz = vec2(n.y * c + n.z * s, -n.y * s + n.z * c);
  }
  void aboutY(inout vec3 p, inout vec3 n, vec3 at, float a) {
    float c = cos(a), s = sin(a);
    vec2 q = p.xz - at.xz;
    p.xz = at.xz + vec2(q.x * c + q.y * s, -q.x * s + q.y * c);
    n.xz = vec2(n.x * c + n.z * s, -n.x * s + n.z * c);
  }
  void aboutZ(inout vec3 p, inout vec3 n, vec3 at, float a) {
    float c = cos(a), s = sin(a);
    vec2 q = p.xy - at.xy;
    p.xy = at.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    n.xy = vec2(n.x * c - n.y * s, n.x * s + n.y * c);
  }
  void poseDragon(out vec3 p, out vec3 n) {
    int b = int(iLook.x + 0.5);
    int part = int(rig.x + 0.5);
    float t = rig.y;
    int row = b * 4;
    p = texelFetch(points, ivec2(gl_VertexID, row), 0).xyz;
    n = texelFetch(points, ivec2(gl_VertexID, row + 1), 0).xyz;
    float other = part == 6 ? iWing.z : part == 5 ? iWing.w : 0.0;
    if (other > 0.0) {
      p = mix(p, texelFetch(points, ivec2(gl_VertexID, row + 2), 0).xyz, other);
      n = normalize(mix(n, texelFetch(points, ivec2(gl_VertexID, row + 3), 0).xyz, other));
    }
    if (part == 6) {
      // the beat starts at the shoulder; the far half of the wing follows later, so the wing bends
      vec3 root = vec3(wingAt[b].x * rig.z, wingAt[b].yz);
      float a = (iWing.x * smoothstep(0.0, 0.22, rig.w) + iWing.y * smoothstep(0.25, 1.0, rig.w)) * (1.0 - 0.9 * iWing.z);
      aboutZ(p, n, root, a * rig.z);
    }
    if (part == 0 || part == 1) { // breathing
      float near = exp(-pow((p.z - chestAt[b].z) * 0.9, 2.0));
      p.xy += (p.xy - chestAt[b].xy) * near * iLook.w * 0.045;
    }
    if (part == 4) {
      float wave = sin(iTail.z - t * 3.6);
      aboutX(p, n, tailAt[b], -(iTail.x * t + sin(iTail.z * 0.7 - t * 2.6) * 0.09 * t)); // behind the pivot, so up is the other way
      aboutY(p, n, tailAt[b], -(iTail.y * t * (0.4 + 0.6 * t) + wave * 0.2 * t));
    }
    if (part == 3) aboutX(p, n, jawAt[b], -iTail.w);
    if (part == 2 || part == 3) {
      aboutX(p, n, headAt[b], iNeck.z);
      aboutY(p, n, headAt[b], iNeck.w);
    }
    if (part >= 1 && part <= 3) {
      float share = part == 1 ? t : 1.0;
      aboutX(p, n, neckAt[b], iNeck.x * share);
      aboutY(p, n, neckAt[b], iNeck.y * share);
    }
  }`;

const PAINT_HEAD = `
  uniform vec3 palette[56];
  varying vec3 vPaint;
  varying vec3 vRest;
  varying float vSlot;`;

const PAINT = `
  {
    int slot = int(paint.x + 0.5);
    int of = int(iLook.y + 0.5) * 8;
    vPaint = palette[of + slot] * paint.y;
    if (paint.z > 0.5) vPaint = mix(vPaint, palette[of] * 0.8, iLook.z); // the lid comes over the eye
    vSlot = float(slot);
    vRest = position;
  }`;

function createMaterial(uniforms) {
  const material = createPaint({ side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD}\n${PAINT_HEAD}\nvec3 posed;`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal; poseDragon(posed, objectNormal);${PAINT}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = posed;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${PAINT_HEAD.replace('uniform vec3 palette[56];', '')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = vPaint;
        int slot = int(vSlot + 0.5);
        if (slot == 0) { // rows of soft scales
          vec2 q = vec2(vRest.z * 6.5, (vRest.y * 0.9 + abs(vRest.x) * 0.55) * 7.5);
          q.x += 0.5 * mod(floor(q.y), 2.0);
          float d = length(fract(q) - vec2(0.5, 0.25));
          float fade = 1.0 - smoothstep(14.0, 34.0, length(vViewPosition));
          diffuseColor.rgb *= 1.0 + fade * (0.09 * smoothstep(0.35, 0.1, d) - 0.14 * smoothstep(0.42, 0.62, d));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // a little of their own light: eyes shine, thin wing skin lets the sky through, and a pale rim lifts them from the land
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * (int(vSlot + 0.5) == 5 ? 0.55 : int(vSlot + 0.5) == 7 ? 1.0 : int(vSlot + 0.5) == 2 ? 0.2 : 0.08) + (diffuseColor.rgb + 0.25) * edge * 0.2;`);
  };
  material.customProgramCacheKey = () => 'dragon';
  return material;
}

function createDepth(uniforms) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <begin_vertex>', 'vec3 transformed; vec3 turned; poseDragon(transformed, turned);');
  };
  material.customProgramCacheKey = () => 'dragon-depth';
  return material;
}

function createLevel(detail, palette, hasShadow) {
  const made = bodiesFor(detail);
  const frames = made.bodies.map((b) => b.open.frame);
  const uniforms = {
    points: { value: made.texture },
    palette: { value: palette },
    tailAt: { value: frames.map((f) => f.tail) },
    neckAt: { value: frames.map((f) => f.neck) },
    headAt: { value: frames.map((f) => f.head) },
    jawAt: { value: frames.map((f) => f.jaw) },
    wingAt: { value: frames.map((f) => f.wing(1, 'open').shoulder) },
    chestAt: { value: frames.map((f) => f.chest) },
  };
  const geometry = geometryFor(made);
  const lists = ['iWing', 'iNeck', 'iTail', 'iLook'].map((name) => {
    const list = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, list);
    return list;
  });
  const mesh = new THREE.InstancedMesh(geometry, createMaterial(uniforms), ROOM);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = hasShadow;
  if (hasShadow) mesh.customDepthMaterial = createDepth(uniforms);
  mesh.count = 0;
  mesh.visible = false;
  return { mesh, lists, triangles: geometry.index.count / 3, frames };
}

// How long a dragon of a build is in the body's own units, from nose to tail
export const lengthOf = (frame) => frame.nose.z - frame.spine[0].z;

export function createDragonView(scene) {
  const palette = [...Object.values(COLORS), MOSS].flat().map((c) => new THREE.Color(c));
  const near = createLevel(DETAIL.near, palette, true);
  const far = createLevel(DETAIL.far, palette, false);
  scene.add(near.mesh, far.mesh);
  const frames = near.frames;
  const lengths = frames.map(lengthOf);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const [at, size, offset] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const nearest = [];

  // dragon: { x, y, z, yaw, pitch, roll, size, build, color, pose }. y: of its feet when standing, of its middle in flight
  function matrixOf(dragon, out) {
    const scale = dragon.size / lengths[dragon.build];
    turn.setFromEuler(euler.set(-dragon.pitch, dragon.yaw, dragon.roll));
    // in flight it turns about its own middle, not about its feet
    offset.set(0, -frames[dragon.build].chest.y * (1 - dragon.pose.stand) * scale, 0).applyQuaternion(turn);
    return out.compose(at.set(dragon.x, dragon.y, dragon.z).add(offset), turn, size.setScalar(scale));
  }

  function put(level, dragon) {
    const i = level.mesh.count++;
    const [wing, neck, tail, look] = level.lists;
    const p = dragon.pose;
    level.mesh.setMatrixAt(i, matrixOf(dragon, matrix));
    wing.setXYZW(i, p.flap, p.tip, p.fold, p.stand);
    neck.setXYZW(i, p.neckPitch, p.neckYaw, p.headPitch, p.headYaw);
    tail.setXYZW(i, p.tailPitch, p.tailYaw, p.phase, p.jaw);
    look.setXYZW(i, dragon.build, dragon.color, p.blink, p.breath);
  }

  function send(level) {
    level.mesh.visible = level.mesh.count > 0;
    level.mesh.instanceMatrix.needsUpdate = true;
    for (const list of level.lists) list.needsUpdate = true;
  }

  const distance = (dragon, eye) => Math.hypot(dragon.x - eye.x, dragon.y - eye.y, dragon.z - eye.z);

  return {
    meshes: [near.mesh, far.mesh],
    triangles: { near: near.triangles, far: far.triangles },
    // dragons: all of them; eye: where the camera is
    draw(dragons, eye) {
      near.mesh.count = far.mesh.count = 0;
      nearest.length = 0;
      for (const dragon of dragons) {
        dragon.away = distance(dragon, eye);
        if (dragon.away < NEAR) nearest.push(dragon);
      }
      nearest.sort((a, b) => a.away - b.away);
      nearest.length = Math.min(nearest.length, NEAR_MOST);
      for (const dragon of dragons) {
        if (dragon.away > FAR_MOST) continue;
        put(nearest.includes(dragon) ? near : far, dragon);
      }
      send(near);
      send(far);
    },
    // Where a part of its head is in the world: 'nose' or 'head'
    placeOf(dragon, part, out) {
      const frame = frames[dragon.build];
      bendHead(frame, dragon.pose, out.copy(part === 'nose' ? frame.nose : frame.head));
      return out.applyMatrix4(matrixOf(dragon, matrix));
    },
    // How high its head is above its feet and how far before them, when standing: for looking at her
    headOf: (dragon) => ({ up: frames[dragon.build].head.y * (dragon.size / lengths[dragon.build]), ahead: frames[dragon.build].head.z * (dragon.size / lengths[dragon.build]) }),
    dispose() {
      for (const { mesh } of [near, far]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.customDepthMaterial?.dispose();
      }
    },
  };
}
