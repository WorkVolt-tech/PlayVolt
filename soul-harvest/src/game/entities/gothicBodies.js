// Gothic redraws of the base creatures. Regional variants add their parts on top, so the
// reference points in variantBodies.js, palette keys, weapon angles and reach are unchanged.
import {glow,glowStroke,swingAngle} from './enemy.js';
import {ball,bone,cloth,col,dome,flat,fold,legPair,lit,stance,sword,tatter} from './gothicParts.js';
import {batFlap,beat,between,gargoyleFlap,kindOf,mix,mix2,spell} from './enemyMotion.js';
const pc=(e,k,d)=>(e.type.pal&&e.type.pal[k])||d;
const solid=c=>{const m=/^rgba?\(([^)]+)\)/.exec(c);if(!m)return c;return '#'+m[1].split(',').slice(0,3).map(v=>Math.round(+v).toString(16).padStart(2,'0')).join('');};
const hot=e=>e.state==='active'&&!!e.atk?.swing;

// What each skeleton does with its free hand [wound up, released] and blade when it is not slashing.
const FREE={
  cast:{hand:[[-17,-20],[19,-13]],blade:[1.9,2.1]},raise:{hand:[[-13,-33],[15,-22]],blade:[1.7,2]},
  bramble_husk:{blade:[-2.4,1.3]},crypt_ghoul:{hand:[[-19,-4],[19,-17]],blade:[2.3,-.5]},
  rot_walker:{hand:[[-19,-24],[19,-9]],blade:[1.8,2.1],hold:'#9acc33'},tinker_bones:{hand:[[-20,-20],[19,-5]],blade:[1.8,2.1],hold:'#d8b070'}
};
FREE.void_husk=FREE.raise;
export function drawSkeleton(c,e,B){
  const b=col(pc(e,'bone','#d4c4a0')),t=e.animT,ink=flat('#120a18'),rust=col('#8a4e34'),sash=cloth('#7a1830'),steel=col('#707e9c'),{g,o}=beat(e),open=Math.min(1,g+o),kind=kindOf(e),free=kind&&kind!=='swing'?FREE[e.type.hurtId]||FREE.cast:null,lean=mix(e,.04,-.12,.18),swing=Math.abs(e.vx||0)>.25?Math.sin(t*.22)*2.4:Math.sin(t*.07)*.8;
  const hand=free&&free.hand?mix2(e,[-10+swing,4],...free.hand):[-10+swing,4],bend=[mix(e,-10,-16,-2)*(free&&free.hand?1:0)+(free&&free.hand?0:-10),(-12+hand[1])/2];   // the free arm casts, throws or claws
  c.save();c.rotate(lean);
  bone(c,[-4,-12],bend,1.4,b,-.2);bone(c,bend,hand,1.3,b,-.2);
  c.limb([hand[0]-2,hand[1]],7.4,[hand[0]-1.4,hand[1]],7.2,rust,-.08);c.limb([hand[0]-1.6,hand[1]],2.6,[hand[0]-1.6,hand[1]],2.6,col('#c08a34'));                 // battered buckler
  if(free&&free.hold&&e.state==='windup')ball(c,hand[0]+4,hand[1]-6,1.5+3.6*g,col(free.hold));
  c.restore();
  stance(e,3.6).forEach(({knee,foot},i)=>{const k=i?0:-.22,x=i?-2.6:2.6;bone(c,[x,12],[knee[0]+x*.3,knee[1]],1.6,b,k);c.limb(knee.map((v,j)=>v+(j?0:x*.3)),1.7,foot,1.3,b,k);c.limb([foot[0]-1,foot[1]+.4],1.6,[foot[0]+5,foot[1]+.8],1.1,b,k,true);});
  c.save();c.rotate(lean);
  const f=Math.sin(t*.12)*1.6;
  for(let i=0;i<4;i++)ball(c,0,1.4+i*3,1.7,b,-.06);
  c.limb([-4.4,11.4],2.9,[4.4,11.4],2.9,b);
  c.shape([[-6.4,11],[6.4,11],[8+f,19],[5,18],[3+f,24],[0,18.6],[-3+f,22],[-5,18],[-8+f,21.5]],sash,fold(10,t*.05));   // torn sash
  c.shape([[-7,-13],[7,-13],[8,-6],[5,1],[0,3],[-5,1],[-8,-6]],ink,0);                                          // hollow chest
  c.limb([0,-14],1.3,[.6,2],1.2,b,-.1);
  for(let i=0;i<4;i++){const w=8-i*.9,y=-11.4+i*3.6;c.limb([-w,y],1.05,[.4,y+2.2],1,b,-.2);c.limb([.4,y+2.2],1,[w,y],1.1,b,.1);}
  c.limb([-8.4,-13.4],1.6,[8.4,-13.8],1.6,b);
  c.limb([-9.4,-13],3.6,[-8.4,-12.8],3.4,steel);c.line([-13,-10.6],[-5.6,-10.2],col('#c08a34'),3);                  // one surviving shoulder plate
  c.limb([0,-15],1.5,[1,-18],1.5,b,-.2);
  // skull: brow, cheek and a jaw that drops when it strikes
  c.shape([[-6,-18],[-7.6,-23],[-6.4,-28],[-2,-31],[3.6,-31],[7.6,-27.6],[8.2,-22.6],[6.8,-18.4],[-2.4,-17.4]],b,dome(.12));
  c.shape([[-1.6,-17.6+open],[6.4,-17.8+open],[6,-14+open*1.6],[1,-13.4+open*1.6],[-2.4,-15]],b,lit(.3,.5));
  c.shape([[-1.6,-25.6],[2.4,-25.4],[2.4,-20.8],[-1.4,-21.4]],ink,0);c.shape([[4.4,-25.4],[7.8,-25.4],[7.6,-21.4],[4.6,-20.8]],ink,0);
  c.dot(3,-20.4,ink,0,1,2);for(let i=0;i<4;i++)c.dot(-.4+i*1.9,-18+open*.6,ink,0,1,2+open);
  const eye=flat(e.state==='windup'?'#ff7a3a':pc(e,'eye','#ff3a3a'));c.dot(0,-24,eye,2,2,2);c.dot(5.4,-24,eye,2,2,2);
  const rest=swingAngle(e,B.rest,B.raise,B.follow),a=free?mix(e,rest,...free.blade):rest,hx=Math.cos(a)*B.arm,hy=B.py+Math.sin(a)*B.arm;
  sword(c,hx,hy,a,24,2.4,pc(e,'blade','#8898b4'),'#c08a34',e.state==='active');
  const el=[hx*.45+3,(-12.6+hy)/2+3];bone(c,[7,-13],el,1.4,b);bone(c,el,[hx,hy],1.3,b,.06);
  if(free){if(free.hand)spell(e,hand[0]+3,hand[1]-3,pc(e,'eye','#ff3a3a'));else spell(e,hx+Math.cos(a)*20,hy+Math.sin(a)*20,pc(e,'eye','#ff3a3a'));}
  c.restore();
}

