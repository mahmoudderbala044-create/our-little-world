import { chromium } from '@playwright/test';
const URL = process.env.APP || 'http://127.0.0.1:4173/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const errors = [];
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const mk = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.text().includes('[rt]')) console.log('    ', m.text()); });
  p.on('console', m => { if (m.type() === 'error' && !/WebSocket|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return p;
};
const A = await mk(), B = await mk();
const shot = (p, n) => p.screenshot({ path: `shots/${n}.png` });
const txt = p => p.evaluate(() => document.body.innerText);
const waitText = async (p, s, timeout = 15000) => { await p.waitForFunction(x => document.body.innerText.includes(x), s, { timeout }); };

try {
// ---- create & join ----
await A.goto(URL); await waitText(A, 'نبدأ عالمنا'); await shot(A, '01-welcome');
await A.click('text=نبدأ عالمنا'); await A.click('.who-btn.mahmoud');
await waitText(A, 'مستنيين مريومة'); await shot(A, '02-waiting');
const code = (await A.textContent('.code-show b')).trim();
ok(/^[A-Z0-9]{8}$/.test(code), 'Mahmoud created a room, code ' + code);
const link = await A.textContent('.link-box');
await B.goto(link.trim()); 
await waitText(B, 'إنتم الاتنين هنا'); ok(true, 'Maryoma joined by invitation link');
await waitText(A, 'إنتم الاتنين هنا'); ok(true, 'Mahmoud sees she joined (realtime)'); await shot(A, '03-both-here');
await A.click('text=ادخلوا عالمكم'); await B.click('text=ادخلوا عالمكم');
await waitText(A, 'أهلاً يا محمود'); await waitText(B, 'أهلاً يا مريومة');
await sleep(2500);
ok(await A.locator('.home-head .avatar.maryoma .dot.on').count() === 1, 'Mahmoud sees Maryoma online');
await shot(A, '04-home'); await A.screenshot({ path: 'shots/04-home-full.png', fullPage: true });

// third person blocked
const C = await mk(); await C.goto(URL + '?join=' + code); await waitText(C, 'الأوضة دي فيها اتنين خلاص'); ok(true, 'Third person is refused (room full)'); await C.context().close();

// ---- Game 1: private answers & simultaneous reveal ----
await A.goto(URL + '#game-g1'); await waitText(A, 'يلا نبدأ'); await shot(A, '05-g1-intro');
await A.click('.lvl >> nth=1'); await A.click('text=يلا نبدأ');
await waitText(B, 'محمود بدأ «افتح قلبك»'); ok(true, 'Maryoma gets "Mahmoud started" toast');
await B.click('.toast button');
await B.waitForSelector('.q-text');
const qa = await A.getAttribute('.q-card','data-q'), qb = await B.getAttribute('.q-card','data-q');
ok(qa === qb, 'Both see the same question');
await A.fill('textarea', 'إجابة محمود السرية 111'); await shot(A, '06-g1-typing');
await A.click('.answer-input .btn');
await waitText(A, 'مستنيين مريومة'); await shot(A, '07-g1-waiting');
await waitText(B, 'محمود جاوب ✓ دورك'); ok(true, 'Maryoma sees that Mahmoud answered');
ok(!(await txt(B)).includes('111'), 'Mahmoud\'s answer is NOT visible to Maryoma before she answers');
await B.fill('textarea', 'إجابة مريومة 222'); await B.click('.answer-input .btn');
await waitText(B, '111'); await waitText(A, '222'); ok(true, 'Both answers revealed on both phones');
await sleep(900); await shot(B, '08-g1-reveal'); await B.screenshot({ path: 'shots/08-g1-reveal-full.png', fullPage: true });

// follow-up
await A.click('.sugg-btn >> nth=0'); const fq = await A.textContent('.sugg-btn >> nth=0');
await waitText(B, fq.trim()); ok(true, 'Follow-up question reached Maryoma');
await B.fill('.qa .own-q input', 'رد مريومة على السؤال'); await B.press('.qa .own-q input', 'Enter');
await waitText(A, 'رد مريومة على السؤال'); ok(true, 'Her reply reached Mahmoud');

// save discovery about her (needs her consent)
await A.click('text=احفظ في اكتشافاتنا'); await A.click('.modal .btn'); await sleep(600);
await B.goto(URL + '#journal'); await waitText(B, 'مستني موافقتك'); ok(true, 'Maryoma sees a pending discovery about her');
await shot(B, '09-journal-pending');
await B.click('.consent .yes'); await sleep(800);
await A.goto(URL + '#journal'); await sleep(1200);
ok(!(await txt(A)).includes('مستني موافقة'), 'After her OK it is saved (no longer pending)');

// refresh keeps progress
await A.goto(URL + '#game-g1'); await A.reload(); await waitText(A, '111'); ok(true, 'Refresh keeps the revealed round');

// ---- helpers for the other games ----
const startGame = async (g, starter = A, other = B) => {
  await starter.goto(URL + '#game-' + g); await starter.waitForSelector('.levels');
  await starter.click('.levels .lvl >> nth=0'); await starter.click('main .btn.big');
  await starter.waitForSelector('.q-card');
  await other.goto(URL + '#game-' + g); await other.waitForSelector('.q-card');
  const qa = await starter.getAttribute('.q-card', 'data-q'), qb = await other.getAttribute('.q-card', 'data-q');
  ok(qa === qb, `${g}: both phones on the same question (${qa})`);
};
const writeSend = async (p, text) => { await p.fill('.answer-input textarea', text); await p.click('.answer-input .btn'); };
const pickSend = async (p, i, text) => { await p.click(`.answer-input .opt >> nth=${i}`); if (text) await p.fill('.answer-input textarea', text); await p.click('.answer-input .btn'); };
const revealed = async (p, ...texts) => { for (const x of texts) await waitText(p, x); };

// g2 guessing
await startGame('g2');
const g2opts = await A.locator('.answer-input .opt').count();
if (g2opts) { await pickSend(A, 1); await pickSend(B, 1); } else { await writeSend(A, 'g2 subject AAA'); await writeSend(B, 'g2 guess BBB'); }
await A.waitForSelector('.reveal'); await B.waitForSelector('.reveal');
ok(true, 'g2: subject answer and guess revealed');
const rater = (await A.locator('.rate').count()) ? A : B;
await rater.click('.rate .chip-btn >> nth=0');
await waitText(A === rater ? B : A, 'مضبوط'); ok(true, 'g2: rating shows on the other phone'); await shot(B, '10-g2-reveal');

// g3 choose & explain
await startGame('g3');
await pickSend(A, 0, 'عشان بحب الهدوء'); await pickSend(B, 0, 'وأنا كمان');
await revealed(A, 'وأنا كمان'); await revealed(B, 'عشان بحب الهدوء'); await waitText(A, 'اخترتوا نفس الحاجة');
ok(true, 'g3: same choice → match banner'); await sleep(700); await shot(A, '11-g3-reveal');

// g4 story: teller writes, listener just listens then can ask
await startGame('g4');
const teller = (await A.locator('.answer-input').count()) ? A : B, listener = teller === A ? B : A;
await waitText(listener, 'اسمع'); await shot(listener, '12-g4-listening');
await writeSend(teller, 'كانت يا ما كان حكاية جميلة XYZ');
await revealed(listener, 'حكاية جميلة XYZ'); ok(true, 'g4: story reached the listener');
await listener.click('.sugg-btn >> nth=0'); await sleep(500);
await teller.click('text=بدّلوا الأدوار'); await teller.waitForSelector('.q-card');
await sleep(1500);
ok((await listener.locator('.answer-input').count()) === 1, 'g4: roles swapped — the listener now tells');

// g5 future + add to dreams
await startGame('g5');
await writeSend(A, 'نسافر اليابان'); await writeSend(B, 'نبني بيت على البحر');
await revealed(A, 'نبني بيت على البحر'); await A.click('text=ضيف لأحلامنا'); await sleep(600);

// g6 love languages x3 then summary
for (let i = 0; i < 3; i++) {
  if (i === 0) await startGame('g6'); else { await A.click('.round-actions .btn:not(.ghost)'); await A.waitForFunction(() => !document.querySelector('.reveal')); await B.waitForFunction(() => !document.querySelector('.reveal')); }
  await pickSend(A, i % 2); await pickSend(B, 0);
  await A.waitForSelector('.reveal'); await B.waitForSelector('.reveal');
}
ok(true, 'g6: three love-language scenarios answered');
await shot(A, '13-g6-reveal');

// g7 honesty: Maryoma passes without explaining
await startGame('g7');
await writeSend(A, 'صراحة محمود'); await B.click('.answer-input .link');
await waitText(A, 'عدّت السؤال').catch(async () => await waitText(A, 'عدّى'));
ok(true, 'g7: a player can pass with no explanation');

// g8 memories, two steps, save to timeline
await startGame('g8');
await writeSend(A, 'ذكرى محمود M1'); await writeSend(B, 'ذكرى مريومة M2');
await revealed(A, 'M2'); await A.click('text=كمّلوا: حسيتوا بإيه');
await B.waitForFunction(() => document.querySelector('.q-card')?.dataset.q.endsWith(':1'));
await writeSend(A, 'حسيت بفرحة F1'); await writeSend(B, 'وأنا حسيت بأمان F2');
await revealed(A, 'F2'); await revealed(B, 'F1'); ok(true, 'g8: memory + feelings steps revealed');
await A.click('text=احفظ في حكايتنا'); await sleep(600);

// g9 in my shoes: discussion prompt
await startGame('g9');
await writeSend(A, 'هسيبها ترتاح'); await writeSend(B, 'هعمله شاي');
await waitText(A, 'مفيش إجابة صح'); ok(true, 'g9: discussion prompt, no right/wrong'); await sleep(600); await shot(A, '14-g9-reveal');

// g10 letters in envelopes
await startGame('g10');
await writeSend(A, 'بحب ضحكتك يا مريومة'); await writeSend(B, 'بحب طيبة قلبك يا محمود');
await B.waitForSelector('.env-btn'); await shot(B, '15-g10-envelope');
await B.click('.env-btn'); await waitText(B, 'بحب ضحكتك يا مريومة'); ok(true, 'g10: envelope opens with his letter');
await sleep(1800); await shot(B, '16-g10-open');

// love-language summary
await A.goto(URL + '#game-g6'); await A.evaluate(() => {});
// leave the active g6? the intro shows only when no round; go through favorites page instead later

// ---- reconnection: Maryoma offline while Mahmoud answers ----
await startGame('g1');
await B.context().setOffline(true); await sleep(1200);
await waitText(B, 'النت فاصل'); ok(true, 'Offline banner shows');
await writeSend(A, 'اتبعتت وهي أوفلاين OFF1');
await sleep(1500); await B.context().setOffline(false);
await waitText(B, 'محمود جاوب', 30000); ok(true, 'After reconnecting she sees he answered');
await writeSend(B, 'رجعت ON2'); await revealed(A, 'ON2'); await revealed(B, 'OFF1'); ok(true, 'Round completes after reconnection');

// ---- daily moment ----
await A.goto(URL + '#daily'); await B.goto(URL + '#daily');
await A.waitForSelector('.daily-item.open .answer-input'); await B.waitForSelector('.daily-item.open .answer-input');
await A.fill('.daily-item.open textarea', 'يومي D1'); await A.click('.daily-item.open .answer-input .btn');
await B.fill('.daily-item.open textarea', 'يومي D2'); await B.click('.daily-item.open .answer-input .btn');
await waitText(A, 'D2'); await waitText(B, 'D1'); ok(true, 'Daily: first prompt answered and revealed on both'); await sleep(500); await shot(A, '17-daily');
await A.click('.daily-item.open .btn.ghost'); await A.waitForSelector('.daily-item:nth-of-type(2).open, .daily-item.open .opt');

// ---- love notes ----
await A.goto(URL + '#notes'); await A.click('.tabs button >> nth=2');
await A.fill('#note-text', 'جواب سري لمريومة LOVE'); await A.click('.compose .sugg >> nth=1 >> .sugg-btn >> nth=1');
await A.click('.compose > .btn'); await sleep(800);
await B.goto(URL + '#notes'); await B.waitForSelector('.note-tile.sealed'); await sleep(700); await shot(B, '18-notes-inbox');
await B.click('.note-tile.sealed >> nth=0'); await B.click('.modal .env-btn'); await waitText(B, 'LOVE'); ok(true, 'Love note opens in its envelope');
await sleep(1800); await shot(B, '19-note-open'); await B.keyboard.press('Escape');
await A.goto(URL + '#notes'); await A.click('.tabs button >> nth=1'); await waitText(A, 'اتفتحت'); ok(true, 'Sender sees the note was opened');

// ---- dreams shared ticking & timeline ----
await B.goto(URL + '#dreams'); await B.waitForSelector('.dreams li'); await B.click('.dreams li .tick >> nth=0'); await sleep(800);
await A.goto(URL + '#dreams'); await A.waitForSelector('.dreams li.done'); ok(true, 'Dreams: Maryoma ticked a dream Mahmoud added');
await B.goto(URL + '#timeline'); await waitText(B, 'M1'); ok(true, 'Timeline has the saved memory'); await sleep(700); await shot(B, '20-timeline');

// ---- summary, favorites, english ----
await A.goto(URL + '#summary'); await A.waitForSelector('.stats'); await sleep(800); await shot(A, '21-summary');
await A.goto(URL + '#settings'); await A.click('.seg button >> nth=1'); await waitText(A, 'Settings');
await A.goto(URL + '#home'); await waitText(A, 'Hello, Mahmoud'); await sleep(500); await shot(A, '22-home-en');
await A.goto(URL + '#settings'); await A.click('.seg button >> nth=0');

} catch (e) { fail++; console.log('FAILED:', e.message.split('\n')[0]); await A.screenshot({path:'shots/fail-A.png'}); await B.screenshot({path:'shots/fail-B.png'}); }
console.log(`\n${pass} passed, ${fail} failed`);
if (errors.length) console.log('page errors:', [...new Set(errors)].slice(0, 8));
await browser.close();
process.exit(fail ? 1 : 0);
