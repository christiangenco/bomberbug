import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { LEVELS, LAST_LEVEL, afterRound, levelName, levelSettings } from '../levels.js';
import { GameState } from '../GameState.js';
import App from '../../App.jsx';
import GameOver from '../../components/GameOver.jsx';
import { Brick } from '../../entities/Brick.js';
import { RandomBug } from '../../entities/RandomBug.js';
import { BlockBug } from '../../entities/BlockBug.js';
import { Location } from '../../engine/Location.js';
import { Grid } from '../../engine/Grid.js';

const all = (state, Type) => state.grid.getOccupiedLocations()
  .map(loc => state.grid.get(loc))
  .filter(entity => entity instanceof Type);

afterEach(() => vi.useRealTimers());

describe('the level table', () => {
  it('has 10 levels, and each has a board that follows it', () => {
    expect(LAST_LEVEL).toBe(10);
    LEVELS.forEach((settings, i) => {
      const state = new GameState({ playerCount: 4, level: i + 1 });
      const bricks = all(state, Brick);
      expect(bricks).toHaveLength(settings.bricks);
      expect(bricks.filter(b => b.getBonus())).toHaveLength(settings.bonuses);
      expect(all(state, RandomBug)).toHaveLength(settings.walkers + settings.builders);
      expect(all(state, BlockBug)).toHaveLength(settings.builders);
    });
  });

  it('adds one kind of bonus per level, and enemy bugs from level 3', () => {
    expect([1, 2, 3, 4, 5].map(l => levelSettings(l).kinds)).toEqual([0, 1, 2, 3, 3]);
    expect(LEVELS.map(l => l.walkers + l.builders > 0))
      .toEqual([false, false, true, true, true, true, true, true, true, true]);
  });

  it('makes the computer better level by level', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      const [a, b] = [LEVELS[i - 1].computer, LEVELS[i].computer];
      expect(b.moveEvery).toBeLessThanOrEqual(a.moveEvery);
      expect(b.wander).toBeLessThan(a.wander);
      expect(b.trap).toBe(true);
    }
  });

  it('keeps enemy bugs away from the corners', () => {
    for (let game = 0; game < 30; game++) {
      const state = new GameState({ playerCount: 4, level: 10 });
      for (const enemy of all(state, RandomBug)) {
        for (const spawn of state.getPlayerSpawnLocations()) {
          const { row, col } = enemy.location;
          expect(Math.abs(row - spawn.row) + Math.abs(col - spawn.col)).toBeGreaterThanOrEqual(4);
        }
      }
    }
  });

  it('names what is new', () => {
    expect(levelName(1)).toBe('Level 1');
    expect(levelName(3)).toBe('Level 3: enemy bugs, bonus: extra bomb');
  });

  it('lets a builder leave a block only every few steps', () => {
    const grid = new Grid(1, 20);
    const builder = new BlockBug(1, 3);
    builder.putSelfInGrid(grid, new Location(0, 0));
    for (let i = 0; i < 9; i++) builder.act();
    expect(builder.placedBlocks.length).toBeLessThanOrEqual(3);
    expect(builder.placedBlocks.length).toBeGreaterThan(0);
  });
});

describe('level steps', () => {
  it.each([
    [{ result: 'person', people: 1, level: 1 }, 'Next level', 2],
    [{ result: 'computer', people: 1, level: 4 }, 'Try again', 4],
    [{ result: 'draw', people: 1, level: 4 }, 'Try again', 4],
    [{ result: 'computer', people: 2, level: 4 }, 'Next level', 5],
    [{ result: 'person', people: 3, level: 4 }, 'Next level', 5],
    [{ result: 'draw', people: 2, level: 4 }, 'Try again', 4],
    [{ result: 'person', people: 1, level: 10 }, 'Finish', null],
    [{ result: 'computer', people: 1, level: 10 }, 'Try again', 10],
    [{ result: 'computer', people: 2, level: 10 }, 'Finish', null],
  ])('%j: %s', (round, label, level) => {
    expect(afterRound(round)).toEqual({ label, level });
  });

  it('the result page says what comes next and leads there', () => {
    const onNext = vi.fn();
    render(<GameOver result="person" winner={{ playerIndex: 0 }} people={1} level={2} onNext={onNext} />);
    expect(screen.getByText('Next: Level 3: enemy bugs, bonus: extra bomb')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next level' }));
    expect(onNext).toHaveBeenCalledWith(3);
  });

  it('goes from the menu to level 1, and after a draw plays level 1 again', () => {
    vi.useFakeTimers();
    render(<App />);
    // Two people and nobody moves: the round ends when the time is up.
    const people = screen.getByRole('group', { name: 'People' });
    fireEvent.click(people.querySelectorAll('button')[1]);
    fireEvent.click(screen.getByRole('group', { name: 'Computers' }).querySelectorAll('button')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Start Game' }));
    expect(screen.getByRole('heading', { name: 'Level 1' })).toBeTruthy();
    for (let i = 0; i < 600; i++) act(() => vi.advanceTimersByTime(300));
    act(() => vi.advanceTimersByTime(1000));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('heading', { name: 'Level 1' })).toBeTruthy();
  });
});
