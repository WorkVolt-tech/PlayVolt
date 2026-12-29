// Standard Gamepad API. Poll once per animation frame; emit edges, not repeat presses.
export const GAMEPAD_HELP='Left stick / D-pad: move & aim · A: jump · X: attack (hold to charge) · B: defense · Y: interact/up (twice: reload gun) · LB/RB: skills · LT/RT: HP/MP · View: map · Start: menu · L3: armory · R3: respawn';
export function readPad(p){
 const b=i=>!!(p.buttons[i]?.pressed||p.buttons[i]?.value>.5),x=p.axes[0]||0,y=p.axes[1]||0;
 return {left:x<-.35||b(14),right:x>.35||b(15),up:y<-.35||b(12)||b(3),down:y>.35||b(13),jump:b(0),attack:b(2),dash:b(1),skill1:b(4),skill2:b(5),hpPotion:b(6),mpPotion:b(7),map:b(8),menu:b(9),armory:b(10),restart:b(11)};
}
function moveFocus(dir){
 const modal=[...document.querySelectorAll('[role="dialog"],[role="alertdialog"],.picker-back,.armory-overlay')].filter(e=>e.getClientRects().length).pop()||document;
 const els=[...modal.querySelectorAll('button:not([disabled]),[role="button"],select,input:not([disabled]),[tabindex="0"]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
 if(!els.length)return;
 const active=document.activeElement;if(!els.includes(active)){els[0].focus();return;}
 const r=active.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;let best=null,score=Infinity;
 for(const el of els){if(el===active)continue;const q=el.getBoundingClientRect(),dx=q.x+q.width/2-x,dy=q.y+q.height/2-y;const primary=dir==='left'?-dx:dir==='right'?dx:dir==='up'?-dy:dy,cross=dir==='left'||dir==='right'?Math.abs(dy):Math.abs(dx);if(primary>3&&primary+cross*2.5<score){score=primary+cross*2.5;best=el;}}
 if(best)best.focus();else els[(els.indexOf(active)+(dir==='left'||dir==='up'?-1:1)+els.length)%els.length].focus();
}
export function startGamepad({press,release,ui,onConnection,getPads=()=>window.__shNativePad?[window.__shNativePad]:(navigator.getGamepads?.()||[]),raf=requestAnimationFrame,caf=cancelAnimationFrame}){
 let frame=0,index=null,previous={},held=new Set(),modalBefore=false,armed=false,disposed=false,repeatAt=0;
 const clear=()=>{for(const a of held)release(a);held.clear();};
 const reset=()=>{clear();previous={};armed=false;repeatAt=0;};
 const blur=()=>reset();window.addEventListener('blur',blur);document.addEventListener('visibilitychange',blur);
 function loop(time){
  if(disposed)return;frame=raf(loop);
  let pads;try{pads=Array.from(getPads()).filter(p=>p?.connected&&p.mapping==='standard');}catch{reset();return;}
  const p=pads.find(p=>p.index===index)||pads[0];
  if(!p){if(index!==null){index=null;reset();onConnection('');}return;}
  if(p.index!==index){index=p.index;reset();onConnection(p.id||'Standard gamepad');}
  const next=readPad(p),state=ui(),modal=!!state.modal;
  if(document.hidden||!document.hasFocus()){reset();return;}
  if(modal!==modalBefore){clear();armed=false;repeatAt=0;modalBefore=modal;}
  if(!armed){previous=next;if(!Object.values(next).some(Boolean))armed=true;return;}
  const edge=a=>next[a]&&!previous[a];
  if(edge('menu')){clear();state.menu();armed=false;previous=next;return;}
  if(modal){
   if(edge('dash')){state.close();armed=false;}
   else if(edge('jump')){const el=document.activeElement;if(el&&el.matches('button,[role="button"]')&&!el.disabled)el.click();else moveFocus('down');}
   else {const dir=['up','down','left','right'].find(a=>next[a]);if(dir&&(edge(dir)||time>=repeatAt)){moveFocus(dir);repeatAt=time+(edge(dir)?320:110);}if(!dir)repeatAt=0;}
  }else{
   if(edge('armory')||edge('map')){clear();if(edge('armory'))state.armory();else state.map();armed=false;previous=next;return;}
   for(const a of ['left','right','up','down','jump','attack','dash','skill1','skill2','hpPotion','mpPotion','restart']){if(next[a]&&!held.has(a)){held.add(a);press(a);}else if(!next[a]&&held.has(a)){held.delete(a);release(a);}}
  }
  previous=next;
 }
 frame=raf(loop);return()=>{disposed=true;caf(frame);reset();window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',blur);};
}
