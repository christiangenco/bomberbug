import { describe, it, expect } from 'vitest';
import { GameState } from '../GameState.js';
import { Location } from '../../engine/Location.js';
import { RandomBug } from '../../entities/RandomBug.js';
import { BlockBug } from '../../entities/BlockBug.js';

const kill = (state, ...indexes) => indexes.forEach(i => state.players[i].removeSelfFromGrid());

describe('players and computers', () => {
  it.each([[1, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 2], [3, 1], [4, 0]])(
    '%i people and %i computers', (people, computers) => {
      const state = new GameState({ playerCount: people + computers, computers });
      expect(state.players).toHaveLength(people + computers);
      expect(state.humans).toBe(people);
      expect(state.computerPlayers.map(c => c.bug.playerIndex))
        .toEqual(Array.from({ length: computers }, (_, i) => people + i));
    });
});

describe('the end of a round', () => {
  it('ends when every person is dead, although computers live', () => {
    const state = new GameState({ playerCount: 4, computers: 2 });
    kill(state, 0);
    state.checkWinCondition();
    expect(state.gameOver).toBe(false);
    kill(state, 1);
    state.checkWinCondition();
    expect(state).toMatchObject({ gameOver: true, result: 'computer', winner: null });
  });

  it('names the computer when it is the last bug', () => {
    const state = new GameState({ playerCount: 2, computers: 1 });
    kill(state, 0);
    state.checkWinCondition();
    expect(state).toMatchObject({ result: 'computer', winner: state.players[1] });
  });

  it('names the person who is last', () => {
    const state = new GameState({ playerCount: 3, computers: 1 });
    kill(state, 0, 2);
    state.checkWinCondition();
    expect(state).toMatchObject({ result: 'person', winner: state.players[1] });
  });

  it('goes on while a person and a computer live', () => {
    const state = new GameState({ playerCount: 3, computers: 2 });
    kill(state, 2);
    state.checkWinCondition();
    expect(state.gameOver).toBe(false);
  });

  it('is a draw when nobody is left', () => {
    const state = new GameState({ playerCount: 2, computers: 1 });
    kill(state, 0, 1);
    state.checkWinCondition();
    expect(state).toMatchObject({ result: 'draw', winner: null });
  });

  it('is a draw when the time is up', () => {
    const state = new GameState({ playerCount: 2 });
    for (let i = 0; i < state.roundTicks - 1; i++) state.tick();
    expect(state.gameOver).toBe(false);
    state.tick();
    expect(state).toMatchObject({ gameOver: true, timeUp: true, result: 'draw' });
  });
});

describe('enemy bugs block the way, as in the Java game', () => {
  it.each([RandomBug, BlockBug])('%o cannot be walked onto', (Enemy) => {
    const state = new GameState({ playerCount: 2 });
    const enemy = new Enemy();
    enemy.putSelfInGrid(state.grid, new Location(0, 1));
    state.players[0].move(Location.EAST);
    expect(state.players[0].location).toEqual(new Location(0, 0));
    expect(enemy.grid).toBe(state.grid);
  });
});
