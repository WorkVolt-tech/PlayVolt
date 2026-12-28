// The hero as a gothic sprite: long coat, flowing cape, tall boots and hand-placed face pixels.
// hero.js still owns every pose, joint and weapon position; these functions only paint them.
import {rampOf} from '../core/clay.js';
const CRIMSON='#8a1730',GOLD='#c08a34',LEATHER='#5a3220',STEEL='#707e9c',INK='#0b0712';
const cloth=c=>rampOf(c,true),plain=c=>rampOf(c);
const wave=(f,p,b,a)=>(u,v)=>b+a*Math.sin(u*f+p+v*2.4)+.16*u;
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
let fit=null;
// drag/flow describe this pose's cloth; both come from the pose itself, never from a clock.
export function dress(kit,female,drag,flow){const g=kit.gear;fit={chest:g.chest,look:kit.look,cloak:g.cloak,head:g.head,female,drag,flow,
  lining:g.cloak.lining||(g.cloak.color&&g.cloak.color.toLowerCase()==='#5a0a14'?GOLD:CRIMSON)};}
// The starter hood is worn thrown back, so the face and hair show.
export const hoodDown=head=>head.kind==='hood'&&head.id==='wanderer_hood';

export function cape(c,hemX,hemY,LIFT){const {cloak,drag,lining}=fit,torn=cloak.lining?0:1,low=Math.min(14+LIFT-Math.min(8,drag*.45),hemY-4);
  c.shape([[-5,-13],[5,-13],[6-drag*.3,0],[7-drag*.48,low],[2-drag*.6,low+3],[-2-drag*.5,low+1-torn*2],[-5-drag*.6,hemY-1],[hemX+4,hemY-3*torn],[hemX+1,hemY-1],[-9,0]],cloth(lining),wave(9,1,.36,.24));
  c.shape([[-1,-15],[-7,-14.5],[-10-drag*.3,-6],[-13-drag*.6,hemY-10],[hemX-3,hemY-3*torn],[hemX,hemY],[hemX+3,hemY-4*torn],[hemX+6,hemY-1],[-4-drag*.55,hemY-5*torn],[-1-drag*.5,low+1],[-1-drag*.3,2]],cloth(cloak.color),wave(8,.2,.4,.27));}

export function leg(c,hip,knee,foot,pants,feet,f,pitch){const k=f<.8?-.2:0,w=fit.female?.92:1,tall=feet.kind==='leather'?.12:feet.kind==='greaves'?.02:.24;
  c.limb(hip,3.2*w,knee,2.3*w,cloth(pants),k);
  const top=mix(knee,foot,tall),boot=feet.kind==='greaves'?plain(feet.color):cloth(feet.color);
  c.limb(knee,2.3*w,top,2.2*w,cloth(pants),k,true);
  c.limb(top,2.7*w,[foot[0],foot[1]-2],1.8,boot,k);
  c.save();if(pitch){c.translate(foot[0],foot[1]-1.4);c.rotate(pitch);c.translate(-foot[0],-foot[1]+1.4);}
  c.limb([foot[0]-.5,foot[1]-1.6],1.9,[foot[0]+4.2,foot[1]-.8],1.3,boot,k,true);c.line([foot[0]-2.4,foot[1]+.1],[foot[0]+4.6,foot[1]+.1],boot,0);c.restore();
  const trim=plain(feet.kind==='leather'?GOLD:feet.trim||feet.color),s=f<.8?1:3;
  c.line([top[0]-2.4*w,top[1]+.4],[top[0]+2.2*w,top[1]-.4],trim,s);
  if(feet.kind==='greaves'){c.limb([knee[0]+.6,knee[1]],2.7,[knee[0]+.7,knee[1]+.2],2.6,boot,k+.12);c.line(mix(top,foot,.25).map((v,i)=>v+(i?0:1)),mix(top,foot,.8).map((v,i)=>v+(i?0:1)),boot,s+1);}}

export function arm(c,sh,elbow,hand,glove,far,big){const ch=fit.chest,k=far?-.2:0,plate=ch.kind==='plate',w=fit.female?.9:1,sleeve=plate?plain(ch.pauldron):ch.kind==='mail'?plain(ch.body):cloth(ch.body);
  c.limb(sh,2.4*w,elbow,1.9*w,sleeve,k);
  c.limb(elbow,2*w,hand,1.7*w,sleeve,k,true);
  const g=cloth(glove),cuff=mix(elbow,hand,.3);
  c.limb(cuff,big?3.3:2.1*w,mix(elbow,hand,.88),big?3:1.7*w,big?plain(glove):ch.kind==='tunic'?plain(STEEL):g,k-.04);
  c.limb(hand,big?3.2:1.9,hand,big?3.2:1.9,g,k+.05);}

