import { render } from '@testing-library/react';
import { Grid } from '../../engine/Grid.js';
import { Location } from '../../engine/Location.js';
import { Wall } from '../../entities/Wall.js';
import { Bomb } from '../../entities/Bomb.js';
import GridComponent from '../Grid.jsx';

describe('entity pictures', () => {
  it('do not depend on class names, which the production build shortens', () => {
    class Jn extends Wall {}
    const grid = new Grid(1, 1);
    new Jn().putSelfInGrid(grid, new Location(0, 0));

    const { container } = render(<GridComponent grid={grid} />);

    expect(container.querySelector('img').getAttribute('src')).toBe('/img/Wall.GIF');
  });

  it('are redrawn when a bomb counts down in place', () => {
    const grid = new Grid(1, 1);
    const bomb = new Bomb(10);
    bomb.putSelfInGrid(grid, new Location(0, 0));
    const { container, rerender } = render(<GridComponent grid={grid} renderTick={0} />);

    bomb.timer = 3;
    rerender(<GridComponent grid={grid} renderTick={1} />);

    expect(container.querySelector('img').getAttribute('src')).toBe('/img/Bomb1.gif');
  });
});
