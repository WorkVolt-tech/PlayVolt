// Gothic bodies for the region bosses, their lairs and the Echo foes. bosses.js keeps every
// pose, weapon angle, reach and hurtbox; these functions only paint the figure around them.
import {ball,cloth,col,dome,flat,fold,legPair,lit} from './gothicParts.js';
import {beat,between,kindOf,mix,mix2,spell} from './enemyMotion.js';
const INK='#0c0812',GOLD='#b98a3a',ends=(x0,x1,y,n,d,s=0)=>{const p=[];for(let i=0;i<=n;i++)p.push([x1+(x0-x1)*i/n+s*(i%2?1:.4),y-(i%2)*d]);return p;};
const sway=(e,k=2)=>Math.sin(e.animT*.08)*k-Math.max(-3,Math.min(3,(e.vx||0)*(e.dir||1)))+mix(e,0,1.5,-3);      // cloth trails the motion of each attack

// Road Warden: hooded headsman in a chained tabard
export function roadwarden(c,e){
  const s=sway(e),coat=cloth('#3a2a24'),red=cloth('#6a1a20'),iron=col('#565c70'),brass=col(GOLD),hood=cloth('#2c1c26'),ink=flat(INK);
  c.shape([[-8,-18],[4,-18],[2,12],...ends(-20+s,2,24,6,5,s*.3),[-15,-6]],hood,fold(9,.5,.38,.26));
  legPair(c,e,{len:16,hip:12,w:4,thigh:coat,boot:iron,trim:brass});
  c.shape([[-13,-16],[0,-18],[13,-16],[13.6,-6],[10,2],[12,13],[-12,13],[-10,2],[-14,-6]],coat,dome(-.02));
  c.shape([[-6,-15],[8,-15],[7,6],[9+s*.3,15],[6+s*.4,22],[3+s*.4,17],[0+s*.5,25],[-3+s*.5,17],[-7+s*.5,21],[-6,6]],red,fold(8,0,.44,.27));
  c.line([1.4,-13],[1.4,2],brass,3,2);c.line([-3,-9],[6,-9],brass,3,2);
  c.line([-11.6,4],[11.6,4],col('#5a3a24'),2,4);c.shape([[-1,3],[4,3],[4,8.4],[-1,8.4]],brass,lit(.4,.6));for(let i=0;i<7;i++)c.dot(-9+i*2.6,9+(i%2),iron,3,2,1);
  c.limb([-13,-14],6.4,[-11.6,-13.6],6,iron,-.12);c.shape([[-17,-17],[-20,-26],[-12,-19]],iron,lit(.3,.6));c.line([-18.6,-10],[-7,-9.4],brass,2);
  c.shape([[-8,-15],[-10.4,-24],[-8,-32],[-1,-38],[6,-36.6],[11,-30],[11.6,-22],[8,-15]],hood,(u,v)=>.24+.5*u-.1*v+.12*Math.sin(u*9+v*6));
  c.shape([[-3,-31],[4,-33.6],[10.6,-31],[11,-22],[7.6,-16.6],[1,-16.6],[-3,-22]],iron,dome(.06));
  c.shape([[-1.4,-28.6],[10.8,-28.6],[10.4,-25],[-1,-25]],ink,0);c.line([5.4,-24.4],[5.4,-17.4],iron,0);for(const [x,y] of [[2.4,-22.6],[2.4,-20],[8,-22.6],[8,-20]])c.dot(x,y,ink,0,1,2);
  const eye=flat(e.phase2?'#ff5533':'#ffaa44');c.dot(1,-27.4,eye,2,3,2);c.dot(6.6,-27.4,eye,2,3,2);
  c.limb([12,-14],6,[13,-13.4],5.6,iron,.06);c.shape([[12,-18],[18,-27],[17,-16]],iron,lit(.4,.6));c.line([7,-9.6],[18,-9],brass,3);
}
// Hollow Stag: a rotting stag knitted together by roots
export function hollowstag(c,e,x){
  const {ph,run,moving,rear,low,up,hx,hy}=x,bark=cloth('#4a3820'),dark=cloth('#2c2214'),moss=cloth('#3e6a26'),boneC=col('#c8b890'),ink=flat('#0d0a08');
  const legsAt=[[-22,0,0],[16,Math.PI/2,0],[-15,Math.PI,1],[23,Math.PI*1.5,1]];
  for(const [lx,o,near] of legsAt){const sw=moving||run?Math.sin(ph+o)*7:0,b=lx>0?-10*rear:0,k=near?0:-.22,back=lx<0;
    const knee=[lx+sw*.5+(back?-3.4:1.6),16+b],hock=[lx+sw*.8+(back?.6:.2),23+b];c.limb([lx,3],back?7:5.6,knee,3,bark,k);c.limb(knee,2.6,hock,1.8,bark,k);c.limb(hock,1.8,[lx+sw,28+b],1.9,dark,k,true);c.limb([lx+sw,28.4+b],2.2,[lx+sw+2.4,29+b],1.7,flat('#171008'),0);}
  c.shape([[-33,-4],[-28,-12],[-14,-14],[6,-12],[22,-15],[32,-8],[33,2],[26,11],[10,10],[-8,14],[-24,12],[-33,6]],bark,(u,v)=>.66-.62*v+.1*Math.sin(u*26));
  c.shape([[-8,-5],[10,-6],[15,2],[10,8],[-7,9],[-12,2]],ink,0);for(let i=0;i<5;i++)c.limb([-8+i*5,-7],1.2,[-10+i*5,8.6],1,boneC,-.06+i*.03);     // hollow ribs
  for(let i=0;i<9;i++){const a=-29+i*6.6;c.shape([[a-4,-9],[a-3-(i%2)*2,-17-(i%3)*2],[a+3,-12],[a+4,-7+(i%2)*3]],moss,lit(.3,.5));}
  c.shape([[-31,-6],[-41,-10+Math.sin(e.animT*.2)*2],[-38,2],[-32,4]],moss,fold(7,0,.46,.24));
  c.limb([26,-5],9,[hx-3,hy+5],5.4,bark);for(let i=0;i<5;i++){const t=i/4,px=22+(hx-9-22)*t,py=-10+(hy+2+10)*t;c.shape([[px-2,py-4],[px-7,py+3+(i%2)*3],[px+4,py+4]],moss,lit(.34,.5));}
  const tilt=.3+low*.6-up;c.save();c.translate(hx+4,hy);c.rotate(tilt);                                          // bare skull
  c.shape([[-9,-5],[-3,-7.4],[4,-5],[13,-1],[14,3],[8,4.6],[-2,6],[-9,3]],boneC,(u,v)=>.86-.66*v);c.shape([[-3,-4],[2,-3.4],[1.6,.4],[-2.6,.2]],ink,0);c.line([11,0],[13,1],ink,0,2);for(let i=0;i<4;i++)c.dot(3+i*2.2,4,ink,0,1,2);
  const eye=flat(e.phase2?'#ffdd44':'#9aff6a');c.dot(-1.4,-3,eye,2,2,2);c.shape([[-8,-4],[-14,-7],[-9,0]],bark,.5);c.restore();
}
// Grave Keeper: long-coated gravedigger under a wide hat. The Archivist wears robes instead.
export function gravekeeper(c,e,scribe){
  const s=sway(e),coat=cloth(scribe?'#3c2c4a':'#33301f'),cape=cloth(scribe?'#57406c':'#4a4630'),skin=col('#a49a86'),hat=cloth(scribe?'#2c2038':'#262219'),brass=col(GOLD),ink=flat(INK),eye=flat(e.phase2?'#ff6a3a':'#c8e8ff'),pale=col('#c8c0ac');
  legPair(c,e,{len:13,hip:13,w:3,thigh:coat,boot:col('#4a3426')});
  c.shape([[-9,-16],[9,-16],[11,-4],[10,6],[13+s*.3,17],[9+s*.4,24],[6+s*.4,18],[2+s*.5,23],[-3+s*.6,17],[-7+s*.7,25],[-12+s*.8,18],[-17+s,22],[-13,4],[-12,-6]],coat,fold(12,.5,.4,.27));
  c.line([4,-14],[5.4,16],coat,0);for(let i=0;i<4;i++)c.dot(6.4,-10+i*5,brass,4,2,1);c.line([-10.6,2],[10,2],col('#5a3a24'),2,3);c.shape([[2,1.4],[5.6,1.4],[5.6,5.6],[2,5.6]],brass,lit(.4,.6));
  c.shape([[-14,-8],[-12,-15],[-5,-20],[6,-20],[12,-15],[13,-8],[8,-5],[3,-8.6],[-3,-5],[-9,-8]],cape,fold(10,1,.42,.26));                 // shoulder cape
  if(!scribe){c.limb([-9,4],1,[-10+s*.2,9],1,brass);c.limb([-10+s*.2,11],2.6,[-10+s*.2,12.6],2.6,brass);c.dot(-11+s*.2,11,flat('#ffd070'),2,2,3);}
  c.shape([[-3.4,-26],[7,-27],[11.4,-22],[9.4,-17],[5,-13],[-1,-14.4],[-4,-20]],skin,(u,v)=>.16+.66*u-.1*v);                                // gaunt face
  c.shape([[-1,-25.4],[11,-25.4],[10,-21],[0,-21]],ink,0);c.dot(1,-24,eye,2,2,2);c.dot(6.4,-24,eye,2,3,2);c.line([4,-17.4],[8.6,-18],ink,0);c.line([1,-20.4],[2.6,-15.6],skin,0);
  c.shape([[-4,-21],[2,-15.4],[7,-15.6],[6+s*.2,-6],[2+s*.3,-1],[-1,-8]],pale,fold(6,.4,.46,.3));                                            // long beard
  c.shape([[-6,-28],[-7,-37],[-4,-41.6],[4,-40.4],[9.6,-41],[10.6,-34],[10,-28]],hat,(u,v)=>.24+.5*u-.12*v);c.line([-6.4,-31],[10,-31],scribe?brass:col('#6a2a26'),2,3);
  c.shape([[-16,-28],[-10,-30.4],[12,-30.4],[20,-27],[13,-25.6],[2,-25],[-10,-25.6]],hat,(u,v)=>.7-.5*v);if(!scribe)c.shape([[-14,-27],[-12,-26],[-14.4,-21]],hat,.3);
}
// The Artificer: goggled inventor in a scorched coat
export function artificer(c,e){
  const s=sway(e,1.4),coat=cloth('#5a3a22'),apron=cloth('#8a6a3a'),brass=col('#b8863a'),skin=col('#c8a080'),hair=col('#d8d0c4'),dark=col('#3a2a20'),lens=flat(e.phase2?'#ff5533':'#66ddff');
  c.shape([[-10,-14],[10,-14],[11,-2],[9,6],[12+s*.3,16],[8+s*.4,13.6],[4+s*.4,18],[-1+s*.4,14],[-6+s*.6,19],[-10+s*.7,14],[-15+s,18],[-12,2]],coat,fold(11,.4,.42,.26));
  c.shape([[-5,-11],[7,-11],[7.6,2],[8.4,13],[1,15],[-6,13],[-5.4,2]],apron,(u,v)=>.24+.5*u-.1*v);c.line([-10,2.4],[9.6,2.4],dark,2,3);
  for(const [x,y] of [[-8,4],[-4,4.6],[5,4.4]]){c.limb([x,y],1.1,[x-.4,y+5],1,brass);}c.shape([[0,1.6],[3.6,1.6],[3.6,5.6],[0,5.6]],brass,lit(.4,.6));c.line([-2,-8],[4,-8],apron,1);c.dot(-3,6,brass,4,2,2);
  c.limb([-10,-12],3.6,[-9,-11.6],3.4,brass,-.12);c.limb([9,-12],3.6,[10,-11.6],3.4,brass,.06);
  c.shape([[-8,-14],[-9,-19],[-3,-17],[6,-16.6],[9,-13],[0,-11.6]],coat,lit(.3,.4));
  c.shape([[-5,-27],[-1,-31],[6,-30.4],[10,-26],[11.6,-21],[9.4,-17],[4,-14],[-2,-15],[-5.4,-21]],skin,(u,v)=>.2+.62*u-.14*v);
  c.shape([[-1,-19],[3,-17.4],[9.6,-18.4],[9,-13.4],[5,-9.6],[0,-12]],hair,fold(8,0,.5,.3));                                                  // bristling beard
  c.shape([[5,-31],[0,-35],[-5,-33],[-10,-36],[-9.6,-30],[-14,-28],[-9.4,-24],[-11,-18],[-5,-20],[-3.6,-27]],hair,fold(7,.7,.5,.3));
  c.line([-7,-24.6],[11,-24.6],dark,1,4);ball(c,1.4,-23,3.5,brass);ball(c,8.4,-23,3.5,brass,.1);c.limb([1.4,-23],2,[1.4,-23],2,lens);c.limb([8.4,-23],2.1,[8.4,-23],2.1,lens);c.dot(.4,-24.4,flat('#ffffff'),2);c.dot(7.6,-24.4,flat('#ffffff'),2);
}
// Rime Troll: shaggy ice-hide brute (arms are drawn by bosses.js pose maths through trollArm)
export function rimetroll(c,e){
  const fur=col('#a8bccc'),hide=col('#4a7a9e'),ice=col('#9fd8f4'),ink=flat('#0a1420'),horn=col('#cfc6b0');
  legPair(c,e,{len:18,hip:17,w:6,thigh:fur,boot:fur,gap:7,toe:6});
  c.shape([[-14,-22],[0,-28],[15,-22],[24,-10],[25,6],[20,16],[17,26],[13,19],[9,28],[4,20],[0,28],[-4,20],[-9,28],[-13,19],[-18,26],[-20,16],[-25,6],[-24,-10]],fur,(u,v)=>.22+.42*Math.sin(Math.min(1,u*1.1)*2.1)-.3*v+.17*Math.sin(u*24+v*9));
  c.shape([[-8,-4],[2,-8],[13,-4],[14,6],[8,13],[-3,13],[-9,6]],hide,dome(-.02));for(let i=0;i<3;i++)c.line([-5,0+i*4],[10,-.4+i*4],hide,0);                              // bare belly
  for(const [x,y,h] of [[-20,-14,13],[-13,-20,16],[-5,-24,14]])c.shape([[x-4,y+3],[x-6,y-h],[x+4,y]],ice,lit(.36,.62));                                                    // ice growing from its back
}
export function rimetrollHead(c,e){
  const fur=col('#a8bccc'),hide=col('#4a7a9e'),ink=flat('#0a1420'),horn=col('#cfc6b0'),eye=flat(e.phase2?'#ff6a3a':'#f4fbff');
  c.shape([[-1,-36],[-8,-44],[-6,-52],[3,-40]],horn,lit(.26,.6));c.shape([[14,-37],[21,-44],[20,-52],[9,-40]],horn,lit(.36,.6));
  c.shape([[-6,-20],[-8,-30],[-3,-38],[7,-41],[17,-37],[21,-29],[21,-19],[17,-10],[13,-16],[9,-7],[4,-14],[0,-8],[-3,-14]],fur,(u,v)=>.28+.5*u-.2*v+.15*Math.sin(u*17+v*9));
  c.shape([[3,-33],[12,-35],[20,-32],[21,-24],[17,-17],[8,-16.6],[3,-23]],hide,dome(.06));
  c.shape([[3,-32.6],[11.6,-29.6],[21,-32],[20.6,-28],[12,-26.6],[4,-28]],hide,.12);c.dot(6,-28.6,eye,2,3,2);c.dot(15,-28.6,eye,2,3,2);
  c.shape([[6,-22],[19,-22.4],[17,-17],[8,-16.6]],ink,0);for(const [x,h] of [[7.6,7],[16.4,7]])c.shape([[x-1.8,-17.6],[x+2,-17.6],[x+.6,-17.6-h]],horn,lit(.5,.5));for(const x of [11,13.4])c.shape([[x-1,-22.4],[x+1,-22.4],[x,-19.4]],horn,.9);ball(c,13,-24.6,2.4,hide,.16);
}
export function trollArm(c,sx,a,near){const fur=col('#a8bccc'),hide=col('#4a7a9e'),k=near?.02:-.18,ex=sx+Math.cos(a)*26,ey=-14+Math.sin(a)*26,n=[-Math.sin(a),Math.cos(a)],m=[(sx+ex)/2-n[0]*3,(-14+ey)/2-n[1]*3];
  c.limb([sx,-14],8.4,m,6.6,fur,k);c.limb(m,6.8,[sx+Math.cos(a)*19,-14+Math.sin(a)*19],6.2,fur,k,true);
  for(let i=-1;i<2;i++){const b=[sx+Math.cos(a)*18+n[0]*i*5,-14+Math.sin(a)*18+n[1]*i*5];c.shape([[b[0]-n[0]*2.6,b[1]-n[1]*2.6],[b[0]+n[0]*2.6,b[1]+n[1]*2.6],[b[0]+Math.cos(a)*7,b[1]+Math.sin(a)*7]],fur,.5+k);}
  c.limb([ex,ey],6.4,[ex+Math.cos(a)*1.6,ey+Math.sin(a)*1.6],6,hide,k);for(let i=-1;i<2;i++)c.limb([ex+Math.cos(a)*5+n[0]*i*3.8,ey+Math.sin(a)*5+n[1]*i*3.8],1.8,[ex+Math.cos(a)*8+n[0]*i*3.4,ey+Math.sin(a)*8+n[1]*i*3.4],1.1,hide,k+.1);}
