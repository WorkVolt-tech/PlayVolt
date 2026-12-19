import {TALK_TOPICS,type TalkTopic,type TalkReaction} from '../shared/postMatchTalk';
export type TalkRow={slot:number;name:string;position:string;human:boolean;topics:TalkTopic[];morale:number;talk:{topic:TalkTopic;reaction:TalkReaction}|null};
export type TalkOptions={matchId:string|null;players:TalkRow[]};
const reactions=['receptive','neutral','resistant'];
export function validTalkOptions(x:unknown):x is TalkOptions{
 const o=x as TalkOptions;
 return !!o&&typeof o==='object'&&(o.matchId===null||typeof o.matchId==='string')&&Array.isArray(o.players)&&o.players.length<=53&&o.players.every(r=>!!r&&Number.isInteger(r.slot)&&r.slot>=1&&r.slot<=53
  &&typeof r.name==='string'&&typeof r.position==='string'&&typeof r.human==='boolean'&&Array.isArray(r.topics)&&r.topics.length>0&&r.topics.every(t=>TALK_TOPICS.includes(t))
  &&Number.isInteger(r.morale)&&r.morale>=0&&r.morale<=100&&(r.talk===null||!!r.talk&&TALK_TOPICS.includes(r.talk.topic)&&reactions.includes(r.talk.reaction)));
}
/** Players who still need a word first (conduct, then playing time, defeat, praise), talked-to last. */
export function talkOrder(rows:TalkRow[]){
 const weight=(r:TalkRow)=>r.talk?9:Math.min(...r.topics.map(t=>TALK_TOPICS.indexOf(t)===1?0:t==='playing-time'?1:t==='defeat'?2:3));
 return [...rows].sort((a,b)=>weight(a)-weight(b)||a.slot-b.slot);
}