export function drawBat(c,e){
  const rush=kindOf(e)==='rush',{g,o}=beat(e),diving=rush&&e.state==='active',fl=batFlap(e),wing=cloth(pc(e,'wing','#4a1c66')),body=cloth(pc(e,'body','#2c1038')),fur=cloth(pc(e,'wing','#4a1c66'));
  if(rush&&o)c.rotate(Math.atan2(e.vy||0,Math.abs(e.vx||0)+.01)*.6*o);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);c.rotate(-fl);const k=s<0?-.14:0;
    c.shape([[2,-3],[12,-13],[24,-12],[32,4],[25.6,1],[20.6,9],[14.6,3.4],[9,10],[2,6]],wing,(u,v)=>.44+k+.3*Math.sin(u*15+v*2)-.3*v);
    c.limb([2,-2],1.6,[12,-12.4],1.2,wing,.3+k);c.limb([12,-12.4],1.2,[31,3],.9,wing,.3+k,true);
    c.line([12,-12],[20,7],wing,0);c.line([12,-12],[9.4,8],wing,0);c.line([12,-12],[26,0],wing,0);c.line([12,-13],[13,-17],col('#e0d2b0'),3);
    c.restore();
  }
  c.shape([[-7,-2],[-8.6,-14],[-1,-6]],body,lit(.3,.5));c.shape([[7,-2],[8.6,-14],[1,-6]],body,lit(.4,.6));
  c.limb([0,1],7.4,[0,5],6.4,body);c.limb([.6,6],3.8,[.6,7],3.2,fur,.16);
  const eye=flat(e.state==='windup'||diving?'#ffb03a':pc(e,'eye','#ff3a2a'));c.shape([[-6,-2.6],[-1.6,-.4],[-2,1.4],[-5.4,1]],eye,.5);c.shape([[6,-2.6],[1.6,-.4],[2,1.4],[5.4,1]],eye,.5);
  c.shape([[-3.6,4],[3.6,4],[2.4,8.4+3*(g*.4+o)],[-2.4,8.4+3*(g*.4+o)]],flat('#1c0612'),0);c.shape([[-3.2,4],[-1,4],[-2,8]],flat('#fff2e0'),4);c.shape([[1,4],[3.2,4],[2,8]],flat('#fff2e0'),4);
  c.limb([-2.6,10],.9,[-3,12.6],.7,body);c.limb([2.6,10],.9,[3,12.6],.7,body);
  spell(e,2,8,pc(e,'eye','#ff3a2a'),12);
}

