// Shared room-chat UI utilities, independent of game rules.
export function chatPhaseOpen(phase,remaining){return phase==='lobby'||phase==='reveal'||(phase==='discussion'&&remaining>0)}
export function newMessages(messages,lastSeen){if(lastSeen===null)return 0;return messages.filter(m=>!m.own&&BigInt(m.id)>BigInt(lastSeen)).length}
export function lastMessageId(messages){return messages.at(-1)?.id||'0'}
