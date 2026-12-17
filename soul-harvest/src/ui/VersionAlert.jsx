import React, { useCallback, useEffect, useRef, useState } from 'react';

// Update notice: same version.json polling and foreground checks as Drop & Block and Pin & Spin.
// Checks every minute and whenever the tab comes back; offline or local dev never interrupts play.
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
const CHECK_EVERY_MS = 60 * 1000;

export default function VersionAlert({ onBeforeReload }) {
  const [latest, setLatest] = useState(null), [updating, setUpdating] = useState(false), [later, setLater] = useState(false), [error,setError] = useState('');
  const lastCheck = useRef(0);

  const check = useCallback(async ({ force = false } = {}) => {
    const now = Date.now();
    if (!force && now - lastCheck.current < CHECK_EVERY_MS) return;
    lastCheck.current = now;
    try {
      const r = await fetch('version.json?t=' + now, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } });
      if (!r.ok) return;
      const { version } = await r.json();
      if (version && version !== APP_VERSION) setLatest(version);
    } catch { /* offline: don't interrupt the game */ }
  }, []);

  useEffect(() => {
    if (APP_VERSION === 'dev') return undefined;
    void check({ force: true });
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    const onFocus = () => void check({ force: true });
    const onVisible = () => { if (document.visibilityState === 'visible') void check({ force: true }); };
    window.addEventListener('focus', onFocus); document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onVisible); };
  }, [check]);

  // "Later" hides it for a few minutes, then it comes back
  useEffect(() => { if (!later) return undefined; const t = setTimeout(() => setLater(false), 5 * 60 * 1000); return () => clearTimeout(t); }, [later]);

  if (!latest || later) return null;
  return (
    <div className="version-alert" role="alert" aria-live="assertive">
      <div className="version-alert__copy">
        <strong>Update available</strong>
        <span>A newer version of Soul Harvest is out. Refresh to get the latest fixes and content — your progress is saved first.</span>{error&&<span role="alert">{error}</span>}
      </div>
      <div className="version-alert__btns">
        <button type="button" className="version-alert__go" disabled={updating} onClick={async () => {
          setUpdating(true);setError('');
          try { if (onBeforeReload) await onBeforeReload(); window.location.reload(); }
          catch(e){setError(e.message||'Could not save progress. Try again.');setUpdating(false);}
        }}>{updating ? 'Updating…' : 'Update now'}</button>
        <button type="button" className="version-alert__later" onClick={() => setLater(true)}>Later</button>
      </div>
    </div>
  );
}
