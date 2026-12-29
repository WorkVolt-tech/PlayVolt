import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const url='http://127.0.0.1:4177/tests/career-dashboard-fixture.html';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4177','--strictPort'],{stdio:'ignore'});
let browser;
const errors=[];
async function open(query='',width=1366,height=768){
 const p=await browser.newPage({viewport:{width,height}});
 p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());
 await p.goto(url+query);return p;
}
const menu=(p,name)=>p.getByRole('navigation').getByRole('button',{name,exact:true});
async function fits(p,at){
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),at+' horizontal overflow');
}
try{
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({headless:true,...(process.env.ENDZONE_CHROME?{executablePath:process.env.ENDZONE_CHROME}:{})});
 const pc=await open();
 await pc.getByRole('heading',{name:'Franchise',exact:true}).waitFor();
 const [sidebar,franchise,identity]=await Promise.all([pc.locator('.career-sidebar').boundingBox(),pc.locator('.career-panel.coach-roadmap:visible').boundingBox(),pc.locator('.team-branding').boundingBox()]);
 assert.ok(sidebar.x+sidebar.width<franchise.x,'desktop sidebar must be left of work area');
 assert.ok(franchise.width>420&&identity.width>420,'desktop cards must use available width');
 assert.ok(Math.abs(franchise.y-identity.y)<3&&franchise.x+franchise.width<identity.x,'franchise and identity side by side');
 await fits(pc,'PC overview');
 await menu(pc,'Club & business').click();
 const sponsors=pc.getByRole('button',{name:'Sponsorships',exact:true}),gear=pc.getByRole('button',{name:'Team sponsor equipment',exact:true});
 assert.ok(!(await pc.getByRole('heading',{name:'Franchise',exact:true}).isVisible()),'inactive overview hidden');
 for(const button of [sponsors,gear]){
  const box=await button.boundingBox(),parent=await button.locator('..').boundingBox();
  assert.ok(box.width>=parent.width-24,'accordion uses full card width');
 }
 await sponsors.click();await pc.getByText('No signed contracts.',{exact:true}).waitFor();
 await menu(pc,'Competition').click();await pc.getByRole('button',{name:'Play a computer team',exact:true}).waitFor();
 await menu(pc,'Squad').click();await pc.getByRole('heading',{name:'AI roster',exact:true}).waitFor();
 await menu(pc,'Coaching & training').click();await pc.getByRole('heading',{name:'Coach progression',exact:true}).waitFor();
 await menu(pc,'Recruitment').click();await pc.locator('.career-workspace').getByRole('button',{name:'Recruitment',exact:true}).waitFor();
 await menu(pc,'Club & business').click();assert.equal(await sponsors.getAttribute('aria-expanded'),'true','open accordion retained');
 await menu(pc,'Overview').click();await pc.getByRole('button',{name:'Customize',exact:true}).click();
 await pc.getByLabel('Team name',{exact:true}).fill('Draft name');
 await menu(pc,'Club & business').click();await menu(pc,'Overview').click();assert.equal(await pc.getByLabel('Team name',{exact:true}).inputValue(),'Draft name','draft retained');
 for(const width of [320,390,768,1024,1366,1920]){
  await pc.setViewportSize({width,height:844});
  for(const name of ['Overview','Competition','Squad','Coaching & training','Recruitment','Club & business']){
   await menu(pc,name).click();await fits(pc,width+' '+name);
  }
 }
 await pc.setViewportSize({width:390,height:844});await menu(pc,'Overview').click();
 const a=await pc.locator('.career-panel.coach-roadmap:visible').boundingBox(),b=await pc.locator('.team-branding').boundingBox();
 assert.ok(b.y>=a.y+a.height&&Math.abs(a.x-b.x)<2,'phone cards stack on same left edge');
 const athlete=await open('?role=athlete&retired=1',390,844);
 await athlete.getByRole('heading',{name:'Fixture Quarterback',exact:true}).waitFor();
 await menu(athlete,'Equipment & sponsors').click();await athlete.getByRole('button',{name:'Equipment catalog',exact:true}).waitFor();
 await athlete.getByLabel('Athletes (2/3)',{exact:true}).selectOption('2');
 await athlete.getByRole('heading',{name:'Retired — career legacy',exact:true}).waitFor();
 assert.equal(await athlete.getByRole('button',{name:'Equipment catalog',exact:true}).count(),0,'retirement gate still blocks actions');
 await athlete.getByLabel('Athletes (2/3)',{exact:true}).selectOption('1');
 await menu(athlete,'Finances & lifestyle').click();await athlete.getByRole('button',{name:'Wallet',exact:true}).waitFor();
 await menu(athlete,'Development').click();await fits(athlete,'athlete development');
 await menu(athlete,'Health & morale').click();await athlete.getByText('Health and recovery',{exact:true}).waitFor();
 await menu(athlete,'Contracts').click();await athlete.getByRole('button',{name:'Find a team',exact:true}).waitFor();
 await athlete.getByRole('button',{name:'+ New athlete',exact:true}).click();await athlete.getByLabel('Name',{exact:true}).waitFor();await fits(athlete,'new athlete');
 await menu(athlete,'Overview').click();await athlete.getByRole('heading',{name:'Athlete profile',exact:true}).waitFor();
 const fr=await open('?lang=fr',320,640);
 await fr.getByRole('heading',{name:'Franchise',exact:true}).waitFor();
 await menu(fr,'Club et affaires').click();await fr.getByRole('button',{name:'Commandites',exact:true}).waitFor();await fits(fr,'French phone');
 const fresh=await open('?role=new',390,844);await fresh.getByRole('button',{name:'Coach One franchise'}).click();await fresh.getByLabel('Team',{exact:true}).waitFor();await fits(fresh,'new career');
 assert.deepEqual(errors,[],'browser runtime errors');
 console.log('Career dashboard fixture passed: PC sidebar and wide aligned cards; full-width accordions; all coach and athlete sections; drafts preserved; retired athlete gated; new athlete; EN/FR; 320–1920px with no horizontal overflow.');
}finally{await browser?.close();server.kill();}
