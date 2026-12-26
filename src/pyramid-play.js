// What one plays with in the pyramid: the mirrors and beams of the two light puzzles (light-puzzle.js) and the three
// traps (trap-rules.js). createPlay({ scene, pyramid, moonlight }):
//   play.update(dt, { feet, night }) → what happened: [{ what: 'solved', door } | { what: 'caught', back: Vector3, trap }]
//   play.turnNear(feet)   the key E: turns the mirror she stands at by one eighth. isNear(feet)
//   play.hear(point, radius, isBlast)   her magic strikes: wind and telekinesis turn a mirror too
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPuzzle, PUZZLES } from './light-puzzle.js';
import { PYRAMID, roomAt, roomOf } from './pyramid-plan.js';
import { createTraps, swing, WARNS } from './trap-rules.js';

const HIGH = 1.4; // metres of the beams over the floor
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);

const flat = (color) => new THREE.MeshBasicMaterial({ color });
const bright = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
const light = (opacity) => new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.72, 0.3), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });

// A shape painted in one colour, so that many can be joined and drawn as one
function tinted(geometry, color, x = 0, y = 0, z = 0) {
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry.translate(x, y, z);
}

// How far light runs from a place in a direction before the walls of its room
function reach(room) {
  return ([x, z], [dx, dz]) => {
    const along = (from, way, low, high) => (way > 1e-6 ? (high - 0.5 - from) / way : way < -1e-6 ? (low + 0.5 - from) / way : Infinity);
    return Math.max(0, Math.min(along(x, dx, room.x0, room.x1), along(z, dz, room.z0, room.z1)));
  };
}

