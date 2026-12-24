import { Grid } from '../engine/Grid.js';
import { Location } from '../engine/Location.js';
import { Wall } from '../entities/Wall.js';
import { Brick } from '../entities/Brick.js';
import { Bonus } from '../entities/Bonus.js';
import { BomberBug } from '../entities/BomberBug.js';
import { RandomBug } from '../entities/RandomBug.js';
import { BlockBug } from '../entities/BlockBug.js';
import { Bomb } from '../entities/Bomb.js';
import { Fire } from '../entities/Fire.js';
import { soundManager } from './SoundManager.js';
import { ComputerPlayer } from './ComputerPlayer.js';
import { levelSettings } from './levels.js';
import {
  GRID_ROWS,
  GRID_COLS,
  PLAYER_COLORS,
  TICK_RATE,
} from './constants.js';

/**
 * Manages overall game state and level generation.
 */
export class GameState {
  /**
   * @param {object} options
   * @param {number} options.playerCount - Number of players (1-4), computers included
   * @param {number} [options.computers] - How many of them the computer steers (the last ones)
   * @param {() => number} [options.random] - Random numbers for the computers
   * @param {number} options.level - Current difficulty level (1+)
   * @param {number} [options.rows] - Grid rows (default GRID_ROWS)
   * @param {number} [options.cols] - Grid cols (default GRID_COLS)
   */
  constructor({ playerCount = 2, computers = 0, level = 1, rows, cols, random = Math.random } = {}) {
    this.playerCount = Math.max(1, Math.min(4, playerCount));
    this.computers = Math.max(0, Math.min(this.playerCount, computers));
    /** People are players 0 to humans-1; the computer steers the rest. */
    this.humans = this.playerCount - this.computers;
    this.random = random;
    this.level = Math.max(1, level);
    this.rows = rows ?? GRID_ROWS;
    this.cols = cols ?? GRID_COLS;

    // Ensure odd dimensions for wall pattern
    if (this.rows % 2 === 0) this.rows++;
    if (this.cols % 2 === 0) this.cols++;
    // Minimum 5x5
    this.rows = Math.max(5, this.rows);
    this.cols = Math.max(5, this.cols);

    this.grid = null;
    this.players = [];
    this.gameOver = false;
    this.winner = null;
    /** 'person', 'computer' or 'draw' once the round is over. */
    this.result = null;

    /** Callbacks for UI effects. Set by Game component. */
    this._onExplosion = null;
    this._onDeath = null;

    this.generateLevel();
  }

  /**
   * Returns spawn locations for corners.
   * P0=top-left, P1=bottom-right, P2=top-right, P3=bottom-left
   */
  getPlayerSpawnLocations() {
    return [
      new Location(0, 0),                           // P0: top-left
      new Location(this.rows - 1, this.cols - 1),   // P1: bottom-right
      new Location(0, this.cols - 1),                // P2: top-right
      new Location(this.rows - 1, 0),                // P3: bottom-left
    ];
  }

  /**
   * Returns locations that should NOT have bricks (spawn areas).
   * Each corner has 3 cells that must stay empty so players can escape.
   */
  getTabooLocations() {
    const r = this.rows - 1;
    const c = this.cols - 1;

    // Each spawn corner: the corner itself + 2 adjacent cells
    const allTaboo = [
      // P0: top-left
      new Location(0, 0), new Location(0, 1), new Location(1, 0),
      // P1: bottom-right
      new Location(r, c), new Location(r - 1, c), new Location(r, c - 1),
      // P2: top-right
      new Location(0, c), new Location(0, c - 1), new Location(1, c),
      // P3: bottom-left
      new Location(r, 0), new Location(r, 1), new Location(r - 1, 0),
    ];

    // Return taboo zones for the number of players in use
    // Always reserve all 4 corners to keep the grid symmetric
    return allTaboo;
  }

