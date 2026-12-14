// Network boundary only: inputs are intentions, never simulation state.
export function createInputBudget({rate=45,burst=12,perTick=4,maxJump=4096}={}){
 let tokens=burst,lastTime=null,lastTick=-1,count=0,seq=-1;
 return {accept(message,now,tick){
  if(!Number.isFinite(now)||!Number.isSafeInteger(tick)||tick<0||!message||!Number.isSafeInteger(message.seq)||message.seq<0||message.seq<=seq||message.seq-seq>maxJump)return false;
  if(lastTime!==null&&now<lastTime)return false;
  tokens=Math.min(burst,tokens+(lastTime===null?0:(now-lastTime)*rate/1000));lastTime=now;
  if(tick!==lastTick){lastTick=tick;count=0;}
  if(tokens<1||count>=perTick)return false;
  tokens--;count++;return true;
 },commit(message){seq=message.seq;},reset(ack=-1){tokens=burst;lastTime=null;lastTick=-1;count=0;seq=ack;}};
}
export function safePreviewEnvelope(raw){
 if(typeof raw!=='string'||raw.length>2048)return null;
 let m;try{m=JSON.parse(raw);}catch{return null;}
 if(!m||typeof m!=='object'||Array.isArray(m))return null;
 const allowed={join:['type','name','build','partySize'],resume:['type','credential'],input:['type','seq','held'],leave:['type']};
 if(typeof m.type!=='string'||!Object.hasOwn(allowed,m.type)||Object.keys(m).some(k=>!allowed[m.type].includes(k)))return null;
 if(m.type==='input'&&(!Number.isSafeInteger(m.seq)||m.seq<0||!m.held||typeof m.held!=='object'||Array.isArray(m.held)||Object.keys(m.held).length>16||Object.values(m.held).some(v=>typeof v!=='boolean')))return null;
 if(m.type==='join'&&(typeof m.name!=='string'||!m.name.trim()||m.name.length>24||/[\u0000-\u001f\u007f]/.test(m.name)||!m.build||typeof m.build!=='object'||Array.isArray(m.build)||Object.keys(m.build).length>8))return null;
 if(m.type==='join'&&m.partySize!==undefined&&(!Number.isInteger(m.partySize)||m.partySize<2||m.partySize>4))return null;
 if(m.type==='resume'&&(typeof m.credential!=='string'||m.credential.length<32||m.credential.length>128))return null;
 return m;
}
export function boundedClockStep(acc,elapsed,step,maxSteps=5){
 const total=Math.max(0,acc)+Math.max(0,Math.min(250,Number.isFinite(elapsed)?elapsed:0));
 const steps=Math.min(maxSteps,Math.floor(total/step));
 return {steps,remainder:total>=step*(maxSteps+1)?0:Math.max(0,total-steps*step)};
}
