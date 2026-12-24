import React, { useCallback, useEffect, useRef } from 'react';
import { Location } from '../engine/Location.js';

/** While an arrow is held, one step this often. */
export const REPEAT_MS = 200;

const ARROWS = [
  { name: 'up', label: 'Move up', sign: '▲', direction: Location.NORTH },
  { name: 'left', label: 'Move left', sign: '◀', direction: Location.WEST },
  { name: 'right', label: 'Move right', sign: '▶', direction: Location.EAST },
  { name: 'down', label: 'Move down', sign: '▼', direction: Location.SOUTH },
];

/**
 * On-screen arrows and bomb button, shown only on touch screens (CSS media
 * query). Controls Player 1. Pointer events, so that two thumbs work at once.
 *
 * @param enabled - false while the game is paused: the buttons do nothing
 * @param onAction - called after a button acted, so the screen redraws at once
 */
function TouchControls({ gameState, enabled = true, onAction }) {
  const held = useRef(null);  // the finger holding an arrow
  const timer = useRef(null);

  const stop = useCallback(() => {
    clearInterval(timer.current);
    held.current = null;
  }, []);

  useEffect(() => stop, [stop]);
  useEffect(() => {
    if (!enabled) stop();
  }, [enabled, stop]);

  const act = useCallback((action) => {
    const player = gameState && !gameState.gameOver ? gameState.players[0] : null;
    if (!player || player.grid === null) return;
    action(player);
    onAction?.();
  }, [gameState, onAction]);

  const press = (direction) => (event) => {
    if (!enabled) return;
    stop();
    held.current = event.pointerId;
    const step = () => act(player => player.move(direction));
    step();
    timer.current = setInterval(step, REPEAT_MS);
  };

  const release = (event) => {
    if (event.pointerId === held.current) stop();
  };

  const bomb = () => {
    if (enabled) act(player => player.placeBomb());
  };

  return (
    <div
      className="touch-controls"
      role="group"
      aria-label="Game controls"
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="touch-pad">
        {ARROWS.map(({ name, label, sign, direction }) => (
          <button
            key={name}
            className={`touch-btn touch-btn--${name}`}
            onPointerDown={press(direction)}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            aria-label={label}
          >{sign}</button>
        ))}
      </div>
      <button
        className="touch-btn touch-btn--bomb"
        onPointerDown={bomb}
        aria-label="Place bomb"
      >💣</button>
    </div>
  );
}

export default TouchControls;