export function drawGhost(c,e){
  const {g:G,o}=beat(e),cast=kindOf(e)==='cast',grow=1+G*(cast?.1:.25),wv=Math.sin(e.animT*.09)*3,w2=Math.sin(e.animT*.09+1.7)*3;
  c.scale(grow*(1+(cast?.06:.25)*o),grow*(1-(cast?.03:.15)*o));
  const g=col(solid(pc(e,'g0','rgba(170,195,255,.9)'))),dark=flat('#0e1230');
  c.shape([[-9,-16],[-15,-4],[-16+w2,14],[-12+wv,29],[-7+w2,18],[-2+wv,30],[2,14],[0,-14]],g,fold(9,1,.22,.18));               // trailing back shroud
  for(const s of [-1,1]){const h=cast?mix2(e,[s*17,1+wv],[s*15-3,-17],[s*17+9,-5]):[s*(17+4*o),1+wv-5*G];const j=[s*14+(h[0]-s*17)*.35,3+wv*.6+(h[1]-1-wv)*.45];c.limb([s*9,-3],3,j,2.3,g,s<0?-.2:0);c.limb(j,2.2,h,1.5,g,s<0?-.2:0,true);for(let i=-1;i<2;i++)c.line(h,[h[0]+(cast?mix(e,s*4,s*2,5):s*4),h[1]+i*2.4+(cast?mix(e,2,-3,1):2)],g,s<0?2:4);if(cast)spell(e,h[0],h[1]-1,pc(e,'orb','#9fc0ff'),8);}
  c.shape([[-11,6],[-12.4,-8],[-9,-17],[-2,-22],[5,-21],[10.6,-15],[12.4,-6],[12,7],[13+wv,19],[8,12],[5+w2,24],[1,13],[-3+wv,22],[-7,12],[-12+w2,19]],g,fold(11,.4,.5,.26));
  c.shape([[-6.6,-8],[-5,-14.6],[1,-17.4],[7,-14.6],[8.8,-8],[7,0],[1.4,4],[-4.4,0]],dark,0);                               // hollow hood
  const eye=flat(e.state==='chase'?'#eaf4ff':'#ff4a5a');c.shape([[-4.8,-10.6],[-.6,-8.6],[-1.2,-5.4],[-4.4,-6.4]],eye,.5);c.shape([[7.2,-10.6],[3,-8.6],[3.6,-5.4],[6.8,-6.4]],eye,.5);
  c.shape([[-.4,-2.6],[3.2,-2.6],[2.6,3*o+G],[.2,3*o+G]],eye,.5);
  c.line([-9,-15],[-2,-21.4],g,4);c.line([-2,-21.4],[5,-20.6],g,4);
}

