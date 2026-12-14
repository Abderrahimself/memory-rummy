import { cardLabel, isRed, SUIT_SYMBOLS, type CardFace } from '@memory-rummy/engine';
import type { KeyboardEvent } from 'react';

interface CardProps {
  /** The face to show, or null for a face-down card. */
  face: CardFace | null;
  className?: string;
  /** Makes the card a button. */
  onActivate?: () => void;
}

export function Card({ face, className = '', onActivate }: CardProps) {
  const interactive = onActivate
    ? {
        role: 'button',
        tabIndex: 0,
        onClick: onActivate,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onActivate();
          }
        },
      }
    : {};

  if (!face) {
    return (
      <div
        className={`card back ${className}`}
        aria-label={onActivate ? 'Face-down card' : undefined}
        {...interactive}
      />
    );
  }
  if (face.rank === 'JK' || !face.suit) {
    return (
      <div className={`card face joker ${className}`} aria-label="Joker" {...interactive}>
        <span className="idx">★</span>
        <span className="pip">JOKER</span>
      </div>
    );
  }
  const symbol = SUIT_SYMBOLS[face.suit];
  return (
    <div
      className={`card face ${isRed(face) ? 'red' : ''} ${className}`}
      aria-label={cardLabel(face)}
      {...interactive}
    >
      <span className="idx">
        {face.rank}
        <i>{symbol}</i>
      </span>
      <span className="pip">{symbol}</span>
      {face.rank === 'K' && face.suit === 'H' && <span className="zero">0</span>}
    </div>
  );
}
