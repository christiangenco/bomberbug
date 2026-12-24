/**
 * The thinking of a computer opponent. It steers a normal BomberBug with the
 * same move() and placeBomb() a person uses, at most one move per tick.
 *
 * Fire only kills at the moment a bomb explodes (walking into it later is
 * harmless), so "danger" is: which cells explode, and in how many ticks.
 */
import { Location } from '../engine/Location.js';
import { Wall } from '../entities/Wall.js';
import { Brick } from '../entities/Brick.js';
import { Bomb } from '../entities/Bomb.js';
import { Bonus } from '../entities/Bonus.js';
import { Fire } from '../entities/Fire.js';
import { BomberBug } from '../entities/BomberBug.js';
import { RandomBug } from '../entities/RandomBug.js';
import { BlockBug } from '../entities/BlockBug.js';
import { BOMB_TIMER } from './constants.js';

const DIRECTIONS = [Location.NORTH, Location.EAST, Location.SOUTH, Location.WEST];
const NEAR_BONUS = 8; // steps

export const key = (loc) => `${loc.row},${loc.col}`;

const entitiesOf = (grid, Type) => grid.getOccupiedLocations()
  .map(loc => grid.get(loc))
  .filter(entity => entity instanceof Type);

/** Walls that a BlockBug built vanish when it dies, so a blast may get through. */
function vanishingWalls(grid) {
  return new Set(entitiesOf(grid, BlockBug).flatMap(bug => bug.placedBlocks));
}

/** The cells one bomb burns, and the bricks it breaks. */
export function blast(grid, origin, radius, isSuper, broken = new Set(), vanishing = vanishingWalls(grid)) {
  const cells = [];
  const bricks = [];
  for (const direction of DIRECTIONS) {
    let loc = origin;
    for (let i = 0; i < radius; i++) {
      loc = loc.adjacentLocation(direction);
      if (!grid.isValid(loc)) break;
      const occupant = grid.get(loc);
      if (occupant instanceof Wall && !vanishing.has(occupant)) break;
      cells.push(loc);
      if (occupant instanceof Brick && !broken.has(key(loc))) {
        bricks.push(loc);
        if (!isSuper) break;
      }
    }
  }
  return { cells, bricks };
}

/**
 * When each cell explodes, chain explosions included.
 * @param bombs - [{ location, radius, isSuperBomb, timer }]; timer 1 = this tick
 * @returns Map of cell key to a list of ticks
 */
export function dangerMap(grid, bombs) {
  const pending = bombs.map(b => ({
    location: b.location, radius: b.radius, isSuper: b.isSuperBomb, time: b.timer,
  }));
  const byCell = new Map(pending.map(b => [key(b.location), b]));
  const danger = new Map();
  const broken = new Set();
  const vanishing = vanishingWalls(grid);
  const add = (loc, time) => {
    const times = danger.get(key(loc));
    if (times) times.push(time);
    else danger.set(key(loc), [time]);
  };

  while (pending.length) {
    let first = 0;
    for (let i = 1; i < pending.length; i++) {
      if (pending[i].time < pending[first].time) first = i;
    }
    const [bomb] = pending.splice(first, 1);
    const { cells, bricks } = blast(grid, bomb.location, bomb.radius, bomb.isSuper, broken, vanishing);
    add(bomb.location, bomb.time);
    for (const cell of cells) {
      add(cell, bomb.time);
      const other = byCell.get(key(cell));
      if (other && other.time > bomb.time) other.time = bomb.time; // chain
    }
    for (const brick of bricks) broken.add(key(brick));
  }
  return danger;
}

/**
 * Every cell the bug can reach and then stay on without burning.
 * A step is taken every `every` ticks; step k covers ticks
 * (k-1)*every+1 to k*every.
 *
 * @param options.blocked - cell keys that cannot be entered (a bomb about to fall)
 * @param options.mustMove - the first step may not be "wait"
 * @returns Map of cell key to { location, steps, first } (first: direction or null = wait)
 */
