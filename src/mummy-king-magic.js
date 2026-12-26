// The king in the world: his body (mummy-king-shape.js) with his movements, and what is seen of his magic. Reads what
// the rules keep in b (mummy-king-boss.js) and draws it: sinking sand, the bandage, the ball of scarabs, the staffs of
// the statues, the sand storm with his long shadow, the eclipse with its patches of light, the column that lifts him out.
import * as THREE from 'three';
import { BANDAGE, PATCH, PILLAR, SHADOW, SINK } from './mummy-king-boss.js';
import { createKingShape } from './mummy-king-shape.js';

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const vec = () => new THREE.Vector3();

const NOISE = `
  float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float smoothNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y);
  }`;

const sheet = (body, { add = false, side = THREE.DoubleSide } = {}) => new THREE.ShaderMaterial({
  uniforms: { clock: { value: 0 }, share: { value: 1 } }, transparent: true, depthWrite: false, side,
  blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
  vertexShader: 'varying vec2 at; varying vec3 place; void main() { at = uv; place = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0); }',
  fragmentShader: `uniform float clock; uniform float share; varying vec2 at; varying vec3 place;${NOISE} void main() { ${body} }`,
});

// Sand that turns and sinks
const SINKING = `
  vec2 p = at - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
  if (r > 1.0) discard;
  float spiral = smoothNoise(vec2(a * 3.0 + r * 9.0 - clock * 3.2, r * 6.0 + clock * 1.6));
  vec3 color = mix(vec3(0.2, 0.09, 0.04), vec3(0.85, 0.55, 0.22), spiral * smoothstep(0.05, 0.9, r));
  color += vec3(1.6, 0.9, 0.2) * smoothstep(0.06, 0.0, abs(r - 0.92));
  gl_FragColor = vec4(color, share * smoothstep(1.0, 0.9, r) * 0.94);`;
// A wall of blown sand
const STORM = `
  float n = smoothNoise(vec2(at.x * 46.0 - clock * 2.6, at.y * 7.0 - clock * 0.5)) * 0.6 + smoothNoise(vec2(at.x * 120.0 - clock * 5.0, at.y * 24.0)) * 0.4;
  float thick = smoothstep(1.0, 0.25, at.y) * (0.35 + 0.65 * smoothstep(0.3, 0.75, n));
  gl_FragColor = vec4(mix(vec3(0.42, 0.22, 0.1), vec3(0.95, 0.66, 0.33), n), thick * share * 0.82);`;
const PATCHLIGHT = `
  float r = length(at - 0.5) * 2.0;
  float ring = smoothstep(0.07, 0.0, abs(r - 0.93));
  float glow = smoothstep(1.0, 0.2, r) * (0.55 + 0.12 * sin(clock * 6.0));
  gl_FragColor = vec4(vec3(1.0, 0.78, 0.35) * (glow + ring * 1.8) * share, 1.0);`;
const COLUMN = `
  float a = smoothNoise(vec2(at.x * 24.0 + at.y * 6.0 - clock * 6.0, at.y * 9.0 - clock * 7.0));
  float there = smoothstep(0.32, 0.6, a) * smoothstep(1.0, 0.7, at.y) * share;
  gl_FragColor = vec4(mix(vec3(0.5, 0.27, 0.11), vec3(1.6, 1.0, 0.42), a * a), there * 0.95);`;
const SHADE = `
  vec2 p = at - 0.5; float r = length(p) * 2.0;
  gl_FragColor = vec4(0.05, 0.02, 0.06, smoothstep(1.0, 0.45, r) * share * 0.85);`;
const BEAM = `
  float there = smoothstep(0.5, 0.0, abs(at.x - 0.5)) * share;
  gl_FragColor = vec4(vec3(1.6, 1.0, 0.3) * there, 1.0);`;

