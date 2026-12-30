// Source-aware input buffer for server-supported duel commands.
export function createDuelInput(){
 const sources=new Map(),queued=new Set();let skill=null;
 const held=()=>new Set(sources.values());
 return {
  press(source,action){if(sources.has(source))return;const already=held().has(action);sources.set(source,action);if(!already){if(action==='skill1'||action==='skill2')skill=action;else if(['jump','attack','dash','reload','left','right','guard'].includes(action))queued.add(action);}},
  release(source,cancel=false){const action=sources.get(source);sources.delete(source);if(cancel&&action&&!held().has(action)){queued.delete(action);if(skill===action)skill=null;}},
  clear(){sources.clear();queued.clear();skill=null;},
  held,
  next(){const h=held(),has=a=>h.has(a)||queued.has(a);const dir=has('left')===has('right')?'':has('left')?'left':'right';let command;let consumed=[];
   if(has('dash')){command=dir?'dash_'+dir:'dash';consumed=['dash','left','right'];}
   else if(skill){command=skill;skill=null;}
   else if(has('reload')){command='reload';consumed=['reload'];}
   else {const parts=[has('jump')?'jump':'',has('attack')?'attack':'',dir].filter(Boolean);command=parts.length?parts.join('_'):has('guard')?'guard':'idle';consumed=['jump','attack','left','right','guard'];}
   // One-shot actions are not repeated merely because a finger remains down.
   if(command==='dash'||command.startsWith('dash_')||command==='reload'){for(const [key,value] of sources)if(value===(command==='reload'?'reload':'dash'))sources.delete(key);}
   consumed.forEach(a=>queued.delete(a));return command;
  }
 };
}
