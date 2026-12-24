// The houses of the town at the canal. Like KINDS in buildings.js, and made with the same parts.
import { COLORS } from './building-parts.js';

function plain(b, { roof, width, depth }) {
  b.walls({ width, depth, rows: 5, size: 1.3, color: COLORS.plaster, burns: true, doors: [{ side: 0, at: 1 }] });
  b.roof({ width, depth, from: 4.5, rise: 2.6, color: roof, layer: 6, gable: COLORS.plaster, size: 1.3 });
}

export const TOWN_KINDS = {
  clockTower: { width: 5, depth: 5, reach: 4.6, height: 23.4, build: plain },
  inn: { width: 9, depth: 5.8, reach: 7, height: 10, build: plain },
  cornerHouse: { width: 6.4, depth: 5.2, reach: 6, height: 10.4, build: plain },
  gableHouse: { width: 4.6, depth: 6, reach: 5, height: 10.4, build: plain },
  jettyHouse: { width: 6, depth: 5, reach: 5.6, height: 9.4, build: plain },
  pottery: { width: 5.6, depth: 4.4, reach: 5.4, height: 6, build: plain },
  candleShop: { width: 5.2, depth: 4.4, reach: 5, height: 6.4, build: plain },
  marketHall: { width: 7.8, depth: 5.2, reach: 6.4, height: 9.6, build: plain },
  bakery: { width: 6.2, depth: 4.8, reach: 6.4, height: 8, build: plain },
  smithy: { width: 6.2, depth: 5, reach: 5.8, height: 6.6, build: plain },
  mill: { width: 5.4, depth: 4.6, reach: 5.2, height: 9, build: plain },
  weaver: { width: 6, depth: 4.6, reach: 5.6, height: 7, build: plain },
};