export function reachable(grid, start, danger, every, { blocked = new Set(), mustMove = false, random = Math.random } = {}) {
  const found = new Map();
  const times = (loc) => danger.get(key(loc)) ?? [];
  const last = Math.max(0, ...[...danger.values()].flat());
  const limit = Math.ceil(last / every) + 30;

  const open = (loc) => {
    if (!grid.isValid(loc) || blocked.has(key(loc))) return false;
    if (loc.equals(start)) return true;
    const occupant = grid.get(loc);
    return occupant === null || occupant instanceof Bonus || occupant instanceof Fire;
  };

  if (!mustMove && !times(start).length) {
    found.set(key(start), { location: start, steps: 0, first: null });
  }

  let frontier = [{ location: start, first: null }];
  for (let step = 1; step <= limit && frontier.length; step++) {
    const from = (step - 1) * every + 1;
    const to = step * every;
    const seen = new Set();
    const next = [];
    for (const node of frontier) {
      for (const direction of [null, ...shuffled(DIRECTIONS, random)]) {
        if (direction === null && mustMove && step === 1) continue;
        const location = direction === null ? node.location : node.location.adjacentLocation(direction);
        const cell = key(location);
        if (seen.has(cell) || (direction !== null && !open(location))) continue;
        if (times(location).some(t => t >= from && t <= to)) continue;
        seen.add(cell);
        const first = step === 1 ? direction : node.first;
        next.push({ location, first });
        if (!found.has(cell) && times(location).every(t => t < from)) {
          found.set(cell, { location, steps: step, first });
        }
      }
    }
    // Once the last explosion is over this is a plain search: only the cells
    // found just now can lead anywhere new.
    frontier = from > last
      ? next.filter(n => found.get(key(n.location)).steps === step)
      : next;
  }
  return found;
}

function shuffled(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const distance = (a, b) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col);

const byScore = (a, b) => a.score - b.score;

export class ComputerPlayer {
  /**
   * @param game - GameState (read for the other players)
   * @param bug - the BomberBug to steer
   * @param options.skill - the `computer` row of the level table
   * @param options.random - random numbers, so that a test can repeat a game
   */
  constructor(game, bug, { skill, random = Math.random }) {
    this.game = game;
    this.bug = bug;
    this.skill = skill;
    this.random = random;
    this.wait = 1; // ticks until the next step; a fraction carries over
    /** Plans are made as if every step took a whole number of ticks. */
    this.every = Math.ceil(skill.moveEvery);
  }

  /** Called once per game tick, before the bombs count down. */
  act() {
    const { bug, skill } = this;
    if (bug.grid === null) return;
    if (--this.wait > 1e-9) return;
    this.wait += skill.moveEvery;

    const grid = bug.grid;
    const here = bug.location;
    const bombs = entitiesOf(grid, Bomb).filter(b => !b.exploding);
    const noticed = bombs.filter(b => b.owner === bug || BOMB_TIMER - b.timer >= skill.reaction);
    const danger = dangerMap(grid, noticed);
    const reach = reachable(grid, here, danger, this.every, { random: this.random });

    if (danger.has(key(here))) {
      this._flee(reach, danger);
      return;
    }
    if (this._bombHere(bombs, danger)) return;
    if (this.random() < skill.wander) {
      this._wander(danger);
      return;
    }
    const target = this._chooseTarget(reach, bombs, danger);
    if (target) this._step(target.first);
  }

  _step(direction) {
    if (direction !== null && direction !== undefined) this.bug.move(direction);
  }

  _flee(reach, danger) {
    const safe = [...reach.values()].sort((a, b) => a.steps - b.steps)[0];
    if (safe) {
      this._step(safe.first);
      return;
    }
    // No way out: go wherever explodes last.
    const here = this.bug.location;
    const soonest = (loc) => Math.min(Infinity, ...(danger.get(key(loc)) ?? []));
    const options = this._openNeighbors().filter(n => soonest(n.location) > soonest(here));
    if (options.length) this._step(options[0].direction);
  }

  _openNeighbors() {
    const { grid, location } = this.bug;
    return shuffled(DIRECTIONS, this.random)
      .map(direction => ({ direction, location: location.adjacentLocation(direction) }))
      .filter(({ location: loc }) => {
        if (!grid.isValid(loc)) return false;
        const occupant = grid.get(loc);
        return occupant === null || occupant instanceof Bonus || occupant instanceof Fire;
      });
  }

