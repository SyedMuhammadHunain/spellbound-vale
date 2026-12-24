// The colours of what grows in the fields. The first of two is low on the plant, the second high.
// leaf: low and high on the plant; second, fruit: see part in crop-shapes.js. ripe: the leaves of ripe ones. sways: how much it bends
export const LOOKS = {
  wheat: { leaf: ['#7f9a3a', '#b4c850'], ripe: ['#c99a3c', '#ecc35c'], fruit: ['#d9a63f', '#f7d676'], sways: 1 },
  corn: { leaf: ['#3f7d2c', '#8cc24a'], ripe: ['#6f8c34', '#b9bd52'], second: '#a9c65e', fruit: ['#f2b62c', '#ffd95a'], sways: 0.7 },
  sunflower: { leaf: ['#3c7a30', '#74b043'], second: '#5e9a3c', fruit: ['#ffb31f', '#ffd338'], sways: 0.45 },
  tomato: { leaf: ['#2f6b34', '#5fa445'], fruit: ['#d92f1f', '#f5583a'], sways: 0.35 },
  aubergine: { leaf: ['#4a7d4c', '#86b06a'], second: '#5f9350', fruit: ['#3d1f66', '#7a48a8'], sways: 0.3 },
  pumpkin: { leaf: ['#2f7038', '#5da348'], second: '#79b552', fruit: ['#e06a14', '#ff9a2e'], sways: 0.18 },
  watermelon: { leaf: ['#3a7a46', '#6cab52'], fruit: ['#3f8f3f', '#7cc258'], second: '#1f5a2f', sways: 0.18 },
  cabbage: { leaf: ['#3f8a68', '#8cc79a'], second: '#a9d8a8', fruit: ['#a8d48c', '#d9efb4'], sways: 0.12 },
  lettuce: { leaf: ['#5da42f', '#b9e05a'], sways: 0.14 },
  beet: { leaf: ['#7a2f3f', '#4f9440'], fruit: ['#8f1f45', '#b8386a'], sways: 0.35 },
  carrot: { leaf: ['#3c8a34', '#83c452'], second: '#6ab244', fruit: ['#f07a1c', '#ff9a3c'], sways: 0.45 },
  onion: { leaf: ['#4f8f5c', '#93c47a'], fruit: ['#d9a878', '#f3e0c0'], sways: 0.4 },
};
export const BROWN = '#5a3418';
