import React from 'react';
import portraits from '../assets/avatar-portraits.webp';

const portraitRows = [
  ['bunny', 'bear', 'fox', 'wolf'],
  ['cat', 'robot', 'champion', 'royal'],
  ['carrot', 'crystal', 'dragon', 'onyx-knight'],
  ['nitro-pilot', 'circuit-falcon'],
];

const portraitPositions = new Map(portraitRows.flatMap((row, y) =>
  row.map((id, x) => [id, `${x * 100 / 3}% ${y * 100 / 3}%`])
));

export const illustratedAvatars = new Set(portraitPositions.keys());

export function AvatarArt({ variant }) {
  const backgroundPosition = portraitPositions.get(variant);
  if (!backgroundPosition) return null;

  return <span className="avatar-art" aria-hidden="true"
    style={{ backgroundImage: `url(${portraits})`, backgroundPosition }} />;
}