  _wander(danger) {
    const options = this._openNeighbors().filter(n => !danger.has(key(n.location)));
    if (options.length) this._step(options[0].direction);
  }

  _hasBomb() {
    this.bug.updateBombCount();
    return this.bug.bombs.length < this.bug.maxBombs;
  }

  /** What a bomb dropped on this cell would hit. */
  _worth(location, danger) {
    const { bug } = this;
    const { cells, bricks } = blast(bug.grid, location, bug.bombRadius, bug.hasSuperBomb);
    return {
      bug: cells.some(cell => {
        const occupant = bug.grid.get(cell);
        return occupant !== bug && (occupant instanceof BomberBug || occupant instanceof RandomBug);
      }),
      // A brick that is going to break anyway is not worth a bomb.
      brick: bricks.some(brick => !danger.has(key(brick))),
    };
  }

  /** The way out after a bomb falls on `location`, or null. */
  _escape(location, bombs) {
    const { bug } = this;
    const mine = {
      location, radius: bug.bombRadius, isSuperBomb: bug.hasSuperBomb, timer: BOMB_TIMER,
    };
    const ways = reachable(bug.grid, location, dangerMap(bug.grid, [...bombs, mine]), this.every, {
      blocked: new Set([key(location)]), mustMove: true, random: this.random,
    });
    return [...ways.values()].sort((a, b) => a.steps - b.steps)[0] ?? null;
  }

  /** Would a bomb here leave another bug no way out? */
  _traps(location, bombs) {
    const { bug, game } = this;
    const mine = {
      location, radius: bug.bombRadius, isSuperBomb: bug.hasSuperBomb, timer: BOMB_TIMER,
    };
    const { cells } = blast(bug.grid, location, mine.radius, mine.isSuperBomb);
    const targets = game.players.filter(p => p !== bug && p.grid !== null
      && cells.some(cell => cell.equals(p.location)));
    if (!targets.length) return false;
    const danger = dangerMap(bug.grid, [...bombs, mine]);
    return targets.some(target => reachable(bug.grid, target.location, danger, 2, {
      blocked: new Set([key(location)]), random: this.random,
    }).size === 0);
  }

  /** Arm and step away: the bomb falls on the cell the bug leaves. */
  _bombHere(bombs, danger) {
    if (!this._hasBomb()) return false;
    const here = this.bug.location;
    const worth = this._worth(here, danger);
    const trap = this.skill.trap && worth.bug && this._traps(here, bombs);
    if (!trap && !worth.brick && !(worth.bug && this.random() < this.skill.attack)) return false;
    const way = this._escape(here, bombs);
    if (!way) return false;
    this.bug.placeBomb();
    this.bug.move(way.first);
    return true;
  }

  /**
   * A near bonus, else a place to bomb a bug, else a brick on the way to one,
   * else closer to a bug. Every other bug counts, person or computer.
   */
  _chooseTarget(reach, bombs, danger) {
    const { bug, game } = this;
    const others = game.players.filter(p => p !== bug && p.grid !== null);
    const nearest = (loc) => Math.min(99, ...others.map(p => distance(loc, p.location)));
    const cells = [...reach.values()];

    const bonus = cells
      .filter(c => c.steps <= NEAR_BONUS && bug.grid.get(c.location) instanceof Bonus)
      .sort((a, b) => a.steps - b.steps)[0];
    if (bonus) return bonus;

    if (this._hasBomb()) {
      const spots = [];
      for (const cell of cells) {
        if (cell.steps === 0) continue;
        const worth = this._worth(cell.location, danger);
        if (this.skill.trap && worth.bug && cell.steps <= 4 && this._traps(cell.location, bombs)) {
          spots.push({ ...cell, score: cell.steps - 30 });
        } else if (worth.bug) spots.push({ ...cell, score: cell.steps - 6 });
        else if (worth.brick) spots.push({ ...cell, score: cell.steps + nearest(cell.location) / 2 });
      }
      spots.sort(byScore);
      for (const spot of spots.slice(0, 6)) {
        if (this._escape(spot.location, bombs)) return spot;
      }
    }

    return cells
      .map(c => ({ ...c, score: nearest(c.location) * 100 + c.steps }))
      .sort(byScore)[0] ?? null;
  }
}
