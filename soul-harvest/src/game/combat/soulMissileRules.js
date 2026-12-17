import {createCogFlight,stepCogFlight} from './cogStormRules.js';
import {createAbyssalWave,stepAbyssalWave} from './abyssalCleaveRules.js';
// Original fixed-frame soul missile flight, delay, homing, contact and impact. No renderer dependencies.
export const soulEnemyAt=(targets,x,y,r,skip)=>targets.find(e=>!e.dead&&!(skip&&skip.has(e))&&Math.abs(e.wx-x)<e.w/2+r&&Math.abs(e.y-y)<e.h/2+r);
export function aimSoulMissile(vx, vy, aimUp) {
  if (!aimUp) return { vx, vy };
  const sp = Math.hypot(vx, vy), a = Math.atan2(vy, Math.abs(vx)) - .7;
  return { vx: Math.sign(vx || 1) * Math.cos(a) * sp, vy: Math.sin(a) * sp };
}
export function launchSoulMissile(o,{player,targets,enemyAt,zap,ground,worldWidth,addFx}) {
  o.t = 0; o.hit = new Set(); o.trail = []; o.life = o.life || 1400;
  // Each projectile owns its launch direction; turning after casting cannot reverse a delayed volley.
  const launchDir=Math.sign(o.vx)||(player.dir===-1?-1:1);
  if(o.gravityWave)o.waveState=createAbyssalWave();
  if(o.cogFlight)o.cogState=createCogFlight();
  o.update = function (dt) {
    if(this.active&&!this.active())return false;
    this.t += dt;
    if (this.delay > 0) { this.delay -= dt; if (this.delay > 0) return true; this.wx = player.x + launchDir * 14; this.y = player.y - 10; }
    if (this.homing) {
      const tg = targets().filter(e => !e.dead && Math.sign(e.wx - this.wx) === Math.sign(this.vx)).sort((a, b) => Math.abs(a.wx - this.wx) - Math.abs(b.wx - this.wx))[0];
      if (tg) { const want = Math.atan2(tg.y - this.y, tg.wx - this.wx), cur = Math.atan2(this.vy, this.vx), sp = Math.hypot(this.vx, this.vy); let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const na = cur + Math.max(-this.homing, Math.min(this.homing, d)); this.vx = Math.cos(na) * sp; this.vy = Math.sin(na) * sp; }
    }
    if(this.cogFlight)return stepCogFlight(this,this.cogState,dt,targets(),{...this.cogFlight,platforms:this.cogFlight.platforms(),ground:ground(),width:worldWidth(),hit:(e,d)=>{if(d)zap(e,d,this.txt||'#ffd27a');},impact:(m,e)=>m.impact?.(m,e)});
    if(this.gravityWave)return stepAbyssalWave(this,this.waveState,dt,targets(),{...this.gravityWave,width:worldWidth(),hit:(e,d)=>{if(d)zap(e,d,this.txt||'#c080ff');},impact:(m,e)=>m.impact?.(m,e)});
    const ax=this.wx,ay=this.y;
    this.vy += this.gravity || 0; this.wx += this.vx; this.y += this.vy;
    this.trail.push([this.wx, this.y]); if (this.trail.length > (this.trailN || 8)) this.trail.shift();
    if (this.onTick) this.onTick(this);
    // Explicit opt-in for Rot Bomb: one swept terminal impact, including expiry.
    // All other legacy missiles retain their original contact order and piercing behavior.
    if(this.sweep){
      const result=this.sweep(this,ax,ay,this.wx,this.y);
      if(result){this.wx=ax+(this.wx-ax)*result.fraction;this.y=ay+(this.y-ay)*result.fraction;
        const target=result.target;
        if(target){this.hit.add(target);const before=target.hp;if(this.dmg)zap(target,this.dmg,this.txt||'#ffcc88');this.lastDamageDealt=Math.max(0,before-Math.max(0,target.hp));}
        this.impact?.(this,target);
        if(!(target&&this.sweepPierce&&this.pierce&&this.life>0))return false;
        // Only opt-in piercing sweeps continue; leave Rot Bomb's terminal behavior intact.
        this.life-=dt;return this.life>0;
      }
      this.life-=dt;
      const alive=this.life>0&&this.wx>0&&this.wx<worldWidth()&&this.y>-40;
      if(!alive&&this.burstOnExpiry)this.impact?.(this,null);
      return alive;
    }
    const e = enemyAt(this.wx, this.y, this.r, this.hit);
    if (e) { this.hit.add(e); if (this.dmg) zap(e, this.dmg, this.txt || '#ffcc88'); if (this.impact) this.impact(this, e); if (!this.pierce) return false; }
    if (this.y > ground() - 2) { if (this.impact) this.impact(this, null); return false; }
    this.life -= dt;
    return this.life > 0 && this.wx > 0 && this.wx < worldWidth() && this.y > -40;
  };
  return addFx(o);
}
