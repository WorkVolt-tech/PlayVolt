// Persistent athlete morale (P12/owner expansion, Step 44). Separate from lifestyle mood
// (what an athlete owns) and from match-local frustration/morale (coach interventions).
// One update per settled career match, computed only from trusted results; the database
// mirrors this (database/morale-staging.sql) and is the authority. Provisional balance.
import {played} from './playingTime';
export const MORALE_BASELINE=70;
export type MatchMoraleResult='win'|'loss'|'tie'|'none';
export function validMorale(n:unknown):n is number{return Number.isInteger(n)&&(n as number)>=0&&(n as number)<=100;}
/** Win +4, loss −3, tie 0; played (any play) +1, no snaps −1; then drift 1 toward 70. No-contests count as 'none'. */
/** cultureArchitect: the player's coach's Culture Architect rank (Step 48), each rank softens a loss by 1. */
export function nextMorale(prior:number,e:{result:MatchMoraleResult;plays:number;cultureArchitect?:number}):number{
 const culture=e.cultureArchitect??0;
 if(!validMorale(prior)||!Number.isSafeInteger(e.plays)||e.plays<0||!['win','loss','tie','none'].includes(e.result)||!Number.isInteger(culture)||culture<0||culture>3)throw Error('INVALID_MORALE');
 let m=prior+(e.result==='win'?4:e.result==='loss'?-3+culture:0)+(e.result==='none'?0:played(e.plays)?1:-1);
 m+=m>MORALE_BASELINE?-1:m<MORALE_BASELINE?1:0;
 return Math.max(0,Math.min(100,m));
}
/** Match composure adjustment from current (match-local) morale: −3…+3, bounded. */
export function moraleComposure(morale:number){return Math.max(-3,Math.min(3,Math.round((morale-MORALE_BASELINE)/10)));}
/** Starting match morale: persistent morale shifted by the lifestyle effect (which is centred on 70). */
export function startingMorale(persistent:number|undefined,lifestyle:number|undefined){
 return Math.max(0,Math.min(100,(persistent??MORALE_BASELINE)+((lifestyle??MORALE_BASELINE)-MORALE_BASELINE)));
}
