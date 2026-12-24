// Lets things that hang on her swing: hair, bow, bag. A spring that stays behind when she moves.
import * as THREE from 'three';

const STEP = 1 / 120;
const AIR = 0.0035; // how far the air holds things back, for each metre per second
const JUMP = 3; // metres in one picture; more is a jump to another place

// Gives a geometry its share of swinging: looseAt(x, y, z, i) from 0, fixed, to 1
export function loosen(geometry, looseAt) {
  const { position } = geometry.attributes;
  const loose = Float32Array.from({ length: position.count }, (_, i) => looseAt(position.getX(i), position.getY(i), position.getZ(i), i));
  return geometry.setAttribute('loose', new THREE.BufferAttribute(loose, 1));
}

// bone: what the things hang on. stiff, soft: the spring and how soon it is quiet. most: metres
export function createSwing(bone, { stiff = 95, soft = 7, most = 0.05, down = 0.05 } = {}) {
  const swing = { value: new THREE.Vector3() }; // seen from the bone
  const [place, last, speed, lastSpeed, pull, offset, moving, hang] = Array.from({ length: 8 }, () => new THREE.Vector3());
  const turned = new THREE.Quaternion();
  const upright = new THREE.Vector3(0, -1, 0).applyQuaternion(bone.getWorldQuaternion(turned).invert()); // down, while she stood
  let isNew = true;

  return {
    swing,
    // A material whose corners move with their share of it
    show(material) {
      const before = material.onBeforeCompile;
      material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer);
        shader.uniforms.swing = swing;
        shader.vertexShader = `uniform vec3 swing;\nattribute float loose;\n${shader.vertexShader}`
          .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += swing * loose * loose;');
      };
      const key = material.customProgramCacheKey();
      material.customProgramCacheKey = () => `${key} swing`;
      return material;
    },
    // push: the wind, as girl-clothes.js has it
    update(dt, push) {
      bone.getWorldPosition(place);
      if (dt <= 0) return;
      if (isNew || place.distanceTo(last) > JUMP) {
        last.copy(place);
        lastSpeed.set(0, 0, 0);
        offset.set(0, 0, 0);
        moving.set(0, 0, 0);
        isNew = false;
      }
      speed.subVectors(place, last).divideScalar(dt);
      last.copy(place);
      pull.subVectors(lastSpeed, speed).divideScalar(dt).clampLength(0, 60); // what she does suddenly
      lastSpeed.copy(speed);
      pull.addScaledVector(speed, -AIR * stiff).addScaledVector(push, 0.08);
      for (let left = Math.min(dt, 0.05); left > 1e-6; left -= STEP) {
        const step = Math.min(left, STEP);
        moving.addScaledVector(pull, step).addScaledVector(offset, -stiff * step).multiplyScalar(Math.exp(-soft * step));
        offset.addScaledVector(moving, step);
      }
      offset.clampLength(0, most);
      // When she bends, things still hang straight down.
      bone.getWorldQuaternion(turned);
      hang.copy(upright).applyQuaternion(turned).negate().add(new THREE.Vector3(0, -1, 0)).multiplyScalar(down);
      swing.value.copy(offset).add(hang).applyQuaternion(turned.invert());
    },
  };
}
