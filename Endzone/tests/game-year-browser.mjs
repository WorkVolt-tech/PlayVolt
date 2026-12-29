// Step 124: the game-year line in Career and the "new year" inbox notice.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const port=4196,url=`http://127.0.0.1:${port}/tests/game-year-fixture.html`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const open=async query=>{const p=await browser.newPage({viewport:{width:360,height:740}});await p.route('https://**/*',r=>r.abort());await p.goto(url+query);return p;};
 const p=await open('');await p.getByText(/Game year 3 · 9 days left · every player gets a year older on /).waitFor();
 await p.getByRole('button',{name:/Career inbox/}).click();await p.getByText('New game year: 3').waitFor();
 await p.getByText('Every player is a year older · Starting to decline at 35: Marcus Bell · Want to retire: Tom Alvarez, Joe Kerr').waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=360,'fits at 360');
 if(process.env.ENDZONE_SHOT)await p.screenshot({path:process.env.ENDZONE_SHOT});
 await (await open('?left=1')).getByText(/Game year 3 · last day/).waitFor();
 await (await open('?left=0')).getByText('the new year opens once every league has finished').waitFor();
 await (await open('?lang=fr')).getByText(/Année de jeu 3 · 9 jours restants · tous les joueurs vieillissent d’un an le /).waitFor();
 const m=await open('?missing');await m.getByRole('button',{name:/Career inbox/}).waitFor();assert.equal(await m.getByText(/Game year/).count(),0,'hidden before the migration');
 console.log('Game year browser fixture passed');
}finally{await browser?.close();server.kill();}