export function createPlay({ scene, pyramid }) {
  const group = new THREE.Group();
  group.position.set(PYRAMID.x, pyramid.floor, PYRAMID.z);
  scene.add(group);
  const add = (geometry, material, x = 0, y = 0, z = 0, to = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    to.add(mesh);
    return mesh;
  };

  // ---- Mirrors, beams and the gold discs that are to be lit ----
  // What never moves by itself is joined, and what repeats is one instanced drawing: the tomb costs few draw calls.
  const [gold, bronze, back] = ['#e8aa3a', '#8a5826', '#2f9089'].map((c) => new THREE.Color(c));
  const shine = new THREE.Color(1.5, 1.2, 0.6);
  const painted = () => new THREE.MeshBasicMaterial({ vertexColors: true });
  const many = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const all = Object.values(PUZZLES);
  const stands = all.reduce((n, data) => n + data.mirrors.length, 0);
  const foot = many(mergeGeometries([
    tinted(new THREE.CylinderGeometry(0.34, 0.46, 0.18, 8), bronze, 0, 0.09, 0),
    tinted(new THREE.CylinderGeometry(0.06, 0.1, 1.0, 8), bronze, 0, 0.62, 0),
  ]), painted(), stands);
  const faces = many(mergeGeometries([
    tinted(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 24).rotateX(Math.PI / 2).rotateY(Math.PI / 2), shine),
    tinted(new THREE.TorusGeometry(0.38, 0.055, 8, 6).rotateY(Math.PI / 2), gold),
    tinted(new THREE.BoxGeometry(0.12, 0.26, 0.08), back, -0.09, -0.42, 0), // its back
  ]), painted(), stands);
  const receivers = all.flatMap((data) => data.receivers);
  const lamps = many(new THREE.SphereGeometry(0.3, 16, 12), flat('#ffffff'), receivers.length);
  const still = []; // all that is joined into one drawing
  receivers.forEach(({ at: [x, z] }, i) => {
    still.push(
      tinted(new THREE.CylinderGeometry(0.34, 0.5, 0.3, 6), bronze, x, 0.15, z),
      tinted(new THREE.CylinderGeometry(0.1, 0.16, 1.1, 6), gold, x, 0.7, z),
      tinted(new THREE.TorusGeometry(0.46, 0.06, 6, 6), gold, x, HIGH, z));
    lamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, HIGH, z));
    lamps.setColorAt(i, new THREE.Color(0.16, 0.09, 0.04));
  });
  const beamCore = bright(1.75, 1.3, 0.55);
  const rod = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0);
  const RODS = 64; // more stretches of light than the mirrors can ever make
  const cores = many(rod, beamCore, RODS);
  const glows = many(rod, light(0.16), RODS);
  let stand = 0;
  let lamp = 0;
  const puzzles = Object.entries(PUZZLES).map(([name, data]) => {
    const rules = createPuzzle(data, { room: reach(roomOf(name)) });
    const mirrors = data.mirrors.map(({ id, at: [x, z] }) => ({ id, x, z, n: stand++, turned: 0, isShown: true }));
    const discs = data.receivers.map(({ id }) => ({ id, n: lamp++ }));
    return { name, rules, mirrors, discs, wasSolved: false };
  });

  // ---- Traps ----
  const traps = createTraps();
  const sandDisc = new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 }, share: { value: 0 }, fast: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float clock; uniform float share; uniform float fast; varying vec2 at;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float n = noise(vec2(at.x * 9.0, at.y * 16.0 + noise(at * 5.0) * 3.0 - clock * (1.0 + fast * 7.0)));
        vec3 color = mix(vec3(0.3, 0.14, 0.05), vec3(1.0, 0.68, 0.3), smoothstep(0.3, 0.75, n));
        color += vec3(1.3, 0.8, 0.2) * step(0.95, max(abs(at.x - 0.5), abs(at.y - 0.5)) * 2.0) * (1.0 - fast);
        float edge = smoothstep(0.5, 0.4, max(abs(at.x - 0.5), abs(at.y - 0.5)));
        gl_FragColor = vec4(color, share * max(edge, 0.0));
      }`,
  });
  const [runs, jets, weight] = traps.traps;
  add(new THREE.PlaneGeometry(runs.x1 - runs.x0 + 0.2, runs.z1 - runs.z0).rotateX(-Math.PI / 2), sandDisc, (runs.x0 + runs.x1) / 2, 0.06, (runs.z0 + runs.z1) / 2);

  // Jets: round mouths with a golden ring in both walls, and streaks of sand between them
  const jetZ = (jets.z0 + jets.z1) / 2;
  const mouth = new THREE.Color('#1c0f0c');
  const rings = [];
  for (const x of [11.52, 16.48]) for (const y of [0.5, 1.3, 2.1]) {
    still.push(tinted(new THREE.CircleGeometry(0.15, 16).rotateY(x < 14 ? Math.PI / 2 : -Math.PI / 2), mouth, x, y, jetZ));
    rings.push(new THREE.TorusGeometry(0.17, 0.035, 6, 6).rotateY(Math.PI / 2).translate(x, y, jetZ));
  }
  const ring = flat('#a8762c');
  add(mergeGeometries(rings), ring);
  add(mergeGeometries(still), painted());
  const STREAKS = 260;
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#f0bd72' }), STREAKS);
  streaks.frustumCulled = false;
  group.add(streaks);

  // The weight: a great stone drum with bands of gold, on a chain
  const pendulum = new THREE.Group();
  const pivot = 5.6;
  const long = 4.3;
  pendulum.position.set(14, pivot, (weight.z0 + weight.z1) / 2);
  group.add(pendulum);
  const stone = new THREE.Color('#8d5f47');
  const jewel = new THREE.Color(0.5, 1.6, 1.3);
  add(mergeGeometries([
    tinted(new THREE.CylinderGeometry(0.07, 0.07, long, 6), bronze, 0, -long / 2, 0),
    tinted(new THREE.CylinderGeometry(1, 1, 0.9, 8).rotateX(Math.PI / 2), stone, 0, -long, 0),
    ...[-0.48, 0.48].flatMap((z) => [
      tinted(new THREE.TorusGeometry(0.75, 0.09, 6, 8), gold, 0, -long, z),
      tinted(new THREE.SphereGeometry(0.26, 12, 8).scale(0.7, 1.15, 0.4), jewel, 0, -long, z),
    ]),
  ]), painted(), 0, 0, 0, pendulum);
  const shade = add(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a0a14', transparent: true, depthWrite: false }), 14, 0.07, pendulum.position.z);

  const matrix = new THREE.Matrix4();
  const way = new THREE.Vector3();
  const to = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const nowhere = new THREE.Matrix4().makeScale(0, 0, 0);
  const round = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const color = new THREE.Color();
  let rods = 0;
  let clock = 0;
  let caughtBy = null;

  function drawPuzzle(puzzle) {
    const { rules, mirrors, discs } = puzzle;
    for (const own of mirrors) {
      own.turned = lerp(own.turned, -rules.turns[own.id] * (Math.PI / 4), 0.25);
      matrix.makeTranslation(own.x, 0, own.z);
      foot.setMatrixAt(own.n, own.isShown ? matrix : nowhere);
      matrix.makeRotationY(own.turned).setPosition(own.x, HIGH, own.z);
      faces.setMatrixAt(own.n, own.isShown ? matrix : nowhere);
    }
    for (const { id, n } of discs) lamps.setColorAt(n, rules.lit.has(id) ? color.setRGB(3, 2.2, 0.7) : color.setRGB(0.16, 0.09, 0.04));
    for (const path of rules.paths) for (let i = 0; i < path.length - 1 && rods < RODS; i++) {
      way.set(path[i][0], HIGH, path[i][1]);
      to.set(path[i + 1][0], HIGH, path[i + 1][1]).sub(way);
      const far = to.length();
      if (far <= 0.05) continue;
      round.setFromUnitVectors(UP, spot.copy(to).normalize());
      for (const [mesh, wide] of [[cores, 0.022], [glows, 0.075 + 0.01 * Math.sin(clock * 5 + i)]]) mesh.setMatrixAt(rods, matrix.compose(way, round, size.set(wide, far, wide)));
      rods++;
    }
  }

  function drawPuzzles(night) {
    rods = 0;
    for (const puzzle of puzzles) drawPuzzle(puzzle);
    cores.count = glows.count = rods;
    for (const mesh of [foot, faces, cores, glows]) mesh.instanceMatrix.needsUpdate = true;
    lamps.instanceColor.needsUpdate = true;
    beamCore.color.setRGB(...(night ? [0.9, 1.25, 1.9] : [1.75, 1.3, 0.55])); // at night it is moonlight
  }

  function drawTraps() {
    const [r, j, w] = traps.traps;
    const warning = (t) => (t.state === 'warning' ? t.share : 0);
    sandDisc.uniforms.clock.value = clock;
    sandDisc.uniforms.share.value = r.state === 'resting' ? 0 : r.state === 'warning' ? smoothstep(r.share, 0, 0.4) * 0.9 : 1 - smoothstep(r.share, 0.85, 1);
    sandDisc.uniforms.fast.value = r.state === 'acting' ? 1 : 0;
    const glint = warning(j) * (0.6 + 0.4 * Math.sin(clock * 22));
    ring.color.setRGB(0.4 + glint * 3, 0.18 + glint * 2, 0.02 + glint * 0.5);
    for (let i = 0; i < STREAKS; i++) {
      const isOn = j.state === 'acting' || (j.state === 'warning' && i < warning(j) * 40);
      if (!isOn) {
        streaks.setMatrixAt(i, nowhere);
        continue;
      }
      const side = i % 2 ? 1 : -1;
      const speed = j.state === 'acting' ? 2.6 : 0.5;
      const t = (i * 0.618 + clock * speed) % 1;
      const spread = t * 0.35;
      matrix.makeTranslation(14 + side * (2.45 - t * (j.state === 'acting' ? 3.2 : 0.5)),
        0.5 + (i % 3) * 0.8 + Math.sin(i * 7.1) * spread - (j.state === 'acting' ? t * t * 0.3 : t * t * 1.4), jetZ + Math.cos(i * 3.7) * spread * 1.6);
      streaks.setMatrixAt(i, matrix);
    }
    streaks.instanceMatrix.needsUpdate = true;
    // The weight hangs in one wall, trembles, and swings across
    const at = w.state === 'acting' ? swing(w.share, w.side) : -w.side;
    const x = at * 3.1;
    pendulum.rotation.z = Math.asin(clamp(x / long, -1, 1)) + warning(w) * Math.sin(clock * 40) * 0.015;
    shade.position.x = 14 + (w.state === 'warning' ? 0 : x);
    shade.scale.set(w.state === 'warning' ? 2.6 : 1.1, 1, 0.8);
    shade.material.opacity = w.state === 'warning' ? warning(w) * 0.6 : 0.45;
  }

  const local = (p) => [p.x - PYRAMID.x, p.z - PYRAMID.z];
  function puzzleAt(point) {
    const room = roomAt(point.x, point.z);
    return puzzles.find((p) => p.name === room?.id) ?? null;
  }

  return {
    group, puzzles, traps,
    // Seconds of the warning of every trap, for the hint on the screen
    warns: WARNS,
    update(dt, { feet = null, night = false, camera = null } = {}) {
      clock += dt;
      // A stand right before the camera, or between it and her, is not drawn: the beams tell where it is.
      for (const { mirrors } of puzzles) for (const own of mirrors) {
        const [mx, mz] = [PYRAMID.x + own.x, PYRAMID.z + own.z];
        own.isShown = !camera || !feet || Math.hypot(camera.x - mx, camera.z - mz) > Math.min(2.6, Math.hypot(camera.x - feet.x, camera.z - feet.z) - 0.4);
      }
      const happened = [];
      drawPuzzles(night);
      for (const puzzle of puzzles) {
        if (puzzle.rules.isSolved && !puzzle.wasSolved) {
          puzzle.wasSolved = true;
          pyramid.open(puzzle.rules.door);
          happened.push({ what: 'solved', door: puzzle.rules.door });
        }
      }
      const room = feet && pyramid.isInside(feet) ? roomAt(feet.x, feet.z)?.id : null;
      const at = room ? [...local(feet), feet.y - pyramid.floor] : null;
      for (const { trap, what, back } of traps.update(dt, at, (id) => id === room)) {
        if (what !== 'caught') continue;
        caughtBy = trap.id;
        happened.push({ what, trap: caughtBy, back: new THREE.Vector3(PYRAMID.x + back[0], pyramid.floor + 0.05, PYRAMID.z + back[1]) });
      }
      drawTraps();
      return happened;
    },
    isNear(feet) {
      const puzzle = puzzleAt(feet);
      return Boolean(puzzle?.rules.mirrorAt(local(feet)));
    },
    turnNear(feet) {
      const puzzle = puzzleAt(feet);
      const id = puzzle?.rules.mirrorAt(local(feet));
      if (id) puzzle.rules.turn(id);
      return Boolean(id);
    },
    hear(point, radius, isBlast) {
      const puzzle = puzzleAt(point);
      if (!puzzle || point.y > pyramid.floor + 3.5) return;
      const id = puzzle.rules.mirrorAt(local(point), Math.min(1.8, radius + 0.6));
      if (id && !isBlast) puzzle.rules.turn(id);
    },
    breakWall(name, id) { puzzles.find((p) => p.name === name).rules.breakWall(id); },
    dispose() {
      scene.remove(group);
      group.traverse((thing) => {
        thing.geometry?.dispose();
        thing.material?.dispose();
      });
    },
  };
}
