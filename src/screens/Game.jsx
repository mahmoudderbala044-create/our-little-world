import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, load, save } from '../lib/backend';
import { BANK, EXTRAS, JOURNAL_CATS, LOVE_LANGS, PLAYERS, allQuestions, followups, gameById, levelNames, other, question, shuffle, todayStr } from '../lib/content';
import { stepInfo, useRounds, useWorld } from '../store';
import { Envelope, Icon, Modal, TopBar } from '../ui';
import { QuestionEditor, useDeleteQuestion } from './Bank';
import { ChatButton } from './Chat';

const FRESH = 3 * 3600e3;

// ---------- shared pieces (also used by Daily) ----------
export function AnswerInput({ kind, options, optOrder, draftKey, onSubmit, initial, allowPass = true, letter, roundId, placeholder }) {
  const { t, tx, signal } = useWorld();
  const [text, setText] = useState(initial?.text ?? load('draft.' + draftKey, ''));
  const [choice, setChoice] = useState(initial?.choice ?? null);
  const [busy, setBusy] = useState(false);
  const lastSig = useRef(0);
  const needsChoice = kind === 'choice' || kind === 'choice+text';
  const change = v => {
    setText(v); save('draft.' + draftKey, v);
    if (Date.now() - lastSig.current > 2200) { lastSig.current = Date.now(); signal({ t: 'typing', round: roundId }); }
  };
  const submit = async content => {
    setBusy(true);
    try { await onSubmit(content); save('draft.' + draftKey, undefined); } catch { /* shown by caller */ } finally { setBusy(false); }
  };
  const ok = needsChoice ? choice !== null : text.trim().length > 0;
  const order = optOrder || (options || []).map((_, i) => i);
  return (
    <div className={'answer-input ' + (letter ? 'letter' : '')}>
      {needsChoice && (
        <div className={'options ' + (options.length > 3 ? 'many' : '')}>
          {order.map(i => (
            <button key={i} type="button" className={'opt ' + (choice === i ? 'on' : '')} onClick={() => setChoice(i)} aria-pressed={choice === i}>
              {tx(options[i][0], options[i][1])}
            </button>
          ))}
        </div>
      )}
      {kind !== 'choice' && (
        <textarea id={'ta-' + draftKey} value={text} onChange={e => change(e.target.value)} rows={kind === 'long' || letter ? 7 : 4}
          placeholder={kind === 'choice+text' ? t('whyChoice') : placeholder || t('write')} maxLength={4000} />
      )}
      {kind === 'choice' && (
        <textarea id={'ta-' + draftKey} value={text} onChange={e => change(e.target.value)} rows={2} placeholder={t('whyChoice')} maxLength={2000} />
      )}
      <div className="row">
        <button className="btn" disabled={!ok || busy} onClick={() => submit({ text: text.trim(), choice, code: choice != null ? options?.[choice]?.[2] : undefined })}>
          <Icon name="send" size={18} /> {t('send')}
        </button>
        {allowPass && <button className="link" disabled={busy} onClick={() => submit({ skipped: true })}>{t('pass')}</button>}
      </div>
    </div>
  );
}

export function AnswerCard({ player, content, options, mine, highlight, label }) {
  const { name, tx, t, motion } = useWorld();
  if (!content) return null;
  return (
    <div className={'ans-card ' + player + (mine ? ' mine' : '') + (highlight ? ' match' : '') + (motion ? ' flip-in' : '')}>
      <div className="ans-head"><span className={'chip ' + player}>{label || name(player)}</span></div>
      {content.skipped ? <p className="muted">{t('passed')}</p> : (
        <>
          {content.choice != null && options && <p className="ans-choice">{tx(options[content.choice][0], options[content.choice][1])}</p>}
          {content.text && <p className="ans-text">{content.text}</p>}
        </>
      )}
    </div>
  );
}

export function StatusLine({ s, roundId }) {
  const { t, typing } = useWorld();
  const isTyping = typing && typing.round === roundId && typing.until > Date.now();
  const [, force] = useState(0);
  useEffect(() => { if (isTyping) { const id = setTimeout(() => force(x => x + 1), 4600); return () => clearTimeout(id); } }, [typing]);
  if (s.theirs && !s.mine) return <p className="status ok"><Icon name="check" size={16} /> {t('partnerAnswered')}</p>;
  if (s.mine && !s.theirs) return (
    <div className="status wait">
      <div className="loader" aria-hidden="true"><i /><i /><i /></div>
      <p>{isTyping ? t('partnerTyping') : t('waitingFor')}</p>
      <small>{t('youAnswered')}</small>
    </div>
  );
  if (isTyping) return <p className="status">{t('partnerTyping')}</p>;
  return null;
}