export function shoulder(c,chest,x,y,f){if(chest.kind==='robe')return;const far=f<1,r=plain(chest.kind==='tunic'?STEEL:chest.pauldron),k=far?-.2:.06;
  if(chest.kind==='plate'){c.limb([x-.6,y+2.6],3,[x+.4,y+2.8],2.8,r,k-.1);}
  c.limb([x-.6,y],2.8,[x+.4,y+.2],2.6,r,k);c.line([x-3,y+2.1],[x+2.6,y+2.4],plain(chest.kind==='tunic'?GOLD:chest.trim),far?1:3);}

export function torso(c,ch,breath){const F=fit.female,s=-Math.min(9,fit.drag*.62)+fit.flow*.35,k=ch.kind,body=k==='mail'||k==='plate'?plain(ch.body):cloth(ch.body),gold=plain(k==='tunic'?GOLD:ch.trim),b=breath*.35;
  // coat tails / robe / armour skirt hang from the belt, over the legs
  if(k==='robe')c.shape([[-5,2],[5,2],[7+s*.2,11],[8+s*.5,20],[3+s*.6,19],[-1+s*.7,20.6],[-5+s*.9,19],[-9+s,20],[-7+s*.4,10]],body,wave(10,1.4,.42,.26));
  else if(k==='tunic'){c.shape([[1,3],[5,3],[6.6+s*.2,9],[6+s*.4,14],[3+s*.4,11],[1+s*.2,7]],body,wave(5,0,.42,.2));
    c.shape([[-5,2.6],[2.4,2.6],[1.4+s*.2,8],[-1+s*.6,14],[-3+s*.8,12.6],[-6+s,17],[-9+s*1.1,14.5],[-7+s*.5,8]],body,wave(8,2,.44,.26));}
  else if(k==='mail')c.shape([[-5,3],[5,3],[6+s*.1,9],[4,8.2],[2,9.6],[0,8.4],[-2,9.8],[-4,8.4],[-6.4+s*.3,9.6]],body,(u,v,x,y)=>.3+.35*u+((x+y)&1)*.18);
  else for(let r=1;r>=0;r--)c.shape([[-5.4+r*.3,2.6+r*2.6],[5.2,2.6+r*2.6],[6.4,6.6+r*2.8],[-6.2+r*.3+s*.1,6.6+r*2.8]],plain(ch.pauldron),(u,v)=>.28+.5*u-.25*v);
  const pts=F?[[-4.6,-13.6],[-1,-14.8],[3,-14.2],[4.8+b,-11],[6.4+b,-8],[4.4,-4.4],[3,-.6],[4.8,3],[5,4.6],[-5,4.6],[-4.6,2.6],[-3.2,-1],[-4.8,-7]]
    :[[-5.2,-13.6],[-1,-15],[3.4,-14.6],[5.6+b,-11.4],[5.5+b,-8],[4.2,-3.6],[3.4,.4],[4.2,4.6],[-4.2,4.6],[-3.6,.4],[-5.4,-6]];
  c.shape(pts,body,k==='mail'?(u,v,x,y)=>.2+.5*u-.12*v+((x+y)&1)*.2:k==='plate'?(u,v)=>.18+.75*Math.sin(Math.min(1,u*1.12)*2.2)*(1-v*.35):(u,v)=>.2+.62*u-.16*v);
  if(k==='tunic'){c.shape(F?[[1.4,-14],[3.4,-13.8],[5.6+b,-8.4],[3.8,-4],[2.6,1.8],[.8,1.8],[1.6,-6]]:[[1.2,-14.6],[3.4,-14.2],[4.8+b,-9],[3.5,-3],[3,1.8],[.8,1.8],[1.6,-6]],cloth(fit.lining),(u)=>.4+.42*u,true);
    c.line([1.4,-14],[1.2,1.6],body,0);for(let i=0;i<4;i++)c.dot(2.8-(i===3?.7:0)+(i===1?.5:0),-12+i*3.6,gold,4);}
  else if(k==='plate'){c.line([-4.6,-1.4],[4.4,-2],gold,3);c.line([2.4,-13.6],[4.6,-7],gold,3);c.line([4.6,-7],[3.6,-2],gold,2);c.shape([[-4.4,-15.4],[3.8,-15.6],[4.2,-13.2],[-4.6,-13.2]],plain(ch.light),(u)=>.35+.5*u);}
  else if(k==='mail'){c.shape([[-5,-15],[4,-15],[4.6,-12.4],[-5.4,-12.4]],plain(ch.trim),(u)=>.3+.45*u);c.line([-5,-7],[5,-3],plain(LEATHER),3,2);}
  else{c.shape([[1,-14.6],[3.6,-14.4],[5,-7],[2.4,2],[.6,2],[2.6,-7]],plain(ch.trim),(u)=>.4+.4*u,true);c.line([-2.4,-11],[-2,1],body,1);}
  c.line([-4.2,2.2],[3.8,2.2],plain(k==='robe'?ch.trim:LEATHER),2,2);c.dot(2,2.2,plain(GOLD),4,2,2);
  if(k==='robe')c.shape([[-3.4,4],[-1.6,4],[-2.4+s*.5,12],[-4.6+s*.5,11]],plain(ch.trim),.5);
  shoulder(c,ch,F?-2.8:-3.4,-12.4,.8);}

