import React, { useState, useCallback, useEffect } from 'react';
import Menu from './components/Menu.jsx';
import Game from './components/Game.jsx';
import GameOver from './components/GameOver.jsx';
import BeatGame from './components/BeatGame.jsx';
import { soundManager } from './game/SoundManager.js';
import { SOUNDS } from './game/constants.js';
import './styles/Game.css';

/**
 * Root component: manages screen transitions between menu, game, and game-over.
 */
function App() {
  const [screen, setScreen] = useState('menu');      // 'menu' | 'game' | 'gameover' | 'won'
  const [level, setLevel] = useState(1);
  const [setup, setSetup] = useState({ people: 1, computers: 1 });
  const [outcome, setOutcome] = useState(null);      // { result, winner, timeUp }
  // Key to force-remount <Game> on restart
  const [gameKey, setGameKey] = useState(0);

  useEffect(() => {
    soundManager.preload(SOUNDS);
    return soundManager.listen();
  }, []);

  /** Start a fresh round of a level. */
  const play = useCallback((nextLevel) => {
    setLevel(nextLevel);
    setOutcome(null);
    setGameKey(k => k + 1);
    setScreen('game');
  }, []);

  const handleStart = useCallback((people, computers) => {
    setSetup({ people, computers });
    play(1);
  }, [play]);

  const handleGameOver = useCallback((o) => {
    setOutcome(o);
    setScreen('gameover');
  }, []);

  /** The button after a round; no level left means the game is won. */
  const handleNext = useCallback((nextLevel) => {
    if (nextLevel === null) setScreen('won');
    else play(nextLevel);
  }, [play]);

  const handleMenu = useCallback(() => {
    setScreen('menu');
  }, []);

  return (
    <div className={`app app--${screen}`}>
      {screen === 'menu' && (
        <Menu
          onStart={handleStart}
          initialPeople={setup.people}
          initialComputers={setup.computers}
        />
      )}
      {screen === 'game' && (
        <Game
          key={gameKey}
          people={setup.people}
          computers={setup.computers}
          level={level}
          onGameOver={handleGameOver}
        />
      )}
      {screen === 'gameover' && (
        <GameOver
          {...outcome}
          people={setup.people}
          level={level}
          onNext={handleNext}
          onMenu={handleMenu}
        />
      )}
      {screen === 'won' && <BeatGame onMenu={handleMenu} />}
    </div>
  );
}

export default App;