// Mirror Knight: slender duellist in cut-glass plate
export function mirrorknight(c,e){
  const s=sway(e),glass=col('#8cc0e4'),pale=col('#d4eefb'),deep=col('#3f74a8'),silver=col('#a9b8cc'),ink=flat('#081424'),eye=flat(e.phase2?'#ff6a9a':'#7ad8ff'),g=Math.sin(e.animT*.1);
  c.shape([[-7,-17],[4,-17],[2,8],[-2+s,24],[-6+s,17],[-11+s,25],[-15+s*1.1,16],[-21+s*1.2,21],[-14,-2]],deep,(u,v)=>.2+.62*Math.abs(((u*4+v)%1)-.5)*1.4+.1*u);               // cape of shards
  legPair(c,e,{len:14,hip:12,w:3.3,thigh:deep,boot:glass,trim:pale});
  c.shape([[-9,6],[9,6],[12,15],[5,20],[0,13],[-5,20],[-12,15]],glass,(u,v)=>u<.5?.3+.3*v:.8-.3*v);
  c.shape([[-10,-16],[0,-18],[0,8],[-7,7],[-6,-1],[-11,-8]],glass,(u,v)=>v<.4?.36+.3*u:.2+.3*u);c.shape([[0,-18],[10.6,-16],[11.6,-8],[7,-1],[7.6,7],[0,8]],glass,(u,v)=>v<.42?.96-.3*u:.5+.2*u,true);
  c.shape([[0,-15],[5.6,-8],[1,0],[-4,-8]],pale,(u)=>u<.5?.6:.98);c.line([-7,5],[7.6,5],silver,3,2);
  c.shape([[-7,-18],[-17,-21],[-20,-13],[-13,-8],[-7,-10]],glass,lit(.16,.4));c.shape([[-13,-19],[-19,-29],[-9,-20]],pale,lit(.3,.6));
  c.shape([[-6,-17],[-8,-28],[-4,-38],[3,-42],[9,-38],[12.4,-28],[9,-20],[4,-15.6]],glass,(u,v)=>u<.45?.28+.4*u:.9-.34*v);c.shape([[1,-41],[4,-51],[-6,-49],[-15,-40],[-13,-32],[-6,-39]],deep,fold(6,0,.5,.3));    // crystal plume
  c.shape([[1,-32],[12,-33],[11.6,-28],[2,-28]],ink,0);c.line([2,-30],[11,-30.4],eye,2,2);c.line([7,-27],[6,-17.6],glass,0);c.line([3,-41],[9.4,-37],pale,4);
  c.shape([[7,-18],[15,-22],[20,-15],[15,-8],[8,-10]],glass,(u,v)=>.95-.6*v);c.shape([[12,-20],[20,-28],[18,-17]],pale,lit(.4,.6));
  c.line([-4+g*3,-14],[-7+g*3,-4],pale,4);c.line([5+g*2,-12],[3+g*2,2],pale,4);
}
// Mother of the Bog: hunched hag rising from her mire
export function bogmother(c,e,base,now){
  const s=Math.sin(now*.06)*2,moss=cloth('#3a5222'),robe=cloth('#3c3a26'),shawl=cloth('#54502e'),hair=col('#8e8c78'),skin=col('#76905c'),ink=flat('#0c1008'),eye=flat(e.phase2?'#ffaa33':'#e8ff60'),mud=cloth('#2c3a18');
  c.shape([[-36,base],[-32,base-9],[-24,base-14],[-12,base-19],[4,base-21],[18,base-17],[28,base-11],[36,base]],mud,(u,v)=>.74-.6*v+.1*Math.sin(u*22));
  for(let i=0;i<4;i++){const ph=(now*.03+i*.25)%1;ball(c,-24+i*16,base-13-ph*10,3*(1-ph)+1,moss,.1);}
  for(const q of [-1,1]){const w=Math.sin(now*.1+q)*5;c.limb([q*24,base-9],3.4,[q*34,base-18+w],2.4,moss,q<0?-.14:0);c.limb([q*34,base-18+w],2.4,[q*43,base-7+w*.4],1.2,moss,q<0?-.14:0,true);}
  c.shape([[-6,-28],[8,-26],[15,-14],[14,base-20],[17+s*.3,base-11],[10,base-15],[5+s*.4,base-9],[-1,base-15],[-7+s*.4,base-9],[-13,base-15],[-20+s*.5,base-11],[-18,-4],[-16,-18]],robe,fold(13,.4,.4,.27));
  c.shape([[-8,-28],[3,-24],[11,-19],[15,-8],[9,-10],[6,-2],[0,-9],[-6,0],[-10,-8],[-18,-1],[-18,-16]],shawl,fold(10,1,.44,.27));
  for(const [x,y] of [[-12,-14],[-3,-13],[6,-13],[10,-9]])c.shape([[x-2,y],[x+2.4,y-1],[x+s*.4,y+7]],moss,lit(.34,.5));
  c.shape([[-7,-38],[-13,-30],[-17,-16],[-20+s*.4,2],[-14+s*.4,-4],[-11,6],[-8,-10],[-4,-24]],hair,fold(8,.4,.44,.3));
  c.shape([[-4,-38],[3,-41],[9,-39],[12.6,-33.6],[18,-28.6],[12.4,-28],[13,-24],[9,-19.6],[2,-20],[-4,-26]],skin,(u,v)=>.2+.6*u-.16*v);                                         // hooked nose
  c.shape([[1,-34.6],[5.4,-33.4],[5,-30.4],[1.4,-30.6]],ink,0);c.shape([[7,-34],[12,-34.4],[11.4,-31],[7.4,-30.8]],ink,0);c.dot(2,-33,eye,2,2,2);c.dot(8.4,-33.2,eye,2,3,2);c.line([4,-25],[11.6,-26],ink,0,2);c.dot(6,-26,col('#d8d0a0'),4,1,2);ball(c,3.4,-22,1.2,skin,-.1);
  c.shape([[-6,-30],[-7,-38],[-1,-43.6],[7,-43],[11,-38],[5,-38],[0,-34],[-1,-27]],hair,fold(7,.2,.5,.3));for(const [x,y,h] of [[-3,-42,7],[2,-43.6,9],[7,-42.6,6]])c.limb([x,y],1,[x-1.6,y-h],.6,col('#6a4a2a'));
}
// Clockwork Knight: walking boiler with a furnace heart
export function clockwork(c,e,hot){
  const brass=col(hot?'#c8502a':'#a8783a'),light=col(hot?'#ff7a3a':'#d8a84a'),iron=col('#4c4438'),ink=flat('#160c06'),fire=flat(hot?'#fff0c0':'#ff9a3a'),puff=Math.sin(e.animT*.1);
  c.shape([[-11,-20],[-16,-31],[-11,-33],[-6,-22]],iron,lit(.2,.5));ball(c,-14+puff,-35-puff,2.2,col('#8c8478'));
  c.shape([[-14,-22],[0,-27],[15,-22],[18.4,-8],[16,8],[10,16],[-10,16],[-16,8],[-18.4,-8]],brass,dome(.02));
  c.line([-17,-9],[17,-9],light,4);c.line([-16.6,-7.6],[16.6,-7.6],brass,0);for(let i=0;i<7;i++)c.dot(-14+i*4.8,-19+Math.abs(i-3)*.8,light,4,2,1);c.line([-14.6,9],[14.6,9],light,3,2);
  c.limb([3,.6],6.4,[3,.6],6.4,iron);c.limb([3,.6],4.8,[3,.6],4.8,ink,0);for(let i=-1;i<2;i++)c.line([-1,1+i*3],[7.4,1+i*3],i?fire:flat('#ffe08a'),2,2);for(let i=-1;i<2;i++)c.line([3+i*3,-4],[3+i*3,5.6],iron,1);       // furnace door
  c.shape([[-13,13],[-2,13],[-4,21],[-14,20]],brass,lit(.16,.5));c.shape([[2,13],[13,13],[14.6,20],[4,21]],brass,lit(.3,.6));
  c.limb([-16,-18],7,[-15,-17],6.6,brass,-.14);c.line([-22,-14],[-9,-13],light,2);
  c.shape([[-10,-23],[-12,-34],[-9,-43],[-1,-47.6],[8,-46],[14,-39],[14.6,-29],[11,-22.6]],brass,dome(.08));
  c.shape([[-2,-39],[14.6,-38.6],[14,-33],[-1.4,-32.8]],ink,0);const eye=flat(hot?'#ffffff':e.phase2?'#ff4a2a':'#ffaa33');c.line([0,-36],[12.6,-36],eye,2,2);
  c.line([7,-32],[7,-23.6],brass,0);for(let i=0;i<4;i++)c.line([1,-30+i*2],[5,-30+i*2],ink,0);for(let i=0;i<4;i++)c.line([9,-30+i*2],[12.4,-30+i*2],ink,0);c.line([-10,-41],[6,-46.6],light,4);
  for(let i=0;i<6;i++)c.shape([[-9+i*2.6,-44-Math.sin(i*.6)*3],[-13+i*2.2,-54-Math.sin(i*.6)*5],[-6+i*2.6,-46-Math.sin(i*.6)*3]],cloth('#8a1e22'),.3+i*.09);                               // horsehair crest
  c.limb([15,-18],7,[16,-17],6.6,brass,.06);c.line([9.6,-13.4],[22,-13],light,4);
}
// Frost Wraith: a drowned queen in frozen veils
export function frostwraith(c,e){
  const t=e.animT,s=Math.sin(t*.08)*3,s2=Math.sin(t*.1+1)*4,veil=cloth('#5a8cb4'),gown=col('#a4d0ea'),ice=col('#d0f0fc'),ink=flat('#081626'),skin=col('#9cc4dc'),eye=flat(e.phase2?'#ffffff':'#7ad8ff');
  c.shape([[-11,-30],[-19,-12],[-20+s*.5,14],[-24+s2,36],[-17+s2,30],[-13+s2,46],[-8+s,32],[-2+s2,44],[4+s,30],[10+s2*.6,40],[14,20],[10,-20]],veil,fold(12,.4,.32,.26));
  c.shape([[-9,-24],[9,-24],[11,-10],[7,0],[11,14],[14+s*.6,30],[9+s*.6,25],[6+s,36],[1+s*.6,27],[-4+s,37],[-8+s*.6,27],[-14+s,33],[-11,14],[-7,0],[-11,-10]],gown,fold(13,1,.46,.27));
  c.shape([[-8,-22],[0,-19],[9,-22],[6,-10],[1,2],[-4,-10]],veil,lit(.2,.6));c.line([-6.4,-.6],[7,-.6],ice,4,2);ball(c,1,-14,2,flat('#7ad8ff'));for(const x of [-9,-5,5,9])c.shape([[x-1.6,1],[x+1.6,1],[x,7+Math.abs(x)*.6]],ice,lit(.4,.6));
  c.shape([[-10,-19],[-16,-25],[-14,-16],[-19,-14],[-11,-10]],ice,lit(.24,.5));c.shape([[10,-19],[17,-26],[15,-16],[20,-14],[11,-10]],ice,lit(.44,.56));
  c.shape([[-7,-42],[-13,-30],[-15+s*.4,-10],[-10+s*.4,-16],[-8,-4],[-5,-22],[-4,-40]],ice,fold(7,.3,.46,.3));                                                                        // frozen hair
  c.shape([[-6,-40],[2,-44],[9,-41],[12,-34],[10,-26],[5,-20],[0,-21],[-5,-28]],skin,(u,v)=>.24+.6*u-.18*v);c.shape([[-1,-35.6],[3.6,-34.4],[3,-30.6],[-.4,-31]],ink,0);c.shape([[5.6,-34.4],[10.8,-35.6],[10,-31],[6,-30.6]],ink,0);
  c.dot(.6,-34,eye,2,2,2);c.dot(7,-34,eye,2,2,2);c.line([3.6,-24.6],[7.6,-25],ink,0);c.shape([[-7,-30],[-8,-39],[-2,-45],[6,-45],[11,-40],[5,-41],[-1,-38],[-3,-30]],ice,fold(7,1,.54,.3));
  for(let i=0;i<5;i++){const x=-7+i*4.4,h=[9,15,20,15,9][i];c.shape([[x-2.4,-42.4],[x+(i-2)*1.4,-42-h],[x+2.4,-42.4]],ice,(u)=>.4+.6*u);}
}
export function wraithHand(c,x,y,near){const h=col('#c4e8f8'),v=col('#a4d0ea'),k=near?0:-.18,q=near?1:-1;c.shape([[x-6*q,y+2],[x-13*q,y+12],[x-4*q,y+9],[x+1*q,y+4]],v,.4+k);c.limb([x-2*q,y+2],2.8,[x,y-1],2.6,h,k);for(let i=0;i<4;i++)c.limb([x-3+i*2.2,y-2.4],1,[x-4.4+i*3.2,y-9-(i===1||i===2?2:0)],.6,h,k+.06);}
// Fallen Seraph: feathered wings and gilded plate
export function seraphWing(c,len,near){const f=col(near?'#e4d8b8':'#a89468'),t=col('#c89a3a');
  for(const [n,l,w,d] of [[8,17,3.4,0],[6,10,2.8,.1]])for(let k=n-1;k>=0;k--){const u=k/(n-1),x=len*(.12+u*.72),a=1.35-u*1.15,q=l*(.8+.35*Math.sin(u*2.6));   // long flight feathers, then coverts
    c.shape([[x-w,-2],[x+w,-2],[x+Math.cos(a)*q+w*.7,Math.sin(a)*q-1],[x+Math.cos(a)*(q+3),Math.sin(a)*(q+3)],[x+Math.cos(a)*q-w*.8,Math.sin(a)*q+1]],f,.34+d+u*.3+(k%2)*.14);}
  c.limb([0,0],4,[len*.5,-4],3.2,f,.1);c.limb([len*.5,-4],3,[len*.92,-1],1.6,f,.1,true);c.line([1,-3],[len*.46,-6.6],t,3);}
