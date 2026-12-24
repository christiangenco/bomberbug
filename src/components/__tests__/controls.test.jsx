import { render, screen, fireEvent, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import TouchControls, { REPEAT_MS } from '../TouchControls.jsx';
import Menu from '../Menu.jsx';
import { resultText } from '../GameOver.jsx';
import { GameState } from '../../game/GameState.js';
import { useKeyboard } from '../../game/useKeyboard.js';
import { Location } from '../../engine/Location.js';

/** An empty board, so that every step is free. */
function open(options) {
  const state = new GameState(options);
  for (const loc of state.grid.getOccupiedLocations()) {
    if (!state.players.includes(state.grid.get(loc))) state.grid.remove(loc);
  }
  return state;
}

const button = (name) => screen.getByRole('button', { name });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('touch buttons', () => {
  it('move at once and tell the screen', () => {
    const state = open();
    const onAction = vi.fn();
    render(<TouchControls gameState={state} onAction={onAction} />);
    fireEvent.pointerDown(button('Move right'), { pointerId: 1 });
    expect(state.players[0].location).toEqual(new Location(0, 1));
    expect(onAction).toHaveBeenCalled();
    fireEvent.pointerUp(button('Move right'), { pointerId: 1 });
  });

  it('keep moving while held, and take a bomb tap from a second finger', () => {
    vi.useFakeTimers();
    const state = open();
    render(<TouchControls gameState={state} />);
    fireEvent.pointerDown(button('Move right'), { pointerId: 1 });
    act(() => vi.advanceTimersByTime(REPEAT_MS * 2));
    expect(state.players[0].location.col).toBe(3);

    fireEvent.pointerDown(button('Place bomb'), { pointerId: 2 });
    act(() => vi.advanceTimersByTime(REPEAT_MS));
    expect(state.players[0].bombs).toHaveLength(1);
    expect(state.players[0].location.col).toBe(4);

    fireEvent.pointerUp(button('Move right'), { pointerId: 1 });
    act(() => vi.advanceTimersByTime(REPEAT_MS * 5));
    expect(state.players[0].location.col).toBe(4);
  });

  it('do nothing while the game is paused', () => {
    vi.useFakeTimers();
    const state = open();
    const { rerender } = render(<TouchControls gameState={state} enabled={false} />);
    fireEvent.pointerDown(button('Move right'), { pointerId: 1 });
    fireEvent.pointerDown(button('Place bomb'), { pointerId: 2 });
    expect(state.players[0].location).toEqual(new Location(0, 0));
    expect(state.players[0]._placeBombFlag).toBe(false);

    // and a held arrow stops when the game pauses
    rerender(<TouchControls gameState={state} enabled />);
    fireEvent.pointerDown(button('Move right'), { pointerId: 1 });
    rerender(<TouchControls gameState={state} enabled={false} />);
    act(() => vi.advanceTimersByTime(REPEAT_MS * 5));
    expect(state.players[0].location.col).toBe(1);
  });
});

describe('keys', () => {
  it('do not steer a computer', () => {
    const state = open({ playerCount: 2, computers: 1 });
    renderHook(() => useKeyboard(state, true));
    fireEvent.keyDown(document, { code: 'ArrowUp' });
    expect(state.players[1].location).toEqual(new Location(10, 12));
    fireEvent.keyDown(document, { code: 'KeyD' });
    expect(state.players[0].location).toEqual(new Location(0, 1));
  });
});

describe('menu', () => {
  const start = () => fireEvent.click(button('Start Game'));
  const group = (label) => screen.getByRole('group', { name: label });
  const pick = (label, n) => fireEvent.click(
    [...group(label).querySelectorAll('button')].find(b => b.textContent === String(n)),
  );
  const enabled = (label) => [...group(label).querySelectorAll('button')]
    .filter(b => !b.disabled).map(b => Number(b.textContent));

  it('starts with 1 person and 1 computer', () => {
    const onStart = vi.fn();
    render(<Menu onStart={onStart} />);
    start();
    expect(onStart).toHaveBeenCalledWith(1, 1);
  });

  it('offers only totals of 2 to 4', () => {
    const onStart = vi.fn();
    render(<Menu onStart={onStart} />);
    expect(enabled('Computers')).toEqual([1, 2, 3]);
    pick('People', 4);
    expect(enabled('Computers')).toEqual([0]);
    pick('People', 2);
    expect(enabled('Computers')).toEqual([0, 1, 2]);
    start();
    expect(onStart).toHaveBeenLastCalledWith(2, 0);
    pick('People', 1);
    start();
    expect(onStart).toHaveBeenLastCalledWith(1, 1);
  });

  it('asks a touch screen only for computers', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const onStart = vi.fn();
    render(<Menu onStart={onStart} />);
    expect(screen.queryByRole('group', { name: 'People' })).toBeNull();
    expect(enabled('Computers')).toEqual([1, 2, 3]);
    pick('Computers', 3);
    start();
    expect(onStart).toHaveBeenCalledWith(1, 3);
  });
});

describe('result', () => {
  it.each([
    [{ result: 'person', winner: { playerIndex: 0 }, people: 1 }, 'You win! 🎉'],
    [{ result: 'person', winner: { playerIndex: 1 }, people: 2 }, 'Player 2 wins! 🎉'],
    [{ result: 'computer', winner: null, people: 1 }, 'The computer wins'],
    [{ result: 'draw', winner: null, people: 2 }, 'It’s a draw 🤝'],
  ])('%j reads "%s"', (outcome, text) => {
    expect(resultText(outcome)).toBe(text);
  });
});
