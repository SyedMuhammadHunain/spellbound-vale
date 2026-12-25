// Vorrak's magic and what flies off him: the fire of his breath, lightning that falls into rings, the crystals of
// his ice, smoke and stone where he crashes, chips of scale, and the burst of scales and light at his end.
// Four drawings, all made ready at once: glowing puffs, smoke, flakes and crystals, and the bolts.
import * as THREE from 'three';
import { breathWay, CHANGE, mouthOf } from './dragons-boss.js';

const PUFFS = 700;
const SMOKE = 260;
const FLAKES = 1400;
const SHARDS = 10;
const BOLT_STEPS = 14;
const BOLT_HIGH = 34;
const BOLTS = 6;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const spread = (size) => (Math.random() - 0.5) * 2 * size;

// Soft round sheets that always face the eye
function createPuffs(count, blending, soft) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = new THREE.PlaneGeometry(1, 1).index;
  geometry.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const paint = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('at', at);
  geometry.setAttribute('paint', paint);
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending,
    vertexShader: `
      attribute vec4 at;
      attribute vec4 paint;
      varying vec2 spot;
      varying vec4 vPaint;
      void main() {
        spot = position.xy * 2.0;
        vPaint = paint;
        vec4 seen = viewMatrix * vec4(at.xyz, 1.0);
        seen.xy += position.xy * at.w;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec2 spot;
      varying vec4 vPaint;
      void main() {
        float d = length(spot) + 0.12 * sin(atan(spot.y, spot.x) * 5.0 + vPaint.r * 9.0);
        float a = smoothstep(1.0, ${soft.toFixed(2)}, d) * vPaint.a;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vPaint.rgb, a);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const list = [];

  return {
    mesh,
    list,
    // o: { place, velocity, size, grows, life, color, alpha, drag, fall }
    add(o) {
      if (list.length >= count) list.shift();
      list.push({ age: 0, grows: 0, drag: 0.5, fall: 0, alpha: 1, ...o, place: o.place.clone(), velocity: o.velocity.clone(), color: new THREE.Color(o.color) });
    },
    update(dt) {
      let n = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list.splice(i, 1);
          continue;
        }
        p.velocity.multiplyScalar(Math.exp(-dt * p.drag));
        p.velocity.y -= p.fall * dt;
        p.place.addScaledVector(p.velocity, dt);
        const share = p.age / p.life;
        at.setXYZW(n, p.place.x, p.place.y, p.place.z, p.size + p.grows * share);
        paint.setXYZW(n, p.color.r, p.color.g, p.color.b, p.alpha * (1 - share) ** 0.7);
        n++;
      }
      geometry.instanceCount = n;
      mesh.visible = n > 0;
      at.needsUpdate = paint.needsUpdate = true;
    },
  };
}

// Small pointed pieces that turn as they fly: scales and crystals
function createFlakes(count) {
  const shape = new THREE.OctahedronGeometry(0.5).scale(0.6, 0.18, 1);
  const material = new THREE.MeshBasicMaterial({ toneMapped: false });
  const mesh = new THREE.InstancedMesh(shape, material, count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.setColorAt(0, new THREE.Color());
  const list = [];
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const size = V();
  return {
    mesh,
    list,
    add(o) {
      if (list.length >= count) list.shift();
      list.push({ age: 0, fall: 8, drag: 0.6, turn: V(spread(3), spread(3), spread(3)), spin: V(spread(6), spread(6), spread(6)), ...o, place: o.place.clone(), velocity: o.velocity.clone(), color: new THREE.Color(o.color) });
    },
    // still: flakes that are placed anew each time, such as the ice crystals
    update(dt, still = []) {
      let n = 0;
      const put = (p, much) => {
        euler.set(p.turn.x, p.turn.y, p.turn.z);
        mesh.setMatrixAt(n, matrix.compose(p.place, turn.setFromEuler(euler), size.setScalar(much)));
        mesh.setColorAt(n, p.color);
        n++;
      };
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list.splice(i, 1);
          continue;
        }
        p.velocity.multiplyScalar(Math.exp(-dt * p.drag));
        p.velocity.y -= p.fall * dt;
        p.place.addScaledVector(p.velocity, dt);
        p.turn.addScaledVector(p.spin, dt);
        if (n < count) put(p, p.size * Math.min(1, (p.life - p.age) * 2));
      }
      for (const p of still) if (n < count) put(p, p.size);
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}

// Jagged ribbons from the sky, made anew in each picture while they strike
function createBolts() {
  const geometry = new THREE.BufferGeometry();
  const places = new Float32Array(BOLTS * BOLT_STEPS * 2 * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage));
  const index = [];
  for (let b = 0; b < BOLTS; b++) for (let i = 0; i < BOLT_STEPS - 1; i++) {
    const a = (b * BOLT_STEPS + i) * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.36, 0.26, 0.92), transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    // spots: where they strike; eye is not needed: each is two crossed by its twist
    show(spots, strength) {
      mesh.visible = strength > 0.02;
      if (!mesh.visible) return;
      mesh.material.opacity = strength;
      geometry.setDrawRange(0, spots.length * (BOLT_STEPS - 1) * 6);
      spots.forEach((spot, b) => {
        for (let i = 0; i < BOLT_STEPS; i++) {
          const k = i / (BOLT_STEPS - 1);
          const loose = Math.sin(k * Math.PI) * 1.2;
          const [x, y, z] = [spot.x + spread(loose), spot.y + k * BOLT_HIGH, spot.z + spread(loose)];
          const wide = 0.04 + (1 - k) * 0.05;
          const turn = i * 1.9;
          places.set([x - Math.cos(turn) * wide, y, z - Math.sin(turn) * wide, x + Math.cos(turn) * wide, y, z + Math.sin(turn) * wide], (b * BOLT_STEPS + i) * 6);
        }
      });
      geometry.attributes.position.needsUpdate = true;
    },
  };
}

export function createVorrakMagic(scene) {
  // not added to the light behind: against the bright sky that would only be white
  const fire = createPuffs(PUFFS, THREE.NormalBlending, 0.15);
  const smoke = createPuffs(SMOKE, THREE.NormalBlending, 0.55);
  const flakes = createFlakes(FLAKES);
  const bolts = createBolts();
  scene.add(smoke.mesh, fire.mesh, flakes.mesh, bolts.mesh);
  const crystals = Array.from({ length: SHARDS }, () => ({ place: V(), turn: V(), size: 1.7, color: new THREE.Color(0.9, 2, 2.8) }));
  const [mouth, way, place] = [V(), V(), V()];
  let crashed = false;
  let burst = false;
  let struck = 0; // seconds since the bolts fell
  let wasRings = false;
  let owed = 0;
  let clock = 0;

  function breathe(dt, b, shape) {
    shape.jointAt('jaw', mouth).add(way.copy(b.at).sub(mouth).setY(0).multiplyScalar(-0.12));
    mouthOf(b, place);
    breathWay(b, b.share, way);
    // from where his mouth really is towards the line that was shown
    const to = place.addScaledVector(way, 34).sub(mouth).normalize();
    for (owed += dt * 190; owed >= 1; owed--) {
      const speed = 34 + spread(6);
      const hot = Math.random();
      fire.add({ place: mouth, velocity: V(to.x + spread(0.06), to.y + spread(0.05), to.z + spread(0.06)).multiplyScalar(speed), size: 0.7, grows: 3.6, life: 0.9, drag: 0.35,
        color: hot < 0.18 ? '#ffc040' : hot < 0.65 ? '#ee5206' : '#981410', alpha: 0.7 });
    }
  }

  function crash(at) {
    for (let i = 0; i < 55; i++) {
      const angle = Math.random() * Math.PI * 2;
      const out = 9 + Math.random() * 18; // it rolls away from him, so that he is seen
      smoke.add({ place: V(at.x + Math.cos(angle) * 3, at.y + 0.6 + Math.random() * 2, at.z + Math.sin(angle) * 3), velocity: V(Math.cos(angle) * out, spread(1.5) + 2, Math.sin(angle) * out), size: 2, grows: 3.5, life: 1.4 + Math.random() * 1.2, drag: 1.6,
        color: Math.random() < 0.5 ? '#b8ab9a' : '#8e8793', alpha: 0.6 });
    }
    for (let i = 0; i < 160; i++) {
      const angle = Math.random() * Math.PI * 2;
      flakes.add({ place: V(at.x + Math.cos(angle) * spread(5), at.y + 0.4, at.z + Math.sin(angle) * spread(5)), velocity: V(Math.cos(angle) * (3 + Math.random() * 11), 5 + Math.random() * 11, Math.sin(angle) * (3 + Math.random() * 11)), size: 0.3 + Math.random() * 0.8, life: 2.5, fall: 16,
        color: Math.random() < 0.7 ? '#6d665f' : '#2a3768' });
    }
  }

  // Pieces rain off him while he falls
  function rain(dt, b) {
    for (owed += dt * 70; owed >= 1; owed--) {
      place.set(b.at.x + spread(5), b.at.y + spread(3), b.at.z + spread(5));
      const lit = Math.random() < 0.25;
      flakes.add({ place, velocity: V(spread(5), spread(4) + 1, spread(5)), size: 0.3 + Math.random() * 0.7, life: 2, fall: 9, color: lit ? new THREE.Color(0.5, 1.6, 3) : '#1d2a58' });
      if (Math.random() < 0.4) smoke.add({ place, velocity: V(spread(1), 1, spread(1)), size: 1.4, grows: 3, life: 1.3, color: '#3a3558', alpha: 0.55 });
      if (lit) fire.add({ place, velocity: V(spread(2), spread(2), spread(2)), size: 0.8, grows: 1, life: 0.6, color: '#2b8cff', alpha: 0.8 });
    }
  }

  // His end: thousands of scales and light
  function end(b) {
    for (let i = 0; i < FLAKES; i++) {
      const way3 = V(spread(1), spread(0.7), spread(1)).normalize();
      const gold = Math.random();
      flakes.add({ place: place.set(b.at.x + way3.x * spread(7), b.at.y + 3 + way3.y * spread(4), b.at.z + way3.z * spread(7)), velocity: way3.multiplyScalar(5 + Math.random() * 17).setY(way3.y + 4), size: 0.25 + Math.random() * 0.7,
        life: 3 + Math.random() * 3, fall: 1.2, drag: 0.9, color: gold < 0.4 ? new THREE.Color(2.6, 1.9, 0.6) : gold < 0.7 ? new THREE.Color(0.7, 1.7, 2.8) : '#31468c' });
    }
    for (let i = 0; i < 220; i++) {
      const way3 = V(spread(1), spread(1), spread(1)).normalize();
      fire.add({ place: place.set(b.at.x, b.at.y + 3, b.at.z), velocity: way3.multiplyScalar(3 + Math.random() * 14), size: 0.8, grows: 2, life: 1.5 + Math.random() * 2.5, drag: 1.2,
        color: i % 3 ? '#8fd8ff' : '#ffd97a', alpha: 0.5 });
    }
  }

  return {
    meshes: [smoke.mesh, fire.mesh, flakes.mesh, bolts.mesh],
    update(dt, b, shape) {
      clock += dt;
      if (b.state === 'attacking' && b.attack === 'breath') breathe(dt, b, shape);
      else if (b.state === 'announcing' && b.attack === 'breath') { // the fire gathers in his throat
        shape.jointAt('jaw', mouth);
        if (Math.random() < dt * 40) {
          const from = place.set(mouth.x + spread(3), mouth.y + spread(3), mouth.z + spread(3));
          fire.add({ place: from, velocity: way.subVectors(mouth, from).multiplyScalar(2.5), size: 0.45, life: 0.4, drag: 0, color: '#ffa63a' });
        }
      }
      const falling = b.state === 'changing' && b.age >= CHANGE.breaks && b.age < CHANGE.crashes;
      if (falling) rain(dt, b);
      if (b.state === 'changing' && b.age >= CHANGE.crashes && !crashed) {
        crashed = true;
        crash(b.data.fall?.land ?? b.at);
      }
      if (b.state === 'changing' && b.age >= CHANGE.crashes && b.age < CHANGE.long && Math.random() < dt * 14) {
        smoke.add({ place: place.set(b.at.x + spread(6), b.at.y + 0.5, b.at.z + spread(6)), velocity: V(spread(1), 2.5, spread(1)), size: 2, grows: 4, life: 2.5, color: '#4c4658', alpha: 0.5 });
      }
      // after the crash the stump of his wing smoulders with light
      if (b.form === 2 && b.state !== 'changing' && b.isAlive && b.data.fall && Math.random() < dt * 22) {
        shape.jointAt(`fore${b.data.fall.side}`, place);
        fire.add({ place, velocity: V(spread(1), 1 + Math.random() * 2, spread(1)), size: 0.5, grows: 0.6, life: 0.9, color: '#3fa8ff', alpha: 0.8 });
      }
      const isRings = b.attack === 'rings' && b.state === 'attacking' && b.share >= 0.25;
      if (isRings && !wasRings) {
        struck = 0;
        for (const spot of b.data.rings) for (let i = 0; i < 8; i++) {
          fire.add({ place: spot, velocity: V(spread(8), Math.random() * 9, spread(8)), size: 0.45, grows: 0.8, life: 0.5, drag: 2, alpha: 0.6, color: i % 3 ? '#4a34c8' : '#7a78e8' });
        }
      }
      wasRings = isRings;
      struck += dt;
      bolts.show(b.data.rings ?? [], isRings ? Math.max(0, 1 - struck * 1.8) : 0);
      if (b.ending && !burst && b.ending.share > 0.05) {
        burst = true;
        end(b);
      }
      let n = 0;
      for (const shot of b.shots) {
        if (shot.color !== '#9fe4ff' || n >= SHARDS) continue;
        const c = crystals[n++];
        c.place.copy(shot.at);
        c.turn.set(-Math.asin(shot.velocity.y / (shot.velocity.length() || 1)), Math.atan2(shot.velocity.x, shot.velocity.z), clock * 7);
        if (Math.random() < dt * 30) fire.add({ place: shot.at, velocity: V(spread(0.5), spread(0.5), spread(0.5)), size: 0.55, life: 0.45, color: '#63c8ff', alpha: 0.6 });
      }
      fire.update(dt);
      smoke.update(dt);
      flakes.update(dt, crystals.slice(0, n));
    },
    dispose() {
      for (const mesh of this.meshes) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
