// The country of the beast people in the southern hills. Data only, see region-list.js. What stands on it is in
// beast-content.js. The camp of the wolves, the grove of the foxes and the court of the old king are level ground.
const floor = (x, z) => ({ x, z, r: 16, edge: 22 });
const level = [floor(370, 180), floor(300, 200), floor(322, 237)]; // camp, grove, court

export default {
  id: 'beast-people', x: 340, z: 210, r: 75,
  content: () => import('./beast-content.js'),
  level,
  clear: level.map(({ x, z, r }) => ({ x, z, r })),
};
