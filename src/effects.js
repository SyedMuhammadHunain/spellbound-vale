// Particles, flashes and lightning lines.
import * as THREE from 'three';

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
        new THREE.MeshBasicMaterial({ color, transparent: true, fog: false }),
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