// ---- head: 12-wide pixel maps, centre of the skull at column 6, row 6
const FACE=['............','...sssss....','..sssSSSSs..','..sssSSSSSS.','..msssSSSSS.','..msssDDeSS.','..mmsssSSSSs','..mmssSSSSn.','...mmssSmm..','....mmmsS...','.....mmm....'];
const FACE_F=['............','...sssss....','..sssSSSSs..','..sssSSSSSS.','..msssDDDSS.','..msssDeeSS.','..mmsssSSSS.','...mmssSSS..','...mmsssLL..','....mmmSS...','.....mm.....'];
const HAIR={
  none:[0,['...ttttt....','..tt....t...','.t..........']],
  short:[-1,['....hw.wh...','...hwwhwwh..','..ghwwwwwhh.','.gghhwwhhhh.','.ggghhhg..h.','.gggg.......','.ggg........','..g.........']],
  swept:[-3,['.....hwwh...','...hhwwwwhh.','..ghwwwwwwhh','.ghhwwhhhhhh','.gghhhhhg.hh','.ggghhg....h','.gggg.......','.ggg........','..gg........']],
  long:[-1,['....hhhh....','..ghwwwwhh..','.ghwwwwwwhh.','.ghwwhhhwwh.','ghwwhhhg..h.','ghwhhhg...h.','ghwhhg......','ghhhhg......','ghhhg.......','gghhg.......','ghhhg.......','gghg........']],
  braid:[0,['...hhwwhh...','..hhwwhhhhh.','.ghwwhhhhh..','.ghhhhg.....','.gghhg......','.ggg........','..gg........']]};
