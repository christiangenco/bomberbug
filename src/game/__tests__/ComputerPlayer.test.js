import { describe, it, expect } from 'vitest';
import { ComputerPlayer, dangerMap, reachable, key } from '../ComputerPlayer.js';
import { Grid } from '../../engine/Grid.js';
import { Location } from '../../engine/Location.js';
import { BomberBug } from '../../entities/BomberBug.js';
import { Bomb } from '../../entities/Bomb.js';
import { Brick } from '../../entities/Brick.js';
import { Wall } from '../../entities/Wall.js';
import { Bonus } from '../../entities/Bonus.js';
import { BlockBug } from '../../entities/BlockBug.js';

const at = (row, col) => new Location(row, col);
const skill = { moveEvery: 1, reaction: 0, wander: 0, attack: 1 };

/** A board from a picture: W wall, B brick, . empty, 0-3 a bug. */
function board(...rows) {
  const grid = new Grid(rows.length, rows[0].length);
  const players = [];
  rows.forEach((line, r) => [...line].forEach((ch, c) => {
    if (ch === 'W') new Wall().putSelfInGrid(grid, at(r, c));
    if (ch === 'B') new Brick().putSelfInGrid(grid, at(r, c));
    if (ch >= '0' && ch <= '3') {
      players[ch] = new BomberBug({ playerIndex: Number(ch) });
      players[ch].putSelfInGrid(grid, at(r, c));
    }
  }));
  return { grid, players };
}

function drop(grid, row, col, timer = 10, radius = 2) {
  const bomb = new Bomb(timer, radius);
  bomb.putSelfInGrid(grid, at(row, col));
  return bomb;
}

const bombsOn = (grid) => grid.getOccupiedLocations()
  .map(l => grid.get(l)).filter(e => e instanceof Bomb);

/** Run the computer and the bombs, as GameState does each tick. */
function ticks(computer, grid, count) {
  for (let i = 0; i < count; i++) {
    computer.act();
    for (const bomb of bombsOn(grid)) bomb.act();
  }
}

describe('danger cells', () => {
  it('covers the blast, stopped by walls and by the first brick', () => {
    const { grid } = board(
      '.......',
      '.W.W.W.',
      '.....B.',
    );
    drop(grid, 2, 3, 5);
    const danger = dangerMap(grid, bombsOn(grid));
    expect([...danger.keys()].sort()).toEqual(['2,1', '2,2', '2,3', '2,4', '2,5']);
    expect(danger.get('2,1')).toEqual([5]);
  });

  it('a super bomb goes through bricks', () => {
    const { grid } = board('.B...');
    drop(grid, 0, 0, 5, 3).isSuperBomb = true;
    const danger = dangerMap(grid, bombsOn(grid));
    expect(danger.has('0,3')).toBe(true);
  });

  it('gives chained bombs the time of the first one', () => {
    const { grid } = board('.........');
    drop(grid, 0, 0, 2);
    drop(grid, 0, 2, 9);
    drop(grid, 0, 4, 9);
    const danger = dangerMap(grid, bombsOn(grid));
    expect(Math.min(...danger.get('0,6'))).toBe(2);
  });

  it('knows that a later blast gets past a brick broken earlier', () => {
    const { grid } = board(
      '...B.',
      '.....',
    );
    drop(grid, 0, 4, 2, 1);        // breaks the brick first
    drop(grid, 0, 1, 8, 3);        // then this one reaches beyond it
    expect(dangerMap(grid, bombsOn(grid)).has('0,3')).toBe(true);
    expect(dangerMap(grid, bombsOn(grid)).get('0,4')).toContain(8);
  });

  it('reaches past a wall that a BlockBug built', () => {
    const { grid } = board('.....');
    const builder = new BlockBug();
    builder.putSelfInGrid(grid, at(0, 1));
    const wall = new Wall();
    wall.putSelfInGrid(grid, at(0, 2));
    builder.placedBlocks.push(wall);
    drop(grid, 0, 0, 5, 3);
    expect(dangerMap(grid, bombsOn(grid)).has('0,3')).toBe(true);
  });
});

