import React, { lazy, Suspense, useEffect, useState } from 'react';
import { usePinAndSpin } from './hooks/usePinAndSpin.js';
import { useAccount } from './hooks/useAccount.js';
import { AccountScreen } from './screens/AccountScreen.jsx';
import { LeaderboardScreen } from './screens/LeaderboardScreen.jsx';
import { SoloScreen } from './solo/SoloScreen.jsx';
import { StoryScreen } from './solo/StoryScreen.jsx';
import { AchievementsScreen } from './screens/AchievementsScreen.jsx';
import { checkAchievements } from './achievements.js';
import { DuelScreen } from './social/DuelScreen.jsx';
import { FriendsScreen } from './social/FriendsScreen.jsx';
import { InviteBanner } from './social/InviteBanner.jsx';
import { inviteFriend } from './social/friends.js';
import { useAdminView } from './admin.js';
import { VersionAlert } from './components/VersionAlert.jsx';
import { Dialog } from './components/Dialog.jsx';
import { SoundToggle } from './sound/SoundToggle.jsx';
import { HowToPlayButton } from './components/HowToPlay.jsx';
import { useGameSounds } from './sound/useGameSounds.js';
import { EntryScreen } from './screens/EntryScreen.jsx';
import { Lobby } from './screens/Lobby.jsx';
import { RallyMatch } from './rally/RallyMatch.jsx';
import { SpeedMatch } from './speed/SpeedMatch.jsx';
import { Match } from './screens/Match.jsx';
import { CustomizeScreen } from './screens/CustomizeScreen.jsx';
import { readSavedAppearance, saveAppearance } from './game/appearance.js';
import { callGame } from './game/api.js';
import { normalizeCosmetics, unlockedCosmetics } from './cosmetics.js';

const RoomVoice = import.meta.env.VITE_PIN_AND_SPIN_VOICE_API
  ? lazy(() => import('./voice/RoomVoice.jsx'))
  : null;

