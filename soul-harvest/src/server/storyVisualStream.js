// Pure, bounded visual stream. Cosmetic events cannot influence damage or RNG.
const finite=(v,d=0)=>Number.isFinite(v)?v:d;
const color=(v)=>typeof v==='string'&&/^#[0-9a-f]{3,8}$/i.test(v)?v:'#ffffff';
export function createStoryVisualStream(f){
 let serial=0,frame=0,events=[],lastAttack=null,attackId=0;const shots=new WeakMap();
 function emit(kind,fields){events.push({id:f.id+':'+(++serial),kind,frame,...fields});if(events.length>48)events.shift();}
 const particle=(x,y,col,n=1,speed=1)=>{if(Number.isFinite(x)&&Number.isFinite(y))emit('particle',{x,y,col:color(col),n:Math.min(24,Math.max(1,Math.round(finite(n,1)))),speed:Math.max(0,Math.min(12,finite(speed,1)))});};
 const ghost=g=>{if(Number.isFinite(g?.x)&&Number.isFinite(g?.y))emit('ghost',{x:g.x,y:g.y,dir:g.dir===-1?-1:1,life:Math.max(1,Math.min(20,finite(g.life,12)))});};
 const text=(x,y,label,col)=>{if(Number.isFinite(x)&&Number.isFinite(y))emit('text',{x,y,label:String(label).slice(0,24),col:color(col)});};
 const mastery=(type,stage,x=f.x,y=f.y,dir=f.dir)=>{if(typeof type==='string'&&['technique','ultimate','strike'].includes(stage)&&Number.isFinite(x)&&Number.isFinite(y))emit('mastery',{weapon:type.slice(0,20),stage,x,y,dir:dir===-1?-1:1});};
 const muzzle=(s)=>{if(Number.isFinite(s.x)&&Number.isFinite(s.y))emit('muzzle',{x:s.x,y:s.y,vx:finite(s.vx),vy:finite(s.vy),col:color(s.col),weapon:s.weapon||'',r:Math.min(12,Math.max(2,finite(s.r,3)))});};
 const reload=()=>{emit('reload',{x:f.x+f.dir*10,y:f.y-2,dir:f.dir===-1?-1:1});text(f.x,f.y-48,'RELOAD','#c8d8e8');};
 function shot(s){if(!shots.has(s))shots.set(s,f.id+':shot:'+ ++serial);return {id:shots.get(s),x:finite(s.x),y:finite(s.y),vx:finite(s.vx),vy:finite(s.vy),r:Math.max(.5,Math.min(80,finite(s.r,3))),kind:s.kind,weapon:s.weapon,spectral:!!s.spectral,staffBolt:!!s.staffBolt,staffGround:!!s.staffGround,staffLaunch:s.staffLaunch?{x:finite(s.staffLaunch.x),y:finite(s.staffLaunch.y)}:null,col:color(s.col),boom:finite(s.boom),aoe:Math.max(0,Math.min(300,finite(s.aoe))),soul:s.soul?{id:s.soul.id,weapon:s.soul.weapon,col:color(s.soul.col),big:!!s.soul.big,spectral:!!s.soul.spectral,mix:s.soul.mix?{el:s.soul.mix.el,col:Array.isArray(s.soul.mix.col)?s.soul.mix.col.slice(0,2).map(color):color(s.soul.mix.col),element:finite(s.soul.mix.element,1),soul:finite(s.soul.mix.soul,1)}:null}:null,momentumTracer:s.momentumTracer?color(s.momentumTracer):null,el:s.el,elCol:Array.isArray(s.elCol)?s.elCol.slice(0,2).map(color):null,trail:Array.isArray(s.trail)?s.trail.slice(-8).filter(p=>Array.isArray(p)&&p.slice(0,2).every(Number.isFinite)).map(p=>p.slice(0,2)):[]};}
 function launched(s){emit('shot',{shot:shot(s)});if(s.weapon)muzzle(s);}
 function advance(n){frame=n;events=events.filter(e=>frame-e.frame<=24);if(f.atk!==lastAttack){lastAttack=f.atk;if(f.atk)attackId++;}}
 return {advance,particle,ghost,text,mastery,muzzle,reload,launched,shot,attackId:()=>attackId,events:()=>events.map(e=>({...e}))};
}
