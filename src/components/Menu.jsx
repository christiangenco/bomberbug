import React, { useState } from 'react';
import Controls from './Controls.jsx';
import { isTouchScreen } from '../game/isTouchScreen.js';
import '../styles/Menu.css';

/** People and computers together: 2 to 4. */
export const allowed = (people, computers) => people + computers >= 2 && people + computers <= 4;

function Choice({ label, options, value, valid, onChange }) {
  return (
    <div className="menu__players" role="group" aria-label={label}>
      <span className="menu__label">{label}:</span>
      {options.map(option => (
        <button
          key={option}
          className={value === option ? 'active' : ''}
          aria-pressed={value === option}
          disabled={!valid(option)}
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

/**
 * Start screen: pick how many people and computers play, view controls, start.
 * A touch screen has buttons for one person only, so there it asks for
 * computers alone.
 */
function Menu({ onStart, initialPeople = 1, initialComputers = 1 }) {
  const [touch] = useState(isTouchScreen);
  const [people, setPeople] = useState(touch ? 1 : initialPeople);
  const [computers, setComputers] = useState(
    touch ? Math.max(1, initialComputers) : initialComputers,
  );

  const choosePeople = (count) => {
    setPeople(count);
    // Keep the number of computers if the total still works.
    setComputers(c => Math.min(4 - count, Math.max(2 - count, c, 0)));
  };

  return (
    <div className="menu">
      <h1>🐛 BomberBug 💣</h1>
      <p className="menu__subtitle">A classic Bomberman-style game</p>

      {!touch && (
        <Choice
          label="People"
          options={[1, 2, 3, 4]}
          value={people}
          valid={() => true}
          onChange={choosePeople}
        />
      )}
      <Choice
        label="Computers"
        options={touch ? [1, 2, 3] : [0, 1, 2, 3]}
        value={computers}
        valid={count => allowed(people, count)}
        onChange={setComputers}
      />

      <button className="menu__start" onClick={() => onStart(people, computers)}>
        Start Game
      </button>

      <div className="menu__controls">
        <h2>Controls</h2>
        {touch ? (
          <p>
            Arrows move your red bug; hold one to keep going. Tap 💣, then step
            away: the bomb drops where you stood.
          </p>
        ) : (
          <Controls playerCount={people} />
        )}
      </div>
    </div>
  );
}

export default Menu;
