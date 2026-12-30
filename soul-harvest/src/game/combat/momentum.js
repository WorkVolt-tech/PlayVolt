// Pure, frame-rate-independent state. Charge only while actual rounds are being released.
export function createMomentum(){return {charge:0,shotAge:Infinity,storm:0,cooldown:0,overdrive:false};}
export const OVERDRIVE_TRACER='#ff9a3a',STORM_TRACER='#ff4a2a';
export function registerRound(s){s.shotAge=0;}
export function stepMomentum(s,dt,{level,held,reloading=false,reloadGrace=0,blocked=false}){
 s.cooldown=Math.max(0,s.cooldown-dt);s.storm=Math.max(0,s.storm-dt);
 s.shotAge+=dt;
 if(blocked||level<15){s.charge=0;s.overdrive=false;s.storm=0;s.shotAge=Infinity;return false;}
 const firing=held&&!reloading&&s.shotAge<=220;
 if(firing)s.charge=Math.min(level>=30?3000:1500,s.charge+dt);
 else if(!(held&&reloading&&reloadGrace>0))s.charge=Math.max(0,s.charge-dt*2.5);
 s.overdrive=s.charge>=1500;
 if(level>=30&&firing&&s.charge>=3000&&s.cooldown<=0&&s.storm<=0){s.storm=4000;s.cooldown=20000;return true;}
 return false;
}
export function clearMomentum(s){s.charge=0;s.shotAge=Infinity;s.overdrive=false;s.storm=0;}
