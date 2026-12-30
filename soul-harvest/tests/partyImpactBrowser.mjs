// Original regular gameplay client, not the private authoritative story fixture.
// Relay real sender poses between two isolated browser contexts; audit receiver canvas.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const errors=[];
async function player(){
 const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),p=await c.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('https://**/*',r=>r.abort());
 await p.addInitScript(()=>{window.__shockAudit=[];window.__motionAudit=[];const ellipse=CanvasRenderingContext2D.prototype.ellipse;
 CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...rest){if(this.strokeStyle==='#ffbb55'&&rx>=20&&rx<=110&&ry>=6&&ry<=20)window.__shockAudit.push({x,y,rx,ry});if(['#9966aa','#bb88ff','#a8c5ff'].includes(this.strokeStyle))window.__motionAudit.push(this.strokeStyle);return ellipse.call(this,x,y,rx,ry,...rest);};});
 await p.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await p.getByRole('button',{name:'Play as guest',exact:true}).click();
 await p.getByRole('button',{name:'♂ Male',exact:true}).click();
 await p.getByRole('checkbox',{name:'I understand this choice cannot be changed.'}).check();
 await p.getByRole('button',{name:'Begin adventure',exact:true}).click();
 await p.getByRole('button',{name:/^(Begin|Continue) solo story$/}).click();
 await p.waitForFunction(()=>!!window.soulHarvest?.partyPose());
 await p.getByRole('button',{name:'Begin the hunt',exact:true}).click();
 return p;
}
try{
 const receiver=await player(),sender=await player();
 await sender.bringToFront();await sender.locator('#stage canvas').click();
 await sender.waitForFunction(()=>window.soulHarvest.partyPose()?.ground===true);
 await sender.evaluate(()=>window.soulHarvest.press('jump'));
 await sender.waitForFunction(()=>window.soulHarvest.partyPose()?.ground===false);
 const jumpPose=await sender.evaluate(()=>window.soulHarvest.partyPose());assert.ok(jumpPose.visualEvents.some(e=>e[1]==='jump'));assert.ok(jumpPose.visualEvents.some(e=>e[1]==='particle'));
 await sender.evaluate(()=>window.soulHarvest.release('jump'));
 await sender.waitForTimeout(50);await sender.evaluate(()=>window.soulHarvest.press('jump'));
 await sender.waitForFunction(()=>window.soulHarvest.partyPose()?.visualEvents.some(e=>e[1]==='airjump'));
 const airPose=await sender.evaluate(()=>{window.soulHarvest.release('jump');return window.soulHarvest.partyPose();});
 await sender.evaluate(()=>{window.soulHarvest.press('down');window.soulHarvest.press('attack');});
 await sender.waitForFunction(()=>window.soulHarvest.partyPose()?.actions?.some(a=>a.kind==='plunge'),{},{timeout:7000});
 const pose=await sender.evaluate(()=>{window.soulHarvest.release('down');window.soulHarvest.release('attack');return window.soulHarvest.partyPose();});
 const event=pose.actions.find(a=>a.kind==='plunge');assert.ok(event&&Number.isFinite(event.x)&&Number.isFinite(event.y));
 assert.equal(pose.map,await receiver.evaluate(()=>window.soulHarvest.partyPose().map));
 await sender.waitForFunction(()=>window.soulHarvest.partyPose()?.ground===true);
 await sender.evaluate(()=>window.soulHarvest.press('dash'));
 await sender.waitForFunction(()=>window.soulHarvest.partyPose()?.visualEvents.some(e=>e[1]==='dash'));
 const dashPose=await sender.evaluate(()=>{window.soulHarvest.release('dash');return window.soulHarvest.partyPose();});
 await receiver.bringToFront();
 for(const transport of ['ws','rpc'])for(const [kind,packet,col] of [['jump',jumpPose,'#9966aa'],['airjump',airPose,'#bb88ff'],['dash',dashPose,'#a8c5ff']]){
  await receiver.evaluate(({packet,transport,kind})=>{window.soulHarvest.setPartyPeers([]);window.__motionAudit=[];window.soulHarvest.setPartyPeers([{id:'move-'+transport+'-'+kind,name:'Remote',pose:packet,transport,seq:1,stream:'motion',received:performance.now()}]);},{packet,transport,kind});
  await receiver.waitForFunction(col=>window.__motionAudit.includes(col),col,{timeout:4000});console.log('REGULAR_PARTY_MOVEMENT',transport,kind);
 }
 for(const transport of ['ws','rpc']){
  await receiver.evaluate(({pose,transport})=>{window.soulHarvest.setPartyPeers([]);window.__shockAudit=[];window.soulHarvest.setPartyPeers([{id:'remote-'+transport,name:'Remote',pose,transport,seq:1,stream:'stomp',received:performance.now()}]);},{pose,transport});
  await receiver.waitForFunction(()=>window.__shockAudit.length>=3);
  const radii=await receiver.evaluate(()=>window.__shockAudit.map(e=>e.rx));assert.ok(radii.some(r=>r>20),'expanding shockwave not rendered');
  console.log('REGULAR_PARTY_STOMP',transport,radii.length);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
