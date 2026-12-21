import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changePreviewVoice, muteForNewMatch, previewPlayers, voiceStatus } from '../../src/voice/preview-state.js';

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
  let players = changePreviewVoice(previewPlayers, 'maya', 'toggle');
  assert.equal(get(players, 'maya').mic, true);
  players = changePreviewVoice(players, 'host', 'host-mute', 'maya');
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

test('first matches and rematches start muted while listeners and host restrictions persist', () => {
  assert.ok(previewPlayers.every(player => !player.mic));
  let players = changePreviewVoice(previewPlayers, 'host', 'join');
  players = changePreviewVoice(players, 'host', 'toggle');
  players = changePreviewVoice(players, 'maya', 'toggle');
  players = changePreviewVoice(players, 'host', 'host-mute', 'jules');
  assert.equal(players.filter(player => player.mic).length, 2);

  players = muteForNewMatch(players);
  assert.ok(players.every(player => !player.mic && player.joined));
  assert.equal(voiceStatus(get(players, 'jules')), 'Muted by host');
  players = changePreviewVoice(players, 'maya', 'toggle');
  assert.equal(voiceStatus(get(players, 'maya')), 'Mic on');
});