// blade angles for spells: aim a launcher, plunge into the ground, lift to the sky, scoop a wave
const KNIGHT={cast:[-2,-.3],brass_sentinel:[-1,-.1],frostbound_knight:[-2.5,1.35],radiant_sentinel:[-.9,-1.62],abyssal_knight:[2.6,.1]};
export function drawKnight(c,e){
  const kind=kindOf(e),{g,o}=beat(e),charging=kind==='rush',A=pc(e,'armor2','#6a1228'),armor=col(A),dark=cloth(pc(e,'armor','#380a18')),helm=col(pc(e,'helm2','#54101f')),trim=col(pc(e,'trim','#c8894a')),mail=col('#3c3f52'),ink=flat('#0c0610');
  if(charging)c.rotate(mix(e,0,-.05,.18));
  const s=Math.sin(e.animT*.1)*2+(Math.abs(e.vx||0)>.3?3:0)+(kind&&kind!=='swing'?o*4-g*1.5:0),rest=swingAngle(e,1.2,-2.5,1.5),a=charging?mix(e,rest,.6,.2):kind==='cast'?mix(e,rest,...(KNIGHT[e.type.hurtId]||KNIGHT.cast)):rest,hx=6+Math.cos(a)*10,hy=-12+Math.sin(a)*10;
  c.shape([[-7,-20],[7,-20],[4,4],[0,22],[-5-s,18],[-9-s,25],[-14-s,18],[-20-s,23],[-17-s*.6,4],[-13,-10]],dark,fold(10,.4,.4,.28));      // heavy torn cape
  legPair(c,e,{len:16,hip:10,w:4,thigh:mail,boot:armor,trim});
  c.shape([[-9,6],[9,6],[10.6,13],[5,16.6],[0,14],[-5,16.6],[-10.6,13]],armor,(u,v)=>.24+.44*u+.12*Math.sin(v*12));                         // tassets
  c.shape([[-9.6,-18.6],[9.8,-18.6],[11.6,-10],[8.4,-1],[8.6,7],[-8.6,7],[-8.4,-1],[-11,-10]],armor,dome());
  c.line([1.6,-17],[4,-8],trim,3);c.line([4,-8],[1.6,2],trim,2);c.shape([[1.4,-13],[4.6,-8.6],[1.4,-3],[-1.8,-8.6]],trim,lit(.4,.6));
  c.line([-8.6,3.6],[8.4,3.6],trim,3,2);
  c.limb([-12,-15.6],5.6,[-10.6,-15],5.2,armor,-.12);c.shape([[-15.6,-18],[-20.6,-29],[-9.6,-20]],trim,lit(.3,.6));                          // spiked shoulder
  c.shape([[-7.6,-17],[-8.8,-26],[-6.6,-33],[-1,-36],[5.6,-34.6],[9.8,-28],[10,-21],[7,-16.4]],helm,dome(.06));
  c.shape([[-6.4,-30],[-10,-34],[-15,-42],[-3,-34.6]],trim,lit(.34,.6));c.shape([[4,-34.6],[9,-37],[14,-43],[8.6,-30]],trim,lit(.4,.6));
  c.shape([[-1.6,-28.6],[10.4,-28.4],[10,-24.2],[-1,-24]],ink,0);c.line([0,-26.6],[8.6,-26.6],flat(e.state==='windup'?'#ffe066':pc(e,'visor','#ff2a3a')),2,2);
  c.line([4.2,-23.4],[4.2,-17],helm,0);for(let i=0;i<3;i++)c.dot(6.2,-22+i*2,ink,0);c.line([-6,-32],[4,-35],helm,4);
  glowStroke(pc(e,'bladeGlow','#ff0044'),4,()=>{c.moveTo(hx,hy);c.lineTo(hx+Math.cos(a)*34,hy+Math.sin(a)*34);});
  if(kind==='cast')spell(e,hx+Math.cos(a)*31,hy+Math.sin(a)*31,pc(e,'bladeGlow','#ff0044'),13);
  sword(c,hx,hy,a,34,3.6,pc(e,'blade','#e04a5a'),pc(e,'trim','#c8894a'),hot(e));
  const el=[hx*.5+6,(-14+hy)/2+3];c.limb([10,-14],3.4,el,2.8,mail);c.limb(el,3.1,[hx,hy],2.6,armor);ball(c,hx,hy,2.7,armor,.06);
  c.limb([10.4,-16],4.8,[11.6,-15.4],4.6,armor,.06);c.line([6,-12.6],[15.6,-12],trim,3);
  const sh=col(pc(e,'shield','#7a1a2c'));c.save();c.translate(...(kind==='cast'?mix2(e,[0,0],[5,-5],[-4,4]):charging?mix2(e,[0,0],[-3,1],[9,-3]):[0,Math.sin(e.animT*.075)*.8]));   // the shield arm lives too
c.shape([[-22,-12],[-12,-14],[-3,-12],[-4,3],[-12,14],[-21,3]],trim,lit(.24,.66));c.shape([[-20,-10],[-12,-11.8],[-5,-10],[-6,2],[-12,10.6],[-19,2]],sh,dome(-.02));
  c.line([-12.4,-10.6],[-12.4,8.6],trim,3,2);c.line([-18.6,-4],[-6,-4],trim,3,2);c.restore();
}

