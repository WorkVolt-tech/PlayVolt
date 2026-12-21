import React, { useState } from 'react';
import { GuessPanel } from '../screens/GuessPanel.jsx';
import { placeColor } from '../game/selectors.js';
import { MicCheck } from './MicCheck.jsx';
import { changePreviewVoice, muteForNewMatch, previewPlayers, voiceStatus } from './preview-state.js';
import './voice-preview.css';

const emptyGuess = [null, null, null, null];
const sampleAnswer = [0, 3, 4, 1];
const exampleGuess = { attempt: 1, colors: [0, 1, 2, 3], pins: 1, spins: 2, revealed: true };

export function VoicePreview() {
  const [players, setPlayers] = useState(previewPlayers);
  const [match, setMatch] = useState(1);
  const [actor, setActor] = useState('host');
  const [guesses, setGuesses] = useState([exampleGuess]);
  const [draft, setDraft] = useState(emptyGuess);
  const [selected, setSelected] = useState(0);
  const me = players.find(person => person.id === actor);
  const send = (action, target) => setPlayers(current => changePreviewVoice(current, actor, action, target));
  const solved = guesses.at(-1).pins === sampleAnswer.length;
  const finished = solved || guesses.length === 4;

  function clearDraft() {
    setDraft(emptyGuess);
    setSelected(0);
  }

  function submit() {
    if (finished || draft.includes(null)) return;
    const pins = draft.filter((value, index) => value === sampleAnswer[index]).length;
    const matches = sampleAnswer.filter(value => draft.includes(value)).length;
    setGuesses([...guesses, { attempt: guesses.length + 1, colors: draft, pins, spins: matches - pins, revealed: true }]);
    clearDraft();
  }

  return <div className="shell match-shell voice-preview">
    <header className="topbar">
      <a className="home-link" href="/">← PIN &amp; SPIN</a>
      <div className="brand">Pin &amp; <span>Spin</span></div>
    </header>
    <main>
      <h1 className="page-title">Voice chat preview</h1>
      <p className="voice-preview-note">Try the controls in a sample room. Player voices are simulated.</p>
      <div className="voice-preview-layout">
        <div>
          <section className="surface voice-control-panel" aria-labelledby="voice-room-title">
            <header className="voice-control-header">
              <div>
                <h2 id="voice-room-title">Room voice</h2>
                <p role="status">{me.joined ? voiceStatus(me) : 'Voice is off'}</p>
              </div>
              <label className="voice-role">
                Try as
                <select value={actor} onChange={event => setActor(event.target.value)}>
                  <option value="host">Maxo · Host</option>
                  <option value="maya">Maya · Player</option>
                  <option value="jules">Jules · Player</option>
                </select>
              </label>
            </header>
            <div className="voice-actions">
              {!me.joined
                ? <button className="primary-btn" type="button" onClick={() => send('join')}>Join Voice</button>
                : <>
                  <button type="button" className="outline-btn" disabled={me.hostMuted} onClick={() => send('toggle')}>
                    {me.hostMuted ? 'Muted by host' : me.mic ? 'Mute mic' : 'Unmute mic'}
                  </button>
                  <button type="button" className="outline-btn" onClick={() => send('leave')}>Leave Voice</button>
                </>}
            </div>
            <ul className="voice-roster" aria-label="Players in the room">
              {players.map(person => <li key={person.id}>
                <span className="voice-avatar" aria-hidden="true">{person.name[0]}</span>
                <div className="voice-player">
                  <b>{person.name}{person.id === actor ? ' (you)' : ''}</b>
                  <span className={person.mic ? 'voice-open' : undefined}>{voiceStatus(person)}</span>
                </div>
                {actor === 'host' && person.id !== actor && (person.joined || person.hostMuted) &&
                  <button className="outline-btn small" type="button"
                    aria-label={person.hostMuted ? `Allow ${person.name} to speak` : `Mute ${person.name}`}
                    onClick={() => send(person.hostMuted ? 'allow' : 'host-mute', person.id)}>
                    {person.hostMuted ? 'Allow mic' : 'Mute'}
                  </button>}
              </li>)}
            </ul>
          </section>
          <MicCheck key={match} />
        </div>
        <div>
        <GuessPanel mine={guesses} limit={4} attempt={guesses.length + 1} canSubmit={!finished} draft={draft} selected={selected}
          help={solved ? 'Sample code solved.' : 'Sample board · try picking colors while using the voice controls.'}
          onSelect={setSelected} onClear={clearDraft}
          onColor={value => {
            const next = placeColor(draft, selected, value);
            setDraft(next.draft);
            setSelected(next.selected);
          }}
          onSubmit={submit} />
          {finished && <button type="button" className="outline-btn full" onClick={() => {
            setPlayers(muteForNewMatch);
            setMatch(current => current + 1);
            setGuesses([exampleGuess]);
            clearDraft();
          }}>Start new sample match</button>}
        </div>
      </div>
    </main>
  </div>;
}
