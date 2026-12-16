import {positions,type Position} from './athleteProgress';
export const PLAYING_STYLES={"QB":["pocket","deep-passer","mobile"],"RB":["power-runner","speed-runner","receiving-back"],"FB":["lead-blocker","short-yardage","utility-back"],"WR":["deep-route","precise-route","possession"],"TE":["blocking-end","receiving-end","balanced-end"],"OL":["pass-protection","run-blocking","balanced-line"],"DL":["edge-rush","run-defense","interior-rush"],"LB":["run-support","field-reader","coverage"],"CB":["man-coverage","zone-coverage","press"],"S":["deep-coverage","box-safety","ball-hawk"],"K":["distance","accuracy","pressure"],"P":["distance","placement","hang-time"]} as const satisfies Record<Position,readonly string[]>;
export const SIZE_LIMITS={"QB":[175,210,75,125,191,100],"RB":[165,195,75,120,180,95],"FB":[170,200,85,140,185,110],"WR":[165,205,65,115,185,90],"TE":[180,215,90,145,195,115],"OL":[180,215,110,180,195,145],"DL":[175,215,100,180,193,130],"LB":[170,210,85,140,190,110],"CB":[165,200,65,115,181,88],"S":[165,205,70,125,185,95],"K":[165,200,65,115,182,85],"P":[165,205,65,120,187,90]} as const satisfies Record<Position,readonly [number,number,number,number,number,number]>;
export const BODY_TYPES=['lean','balanced','power'] as const;
export const HAIR_STYLES=['bald','short','curly','braids'] as const;
export const SKIN_TONES=['#f1c6a5','#c9966c','#a56e49','#794b36','#513325','#352219'] as const;
export type AthleteProfile={heightCm:number;weightKg:number;jersey:number;body:typeof BODY_TYPES[number];hair:typeof HAIR_STYLES[number];skin:typeof SKIN_TONES[number];style:string};
export function defaultAthleteProfile(position:Position):AthleteProfile{const s=SIZE_LIMITS[position];return {heightCm:s[4],weightKg:s[5],jersey:1,body:'balanced',hair:'short',skin:SKIN_TONES[2],style:PLAYING_STYLES[position][0]};}
export function validateAthleteProfile(position:Position,p:AthleteProfile){
 if(!positions.includes(position))return 'INVALID_POSITION';
 const [minH,maxH,minW,maxW]=SIZE_LIMITS[position];
 if(!Number.isInteger(p.heightCm)||p.heightCm<minH||p.heightCm>maxH||!Number.isInteger(p.weightKg)||p.weightKg<minW||p.weightKg>maxW)return 'INVALID_SIZE';
 if(!Number.isInteger(p.jersey)||p.jersey<0||p.jersey>99)return 'INVALID_JERSEY';
 if(!BODY_TYPES.includes(p.body)||!HAIR_STYLES.includes(p.hair)||!SKIN_TONES.includes(p.skin)||!(PLAYING_STYLES[position] as readonly string[]).includes(p.style))return 'INVALID_PRESET';
 return null;
}
// Provisional symmetric tradeoffs. Apply to physical simulation only after shared-engine integration.
export function bodyTradeoff(body:AthleteProfile['body']){switch(body){case 'lean':return {speed:3,strength:-3};case 'power':return {speed:-3,strength:3};case 'balanced':return {speed:0,strength:0};default:throw Error('INVALID_BODY');}}
