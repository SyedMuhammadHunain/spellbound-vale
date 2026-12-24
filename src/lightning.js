// Lightning: jagged bolts with branches. A bolt jumps to new shapes and then breaks up from the top.
// Where it hits the ground it leaves a black, branched mark.
import * as THREE from 'three';
import { groundHeight, isUnderwater } from './ground.js';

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
      const aside = new THREE.Vector3(between(-1, 1), between(-0.3, 0.3), between(-1, 1)).multiplyScalar(last.distanceTo(point) * crooked * (i === 0 ? 0.5 : 1));
      return [last.clone().lerp(point, between(0.35, 0.65)).add(aside), point];
    });
  }
  return points;
}

// The pieces of one bolt: { from, to, width, endWidth, branch, isSplit, at }. at goes from 0 (top) to 1 (target).
// branch is 0 for the main bolt. thick is 1 for a bolt from the sky.
export function shapeBolt(from, to, { thick = 1, branches = Math.floor(between(5, 10)), isFlat = false } = {}) {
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
  if (isFlat) for (const piece of pieces) piece.from.y = piece.to.y = from.y;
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
    float width = max((position.y < 0.5 ? from.w : to.w) * max(0.2, -here.z * 0.006), -here.z * 0.0022) * share;
    width = min(width, 0.012 * here.z * here.z); // one that passes close by her eyes does not blind her
    vec3 way = normalize(b.xyz - a.xyz);
    vec3 side = normalize(cross(way, here.xyz) + 1e-5);
    here.xyz += side * position.x * width + way * (position.y - 0.5) * width; // a little longer, to close the corners
    gl_Position = projectionMatrix * here;
  }`;

// A list of pieces for the graphics card, each a flat strip between two places.
function createPieces(limit) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const lists = Object.fromEntries([['from', 4], ['to', 4], ['time', 2]].map(([name, size]) => {
    const list = new THREE.InstancedBufferAttribute(new Float32Array(limit * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, list);
    return [name, list];
  }));
  geometry.instanceCount = limit;
  const { from, to, time } = lists;
  const upload = (list, n) => {
    list.addUpdateRange(n * list.itemSize, list.itemSize);
    list.needsUpdate = true;
  };
  return {
    geometry,
    write(n, piece, begin, end) {
      from.setXYZW(n, ...piece.from, piece.width);
      to.setXYZW(n, ...piece.to, piece.endWidth);
      time.setXY(n, begin, end);
      for (const list of [from, to, time]) upload(list, n);
    },
    hide(n) {
      time.setXY(n, 0, 0);
      upload(time, n);
    },
  };
}

export function createLightning(scene) {
  const clock = { value: 0 };
  const strips = createPieces(LIMIT);
  // A blue edge, and over it a white middle
  const layers = [['#3f86ff', 1.2, 1], ['#ffffff', 1.55, 0.5]].map(([color, glow, share], order) => {
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, polygonOffset: order > 0, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      vertexShader: VERTEX,
      fragmentShader: `uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0);\n#include <colorspace_fragment>\n}`,
      uniforms: { clock, color: { value: new THREE.Color(color).multiplyScalar(glow) }, share: { value: share } },
    });
    const mesh = new THREE.Mesh(strips.geometry, material);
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
    strips.write(next, piece, begin, end);
    drawn[next] = { ...piece, begin, end, shape };
    next = (next + 1) % LIMIT;
    last = Math.max(last, end);
  }

  return {
    // Draws a bolt that jumps to 2 or 3 shapes. look: see shapeBolt; with holds it keeps one shape for so many seconds.
    strike(from, to, look = {}) {
      if (look.holds) {
        for (const piece of shapeBolt(from, to, look).pieces) write(piece, clock.value + piece.at * look.holds * 0.6, clock.value + look.holds, 0);
        return;
      }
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

const MARKS = 40;
const MARK_PIECES = 110; // for one mark, at most
const STEP = 0.4; // metres; short enough to follow the land
const LIFT = 0.05; // above the ground

const onGround = ({ x, z }) => new THREE.Vector3(x, groundHeight(x, z) + LIFT, z);

// The black branches around a hit: like a small bolt that lies on the land.
function shapeMark(point) {
  const pieces = [];
  function draw(points, width, branch) {
    const places = points.slice(1).flatMap((point, i) => {
      const steps = Math.ceil(points[i].distanceTo(point) / STEP / 0.9);
      return Array.from({ length: steps }, (_, n) => onGround(points[i].clone().lerp(point, (n + 1) / steps)));
    });
    places.unshift(onGround(points[0]));
    const isWet = ({ x, y, z }) => isUnderwater(x, y - LIFT, z);
    if (isWet(places[0])) return;
    for (let i = 1; i < places.length; i++) {
      if (isWet(places[i])) return;
      const along = (n) => width * (1 - (n / (places.length - 1)) * 0.85);
      pieces.push({ from: places[i - 1], to: places[i], width: along(i - 1), endWidth: along(i), branch });
    }
  }
  const middle = point.clone().setY(0);
  if (isUnderwater(point.x, groundHeight(point.x, point.z), point.z)) return pieces;
  const arms = Math.floor(between(5, 9));
  const turn = Math.random() * 6.28;
  for (let arm = 0; arm < arms; arm++) {
    const angle = turn + ((arm + between(-0.3, 0.3)) / arms) * 6.28;
    const way = (by, length) => new THREE.Vector3(Math.cos(angle + by) * length, 0, Math.sin(angle + by) * length);
    const points = jag(middle, middle.clone().add(way(0, between(1.5, 2.3))), 0.16, 2).map((p) => p.setY(0));
    draw(points, 0.13, arm);
    if (arm % 2 === 0) draw(jag(points[2], points[2].clone().add(way(between(0.5, 1) * (Math.random() < 0.5 ? 1 : -1), 0.6)), 0.15, 1).map((p) => p.setY(0)), 0.07, arm);
  }
  return pieces.slice(0, MARK_PIECES);
}

export function createMarks(scene) {
  const clock = { value: 0 };
  const strips = createPieces(MARKS * MARK_PIECES);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40,
    uniforms: { clock },
    vertexShader: `
      attribute vec4 from; // and the width there
      attribute vec4 to;
      attribute vec2 time;
      uniform float clock;
      varying float age;
      void main() {
        age = clock - time.x;
        if (clock >= time.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 way = normalize(to.xyz - from.xyz);
        vec3 side = normalize(vec3(-way.z, 0.0, way.x));
        float width = position.y < 0.5 ? from.w : to.w;
        vec3 here = mix(from.xyz, to.xyz, position.y) + side * position.x * width + way * (position.y - 0.5) * width;
        gl_Position = projectionMatrix * viewMatrix * vec4(here, 1.0);
      }`,
    // It glows for a second, in flat steps, and then stays black
    fragmentShader: `
      varying float age;
      void main() {
        vec3 color = age < 0.35 ? vec3(1.6, 1.9, 2.2) : age < 0.7 ? vec3(0.25, 0.65, 1.9) : age < 1.0 ? vec3(0.06, 0.13, 0.4) : vec3(0.012, 0.01, 0.012);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(strips.geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  let marks = [];
  const free = Array.from({ length: MARKS }, (_, i) => i);
  let isFirst = true;

  function remove(mark) {
    for (let i = 0; i < mark.pieces.length; i++) strips.hide(mark.place * MARK_PIECES + i);
    free.push(mark.place);
    marks = marks.filter((other) => other !== mark);
  }

  return {
    list: () => marks,
    // Returns places along the mark, for the grass to burn there.
    add(point) {
      if (marks.length === MARKS) remove(marks[0]);
      const mark = { point: point.clone(), pieces: shapeMark(point), place: free.pop() };
      mark.pieces.forEach((piece, i) => strips.write(mark.place * MARK_PIECES + i, piece, clock.value, 1e9));
      marks.push(mark);
      return mark.pieces.map((piece) => piece.to);
    },
    heal(point, radius) {
      for (const mark of marks) if (Math.hypot(mark.point.x - point.x, mark.point.z - point.z) < radius) remove(mark);
    },
    update(dt) {
      clock.value += dt;
      mesh.visible = isFirst || marks.length > 0;
      isFirst = false;
    },
  };
}