function SaveDiscovery({ open, onClose, about, text, src }) {
  const { t, lang, addItem, me, showToast } = useWorld();
  const [cat, setCat] = useState('learned');
  const [val, setVal] = useState(text || '');
  useEffect(() => setVal(text || ''), [text]);
  return (
    <Modal open={open} onClose={onClose} title={t('saveDisc')}>
      <label className="field"><span>{t('category')}</span>
        <select value={cat} onChange={e => setCat(e.target.value)}>
          {JOURNAL_CATS.map(c => <option key={c.id} value={c.id}>{c[lang]}</option>)}
        </select>
      </label>
      <label className="field"><span>{t('details')}</span><textarea rows={4} value={val} onChange={e => setVal(e.target.value)} /></label>
      {about !== me && <p className="muted small">{t('awaitingConsent')}</p>}
      <button className="btn" disabled={!val.trim()} onClick={async () => {
        await addItem('journal', { cat, text: val.trim(), about, status: about === me ? 'approved' : 'pending', src });
        showToast(t('saved')); onClose();
      }}>{t('save')}</button>
    </Modal>
  );
}

export function Followups({ roundId, topic, seed }) {
  const { items, me, partner, name, t, tx, ctx, addItem } = useWorld();
  const [own, setOwn] = useState('');
  const [replies, setReplies] = useState({});
  const msgs = items.filter(i => i.kind === 'msg' && i.ref === roundId && (i.data.type === 'q' || i.data.type === 'a'))
    .sort((a, b) => (a.created_at > b.created_at ? 1 : -1));
  const qs = msgs.filter(m => m.data.type === 'q');
  const answersOf = id => msgs.filter(m => m.data.type === 'a' && m.data.re === id);
  const pctx = { g: ctx.pg, pg: ctx.g, P: ctx.P, Pen: ctx.Pen };
  const sugg = followups(topic || 'any', seed || roundId);
  const asked = new Set(qs.filter(q => q.author === me).map(q => q.data.text));
  const ask = text => text.trim() && addItem('msg', { type: 'q', text: text.trim(), to: partner }, roundId).catch(() => {});
  return (
    <section className="followups">
      <h3><Icon name="chat" size={20} /> {t('followTitle')}</h3>
      <p className="muted small">{t('followHint')}</p>
      <div className="sugg">
        {sugg.map((f, i) => {
          const txt = tx(f[0], f[1], pctx);
          return <button key={i} className="sugg-btn" disabled={asked.has(txt)} onClick={() => ask(txt)}>{txt}</button>;
        })}
      </div>
      <form className="own-q" onSubmit={e => { e.preventDefault(); ask(own); setOwn(''); }}>
        <input id={'own-' + roundId} value={own} onChange={e => setOwn(e.target.value)} placeholder={t('ownQ')} maxLength={500} />
        <button className="icon-btn" aria-label={t('send')} disabled={!own.trim()}><Icon name="send" /></button>
      </form>
      <div className="thread">
        {qs.map(q => (
          <div key={q.id} className="qa">
            <div className={'bubble q ' + q.author}><small>{name(q.author)}</small>{q.data.text}</div>
            {answersOf(q.id).map(a => <div key={a.id} className={'bubble a ' + a.author}><small>{name(a.author)}</small>{a.data.text}</div>)}
            {q.data.to === me && (
              <form className="own-q" onSubmit={e => {
                e.preventDefault(); const v = (replies[q.id] || '').trim(); if (!v) return;
                addItem('msg', { type: 'a', text: v, re: q.id }, roundId).catch(() => {}); setReplies({ ...replies, [q.id]: '' });
              }}>
                <input id={'re-' + q.id} value={replies[q.id] || ''} onChange={e => setReplies({ ...replies, [q.id]: e.target.value })} placeholder={t('reply')} maxLength={2000} />
                <button className="icon-btn" aria-label={t('send')}><Icon name="send" /></button>
              </form>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- game intro ----------
function Intro({ g }) {
  const { t, lang, rs, startRound, go, items } = useWorld();
  const [level, setLevel] = useState(rs.state?.level?.[g.id] || 'mix');
  const [busy, setBusy] = useState(false);
  const r = rs.state?.round;
  const elsewhere = r && r.game !== g.id && Date.now() - (r.at || 0) < FRESH ? gameById(r.game) : null;
  const names = levelNames(g.id, lang);
  const ratings = items.filter(i => i.kind === 'msg' && i.data.type === 'rating');
  const und = ratings.length ? Math.round((ratings.reduce((a, b) => a + b.data.v, 0) / ratings.length) * 100) : null;
  return (
    <main className="page">
      <TopBar title={g[lang]} right={<ChatButton />} />
      <div className="intro-hero" style={{ '--h1': g.hue[0], '--h2': g.hue[1] }}>
        <span className="gt-icon big"><Icon name={g.id} size={44} /></span>
        <p>{lang === 'ar' ? g.sar : g.sen}</p>
        <small>{allQuestions(g.id).length} {t('questions')}</small>
      </div>
      {elsewhere && (
        <div className="notice">
          <span>{t('activeElsewhere', { game: elsewhere[lang] })}</span>
          <button className="link" onClick={() => go('game', elsewhere.id)}>{t('goThere')}</button>
        </div>
      )}
      <button className="btn ghost" onClick={() => go('bank', g.id)}><Icon name="journal" size={18} /> {t('allQuestions')}</button>
      <h3 className="section-title">{t('level')}</h3>
      <div className="levels">
        <button className={'lvl ' + (level === 'mix' ? 'on' : '')} onClick={() => setLevel('mix')}>✦ {t('mix')}</button>
        {names.map((n, i) => (
          <button key={i} className={'lvl ' + (level === i + 1 ? 'on' : '')} onClick={() => setLevel(i + 1)}><b>{i + 1}</b> {n}</button>
        ))}
      </div>
      <button className="btn big" disabled={busy} onClick={async () => { setBusy(true); try { await startRound(g.id, level); } finally { setBusy(false); } }}>
        {elsewhere ? t('startHere') : t('start')}
      </button>
      {g.id === 'g6' && <LoveSummary />}
      {g.id === 'g2' && und != null && <div className="meter"><span>{t('understanding')}</span><b>{und}%</b><i style={{ width: und + '%' }} /></div>}
    </main>
  );
}

// ---------- the live round ----------
function Round({ g, round }) {
  const W = useWorld();
  const { me, partner, t, tx, ctx, lang, name, answer, startRound, nextStep, items, addItem, deleteItem, showToast, go, motion } = W;
  const q = question(round.game, round.qi) || question(round.game, round.qi, { withDeleted: true }) || { level: 1, topic: 'any', ar: '…', en: '…', missing: true };
  const [qEdit, setQEdit] = useState(false);
  const [qDel, setQDel] = useState(false);
  const delQ = useDeleteQuestion();
  const stepId = `${round.id}:${round.step}`;
  const data = useRounds([stepId]);
  const s = stepInfo(data, stepId, me, partner);
  const [editing, setEditing] = useState(false);
  const [disc, setDisc] = useState(null);
  const [busy, setBusy] = useState(false);
  const lead = round.lead;
  const mode = g.mode;
  const amLead = lead === me;
  const qctx = mode === 'guess' ? { ...ctx, g: PLAYERS[lead].g } : ctx;
  const qText = tx(q.ar, q.en, qctx);
  const lvlName = levelNames(g.id, lang)[q.level - 1];
  const favKey = `${g.id}:${round.qi}`;
  const fav = items.find(i => i.kind === 'fav' && i.ref === favKey && i.author === me);
  const optOrder = useMemo(() => (q.options && mode === 'lang' ? shuffle(q.options.map((_, i) => i), round.id) : null), [round.id]);

  // in "My Story" the listener has nothing to type: mark them as listening automatically
  const autoDone = useRef(null);
  useEffect(() => {
    if (mode === 'story' && !amLead && s.loaded && !s.mine && autoDone.current !== stepId) {
      autoDone.current = stepId;
      answer(stepId, { listening: true }).catch(() => {});
    }
  }, [s.loaded, s.mine, stepId]);

  // remember a reveal so the animation runs once
  const [justRevealed, setJust] = useState(false);
  const seen = useRef(load('seen.' + stepId, false));
  useEffect(() => {
    if (s.revealed && !seen.current) { seen.current = true; save('seen.' + stepId, true); setJust(true); }
  }, [s.revealed]);

  const submit = async content => {
    try { await answer(stepId, content); setEditing(false); }
    catch (e) { showToast(t('errGeneric')); throw e; }
  };
  const [nextLevel, setNextLevel] = useState(round.level);
  const next = async opts => { setBusy(true); try { await startRound(g.id, nextLevel, { expect: round.id, ...opts }); } finally { setBusy(false); } };

  let prompt = qText, kind = 'text', options = q.options, role = null;
  if (mode === 'choice') kind = 'choice+text';
  if (mode === 'lang') kind = 'choice';
  if (mode === 'guess') { kind = q.options ? 'choice' : 'text'; role = amLead ? t('guessSubject') : t('guessGuesser'); }
  if (mode === 'story') { kind = 'long'; role = amLead ? t('youTell') : t('youListen'); }
  if (mode === 'memory') {
    if (round.step === 0) role = amLead ? t('memTeller') : t('memOther');
    else role = t('memFeel');
    kind = 'long';
  }
  const showInput = (!s.mine || editing) && !s.revealed && !(mode === 'story' && !amLead);

  return (
    <main className="page round">
      <TopBar title={g[lang]} right={<>
        <ChatButton />
        <button className={'icon-btn ' + (fav ? 'starred' : '')} aria-label={t('fav')} onClick={() => fav ? deleteItem(fav.id) : addItem('fav', { game: g.id, qi: round.qi }, favKey)}>
          <Icon name="star" fill={!!fav} />
        </button></>} />
      <div className="q-card" data-q={round.game + ':' + round.qi + ':' + round.step} style={{ '--h1': g.hue[0], '--h2': g.hue[1] }} key={round.id}>
        <div className="q-meta">
          <span className="chip soft">{q.level} · {lvlName}</span>
          {mode === 'memory' && <span className="chip soft">{round.step + 1}/2</span>}
          {(mode === 'story' || mode === 'memory') && <span className={'chip ' + lead}>{t('teller', { name: name(lead) })}</span>}
          {mode === 'guess' && <span className={'chip ' + lead}>{t('aboutName', { name: name(lead) })}</span>}
        </div>
        <p className="q-text">{prompt}</p>
        {!q.missing && !q.deleted && (
          <div className="q-tools">
            <button className="icon-btn" aria-label={t('qEdit')} title={t('qEdit')} onClick={() => setQEdit(true)}><Icon name="edit" size={18} /></button>
            <button className="icon-btn" aria-label={t('qDelete')} title={t('qDelete')} onClick={() => setQDel(true)}><Icon name="trash" size={18} /></button>
          </div>
        )}
        {q.deleted && <p className="q-role">{t('qWasDeleted')}</p>}
        {role && <p className="q-role">{role}</p>}
      </div>

      {!s.revealed && !(mode === 'story' && !amLead) && <StatusLine s={s} roundId={stepId} />}

      {showInput && (
        <AnswerInput key={stepId + (editing ? 'e' : '')} kind={kind} options={options} optOrder={optOrder} draftKey={stepId} roundId={stepId}
          onSubmit={submit} initial={editing ? s.myAns : null} letter={mode === 'letter'} allowPass />
      )}
      {s.mine && !s.revealed && !editing && !(mode === 'story' && !amLead) && (
        <div className="mine-pending">
          <AnswerCard player={me} content={s.myAns} options={options} mine />
          <button className="link" onClick={() => setEditing(true)}><Icon name="edit" size={16} /> {t('edit')}</button>
        </div>
      )}
      {mode === 'story' && !amLead && !s.revealed && (
        <div className="listening"><span className="ear">👂</span><p>{t('youListen')}</p>
          {W.typing && W.typing.round === stepId && W.typing.until > Date.now() && <small className="muted">{t('partnerTyping')}</small>}</div>
      )}

      {!s.revealed && !s.mine && !s.theirs && (
        <button className="link center" disabled={busy} onClick={() => next()}>↻ {t('skipQ')}</button>
      )}

      {s.revealed && (
        <section className={'reveal ' + (justRevealed && motion ? 'celebrate' : '')}>
          <h3 className="reveal-title">{justRevealed ? t('revealNow') : t('reveal')}</h3>
          <Reveal g={g} round={round} q={q} s={s} qText={qText} setDisc={setDisc} />
          {mode === 'memory' && round.step === 0 && (
            <button className="btn" onClick={() => nextStep(round)}>{t('feelNext')}</button>
          )}
          <Followups roundId={stepId} topic={q.topic} seed={round.seed} />
          <label className="next-level"><span>{t('level')}</span>
            <select value={String(nextLevel)} onChange={e => setNextLevel(e.target.value === 'mix' ? 'mix' : +e.target.value)}>
              <option value="mix">{t('mix')}</option>
              {levelNames(g.id, lang).map((n, i) => <option key={i} value={i + 1}>{i + 1} · {n}</option>)}
            </select>
          </label>
          <div className="round-actions">
            {mode === 'story' && <button className="btn ghost" disabled={busy} onClick={() => next({ qi: round.qi, lead: other(round.lead) })}>{t('swapSame')}</button>}
            <button className="btn" disabled={busy} onClick={() => next()}>{mode === 'story' ? t('newStory') : t('next')}</button>
            <button className="link" onClick={() => go('summary')}>{t('sessionEnd')}</button>
          </div>
        </section>
      )}
      <SaveDiscovery open={!!disc} onClose={() => setDisc(null)} {...(disc || {})} />
      {qEdit && <QuestionEditor game={g.id} q={q} onClose={() => setQEdit(false)} />}
      <Modal open={qDel} onClose={() => setQDel(false)} title={t('qDelete')}>
        <p>{qText}</p>
        <p className="muted small">{t('qDeleteHint')}</p>
        <div className="row">
          <button className="btn danger" onClick={async () => { await delQ(g.id, q); setQDel(false); if (!s.revealed) next(); }}>{t('yesDelete')}</button>
          <button className="btn ghost" onClick={() => setQDel(false)}>{t('cancel')}</button>
        </div>
      </Modal>
    </main>
  );
}

function Reveal({ g, round, q, s, qText, setDisc }) {
  const { me, partner, t, tx, name, lang, items, addItem, showToast, room } = useWorld();
  const mode = g.mode;
  const myT = s.myAns, thT = s.theirAns;
  const memId = round.id + ':0';
  const mem = useRounds(g.id === 'g8' && round.step === 1 ? [memId] : []);
  const src = { game: g.id, qi: round.qi };
  const saveBtns = (
    <div className="save-row">
      {!thT?.skipped && !thT?.listening && (
        <button className="chip-btn" onClick={() => setDisc({ about: partner, text: [thT?.choice != null && q.options ? tx(q.options[thT.choice][0], q.options[thT.choice][1]) : '', thT?.text].filter(Boolean).join(' — '), src })}>
          <Icon name="journal" size={16} /> {t('saveDisc')}
        </button>
      )}
      <button className="chip-btn" onClick={async () => {
        await addItem('moment', { game: g.id, qi: round.qi, q: qText, a: { [me]: myT, [partner]: thT } }, round.id + ':' + round.step);
        showToast(t('saved'));
      }}><Icon name="star" size={16} /> {t('star')}</button>
    </div>
  );

  if (mode === 'letter') {
    return (
      <>
        <Envelope from={partner}><p className="letter-text">{thT.skipped ? t('passed') : thT.text}</p></Envelope>
        <AnswerCard player={me} content={myT} mine />
        <div className="save-row">
          <button className="chip-btn" onClick={async () => { await addItem('note', { to: partner, text: myT.text, type: 'note' }); showToast(t('saved')); }} disabled={!myT.text}>
            <Icon name="notes" size={16} /> {t('toNotes')}
          </button>
        </div>
        {saveBtns}
      </>
    );
  }
  if (mode === 'story') {
    const teller = round.lead;
    const story = teller === me ? myT : thT;
    return (<><AnswerCard player={teller} content={story} mine={teller === me} />{saveBtns}</>);
  }
  if (mode === 'guess') {
    const subj = round.lead, subjAns = subj === me ? myT : thT, guess = subj === me ? thT : myT;
    const rating = items.find(i => i.kind === 'msg' && i.ref === round.id && i.data.type === 'rating');
    return (
      <>
        <div className="cards2">
          <AnswerCard player={subj} content={subjAns} options={q.options} mine={subj === me} />
          <AnswerCard player={other(subj)} content={guess} options={q.options} mine={subj !== me} label={'🔮 ' + name(other(subj))}
            highlight={q.options && subjAns.choice === guess.choice} />
        </div>
        {subj === me && !rating && (
          <div className="rate"><span>{t('howClose')}</span>
            {[['exact', 1], ['close', 0.5], ['far', 0]].map(([k, v]) => (
              <button key={k} className="chip-btn" onClick={() => addItem('msg', { type: 'rating', v }, round.id)}>{t(k)}</button>
            ))}
          </div>
        )}
        {rating && <p className="rated">{t(rating.data.v === 1 ? 'exact' : rating.data.v === 0.5 ? 'close' : 'far')}</p>}
        {saveBtns}
      </>
    );
  }
  const same = (mode === 'choice' || mode === 'lang') && myT.choice != null && myT.choice === thT.choice;
  return (
    <>
      {(mode === 'choice' || mode === 'lang') && <p className={'match-line ' + (same ? 'yes' : '')}>{same ? t('match') : t('differ')}</p>}
      <div className="cards2">
        <AnswerCard player={me} content={myT} options={q.options} mine highlight={same} />
        <AnswerCard player={partner} content={thT} options={q.options} highlight={same} />
      </div>
      {g.id === 'g9' && (() => {
        const list = EXTRAS.discuss; const d = list[Math.abs([...round.seed].reduce((a, c) => a + c.charCodeAt(0), 0)) % list.length];
        return <div className="discuss"><b>{t('discuss')}</b><p>{tx(d[0], d[1])}</p><small>{t('noRight')}</small></div>;
      })()}
      {g.id === 'g5' && (
        <div className="save-row"><button className="chip-btn" onClick={async () => { await addItem('dream', { title: qText, done: false, note: [myT.text, thT.text].filter(Boolean).join(' · ') }); showToast(t('saved')); }}>
          <Icon name="dream" size={16} /> {t('toDreams')}</button></div>
      )}
      {g.id === 'g8' && round.step === 1 && (
        <div className="save-row"><button className="chip-btn" onClick={async () => { let m0 = mem[memId]?.ans;
          if (!m0) { m0 = {}; (await api.answers(room, [memId])).forEach(r => { m0[r.player] = r.content; }); }
          const line = p => [m0[p]?.text, p === me ? myT.text : thT.text].filter(Boolean).join(' — ');
          await addItem('timeline', { date: todayStr(), title: qText, text: [me, partner].map(p => line(p) && `${name(p)}: ${line(p)}`).filter(Boolean).join('\n\n') }); showToast(t('saved')); }}>
          <Icon name="timeline" size={16} /> {t('toTimeline')}</button></div>
      )}
      {saveBtns}
    </>
  );
}

// ---------- love language summary ----------
export function LoveSummary() {
  const { items, t, lang, name, me, partner } = useWorld();
  const rounds = items.filter(i => i.kind === 'round' && i.data.game === 'g6').slice(0, 150);
  const ids = rounds.map(r => r.ref + ':0');
  const data = useRounds(ids);
  const tally = { [me]: { r: {}, e: {} }, [partner]: { r: {}, e: {} } };
  rounds.forEach(r => {
    const q = question('g6', r.data.qi); const d = data[r.ref + ':0'];
    if (!q || !d) return;
    for (const p of [me, partner]) {
      const a = d.ans[p]; if (!a || a.code == null) continue;
      tally[p][q.dir][a.code] = (tally[p][q.dir][a.code] || 0) + 1;
    }
  });
  const block = (p, dir) => {
    const tt = tally[p][dir], total = Object.values(tt).reduce((a, b) => a + b, 0);
    if (total < 3) return <p className="muted small">{t('llNeed')}</p>;
    const sorted = Object.keys(LOVE_LANGS).map(k => [k, tt[k] || 0]).sort((a, b) => b[1] - a[1]);
    return (
      <div className="ll-bars">
        {sorted.map(([k, v]) => (
          <div key={k} className="ll-row"><span>{LOVE_LANGS[k][lang]}</span><i><b style={{ width: Math.round((v / total) * 100) + '%' }} /></i><em>{Math.round((v / total) * 100)}%</em></div>
        ))}
      </div>
    );
  };
  return (
    <section className="ll-summary">
      <h3>{t('llSummary')}</h3>
      {[me, partner].map(p => (
        <div key={p} className={'ll-person ' + p}>
          <h4>{name(p)}</h4>
          <small>{t('llReceive')}</small>{block(p, 'r')}
          <small>{t('llExpress')}</small>{block(p, 'e')}
        </div>
      ))}
      <p className="muted small">{t('llNote')}</p>
    </section>
  );
}

export default function Game({ id }) {
  const { rs } = useWorld();
  const g = gameById(id);
  if (!g) return null;
  const r = rs.state?.round;
  const round = r && r.game === id && Date.now() - (r.at || 0) < 24 * 3600e3 ? r : null;
  return round ? <Round key={round.id} g={g} round={round} /> : <Intro g={g} />;
}
