import assert from 'node:assert/strict';
import test from 'node:test';
import { bounce, createPuzzle, nextToDo, PUZZLES } from '../src/light-puzzle.js';

test('a mirror turns a beam by right angles and eighths, and lets an edge-on beam end', () => {
  assert.equal(bounce(4, 3), 6); // going west, it goes north
  assert.equal(bounce(6, 1), 0); // going north, it goes east
  assert.equal(bounce(0, 2), null);
});

test('each puzzle is open at the start and solved by its turns, one eighth at a time', () => {
  for (const [name, puzzle] of Object.entries(PUZZLES)) {
    const p = createPuzzle(puzzle);
    assert.equal(p.isSolved, false, name);
    for (const w of puzzle.walls) p.breakWall(w.id);
    for (const [id, to] of Object.entries(puzzle.solution)) while (p.turns[id] !== to) p.turn(id);
    assert.equal(p.isSolved, true, `${name}: lit ${[...p.lit]}`);
    p.turn(puzzle.mirrors[0].id);
    assert.equal(p.isSolved, true, 'a solved puzzle stays solved');
  }
});

test('the second puzzle needs its cracked wall broken', () => {
  const p = createPuzzle(PUZZLES.statues);
  Object.assign(p.turns, PUZZLES.statues.solution);
  p.turn('d', 0);
  assert.deepEqual([...p.lit], ['east']);
  assert.equal(p.isSolved, false);
  p.breakWall('crack');
  assert.equal(p.isSolved, true);
});

test('it cannot be spoiled: after any turns at all the solution is still a few turns away', () => {
  let luck = 7;
  const random = () => (luck = (luck * 16807) % 2147483647) / 2147483647;
  for (const puzzle of Object.values(PUZZLES)) for (let run = 0; run < 50; run++) {
    const p = createPuzzle(puzzle);
    for (let i = 0; i < 40; i++) p.turn(puzzle.mirrors[Math.floor(random() * puzzle.mirrors.length)].id, random() < 0.5 ? 1 : -1);
    for (const w of puzzle.walls) p.breakWall(w.id);
    for (const [id, to] of Object.entries(puzzle.solution)) p.turn(id, to - p.turns[id]);
    assert.equal(p.isSolved, true);
  }
});

test('following the next thing to do, one press of E at a time, solves each puzzle', () => {
  for (const [name, puzzle] of Object.entries(PUZZLES)) {
    const p = createPuzzle(puzzle);
    for (let n = 0; n < 60 && !p.isSolved; n++) {
      const next = nextToDo(p);
      assert.ok(next, name);
      if (next.wall) p.breakWall(next.wall);
      else p.turn(next.mirror);
    }
    assert.equal(p.isSolved, true, name);
    assert.equal(nextToDo(p), null, name);
  }
});
