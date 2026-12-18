import { chromium } from '@playwright/test';
const URL = process.env.APP;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const mk = async () => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', e => console.log('ERR', e.message)); return p; };
const A = await mk(), B = await mk();
const wt = (p, s, timeout = 20000) => p.waitForFunction(x => document.body.innerText.includes(x), s, { timeout });
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✓' : '  ✗', m); };
try {
await A.goto(URL); await A.click('text=نبدأ عالمنا'); await A.click('.who-btn.mahmoud'); await wt(A, 'مستنيين مريومة');
const link = (await A.textContent('.link-box')).trim();
await B.goto(link); await wt(B, 'إنتم الاتنين هنا'); await wt(A, 'إنتم الاتنين هنا');
await A.click('text=ادخلوا عالمكم'); await B.click('text=ادخلوا عالمكم'); await wt(A, 'أهلاً يا محمود');
await A.goto(URL + '#game-g1'); await A.click('.levels .lvl >> nth=0'); await A.click('main .btn.big'); await A.waitForSelector('.q-card');
const q = await A.getAttribute('.q-card', 'data-q');
await A.fill('.answer-input textarea', 'مسودة إجابة لسه ما اتبعتتش');
await A.click('.chat-open'); await A.waitForSelector('.chat-sheet #chat-input');
await A.fill('.chat-sheet #chat-input', 'رسالة من جوه اللعبة'); await A.press('.chat-sheet #chat-input', 'Enter');
await wt(B, 'رسالة من جوه اللعبة'); ok(true, 'Chat sent from inside the game reaches her');
await A.waitForTimeout(700); await A.screenshot({ path: 'shots/chat-sheet.png' });
await A.click('.chat-sheet .modal-head .icon-btn');
ok(await A.getAttribute('.q-card', 'data-q') === q, 'Closing the chat returns to the same question');
ok((await A.inputValue('.answer-input textarea')) === 'مسودة إجابة لسه ما اتبعتتش', 'The unsent answer draft is still there');
await A.click('.bottomnav button >> nth=1'); await A.waitForSelector('.back-to-game'); await A.click('.back-to-game');
await A.waitForSelector('.q-card'); ok(await A.getAttribute('.q-card', 'data-q') === q, 'From the chat tab, "back to game" returns to the game');
} catch (e) { fail++; console.log('FAILED', e.message.split('\n')[0]); await A.screenshot({path:'shots/fail-A.png'}); }
console.log(`${pass} passed, ${fail} failed`); await b.close();
