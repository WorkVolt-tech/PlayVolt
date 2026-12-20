import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changePreviewVoice, previewPlayers, voiceStatus } from '../../src/voice/preview-state.js';

const get = (players, id) => players.find(player => player.id === id);

test('joining voice starts muted and leaving stops the mic', () => {
  let players = changePreviewVoice(previewPlayers, 'host', 'join');
  assert.equal(voiceStatus(get(players, 'host')), 'Listening · mic off');
  players = changePreviewVoice(players, 'host', 'toggle');
  assert.equal(voiceStatus(get(players, 'host')), 'Mic on');
  players = changePreviewVoice(players, 'host', 'leave');
  assert.equal(voiceStatus(get(players, 'host')), 'Not in voice');
  assert.equal(get(players, 'host').mic, false);
});

test('only the host can mute another player, and allowing mic never turns it on', () => {
  assert.equal(changePreviewVoice(previewPlayers, 'jules', 'host-mute', 'maya'), previewPlayers);
  let players = changePreviewVoice(previewPlayers, 'host', 'host-mute', 'maya');
  assert.equal(voiceStatus(get(players, 'maya')), 'Muted by host');
  assert.equal(get(players, 'maya').joined, true);
  players = changePreviewVoice(players, 'maya', 'toggle');
  assert.equal(get(players, 'maya').mic, false);
  players = changePreviewVoice(players, 'maya', 'leave');
  players = changePreviewVoice(players, 'maya', 'join');
  assert.equal(voiceStatus(get(players, 'maya')), 'Muted by host');
  players = changePreviewVoice(players, 'host', 'allow', 'maya');
  assert.equal(voiceStatus(get(players, 'maya')), 'Listening · mic off');
  players = changePreviewVoice(players, 'maya', 'toggle');
  assert.equal(voiceStatus(get(players, 'maya')), 'Mic on');
});
