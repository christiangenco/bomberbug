/**
 * Everything that changes with the level, in one table. Row 1 is level 1.
 * One tick is 0.3 s.
 *
 * news        what is new, in a few words (shown during the level)
 * seconds     length of a round; when it runs out the round is a draw
 *             (longer from level 3: more bricks and walls to get through)
 * bricks      breakable bricks on the board
 * bonuses     how many bricks hide a bonus
 * kinds       kinds of bonus: 1 bigger blast, 2 and extra bomb, 3 and super bomb
 * walkers     enemy bugs that walk around (RandomBug)
 * builders    enemy bugs that leave bricks and walls behind (BlockBug)
 * enemyEvery  ticks between two steps of an enemy bug
 * blockEvery  a builder leaves a block every so many steps
 * computer.moveEvery  ticks between two steps
 * computer.reaction   ticks before it notices someone else's new bomb
 * computer.wander     chance that a step is a random one
 * computer.attack     chance that it uses a chance to bomb a bug
 * computer.trap       looks for a bomb spot that leaves its target no way out
 */
const row = (news, seconds, bricks, bonuses, kinds, walkers, builders, enemyEvery, blockEvery, moveEvery, wander, trap) => ({
  news, seconds, bricks, bonuses, kinds, walkers, builders, enemyEvery, blockEvery,
  // Every computer notices your bomb late (reaction 9): one that sees it sooner
  // is hardly ever hit, and then rounds end in draws.
  computer: { moveEvery, reaction: 9, wander, trap, attack: 1 },
});

export const LEVELS = [
  //   news                          secs bricks bonus kinds walk build every block | move wander trap
  row('',                            180, 28,    0,    0,   0,    0,    0,    0,   2,    0.25, false),
  row('bonus: bigger blasts',        180, 32,    6,    1,   0,    0,    0,    0,   2,    0.20, true),
  row('enemy bugs, bonus: extra bomb', 240, 34,    7,    2,   1,    1,    5,    5,   1.8,  0.18, true),
  row('bonus: super bomb',           240, 36,    8,    3,   2,    1,    5,    5,   1.7,  0.15, true),
  row('faster enemy bugs',           240, 38,    8,    3,   2,    1,    4,    5,   1.6,  0.12, true),
  row('more builder bugs',           240, 39,    9,    3,   2,    2,    4,    5,   1.5,  0.10, true),
  row('more enemy bugs',             240, 40,    9,    3,   3,    2,    4,    4,   1.4,  0.08, true),
  row('a quicker computer',          240, 42,   10,    3,   3,    2,    3,    4,   1.25, 0.06, true),
  row('more bricks and bugs',        240, 44,   10,    3,   4,    2,    3,    4,   1.1,  0.04, true),
  row('the last level',              240, 46,   11,    3,   4,    3,    3,    4,   1,    0.02, true),
];

export const LAST_LEVEL = LEVELS.length;

export function levelSettings(level) {
  return LEVELS[Math.min(Math.max(level, 1), LAST_LEVEL) - 1];
}

/** "Level 3: enemy bugs" */
export function levelName(level) {
  const { news } = levelSettings(level);
  return news ? `Level ${level}: ${news}` : `Level ${level}`;
}

/**
 * The button after a round, and the level it leads to (null: the game is won).
 * One person moves on by winning; several move on after any round with a
 * winner. A draw is played again.
 */
export function afterRound({ result, people, level }) {
  if (result === 'draw' || (people === 1 && result !== 'person')) {
    return { label: 'Try again', level };
  }
  if (level < LAST_LEVEL) return { label: 'Next level', level: level + 1 };
  return { label: 'Finish', level: null };
}
