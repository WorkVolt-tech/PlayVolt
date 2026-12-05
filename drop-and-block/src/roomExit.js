// Explicit navigation to the main lobby overrides automatic room recovery
// for the current identity and browser tab until the next successful join.
export function shouldRestoreRoom({userId,roomCode,manualLobbyId,storedLobbyId}){
 return Boolean(userId&&!roomCode&&manualLobbyId!==userId&&storedLobbyId!==userId);
}
export function otherRoomMemberships(memberships,target=''){
 const code=String(target||'').trim().toUpperCase();
 return (Array.isArray(memberships)?memberships:[]).filter(r=>r.code!==code);
}
