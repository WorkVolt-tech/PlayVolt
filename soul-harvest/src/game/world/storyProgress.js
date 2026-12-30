// Pure campaign progression shared by journal, guide and boss-completion presentation.
export function campaignState(chapters,flags={}){
 const next=chapters.find(c=>!flags[c.flag])||null;
 return {next,current:next?.n??((chapters.at(-1)?.n||0)+1),done:next===null,completed:chapters.filter(c=>Boolean(flags[c.flag])).length,total:chapters.length};
}

export function chapterCompletion(chapters,flags,flag){
 const ch=chapters.find(c=>c.flag===flag);
 if(!ch||!flags[flag])return null;
 const state=campaignState(chapters,flags);
 if(state.done)return {final:true,title:'THE HOLLOW THRONE FALLS',lore:'The harvest is ended and the stolen names are free.',next:'The Tower of Ascension is open — the journey continues.'};
 return {final:false,title:'Chapter '+ch.n+' complete — '+ch.title,lore:ch.lore,next:'Next — Chapter '+state.next.n+': '+state.next.title};
}
