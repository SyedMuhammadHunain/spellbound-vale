// Makes the long loops of sounds/nature.js away from the game, so that nothing stutters.
import { makeBeds } from './sounds/nature.js';

makeBeds((seed, samples) => self.postMessage({ seed, samples }, [samples.buffer]));
self.postMessage({ isDone: true });
