import { render, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import Game from '../Game.jsx';

afterEach(() => vi.useRealTimers());

describe('the end of a round on screen', () => {
  it('reaches the result page although the screen redraws again first', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const { rerender } = render(<Game people={2} computers={0} onGameOver={first} />);
    // Nobody moves: the time runs out.
    for (let i = 0; i < 600; i++) act(() => vi.advanceTimersByTime(300));

    const second = vi.fn();
    rerender(<Game people={2} computers={0} onGameOver={second} />);
    act(() => vi.advanceTimersByTime(1000));

    expect(first.mock.calls.length + second.mock.calls.length).toBe(1);
  });
});
