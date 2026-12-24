import React from 'react';
import { PLAYER_COLORS } from '../game/constants.js';
import { afterRound, levelName } from '../game/levels.js';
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
 * After a round: who won, and on to the next level or the same one again.
 */
function GameOver({ result, winner, people, level, timeUp, onNext, onMenu }) {
  const color = winner ? PLAYER_COLORS[winner.playerIndex] : undefined;
  const next = afterRound({ result, people, level });

  return (
    <div className="game-over">
      <h1>Game Over!</h1>
      <p className="game-over__note">Level {level}</p>

      {timeUp && <p className="game-over__note">Time is up.</p>}
      <p className="game-over__result" style={{ color }}>
        {resultText({ result, winner, people })}
      </p>

      {next.level > level && <p className="game-over__note">Next: {levelName(next.level)}</p>}

      <div className="game-over__buttons">
        <button onClick={() => onNext(next.level)}>{next.label}</button>
        <button onClick={onMenu}>Main Menu</button>
      </div>
    </div>
  );
}

export default GameOver;
