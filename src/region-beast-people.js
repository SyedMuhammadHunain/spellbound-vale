// The country of the beast people in the southern hills. Data only, see region-list.js. What stands on it is in
// beast-content.js. The camp of the wolves, the grove of the foxes and the court of the old king are level ground.
// (sizes and heights are chosen so that each floor is level and the hill between them can still be walked up, and the dragon's
// resting place beside them stays flat)
const floor = (x, z, height, edge = 18) => ({ x, z, r: 13, edge, height });
const level = [floor(370, 180, 13), floor(300, 200, 30), floor(338, 237, 31, 16)]; // camp, grove, court

export default {
  id: 'beast-people', x: 340, z: 210, r: 75,
  content: () => import('./beast-content.js'),
  level,
  clear: level.map(({ x, z, r }) => ({ x, z, r })),
  // bare floors under the paving, earth in the camp
  grows: level.map(({ x, z, r }) => ({ x, z, r: r + 0.5, soft: 2, trees: 0, stones: 0, grass: 0, small: 0 })),
  ground: ['#c2a074', '#c9c0b0', '#e0c08c'].map((color, i) => ({ x: level[i].x, z: level[i].z, r: level[i].r, soft: 3, color })),
};
