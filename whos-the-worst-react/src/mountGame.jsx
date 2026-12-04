import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as supabase from '@supabase/supabase-js';
import { installReactViews } from './reactViews.jsx';

function loadClassicScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = false;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Failed to load game runtime: ' + url));
    document.head.appendChild(script);
  });
}

export async function mountGame(Game, edition) {
  window.supabase = supabase;
  const root = createRoot(document.getElementById('root'));
  flushSync(() => root.render(<Game />));
  installReactViews();
  try {
    for (let i = 1; i <= 4; i++) {
      await loadClassicScript(new URL('./runtime/' + edition + '-' + i + '.js', document.baseURI).href);
    }
    if (typeof window.__wtwStart !== 'function') throw new Error('Game startup is missing');
    window.__wtwStart();
  } catch (error) {
    console.error(error);
    const label = document.querySelector('.loading-text');
    if (label) label.textContent = 'Unable to start the game. Refresh to retry.';
  }
}
