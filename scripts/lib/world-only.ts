// The world round the bench (the house, the canyon outside, the hour and the weather: REWRITE.md § G, the direction,
// part 18) lives in one tree, src/workshop/view/world/, and is drawn only by development pages (/dev/world/ and its
// kin) until Taylor says where release 1 ends. Nothing the bench's pages load reads it, so it can change no picture of
// the bench and no baked piece, and the hashes those are checked against (scripts/poster.ts, scripts/bake.ts) leave it
// out: the world can be worked on all day without the loading pictures going stale.
//
// tests/unit/checks/check-pictures.test.ts holds the claim: the day anything outside the tree imports from it (the
// day the world ships), that test fails and this file's exclusion goes.

/** Relative to the repository root, posix separators. */
export const WORLD_TREE = 'src/workshop/view/world';

export const isWorldFile = (rel: string): boolean => {
  const p = rel.split('\\').join('/');
  return p === WORLD_TREE || p.startsWith(`${WORLD_TREE}/`);
};
