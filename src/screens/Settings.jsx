import React, { useMemo, useState } from 'react';
import { api } from '../lib/backend';
import { gameById, question, todayStr } from '../lib/content';
import { useRounds, useWorld } from '../store';
import { Copy, Icon, Modal, TopBar } from '../ui';

export default function Settings() {
  const { t, tx, lang, setLang, motion, setMotion, music, setMusic, session, me, members, name, items, leave, go, room } = useWorld();
  const [showSeat, setShowSeat] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const base = location.origin + location.pathname;
  const invite = `${base}?join=${session.code}`;
  const seat = session.seatKey ? `${base}?join=${session.code}&seat=${me}&key=${session.seatKey}` : null;
  const history = items.filter(i => i.kind === 'round').slice(0, 40);
  return (
    <main className="page settings">
      <TopBar title={t('settings')} back={null} />
      <section className="card">
        <div className="set-row"><span>{t('lang')}</span>
          <div className="seg small">
            <button className={lang === 'ar' ? 'on' : ''} onClick={() => setLang('ar')}>العربية</button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
          </div>
        </div>
        <div className="set-row"><span>{t('music')}</span>
          <button className={'switch ' + (music ? 'on' : '')} role="switch" aria-checked={music} onClick={() => setMusic(!music)}><i /></button>
        </div>
        <div className="set-row"><span>{t('motion')}</span>
          <button className={'switch ' + (motion ? 'on' : '')} role="switch" aria-checked={motion} onClick={() => setMotion(!motion)}><i /></button>
        </div>
      </section>

      {members.length < 2 && (
        <section className="card">
          <h3>{t('invitePartner')}</h3>
          <div className="link-box" dir="ltr">{invite}</div>
          <Copy text={invite} />
        </section>
      )}

      <section className="card">
        <h3>{t('code')}: <span dir="ltr">{session.code}</span></h3>
        {seat && (
          <>
            <p className="muted small">{t('seatHint')}</p>
            {showSeat ? <><div className="link-box" dir="ltr">{seat}</div><Copy text={seat} /></> :
              <button className="btn ghost" onClick={() => setShowSeat(true)}>{t('seatLink')} · {t('show')}</button>}
          </>
        )}
      </section>

      <section className="card">
        <h3>{t('history')}</h3>
        {history.length === 0 && <p className="muted">{t('summaryEmpty')}</p>}
        <ul className="history">
          {history.map(h => {
            const g = gameById(h.data.game), q = question(h.data.game, h.data.qi);
            return (
              <li key={h.id}>
                <small>{g?.[lang]} · {new Date(h.created_at).toLocaleDateString()}</small>
                <span>{q ? tx(q.ar, q.en) : ''}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card danger">
        <button className="btn danger" onClick={() => setConfirm(true)}><Icon name="trash" size={18} /> {t('deleteWorld')}</button>
      </section>
      <Modal open={confirm} onClose={() => setConfirm(false)} title={t('deleteWorld')}>
        <p>{t('deleteConfirm')}</p>
        <div className="row">
          <button className="btn danger" onClick={async () => { await api.deleteRoom(room); setConfirm(false); leave(); go('home'); }}>{t('yesDelete')}</button>
          <button className="btn ghost" onClick={() => setConfirm(false)}>{t('cancel')}</button>
        </div>
      </Modal>
      <p className="muted small center">Our Little World ❤️ · {name('mahmoud')} & {name('maryoma')}</p>
    </main>
  );
}

export function Favorites() {
  const { t, lang, tx, items, name, startRound, go, rs, deleteItem, me } = useWorld();
  const favs = items.filter(i => i.kind === 'fav');
  const seen = new Set();
  const uniq = favs.filter(f => (seen.has(f.ref) ? false : seen.add(f.ref)));
  const moments = items.filter(i => i.kind === 'moment');
  const play = async f => {
    await startRound(f.data.game, rs.state?.level?.[f.data.game] || 'mix', { qi: f.data.qi });
    go('game', f.data.game);
  };
  return (
    <main className="page">
      <TopBar title={t('favorites')} />
      <h3 className="section-title">⭐ {t('fav')}</h3>
      {uniq.length === 0 && <p className="muted">—</p>}
      <ul className="fav-list">
        {uniq.map(f => {
          const q = question(f.data.game, f.data.qi), g = gameById(f.data.game);
          if (!q) return null;
          return (
            <li key={f.id}>
              <small>{g[lang]}</small>
              <p>{tx(q.ar, q.en)}</p>
              <div className="row">
                <button className="chip-btn" onClick={() => play(f)}>▶ {t('start')}</button>
                {f.author === me && <button className="icon-btn" aria-label={t('del')} onClick={() => deleteItem(f.id)}><Icon name="trash" size={16} /></button>}
              </div>
            </li>
          );
        })}
      </ul>
      <h3 className="section-title">✦ {t('star')}</h3>
      {moments.length === 0 && <p className="muted">—</p>}
      {moments.map(m => (
        <article key={m.id} className="moment">
          <small>{gameById(m.data.game)?.[lang]} · {new Date(m.created_at).toLocaleDateString()}</small>
          <h4>{m.data.q}</h4>
          {Object.entries(m.data.a || {}).map(([p, a]) => a && !a.listening && (
            <p key={p}><b className={'chip ' + p}>{name(p)}</b> {a.skipped ? t('passed') : a.text}</p>
          ))}
        </article>
      ))}
    </main>
  );
}

export function Summary() {
  const { t, lang, items, me, partner, go } = useWorld();
  const day = todayStr();
  const today = i => new Date(i.created_at).toDateString() === new Date().toDateString();
  const rounds = items.filter(i => i.kind === 'round' && today(i));
  const g3 = rounds.filter(r => r.data.game === 'g3' || r.data.game === 'g6');
  const data = useRounds(g3.map(r => r.ref + ':0'));
  const matches = g3.filter(r => { const d = data[r.ref + ':0']; return d && d.ans[me]?.choice != null && d.ans[me]?.choice === d.ans[partner]?.choice; }).length;
  const disc = items.filter(i => i.kind === 'journal' && today(i)).length;
  const msgs = items.filter(i => i.kind === 'msg' && today(i)).length;
  const games = [...new Set(rounds.map(r => r.data.game))].map(gameById);
  return (
    <main className="page">
      <TopBar title={t('summary')} />
      {rounds.length === 0 ? <p className="muted center">{t('summaryEmpty')}</p> : (
        <>
          <div className="stats">
            <div><b>{rounds.length}</b><small>{t('rounds')}</small></div>
            <div><b>{disc}</b><small>{t('discoveries')}</small></div>
            <div><b>{matches}</b><small>{t('matches')}</small></div>
            <div><b>{msgs}</b><small>{t('followTitle')}</small></div>
          </div>
          <div className="games-played">{games.map(g => g && <span key={g.id} className="chip soft"><Icon name={g.id} size={16} /> {g[lang]}</span>)}</div>
        </>
      )}
      <p className="muted center">{t('remind')}</p>
      <button className="btn" onClick={() => go('journal')}>{t('journal')}</button>
    </main>
  );
}
