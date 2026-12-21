export const previewPlayers = [
  { id: 'host', name: 'Maxo', joined: false, mic: false, hostMuted: false },
  { id: 'maya', name: 'Maya', joined: true, mic: false, hostMuted: false },
  { id: 'jules', name: 'Jules', joined: true, mic: false, hostMuted: false },
];

export function changePreviewVoice(players, actor, action, target = actor) {
  if (!players.some(person => person.id === actor)) return players;
  const moderation = action === 'host-mute' || action === 'allow';
  if (moderation ? actor !== 'host' || actor === target : actor !== target) return players;

  return players.map(person => {
    if (person.id !== target) return person;
    switch (action) {
      case 'join':
        return { ...person, joined: true, mic: person.joined && person.mic };
      case 'leave':
        return { ...person, joined: false, mic: false };
      case 'toggle':
        return person.joined && !person.hostMuted ? { ...person, mic: !person.mic } : person;
      case 'host-mute':
        return person.joined ? { ...person, mic: false, hostMuted: true } : person;
      case 'allow':
        return { ...person, hostMuted: false };
      default:
        return person;
    }
  });
}

export function muteForNewMatch(players) {
  return players.map(person => person.mic ? { ...person, mic: false } : person);
}

export function voiceStatus(person) {
  if (!person.joined) return 'Not in voice';
  if (person.hostMuted) return 'Muted by host';
  return person.mic ? 'Mic on' : 'Listening · mic off';
}
