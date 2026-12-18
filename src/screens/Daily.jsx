import React, { useEffect, useMemo, useState } from 'react';
import { dailySet, gameById, question, todayStr } from '../lib/content';
import { stepInfo, useRounds, useWorld } from '../store';
import { AnswerCard, AnswerInput, Followups, StatusLine } from './Game';
import { ChatButton } from './Chat';
import { Icon, TopBar } from '../ui';

const KIND = {
  light: { ar: 'خفيف', en: 'Light' }, personality: { ar: 'شخصية', en: 'Personality' }, memory: { ar: 'ذكرى', en: 'Memory' },
  romantic: { ar: 'رومانسي', en: 'Romantic' }, deep: { ar: 'من القلب', en: 'Deeper' },
};

function DailyItem({ it, idx, id, data, open, onOpen, onNext }) {
  const { me, partner, tx, t, lang, answer, showToast } = useWorld();
  const q = question(it.game, it.qi);
  const s = stepInfo(data, id, me, partner);
  const [editing, setEditing] = useState(false);
  const kind = it.game === 'g3' ? 'choice+text' : 'text';
  return (
    <div className={'daily-item ' + (s.revealed ? 'done' : '') + (open ? ' open' : '')}>
      <button className="daily-head" onClick={onOpen} aria-expanded={open}>
        <em>{idx + 1}</em>
        <span><small>{KIND[it.kind][lang]}</small><b>{tx(q.ar, q.en)}</b></span>
        {s.revealed ? <Icon name="check" /> : s.theirs && !s.mine ? <i className="nudge" /> : null}
      </button>
      {open && (
        <div className="daily-body">
          {!s.revealed && <StatusLine s={s} roundId={id} />}
          {(!s.mine || editing) && !s.revealed && (
            <AnswerInput key={id + editing} kind={kind} options={q.options} draftKey={id} roundId={id} initial={editing ? s.myAns : null}
              onSubmit={async c => { try { await answer(id, c); setEditing(false); } catch (e) { showToast(t('errGeneric')); throw e; } }} />
          )}
          {s.mine && !s.revealed && !editing && (
            <div className="mine-pending"><AnswerCard player={me} content={s.myAns} options={q.options} mine />
              <button className="link" onClick={() => setEditing(true)}><Icon name="edit" size={16} /> {t('edit')}</button></div>
          )}
          {s.revealed && (
            <>
              <div className="cards2">
                <AnswerCard player={me} content={s.myAns} options={q.options} mine />
                <AnswerCard player={partner} content={s.theirAns} options={q.options} />
              </div>
              <Followups roundId={id} topic={q.topic} seed={id} />
              {onNext && <button className="btn ghost" onClick={onNext}>{t('next')} →</button>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Calendar() {
  const { items, me, partner, t, lang } = useWorld();
  const days = useMemo(() => {
    const out = [];
    for (let i = 34; i >= 0; i--) out.push(todayStr(new Date(Date.now() - i * 864e5)));
    return out;
  }, []);
  const by = {};
  for (const i of items) if (i.kind === 'daily') (by[i.ref] ||= new Set()).add(i.author);
  return (
    <section className="calendar">
      <h3>{t('calendar')}</h3>
      <div className="cal-grid">
        {days.map(d => {
          const s = by[d]; const both = s && s.has(me) && s.has(partner);
          return (
            <span key={d} className={'cal-day ' + (both ? 'both' : s ? 'half' : '') + (d === todayStr() ? ' today' : '')} title={d}>
              {both ? <Icon name="heart" fill size={14} /> : +d.slice(8)}
            </span>
          );
        })}
      </div>
      <p className="muted small">{t('noPressure')}</p>
    </section>
  );
}

export default function Daily() {
  const { t, items, me, addItem } = useWorld();
  const day = todayStr();
  const set = useMemo(() => dailySet(day), [day]);
  const ids = set.map((_, i) => `daily:${day}:${i}`);
  const data = useRounds(ids);
  const { partner } = useWorld();
  const doneCount = ids.filter(id => stepInfo(data, id, me, partner).revealed).length;
  const firstOpen = ids.findIndex(id => !stepInfo(data, id, me, partner).revealed);
  const [open, setOpen] = useState(null);
  const loaded = ids.every(id => data[id]);
  useEffect(() => { if (open === null && loaded) setOpen(firstOpen < 0 ? -1 : firstOpen); }, [loaded]);
  const current = open;
  useEffect(() => {
    if (doneCount === 5 && !items.some(i => i.kind === 'daily' && i.ref === day && i.author === me)) addItem('daily', { done: true }, day).catch(() => {});
  }, [doneCount]);
  return (
    <main className="page daily">
      <TopBar title={t('daily')} right={<ChatButton />} />
      <div className="daily-progress"><b>{doneCount}/5</b><i><span style={{ width: doneCount * 20 + '%' }} /></i></div>
      {doneCount === 5 && <p className="celebrate-line">{t('dailyDoneMsg')}</p>}
      {set.map((it, i) => (
        <DailyItem key={ids[i]} it={it} idx={i} id={ids[i]} data={data} open={current === i} onOpen={() => setOpen(current === i ? -1 : i)} onNext={i < 4 ? () => setOpen(i + 1) : null} />
      ))}
      <Calendar />
    </main>
  );
}
