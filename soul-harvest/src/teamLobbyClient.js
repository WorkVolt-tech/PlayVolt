// 2v2 lobby client. No match launch or reward claims until server combat exists.
export const TEAM_LOBBY_ENABLED=import.meta.env?.VITE_SOUL_HARVEST_TEAM_LOBBY==='true';
const TOKEN_KEY='soulHarvest.teamSeat.v1';
export function createTeamLobbyClient(db,storage,registered=false){
 let token=null;
 if(!registered){try{const value=storage?.getItem(TOKEN_KEY);if(/^[a-f0-9]{64}$/.test(value||''))token=value;}catch{}}
 function retain(value){token=value;try{if(value)storage?.setItem(TOKEN_KEY,value);else storage?.removeItem(TOKEN_KEY);}catch{}}
 return {async call(action,{code=null,team=null,nickname=null}={}){
  const {data,error}=await db.rpc('soul_harvest_team_lobby',{p_action:action,p_code:code,p_team:team,p_nickname:nickname,p_token:registered?null:token});
  if(error)throw Error(error.message||'Team lobby unavailable');
  if(data===null){if(action==='status'||action==='leave')retain(null);return null;}
  if(!data||!Array.isArray(data.players)||typeof data.you!=='string')throw Error('Invalid lobby response');
  if(!registered&&data.guest_token){if(!/^[a-f0-9]{64}$/.test(data.guest_token))throw Error('Invalid seat credential');retain(data.guest_token);}
  const {guest_token:discard,...room}=data;return room;
 }};
}
export function teamSlots(players,team){return [1,2].map(slot=>players.find(p=>p.team===team&&p.slot===slot)||null);}
export function cleanTeamCode(value){return value.toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,8);}
