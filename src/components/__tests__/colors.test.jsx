import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import EntitySprite from '../EntitySprite.jsx';
import { BomberBug } from '../../entities/BomberBug.js';
import { PLAYER_COLORS } from '../../game/constants.js';

const filterOf = (entity) => render(<EntitySprite entity={entity} />)
  .container.querySelector('img').style.filter;

describe('bug colours', () => {
  it('gives each of the four bugs its own, and orange more than a turn of hue', () => {
    const filters = PLAYER_COLORS.map(color => filterOf(new BomberBug({ color })));
    expect(new Set(filters).size).toBe(4);
    expect(filters[0]).toBe('');
    expect(filters[1]).toBe('hue-rotate(54deg) brightness(2.9)');
  });
});
