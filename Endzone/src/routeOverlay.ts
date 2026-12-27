/**
 * Step 97 (P03): the in-play route overlay. What each offensive player (QB, backs, receivers, tight ends) actually ran
 * since the snap, up to the moment on screen, and the ball's flights (passes, laterals, kicks). Built from the replay's
 * own frames, so it shows what happened, never a plan: online, both calls are locked before any replay exists.
 */
import type {Frame} from '../shared/simulation';
import type {Team} from '../shared/football';
import {useState} from 'react';
import {sampleFrame} from './playback';

export type XY={x:number;y:number};
export type RouteOverlay={paths:{id:string;team:Team;points:XY[]}[];flights:XY[][]};
/** Roles whose paths are drawn. Linemen are left out: their few yards of blocking would only clutter the line. */
export const ROUTE_ROLES:ReadonlySet<string>=new Set(['QB','RB','FB','WR','TE']);
/** Points closer than this to the previous one are skipped (yards). */
const STEP=.25;

/** The offense of a replay: the team that snaps the ball (the one with the offensive line). Null on a kickoff or
 * free kick, where the ball starts on the tee with nobody holding it (kick units also list linemen). */
export function routeTeam(first:Frame):Team|null{
 if(!first.ball.holder)return null;
 const lines=new Map<Team,number>();
 for(const p of first.players)if(p.role==='OL')lines.set(p.team,(lines.get(p.team)??0)+1);
 let best:Team|null=null,most=0;
 for(const [team,n] of lines)if(n>most){best=team;most=n;}
 return most>=5?best:null;
}

export function routeTrails(frames:readonly Frame[],tick:number):RouteOverlay|undefined{
 if(!frames.length||tick<0)return undefined;
 const first=frames[0],now=sampleFrame(frames,tick),team=routeTeam(first);
 const add=(line:XY[],p:XY)=>{const q=line.at(-1);if(!q||Math.hypot(p.x-q.x,p.y-q.y)>=STEP)line.push({x:p.x,y:p.y});};
 const paths=team?first.players.filter(p=>p.team===team&&ROUTE_ROLES.has(p.role)).map(p=>{
  const points:XY[]=[];
  for(const f of frames){if(f.tick>tick)break;const q=f.players.find(x=>x.id===p.id);if(q)add(points,q);}
  const q=now.players.find(x=>x.id===p.id);if(q)add(points,q);
  return {id:p.id,team:p.team,points};
 }).filter(r=>r.points.length>1):[];
 // A flight: consecutive frames with the ball in the air and nobody holding it.
 const flights:XY[][]=[];let open:XY[]|null=null;
 for(const f of frames){
  if(f.tick>tick)break;
  if(f.ball.flight&&!f.ball.holder){open??=(()=>{const l:XY[]=[];flights.push(l);return l;})();add(open,f.ball);}
  else open=null;
 }
 if(open&&now.ball.flight&&!now.ball.holder)add(open,now.ball);
 return {paths,flights:flights.filter(l=>l.length>1)};
}

const KEY='endzone.routes';
/** Whether the overlay is on, remembered on this device (off until the coach turns it on). */
export function routesRemembered(){try{return localStorage.getItem(KEY)==='on';}catch{return false;}}
export function rememberRoutes(on:boolean){try{localStorage.setItem(KEY,on?'on':'off');}catch{}}

/** The Routes button's state for a screen: on/off, remembered on this device. */
export function useRouteToggle():[boolean,()=>void]{
 const [on,setOn]=useState(routesRemembered);
 return [on,()=>setOn(v=>{rememberRoutes(!v);return !v;})];
}
