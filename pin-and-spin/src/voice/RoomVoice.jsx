import React, { useLayoutEffect, useRef, useState } from 'react';
import { ConnectionState, createLocalAudioTrack, Room, RoomEvent, Track } from 'livekit-client';
import { accessToken } from '../game/auth.js';
import './room-voice.css';

async function callVoice(session, action, data = {}, signal) {
  const bearer = await accessToken();
  const response = await fetch(import.meta.env.VITE_PIN_AND_SPIN_VOICE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: JSON.stringify({ action, code: session.code, token: session.token, ...data }),
    signal,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Room voice is unavailable.');
  return result;
}

function stopMic(room, mic) {
  mic.generation++;
  const track = mic.track;
  mic.track = null;
  if (track) {
    track.stop();
    void room.localParticipant.unpublishTrack(track).catch(() => {});
  }
}

function VoiceSession({ game, session, roster, leave }) {
  const [room] = useState(() => new Room());
  const audio = useRef(null);
  const mic = useRef({ generation: 0, track: null });
  const [state, setState] = useState({ connected: false, blocked: false, live: false, audioBlocked: false, peers: [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);
  const { puzzle } = game;
  const { code, token } = session;

  useLayoutEffect(() => {
    const controller = new AbortController();
    const retainedAudio = audio.current;
    const update = () => {
      if (controller.signal.aborted) return;
      const blocked = room.localParticipant.permissions?.canPublish === false;
      if (blocked && mic.current.track) stopMic(room, mic.current);
      setState({
        connected: room.state === ConnectionState.Connected,
        blocked,
        live: !!mic.current.track && room.localParticipant.isMicrophoneEnabled,
        audioBlocked: !room.canPlaybackAudio,
        peers: Array.from(room.remoteParticipants.values(), (participant) => ({
          id: participant.identity,
          speaking: participant.isSpeaking,
          blocked: participant.permissions?.canPublish === false,
          enabled: participant.isMicrophoneEnabled,
        })),
      });
    };
    const onSubscribe = (track) => {
      if (!controller.signal.aborted && track.kind === Track.Kind.Audio) retainedAudio.append(track.attach());
    };
    const onUnsubscribe = (track) => track.detach().forEach((element) => element.remove());
    const onDisconnect = () => {
      stopMic(room, mic.current);
      retainedAudio.replaceChildren();
      if (!controller.signal.aborted) setError('Voice disconnected. Leave voice and join again.');
      update();
    };
    room.on(RoomEvent.TrackSubscribed, onSubscribe);
    room.on(RoomEvent.TrackUnsubscribed, onUnsubscribe);
    room.on(RoomEvent.Disconnected, onDisconnect);
    const statusEvents = [
      RoomEvent.ConnectionStateChanged, RoomEvent.ActiveSpeakersChanged,
      RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected,
      RoomEvent.ParticipantPermissionsChanged, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted,
      RoomEvent.TrackPublished, RoomEvent.TrackUnpublished, RoomEvent.LocalTrackPublished,
      RoomEvent.LocalTrackUnpublished, RoomEvent.AudioPlaybackStatusChanged,
    ];
    statusEvents.forEach((event) => room.on(event, update));
    callVoice({ code, token }, 'join', { puzzle, roster }, controller.signal)
      .then(async (access) => {
        if (controller.signal.aborted) return;
        // Connecting with no local audio tracks keeps the microphone off until the player unmutes.
        await room.connect(access.url, access.token);
        if (controller.signal.aborted) await room.disconnect();
        else update();
      })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => {
      controller.abort();
      stopMic(room, mic.current);
      statusEvents.forEach((event) => room.off(event, update));
      room.off(RoomEvent.TrackSubscribed, onSubscribe);
      room.off(RoomEvent.TrackUnsubscribed, onUnsubscribe);
      room.off(RoomEvent.Disconnected, onDisconnect);
      retainedAudio.replaceChildren();
      void room.disconnect();
    };
  }, [room, code, token, puzzle, roster]);

  async function toggleMic() {
    if (mic.current.track) {
      stopMic(room, mic.current);
      setState((current) => ({ ...current, live: false }));
      return;
    }
    if (room.state !== ConnectionState.Connected || room.localParticipant.permissions?.canPublish === false) return;
    const generation = ++mic.current.generation;
    setBusy('mic');
    setError('');
    try {
      const track = await createLocalAudioTrack({ echoCancellation: true, noiseSuppression: true });
      if (generation !== mic.current.generation || room.localParticipant.permissions?.canPublish === false) {
        track.stop();
        return;
      }
      mic.current.track = track;
      await room.localParticipant.publishTrack(track, { source: Track.Source.Microphone });
    } catch {
      if (generation === mic.current.generation) {
        stopMic(room, mic.current);
        setError('Could not turn on your mic. Check your microphone permission and try again.');
      }
    } finally {
      setBusy(null);
    }
  }

  async function moderate(peer) {
    setBusy(peer.id);
    setError('');
    try {
      await callVoice(session, 'moderate', { target: peer.id, muted: !peer.blocked, puzzle, roster });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(null);
    }
  }

  const peers = game.players.filter((player) => player.active)
    .flatMap((player) => state.peers.filter((peer) => peer.id === player.id).map((peer) => ({ ...peer, name: player.name })));

  return <>
    <div className="voice-controls">
      <span role="status">{state.blocked ? 'Muted by host' : state.live ? 'Mic on' : state.connected ? 'Mic muted' : error ? 'Voice unavailable' : 'Connecting…'}</span>
      <button className="outline-btn small" type="button" onClick={toggleMic} disabled={!!busy || state.blocked || !state.connected}>
        {state.live ? 'Mute mic' : 'Unmute mic'}
      </button>
      <button className="outline-btn small" type="button" onClick={leave}>Leave voice</button>
      {state.connected && state.audioBlocked && <button className="outline-btn small" type="button"
        onClick={() => void room.startAudio().catch(() => setError('Could not play voice audio. Try again.'))}>Enable voice audio</button>}
    </div>
    {error && <p className="voice-error" role="alert">{error}</p>}
    {peers.length > 0 && <details className="voice-roster">
      <summary>{peers.length + 1} in voice</summary>
      <ul>
        {peers.map((peer) => <li key={peer.id}>
          <strong>{peer.name}</strong>
          <span>{peer.blocked ? 'Host muted' : peer.speaking ? 'Speaking' : peer.enabled ? 'Mic on' : 'Listening'}</span>
          {game.me === game.hostId && <button className="outline-btn small" type="button" disabled={!!busy}
            onClick={() => void moderate(peer)} aria-label={`${peer.blocked ? 'Allow' : 'Mute'} ${peer.name}`}>
            {peer.blocked ? 'Allow mic' : 'Mute'}
          </button>}
        </li>)}
      </ul>
    </details>}
    <div ref={audio} hidden />
  </>;
}

export default function RoomVoice({ session, game }) {
  const [joined, setJoined] = useState(false);
  const roster = game.players.filter((player) => player.active).map((player) => player.id).sort().join(',');
  return <section className="surface room-voice" aria-label="Room voice">
    <div className="voice-controls">
      <strong>Room voice</strong>
      {!joined && <button className="outline-btn small" type="button" onClick={() => setJoined(true)}>Join voice muted</button>}
    </div>
    {joined && <VoiceSession key={`${game.puzzle}:${roster}`} game={game} session={session} roster={roster} leave={() => setJoined(false)} />}
  </section>;
}
