// Shared room-chat UI utilities, independent of game rules.
export function chatPhaseOpen(phase,remaining){return phase==='lobby'||(phase==='discussion'&&remaining>0)}
export function newMessages(messages,lastSeen){if(lastSeen===null)return 0;return messages.filter(m=>!m.own&&BigInt(m.id)>BigInt(lastSeen)).length}
export function lastMessageId(messages){return messages.at(-1)?.id||'0'}

// Availability is visible in every phase, even when chat sending is disabled.
export function chatAvailability(phase,enabled,muted=false,canSend=true){if(!enabled)return phase==='reveal'?{label:'Cleared',message:'Messages have been deleted. Chat reopens in the lobby.'}:{label:'Locked',message:'Chat opens during the discussion phase. Clues, roles and votes stay private.'};if(muted)return {label:'Muted',message:'The host has muted your chat. You can still read messages and play.'};if(!canSend)return {label:'Read only',message:'Spectators can read chat during discussion.'};return {label:'Open',message:'Chat is available.'}}
