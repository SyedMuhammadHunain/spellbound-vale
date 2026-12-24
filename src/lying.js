// What fell from trees and plants and lies on the ground: a limited number, for a limited time.
import { isGone } from './debris.js';
import { flowAt } from './ground.js';

const LIES_FOR = 60; // seconds
const SHRINKS_FOR = 0.8;

// structures: the list that spells and physics share. most: how many may lie there.
// forget(structure) is called when one is gone.
export function createLying(structures, most, forget) {
  const list = []; // oldest first

  function remove(structure) {
    list.splice(list.indexOf(structure), 1);
    structures.splice(structures.indexOf(structure), 1);
    forget(structure);
  }

  // It lies for a while, then shrinks away. What burns or is held does not grow older, nor what floats down the river.
  function age(structure, dt) {
    const [piece] = structure.pieces;
    const isOver = piece.charred || isGone(piece);
    if (isOver) remove(structure);
    if (isOver || piece.burning > 0 || piece.state === 'held' || flowAt(piece.position.x, piece.position.z)) return;
    structure.age += dt;
    if (structure.age > LIES_FOR) {
      piece.scale.copy(piece.home.scale).multiplyScalar(Math.max(0.02, 1 - (structure.age - LIES_FOR) / SHRINKS_FOR));
      piece.changed = true;
    }
    if (structure.age > LIES_FOR + SHRINKS_FOR) remove(structure);
  }

  return {
    list,
    remove,
    add(piece) {
      if (list.length >= most) remove(list.find(({ pieces }) => pieces[0].state !== 'held') ?? list[0]);
      const structure = { kind: 'fruit', center: piece.position, pieces: [piece], age: 0 };
      list.push(structure);
      structures.push(structure);
      return structure;
    },
    update(dt) {
      for (const structure of [...list]) age(structure, dt);
    },
  };
}
