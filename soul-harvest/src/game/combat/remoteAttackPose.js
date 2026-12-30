// Cosmetic-only attack validation shared by ordinary party and authoritative rendering.
import {slidingPose} from './slidePose.js';
import {moveAngle,moveExt} from './bladeRules.js';
import {restAngle} from '../gear.js';
export function normalizeRemoteAttack(def,t=0){
 if(!def||!['a0','a1','dur','blade'].every(k=>Number.isFinite(def[k]))||def.a0<0||def.a1<=def.a0||def.dur<def.a1||def.dur>100000||def.blade<=0||def.blade>240||!Number.isFinite(t))return null;
 const shot=!!def.shot;
 if(shot?!Number.isFinite(def.aim):!Number.isFinite(def.from)||!Number.isFinite(def.to))return null;
 return {def:{...def,...(shot?{from:def.aim,to:def.aim}:{} )},t:Math.max(0,Math.min(def.dur,t))};
}
export function remoteHeroPose(f,kit,lock=false){
 const a=f.atk?normalizeRemoteAttack(f.atk.def,f.atk.t):null;
 const animT=Number.isFinite(f.animT)?f.animT:0,phase=Number.isFinite(f.runPhase)?f.runPhase:0;
 const p={...f,atk:a,dir:f.dir===-1?-1:1,vx:Number.isFinite(f.vx)?f.vx:0,vy:Number.isFinite(f.vy)?f.vy:0,animT,runPhase:phase,squash:f.squash||0,lean:f.lean||0,flip:f.flip||0,castT:f.castT||0};
 p.swordAngle=()=>p.plunging?1.57:lock?-.55+Math.sin(animT*.9)*.04:p.hang?-1.3:a?(a.def.shot?a.def.aim:a.def.off?1.15:moveAngle(a.def,a.t)):Number.isFinite(f.angle)?f.angle:p.dashing&&!slidingPose(p)?2.75:p.guarding?-.25:p.crouching?.45+Math.sin(animT*.05)*.04:!p.onGround?p.vy<0?-1:.4:restAngle(kit.gear.weapon.type,Math.abs(p.vx)>.8,Math.abs(p.vx)>.8?phase:animT*.05);
 p.mainExt=()=>a&&!a.def.off?moveExt(a.def,a.t):0;
 p.offExt=()=>a&&(a.def.off||a.def.both)?moveExt(a.def,a.t):0;
 p.offAngle=()=>a&&(a.def.off||a.def.both)?moveAngle(a.def,a.t)+(a.def.both?.35:0):null;
 return p;
}
