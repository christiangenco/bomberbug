import React from 'react';
import { PLAYER_COLORS } from '../game/constants.js';
import '../styles/Menu.css';

/** Who won, in words. */
export function resultText({ result, winner, people }) {
  if (result === 'computer') return 'The computer wins';
  if (result === 'person' && winner) {
    return people === 1 ? 'You win! 🎉' : `Player ${winner.playerIndex + 1} wins! 🎉`;
  }
  return 'It’s a draw 🤝';
}

/**
 * Game over screen: shows who won, with play again / menu buttons.
 */
function GameOver({ result, winner, people, timeUp, onRestart, onMenu }) {
  const color = winner ? PLAYER_COLORS[winner.playerIndex] : undefined;

  return (
    <div className="game-over">
      <h1>Game Over!</h1>

      {timeUp && <p className="game-over__note">Time is up.</p>}
      <p className="game-over__result" style={{ color }}>
        {resultText({ result, winner, people })}
      </p>

      <div className="game-over__buttons">
        <button onClick={onRestart}>Play Again</button>
        <button onClick={onMenu}>Main Menu</button>
      </div>
    </div>
  );
}

export default GameOver;
