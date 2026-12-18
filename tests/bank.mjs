import { chromium } from '@playwright/test';
const URL = process.env.APP;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const mk = async () => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', e => console.log('ERR', e.message)); return p; };
const A = await mk(), B = await mk();
const wt = (p, s, timeout = 20000) => p.waitForFunction(x => document.body.innerText.includes(x), s, { timeout });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✓' : '  ✗', m); };
const count = async p => +((await p.textContent('.bank > p.muted')).match(/(\d+)/)[1]);
try {
await A.goto(URL); await A.click('text=نبدأ عالمنا'); await A.click('.who-btn.mahmoud'); await wt(A, 'مستنيين مريومة');
const link = (await A.textContent('.link-box')).trim();
await B.goto(link); await wt(B, 'إنتم الاتنين هنا'); await wt(A, 'إنتم الاتنين هنا');
await A.click('text=ادخلوا عالمكم'); await B.click('text=ادخلوا عالمكم'); await wt(A, 'أهلاً يا محمود');
await A.goto(URL + '#game-g1'); await A.click('text=كل الأسئلة'); await A.waitForSelector('.bank-list li');
const n0 = await count(A); ok(n0 === 110, 'Game 1 bank shows all 110 questions');
await A.click('.bank .btn.ghost.big'); await A.fill('#qe-ar', 'سؤال جديد من محمود ZZ1؟'); await A.click('.modal .btn'); await A.waitForTimeout(800);
ok(await count(A) === n0 + 1, 'Mahmoud added a question');
await B.goto(URL + '#bank-g1'); await B.waitForSelector('.bank-list li'); await wt(B, 'ZZ1'); ok(true, 'Maryoma sees his new question');
// Maryoma edits Mahmoud's question
await B.fill('#bank-search', 'ZZ1'); await B.click('.bank-list li .icon-btn >> nth=0');
await B.fill('#qe-ar', 'سؤال متعدّل من مريومة ZZ2؟'); await B.click('.modal .btn'); await wt(A, 'ZZ2'); ok(true, 'Maryoma edited it and Mahmoud sees the edit live');
// Maryoma deletes a built-in question
await B.fill('#bank-search', ''); const firstQ = (await B.textContent('.bank-list li p')).trim();
await B.click('.bank-list li .icon-btn >> nth=1'); await B.click('.modal .btn.danger'); await B.waitForTimeout(1000);
ok(await count(B) === n0, 'Maryoma deleted a built-in question');
await A.waitForTimeout(1500); ok(!(await A.evaluate(() => document.body.innerText)).includes(firstQ.slice(0, 25)), 'Deleted question gone for Mahmoud too');
// during a round: edit & delete buttons
await A.goto(URL + '#game-g3'); await A.click('.levels .lvl >> nth=0'); await A.click('main .btn.big'); await A.waitForSelector('.q-tools');
await B.goto(URL + '#game-g3'); await B.waitForSelector('.q-tools'); ok(true, 'Edit/delete buttons show during a round for both');
await B.click('.q-tools .icon-btn >> nth=0'); await B.fill('#qe-ar', 'اختيار متعدّل ZZ3؟'); await B.click('.modal .btn');
await wt(A, 'ZZ3'); ok(true, 'Editing during a round updates the question on both phones');
const qa = await A.getAttribute('.q-card', 'data-q');
await A.click('.q-tools .icon-btn >> nth=1'); await A.click('.modal .btn.danger');
await A.waitForFunction(x => document.querySelector('.q-card')?.dataset.q !== x, qa, { timeout: 15000 });
ok(true, 'Deleting during a round moves both to a new question');
await A.waitForTimeout(600); await A.screenshot({ path: 'shots/bank-round.png' });
await A.goto(URL + '#bank-g1'); await A.waitForTimeout(1200); await A.screenshot({ path: 'shots/bank.png' });
} catch (e) { fail++; console.log('FAILED', e.message.split('\n')[0]); await A.screenshot({path:'shots/fail-A.png'}); await B.screenshot({path:'shots/fail-B.png'}); }
console.log(`${pass} passed, ${fail} failed`); await b.close();
