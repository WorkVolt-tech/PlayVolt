import type {Match,Outcome} from '../shared/football';
import type {Play,Side,projectRoom} from '../shared/matchRoom';
import type {SimEvent} from '../shared/simulation';
import type {CompletedPlay} from '../server/exhibition';
export type SeatSession={roomId:string;seatToken:string};
export type RoomState={phase:'lobby'|'selection'|'locked';names:Record<Side,string|null>;team:'home'|'away';side:Side;match:ReturnType<typeof projectRoom>|null;football:Match|null;completed:{round:number;outcome:Outcome;endReason:SimEvent['kind'];frames:number}|null;canContinue:boolean;nextReady:{self:boolean;count:number};expires:number;serverNow:number};
export type StateReply={state:RoomState};
export type SeatReply=StateReply&{roomId?:string;seatToken:string};
export type ReplayReply={play:CompletedPlay};
export type {Play};
const KEY='endzone.preview.seat.v1';
export const validRoomId=(v:string)=>/^[a-f0-9]{64}$/.test(v);
export const validSeat=(v:unknown):v is SeatSession=>Boolean(v&&typeof v==='object'&&'roomId' in v&&'seatToken' in v&&typeof v.roomId==='string'&&typeof v.seatToken==='string'&&validRoomId(v.roomId)&&/^[a-f0-9]{64}$/.test(v.seatToken));
export function readSeat():SeatSession|null{try{const v:unknown=JSON.parse(sessionStorage.getItem(KEY)??'null');return validSeat(v)?v:null;}catch{return null;}}
export function saveSeat(v:SeatSession|null){try{if(v)sessionStorage.setItem(KEY,JSON.stringify(v));else sessionStorage.removeItem(KEY);}catch{/* storage may be unavailable */}}
export function endpoint(value:unknown):string|null{
 if(typeof value!=='string'||!value.trim())return null;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?u.href.replace(/\/$/,''):null;}catch{return null;}
}
export const API=endpoint(import.meta.env.VITE_ENDZONE_ROOM_API);
export class RoomError extends Error{constructor(public code:string,public status:number){super(code);}}
export async function roomRequest<T>(base:string,path:string,options:{seat?:SeatSession;body?:object;signal?:AbortSignal}={}):Promise<T>{
 const headers:Record<string,string>={Accept:'application/json'};
 if(options.seat)headers.Authorization='Bearer '+options.seat.seatToken;
 if(options.body!==undefined)headers['Content-Type']='application/json';
 const response=await fetch(base+path,{method:options.body===undefined?'GET':'POST',headers,body:options.body===undefined?undefined:JSON.stringify(options.body),signal:options.signal,cache:'no-store',credentials:'omit',redirect:'error'});
 const data=await response.json();
 if(!response.ok)throw new RoomError(typeof data?.error==='string'?data.error:'REQUEST_FAILED',response.status);
 return data as T;
}
export const roomPath=(seat:SeatSession,action:'state'|'choose'|'next'|'leave'|'replay')=>'/rooms/'+seat.roomId+'/'+action;
export function isExpired(e:unknown){return e instanceof RoomError&&(e.code==='ROOM_NOT_FOUND'||e.code==='NOT_SEATED');}
