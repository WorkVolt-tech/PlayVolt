// Damage bounds in the same local coordinates as enemy artwork. Movement,
// ground collision and attack reach still use the original physical w/h.
// Rectangles approximate the solid silhouette, not aura, weapons or particles.
export const HURT_PROFILES={
 skeleton:[[0,7,20,46],[0,-22,16,18]],
 bat:[[0,2,16,16]],
 ghost:[[0,-5,24,30]],
 blood_knight:[[0,3,26,50],[0,-16,26,12],[-12,-2,12,22]],
 necromancer:[[0,3,24,48],[0,-25,20,18]],
 gargoyle:[[0,0,28,36],[0,-12,24,12]],
 warden:[[0,0,44,60],[0,-28,36,24]],
 roadwarden:[[0,0,34,54],[1,-25,18,18],[-12,-14,16,12],[12,-14,16,12]],
 hollowstag:[[0,0,64,30],[-18,17,15,26],[18,17,15,26]],
 gravekeeper:[[0,0,32,52],[4,-22,16,16],[2,-29,34,8],[2,-35,16,11]],
 toadking:[[0,4,72,44],[20,-16,18,18],[6,-18,16,16],[15,-30,24,14]],
 artificer:[[0,0,32,50],[3,-22,20,18]],
 rimetroll:[[0,0,52,70],[8,-26,26,26]],
 mirrorknight:[[0,0,32,56],[2,-30,20,20]],
 thornwing:[[-4,2,44,22],[18,-2,20,20],[-33,2,20,12]],
 colossus:[[0,0,70,110],[4,-46,30,30]],
 bogmother:[[0,0,60,76],[4,-34,24,24]],
 clockwork:[[0,0,46,72],[1,-34,24,20],[0,-48,12,12]],
 frostwraith:[[0,0,46,84],[2,-34,26,27],[0,40,28,12]],
 seraph:[[0,0,28,68],[2,-32,18,18]],
 devourer:[[0,0,110,92],[-30,44,12,34],[-10,50,12,48],[10,50,12,48],[30,44,12,34]],
 turret:[[0,0,24,26],[10,-3,12,6]]
};
const extra={
 echo_knight:[[0,-23,18,15]],echo_wisp:[[0,0,16,24]],echo_scribe:[[0,-21,16,14]],
 bramble_husk:[[0,-33,20,10]],crypt_ghoul:[[0,-23,22,16]],rot_walker:[[1,2,22,20]],
 tinker_bones:[[-6,-25,4,16]],frost_skeleton:[[0,-35,18,16],[-12,-12,10,10],[12,-12,10,10]],void_husk:[[0,-35,24,20]],
 briar_bat:[[0,12,12,12]],plague_bat:[[0,5,22,22]],brass_bat:[[0,-8,18,5]],frost_bat:[[0,-7,12,8]],void_bat:[[0,15,20,16]],
 forest_wisp:[],bog_wisp:[],spark_wisp:[],rime_wraith:[],seraph_wisp:[],void_wraith:[],
 brass_sentinel:[],frostbound_knight:[[0,-28,24,14]],radiant_sentinel:[],abyssal_knight:[[0,-28,24,14]],
 bog_witch:[[0,-32,22,12]],abyss_caller:[[0,-32,24,14]],
 tesla_drone:[],frost_gargoyle:[],marble_gargoyle:[]
};
function rotated(x,y,w,h,a,ox=0,oy=0){const c=Math.cos(a),s=Math.sin(a);return [ox+x*c-y*s,oy+x*s+y*c,Math.abs(w*c)+Math.abs(h*s),Math.abs(w*s)+Math.abs(h*c)];}
function localZones(e,key){
 const a=(HURT_PROFILES[key==='archivist'?'gravekeeper':key==='sovereign'?'devourer':key]||[[0,0,(e.w||22)/(e.size||1),(e.h||36)/(e.size||1)]]).slice(),t=e.animT||0,st=e.state,pose=e.atk?.pose,p=e.prog||0;
 if(key==='bat'||key==='gargoyle'){
  const bat=key==='bat',fl=bat?(st==='active'?.9:Math.sin(t*.35)*.45):(st==='active'?-.9:st==='windup'?.6:Math.sin(t*.2)*.3);
  for(const side of [-1,1])for(const [x,y,w,h] of (bat?[[12,-3,16,9],[23,1,13,8]]:[[13,-6,16,14],[25,0,15,13]]))a.push(rotated(side*x,y,w,h,bat?-side*fl:side*fl));
 }
 if(key==='hollowstag'){const low=pose==='ram'?(st==='windup'?p:st==='active'?1:1-p):0,up=pose==='toss'&&st!=='recover'?(st==='windup'?p*.4:1):0;const hx=40+low*6,hy=-26+low*22-up*6;a.push([hx+4,hy,23,18],[33,-12+low*8,19,22]);}
 if(key==='thornwing'){const flap=st==='active'&&e.atk?.move?-1.1:st==='windup'?.9:Math.sin(t*.2)*.55;for(const side of [-1,1])for(const [x,y,w,h] of [[19,-8,24,19],[42,-13,26,22],[55,-15,15,24]])a.push(rotated(side*x,y,w,h,side*flap*.6-(side<0?.2:0)));}
 if(key==='seraph'){const flap=pose==='dive'&&st==='active'?-.8:pose==='gust'&&st==='active'?.9:Math.sin(t*.12)*.25;for(const [side,len,a0] of [[-1,50,-.5],[-1,40,.3],[1,50,-.5],[1,40,.3]])for(let i=0;i<5;i++)a.push(rotated(len*(.3+i*.15),i*3*(side<0?-1:1),len*.44,9,side*(a0+flap*(side<0?1:-1)*.5)+(side<0?Math.PI:0),-4,-18));}
 if(key==='frostwraith'){let x=22,y=0,y2=6;if(pose==='raise'&&st!=='recover'){x=16;y=-46;y2=-40;}else if(pose==='beam'&&st!=='recover'){x=30;y=-8;y2=-4;}else{y=Math.sin(t*.07)*4;y2=6+Math.cos(t*.07)*4;}a.push([x,y,13,15],[-x,y2,13,15]);}
 if(key==='artificer'&&pose==='kneel'&&st!=='recover')return a.map(([x,y,w,h])=>[x,y+6,w,h]);
 return a;
}
export function enemyHurtboxes(e){
 const type=e.type||{},id=type.hurtId||type.base||'',key=type.base||id,sz=e.size||1,dir=e.dir||1,t=e.animT||0;
 const b=localZones(e,key).concat(extra[id]||[]),scale=type.hurtScale||1,lean=type.hurtLean||0;
 const bob=type.flying?Math.sin(t*.11)*1.5:0,dy=e.rise>0?e.rise/450*e.h:0;
 return b.map(([x,y,w,h])=>{
  const floor=type.flying?0:e.h/(2*sz);
  const q=rotated(x*scale,(y-floor)*scale,w*scale,h*scale,lean,0,floor);
  const cx=e.wx+q[0]*dir*sz,cy=e.y+bob+dy+q[1]*sz,hw=q[2]*sz/2,hh=q[3]*sz/2;
  return {x:cx,y:cy,w:hw*2,h:hh*2,left:cx-hw,right:cx+hw,top:cy-hh,bottom:cy+hh};
 });
}
export function enemyAreaHit(e,x,y,r){
 return enemyHurtboxes(e).some(b=>Math.hypot(Math.max(b.left-x,0,x-b.right),Math.max(b.top-y,0,y-b.bottom))<=r);
}
export function enemyRectHit(e,x,y,w,h){
 return enemyHurtboxes(e).some(b=>Math.abs(b.x-x)<(b.w+w)/2&&Math.abs(b.y-y)<(b.h+h)/2);
}
export function enemyBladeHit(e,pts,hitRect){
 return enemyHurtboxes(e).some(b=>hitRect(pts,b.x,b.y,b.w,b.h));
}