describe('the way out', () => {
  it('does not count a cell that cannot be reached in time', () => {
    const { grid, players } = board(
      '0....',
      'WWWW.',
    );
    drop(grid, 0, 1, 2, 2);
    players[0].removeSelfFromGrid();
    const far = dangerMap(grid, bombsOn(grid));
    expect(reachable(grid, at(0, 0), far, 1).size).toBe(0);
  });

  it('runs out of a blast, chain included, before it goes off', () => {
    const { grid, players } = board(
      '.....0...',
      '.W.W.W.W.',
      '.........',
    );
    drop(grid, 0, 0, 5);
    drop(grid, 0, 2, 9);
    drop(grid, 0, 4, 9);   // reaches the bug, and goes off with the first
    const computer = new ComputerPlayer({ players }, players[0], { skill });
    ticks(computer, grid, 8);
    expect(players[0].grid).toBe(grid);
  });

  it('takes a bonus that is near', () => {
    const { grid, players } = board('0....1');
    new Bonus(Bonus.ADD_BOMBS).putSelfInGrid(grid, at(0, 2));
    players[1].removeSelfFromGrid();
    const computer = new ComputerPlayer({ players }, players[0], { skill });
    ticks(computer, grid, 3);
    expect(players[0].maxBombs).toBe(2);
  });
});

describe('placing bombs', () => {
  it('never places one without a way out', () => {
    // A dead end: the whole corridor is in the blast.
    const { grid, players } = board(
      '0.BW',
      'WWWW',
    );
    const computer = new ComputerPlayer({ players }, players[0], { skill });
    ticks(computer, grid, 30);
    expect(bombsOn(grid)).toHaveLength(0);
    expect(players[0]._placeBombFlag).toBe(false);
    expect(players[0].grid).toBe(grid);
  });

  it('breaks a brick when it can get away, and lives', () => {
    const { grid, players } = board(
      '0.B',
      '.W.',
      '...',
    );
    const computer = new ComputerPlayer({ players }, players[0], { skill });
    ticks(computer, grid, 30);
    expect(grid.get(at(0, 2))).toBeNull();
    expect(players[0].grid).toBe(grid);
  });

  it('bombs another bug, person or computer alike', () => {
    const { grid, players } = board(
      '0..1',
      '.W.W',
      '....',
    );
    const computer = new ComputerPlayer({ players }, players[0], { skill });
    ticks(computer, grid, 30);
    expect(players[1].grid).toBeNull();
    expect(players[0].grid).toBe(grid);
  });

  it('goes for the spot that leaves a bug no way out', () => {
    // Bug 1 sits at the end of a dead end: a bomb at its mouth traps it.
    const { grid, players } = board(
      '.0...',
      'W.WWW',
      '.....',
      'WW.WW',
      'WW1WW',
    );
    players[1].removeSelfFromGrid();
    players[1].putSelfInGrid(grid, at(4, 2));
    const computer = new ComputerPlayer({ players }, players[0], {
      skill: { ...skill, attack: 0, trap: true },
    });
    ticks(computer, grid, 30);
    expect(players[1].grid).toBeNull();
    expect(players[0].grid).toBe(grid);
  });

  it('takes at most one step per tick, and waits between steps when slow', () => {
    const { players } = board('0......1');
    const computer = new ComputerPlayer({ players }, players[0], {
      skill: { ...skill, moveEvery: 3 },
    });
    const columns = [];
    for (let i = 0; i < 6; i++) {
      computer.act();
      columns.push(players[0].location.col);
    }
    expect(columns).toEqual([1, 1, 1, 2, 2, 2]);
    expect(key(players[0].location)).toBe('0,2');
  });
});
