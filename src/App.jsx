import React, { useState, useCallback, useEffect } from 'react';
import Menu from './components/Menu.jsx';
import Game from './components/Game.jsx';
import GameOver from './components/GameOver.jsx';
import { soundManager } from './game/SoundManager.js';
import { SOUNDS } from './game/constants.js';
import './styles/Game.css';

/**
 * Root component: manages screen transitions between menu, game, and game-over.
 */
function App() {
  const [screen, setScreen] = useState('menu');      // 'menu' | 'game' | 'gameover'
  const [setup, setSetup] = useState({ people: 1, computers: 1 });
  const [outcome, setOutcome] = useState(null);      // { result, winner, timeUp }
  // Key to force-remount <Game> on restart
  const [gameKey, setGameKey] = useState(0);

  useEffect(() => {
    soundManager.preload(SOUNDS);
    return soundManager.listen();
  }, []);

  const play = useCallback(() => {
    setOutcome(null);
    setGameKey(k => k + 1);
    setScreen('game');
  }, []);

  const handleStart = useCallback((people, computers) => {
    setSetup({ people, computers });
    play();
  }, [play]);

  const handleGameOver = useCallback((o) => {
    setOutcome(o);
    setScreen('gameover');
  }, []);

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
          onGameOver={handleGameOver}
        />
      )}
      {screen === 'gameover' && (
        <GameOver
          {...outcome}
          people={setup.people}
          onRestart={play}
          onMenu={handleMenu}
        />
      )}
    </div>
  );
}

export default App;
