import test from 'node:test';
import assert from 'node:assert/strict';
import { ignite, rebuild, updateStructures } from '../src/debris.js';
import { villageSites } from '../src/villages.js';

const cabinSite = villageSites().find((site) => site.kind === 'cabin');

// Sets every sixth piece of a cabin on fire and waits until it is out.
function burn(rain) {
  const cabin = { ...cabinSite.create(), site: cabinSite };
  const wood = cabin.pieces.filter((p) => p.burns);
  wood.forEach((piece, i) => { if (i % 6 === 0) ignite(piece); });
  let seconds = 0;
  let after6 = 0; // share of the wood that burns then
  while (cabin.pieces.some((p) => p.burning > 0) && seconds < 120) {
    updateStructures([cabin], 0.05, rain);
    seconds += 0.05;
    if (Math.abs(seconds - 6) < 0.01) after6 = wood.filter((p) => p.burning > 0).length / wood.length;
  }
  return { cabin, after6, burnt: wood.filter((p) => p.charred).length / wood.length };
}

test('a burning cabin goes out in the rain, and a good part of it is left', () => {
  for (let i = 0; i < 5; i++) {
    const [dry, wet] = [burn(0), burn(1)];
    assert.ok(dry.burnt > 0.95, `dry: ${dry.burnt} burnt`);
    assert.ok(wet.burnt > 0.16 && wet.burnt < 0.75, `wet: ${wet.burnt} burnt`);
    assert.ok(wet.after6 < 0.08 && dry.after6 > 0.3, `after 6 s ${wet.after6} burns, dry ${dry.after6}`);
    assert.ok(wet.cabin.pieces.some((p) => p.state === 'solid' && p.burns && !p.charred));
  }
});

test('one piece burns three times as long in clear weather, and what has burnt stays burnt', () => {
  const lasts = (rain) => {
    let sum = 0;
    for (let i = 0; i < 30; i++) {
      const cabin = cabinSite.create();
      const piece = cabin.pieces.find((p) => p.burns);
      const alone = { ...cabin, pieces: [piece] };
      ignite(piece);
      while (piece.burning > 0) { updateStructures([alone], 0.02, rain); sum += 0.02; }
      assert.ok(piece.charred);
    }
    return sum;
  };
  const ratio = lasts(0) / lasts(1);
  assert.ok(ratio > 2.4 && ratio < 3.7, `${ratio} times`);
});

test('a cabin that rain has saved can be healed', () => {
  const { cabin } = burn(1);
  rebuild(cabin);
  for (let t = 0; t < 8; t += 0.05) updateStructures([cabin], 0.05, 1);
  assert.ok(cabin.pieces.every((p) => p.state === 'solid' && !p.charred));
});