export function seraph(c,e){
  const t=e.animT,s=Math.sin(t*.08)*3,robe=col('#d4c498'),plate=col('#d8b45c'),gold=col('#c08a2c'),skin=col('#e8d4b0'),ink=flat('#140e06'),hair=col('#f0dc9c');
  c.shape([[-10,-14],[10,-14],[9,2],[13,14],[15+s*.5,25],[10+s*.4,22],[8+s*.7,33],[3+s*.5,27],[0+s,39],[-4+s*.5,28],[-9+s*.8,34],[-11+s*.4,23],[-16+s*.6,26],[-13,12],[-9,2]],robe,fold(13,.6,.46,.27));
  c.shape([[-2,4],[5,4],[5+s*.4,18],[2+s*.5,29],[-2+s*.5,18]],cloth('#7a2438'),fold(6,0,.46,.24));c.line([1.4,8],[1.6+s*.4,22],gold,3);
  c.shape([[-11,-21],[0,-24],[11.6,-21],[13,-12],[8,-3],[8.6,5],[-8.6,5],[-8,-3],[-13,-12]],plate,dome(.04));c.line([1.6,-23],[2,-3],gold,1);c.shape([[1.4,-18],[6,-11],[1.4,-4],[-3.4,-11]],gold,lit(.3,.7));ball(c,1.4,-11,1.9,flat('#fff2c0'));c.line([-8.4,2.4],[8.4,2.4],gold,3,3);
  for(const [x,k] of [[-12.4,-.14],[13,.06]]){c.limb([x,-19],5.4,[x+1,-18.4],5,plate,k);c.line([x-5.6,-15],[x+6,-14.6],gold,x<0?2:4);}
  c.shape([[-5,-39],[-9,-32],[-10,-22],[-6,-18],[-3,-26]],hair,fold(6,.3,.5,.3));
  c.shape([[-4.6,-36],[2,-41],[9,-38],[11.4,-32],[9.6,-26],[5,-22],[0,-23],[-4.6,-29]],skin,(u,v)=>.24+.6*u-.16*v);c.line([4,-25.6],[8,-26],ink,1);
  c.shape([[-6.6,-31],[-7,-38],[-2,-43.6],[6,-43],[11.4,-38],[12.4,-33.6],[4,-33.6],[-1,-31]],plate,dome(.08));c.shape([[0,-33.6],[12.4,-33.6],[11.6,-29.6],[1,-29.6]],ink,0);c.line([2,-32],[11,-32],flat(e.phase2?'#ff8a3a':'#ffffff'),2,2);
  c.shape([[-6,-38],[-16,-48],[-14,-39],[-19,-38],[-7,-33]],hair,fold(5,0,.6,.3));c.line([3,-43.4],[4,-34],gold,3);
}
// The Devourer and the Sovereign: one great staring mass
export function devourerTentacle(c,bx,sw,i,w){const m=cloth('#3a1450'),l=cloth('#7a3aaa'),k=i%2?-.14:.02;const p=[[bx,24],[bx+sw*.7,40],[bx+sw*.5,54],[bx-sw*.6,70+(i%2)*8]];for(let j=0;j<3;j++)c.limb(p[j],w*(1-j*.24),p[j+1],w*(.76-j*.24),m,k,j>0);for(let j=0;j<4;j++)c.dot(p[1][0]+(p[2][0]-p[1][0])*j/4+1,p[1][1]+j*4,l,3,2,2);}
export function devourer(c,e){
  const t=e.animT,m=cloth('#2a0e3a'),vein=cloth('#7a3aaa'),ink=flat('#05010a'),bone=col('#b8a4c4');
  for(let i=0;i<8;i++){const a=-Math.PI+i*Math.PI/7,x=Math.cos(a)*50,y=Math.sin(a)*40-2;c.shape([[x-7*Math.sin(a),y+7*Math.cos(a)],[x*1.28,y*1.26-3],[x+7*Math.sin(a),y-7*Math.cos(a)]],bone,lit(.14,.6));}                // crown of spines
  c.shape([[-56,2],[-52,-20],[-36,-38],[-12,-46],[14,-46],[38,-36],[53,-18],[57,4],[50,26],[32,40],[8,47],[-18,46],[-40,36],[-52,20]],m,(u,v)=>.26+.52*Math.sin(Math.min(1,u*1.1)*2.1)-.4*v+.07*Math.sin(u*21+v*13));
  for(const [x,y,q] of [[-34,-14,11],[-40,8,9],[-22,24,12],[-8,-32,9],[34,-26,9],[4,34,10],[-26,-30,7],[44,2,8]]){c.limb([x,y],q,[x+2,y+1],q*.9,m,.04);}
  for(let i=0;i<5;i++){const y=-20+i*11,b=Math.sin(t*.05+i)*2;c.limb([-50+i*2,y],1.1,[-34,y+4+b],1.4,vein,-.1);c.limb([-34,y+4+b],1.4,[-14,y-2],.9,vein,-.1,true);}
  for(const [x,y,q] of [[-30,-16,4.6],[-36,10,3.6],[-18,22,4],[36,-24,3.4],[2,33,3]]){const blink=Math.sin(t*.03+x)>.96;if(blink){c.line([x-q,y],[x+q,y],ink,0);continue;}c.limb([x,y],q,[x,y],q,col('#d8c0e8'));c.limb([x+1,y],q*.5,[x+1,y],q*.5,flat(e.phase2?'#ff5a6a':'#b05aff'));c.dot(x+1,y-1,ink,0,1,2);}  // lesser eyes
}
// Echo foes
export function echoKnight(c,e,a){
  const kind=kindOf(e);if(kind==='rush')a=mix(e,a,2.4,-.05);else if(kind==='cast')a=mix(e,a,-2,-.25);
  const s=sway(e),cape=cloth('#352c44'),steel=col('#7c7486'),brass=col('#c8a464'),ink=flat('#100c18');
  c.shape([[-8,-22],[7,-22],[5,4],[4+s*.3,23],[-2+s*.6,17],[-8+s*.7,25],[-13+s*.9,18],[-23+s,24],[-15,-6]],cape,fold(11,.4,.4,.27));
  legPair(c,e,{len:16,hip:10,w:3.4,thigh:cape,boot:steel,trim:brass});
  c.shape([[-8,6],[8,6],[10,14],[4,17],[0,13],[-4,17],[-10,14]],steel,lit(.2,.5));c.shape([[-10,-20],[0,-22],[10.6,-20],[11.6,-11],[7.6,-2],[8,8],[-8,8],[-7.6,-2],[-11,-11]],steel,dome());c.line([1.6,-20],[4,-4],brass,3);c.line([-7.6,4.4],[7.8,4.4],brass,3,2);
  c.limb([-10.4,-17],5,[-9.6,-16.4],4.6,steel,-.14);
  c.shape([[-7,-18],[-9,-27],[-6,-35],[1,-39],[7,-36],[10.4,-28],[10,-21],[6,-16.6]],steel,dome(.06));c.shape([[-1,-30.4],[10.6,-30.4],[10,-26],[-.6,-26]],ink,0);c.line([1,-28.4],[9,-28.4],flat('#ffe1a0'),2,2);c.line([4.6,-25.4],[4.6,-18],steel,0);c.shape([[-4,-35],[-2,-45],[-13,-41],[-15,-30],[-8,-31]],cape,fold(6,0,.5,.28));
  c.save();c.translate(8,-9);c.rotate(a);c.limb([-4,0],1.6,[4,0],1.6,col('#5a3a24'));c.shape([[4,-2.6],[35,-2],[42,0],[35,2],[4,2.6]],col('#d9b87c'),(u,v)=>v<.5?.9:.42);c.limb([4,-6],1.4,[4,6],1.4,brass);spell(e,40,0,'#ffe1a0',12);c.restore();
  c.limb([9.6,-16.6],4.6,[10.6,-16],4.4,steel,.06);c.limb([9.6,-13],2.9,[8,-8],2.6,steel);ball(c,8,-9,2.5,brass);
}
export function echoScribe(c,e){
  const s=sway(e),robe=cloth('#40364e'),trim=col('#b08c5a'),mask=col('#cdb48a'),ink=flat('#0e0a16'),page=col('#e0d2a8'),by=-10+Math.sin(e.animT*.08)*3+mix(e,0,-13,-2),bx=mix(e,0,-3,8),open=mix(e,0,-3,4),far=mix2(e,[-6,-4],[-18,-34],[-21,-8]);
  c.limb([-6,-15],3,between([-6,-15],far,-.15),2.8,robe,-.16);c.limb(between([-6,-15],far,-.15),2.8,far,2.4,robe,-.16,true);ball(c,...far,1.7,mask,-.1);   // the free hand writes the spell
  c.shape([[-8,-20],[8,-20],[10,-4],[12,12],[15+s*.4,25],[10+s*.4,21.6],[5+s*.5,25.4],[0+s*.5,21],[-5+s*.6,25.4],[-10+s*.6,21.6],[-17+s*.8,25.4],[-12,8],[-10,-6]],robe,fold(12,.4,.42,.27));
  c.shape([[-1,-14],[6,-14],[7,4],[8,19],[4,17],[0,19]],trim,fold(6,0,.4,.24));c.line([-9,1],[9.6,1],trim,3,2);c.shape([[-12,-13],[-7,-20],[7,-20],[12,-13],[6,-9],[0,-11.6],[-6,-9]],robe,lit(.3,.4));
  c.shape([[-8,-17],[-10,-26],[-6,-35],[0,-39],[6,-35],[10,-27],[8,-17]],robe,(u,v)=>.24+.5*u-.1*v+.12*Math.sin(u*8+v*6));c.shape([[-3,-31],[3,-34],[8.4,-30],[8.4,-22],[4,-16.6],[-1,-18],[-3.6,-24]],mask,lit(.24,.6));
  c.shape([[-1,-28],[3,-27],[2.6,-24],[-.4,-24.4]],ink,0);c.shape([[5,-27],[8.4,-28],[8,-24.4],[5.2,-24]],ink,0);c.line([3.6,-20],[6.4,-20.4],ink,0);c.line([4.2,-33],[4.2,-25],trim,3);
  spell(e,16+bx,by-8,'#e9cb8b',14);c.save();c.translate(bx,0);
  c.limb([8-bx,-14],3,[13,by+5],2.6,robe);ball(c,14,by+6,1.8,mask);
  c.shape([[16,by-6],[8-open*.4,by-9-open],[7-open*.4,by+4-open],[16,by+8]],page,(u)=>.9-.4*u);c.shape([[16,by-6],[25+open*.4,by-9-open],[26+open*.4,by+4-open],[16,by+8]],page,(u)=>.5+.5*u);c.line([16,by-6],[16,by+8],col('#6f4c43'),1);for(let i=0;i<3;i++){c.line([10,by-4+i*3],[14,by-2.6+i*3],col('#6f4c43'),2);c.line([18,by-2.6+i*3],[23,by-4+i*3],col('#6f4c43'),2);}
  c.restore();
}
// Lair bosses share one armoured or robed figure in their own colours
export function lairFighter(c,e,d,dark){
  const w=e.w,h=e.h,floor=h/2,s=sway(e),body=cloth(dark),steel=col('#646a7c'),glowCol=col(d.col),ink=flat(INK),light=d.id==='speed',mage=d.id==='summon',hy=-h*.36,sh=-h*.27,skin=col(mage?'#d3d4ba':'#646a7c');
  if(!light)c.shape([[-w*.2,sh],[w*.16,sh],[w*.1,h*.2],[-w*.05+s,floor-1],[-w*.18+s,floor-6],[-w*.34+s,floor],[-w*.55+s,floor-5],[-w*.34,-h*.05]],body,fold(10,.4,.36,.26));
  else c.shape([[-w*.1,sh],[w*.2,sh],[-w*.2,-h*.12],[-w*.9+s*2,-h*.02+s],[-w*.7+s*2,-h*.12+s],[-w*1.05+s*2,-h*.16+s],[-w*.4,-h*.3]],glowCol,fold(9,0,.46,.3));                                   // streaming scarf
  legPair(c,e,{len:Math.max(12,floor-9),hip:9,w:light?3:4.4,thigh:body,boot:light?body:steel,trim:light?null:glowCol});
  if(mage)c.shape([[-w*.24,sh],[w*.24,sh],[w*.24,h*.1],[w*.36+s*.4,floor-1],[w*.2+s*.4,floor-5],[w*.06+s*.5,floor-1],[-w*.1+s*.5,floor-5],[-w*.24+s*.6,floor-1],[-w*.46+s*.7,floor-4],[-w*.28,h*.1]],body,fold(11,.6,.42,.27));
  else c.shape([[-w*.3,sh],[0,sh-2],[w*.32,sh],[w*.34,-h*.12],[w*.2,h*.04],[w*.26,h*.18],[-w*.25,h*.18],[-w*.18,h*.04],[-w*.32,-h*.12]],d.id==='physical'?steel:body,dome());
  c.line([w*.05,sh+2],[w*.08,h*.02],glowCol,3);c.line([-w*.2,h*.08],[w*.21,h*.08],col(GOLD),3,3);
  if(!light&&!mage){c.limb([-w*.34,-h*.22],7,[-w*.32,-h*.21],6.6,steel,-.12);c.limb([w*.34,-h*.22],7,[w*.35,-h*.21],6.6,steel,.06);for(const q of [-1,1])c.shape([[q*w*.3,-h*.28],[q*w*.46,-h*.42],[q*w*.44,-h*.22]],glowCol,lit(.3,.6));}
  const r=Math.min(10,w*.26);c.shape([[-r,hy+r*.8],[-r*1.1,hy-r*.4],[-r*.5,hy-r*1.3],[r*.4,hy-r*1.4],[r*1.1,hy-r*.5],[r*1.05,hy+r*.6],[r*.4,hy+r*1.2],[-r*.5,hy+r*1.2]],mage?body:skin,dome(.06));
  if(mage)c.shape([[-r*.3,hy+r*.8],[-r*.4,hy-r*.4],[r*.4,hy-r*.9],[r,hy-r*.2],[r*.8,hy+r*.7],[r*.2,hy+r*1.1]],skin,lit(.2,.6));
  c.shape([[-r*.1,hy-r*.35],[r*1.05,hy-r*.4],[r,hy+r*.12],[0,hy+r*.12]],ink,0);c.line([r*.1,hy-r*.12],[r*.95,hy-r*.14],flat(d.col),2,2);
  if(d.id==='physical')for(const q of [-1,1])c.shape([[q*r*.6,hy-r*.9],[q*r*1.8,hy-r*2.2],[q*r*1,hy-r*.3]],col('#d3bb99'),lit(.3,.6));
}
// Echo Wisp: a cracked mask burning inside its own orbiting rings
export function echoWisp(c,e){
  const t=e.animT,m=col('#5a4a78'),ring=col('#c8a464'),ink=flat('#100c18'),f=Math.sin(t*.1)*2+mix(e,0,3,-5),turn=mix(e,0,-1.4,2.6),wide=mix(e,1,.72,1.3),arc=(i,near)=>{const a=t*.04+turn+i*Math.PI*2/3,p=[];for(let k=0;k<=7;k++){const v=a+k*Math.PI/7+(near?0:Math.PI);p.push([Math.cos(v)*17*wide,(Math.sin(v)*(7+i*3)-(i-1)*3)*wide]);}for(let k=0;k<7;k++)c.limb(p[k],near?1.4:1.1,p[k+1],near?1.4:1.1,ring,near?.1:-.25,k>0);};
  arc(0,false);arc(2,false);
  c.shape([[-6,4],[-9,-4],[-6+f*.4,-13],[-3,-9],[1+f*.6,-18],[4,-10],[8+f*.4,-13],[9,-3],[6,6],[2,10],[0+f*.5,17],[-2,10]],m,fold(9,t*.06,.44,.28));
  c.shape([[-6,-6],[0,-8.4],[6.4,-6],[6,2],[1,9],[-4.6,3]],col('#d8c496'),dome(.04));c.shape([[-4,-3.6],[-.6,-2.4],[-1,0],[-3.8,-.6]],ink,0);c.shape([[5.4,-3.6],[2.2,-2.4],[2.6,0],[5.2,-.6]],ink,0);
  c.dot(-2.6,-2,flat('#fff2c2'),2);c.dot(3.6,-2,flat('#fff2c2'),2);c.line([1,-8],[2.4,-4.6],ink,0);c.line([2.4,-4.6],[1.4,-3],ink,0);c.dot(1,4,ink,0,1,2);
  spell(e,1,0,'#fff2c2',16);arc(1,true);
}
export function colossusBase(c,e){const b=col('#c8bca0');legPair(c,e,{len:32,hip:23,w:4.6,thigh:b,boot:b,trim:b,gap:9,toe:8});
  c.shape([[-20,14],[-9,17],[0,20],[9,17],[20,14],[19,25],[10,30],[3,26],[-3,26],[-10,30],[-19,25]],col('#e0d4b4'),dome());}
