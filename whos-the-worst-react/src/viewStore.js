// Small synchronous external store for React's useSyncExternalStore.
export function createViewStore(initial) {
  let value = initial;
  const listeners = new Set();
  return {
    getSnapshot: () => value,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      for (const listener of [...listeners]) listener();
    }
  };
}

export const activeScreen = createViewStore('loadingScreen');
export const connection = createViewStore('connecting');

export function lobbyModel(state, minPlayers) {
  return { players: state.players.map(p => ({ ...p })), me: state.currentUser?.id,
    host: state.isHost, roomCode: state.roomCode, minPlayers };
}
export function scoreModel(state, goal) {
  const sorted = Object.entries(state.scores).sort((a,b) => b[1] - a[1]);
  const max = sorted[0]?.[1] ?? 0;
  return sorted.flatMap(([id, score]) => {
    const player = state.players.find(p => p.id === id);
    return player ? [{ id, name: player.name, score, leading: score === max && score > 0,
      percent: Math.min(100, Math.round(score / goal * 100)) }] : [];
  });
}
export function votingModel(state) {
  return state.players.filter(p => p.id !== state.currentReader).map(p => ({
    id: p.id, name: p.name, voted: !!state.votes[p.id], me: p.id === state.currentUser?.id
  }));
}