export default function App() {
  const state = usePinAndSpin();
  const account = useAccount();
  useAdminView(); // installs the hidden admin switch (5 taps on the title) on every screen
  useGameSounds(state.game);
  const { session, game, busy, toast, notify, form, act, forget } = state;
  const [dialog, setDialog] = useState(null);
  const [customizing, setCustomizing] = useState(false);
  const [appearance, setAppearance] = useState(readSavedAppearance);
  const [earnedStyles, setEarnedStyles] = useState({});
  // When a match with friends ends, announce any badge it earned (signed-in players).
  const finished = game?.status === 'finished' ? `${game.code}:${game.puzzle}` : null;
  const userId = account.user?.id;
  useEffect(() => {
    if (finished && userId) { const t = setTimeout(() => void checkAchievements(userId, notify), 1500); return () => clearTimeout(t); }
    return undefined;
  }, [finished, userId, notify]);
  const close = () => setDialog(null);
  const inMatch = game && game.status !== 'lobby';
  // A friend link (?friend=CODE) opens Friends with the code ready to add.
  const [friendCode] = useState(() => {
    const c = new URLSearchParams(location.search).get('friend');
    return c && /^[A-Za-z0-9-]{3,16}$/.test(c) ? c.toUpperCase() : '';
  });
  const { setFormTab } = form;
  useEffect(() => {
    if (!friendCode) return;
    setFormTab('friends');
    history.replaceState(null, '', location.pathname);
  }, [friendCode, setFormTab]);
  const accountName = account.signedIn ? account.profile?.nickname || '' : '';
  useEffect(() => {
    if (!userId) { setEarnedStyles({}); setAppearance(unlockedCosmetics(readSavedAppearance())); return; }
    let active = true;
    Promise.all([callGame('cosmetics', {}, { operation: 'get' }), callGame('achievements', {}, {})])
      .then(([cosmetics, badges]) => { if (active) { setAppearance(unlockedCosmetics(cosmetics.appearance, badges.earned || {})); setEarnedStyles(badges.earned || {}); } })
      .catch(() => { /* Local preferences still work if the account service is unavailable. */ });
    return () => { active = false; };
  }, [userId]);
  useEffect(() => {
    if (!customizing || !userId) return;
    let active = true;
    callGame('achievements', {}, {}).then(({ earned }) => { if (active) setEarnedStyles(earned || {}); }).catch(() => {});
    return () => { active = false; };
  }, [customizing, userId]);

  async function updateAppearance(next) {
    if (session) {
      const ok = await act('appearance', { appearance: next });
      if (!ok) throw new Error('Could not save your style in this room. Try again.');
    } else if (account.signedIn) {
      const result = await callGame('cosmetics', {}, { operation: 'save', appearance: next });
      if (!result.appearance) throw new Error('Could not save your style.');
    }
    setAppearance(next);
    saveAppearance(next);
  }

  function removePlayer(player) {
    setDialog({ title: `Remove ${player.name}?`, message: 'They won’t be able to rejoin this room.',
      confirmLabel: 'Remove', danger: true, onConfirm: () => { close(); void act('kick', { playerId: player.id }); } });
  }
  function leaveRoom() {
    const message = (game?.status === 'playing'
      ? 'The game continues without you, and you can’t rejoin this match.'
      : 'You can come back with the room code while the room is in the lobby.')
      + (game?.hostId === game?.me ? ' The next player becomes the host.' : '');
    setDialog({ title: 'Leave this room?', message, confirmLabel: 'Leave room', danger: true,
      onConfirm: () => { close(); void act('leave'); } });
  }
  // Challenge a friend: open a room in that mode, then send them an invite to it.
  async function challenge(friend, mode) {
    const code = await form.enter('create', accountName, undefined, mode);
    if (!code) return;
    try { await inviteFriend(friend.user_id, code); notify(`🎮 Challenge sent to ${friend.nickname}! Wait here for them to join.`); }
    catch (e) { notify(e.message || `Room ready, but the invite didn’t go through. Use “Invite friends”.`); }
  }
  async function copyText(text, message) {
    try { await navigator.clipboard.writeText(text); notify(message); }
    catch { setDialog({ title: 'Copy this', copyText: text }); }
  }
  async function share() {
    if (!game) return;
    const link = new URL(location.href);
    link.searchParams.set('room', game.code);
    link.hash = '';
    if (navigator.share) {
      try { await navigator.share({ title: 'Pin & Spin', text: `Join my room: ${game.code}`, url: link.toString() }); }
      catch (error) { if (error.name !== 'AbortError') await copyText(link.toString(), 'Invite link copied!'); }
    } else await copyText(link.toString(), 'Invite link copied!');
  }

  return <>
    <div className="ambient" aria-hidden="true" />
    <div className={'shell' + (inMatch ? ' match-shell' : '') + (inMatch && !customizing ? ' phone-arcade' : '') + (!session && form.formTab === 'home' ? ' home-shell' : '')}>
      <header className="topbar">
        <a className="home-link" href={import.meta.env.VITE_PLAYVOLT_HUB_URL || "https://playvolt-hub.pages.dev/"} aria-label="Back to PlayVolt">← <span>PLAYVOLT</span></a>
        <div className="brand">Pin &amp; <span>Spin</span></div>
        <div className="topbar-right">
          <HowToPlayButton />
          <SoundToggle />
          <div className="live"><i /><span>{game ? 'ROOM LIVE' : 'PARTY GAME'}</span></div>
        </div>
      </header>

      <main>
        {RoomVoice && session && game?.players?.some((player) => player.id === game.me && player.active) &&
          <div hidden={customizing}>
            <Suspense fallback={null}>
              <RoomVoice key={`${game.code}:${game.me}`} session={session} game={game} />
            </Suspense>
          </div>}
        {!customizing && <InviteBanner userId={account.signedIn ? userId : null} active={!session} notify={notify}
          onJoin={(code) => void form.enter('join', accountName, code)} />}
        {customizing && <CustomizeScreen key={game?.me || userId || 'guest'}
          value={game?.players?.find((p) => p.id === game.me)?.appearance || appearance}
          earned={earnedStyles} name={game?.players?.find((p) => p.id === game.me)?.name || accountName || form.nickname || 'You'}
          seat={game?.players?.find((p) => p.id === game.me)?.seat || 1}
          inRoom={!!game}
          usedAccents={game?.players?.filter((p) => p.active && p.id !== game.me)
            .map((p) => normalizeCosmetics(p.appearance, p.seat).accent) || []}
          busy={busy} onSave={updateAppearance} onBack={() => setCustomizing(false)} />}
        {!customizing && <>
        {!session && form.formTab === 'account' && <AccountScreen account={account}
          onBack={() => form.setFormTab('home')} onDone={(message) => { notify(message); form.setFormTab(friendCode ? 'friends' : 'home'); }} />}
        {!session && form.formTab === 'leaderboard' && <LeaderboardScreen account={account}
          onBack={() => form.setFormTab('home')} onSignIn={() => form.setFormTab('account')} />}
        {!session && form.formTab === 'solo' && <SoloScreen account={account} notify={notify} appearance={appearance}
          onBack={() => form.setFormTab('home')} onSignIn={() => form.setFormTab('account')} />}
        {!session && form.formTab === 'story' && <StoryScreen account={account} notify={notify} appearance={appearance}
          onBack={() => form.setFormTab('home')} onSignIn={() => form.setFormTab('account')} />}
        {!session && form.formTab === 'achievements' && <AchievementsScreen account={account}
          onBack={() => form.setFormTab('home')} onSignIn={() => form.setFormTab('account')} />}
        {!session && form.formTab === 'duel' && <DuelScreen account={account} appearance={appearance} notify={notify}
          onBack={() => form.setFormTab('home')} onSignIn={() => form.setFormTab('account')} />}
        {!session && form.formTab === 'friends' && <FriendsScreen account={account} notify={notify} startCode={friendCode}
          onChallenge={(friend, mode) => void challenge(friend, mode)}
          onBack={() => form.setFormTab('home')} onSignIn={() => form.setFormTab('account')} />}
        {!session && !['account', 'leaderboard', 'solo', 'story', 'achievements', 'friends', 'duel'].includes(form.formTab) && <EntryScreen form={form} busy={busy || account.loading} account={account} onCustomize={() => setCustomizing(true)} />}

        {session && !game && <div className="surface"><p>Reconnecting to your room…</p>
          <button className="outline-btn full" onClick={forget}>BACK TO HOME</button></div>}

        {session && game && <section className="screen">
          {game.status === 'lobby'
            ? <Lobby game={game} busy={busy} act={act} pairTv={state.pairTv} signedIn={account.signedIn} onCopy={copyText} onShare={share} onRemove={removePlayer} onCustomize={() => setCustomizing(true)} />
            : game.mode === 'speed' ? <SpeedMatch state={state} onShare={share} onRemove={removePlayer} onLeave={leaveRoom} onCustomize={() => setCustomizing(true)} />
            : ['rally', 'relay'].includes(game.mode) ? <RallyMatch state={state} onShare={share} onRemove={removePlayer} onLeave={leaveRoom} onCustomize={() => setCustomizing(true)} />
            : <Match state={state} onShare={share} onRemove={removePlayer} onLeave={leaveRoom} onCustomize={() => setCustomizing(true)} />}
          <button className="leave-link" type="button" disabled={busy}
            onClick={leaveRoom}>
            🚪 Leave room
          </button>
        </section>}
        </>}
      </main>
      <footer className="footer">PIN &amp; SPIN <span>·</span> A PLAYVOLT GAME</footer>
    </div>
    <div className={'toast' + (toast ? ' show' : '')} role="status" aria-live="polite">{toast}</div>
    {dialog && <Dialog {...dialog} onCancel={close} />}
    <VersionAlert />
  </>;
}
