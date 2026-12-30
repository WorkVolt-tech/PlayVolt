import React, { useEffect, useRef, useState } from 'react';
import { MODES } from '../game/constants.js';
import { matchEvents } from '../game/selectors.js';

// Short vibration patterns (ignored by browsers without vibration support, e.g. iPhone).
const BUZZ = { start: [40], round: [25, 40, 25], turn: [60], scored: [30], solved: [60, 40, 60], win: [80, 50, 80, 50, 140], end: [50] };
const buzz = (pattern) => { try { navigator.vibrate?.(pattern); } catch { /* not supported */ } };

// Watches the match and shows a brief banner ("Round 2", "Your turn!") with a buzz.
export function MatchAnnouncer({ game, audience = 'player' }) {
  const tv = audience === 'tv';
  const prevRef = useRef(null);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    const events = matchEvents(prevRef.current, game);
    prevRef.current = game;
    if (!events.length) return;
    const has = (type) => events.find((e) => e.type === type);
    const end = has('end'), scored = has('scored'), round = has('round'), rushReveal = has('rush-reveal');
    if (tv) { /* the shared screen does not vibrate */ }
    else if (end) buzz(end.won ? BUZZ.win : BUZZ.end);
    else if (scored?.pins === 4) buzz(BUZZ.solved);
    else if (round || rushReveal || has('speed-code')) buzz(BUZZ.round);
    else if (has('turn')) buzz(BUZZ.turn);
    else if (scored) buzz(BUZZ.scored);
    else if (has('start')) buzz(BUZZ.start);

    const mode = MODES[game.mode];
    if (has('start')) {
      const first = (game.players || []).find((p) => p.id === game.turnId)?.name;
      setBanner({ key: Date.now(), title: 'Game on!', sub: game.mode === 'classic'
        ? (tv ? `${first || 'A random player'} goes first` : game.turnId === game.me ? 'You go first' : 'Watch for your turn')
        : game.mode === 'speed' ? 'First to 60 points · 3 minutes per guess'
        : ['rally', 'relay'].includes(game.mode) ? 'Four stages · six guesses · three minutes each' : game.mode === 'rush' ? 'Five minutes · five guesses · one reveal per minute' : `Round 1 of 4 · ${mode.label}` });
    } else if (rushReveal && game.status === 'playing') {
      setBanner({ key: Date.now(), title: `Row ${rushReveal.row} revealed!`, sub: 'Clues unlocked · keep guessing at your own pace' });
    } else if (round) {
      setBanner({ key: Date.now(), title: `Round ${round.round}`, sub: tv ? `Round ${round.round - 1} revealed · next guesses please!` : `Round ${round.round - 1} revealed · make your next guess` });
    } else if (has('speed-code') && game.status === 'playing') {
      setBanner({ key: Date.now(), title: `Code ${has('speed-code').code}`, sub: 'New code · race for the points!' });
    } else if (has('turn')) {
      setBanner({ key: Date.now(), title: 'Your turn!', sub: 'Pick four colors and submit' });
    }
  }, [game]);

  useEffect(() => {
    if (!banner) return undefined;
    const timeout = setTimeout(() => setBanner(null), 2200);
    return () => clearTimeout(timeout);
  }, [banner]);

  if (!banner) return null;
  return <div className={'announce' + (tv ? ' announce-tv' : '')} key={banner.key} role="status" aria-live="polite">
    <strong>{banner.title}</strong><span>{banner.sub}</span>
  </div>;
}
