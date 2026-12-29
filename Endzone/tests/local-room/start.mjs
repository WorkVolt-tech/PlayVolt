// Step 99: shared setup for browser fixtures that need an online room. Bundles the in-memory room server
// (harness.ts, the real worker code), starts the app with VITE_ENDZONE_ROOM_API pointing at a made-up host, and
// returns `connect(page)`, which answers that host's requests from the in-memory server.
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {build} from 'esbuild';
export const ROOM_HOST='https://rooms.endzone.test';
const PREVIEW_ORIGIN='https://playvolt-endzone-preview.pages.dev';
// Step 100: `host` — the Career screen sends a sign-in token only to the real preview room server
// (src/roomApi.ts guard), so Career fixtures pass that address here; the browser never reaches it: every request to
// it is answered by the in-memory server below.
export async function startLocalRooms(port,{host=ROOM_HOST}={}){
 const out=join(mkdtempSync(join(tmpdir(),'endzone-rooms-')),'harness.mjs');
 await build({entryPoints:[fileURLToPath(new URL('./harness.ts',import.meta.url))],bundle:true,platform:'node',format:'esm',outfile:out,logLevel:'silent'});
 const {handle}=await import(pathToFileURL(out).href);
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore',env:{...process.env,VITE_ENDZONE_ROOM_API:host}});
 const base=`http://127.0.0.1:${port}/`;
 for(let i=0;i<150;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 async function connect(page){
  await page.route(`${host}/**`,async route=>{
   const req=route.request();
   if(req.resourceType()==='websocket')return route.abort();
   const headers={...req.headers(),origin:PREVIEW_ORIGIN};
   const res=await handle({url:req.url(),method:req.method(),headers,body:req.postData()??undefined});
   res.headers['access-control-allow-origin']=new URL(page.url()).origin;
   await route.fulfill({status:res.status,headers:res.headers,body:res.body});
  });
 }
 return {base,host,connect,stop:()=>server.kill()};
}
