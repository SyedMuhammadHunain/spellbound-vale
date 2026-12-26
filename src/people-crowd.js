// Draws the people around her: the nearest with every fold, further ones simply, and nobody who is far away or at home.
import { createLookedPerson, createPerson } from './people-view.js';
import { createFacePicture } from './people-faces.js';
import { LOOKS } from './people-looks.js';

export const MOST_NEAR = 12;
const NEAR = 42; // metres
const SEEN = 170;
const SHADOWS = 26;
const STEPS = 0.09; // seconds; so seldom somebody far away moves

// Who is drawn how: a map from id to 'near' or 'far'. The others are not drawn.
export function choose(list, eyes) {
  const near = list.filter(({ isInside }) => !isInside)
    .map((person) => ({ id: person.id, far: Math.hypot(person.x - eyes.x, person.y - eyes.y, person.z - eyes.z) }))
    .filter(({ far }) => far < SEEN).sort((a, b) => a.far - b.far);
  return new Map(near.map(({ id, far }, i) => [id, i < MOST_NEAR && far < NEAR ? 'near' : 'far']));
}

// file: see readPeople in people-view.js. people: see people.js
export function createCrowd(scene, file, people) {
  const drawn = {};
  const waits = {}; // seconds since somebody far away has moved
  const add = (id, person) => {
    drawn[id] = person;
    scene.add(person.root);
  };

  // Takes somebody out of the world, with all that was made for them on the graphics card
  function putAway({ root }) {
    scene.remove(root);
    for (const mesh of root.children.filter((child) => child.isSkinnedMesh)) {
      mesh.geometry.dispose();
      mesh.skeleton.dispose(); // its picture of the bones
      mesh.material.map?.dispose(); // their face
      mesh.material.dispose();
    }
  }

  return {
    drawn,
    // Something else to wear, for example a hat that is back
    dress(id, look) {
      const old = drawn[id];
      add(id, createPerson(file, look, createFacePicture(look)));
      if (old) putAway(old);
    },

    // Somebody who has gone, see people.js
    drop(id) {
      const old = drawn[id];
      if (!old) return;
      putAway(old);
      delete drawn[id];
      delete waits[id];
    },

    draw(dt, eyes) {
      const shown = choose(people.list.filter(({ id }) => drawn[id] || LOOKS[id]), eyes); // some are drawn by others
      for (const id of Object.keys(drawn)) if (!shown.has(id)) drawn[id].root.visible = false;
      let isBuilt = false;
      for (const [id, detail] of shown) {
        if (!drawn[id]) {
          if (isBuilt) continue; // one in each picture, so that nothing stops
          isBuilt = true;
          add(id, createLookedPerson(file, id));
        }
        const person = people.by[id];
        const view = drawn[id];
        view.root.visible = true;
        view.root.position.set(person.x, person.y, person.z);
        view.root.rotation.y = person.facing;
        view.show(detail);
        view.shadows = Math.hypot(person.x - eyes.x, person.z - eyes.z) < SHADOWS;
        waits[id] = (waits[id] ?? 0) + dt;
        if (detail === 'far' && waits[id] < STEPS) continue;
        view.animate(waits[id], person);
        waits[id] = 0;
      }
    },
  };
}
