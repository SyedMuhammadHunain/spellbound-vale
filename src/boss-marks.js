// What a boss shows of his magic before it strikes (the `marks` of boss.js), the golden line of the last blow
// and the glowing things that fly. All warnings are one drawing, all flying things another.
import * as THREE from 'three';

const MOST = 9000; // corners of warnings in one picture
const ORBS = 64;
const HIGH = 0.22; // metres over the floor, so that grass does not hide it
const IN_AIR = 2; // metres over the floor, from there a mark is flat at its own height
const WARNING = new THREE.Color('#ff4a2a');
const EDGE = new THREE.Color('#ffd27a');
export const GOLD = new THREE.Color('#ffc83a').multiplyScalar(2.6); // so bright that it keeps its colour in the purple stop, see glow.js

const paint = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'attribute vec4 tint; varying vec4 vTint; void main() { vTint = tint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec4 vTint; void main() { gl_FragColor = vTint; }',
});

export function createBossMarks(scene, floorAt) {
  const position = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const tint = new THREE.BufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry().setAttribute('position', position).setAttribute('tint', tint);
  const mesh = new THREE.Mesh(geometry, paint());
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  // A soft ball of light with a bright heart
  const orbMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
  const halos = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), orbMaterial, ORBS);
  const hearts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshBasicMaterial(), ORBS);
  for (const orbs of [halos, hearts]) {
    orbs.setColorAt(0, GOLD);
    orbs.frustumCulled = false;
    orbs.count = 0;
  }
  scene.add(mesh, halos, hearts);

  let count = 0;
  let orbCount = 0;
  let flat = null; // the height of the mark that is drawn now, or null: it lies on the floor
  const matrix = new THREE.Matrix4();
  const white = new THREE.Color('#fff8e8');
  const shade = new THREE.Color();

  function corner([x, y, z], color, alpha) {
    if (count >= MOST) return;
    position.setXYZ(count, x, y, z);
    tint.setXYZW(count, color.r, color.g, color.b, alpha);
    count++;
  }
  // a and b on one side, c and d on the other, each with its own strength
  function quad(a, b, c, d, color, near, far = near) {
    if (count + 6 > MOST) return;
    corner(a, color, near); corner(b, color, near); corner(c, color, far);
    corner(c, color, far); corner(b, color, near); corner(d, color, far);
  }
  const start = (at) => { flat = at.y !== undefined && at.y - floorAt(at.x, at.z) > IN_AIR ? at.y : null; };
  const on = (x, z, up = 0) => [x, (flat ?? floorAt(x, z) + HIGH) + up, z];

  // A part of a ring round a place, from one radius to another
  function arc(at, r0, r1, from, to, color, near, far, up = 0) {
    const parts = Math.max(3, Math.ceil(((to - from) / (Math.PI * 2)) * 40));
    for (let i = 0; i < parts; i++) {
      const [a, b] = [from + ((to - from) * i) / parts, from + ((to - from) * (i + 1)) / parts];
      const place = (r, angle) => on(at.x + Math.cos(angle) * r, at.z + Math.sin(angle) * r, up);
      quad(place(r0, a), place(r0, b), place(r1, a), place(r1, b), color, near, far);
    }
  }
  // The floor of a sector: faint all over, strong as far as the warning has come, and a bright edge
  function sector(at, r, from, to, share) {
    start(at);
    arc(at, 0, r, from, to, WARNING, 0.1, 0.22);
    arc(at, 0, r * share, from, to, WARNING, 0.18, 0.45);
    arc(at, r - 0.22, r, from, to, EDGE, 0.55 + 0.4 * share, 0.95);
    arc(at, r, r + 0.5, from, to, WARNING, 0.5, 0);
    wall(at, r, from, to, 0.25 + 0.55 * share);
  }
  // A low wall of light on an edge, seen over grass and dunes
  function wall(at, r, from, to, strength) {
    const parts = Math.max(3, Math.ceil(((to - from) / (Math.PI * 2)) * 48));
    for (let i = 0; i < parts; i++) {
      const [a, b] = [from + ((to - from) * i) / parts, from + ((to - from) * (i + 1)) / parts];
      const place = (angle, up) => on(at.x + Math.cos(angle) * r, at.z + Math.sin(angle) * r, up);
      quad(place(a, 0), place(b, 0), place(a, 0.8), place(b, 0.8), EDGE, strength, 0);
    }
  }

  // A flat stripe from one place to another, in the air or on the floor
  function stripe(a, b, side, color, alpha) {
    quad([a.x - side.x, a.y - side.y, a.z - side.z], [b.x - side.x, b.y - side.y, b.z - side.z], [a.x, a.y, a.z], [b.x, b.y, b.z], color, 0, alpha);
    quad([a.x, a.y, a.z], [b.x, b.y, b.z], [a.x + side.x, a.y + side.y, a.z + side.z], [b.x + side.x, b.y + side.y, b.z + side.z], color, alpha, 0);
  }

  const way = new THREE.Vector3();
  const side = new THREE.Vector3();
  const end = new THREE.Vector3();

  return {
    circle(at, r, share = 1) { sector(at, r, 0, Math.PI * 2, share); },
    // facing: the way it looks, as that of a boss. angle: how wide it is
    cone(at, facing, r, angle, share = 1) {
      const middle = Math.atan2(-Math.cos(facing), -Math.sin(facing));
      sector(at, r, middle - angle / 2, middle + angle / 2, share);
    },
    // A wave that runs, with a low wall of light
    ring(at, r, width = 0.9) {
      start(at);
      arc(at, Math.max(0, r - width), r, 0, Math.PI * 2, WARNING, 0, 0.75);
      arc(at, r, r + 0.3, 0, Math.PI * 2, EDGE, 0.95, 0.3);
      wall(at, r, 0, Math.PI * 2, 0.6);
    },
    line(from, facing, long, half, share = 1) {
      start(from);
      way.set(-Math.sin(facing), 0, -Math.cos(facing));
      side.set(-way.z, 0, way.x);
      const at = (along, aside) => on(from.x + way.x * along + side.x * aside, from.z + way.z * along + side.z * aside);
      const PART = 1.5;
      for (let d = 0; d < long; d += PART) {
        const e = Math.min(long, d + PART);
        const strength = d < long * share ? 0.4 : 0.16;
        quad(at(d, -half), at(e, -half), at(d, half), at(e, half), WARNING, strength);
        for (const s of [-1, 1]) quad(at(d, s * half), at(e, s * half), at(d, s * (half - 0.18)), at(e, s * (half - 0.18)), EDGE, 0.85);
      }
    },
    // A line through the air; two stripes crosswise, so that it is seen from everywhere
    path(a, b, share = 1, color = WARNING, width = 0.45) {
      way.subVectors(b, a);
      end.copy(a).addScaledVector(way, share);
      way.normalize();
      side.set(-way.z, 0, way.x);
      if (side.lengthSq() < 0.01) side.set(1, 0, 0);
      side.setLength(width);
      stripe(a, end, side, color, 0.9);
      side.crossVectors(way, side).setLength(width);
      stripe(a, end, side, color, 0.9);
      stripe(a, b, side.setLength(width * 0.35), color, 0.5);
    },
    // Three rings round a place in the air
    ball(at, r, share = 1) {
      for (let axis = 0; axis < 3; axis++) {
        const place = (angle, far) => {
          const [c, s] = [Math.cos(angle) * far, Math.sin(angle) * far];
          return axis === 0 ? [at.x + c, at.y, at.z + s] : axis === 1 ? [at.x + c, at.y + s, at.z] : [at.x, at.y + s, at.z + c];
        };
        for (let i = 0; i < 40; i++) {
          const [a, b] = [(i / 40) * Math.PI * 2, ((i + 1) / 40) * Math.PI * 2];
          quad(place(a, r - 0.3), place(b, r - 0.3), place(a, r), place(b, r), EDGE, 0, 0.4 + 0.5 * share);
          quad(place(a, r), place(b, r), place(a, r + 0.3), place(b, r + 0.3), WARNING, 0.4 + 0.5 * share, 0);
        }
      }
    },

    orb(at, size, color) {
      if (orbCount >= ORBS) return;
      halos.setMatrixAt(orbCount, matrix.makeScale(size, size, size).setPosition(at));
      halos.setColorAt(orbCount, shade.set(color));
      hearts.setMatrixAt(orbCount, matrix);
      hearts.setColorAt(orbCount, shade.lerp(white, 0.6));
      orbCount++;
    },

    begin() { count = orbCount = 0; },
    end() {
      geometry.setDrawRange(0, count);
      position.needsUpdate = tint.needsUpdate = true;
      mesh.visible = count > 0;
      for (const orbs of [halos, hearts]) {
        orbs.count = orbCount;
        orbs.visible = orbCount > 0;
        orbs.instanceMatrix.needsUpdate = orbs.instanceColor.needsUpdate = true;
      }
    },
    get corners() { return count; },
    remove() {
      scene.remove(mesh, halos, hearts);
      for (const thing of [mesh, halos, hearts]) {
        thing.geometry.dispose();
        thing.material.dispose();
      }
    },
  };
}