export function drawNecromancer(c,e){
  const {g,o}=beat(e),big=e.atk?.heavy&&e.type.hurtId!=='abyss_caller',R=8+14*g+(e.state==='active'?12:4)*o,robe=cloth(pc(e,'robe','#2a1c50')),robe2=cloth(pc(e,'robe2','#46307a')),orb=pc(e,'orb','#cc00ff'),f=Math.sin(e.animT*.08)*2,floor=e.h/(2*e.size),bones=col('#dccca6'),gold=col('#b98a3a'),ink=flat('#0a0512'),[sx,sy]=big?mix2(e,[14,-22],[16,-43],[23,-13]):mix2(e,[14,-22],[12,-45],[28,-20]),lift=g*13,
    far=mix2(e,[-8,-3],big?[-21,-31]:[-21,-15],big?[-22,-4]:[-19,-22]);   // staff head and free hand
  {const j=between([-7,-15],far,-.12);c.limb([-7,-15],3.2,j,3.4,robe2,-.16);c.limb(j,3.5,far,3.2,robe2,-.16,true);c.limb(far,1.9,[far[0]-.6,far[1]-2],1.7,bones,-.1);if(g+o>.05)spell(e,far[0],far[1]-3,orb,8);}
  c.shape([[-8,-18],[8,-18],[10,-4],[12,floor-6],[14+f*.5,floor-1],[9+f,floor-3.4],[5+f,floor-.4],[0,floor-4],[-5+f,floor-.6],[-10,floor-4],[-17+f,floor-.6],[-13,2],[-10,-8]],robe,fold(13,.6,.4,.28));
  c.shape([[-1,-14],[6,-14],[7.4,0],[8.6,floor-7],[5,floor-9.6],[1,floor-7],[0,0]],robe2,fold(7,0,.5,.24));                    // embroidered front panel
  for(let i=0;i<4;i++)c.dot(3.4+i*.3,3+i*3.4,gold,3,2,1);
  c.line([-8.6,-.6],[8.4,-.6],gold,3,2);c.shape([[-5,1],[-2.4,1],[-3+f*.3,11],[-5.4+f*.3,10]],gold,.5);
  c.shape([[-13,-16],[-8,-21],[8,-21],[13,-16],[11,-9.6],[6,-12],[1,-8.6],[-5,-12],[-11,-9]],robe2,fold(9,1,.44,.24));       // mantle hung with small skulls
  for(const x of [-7,0,7]){ball(c,x,-11.4,2.3,bones,x*.012);c.dot(x-1,-12,ink,0);c.dot(x+1,-12,ink,0);}
  c.shape([[-8.6,-17],[-9.8,-25],[-7,-33],[-1,-40],[4,-36],[8.6,-29],[9.6,-22],[6.4,-15.6],[-3,-14.4]],robe,(u,v)=>.24+.5*u-.12*v+.14*Math.sin(u*9+v*6));
  c.shape([[-3.4,-18],[-4,-26],[1,-31],[6.6,-28.4],[8,-22],[5,-16.6]],ink,0);
  c.shape([[-1.6,-20.4],[-1.4,-24],[2,-26],[6,-24.6],[6.4,-20.6],[4.6,-17],[1,-17]],bones,lit(.06,.5));                       // a skull deep in the hood
  c.shape([[-1.2,-25],[2,-24],[2,-21],[-1,-22]],ink,0);c.shape([[6.6,-25],[4,-24],[4,-21],[6.4,-22]],ink,0);const eye=flat(pc(e,'eye','#d8b8ff'));c.dot(-.2,-23.4,eye,2,2,2);c.dot(4.6,-23.4,eye,2,2,2);
  c.line([-4,-26],[1,-31],robe2,4);c.line([1,-31],[6.6,-28.6],robe2,4);
  const foot=[14-(sx-14)*.25,floor-1-lift],at=k=>[sx+(foot[0]-sx)*k,sy+(foot[1]-sy)*k];c.limb(at(.1),1.5,foot,1.4,col(pc(e,'staff','#8a5ac0')));for(const k of [.49,.73]){const [x,y]=at(k);c.line([x-2.4,y],[x+2,y],gold,3);}
  const [hx,hy]=at(.3),el=[(7+hx)/2+1,(-15+hy)/2+3];c.limb([7,-15],3.2,el,3.6,robe2);c.limb(el,3.8,[hx-1,hy+1],3.4,robe2,.04,true);c.limb([hx-.6,hy],1.9,[hx+.6,hy-.6],1.7,bones);
  for(const s of [-1,1]){c.limb([sx+s*4,sy+5],1.3,[sx+s*5.6,sy-1],1.1,bones);c.limb([sx+s*5.6,sy-1],1.1,[sx+s*4.4,sy-6],.8,bones,0,true);}
  glow(sx,sy,orb,R/1.6+3);ball(c,sx,sy,4.4+3.6*g+o,col(pc(e,'orb2','#e08aff')),.1);
}

