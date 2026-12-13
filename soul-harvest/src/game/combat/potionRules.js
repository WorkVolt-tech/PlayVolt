// Original potion consumption and resource effects.
export function consumePotion(f,kind,curses=[]){
 if(!['hp','mp'].includes(kind)||f.dead||f.potionCD>0)return {ok:false};
 if(f.potions[kind]<=0)return {ok:false,reason:kind==='hp'?'No health potions':'No mana potions'};
 if(kind==='hp'&&f.hp>=f.maxHp)return {ok:false,reason:'Already at full HP'};
 if(kind==='mp'&&f.mp>=f.maxMp)return {ok:false,reason:'Mana already full'};
 f.potions[kind]--;f.potionCD=400;
 if(kind==='hp'){f.potionSerial=(f.potionSerial||0)+1;f.lastHealthPotion=f.clock;}
 const max=kind==='hp'?f.maxHp:f.maxMp,amount=Math.min(max-f[kind],Math.max(1,Math.round(Math.max(kind==='hp'?40:30,Math.round(max*(kind==='hp'?.4:.5)))*(curses?.includes(kind==='hp'?'heal':'mana')?.4:1))));
 f[kind]+=amount;return {ok:true,amount};
}