export function createKing(scene, file) {
  const body = createKingShape(scene, file);
  const group = new THREE.Group();
  scene.add(group);
  const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const made = (geometry, material, count = 1) => Array.from({ length: count }, () => {
    const mesh = new THREE.Mesh(geometry, material.clone());
    mesh.visible = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const sinks = made(disc, sheet(SINKING), 9);
  const patches = made(disc, sheet(PATCHLIGHT, { add: true }), PATCH.count);
  const [storm] = made(new THREE.CylinderGeometry(1, 1.06, 1, 72, 1, true).translate(0, 0.5, 0), sheet(STORM));
  const [dark] = made(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), sheet('gl_FragColor = vec4(0.04, 0.015, 0.09, share);'));
  const [shadow] = made(disc, sheet(SHADE));
  const [column] = made(new THREE.CylinderGeometry(1.5, 2.6, 1, 32, 8, true).translate(0, 0.5, 0), sheet(COLUMN));
  const beams = made(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), sheet(BEAM, { add: true }), 6);
  // The bandage: a long strip that waves, rebuilt each picture
  const STRIP = 28;
  const strip = new THREE.BufferGeometry();
  const stripAt = new Float32Array(STRIP * 6);
  strip.setAttribute('position', new THREE.BufferAttribute(stripAt, 3).setUsage(THREE.DynamicDrawUsage));
  strip.setIndex(Array.from({ length: STRIP - 1 }, (_, i) => [i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3]).flat());
  strip.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: STRIP }, (_, i) => [i / (STRIP - 1), 0, i / (STRIP - 1), 1]).flat(), 2));
  // Woven linen with frayed edges. Near the camera it fades: wound round her it would else fill a third of the picture.
  const bandage = new THREE.Mesh(strip, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 at; varying float away; void main() { at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); away = length(seen.xyz); gl_Position = projectionMatrix * seen; }',
    fragmentShader: `varying vec2 at; varying float away;
      void main() {
        float wrap = fract(at.x * 26.0 + at.y * 0.8);
        float thread = 0.5 + 0.5 * sin(at.y * 44.0) * sin(at.x * 900.0);
        vec3 linen = mix(vec3(0.55, 0.42, 0.24), vec3(0.93, 0.83, 0.6), smoothstep(0.0, 0.35, wrap)) * (0.86 + 0.14 * thread);
        float edge = 0.5 - abs(at.y - 0.5);
        if (edge < 0.07 * (0.5 + 0.5 * sin(at.x * 310.0))) discard;
        linen = mix(linen * 0.6, linen, smoothstep(0.04, 0.2, edge));
        gl_FragColor = vec4(linen, smoothstep(1.0, 3.2, away));
        #include <colorspace_fragment>
      }`,
  }));
  bandage.frustumCulled = false;
  group.add(bandage);
  // Two mirrors of the court
  const mirrorShape = () => {
    const own = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.3, 1.2, 8).translate(0, 0.6, 0), new THREE.MeshBasicMaterial({ color: '#8a5a22' }));
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe6a0' }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.09, 6, 6).rotateZ(Math.PI / 6), new THREE.MeshBasicMaterial({ color: '#d7962c' }));
    face.position.y = rim.position.y = 1.7;
    own.add(stand, face, rim);
    own.visible = false;
    group.add(own);
    return own;
  };
  const mirrors = [mirrorShape(), mirrorShape()];

  let clock = 0;
  let clipTime = 0;
  let clip = 'sit';
  let stormShare = 0;
  let darkShare = 0;
  const at = vec();
  const way = vec();
  const side = vec();
  const swarm = { at: vec(), wide: 1, high: 0 };

  const show = (mesh, share) => {
    mesh.visible = share > 0.01;
    mesh.material.uniforms.clock.value = clock;
    mesh.material.uniforms.share.value = share;
  };
  // A bar of light from a to b, turned towards nobody: two crossed sheets would cost more than it is worth
  function beam(mesh, from, to, wide, share) {
    show(mesh, share);
    way.subVectors(to, from);
    mesh.position.copy(from);
    mesh.scale.set(wide, way.length(), 1);
    mesh.quaternion.setFromUnitVectors(side.set(0, 1, 0), way.normalize());
  }

  // Which movement of the body goes with what he does: [clip, loops]
  function movement(b) {
    if (king.entrance !== null && b.state === 'waiting') return king.entrance < 3 ? ['sit', true] : king.entrance < 4.6 ? ['rise', false] : king.entrance < 7 ? ['idle', true] : ['raise', false];
    if (b.state === 'waiting') return ['sit', true];
    if (b.state === 'dead') return ['death', false];
    if (b.state === 'changing') return ['raise', false];
    if (b.state === 'stunned' || b.state === 'frozen') return ['hitChest', false];
    if (b.state === 'calm') return ['guard', true];
    if (b.state === 'announcing') return [{ bandage: 'raise', sink: 'cast', scarabs: 'guard', statues: 'raise', hidden: 'idle', eclipse: 'raise' }[b.attack] ?? 'raise', false];
    if (b.state === 'attacking') return [{ bandage: 'shoot', hidden: 'attack', scarabs: 'cast', statues: 'attack' }[b.attack] ?? 'cast', false];
    return [b.velocity.lengthSq() > 0.5 ? 'walk' : 'idle', true];
  }

  function drawSand(b) {
    let n = 0;
    for (const spot of b.data.sinks ?? []) {
      const mesh = sinks[n++];
      mesh.position.set(spot.x, spot.y + 0.07, spot.z);
      mesh.scale.setScalar(SINK.r);
      show(mesh, b.announce);
    }
    for (const hazard of b.hazards ?? []) {
      if (hazard.kind !== 'sink' || n >= sinks.length) continue;
      const mesh = sinks[n++];
      mesh.position.set(hazard.at.x, hazard.at.y + 0.07, hazard.at.z);
      mesh.scale.setScalar(SINK.r);
      show(mesh, 1);
    }
    for (; n < sinks.length; n++) sinks[n].visible = false;
  }

  function drawBandage(b) {
    const held = b.hazards?.find((h) => h.kind === 'held');
    const line = b.data.line;
    bandage.visible = Boolean(held || (line && b.state === 'attacking'));
    if (!bandage.visible) return;
    const from = body.jointAt('hand_l', at);
    const to = held ? way.copy(held.at).setY(held.at.y + 0.9) : way.set(line.from.x - Math.sin(line.facing) * line.tip, line.from.y + 1, line.from.z - Math.cos(line.facing) * line.tip);
    side.set(to.z - from.z, 0, from.x - to.x).normalize();
    for (let i = 0; i < STRIP; i++) {
      // Held, its end winds round her
      const t = i / (STRIP - 1);
      let [x, y, z] = [lerp(from.x, to.x, t), lerp(from.y, to.y, t) + Math.sin(t * 9 - clock * 9) * 0.18 * Math.sin(t * Math.PI), lerp(from.z, to.z, t)];
      let high = BANDAGE.half * 0.22;
      if (held && t > 0.6) {
        const turn = (t - 0.6) * 42;
        const share = smoothstep(t, 0.6, 0.7);
        x = lerp(x, held.at.x + Math.cos(turn) * 0.42, share);
        z = lerp(z, held.at.z + Math.sin(turn) * 0.42, share);
        y = lerp(y, held.at.y + 0.35 + (t - 0.6) * 2.4, share);
        high = 0.09;
      }
      stripAt.set([x, y - high, z, x, y + high, z], i * 6);
    }
    strip.attributes.position.needsUpdate = true;
  }

  const king = {
    get pieces() { return body.pieces; },
    get parts() { return body.parts; },
    body,
    entrance: null, // seconds of his entrance
    breakOff: (name, velocity, spread) => body.breakOff(name, velocity, spread),
    jointAt: (name, out) => body.jointAt(name === 'middle' ? 'spine_02' : name, out),
    set isVisible(value) {
      body.isVisible = value;
      group.visible = value;
    },
    get isVisible() { return group.visible; },

    update(dt, b) {
      clock += dt;
      const [next, loops] = movement(b);
      if (next !== clip) [clip, clipTime] = [next, 0];
      clipTime += b.state === 'frozen' ? 0 : dt;
      const isDead = b.state === 'dead';
      const sinks_ = isDead ? (b.ending?.share ?? 0) : 0;
      const isHiding = b.attack === 'hidden' && ['announcing', 'attacking'].includes(b.state) && !b.data.shadow?.hasStruck && !(b.data.clear > 0);
      const lift = b.state === 'changing' ? Math.sin(clamp(b.share, 0, 1) * Math.PI) * 1.5 : b.form > 1 && !isDead ? 0.35 + Math.sin(clock * 1.3) * 0.12 : 0;
      at.copy(b.at);
      at.y += (b.up ?? 0) + lift - smoothstep(sinks_, 0.25, 1) * 5.2;
      const ball = b.data.ball && !b.data.ball.isScattered ? b.data.ball : null;
      if (ball) {
        swarm.at.copy(ball.at);
        swarm.wide = b.state === 'announcing' ? lerp(1.75, 0.55, b.announce) : 0.65;
        swarm.high = 0;
      }
      body.isVisible = !isHiding && group.visible;
      const entrance = b.state === 'waiting' ? king.entrance : null;
      body.update(dt, {
        at, facing: b.facing + (b.data.spins > 0 ? b.data.spins * 16 : 0), floor: b.floorAt(at.x, at.z), clip, time: clipTime, loops,
        eyes: entrance !== null ? smoothstep(entrance, 1, 2) : b.state === 'waiting' ? 0 : 1 - smoothstep(sinks_, 0.5, 0.9),
        sandy: smoothstep(sinks_, 0.3, 0.9), frozen: b.state === 'frozen' ? 0.8 : 0,
        swarm: ball ? swarm : null, scarabs: isDead ? 1 - sinks_ : 1,
        staff: b.state === 'announcing' && b.attack === 'sink' ? Math.sin(b.announce * Math.PI) * 0.5 : 0,
      });

      drawSand(b);
      drawBandage(b);
      // The statues point their staffs
      let n = 0;
      for (const own of b.data.statues ?? []) {
        if (own.isStopped) continue;
        const share = b.state === 'announcing' ? b.announce : 1;
        beam(beams[n++], at.copy(own.from).setY(own.from.y + 5.4), side.copy(own.at), 0.1 + share * 0.14, share * 0.8);
        if (own.hasStruck) beam(beams[n++], at.copy(own.at), side.copy(own.at).setY(own.at.y + 11), PILLAR.r * 1.3, 1 - b.share);
      }
      for (; n < beams.length; n++) beams[n].visible = false;

      // The storm of the second form; wind tears it open
      const arena = b.arena.middle;
      stormShare += (((b.form > 1 || (b.state === 'changing' && b.share > 0.5)) && !isDead ? (b.data.clear > 0 ? 0.2 : 1) : 0) - stormShare) * Math.min(1, dt * 1.5);
      storm.position.set(arena.x, b.floorAt(arena.x, arena.z) - 0.5, arena.z);
      storm.scale.set(b.arena.radius + 2, 13, b.arena.radius + 2);
      show(storm, stormShare);
      // The long shadow from where he comes
      const hunted = b.data.shadow;
      if (hunted && !hunted.hasStruck) {
        way.subVectors(hunted.at, hunted.from).setY(0);
        const long = way.length() / 2 + SHADOW.r * 0.6;
        shadow.position.copy(hunted.from).add(hunted.at).multiplyScalar(0.5).setY(hunted.at.y + 0.09);
        shadow.rotation.y = Math.atan2(way.x, way.z);
        shadow.scale.set(1.5, 1, long + 1);
        show(shadow, b.state === 'announcing' ? smoothstep(b.announce, 0, 0.35) : 1);
      } else shadow.visible = false;
      // The eclipse
      const isDark = Boolean(b.data.lights);
      darkShare += ((isDark ? (b.state === 'announcing' ? b.announce : 1) * 0.72 : 0) - darkShare) * Math.min(1, dt * 7);
      dark.position.copy(storm.position);
      dark.scale.setScalar(b.arena.radius + 1.5);
      show(dark, darkShare);
      dark.renderOrder = 2;
      patches.forEach((mesh, i) => {
        const spot = b.data.lights?.[i];
        if (!spot) return void (mesh.visible = false);
        mesh.renderOrder = 3;
        mesh.position.set(spot.x, spot.y + 0.1, spot.z);
        mesh.scale.setScalar(PATCH.r);
        show(mesh, 1);
      });
      mirrors.forEach((own, i) => {
        const mirror = b.data.mirrors?.[i];
        own.visible = Boolean(mirror);
        if (!mirror) return;
        own.position.copy(mirror.at);
        own.rotation.y = mirror.isTurned ? Math.atan2(b.at.x - mirror.at.x, b.at.z - mirror.at.z) : clock * 0.3 + i * 2;
        if (mirror.isTurned) beam(beams[4 + i], at.copy(mirror.at).setY(mirror.at.y + 1.7), side.copy(b.at).setY(b.at.y + 5.2), 0.22, 0.9);
      });
      // The column of sand that lifts them out
      if (b.state === 'changing') {
        column.position.set(b.at.x, b.floorAt(b.at.x, b.at.z), b.at.z);
        column.scale.set(1, 12, 1);
        column.rotation.y = clock * 4;
        show(column, Math.sin(clamp(b.share, 0, 1) * Math.PI));
      } else column.visible = false;
    },

    dispose() {
      body.dispose();
      scene.remove(group);
      group.traverse((thing) => {
        thing.geometry?.dispose();
        thing.material?.dispose();
      });
    },
  };
  return king;
}
