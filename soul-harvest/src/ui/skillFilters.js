// Armory-only presentation helpers. No skill progression or equipment rules.
export function filterSkills(list,{query='',filter='owned',equipped=[]}={}){
 const q=query.trim().toLowerCase();
 return list.filter(s=>(filter==='all'||(filter==='owned'?s.rank>0:s.rank===0))&&(!q||[s.name,s.soul,s.desc,s.now,s.from].some(v=>String(v||'').toLowerCase().includes(q))))
 .sort((a,b)=>Number(equipped.includes(b.id))-Number(equipped.includes(a.id))||Number(!!b.cls)-Number(!!a.cls)||a.name.localeCompare(b.name));
}
