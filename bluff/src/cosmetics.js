import {AVATARS} from './data.js';
export const DEFAULT_STYLE=Object.freeze({avatar:'🎭',frame:'standard',theme:'default',title:'none',badge:'none'});
export const KIND_LABELS={avatar:'Avatars',frame:'Profile frames',theme:'Themes',title:'Titles',badge:'Badges'};
export const METRICS={rounds:'online rounds',points:'points',detective:'correct accusations',sole:'sole correct accusations',fooled:'innocent players fooled',guesses:'correct word guesses',imposterRounds:'imposter rounds'};
const TITLE={rookie:'Undercover Rookie',sharp:'Sharp Eye',lone:'Lone Detective',phantom:'Phantom',oracle:'Oracle',veteran:'Veteran',legend:'Bluff Legend',mastermind:'Mastermind',untouchable:'Untouchable'};
const BADGE={first:'🎖️',hunter:'🎯',double:'🎲',insider:'💯',elite:'💎'};
const THEMES=['default','crimson','emerald','violet','gold','ice'];
const FRAMES=['standard','signal','crimson','emerald','violet','gold','diamond'];
export const titleName=id=>TITLE[id]||'';
export const badgeIcon=id=>BADGE[id]||'';
export const themeClass=id=>'bluff-theme-'+(THEMES.includes(id)?id:'default');
export const frameClass=id=>'bluff-frame-'+(FRAMES.includes(id)?id:'standard');
export function usableStyle(data,registered){return registered&&data?.registered?{...DEFAULT_STYLE,...data.appearance}:DEFAULT_STYLE}
export function usableAvatar(avatar,data,registered){return AVATARS.includes(avatar)||(registered&&data?.registered&&data.styles?.some(s=>s.kind==='avatar'&&s.id===avatar&&s.unlocked))?avatar:DEFAULT_STYLE.avatar}
