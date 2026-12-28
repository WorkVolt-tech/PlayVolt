import {fallBlend} from './locomotionPose.js';
// Visual carry transforms only. Shared hero renderer consumes these in solo,
// party and authoritative modes. No changes to attack geometry or timing.
const poses={
 sword:{hand:[5,1],rise:-.82,fall:2.12,glide:2.48},
 daggers:{hand:[6,-2],rise:-.38,fall:1.95,glide:2.35,offHand:[10.5,-1],offAng:1.1},
 greatsword:{hand:[7.2,-8.6],rise:-2.3,fall:-2.3,glide:-2.3},
 scythe:{hand:[7.6,-8.2],rise:-2.25,fall:-2.25,glide:-2.25},
 axe:{hand:[7.6,-8.2],rise:-2.3,fall:-2.3,glide:-2.3},
 spear:{hand:[13.5,-3.5],rise:-.75,fall:-.2,glide:-.3},
 whip:{hand:[5.5,3.4],rise:1.48,fall:1.64,glide:1.9},
 bow:{hand:[6,0],rise:1.05,fall:1.3,glide:1.3},
 crossbow:{hand:[7,-3],rise:.55,fall:.7,glide:.85},
 staff:{hand:[8,6.5],rise:-.95,fall:-1.02,glide:-1.06},
 wand:{hand:[6,-2],rise:-.76,fall:1.15,glide:1.6},
 glock:{hand:[6,0],rise:1.2,fall:1.3,glide:1.45},
 revolver:{hand:[6,0],rise:1.2,fall:1.3,glide:1.45},
 machinegun:{hand:[7,-3],rise:.5,fall:.6,glide:.8},
 rifle:{hand:[7,-3],rise:.45,fall:.55,glide:.75},
 bazooka:{hand:[7,-5],rise:-.15,fall:-.1,glide:-.1}
};
export function airCarryPose(type,p){
 if(p.onGround||p.atk||p.dashing||p.plunging||p.castT>0||p.hang||p.cling||p.climb||p.guarding)return null;
 const o=poses[type];if(!o)return null;
 const {hand,offHand,offAng}=o;
 // Ease through the jump apex rather than snapping from the rise to the fall angle.
 return {hand,ang:p.gliding?o.glide:o.rise+(o.fall-o.rise)*fallBlend(p.vy||0),offHand,offAng};
}
