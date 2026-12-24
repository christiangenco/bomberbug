import React from 'react';
import { Wall } from '../entities/Wall.js';
import { Brick } from '../entities/Brick.js';
import { Bonus } from '../entities/Bonus.js';
import { BomberBug } from '../entities/BomberBug.js';
import { RandomBug } from '../entities/RandomBug.js';
import { Fire } from '../entities/Fire.js';
import { Bomb } from '../entities/Bomb.js';

/**
 * Sprite lookup: [entity class, alt text, file name resolver].
 * Matches with instanceof, never constructor.name: the production build
 * shortens class names. BlockBug extends RandomBug and shares its picture.
 */
const SPRITES = [
  [Wall,      'Wall',      () => 'Wall.GIF'],
  [Brick,     'Brick',     () => 'Brick.GIF'],
  [RandomBug, 'RandomBug', () => 'RandomBug.GIF'],
  [BomberBug, 'BomberBug', () => 'BomberBug.gif'],
  [Bonus,     'Bonus',     (e) => `Bonus${e.getImageSuffix()}.GIF`],
  [Bomb,      'Bomb',      (e) => {
    const suffix = e.getImageSuffix();
    if (suffix === 'CentralFire') return 'BombCentralFire.GIF';
    if (suffix === 'SuperBomb') return 'BombSuperBomb.GIF';
    if (suffix) return `Bomb${suffix}.gif`;
    return 'Bomb.gif';
  }],
  [Fire,      'Fire',      (e) => {
    const suffix = e.getImageSuffix();
    return suffix === 'Middle' ? 'FireMiddle.GIF' : 'Fire.GIF';
  }],
];

/**
 * Filters that recolour the red sprite; white and black stay as they are.
 * Turning the hue alone gives a darker red, not orange: it needs the light too.
 */
const COLOR_FILTERS = {
  orange: 'hue-rotate(54deg) brightness(2.9)',
  blue:   'hue-rotate(200deg)',
  green:  'hue-rotate(100deg)',
};

function getSprite(entity) {
  const match = SPRITES.find(([Type]) => entity instanceof Type);
  return match
    ? { src: `/img/${match[2](entity)}`, alt: match[1] }
    : { src: '/img/Bonus.GIF', alt: 'Unknown' };
}

/**
 * Renders the sprite image for a single entity.
 * Applies colour filters for BomberBug players.
 * Applies fire pulse CSS class for Fire entities.
 * Applies bomb pulse CSS class for Bomb entities.
 */
function EntitySprite({ entity }) {
  const { src, alt } = getSprite(entity);
  const isFire = entity instanceof Fire;
  const isBug = entity instanceof BomberBug || entity instanceof RandomBug;
  const isBomb = entity instanceof Bomb;

  const style = {};
  if (isBug) {
    // Rotate sprite to face movement direction (0°=North=up, 90°=East=right, etc.)
    if (entity.direction) {
      style.transform = `rotate(${entity.direction}deg)`;
    }
    if (COLOR_FILTERS[entity.color]) {
      style.filter = COLOR_FILTERS[entity.color];
    }
  }

  let className = 'entity-sprite';
  if (isFire) {
    className += ' entity-sprite--fire';
  } else if (isBomb && !entity.exploding) {
    // Urgent pulsing when timer is low (1 tick left)
    className += entity.timer <= 1
      ? ' entity-sprite--bomb-urgent'
      : ' entity-sprite--bomb';
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      style={style}
      draggable={false}
    />
  );
}

// Not memoized: the game changes entities in place (bomb timer, direction).
export default EntitySprite;