const HELM=['....RRRRR...','..RhwwwwhR..','.ghhwwwwwhh.','.ghhhwwwwwhR','.gghhhwwwwhR','.gghhKKKKKKK','.gghhKKeKKeK','.ggghhwwwwhR','.gggThTKhKhR','.gTgghhKhKh.','..gggghhhh..','..mmgggg....','.mmmmm......'];
const CROWN=['..h...w.....','..h..hw...w.','.gh..hw..hw.','.ghhhwwhhww.','.gghhhGGhhh.'];
export function head(c,headY,tilt,time,sway){const {look,head:gear,female,cloak,lining}=fit,x=.9,y=-19.2+headY*.66,hair=cloth(look.hairColor),skin=plain(look.skin),eye=rampOf(look.eyes,false,true),ink=rampOf(INK,false,true);
  const up=gear.kind==='hood'&&!hoodDown(gear),helm=gear.kind==='helm',st=up||helm?null:look.hairStyle,blink=time%230<7;
  c.save();c.translate(.6,-14);if(tilt)c.rotate(-tilt*.65);c.translate(-.6,14);
  if(st==='long')c.shape([[x-1,y-5],[x-5,y-3],[x-7+sway*.4,y+4],[x-8.6+sway,y+13],[x-7+sway*1.1,y+17],[x-5+sway,y+13.6],[x-3.4+sway*.9,y+15.6],[x-2+sway*.4,y+7],[x,y+3]],hair,wave(9,.6,.46,.3));
  else if(st==='braid'){let a=[x-4.6,y+3];for(let i=0;i<5;i++){const n=[a[0]-.7+sway*.2,a[1]+2.9];c.limb(a,2-i*.15,a,2-i*.15,hair,i%2?-.04:.08);a=n;}c.dot(a[0]-1,a[1]-2.6,plain(GOLD),4,2);c.limb([a[0],a[1]-.6],1.2,[a[0]+sway*.2,a[1]+1.8],.7,hair);}
  c.limb([.2,-13.5],2.1,[x-.2,y+4],2,skin,-.22);
  // high collar behind the jaw
  if(cloak.color){const r=cloth(cloak.color);c.shape([[-6,-11.6],[-7.4,-18],[-3.8,-17],[-1.6,-14.6],[2.6,-13.6],[4.4,-15.4],[4,-11.4]],cloth(lining),(u)=>.34+.4*u);c.line([-6.4,-12],[-7.6,-18],r,3,2);}
  else if(hoodDown(gear))c.limb([-4,-13.4],2.2,[2,-13],1.8,cloth(gear.color));
  const pal={s:[skin,2],S:[skin,3],m:[skin,1],n:[skin,0],D:blink?[skin,1]:[ink,0],e:blink?[skin,0]:[eye,2],L:[rampOf('#b04a58'),2],h:[hair,2],w:[hair,4],g:[hair,1],t:[hair,1]};
  if(helm){const h=plain(gear.color);c.map(x,y,HELM,{h:[h,2],w:[h,3],g:[h,1],R:[h,4],K:[ink,0],e:[eye,2],T:[plain(gear.trim),4],m:[plain('#4a4e56'),1]},6,6);c.restore();return;}
  c.map(x,y,female?FACE_F:FACE,pal,6,6);
  if(up){const h=cloth(gear.color),t=plain(gear.trim||gear.color);
    if(look.hairStyle!=='none')c.map(x,y,['....hhwwhh..','...hh.hh.wh.',look.hairStyle==='swept'?'.........hwh':'............'],pal,6,4);
    c.shape([[x+5.4,y-3.2],[x+4.6,y-7],[x,y-9.4],[x-5.4,y-8.4],[x-7.6,y-3],[x-7.4,y+4],[x-8,y+8],[x+2.6,y+7.6],[x-1.6,y+4.6],[x-3,y],[x-1.6,y-3.4],[x+1.8,y-4.6]],h,(u,v)=>.3+.5*u-.2*v+.12*Math.sin(u*9+v*5));
    c.line([x-1.8,y-3.4],[x+1.6,y-4.6],t,4);c.line([x+1.6,y-4.6],[x+5,y-3.4],t,4);c.line([x-2.8,y],[x-1.8,y-3.4],t,3);}
  else{const [o,rows]=HAIR[look.hairStyle]||HAIR.short;c.map(x,y,rows,pal,6,6-o);
    if(gear.kind==='crown'){const h=plain(gear.color);c.map(x,y,CROWN,{h:[h,3],w:[h,4],g:[h,2],G:[rampOf(gear.trim,false,true),2]},6,8);}}
  c.restore();}
// long hair or a braid falling out of a raised hood, over the near shoulder
export function locks(c,headY,sway){const {look,head:gear}=fit;if(gear.kind!=='hood'||hoodDown(gear))return;const hair=cloth(look.hairColor),y=headY*.66;
  if(look.hairStyle==='long')c.shape([[1.6,-16+y],[4.4,-15+y],[5+sway*.4,-7],[5.6+sway,0],[3.6+sway,2],[2+sway*.6,-3],[1.4,-9]],hair,wave(6,0,.48,.28));
  else if(look.hairStyle==='braid')for(let i=0;i<5;i++)c.limb([2.6+i*.6+sway*.2*i,-14+i*3],2-i*.15,[2.6+i*.6+sway*.2*i,-13.6+i*3],1.9-i*.15,hair,i%2?-.04:.08);}

// sword, greatsword or dagger along +x from the grip; the reach is exactly the game's own blade length
export function blade(c,w,len,live){const big=w.type==='greatsword',dag=w.type==='daggers',a=big?5:3,W=big?3.9:dag?1.9:2.5,tip=big?9:dag?5:7,L=Math.max(a+tip+1,len),steel=plain(live?'#f4ead2':w.blade),gold=plain(w.guard),wrap=plain(LEATHER);
  const grip=big?8:dag?4.8:5.8,guard=big?7.5:dag?3.6:5.4;
  c.limb([-grip+1,0],1.4,[a,0],1.4,wrap);c.limb([-grip,0],1.9,[-grip,0],1.9,gold);
  c.shape([[a,-W],[L-tip,-W*.86],[L,0],[L-tip,W*.86],[a,W]],steel,.44);
  c.shape([[a,-W],[L-tip,-W*.86],[L,0],[a,0]],steel,.88,true);
  if(!dag)c.line([a+2,.2],[L-tip-3,.2],steel,1);
  c.limb([a-.4,-guard],1.2,[a-.4,guard],1.2,gold);c.limb([a-.4,0],1.7,[a-.4,0],1.7,gold,.1);}
