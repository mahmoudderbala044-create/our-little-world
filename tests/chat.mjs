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
await A.click('.bottomnav button >> nth=1'); await A.waitForSelector('#chat-input');
await A.fill('#chat-input', 'وحشتيني يا مريومة'); await A.press('#chat-input', 'Enter');
await wt(B, 'وحشتيني يا مريومة'); ok(true, 'Message shows as a toast for Maryoma on another screen');
ok(await B.locator('.bottomnav .badge').count() === 1, 'Unread badge shows on the chat tab');
await B.click('.toast button'); await B.waitForSelector('.chat-bubble');
await wt(A, 'اتشافت'); ok(true, 'Mahmoud sees "seen" after she opens the chat');
await B.fill('#chat-input', 'وإنت كمان'); await wt(A, 'مريومة بتكتب').catch(()=>{}); await B.press('#chat-input', 'Enter');
await wt(A, 'وإنت كمان'); ok(true, 'Her reply arrives live');
await A.click('.chat-quick button >> nth=0'); await B.waitForSelector('.chat-bubble.big'); ok(true, 'Quick heart emoji arrives big');
await B.reload(); await B.waitForSelector('.chat-bubble'); await wt(B, 'وحشتيني يا مريومة'); ok(true, 'Chat history persists after refresh');
await A.waitForTimeout(800); await A.screenshot({ path: 'shots/chat-A.png' }); await B.waitForTimeout(800); await B.screenshot({ path: 'shots/chat-B.png' });
} catch (e) { fail++; console.log('FAILED', e.message.split('\n')[0]); await A.screenshot({path:'shots/fail-A.png'}); await B.screenshot({path:'shots/fail-B.png'}); }
console.log(`${pass} passed, ${fail} failed`); await b.close();
