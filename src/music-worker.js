// Renders one piece of music-synth.js away from the game, so that nothing stutters.
import { render } from './music-synth.js';

self.onmessage = ({ data: { made, data, id } }) => {
  const piece = render(made, data);
  self.postMessage({ id, piece }, Object.values(piece.layers).flat().map((channel) => channel.buffer));
};
