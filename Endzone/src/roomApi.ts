import type {DefensePackage,OffenseFormation} from '../shared/simulation';
import type {Match,Outcome,Settlement,Team} from '../shared/football';
import type {Play,Side,projectRoom} from '../shared/matchRoom';
import type {SimEvent} from '../shared/simulation';
import type {CompletedPlay} from '../server/exhibition';
export type SeatSession={roomId:string;roomCode:string;seatToken?:string;spectator?:boolean;accountId?:string};
export type RoomState={phase:'lobby'|'selection'|'locked';names:Record<Side,string|null>;spectator?:boolean;registered?:boolean;team:'home'|'away'|null;side:Side|null;match:ReturnType<typeof projectRoom>|null;football:Match|null;completed:{round:number;outcome:Outcome;endReason:SimEvent['kind'];frames:number;defensePackage?:DefensePackage|null;offenseFormation?:OffenseFormation|null}|null;penalty?:{round:number;team:Team;deadline:number;options:{accepted:Settlement;declined:Settlement|null}|null}|null;penaltyDecision?:'accept'|'decline'|null;canContinue:boolean;nextReady:{self:boolean;count:number;deadline?:number|null};expires:number;serverNow:number};
export type StateReply={state:RoomState};
export type SeatReply=StateReply&{roomId?:string;roomCode?:string;seatToken?:string;registered?:boolean};
export type ReplayReply={play:CompletedPlay};
export type {Play};
const KEY='endzone.preview.seat.v2';
const DEVICE='endzone.preview.guest.v1';
export const validRoomCode=(v:string)=>/^[0-9]{6}$/.test(v);
export function admissionToken():string{let value:string|null=null;try{value=localStorage.getItem(DEVICE);}catch{}if(value&&/^[a-f0-9]{64}$/.test(value))return value;const next=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');try{localStorage.setItem(DEVICE,next);}catch{}return next;}
export const validRoomId=(v:string)=>/^[a-f0-9]{64}$/.test(v);
export const validSeat=(v:unknown):v is SeatSession=>Boolean(v&&typeof v==='object'&&'roomId' in v&&'roomCode' in v&&typeof v.roomCode==='string'&&validRoomCode(v.roomCode)&&typeof v.roomId==='string'&&validRoomId(v.roomId)&&(('accountId' in v&&typeof v.accountId==='string'&&v.accountId.length===36)||('seatToken' in v&&typeof v.seatToken==='string'&&/^[a-f0-9]{64}$/.test(v.seatToken))));
export function readSeat():SeatSession|null{try{const v:unknown=JSON.parse(sessionStorage.getItem(KEY)??'null');return validSeat(v)?v:null;}catch{return null;}}
export function saveSeat(v:SeatSession|null){try{if(v)sessionStorage.setItem(KEY,JSON.stringify(v));else sessionStorage.removeItem(KEY);}catch{/* storage may be unavailable */}}
export function endpoint(value:unknown):string|null{
 if(typeof value!=='string'||!value.trim())return null;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?u.href.replace(/\/$/,''):null;}catch{return null;}
}
export const API=endpoint(import.meta.env.VITE_ENDZONE_ROOM_API);
export class RoomError extends Error{constructor(public code:string,public status:number){super(code);}}
export async function roomRequest<T>(base:string,path:string,options:{seat?:SeatSession;token?:string;accountToken?:string;body?:object;signal?:AbortSignal}={}):Promise<T>{
 const headers:Record<string,string>={Accept:'application/json'};
 if(options.accountToken){
  if(base!=='https://playvolt-endzone-room-preview.ancmarx.workers.dev')throw new RoomError('ACCOUNT_AUTH_REQUIRED',403);
  headers.Authorization='Bearer '+options.accountToken;
 }else if(options.seat?.accountId)throw new RoomError('ACCOUNT_AUTH_REQUIRED',401);
 else if(options.seat?.seatToken||options.token)headers.Authorization='Bearer '+(options.seat?.seatToken??options.token);
 if(options.body!==undefined)headers['Content-Type']='application/json';
 const response=await fetch(base+path,{method:options.body===undefined?'GET':'POST',headers,body:options.body===undefined?undefined:JSON.stringify(options.body),signal:options.signal,cache:'no-store',credentials:'omit',redirect:'error'});
 const data=await response.json();
 if(!response.ok)throw new RoomError(typeof data?.error==='string'?data.error:'REQUEST_FAILED',response.status);
 return data as T;
}
export const roomPath=(seat:SeatSession,action:'state'|'choose'|'next'|'leave'|'replay'|'ticket'|'penalty')=>'/rooms/'+seat.roomId+'/'+(seat.spectator?action==='state'?'watch-state':action==='replay'?'watch-replay':action==='leave'?'unwatch':action==='ticket'?'watch-ticket':action:action);
export function isExpired(e:unknown){return e instanceof RoomError&&(e.code==='ROOM_NOT_FOUND'||e.code==='NOT_SEATED'||e.code==='WATCH_DENIED');}
