export function isUpdate(current:string,latest:unknown):boolean{
 return typeof latest==='string'&&latest.length>0&&current.length>0&&latest!==current;
}
export function readVersion(html:string):string{
 return /<meta name="endzone-version" content="([a-f0-9]{64})">/.exec(html)?.[1]??'';
}