  /**
   * Generates a new level: walls, bricks, bonuses, players, enemies.
   */
  generateLevel() {
    this.grid = new Grid(this.rows, this.cols);
    this.players = [];
    this.gameOver = false;
    this.winner = null;
    this.result = null;
    this.ticks = 0;
    this.timeUp = false;

    // 1. Place Walls at every position where BOTH row AND col are odd
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (r % 2 === 1 && c % 2 === 1) {
          const wall = new Wall();
          wall.putSelfInGrid(this.grid, new Location(r, c));
        }
      }
    }

    // 2. Calculate taboo locations (set of "row,col" strings for fast lookup)
    const taboo = new Set(
      this.getTabooLocations().map(loc => `${loc.row},${loc.col}`)
    );

    // 3. Everything else that changes with the level
    const settings = levelSettings(this.level);
    const brickCount = settings.bricks;

    // 4. Place Bricks randomly
    const bricks = [];
    let attempts = 0;
    const maxAttempts = this.rows * this.cols * 10; // safety limit
    while (bricks.length < brickCount && attempts < maxAttempts) {
      attempts++;
      const r = Math.floor(Math.random() * this.rows);
      const c = Math.floor(Math.random() * this.cols);

      // Must not be at a wall position (both odd)
      if (r % 2 === 1 && c % 2 === 1) continue;

      // Must not be in a taboo zone
      if (taboo.has(`${r},${c}`)) continue;

      // Must be empty
      const loc = new Location(r, c);
      if (this.grid.get(loc) !== null) continue;

      const brick = new Brick();
      brick.putSelfInGrid(this.grid, loc);
      bricks.push(brick);
    }

    // 5. Hide Bonuses in some Bricks (none on level 1)
    if (settings.kinds > 0) {
      const availableTypes = Bonus.TYPES.slice(0, settings.kinds);

      // Pick random bricks to hide bonuses in
      const shuffled = [...bricks].sort(() => Math.random() - 0.5);
      const count = Math.min(settings.bonuses, shuffled.length);
      for (let i = 0; i < count; i++) {
        const type = availableTypes[Math.floor(Math.random() * availableTypes.length)];
        shuffled[i].setBonus(new Bonus(type));
      }
    }

    // 6. Spawn players in corners
    const spawnLocations = this.getPlayerSpawnLocations();
    for (let i = 0; i < this.playerCount; i++) {
      const player = new BomberBug({
        color: PLAYER_COLORS[i],
        playerIndex: i,
      });
      // Wire up death callback for death animations
      player._onDeath = (playerIndex, loc) => {
        if (typeof this._onDeath === 'function') {
          this._onDeath(playerIndex, loc);
        }
      };
      player.putSelfInGrid(this.grid, spawnLocations[i]);
      this.players.push(player);
    }

    const { seconds, computer: skill } = settings;
    this.roundTicks = Math.round(seconds * 1000 / TICK_RATE);
    this.computerPlayers = this.players.slice(this.humans)
      .map(bug => new ComputerPlayer(this, bug, { skill, random: this.random }));

    // 7. Enemy bugs, none of them close to a starting corner
    const nearSpawn = new Set();
    for (const loc of this.grid.getEmptyLocations()) {
      if (spawnLocations.some(s => Math.abs(s.row - loc.row) + Math.abs(s.col - loc.col) < 4)) {
        nearSpawn.add(`${loc.row},${loc.col}`);
      }
    }
    const enemies = [
      ...Array.from({ length: settings.walkers }, () => new RandomBug(settings.enemyEvery)),
      ...Array.from({ length: settings.builders },
        () => new BlockBug(settings.enemyEvery, settings.blockEvery)),
    ];
    for (const enemy of enemies) {
      const loc = this._getRandomEmptyNonTaboo(nearSpawn);
      if (loc) enemy.putSelfInGrid(this.grid, loc);
    }
  }

  /**
   * Find a random empty location that is not in the taboo set.
   */
  _getRandomEmptyNonTaboo(tabooSet) {
    const empty = this.grid.getEmptyLocations().filter(
      loc => !tabooSet.has(`${loc.row},${loc.col}`)
    );
    if (empty.length === 0) return null;
    return empty[Math.floor(Math.random() * empty.length)];
  }

  /**
   * Check win condition after each tick.
   * Count living players (those still in the grid). The round is over when 1
   * or fewer remain, or when every person is dead, even if computers live.
   */
  checkWinCondition() {
    if (this.gameOver) return;

    const alive = this.players.filter(p => p.grid !== null);
    const peopleAlive = alive.some(p => p.playerIndex < this.humans);
    const peopleOut = this.humans > 0 && !peopleAlive;

    if (alive.length <= 1 || peopleOut) {
      this.gameOver = true;
      this.winner = alive.length === 1 ? alive[0] : null;
      if (alive.length === 0) this.result = 'draw';
      else this.result = peopleAlive ? 'person' : 'computer';
      soundManager.play('game_over');
    }
  }

  /**
   * Tick: call act() on all dynamic entities (Bombs, RandomBugs, etc.),
   * then check win condition.
   */
  tick() {
    if (this.gameOver) return;

    // Computers move first, so they can still step out of a bomb on its last tick.
    for (const computer of this.computerPlayers) computer.act();

    // Collect all entities that can act.
    // We snapshot the list before iterating since act() can modify the grid.
    const actors = this.grid.getOccupiedLocations()
      .map(loc => this.grid.get(loc))
      .filter(entity => entity !== null && typeof entity.act === 'function');

    // Only act on entities that have meaningful act() implementations
    // (Bombs, RandomBugs, BlockBugs — not Walls, Bricks, Bonuses, Fire, or BomberBugs)
    for (const actor of actors) {
      // Skip entities removed during this tick
      if (actor.grid === null) continue;
      if (actor instanceof Bomb) {
        // Attach explosion callback if not yet set
        if (!actor._onDetonate && typeof this._onExplosion === 'function') {
          actor._onDetonate = () => this._onExplosion();
        }
        actor.act();
      } else if (actor instanceof RandomBug) { // BlockBug extends RandomBug
        actor.act();
      }
    }

    this.checkWinCondition();

    if (!this.gameOver && ++this.ticks >= this.roundTicks) {
      this.gameOver = true;
      this.timeUp = true;
      this.result = 'draw';
      soundManager.play('game_over');
    }
  }

  /**
   * Reset and start a new game with the same settings.
   */
  reset() {
    this.generateLevel();
  }
}
