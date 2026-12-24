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

/** Hue-rotation degrees to tint the base red BomberBug sprite. */
const HUE_ROTATIONS = {
  red:    0,
  orange: 30,
  blue:   200,
  green:  100,
};

function getSprite(entity) {
  const match = SPRITES.find(([Type]) => entity instanceof Type);
  return match
    ? { src: `/img/${match[2](entity)}`, alt: match[1] }
    : { src: '/img/Bonus.GIF', alt: 'Unknown' };
}

/**
 * Renders the sprite image for a single entity.
 * Applies hue-rotate tinting for BomberBug players.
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
    if (entity.color && HUE_ROTATIONS[entity.color] !== undefined) {
      const deg = HUE_ROTATIONS[entity.color];
      if (deg !== 0) {
        style.filter = `hue-rotate(${deg}deg)`;
      }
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
