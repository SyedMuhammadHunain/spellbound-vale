// The reward for Vorrak (see the gifts of region-dragons.js): once won it stays, also when the story begins anew.
export const friend = { isWon: false };

export default function gift() {
  friend.isWon = true;
  return {};
}
