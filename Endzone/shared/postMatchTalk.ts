// Post-match private talks (Step 51). Mirrors database/post-match-talks-staging.sql; parity in both tests.
import {played} from './playingTime';
export const TALK_TOPICS=['praise','conduct','playing-time','defeat'] as const;
export type TalkTopic=typeof TALK_TOPICS[number];
export type TalkReaction='receptive'|'neutral'|'resistant';
export type TalkEvidence={plays:number;personalFlags:number;deliberateFlags:number;disqualified:boolean;result:'win'|'loss'|'tie'};
/** Topics backed by what actually happened to this player in the match. */
export function eligibleTopics(e:TalkEvidence):TalkTopic[]{
 const dirty=e.personalFlags>0||e.deliberateFlags>0||e.disqualified;
 return TALK_TOPICS.filter(t=>t==='praise'?played(e.plays)&&!dirty:t==='conduct'?dirty:t==='playing-time'?!played(e.plays):e.result==='loss'&&played(e.plays));
}
export type TalkListener={respect:number;professionalism:number;temperament:number;morale:number;hothead:boolean};
export type TalkCoach={authority:number;mediator:number;motivator:number};
/** Integer score ×10 so TS and SQL agree exactly. Receptive ≥450, resistant <300. */
export function talkScore(topic:TalkTopic,l:TalkListener,c:TalkCoach){
 const skill=topic==='conduct'?c.authority+c.mediator:topic==='playing-time'?c.mediator:c.motivator;
 return 400+4*(l.respect-70)+3*(l.professionalism-70)+3*(l.temperament-70)+2*(l.morale-70)-(l.hothead?80:0)+30*Math.max(0,Math.min(6,skill));
}
export function talkReaction(score:number):TalkReaction{return score>=450?'receptive':score>=300?'neutral':'resistant';}
const EFFECTS:Record<TalkTopic,Record<TalkReaction,{morale:number;heat:number}>>={
 praise:{receptive:{morale:3,heat:0},neutral:{morale:1,heat:0},resistant:{morale:0,heat:0}},
 conduct:{receptive:{morale:-1,heat:-3},neutral:{morale:-2,heat:-1},resistant:{morale:-4,heat:2}},
 'playing-time':{receptive:{morale:3,heat:0},neutral:{morale:1,heat:0},resistant:{morale:-2,heat:0}},
 defeat:{receptive:{morale:4,heat:0},neutral:{morale:2,heat:0},resistant:{morale:0,heat:0}},
};
/** Effects on the player plus what the talk adds to the coach's reputation evidence. */
export function talkEffects(topic:TalkTopic,reaction:TalkReaction){
 return {...EFFECTS[topic][reaction],support:topic==='conduct'?0:1,strict:topic==='conduct'?1:0,friction:reaction==='resistant'?1:0};
}
export const TOPIC_LABELS:Record<TalkTopic,[string,string]>={praise:['Praise','Féliciter'],conduct:['Discuss conduct','Parler de discipline'],'playing-time':['Playing time','Temps de jeu'],defeat:['After the defeat','Après la défaite']};
export const REACTION_LABELS:Record<TalkReaction,[string,string]>={receptive:['Took it well','Bien reçu'],neutral:['Listened','A écouté'],resistant:['Pushed back','A résisté']};
