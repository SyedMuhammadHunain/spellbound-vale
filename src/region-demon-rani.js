// The last region: it has no land of its own, only the sign in the garden. The quest, its words and its places are in
// demon-rani-words.js; the sparks and the sign are in demon-rani-sparks.js; the great hand that carries her to the
// island in the air (realm.js) is in demon-rani-content.js. Data only.
import { GARDEN_SIGN, GIFT, QUEST, SECRETS } from './demon-rani-words.js';

export default {
  id: 'demon-rani', x: GARDEN_SIGN.x, z: GARDEN_SIGN.z, r: GARDEN_SIGN.r + 2,
  always: () => import('./demon-rani-content.js'), // always, because the sparks lie far apart
  level: [{ x: GARDEN_SIGN.x, z: GARDEN_SIGN.z, r: GARDEN_SIGN.r + 1, edge: 4 }],
  grows: [{ x: GARDEN_SIGN.x, z: GARDEN_SIGN.z, r: GARDEN_SIGN.r + 0.6, soft: 1.5, trees: 0, stones: 0, grass: 0, small: 0 }], // nothing hides the sign
  quest: QUEST,
  secrets: SECRETS,
  gifts: [GIFT],
};
