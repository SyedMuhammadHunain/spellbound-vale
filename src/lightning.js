// Lightning: jagged bolts with branches. A bolt jumps to new shapes and then breaks up from the top.
import * as THREE from 'three';

const SHAPES_TIME = 0.24; // seconds, for all shapes together
const BREAK_TIME = 0.18;
const LIMIT = 1600; // pieces that can be drawn at once
const between = (least, most) => least + Math.random() * (most - least);

// A line of straight pieces with hard corners. Between two ends the middle is pushed aside, again and again.
function jag(from, to, crooked, times) {
  let points = [from.clone(), to.clone()];
  for (let i = 0; i < times; i++) {
    points = points.flatMap((point, n) => {
      if (n === 0) return [point];
      const last = points[n - 1];
      const aside = new THREE.Vector3(between(-1, 1), between(-0.3, 0.3), between(-1, 1)).multiplyScalar(last.distanceTo(point) * crooked);
      return [last.clone().lerp(point, between(0.35, 0.65)).add(aside), point];
    });
  }
  return points;
}

// The pieces of one bolt: { from, to, width, endWidth, branch, isSplit, at }. at goes from 0 (top) to 1 (target).
// branch is 0 for the main bolt. thick is 1 for a bolt from the sky.
export function shapeBolt(from, to, { thick = 1, branches = Math.floor(between(5, 10)) } = {}) {
  const pieces = [];
  const length = from.distanceTo(to);
  const path = jag(from, to, 0.3, thick < 1 ? 3 : 5);

  function draw(points, width, endWidth, branch, isSplit, start, end) {
    const last = points.length - 1;
    for (let i = 0; i < last; i++) {
      const along = (share) => width + (endWidth - width) * share;
      pieces.push({
        from: points[i], to: points[i + 1], width: along(i / last), endWidth: along((i + 1) / last),
        branch, isSplit, at: start + ((end - start) * i) / last,
      });
    }
  }

  draw(path, thick, thick * 0.62, 0, false, 0, 1);
  const down = to.clone().sub(from).normalize();
  function grow(root, reach, width, branch, isSplit, at) {
    const aside = new THREE.Vector3(between(-1, 1), between(-0.4, 0.2), between(-1, 1)).normalize();
    const tip = root.clone().addScaledVector(aside.addScaledVector(down, 0.8).normalize(), reach);
    const points = jag(root, tip, 0.25, 2);
    draw(points, width, width * 0.15, branch, isSplit, at, Math.min(1, at + reach / length));
    return points;
  }
  for (let branch = 1; branch <= branches; branch++) {
    // Most of them low, where she sees them
    const root = Math.ceil((path.length - 3) * (1 - Math.random() ** 1.7 * 0.8));
    const at = root / (path.length - 1);
    const reach = length * between(0.1, 0.24);
    const points = grow(path[root], reach, thick * between(0.4, 0.6), branch, false, at);
    if (Math.random() < 0.6) grow(points[2], reach * 0.45, thick * 0.25, branch, true, at);
  }
  return { pieces, branches };
}

const VERTEX = `
  attribute vec4 from; // and the width there
  attribute vec4 to;
  attribute vec2 time; // when it begins and ends
  uniform float clock;
  uniform float share;
  void main() {
    if (clock < time.x || clock >= time.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec4 a = viewMatrix * vec4(from.xyz, 1.0);
    vec4 b = viewMatrix * vec4(to.xyz, 1.0);
    vec4 here = position.y < 0.5 ? a : b;
    // Far away it stays thick enough to be seen
    float width = max((position.y < 0.5 ? from.w : to.w) * max(0.2, -here.z * 0.006), -here.z * 0.0016) * share;
    vec3 way = normalize(b.xyz - a.xyz);
    vec3 side = normalize(cross(way, here.xyz) + 1e-5);
    here.xyz += side * position.x * width + way * (position.y - 0.5) * width; // a little longer, to close the corners
    gl_Position = projectionMatrix * here;
  }`;

export function createLightning(scene) {
  const clock = { value: 0 };
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const lists = Object.fromEntries([['from', 4], ['to', 4], ['time', 2]].map(([name, size]) => {
    const list = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, list);
    return [name, list];
  }));
  geometry.instanceCount = LIMIT;
  // A blue edge, and over it a white middle
  const layers = [['#3f86ff', 1.2, 1], ['#ffffff', 1.55, 0.5]].map(([color, glow, share], order) => {
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, polygonOffset: order > 0, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      vertexShader: VERTEX,
      fragmentShader: `uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0);\n#include <colorspace_fragment>\n}`,
      uniforms: { clock, color: { value: new THREE.Color(color).multiplyScalar(glow) }, share: { value: share } },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 20 + order;
    scene.add(mesh);
    return mesh;
  });

  const drawn = new Array(LIMIT).fill(null);
  let next = 0;
  let last = -1;
  let isFirst = true;

  function write(piece, begin, end, shape) {
    const { from, to, time } = lists;
    from.setXYZW(next, ...piece.from, piece.width);
    to.setXYZW(next, ...piece.to, piece.endWidth);
    time.setXY(next, begin, end);
    for (const list of [from, to, time]) {
      list.addUpdateRange(next * list.itemSize, list.itemSize);
      list.needsUpdate = true;
    }
    drawn[next] = { ...piece, begin, end, shape };
    next = (next + 1) % LIMIT;
    last = Math.max(last, end);
  }

  return {
    // Draws a bolt that jumps to 2 or 3 shapes. look: see shapeBolt.
    strike(from, to, look) {
      const shapes = Math.random() < 0.5 ? 2 : 3;
      for (let shape = 0; shape < shapes; shape++) {
        const begin = clock.value + (shape * SHAPES_TIME) / shapes;
        const end = clock.value + ((shape + 1) * SHAPES_TIME) / shapes;
        const isLast = shape === shapes - 1;
        for (const piece of shapeBolt(from, to, look).pieces) write(piece, begin, isLast ? end + piece.at * BREAK_TIME : end, shape);
      }
    },
    shown: () => drawn.filter((piece) => piece && piece.begin <= clock.value && piece.end > clock.value),
    update(dt) {
      clock.value += dt;
      for (const mesh of layers) mesh.visible = isFirst || last > clock.value;
      isFirst = false;
    },
  };
}