export function drawGargoyle(c,e){
  const rush=kindOf(e)==='rush',{g,o}=beat(e),w=gargoyleFlap(e),idle=Math.sin(e.animT*.1),stone=col(pc(e,'head','#5c5c74')),body=col(pc(e,'body','#40405a')),wing=cloth(pc(e,'wing','#30304a')),horn=col('#d8d0b8'),ink=flat('#100e1a');
  for(const s of [-1,1]){const k=s<0?-.14:0;
    c.save();c.scale(s,1);c.rotate(w);
    c.shape([[4,-10],[18,-24],[27,-17],[36,8],[28.6,3],[23,12],[17,3.6],[10,10],[4,2]],wing,(u,v)=>.42+k+.28*Math.sin(u*15+v*2)-.24*v);
    c.limb([4,-9],2.3,[18,-22],1.8,stone,k);c.limb([18,-22],1.7,[35,7],1,stone,k,true);c.line([18,-21],[23,10],wing,0);c.line([18,-21],[11,8],wing,0);c.line([18,-21],[29,2],wing,0);c.shape([[16.4,-22],[19.6,-31],[21,-21]],horn,lit(.3,.6));c.restore();
  }
  c.limb([-13,-1],1.8,[-20-idle*1.6-4*g,11-5*g+3*o],1.1,body,-.2);
  c.limb([4.4,11],4.4,[8.4,17],3,stone,-.18);c.limb([-5,11],4.6,[-8.4,17.4],3.2,stone);
  for(const [x,k] of [[-8.6,0],[8.8,-.1]]){c.limb([x-1,19],2.2,[x+3,19.4],1.9,stone,k);for(let i=0;i<3;i++)c.limb([x-1.6+i*2.6,20.4],.9,[x-1+i*2.6,22],.6,horn);}
  const farE=mix2(e,[16.6,-1+idle],[20,-15],rush?[17,2]:[21,-6]),farH=mix2(e,[14,8+idle],[17,-28],rush?[10,14]:[27,1]),nearE=mix2(e,[-17,0+idle],[-20,-14],rush?[-17,3]:[-19,-4]),nearH=mix2(e,[-13.4,8+idle],[-17,-28],rush?[-8,14]:[-24,5]);   // claws raised, then flung down
  c.limb([11,-10],4.6,farE,3.4,stone,-.12);c.limb(farE,3.4,farH,3,stone,-.12,true);
  c.shape([[-12.6,-13],[0,-15.6],[12.6,-13],[12.6,-5],[8.4,3],[7.6,13],[-7.6,13],[-8.4,3],[-12.6,-5]],body,dome());
  c.limb([-5,-7.4],4.6,[-4,-6.6],4.4,stone);c.limb([5.6,-7.4],4.6,[5,-6.6],4.4,stone,.08);for(let j=0;j<3;j++){c.limb([-2.6,1+j*4],1.8,[-2,1+j*4],1.8,stone,-.08);c.limb([3,1+j*4],1.8,[3.4,1+j*4],1.8,stone,.06);}
  c.limb([-12,-10],5,nearE,3.6,stone,.02);c.limb(nearE,3.6,nearH,3.2,stone,.02,true);
  for(const [h,j] of [[nearH,nearE],[farH,farE]]){const n=Math.hypot(h[0]-j[0],h[1]-j[1])||1,x=(h[0]-j[0])/n,y=(h[1]-j[1])/n;for(const s of [-1.3,1.2])c.limb([h[0]+x*2-y*s,h[1]+y*2+x*s],.9,[h[0]+x*4.8-y*s*.9,h[1]+y*4.8+x*s*.9],.5,horn);if(!rush)spell(e,h[0]+x*3,h[1]+y*3,pc(e,'eye','#ff7a1a'),9);}
  c.shape([[-8.6,-12],[-10,-19],[-7.6,-25.6],[0,-28],[7.6,-26],[11.6,-19],[11.4,-14],[7,-9.6],[-4,-9.6]],stone,dome(.1));
  c.shape([[-8,-23],[-12,-28],[-14.6,-36],[-8,-31],[-3,-26.6]],horn,lit(.24,.6));c.shape([[5,-26],[9,-30],[13,-37],[13,-28],[10.6,-21]],horn,lit(.34,.6));
  c.shape([[-3,-21.4],[4,-19.6],[11.4,-21.4],[10.8,-16.6],[-2,-16.6]],ink,0);const eye=flat(e.state==='chase'?pc(e,'eye','#ff7a1a'):'#ffe066');c.shape([[-1.6,-20],[3,-18.6],[2.4,-16.8],[-1.2,-17]],eye,.5);c.shape([[10.4,-20],[6,-18.6],[6.4,-16.8],[10,-17]],eye,.5);
  c.shape([[-2,-14],[9.4,-14],[7,-10.6+2.4*(g*.5+o)],[0,-10.6+2.4*(g*.5+o)]],ink,0);for(const x of [-1,2,5.4,8])c.shape([[x-1,-14.4],[x+1.2,-14.4],[x,-11.6]],flat('#f0e8d0'),4);
}

