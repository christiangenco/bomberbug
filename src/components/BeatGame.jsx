import React from 'react';
import { LAST_LEVEL } from '../game/levels.js';
import '../styles/Menu.css';

/** Shown after the last level. */
function BeatGame({ onMenu }) {
  return (
    <div className="game-over">
      <h1>🏆 You beat the game!</h1>
      <p className="game-over__note">All {LAST_LEVEL} levels are done.</p>
      <div className="game-over__buttons">
        <button onClick={onMenu}>Main Menu</button>
      </div>
    </div>
  );
}

export default BeatGame;
