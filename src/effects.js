// Particles, flashes and lightning lines.
import * as THREE from 'three';
import { createSweep } from './slash.js';

const random = (size) => (Math.random() - 0.5) * 2 * size;

function createParticles(scene, count, blending, opacity = 1) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const sizes = new Float32Array(count);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(colors, 4));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending,
    uniforms: { screen: { value: innerHeight } },
    vertexShader: `
      attribute vec4 tint; attribute float size; uniform float screen; varying vec4 vTint;
      void main() {
        vTint = tint;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * screen / max(-view.z, 0.1);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec4 vTint;
      void main() {
        float soft = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vTint.rgb, vTint.a * soft);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  const items = Array.from({ length: count }, () => ({ life: 0, velocity: new THREE.Vector3(), color: new THREE.Color() }));
  let next = 0;

  return {
    add(position, velocity, color, size, life, gravity = 0) {
      const i = next;
      next = (next + 1) % count;
      const item = items[i];
      item.velocity.copy(velocity);
      item.color.set(color);
      Object.assign(item, { size, life, maxLife: life, gravity });
      position.toArray(positions, i * 3);
    },
    update(dt) {
      material.uniforms.screen.value = innerHeight;
      items.forEach((item, i) => {
        if (item.life <= 0) {
          sizes[i] = 0;
          return;
        }
        item.life -= dt;
        const left = Math.max(0, item.life / item.maxLife);
        item.velocity.y -= item.gravity * dt;
        positions[i * 3] += item.velocity.x * dt;
        positions[i * 3 + 1] += item.velocity.y * dt;
        positions[i * 3 + 2] += item.velocity.z * dt;
        item.color.toArray(colors, i * 4);
        colors[i * 4 + 3] = left * opacity;
        sizes[i] = item.size * (1.6 - left * 0.6);
      });
      for (const name of ['position', 'tint', 'size']) geometry.attributes[name].needsUpdate = true;
    },
  };
}

export function createEffects(scene) {
  const glow = createParticles(scene, 2500, THREE.AdditiveBlending);
  const smoke = createParticles(scene, 2000, THREE.NormalBlending, 0.6);
  const flash = new THREE.PointLight('#ffffff', 0, 45, 1.4);
  scene.add(flash);
  const bolts = [];
  const velocity = new THREE.Vector3();
  const place = new THREE.Vector3();

  const effects = {
    glow,
    smoke,

    burst(point, color, count, speed, size = 0.35, life = 0.8, gravity = 6) {
      for (let i = 0; i < count; i++) {
        velocity.set(random(1), random(1) + 0.3, random(1)).normalize().multiplyScalar(speed * (0.3 + Math.random()));
        glow.add(point, velocity, color, size, life * (0.5 + Math.random() * 0.5), gravity);
      }
    },

    puff(point, color, count, spread = 1, size = 1.4) {
      for (let i = 0; i < count; i++) {
        place.copy(point).add(velocity.set(random(spread), random(spread), random(spread)));
        smoke.add(place, velocity.set(random(1.2), 1 + Math.random() * 2, random(1.2)), color, size, 1 + Math.random(), 0);
      }
    },

    flame(point) {
      place.copy(point).add(velocity.set(random(0.3), random(0.2), random(0.3)));
      velocity.set(random(0.4), 1.5 + Math.random(), random(0.4));
      glow.add(place, velocity, Math.random() < 0.5 ? '#ff6a14' : '#ffb02e', 0.5, 0.5);
      if (Math.random() < 0.12) smoke.add(place, velocity, '#3b3735', 0.9, 1.6);
    },

    light(point, color, power) {
      flash.position.copy(point);
      flash.position.y += 1;
      flash.color.set(color);
      flash.intensity = power;
    },

    bolt(from, to, color) {
      const points = [];
      for (let i = 0; i <= 16; i++) {
        const wobble = i === 0 || i === 16 ? 0 : 1.3;
        points.push(new THREE.Vector3().lerpVectors(from, to, i / 16).add(new THREE.Vector3(random(wobble), 0, random(wobble))));
      }
      const path = new THREE.CurvePath();
      for (let i = 0; i < 16; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(path, 64, 0.28, 5),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), transparent: true, fog: false }),
      );
      scene.add(mesh);
      bolts.push(mesh);
    },

    update(dt) {
      glow.update(dt);
      smoke.update(dt);
      flash.intensity *= Math.exp(-dt * 7);
      for (const bolt of [...bolts]) {
        bolt.material.opacity -= dt * 3.5;
        if (bolt.material.opacity > 0) continue;
        scene.remove(bolt);
        bolt.geometry.dispose();
        bolt.material.dispose();
        bolts.splice(bolts.indexOf(bolt), 1);
      }
    },
  };
  return effects;
}

// The bright line that follows a slash, drawn just in front of the eyes.
export function createSlashLine(camera, color) {
  const STEPS = 40;
  const FLASH_TIME = 0.35;
  const positions = new Float32Array((STEPS + 1) * 6);
  const index = [];
  for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(2.5), transparent: true, depthTest: false, side: THREE.DoubleSide, fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.visible = false;
  camera.add(mesh);
  let flash = 0;
  let sweep = null;
  const ends = [new THREE.Vector3(), new THREE.Vector3()];

  // Draws the line where it lies in the world, also when the player has turned away from it.
  function shapeSweep(share, width) {
    sweep.at(share, ...ends);
    const halfHeight = Math.tan((camera.fov * Math.PI) / 360);
    const isBehind = ends.map((end) => camera.worldToLocal(end).z > -0.05);
    if (isBehind[0] && isBehind[1]) return false;
    shape(ends.map(({ x, y, z }) => {
      const depth = Math.max(-z, 0.05) * halfHeight;
      return { x: x / depth / camera.aspect, y: y / depth };
    }), width);
    return true;
  }

  function shape(path, width) {
    const halfHeight = Math.tan((camera.fov * Math.PI) / 360);
    const points = path.map((p) => [p.x * halfHeight * camera.aspect, p.y * halfHeight]);
    for (let i = 0; i <= STEPS; i++) {
      const place = (i / STEPS) * (points.length - 1);
      const a = points[Math.floor(place)];
      const b = points[Math.min(Math.floor(place) + 1, points.length - 1)];
      const t = place % 1;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = (width * Math.sin((i / STEPS) * Math.PI)) / length;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const side = [-(b[1] - a[1]) * w, (b[0] - a[0]) * w];
      positions.set([x + side[0], y + side[1], -1, x - side[0], y - side[1], -1], i * 6);
    }
    geometry.attributes.position.needsUpdate = true;
  }

  return {
    flash(from, to) {
      flash = FLASH_TIME;
      shape([from, to], 0.022);
    },
    // moment is the time from letting go to the cut, see slash.js.
    update(dt, line, moment) {
      const { place } = moment;
      if (moment.purple > 0 && place) {
        if (sweep?.place !== place) {
          const { eyes, from, to, target } = place;
          sweep = { place, at: createSweep(eyes, from, to, target.center.distanceTo(eyes)) };
        }
        const afterCut = Math.max(0, moment.sinceCut) / FLASH_TIME;
        const width = moment.sinceCut < 0 ? 0.007 : 0.03 * (1 - afterCut);
        mesh.visible = afterCut < 1 && shapeSweep(moment.stretch, width);
        material.opacity = 1;
        return;
      }
      flash = Math.max(0, flash - dt);
      if (line && line.path.length > 1) shape(line.path, 0.009);
      mesh.visible = flash > 0 || (line?.path.length ?? 0) > 1;
      material.opacity = line ? 1 : flash / FLASH_TIME;
    },
  };
}
