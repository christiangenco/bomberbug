import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameState } from '../game/GameState.js';
import { useGameLoop } from '../game/useGameLoop.js';
import { useKeyboard } from '../game/useKeyboard.js';
import { TICK_RATE } from '../game/constants.js';
import { levelName } from '../game/levels.js';
import GridComponent from './Grid.jsx';
import HUD from './HUD.jsx';
import Controls from './Controls.jsx';
import TouchControls from './TouchControls.jsx';
import SoundControls from './SoundControls.jsx';
import DeathEffect from './DeathEffect.jsx';
import '../styles/Game.css';

/**
 * Main game container.
 * Creates GameState, sets up game loop + keyboard hooks,
 * renders Grid, HUD, Controls, pause button, touch controls,
 * screen shake, death animations, and sound controls.
 */
function Game({ people, computers, level = 1, onGameOver }) {
  const [gameState] = useState(
    () => new GameState({ playerCount: people + computers, computers, level }),
  );
  const [isRunning, setIsRunning] = useState(true);
  const [shake, setShake] = useState(false);
  const [deaths, setDeaths] = useState([]); // { id, row, col }
  const overTimer = useRef(null);
  const deathIdRef = useRef(0);

  // Wire up explosion callback for screen shake
  useEffect(() => {
    gameState._onExplosion = () => {
      setShake(true);
      setTimeout(() => setShake(false), 150);
    };

    gameState._onDeath = (playerIndex, loc) => {
      const id = ++deathIdRef.current;
      setDeaths(prev => [...prev, { id, row: loc.row, col: loc.col }]);
    };

    return () => {
      gameState._onExplosion = null;
      gameState._onDeath = null;
    };
  }, [gameState]);

  const removeDeathEffect = useCallback((id) => {
    setDeaths(prev => prev.filter(d => d.id !== id));
  }, []);

  // Game loop — returns { tick } counter that forces re-renders
  const { tick } = useGameLoop(gameState, isRunning);

  // Keyboard input — returns { inputTick } to trigger re-renders on key press
  const { inputTick } = useKeyboard(gameState, isRunning);

  // A touch move shows at once, not at the next tick
  const [touchTick, setTouchTick] = useState(0);
  const redraw = useCallback(() => setTouchTick(t => t + 1), []);

  // Combined render key so Grid always gets fresh data
  const renderTick = tick + inputTick + touchTick;

  // Pause when the page goes to the background
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) setIsRunning(false);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  // Check for game over. The timer is cleared only when the game screen goes
  // away: a later redraw must not cancel the way to the result page.
  useEffect(() => {
    if (gameState.gameOver && !overTimer.current) {
      setIsRunning(false);
      // Small delay so the final state renders before transition
      const { result, winner, timeUp } = gameState;
      overTimer.current = setTimeout(() => onGameOver({ result, winner, timeUp }), 600);
    }
  }, [tick, gameState, onGameOver]);
  useEffect(() => () => clearTimeout(overTimer.current), []);

  const togglePause = useCallback(() => {
    setIsRunning(r => !r);
  }, []);

  // Shown only when the end of the round is near
  const secondsLeft = Math.ceil((gameState.roundTicks - gameState.ticks) * TICK_RATE / 1000);

  return (
    <div className={`game${shake ? ' game--shake' : ''}`}>
      <div className="game__top">
        <h2 className="game__level">{levelName(level)}</h2>
        <HUD players={gameState.players} people={people} />
      </div>
      <div className="game__stage">
        <div className="game__grid-wrapper">
          <GridComponent grid={gameState.grid} renderTick={renderTick} />
          {deaths.map(d => (
            <DeathEffect
              key={d.id}
              row={d.row}
              col={d.col}
              gridRows={gameState.rows}
              gridCols={gameState.cols}
              onComplete={() => removeDeathEffect(d.id)}
            />
          ))}
        </div>
      </div>
      <div className="game__toolbar">
        <Controls playerCount={people} />
        {secondsLeft <= 30 && <span className="game__time" role="timer">⏱ {secondsLeft}s</span>}
        <button onClick={togglePause}>
          {isRunning ? '⏸ Pause' : '▶ Resume'}
        </button>
        <SoundControls />
      </div>
      <TouchControls gameState={gameState} enabled={isRunning} onAction={redraw} />
    </div>
  );
}

export default Game;