export const clockworkLegs=(c,e)=>legPair(c,e,{len:20,hip:16,w:5,thigh:col('#6a4a1e'),boot:col('#a8783a'),trim:col('#d8a84a'),gap:7,toe:6});
export const artificerLegs=(c,e,kneel)=>legPair(c,e,{len:13-kneel*.6,hip:12,w:3.2,thigh:cloth('#4a3424'),boot:col('#6a4628'),gap:4});
// The Mountain That Walks (and Vhalor's beast form): horned, plated, long-jawed
export function lairBeast(c,e,d){
  const w=e.w,h=e.h,r=w/2,floor=h/2,t=e.animT,big=d.id==='beast',b=Math.sin(t*.08)*2+mix(e,0,e.h*.02,e.h*.05),hide=col('#5a4034'),dark=cloth('#352a32'),plate=col(d.col),horn=col('#d3bb99'),ink=flat('#140a10'),q=big?1:.5,{g,o}=beat(e),pose=e.atk?.pose,paw=pose==='claw'?1:pose==='slam'?.7:pose==='ram'?.25:.4;
  c.translate(-r*.5,floor);c.rotate(mix(e,0,pose==='slam'?-.2:pose==='ram'?.05:-.1,pose==='ram'?.05:.03));c.translate(r*.5,-floor);   // rears on its hind legs, then crashes down
  for(const [x,k] of [[-r*.45,-.2],[r*.42,-.2],[-r*.63,0],[r*.22,0]]){const front=x>0?paw*(k?.6:1):0,s=Math.sin(t*.2+x)*Math.min(7,Math.abs(e.vx)*2)*(1-g-o)+front*w*(.2*o-.02*g),u=front*h*.24*g;c.limb([x,-2*q],15*q,[x+s*.5+u*.25,h*.2-u*.6],10*q,hide,k);c.limb([x+s*.5+u*.25,h*.2-u*.6],10*q,[x+s,floor-7*q-u],8.6*q,hide,k,true);for(let i=0;i<3;i++)c.limb([x+s+(i-1)*5*q+3*q,floor-3.4*q-u],3*q,[x+s+(i-1)*5*q+6*q,floor-1.6*q-u],1.6*q,horn,k);}
  c.shape([[-r*.95,h*.06],[-r*.86,-h*.17],[-r*.5,-h*.31],[0,-h*.33],[r*.4,-h*.3],[r*.6,-h*.1],[r*.42,h*.16],[-r*.1,h*.22],[-r*.7,h*.18]],dark,(u,v)=>.74-.66*v+.09*Math.sin(u*19+v*7));
  c.limb([-r*.86,-h*.02],7*q,[-r*1.02,h*.18],2.6*q,dark,-.06);
  for(let i=0;i<5;i++){const x=-r*.72+i*r*.27;c.shape([[x-13*q,-h*.17],[x-6*q,-h*.44-(i%2)*6*q],[x+14*q,-h*.2],[x+4*q,-h*.08]],plate,lit(.24,.64));}
  for(let i=0;i<4;i++)c.line([-r*.5+i*r*.2,h*.02],[-r*.46+i*r*.2,h*.14],dark,0);
  c.shape([[r*.3,-h*.3],[r*.62,-h*.34],[r*.9,-h*.24],[r*1.04,-h*.1],[r*.94,-h*.02],[r*.5,-h*.01],[r*.26,-h*.12]],hide,(u,v)=>.8-.55*v+.1*Math.sin(u*14));
  c.shape([[r*.46,-h*.04],[r*.98,-h*.05],[r*.86,h*.07+b],[r*.46,h*.06+b]],hide,.22);c.shape([[r*.5,-h*.045],[r*1,-h*.06],[r*.9,h*.02+b],[r*.54,h*.02+b]],ink,0);
  for(let i=0;i<5;i++){const x=r*(.55+i*.1);c.shape([[x-3*q,-h*.05],[x+3*q,-h*.05],[x,-h*.05+8*q]],horn,.8);if(i<4)c.shape([[x,h*.03+b],[x+5*q,h*.03+b],[x+2*q,h*.03+b-7*q]],horn,.7);}
  c.shape([[r*.42,-h*.28],[r*.6,-h*.32],[r*.82,-h*.5],[r*.76,-h*.27]],horn,lit(.24,.66));c.shape([[r*.3,-h*.26],[r*.4,-h*.32],[r*.46,-h*.5],[r*.52,-h*.28]],horn,lit(.1,.6));
  c.shape([[r*.58,-h*.23],[r*.76,-h*.18],[r*.72,-h*.14],[r*.58,-h*.17]],ink,0);const E=flat(d.col);c.shape([[r*.6,-h*.21],[r*.73,-h*.175],[r*.7,-h*.155],[r*.62,-h*.17]],E,.5);c.dot(r*.98,-h*.12,ink,0,2,2);
}
// Starless Archon (and Vhalor's mage form): a hollow star-robed figure
export function lairMage(c,e,d){
  const w=e.w,h=e.h,floor=h/2,s=sway(e),robe=cloth('#342a5c'),lining=cloth('#5a4690'),star=col(d.col),gold=col(GOLD),ink=flat('#080512'),y=-h*.36;
  c.shape([[-w*.2,-h*.3],[w*.2,-h*.3],[w*.2,-h*.08],[w*.34,h*.24],[w*.5+s*.3,floor-2],[w*.34+s*.3,floor-7],[w*.18+s*.4,floor-2],[0,floor-8],[-w*.18+s*.5,floor-2],[-w*.34+s*.5,floor-7],[-w*.52+s*.6,floor-2],[-w*.34,h*.24],[-w*.22,-h*.08]],robe,fold(13,.5,.4,.28));
  c.shape([[-w*.02,-h*.26],[w*.13,-h*.26],[w*.16,h*.1],[w*.22+s*.3,floor-9],[w*.06,floor-13],[-w*.06,floor-9],[-w*.03,h*.1]],lining,fold(6,0,.46,.26));
  for(let i=0;i<9;i++){const x=(i%3-1)*w*.2+(i%2)*4,q=-h*.02+Math.floor(i/3)*h*.14;c.dot(x,q,star,3+(i%2),1+(i%2),1+(i%2));}c.line([-w*.2,-h*.06],[w*.21,-h*.06],gold,3,2);
  for(const q of [-1,1]){c.shape([[q*w*.12,-h*.3],[q*w*.36,-h*.36],[q*w*.46,-h*.24],[q*w*.24,-h*.2]],lining,lit(q<0?.14:.34,.5));c.line([q*w*.36,-h*.36],[q*w*.46,-h*.24],gold,q<0?2:4);const cuff=mix2(e,[q*w*.44,h*.08],[q*w*.56,-h*.4],q>0?[w*.8,-h*.16]:[-w*.66,-h*.02]),j=mix2(e,[q*w*.4,-h*.12],[q*w*.5,-h*.2],[q*w*.5,-h*.18]),under=mix2(e,[q*w*.24,h*.02],[q*w*.36,-h*.1],[q*w*.4,h*.02]);c.shape([[q*w*.2,-h*.26],j,cuff,under,[q*w*.2,-h*.06]],robe,fold(5,q,q<0?.3:.46,.26));if(beat(e).g+beat(e).o>.05){ball(c,cuff[0],cuff[1]-2,3.2,col('#b9a6d8'));spell(e,cuff[0],cuff[1]-5,d.col,16);}}   // both sleeves rise, then sweep out
  c.shape([[-w*.2,y+h*.09],[-w*.22,y-h*.04],[-w*.08,y-h*.14],[w*.06,y-h*.18],[w*.18,y-h*.08],[w*.22,y+h*.04],[w*.13,y+h*.11]],robe,(u,v)=>.26+.5*u-.1*v+.12*Math.sin(u*8+v*6));
  c.shape([[-w*.09,y+h*.07],[-w*.11,y-h*.02],[w*.04,y-h*.1],[w*.17,y-h*.02],[w*.14,y+h*.06],[w*.04,y+h*.1]],ink,0);c.dot(-w*.03,y-1,star,4,2,2);c.dot(w*.09,y-1,star,4,2,2);
  for(let i=-2;i<3;i++)c.shape([[i*w*.08-2,y-h*.12],[i*w*.12,y-h*(.24-Math.abs(i)*.03)],[i*w*.08+2.4,y-h*.12]],gold,lit(.3,.6));
}
