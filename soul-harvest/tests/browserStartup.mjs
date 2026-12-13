// Run against the production bundle in CI; no real account or cloud mutation.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.stack||e.message));
 // Guest smoke test must not depend on external fonts/auth services.
 await page.route('https://**/*',route=>route.abort());
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Play as guest',exact:true}).waitFor({timeout:15000});
 assert.deepEqual(errors,[],'startup runtime errors');
 await page.getByRole('button',{name:'Play as guest',exact:true}).click();
 const creator=page.getByRole('heading',{name:'Create your character'});
 await creator.waitFor({timeout:10000});
 console.log('Guest login and character creation rendered');
 assert.deepEqual(errors,[],'character creation runtime errors');
 await page.screenshot({path:'browser-startup.png'});
}finally{await browser.close();}
