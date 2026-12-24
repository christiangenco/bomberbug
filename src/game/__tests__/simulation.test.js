/**
 * Many full games without the page: computers against each other, and against
 * stand-ins for a person. Prints one line per kind of game and level;
 * fails if a game throws or never ends.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { GameState } from '../GameState.js';
import { ComputerPlayer } from '../ComputerPlayer.js';
import { LEVELS } from '../levels.js';
import { TICK_RATE } from '../constants.js';
import { Bomb } from '../../entities/Bomb.js';

const KINDS = [
  // Computers only. The bugs that count as "people" is none.
  { name: 'computers only', games: 300, people: 0, person: null },
  // Two stand-ins for a beginner: one sees a new bomb at once, one late.
  { name: 'careful beginner vs computers', games: 150, people: 1,
    person: { moveEvery: 2, reaction: 3, wander: 0.15, attack: 0.6 } },
  { name: 'careless beginner vs computers', games: 150, people: 1,
    person: { moveEvery: 2, reaction: 7, wander: 0.25, attack: 0.5 } },
  // A person who never touches a button: the computer has to come and get them.
  { name: 'idle person vs computers', games: 60, people: 1, person: null },
];

function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Play one game to the end; says who died by their own bomb. */
function play({ level, bugs, people, person, seed }) {
  const random = seeded(seed);
  vi.spyOn(Math, 'random').mockImplementation(random);
  const state = new GameState({ playerCount: bugs, computers: bugs - people, level, random });
  const standIn = person && new ComputerPlayer(state, state.players[0], { skill: person, random });

  let burning = null; // the bomb whose fire is spreading
  const spread = Bomb.prototype._explodeDirection;
  const spy = vi.spyOn(Bomb.prototype, '_explodeDirection').mockImplementation(function (direction) {
    const outer = burning;
    burning = this;
    spread.call(this, direction);
    burning = outer;
  });
  let deaths = 0;
  let ownBomb = 0;
  state._onDeath = (index) => {
    if (index < people) return; // count the computers only
    deaths++;
    if (burning?.owner === state.players[index]) ownBomb++;
  };

  let ticks = 0;
  while (!state.gameOver && ticks <= state.roundTicks) {
    standIn?.act();
    state.tick();
    ticks++;
  }
  spy.mockRestore();
  return { state, ticks, deaths, ownBomb };
}

afterEach(() => vi.restoreAllMocks());

describe.each(LEVELS.map((_, i) => i + 1))('level %i', (level) => {
  it.each(KINDS)('$name: every game ends', ({ name, games, people, person }) => {
    const results = [];
    for (let game = 0; game < games; game++) {
      results.push(play({ level, bugs: 2 + (game % 3), people, person, seed: level * 1000 + game }));
    }

    const lengths = results.map(r => r.ticks).sort((a, b) => a - b);
    const seconds = (index) => Math.round(lengths[index] * TICK_RATE / 1000);
    const sum = (value) => results.reduce((total, r) => total + value(r), 0);
    const deaths = sum(r => r.deaths);
    const ownBomb = sum(r => r.ownBomb);
    const ended = sum(r => Number(r.state.gameOver));
    process.stdout.write(
      `SIM level ${level}, ${name}: ${ended}/${games} ended`
      + `, seconds median ${seconds(games >> 1)}, 90% ${seconds(Math.floor(games * 0.9))}`
      + `, draws ${sum(r => Number(r.state.result === 'draw'))}`
      + ` (${Math.round(100 * sum(r => Number(r.state.result === 'draw')) / games)}%)`
      + `, out of time ${sum(r => Number(r.state.timeUp))}`
      + (people ? `, person won ${sum(r => Number(r.state.result === 'person'))}`
        + `, computer won ${sum(r => Number(r.state.result === 'computer'))}` : '')
      + `, computer deaths ${deaths}, by own bomb ${ownBomb}`
      + ` (${Math.round(100 * ownBomb / Math.max(1, deaths))}%)\n`,
    );
    expect(ended).toBe(games);
  }, 600000);
});
