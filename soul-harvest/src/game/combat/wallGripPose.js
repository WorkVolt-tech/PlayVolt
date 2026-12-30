// Cosmetic rig only. Coordinates in the wall-facing hero's local space.
// Collider is 22 px wide: palm and boot toe touch the wall at x=11.
// Legacy boolean cling packets use the sender's wall-facing direction.
export function wallGripPose(p,type){
 if(p.onGround||p.hang||p.climb||p.dashing||p.plunging||p.atk||!p.cling)return null;
 const side=p.wallSide===-1||p.wallSide===1?p.wallSide:
  p.cling===-1||p.cling===1?p.cling:p.dir===-1?-1:1;
 const bulky=['greatsword','scythe','axe','staff','spear','bazooka','rifle','machinegun','crossbow'].includes(type);
 return {side,hand:[8.7,-8],nearFoot:[5.3,15.2],rearFoot:[-5,19],
  knee:[1,6.3],carry:{hand:type==='staff'?[-4,4]:[-4,0],ang:bulky?-2.45:2.55}};
}