export function drawWarden(c,e){
  const kind=kindOf(e),{g,o}=beat(e),p2=.8+Math.sin(e.animT*.08)*.2,f=Math.sin(e.animT*.07)*4+(kind&&kind!=='swing'?g*3-o*5:0),floor=e.h/(2*e.size),eye=e.phase2?'#ffaa00':'#ff2233',night=cloth('#2a0c30'),blood=cloth('#8a1430'),coat=cloth('#5a1626'),plate=col('#7a2036'),gold=col('#c8923a'),skin=col('#cdb6b0'),hair=col('#d8d4e0'),ink=flat('#12060c');
  c.shape([[-15,-32],[-22,-40],[-31,-48],[-31,-26],[-35,-6],[-43+f,floor-2],[-36+f*.6,floor-7],[-30+f,floor],[-22,floor-7],[-13+f,floor],[-4,floor-7],[6+f*.4,floor-1],[14,floor-7],[22+f*.5,floor],[28,floor-6],[36+f*.3,floor-3],[29,-10],[27,-30],[26,-47],[18,-40],[13,-32]],night,fold(17,.5,.4,.27));
  c.shape([[-14,-31],[-20,-37],[-26,-41],[-26,-22],[-27,-4],[-30+f*.6,floor-9],[-22,floor-13],[-10,floor-9],[4,floor-13],[14,floor-9],[25,floor-12],[23,-8],[22,-26],[21,-40],[15,-36],[11,-31]],blood,fold(15,1.2,.42,.26));
  if(kind&&kind!=='swing'){const h=mix2(e,[-16,-8],[-35,-46],kind==='rush'?[-37,-22]:[-38,-14]),j=between([-17,-21],h,-.12);c.limb([-17,-21],5,j,4.2,coat,-.14);c.limb(j,4.4,h,3.4,plate,-.12);ball(c,...h,3.6,skin,-.1);for(let i=-1;i<2;i++)c.limb([h[0]-1,h[1]+i*2.2],1.2,[h[0]-4.4+g*3,h[1]+i*3.2-g*5],.8,skin,-.08);spell(e,h[0],h[1]-3,'#ff2244',15);}   // the free hand calls the blood
  legPair(c,e,{len:18,hip:22,w:5,thigh:cloth('#3a2838'),boot:coat,trim:gold,gap:5,toe:6});
  c.shape([[-13,8],[13,8],[17,24],[12,30],[7,24],[2,31],[-3,24],[-9,31],[-13,24],[-18,28]],coat,fold(13,.8,.42,.27));
  c.shape([[-13,-27],[0,-30],[14,-27],[16,-15],[11,-2],[12,12],[-12,12],[-11,-2],[-15,-15]],plate,dome(-.04));
  c.line([1.6,-28],[6,-14],gold,3);c.line([6,-14],[2,8],gold,2);c.shape([[1,-23],[6.6,-12.6],[1,3],[-4.6,-12.6]],gold,lit(.3,.7));ball(c,1,-12,2.4,flat('#ff3355'));
  for(let i=0;i<3;i++)c.line([-10+i*.6,-6+i*5],[-4,-4+i*5],plate,0);c.line([-11.6,9],[11.6,9],gold,3,3);c.shape([[-3,8],[4,8],[4.6,14],[.6,16.6],[-3.6,14]],gold,lit(.3,.7));
  for(const s of [-1,1]){const k=s<0?-.16:.04;c.limb([s*17,-23],8,[s*19,-22],7.4,plate,k);c.limb([s*18.6,-17],6.4,[s*20,-16],6,plate,k-.06);c.line([s*17-7,-17.4],[s*17+7,-17.4],gold,s<0?2:3);c.shape([[s*15,-29],[s*20,-36],[s*27,-46],[s*25.4,-26]],gold,lit(s<0?.14:.3,.6));}
  c.shape([[-9,-44],[-13,-34],[-17,-20],[-14,-12],[-10,-20],[-8,-10],[-5,-22],[-4,-44]],hair,fold(8,.5,.5,.28));                               // long white hair
  c.shape([[-8,-46],[9.6,-46],[11.4,-38],[9.6,-31],[4.6,-25],[-1,-26],[-6.4,-32],[-8.6,-39]],skin,(u,v)=>.2+.62*u-.18*v);
  c.line([7,-34],[5.6,-29],skin,1);c.line([2,-28.6],[7.4,-29],ink,0);c.line([-1,-33],[1.6,-28],skin,0);
  c.shape([[-6,-41.6],[2,-39.4],[10.4,-41.4],[9.6,-36.6],[-5,-36.4]],ink,0);
  c.shape([[-12,-44],[-14.6,-53],[-15.6,-61],[-9,-53],[-4.4,-64],[0,-54],[5,-64],[9,-53],[15.4,-60],[14,-52],[12.4,-44]],gold,(u,v)=>.24+.6*u-.1*v);c.line([-12,-45.6],[12,-45.6],gold,4);ball(c,.4,-49,2.4,flat('#ff3355'));ball(c,-8,-48.6,1.4,flat('#ff3355'));ball(c,8.6,-48.6,1.4,flat('#ff3355'));
  c.shape([[-9.6,-43],[-6,-43],[-7,-30],[-10,-22],[-13,-26]],hair,fold(5,1,.5,.3));
  glow(-3,-38,eye,4*p2,.45);glow(6,-38,eye,4*p2,.45);const E=flat(eye);c.shape([[-5,-40.4],[0,-39],[-.6,-37],[-4.4,-37]],E,.5);c.shape([[9,-40.4],[4,-39],[4.6,-37],[8.4,-37]],E,.5);
  const rest=swingAngle(e,1.45,-2.6,1.6),a=kind==='rush'?(e.state==='recover'?-2.2+3.65*(1-(1-Math.min(1,e.prog*3.5))**2):mix(e,rest,2.1,-2.2)):kind==='cast'?mix(e,rest,-2,-.15):rest,hx=14+Math.cos(a)*14,hy=-14+Math.sin(a)*14,tx=hx+Math.cos(a)*56,ty=hy+Math.sin(a)*56,b=a-Math.PI/2;
  c.limb([hx-Math.cos(a)*14,hy-Math.sin(a)*14],2.1,[tx,ty],2,col('#7a5238'));for(const k of [16,30,44])c.line([hx+Math.cos(a)*k-Math.sin(a)*2.4,hy+Math.sin(a)*k+Math.cos(a)*2.4],[hx+Math.cos(a)*k+Math.sin(a)*2.4,hy+Math.sin(a)*k-Math.cos(a)*2.4],gold,3);
  const at=(u,v)=>[tx+Math.cos(b)*u+Math.cos(a)*v,ty+Math.sin(b)*u+Math.sin(a)*v];
  glowStroke('#ff0055',4,()=>{c.moveTo(tx,ty);c.quadraticCurveTo(...at(22,8),...at(30,-14));});
  const steel=col(hot(e)?'#fff0ea':'#c83a54'),outer=[],inner=[],Q=(p,q,r,t)=>{const u=1-t;return [u*u*p[0]+2*u*t*q[0]+t*t*r[0],u*u*p[1]+2*u*t*q[1]+t*t*r[1]];};
  for(let i=0;i<=8;i++){outer.push(Q(at(-4,5),at(24,11),at(33,-17),i/8));inner.push(Q(at(-4,-4),at(18,-1),at(33,-17),i/8));}
  const mid=outer.map((p,i)=>[(p[0]*.55+inner[i][0]*.45),(p[1]*.55+inner[i][1]*.45)]);
  c.shape([...outer,...inner.slice().reverse()],steel,.4);c.shape([...outer,...mid.slice().reverse()],steel,.9,true);ball(c,tx,ty,3.4,gold);
  const el=[(17+hx)/2+2,(-20+hy)/2+4];c.limb([17,-20],4.6,el,3.8,coat);c.limb(el,4.2,[hx,hy],3.4,plate);ball(c,hx,hy,3.8,gold);
  if(kind==='cast')spell(e,tx,ty,'#ff0055',18);
  glow(0,0,'#ff0033',25,.10*p2);
}
