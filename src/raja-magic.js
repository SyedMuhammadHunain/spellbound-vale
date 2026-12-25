// What is seen of the Raja's magic. All black fire on the floor and in the air is one mesh, filled anew for every
// picture; arrows and splinters are instanced; the black sun is one ball. Nothing here knows the rules.
import * as THREE from 'three';

const QUADS = 2400; // of black fire at once
const SPLINTERS = 1000;
const ARROW_PLACES = 10;
// Sorts of fire, the third number of `spot`
export const BLACK_FIRE = 0;
export const WARNING = 1; // thin and see-through: it does nothing yet
export const COLD = 2;
export const GOLD = 3;

const FIRE_SHADER = {
  vertexShader: `
    attribute vec4 spot;
    varying vec4 at;
    void main() { at = spot; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
  // spot: metres along, -1 to 1 across (the edge), sort, how much of it there is
  fragmentShader: `
    uniform float clock;
    varying vec4 at;
    void main() {
      float drawn = floor(clock * 12.0) / 12.0;
      float jagged = 0.5 * sin(at.x * 4.1 + drawn * 9.0) + 0.3 * sin(at.x * 9.3 - drawn * 14.0) + 0.2 * sin(at.x * 17.0);
      float edge = 1.0 - abs(at.y) * (1.0 + 0.3 * jagged);
      if (edge < 0.0) discard;
      float sort = floor(at.z + 0.5);
      vec3 color;
      float solid = at.w;
      if (sort == 1.0) {
        color = vec3(1.0, 0.25, 1.3);
        solid *= edge < 0.16 ? 0.95 : 0.28 + 0.1 * sin(at.x * 5.0 - clock * 9.0);
      } else if (sort == 2.0) {
        color = edge < 0.25 ? vec3(1.3, 1.8, 2.2) : vec3(0.35, 0.65, 0.95);
      } else if (sort == 3.0) {
        color = vec3(1.7, 1.25, 0.4);
      } else {
        color = edge < 0.14 ? vec3(2.2, 0.5, 2.6) : edge < 0.32 ? vec3(0.45, 0.05, 0.8) : vec3(0.035, 0.005, 0.07);
        solid *= 0.94;
      }
      gl_FragColor = vec4(color, solid);
      #include <colorspace_fragment>
    }`,
};

function createFire(scene) {
  const places = new Float32Array(QUADS * 6 * 3);
  const spots = new Float32Array(QUADS * 6 * 4);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage);
  const spot = new THREE.BufferAttribute(spots, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('spot', spot);
  const uniforms = { clock: { value: 0 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ ...FIRE_SHADER, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  let count = 0;
  const ORDER = [0, 1, 2, 2, 1, 3];
  const corners = new Float32Array(4 * 3);
  const marks = new Float32Array(4 * 4);

  let walls = null;
  function corner(i, x, y, z, along, across, sort, much) {
    if (walls) { // nothing of it shows outside a hall
      x = THREE.MathUtils.clamp(x, walls.x0, walls.x1);
      z = THREE.MathUtils.clamp(z, walls.z0, walls.z1);
    }
    corners[i * 3] = x;
    corners[i * 3 + 1] = y;
    corners[i * 3 + 2] = z;
    marks[i * 4] = along;
    marks[i * 4 + 1] = across;
    marks[i * 4 + 2] = sort;
    marks[i * 4 + 3] = much;
  }
  function quad() {
    if (count >= QUADS) return;
    for (let k = 0; k < 6; k++) {
      const from = ORDER[k];
      const to = count * 6 + k;
      for (let n = 0; n < 3; n++) places[to * 3 + n] = corners[from * 3 + n];
      for (let n = 0; n < 4; n++) spots[to * 4 + n] = marks[from * 4 + n];
    }
    count += 1;
  }

  return {
    mesh,
    set walls(box) { walls = box; },
    begin(dt) {
      uniforms.clock.value += dt;
      count = 0;
    },
    end() {
      geometry.setDrawRange(0, count * 6);
      mesh.visible = count > 0;
      position.needsUpdate = spot.needsUpdate = count > 0;
    },
    // A piece of a band from a to b, `wide` to each side. u: metres along at a and at b
    band(ax, ay, az, bx, by, bz, wide, sort, much, ua, ub) {
      const [dx, dz] = [bx - ax, bz - az];
      const long = Math.hypot(dx, dz) || 1;
      const [sx, sz] = [(dz / long) * wide, (-dx / long) * wide];
      corner(0, ax + sx, ay, az + sz, ua, 1, sort, much);
      corner(1, ax - sx, ay, az - sz, ua, -1, sort, much);
      corner(2, bx + sx, by, bz + sz, ub, 1, sort, much);
      corner(3, bx - sx, by, bz - sz, ub, -1, sort, much);
      quad();
    },
    // A wall of tongues that stands from a to b
    wall(ax, ay, az, bx, by, bz, ha, hb, sort, much, ua, ub) {
      corner(0, ax, ay, az, ua, 0, sort, much);
      corner(1, ax, ay + ha, az, ua, 1, sort, much);
      corner(2, bx, by, bz, ub, 0, sort, much);
      corner(3, bx, by + hb, bz, ub, 1, sort, much);
      quad();
    },
    // A sector of a round patch on the floor. turn: the middle of it; wide: all of it, in radians
    patch(at, r, sort, much, floorAt, turn = 0, wide = Math.PI * 2) {
      const parts = Math.max(6, Math.ceil((wide / (Math.PI * 2)) * 40));
      const y = floorAt(at.x, at.z) + 0.07;
      for (let i = 0; i < parts; i++) {
        const [a, b] = [turn - wide / 2 + (i / parts) * wide, turn - wide / 2 + ((i + 1) / parts) * wide];
        const [ax, az, bx, bz] = [at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, at.x + Math.cos(b) * r, at.z + Math.sin(b) * r];
        corner(0, at.x, y, at.z, a * r, 0, sort, much);
        corner(1, ax, floorAt(ax, az) + 0.07, az, a * r, 1, sort, much);
        corner(2, at.x, y, at.z, b * r, 0, sort, much);
        corner(3, bx, floorAt(bx, bz) + 0.07, bz, b * r, 1, sort, much);
        quad();
      }
    },
  };
}

function createArrows(scene) {
  const head = new THREE.ConeGeometry(0.16, 0.5, 5).rotateX(Math.PI / 2).translate(0, 0, 0.45);
  const tail = new THREE.ConeGeometry(0.09, 1, 5).rotateX(-Math.PI / 2).translate(0, 0, -0.3);
  const shell = (geometry, color) => {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color }), ARROW_PLACES);
    mesh.material.color.multiplyScalar(2.4);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  const meshes = [shell(head, '#ff4ad2'), shell(tail, '#4a1180')];
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3(1, 1, 1);
  const way = new THREE.Vector3();
  const ahead = new THREE.Vector3(0, 0, 1);
  return {
    // arrows: see raja.js. Those that wait point to `look`.
    draw(arrows, look) {
      let n = 0;
      for (const arrow of arrows) {
        if (n >= ARROW_PLACES) break;
        if (arrow.isFlying) way.copy(arrow.velocity);
        else way.copy(look).sub(arrow.at);
        turn.setFromUnitVectors(ahead, way.normalize());
        matrix.compose(arrow.at, turn, size);
        for (const mesh of meshes) mesh.setMatrixAt(n, matrix);
        n += 1;
      }
      for (const mesh of meshes) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    meshes,
  };
}

function createSun(scene) {
  const uniforms = { clock: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float clock;
      varying vec3 out3;
      varying vec3 toEye;
      void main() {
        vec3 p = position * (1.0 + 0.09 * sin(position.x * 7.0 + clock * 8.0) * sin(position.y * 9.0 - clock * 6.0));
        vec4 world = modelMatrix * vec4(p, 1.0);
        out3 = normalize(mat3(modelMatrix) * normal);
        toEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 out3;
      varying vec3 toEye;
      void main() {
        float rim = 1.0 - abs(dot(normalize(out3), normalize(toEye)));
        gl_FragColor = vec4(rim > 0.66 ? vec3(2.4, 0.5, 2.8) : rim > 0.45 ? vec3(0.35, 0.04, 0.6) : vec3(0.01, 0.0, 0.02), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.visible = false;
  scene.add(mesh);
  return {
    mesh,
    draw(dt, sun) {
      uniforms.clock.value += dt;
      mesh.visible = Boolean(sun);
      if (!sun) return;
      mesh.position.copy(sun.at);
      mesh.scale.setScalar(Math.max(0.05, sun.r) * (1 - 0.12 * sun.fed));
    },
  };
}

// What he bursts into at his end
function createSplinters(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshBasicMaterial(), SPLINTERS);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SPLINTERS * 3), 3);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const places = new Float32Array(SPLINTERS * 3);
  const speeds = new Float32Array(SPLINTERS * 3);
  const sizes = new Float32Array(SPLINTERS);
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const color = new THREE.Color();
  let age = -1;

  return {
    mesh,
    burst(middle) {
      for (let i = 0; i < SPLINTERS; i++) {
        at.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
        const fast = 2 + Math.random() ** 2 * 11;
        places.set([middle.x + at.x * 0.6, middle.y + at.y * 1.4, middle.z + at.z * 0.6], i * 3);
        speeds.set([at.x * fast, at.y * fast + 2, at.z * fast], i * 3);
        sizes[i] = 0.03 + Math.random() ** 3 * 0.16;
        mesh.setColorAt(i, i % 4 === 0 ? color.setRGB(2.4, 0.6, 2.8) : color.set(i % 4 === 1 ? '#2a2434' : '#14101a'));
      }
      mesh.instanceColor.needsUpdate = true;
      age = 0;
    },
    update(dt, floorAt) {
      mesh.visible = age >= 0;
      if (age < 0) return;
      age += dt;
      if (age > 7) {
        age = -1;
        return;
      }
      for (let i = 0; i < SPLINTERS; i++) {
        const k = i * 3;
        speeds[k + 1] -= 6 * dt;
        for (let n = 0; n < 3; n++) places[k + n] += speeds[k + n] * dt;
        const floor = floorAt(places[k], places[k + 2]) + sizes[i];
        if (places[k + 1] < floor) {
          places[k + 1] = floor;
          speeds[k] = speeds[k + 1] = speeds[k + 2] = 0;
        }
        const spin = speeds[k] !== 0 ? age * 5 : 0;
        turn.setFromEuler(angles.set(i + spin, i * 2 + spin, 0));
        size.setScalar(sizes[i] * Math.min(1, (7 - age) / 2));
        mesh.setMatrixAt(i, matrix.compose(at.fromArray(places, k), turn, size));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// A seat of black stone, for ground that has no throne of its own
export function createSeat(scene) {
  const material = new THREE.MeshLambertMaterial({ color: '#1c1626', flatShading: true });
  const root = new THREE.Group();
  for (const [w, h, d, x, y, z] of [[2, 0.95, 1.2, 0, 0.47, 0.45], [2.2, 3.6, 0.35, 0, 1.8, 1.15], [0.35, 0.6, 1.2, -1.05, 1.2, 0.45], [0.35, 0.6, 1.2, 1.05, 1.2, 0.45], [0.4, 1.1, 0.4, -0.95, 4.1, 1.15], [0.4, 1.1, 0.4, 0.95, 4.1, 1.15]]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    block.position.set(x, y, z);
    block.castShadow = true;
    root.add(block);
  }
  root.visible = false;
  scene.add(root);
  return root;
}

export function createRajaMagic(scene) {
  const fire = createFire(scene);
  const arrows = createArrows(scene);
  const sun = createSun(scene);
  const splinters = createSplinters(scene);
  return {
    fire,
    arrows,
    sun,
    splinters,
    remove() {
      for (const mesh of [fire.mesh, ...arrows.meshes, sun.mesh, splinters.mesh]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
