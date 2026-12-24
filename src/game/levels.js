/**
 * Everything that changes with the level, in one table. Row 1 is level 1.
 *
 * seconds             length of a round; when it runs out the round is a draw
 * computer.moveEvery  ticks between two steps (1 tick = 0.3 s)
 * computer.reaction   ticks before it notices someone else's new bomb
 * computer.wander     chance that a step is a random one
 * computer.attack     chance that it uses a chance to bomb a bug
 */
export const LEVELS = [
  { seconds: 180, computer: { moveEvery: 2, reaction: 7, wander: 0.25, attack: 1 } },
];

export function levelSettings(level) {
  return LEVELS[Math.min(Math.max(level, 1), LEVELS.length) - 1];
}
