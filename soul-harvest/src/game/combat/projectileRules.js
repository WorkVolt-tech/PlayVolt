// Original projectile movement and swept contacts, shared by simulation environments.
import {enemyContact,wallContact} from '../loot/soulCombatChecks.js';
function staffContact(s,enemies,ax,ay,bx,by,platforms,strike,orbBurst,addPart){
 const wall=s.soul?.spectral||s.spectral?Infinity:wallContact(platforms,ax,ay,bx,by);
 let direct=null,t=wall;
 for(const e of enemies){
  if(e.dead||e.hidden||s.hit.has(e))continue;
  const u=enemyContact(e,ax,ay,bx,by,s.r,s.r);
  if(u<=1&&u<t){t=u;direct=e;}
 }
 if(t>1)return false;
 s.x=ax+(bx-ax)*t;s.y=ay+(by-ay)*t;
 if(direct)s.hit.add(direct);
 if(s.aoe)orbBurst(s,enemies,direct);
 else if(direct)strike(s,direct);
 else addPart(s.x,s.y,s.col,4,3);
 s.life=0;return true;
}
function aimStaffGround(s,enemies,platforms){
 if(!s.staffGround)return;
 // A slight downward correction makes the same orb hit short ground foes.
 // Never turn backwards or aim at enemies above/below the current lane.
 let target=null,best=Infinity;
 for(const e of enemies){
  if(e.dead||e.hidden||e.type?.flying)continue;
  const dx=(e.wx-s.x)*s.dir,dy=e.y-s.y;
  if(dx<8||dx>s.spd*s.life||Math.abs(dy)>42)continue;
  if(wallContact(platforms,s.x,s.y,e.wx,e.y)<1&&!s.soul?.spectral&&!s.spectral)continue;
  if(dx<best){best=dx;target=e;}
 }
 if(target){const a=Math.max(-.12,Math.min(.36,Math.atan2(target.y-s.y,best)));s.vx=s.dir*Math.cos(a)*s.spd;s.vy=Math.sin(a)*s.spd;}
}

export function stepProjectiles(wshots,enemies,platforms,{strike,orbBurst,addPart=()=>{},visualRandom=()=>.5}) {
  for (const s of wshots) {
    if (s.accel) { const sp = Math.min(s.max, Math.hypot(s.vx, s.vy) + s.accel), a = Math.atan2(s.vy, s.vx); s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; if (visualRandom() < .7) addPart(s.x - s.vx, s.y, '#8a8a8a', 1, 2); }
    if (s.boom) { s.boom--; continue; }
    if(s.staffBolt&&s.staffLaunch){const start=s.staffLaunch;delete s.staffLaunch;if(staffContact(s,enemies,start.x,start.y,s.x,s.y,platforms,strike,orbBurst,addPart))continue;aimStaffGround(s,enemies,platforms);}
    if (s.homing) {                                       // wand sparks bend toward the nearest foe ahead
      let best = null, bd = 260;
      for (const e of enemies) { if (e.dead || e.hidden || Math.sign(e.wx - s.x) !== Math.sign(s.vx)) continue; const d = Math.hypot(e.wx - s.x, e.y - s.y); if (d < bd) { bd = d; best = e; } }
      if (best) { const want = Math.atan2(best.y - s.y, best.wx - s.x), cur = Math.atan2(s.vy, s.vx); let da = want - cur; da = Math.atan2(Math.sin(da), Math.cos(da)); const a = cur + Math.max(-s.homing, Math.min(s.homing, da)); s.vx = Math.cos(a) * s.spd; s.vy = Math.sin(a) * s.spd; }
    }
    s.trail.push([s.x, s.y]); if (s.trail.length > (s.kind === 'orb' ? 8 : 5)) s.trail.shift();
    for (let k = 0; k < 2 && s.life > 0; k++) {          // two half-steps so fast bolts can't skip a thin foe
      if(s.staffBolt){const nx=s.x+s.vx/2,ny=s.y+s.vy/2;if(staffContact(s,enemies,s.x,s.y,nx,ny,platforms,strike,orbBurst,addPart))break;s.x=nx;s.y=ny;s.vy+=s.grav/2;continue;}
      const px=s.x,py=s.y,nx=px+s.vx/2,ny=py+s.vy/2;
      const wall=s.soul?.spectral||s.spectral?Infinity:wallContact(platforms,px,py,nx,ny);
      const contacts=[];
      for(const e of enemies){if(e.dead||e.hidden||s.hit.has(e))continue;const t=enemyContact(e,px,py,nx,ny,s.r,s.r);if(t<=1&&t<wall)contacts.push({e,t});}
      contacts.sort((a,b)=>a.t-b.t);
      for(const {e,t} of contacts){if(e.dead||e.hidden||s.hit.has(e))continue;s.x=px+(nx-px)*t;s.y=py+(ny-py)*t;s.hit.add(e);
        if(s.aoe){orbBurst(s,enemies,e);s.life=0;break;}
        strike(s,e);if(--s.left<=0){s.life=0;break;}
      }
      if(s.life<=0)break;
      if(wall<=1){s.x=px+(nx-px)*wall;s.y=py+(ny-py)*wall;if(s.aoe)orbBurst(s,enemies);else addPart(s.x,s.y,s.kind==='bullet'?'#ffe9a0':'#bba890',4,3);s.life=0;break;}
      s.x=nx;s.y=ny;s.vy+=s.grav/2;
    }
    if (s.life > 0 && --s.life <= 0 && s.aoe) orbBurst(s, enemies);           // orbs pop at the end of their flight
  }
  for (let i = wshots.length - 1; i >= 0; i--) if (wshots[i].life <= 0 && !wshots[i].boom) wshots.splice(i, 1);
}

