// Draws the goblins as the parrots are drawn (parrot-view.js): the movements are a picture of the bones that the
// graphics card reads, so all goblins of a kind are one drawing. Each has its own colours, ears, nose, hat and face.
// Only the near ones throw shadows: 3 kinds, near and far, and 3 for shadows are 9 draw calls.
import * as THREE from 'three';
import { bonePicture, CLIPS, goblinGeometry, KINDS, PIVOTS } from './goblin-shapes.js';
import { createPaint } from './paint.js';
import { animate } from './parrot-view.js';

export const NEAR = 18; // metres
export const MOST_NEAR = 16;
const AROUND = 1.3; // metres: so big is the ball that is looked for in the picture

const vec = (v) => `vec3(${v.map((n) => n.toFixed(3)).join(', ')})`;
const HEAD = `
  attribute float bone;
  attribute vec3 tag; // which colour, in which outfit it is seen, what of it grows
  attribute vec3 pose; // two rows of the picture, and how far it is on the way to the second
  attribute vec3 show; // hat, face, thing
  attribute vec4 looks; // size of ears, nose and head, and width of the belly
  uniform sampler2D matrices;
  vec4 boneRow(int row) {
    int x = int(bone) * 3 + row;
    return mix(texelFetch(matrices, ivec2(x, int(pose.x)), 0), texelFetch(matrices, ivec2(x, int(pose.y)), 0), pose.z);
  }
  vec3 shaped(vec3 p) {
    if (tag.y > 0.5 && abs(tag.y - show.x) > 0.5 && abs(tag.y - show.y) > 0.5 && abs(tag.y - show.z) > 0.5) return vec3(0.0, 0.5, 0.0); // not worn
    int b = int(bone);
    if (tag.z > 1.5) p = vec3(0.0, 0.8, 0.22) + (p - vec3(0.0, 0.8, 0.22)) * vec3(mix(1.0, looks.y, 0.5), mix(1.0, looks.y, 0.5), looks.y);
    else if (tag.z > 0.5) { vec3 root = b == 3 ? ${vec(PIVOTS[3])} : ${vec(PIVOTS[4])}; p = root + (p - root) * looks.x; }
    if (b >= 2 && b <= 4) p = ${vec(PIVOTS[2])} + (p - ${vec(PIVOTS[2])}) * looks.z;
    if (b == 1) p.xz *= looks.w;
    return p;
  }`;

function moved(material, matrices, hasColors) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.matrices = { value: matrices };
    let code = `${HEAD}\n${shader.vertexShader}`
      .replace('void main() {', 'void main() {\n vec4 rows[3] = vec4[3](boneRow(0), boneRow(1), boneRow(2));')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(dot(rows[0].xyz, normal), dot(rows[1].xyz, normal), dot(rows[2].xyz, normal));')
      .replace('#include <begin_vertex>', 'vec4 rest = vec4(shaped(position), 1.0); vec3 transformed = vec3(dot(rows[0], rest), dot(rows[1], rest), dot(rows[2], rest));');
    if (hasColors) {
      code = `attribute vec3 skin;\nattribute vec3 cloth;\nattribute vec3 second;\n${code}`.replace('#include <color_vertex>',
        '#include <color_vertex>\n vColor.rgb *= tag.x > 2.5 ? second : tag.x > 1.5 ? cloth : tag.x > 0.5 ? skin : vec3(1.0);');
    }
    shader.vertexShader = code;
  };
  material.customProgramCacheKey = () => (hasColors ? 'goblin' : 'goblin shadow');
  return material;
}

const PER_GOBLIN = { pose: 3, show: 3, looks: 4, skin: 3, cloth: 3, second: 3 };

export function createGoblinView(scene, most = 72) {
  const picture = bonePicture();
  const matrices = new THREE.DataTexture(picture.data, picture.width, picture.height, THREE.RGBAFormat, THREE.FloatType);
  matrices.needsUpdate = true;
  const paint = moved(createPaint({ vertexColors: true, emissive: '#1d160f' }), matrices, true);
  const shadow = moved(new THREE.MeshDepthMaterial(), matrices, false);
  const meshes = {};
  for (const kind of KINDS) {
    meshes[kind] = [true, false].map((isNear) => {
      const geometry = goblinGeometry(kind, isNear);
      for (const [name, size] of Object.entries(PER_GOBLIN)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(most * size), size));
      const mesh = new THREE.InstancedMesh(geometry, paint, most);
      mesh.name = `goblin ${kind} ${isNear ? 'near' : 'far'}`;
      mesh.customDepthMaterial = shadow;
      mesh.castShadow = isNear;
      mesh.frustumCulled = false; // they are never where the mesh is
      mesh.count = 0;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });
  }
  const all = Object.values(meshes).flat();
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const frustum = new THREE.Frustum();
  const ball = new THREE.Sphere(new THREE.Vector3(), AROUND);
  const place = new THREE.Vector3();
  const seen = []; // [goblin, metres]

  return {
    meshes,
    drawn: 0,
    near: 0,
    // goblins: { kind, at, up, facing, roll, pitch, size, clip, clipTime, hat, face, prop, looks: [4], skin, cloth, second: Color }
    draw(goblins, camera, dt) {
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      seen.length = 0;
      for (const goblin of goblins) {
        animate(goblin, CLIPS, dt);
        ball.center.copy(goblin.at).y += goblin.up + 0.6;
        if (frustum.intersectsSphere(ball)) seen.push(goblin);
        goblin.far = ball.center.distanceTo(camera.position);
      }
      seen.sort((a, b) => a.far - b.far);
      for (const mesh of all) mesh.count = 0;
      let near = 0;
      for (const goblin of seen) {
        const isNear = goblin.far < NEAR && near < MOST_NEAR;
        if (isNear) near += 1;
        const mesh = meshes[goblin.kind][isNear ? 0 : 1];
        const i = mesh.count++;
        const size = goblin.size;
        // It tumbles about its middle, not about its feet.
        turn.setFromEuler(angles.set(goblin.pitch, goblin.facing + Math.PI, goblin.roll));
        place.set(0, -0.55 * size, 0).applyQuaternion(turn).add(goblin.at);
        place.y += goblin.up + 0.55 * size;
        mesh.setMatrixAt(i, matrix.compose(place, turn, scale.setScalar(size)));
        const { attributes } = mesh.geometry;
        const { pose } = goblin;
        attributes.pose.setXYZ(i, pose.from, pose.to, pose.share);
        attributes.show.setXYZ(i, goblin.hat, goblin.face, goblin.prop);
        attributes.looks.setXYZW(i, ...goblin.looks);
        for (const name of ['skin', 'cloth', 'second']) attributes[name].setXYZ(i, goblin[name].r, goblin[name].g, goblin[name].b);
      }
      for (const mesh of all) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        for (const name of Object.keys(PER_GOBLIN)) mesh.geometry.attributes[name].needsUpdate = true;
      }
      this.drawn = seen.length;
      this.near = near;
    },
    dispose() {
      for (const mesh of all) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      matrices.dispose();
      paint.dispose();
      shadow.dispose();
    },
  };
}
