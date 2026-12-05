// Client-only timing metadata never changes the authoritative server snapshot.
export function stampRoom(snapshot,started,received=performance.now()){
 if(!snapshot||typeof snapshot!=='object'||!snapshot.serverNow)return snapshot;
 const latency=Math.max(0,Math.min(2000,(received-started)/2));
 return {...snapshot,clockReceivedAt:received,clockLatencyMs:latency};
}
export function snapshotElapsed(game,now=performance.now()){
 return Number.isFinite(game?.clockReceivedAt)
  ? Math.max(0,now-game.clockReceivedAt)+Math.max(0,game.clockLatencyMs||0):0;
}
export function remainingTurnMs(game,now=performance.now()){
 const deadline=Date.parse(game?.turnDeadline),server=Date.parse(game?.serverNow);
 return Number.isFinite(deadline)&&Number.isFinite(server)?Math.max(0,deadline-server-snapshotElapsed(game,now)):null;
}
export function expectedMoveVersion(room){
 return {expectedMatch:room.matchNumber,expectedRound:room.roundNumber,expectedMove:room.moveCount,
  expectedTurn:room.turnSeat,expectedDeadline:room.turnDeadline};
}
export function isExpiredGuestSession(error){
 return /guest session (?:expired|is missing)|your play session has expired/i.test(error?.message||String(error||''));
}
