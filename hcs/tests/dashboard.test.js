// Run: NODE_PATH=$(npm root -g) node hcs/tests/dashboard.test.js   (uses preinstalled playwright)
const {chromium}=require('playwright');const assert=require('assert');const fs=require('fs');
const URL='file://'+require('path').resolve(__dirname,'../dashboard/index.html');
(async()=>{const b=await chromium.launch();const c=await b.newContext({acceptDownloads:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);
// scoring: answer all 20 GS+CSAT correctly except first 2 deliberately wrong
await p.click('nav button[data-k=test]');await p.fill('#tm','30');await p.click('text=Start (timed)');
const QS=await p.evaluate(()=>QS);
for(let i=0;i<QS.length;i++){const pick=i<2?(QS[i].a+1)%QS[i].o.length:QS[i].a;await p.locator('label.o').nth(pick).click();if(i<QS.length-1)await p.click('text=Next')}
await p.click('text=Submit');assert((await p.textContent('#test')).includes('Result: 18/20'),'scoring');
// schedule: 5 revisions at +1,3,7,15,30 days from today
let s=await p.evaluate(()=>S);assert.strictEqual(s.mistakes.length,2);
const exp=await p.evaluate(()=>[1,3,7,15,30].map(n=>add(today(),n)));assert.deepStrictEqual(s.mistakes[0].sched.map(x=>x.due),exp,'schedule');
// persistence across reload
await p.reload();assert.strictEqual((await p.evaluate(()=>S)).mistakes.length,2,'persist');
assert.strictEqual((await p.evaluate(()=>S)).attempts[0].ok,18);
// revision due: move first due date to yesterday -> shows; Done removes it
await p.evaluate(()=>{S.mistakes[0].sched[0].due=add(today(),-1);save()});await p.click('nav button[data-k=rev]');assert.strictEqual(await p.locator('#rev .card').count(),1,'due shows');
await p.click('#rev button');assert.strictEqual(await p.locator('#rev .card').count(),0,'done clears');
// export -> wipe -> import
await p.click('nav button[data-k=data]');const [d]=await Promise.all([p.waitForEvent('download'),p.click('text=Export JSON')]);const f='/tmp/claude-0/s/961527857588/scratchpad/exp.json';await d.saveAs(f);
const exported=JSON.parse(fs.readFileSync(f,'utf8'));assert.strictEqual(exported.mistakes.length,2);
await p.evaluate(()=>{localStorage.clear()});await p.reload();assert.strictEqual((await p.evaluate(()=>S)).mistakes.length,0,'wiped');
await p.click('nav button[data-k=data]');await p.setInputFiles('#f',f);await p.waitForTimeout(300);
const s2=await p.evaluate(()=>S);assert.strictEqual(s2.mistakes.length,2,'import');assert.strictEqual(s2.attempts[0].ok,18);
assert.deepStrictEqual(errs,[]);console.log('DASHBOARD TESTS PASS: scoring, schedule, persistence, revision due, export/import');await b.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
