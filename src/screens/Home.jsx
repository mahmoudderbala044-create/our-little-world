import React, { useMemo, useState } from 'react';
import { EXTRAS, GAMES, gameById, todayStr, tpl, uid } from '../lib/content';
import { useWorld } from '../store';
import { Avatar, Icon, Modal, useOnlineMap } from '../ui';

export function GameTile({ g, count }) {
  const { lang, go } = useWorld();
  return (
    <button className="game-tile" onClick={() => go('game', g.id)} style={{ '--h1': g.hue[0], '--h2': g.hue[1] }}>
      <span className="gt-icon"><Icon name={g.id} size={26} /></span>
      <span className="gt-text">
        <b>{g[lang]}</b>
        <small>{lang === 'ar' ? g.sar : g.sen}</small>
      </span>
      {count > 0 && <em className="gt-count">{count}</em>}
    </button>
  );
}

function Moods() {
  const { items, me, partner, t, tx, addItem, updateItem, ctx } = useWorld();
  const day = todayStr();
  const mine = items.find(i => i.kind === 'mood' && i.author === me && i.ref === day);
  const theirs = items.find(i => i.kind === 'mood' && i.author === partner && i.ref === day);
  const set = idx => (mine ? updateItem(mine.id, { m: idx }) : addItem('mood', { m: idx }, day)).catch(() => {});
  const M = EXTRAS.moods;
  const pctx = { g: ctx.pg, pg: ctx.g, P: ctx.P, Pen: ctx.Pen };
  return (
    <section className="moods">
      <div>
        <small>{t('moodQ')}</small>
        <div className="mood-row">
          {M.map((m, i) => (
            <button key={i} className={'mood ' + (mine?.data.m === i ? 'on' : '')} onClick={() => set(i)} title={tx(m[1], m[2])} aria-label={tx(m[1], m[2])}>{m[0]}</button>
          ))}
        </div>
      </div>
      {theirs && (
        <div className="partner-mood">
          <small>{t('partnerMood')}</small>
          <b>{M[theirs.data.m]?.[0]} {tx(M[theirs.data.m]?.[1], M[theirs.data.m]?.[2], pctx)}</b>
        </div>
      )}
    </section>
  );
}

export function SurpriseBox({ open, onClose }) {
  const { t, tx } = useWorld();
  const [card, setCard] = useState(null);
  const [shake, setShake] = useState(0);
  const draw = () => {
    setShake(x => x + 1);
    setTimeout(() => {
      const list = EXTRAS.surprise;
      let next = list[Math.floor(Math.random() * list.length)];
      if (card && next === card && list.length > 1) next = list[(list.indexOf(next) + 1) % list.length];
      setCard(next);
    }, 450);
  };
  return (
    <Modal open={open} onClose={() => { setCard(null); onClose(); }} title={t('surprise')}>
      <div className="surprise">
        <button key={shake} className={'giftbox ' + (shake ? 'shake' : '')} onClick={draw} aria-label={t('surpriseSub')}>
          <Icon name="gift" size={84} />
        </button>
        {card ? (
          <div className="surprise-card" key={card[2]}>
            <small>{tx(card[0], card[1])}</small>
            <p>{tx(card[2], card[3])}</p>
          </div>
        ) : <p className="muted">{t('surpriseSub')}</p>}
      </div>
    </Modal>
  );
}

export default function Home() {
  const { t, tx, me, partner, name, rs, items, go, signal, showToast, lang } = useWorld();
  const on = useOnlineMap();
  const [box, setBox] = useState(false);
  const [beat, setBeat] = useState(0);
  const counts = useMemo(() => {
    const c = {};
    for (const i of items) if (i.kind === 'round') c[i.data.game] = (c[i.data.game] || 0) + 1;
    return c;
  }, [items]);
  const day = todayStr();
  const dailyMine = items.some(i => i.kind === 'daily' && i.ref === day && i.author === me);
  const dailyBoth = dailyMine && items.some(i => i.kind === 'daily' && i.ref === day && i.author === partner);
  const comp = items.find(i => i.kind === 'note' && i.data.to === me && i.data.type === 'compliment' && i.created_at.slice(0, 10) >= new Date(Date.now() - 864e5).toISOString().slice(0, 10));
  const r = rs.state?.round;
  const active = r && Date.now() - (r.at || 0) < 3 * 3600e3 ? gameById(r.game) : null;
  const heart = () => { signal({ t: 'heart' }); setBeat(x => x + 1); showToast(t('heartSent')); };

  return (
    <main className="page home">
      <header className="home-head">
        <div className="pair small">
          <Avatar player={me} on size={46} />
          <button key={beat} className={'pair-heart btnish ' + (beat ? 'pop' : '')} onClick={heart} aria-label={t('sendHeart')} title={t('sendHeart')}>
            <Icon name="heart" fill size={24} />
          </button>
          <Avatar player={partner} on={on[partner]} size={46} />
        </div>
        <h1>{t('hello', { name: name(me) })}</h1>
        <p className="muted">{t('homeSub')}</p>
      </header>

      {active && (
        <button className="active-round" onClick={() => go('game', active.id)}>
          <Icon name={active.id} size={22} />
          <span>{t('activeElsewhere', { game: active[lang] })}</span>
          <b>{t('goThere')}</b>
        </button>
      )}

      <Moods />

      {comp && (
        <div className="compliment-in">
          <small>{t('complimentFrom')}</small>
          <p>{comp.data.text}</p>
        </div>
      )}

      <button className="daily-card" onClick={() => go('daily')}>
        <span className="sunwrap"><Icon name="sun" size={30} /></span>
        <span>
          <b>{t('daily')}</b>
          <small>{dailyBoth ? t('dailyDoneMsg') : t('dailySub')}</small>
        </span>
        <Icon name="back" size={20} style={{ transform: lang === 'ar' ? 'none' : 'scaleX(-1)' }} />
      </button>

      <h2 className="section-title">{t('games')}</h2>
      <div className="games-grid">
        {GAMES.map(g => <GameTile key={g.id} g={g} count={counts[g.id] || 0} />)}
      </div>

      <div className="quick">
        <button onClick={() => setBox(true)}><Icon name="gift" /><span>{t('surprise')}</span></button>
        <button onClick={() => go('timeline')}><Icon name="timeline" /><span>{t('timeline')}</span></button>
        <button onClick={() => go('dreams')}><Icon name="dream" /><span>{t('dreams')}</span></button>
        <button onClick={() => go('favorites')}><Icon name="star" /><span>{t('favorites')}</span></button>
        <button onClick={() => go('summary')}><Icon name="chat" /><span>{t('summary')}</span></button>
      </div>
      <SurpriseBox open={box} onClose={() => setBox(false)} />
    </main>
  );
}
