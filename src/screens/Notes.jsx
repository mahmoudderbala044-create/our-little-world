import React, { useState } from 'react';
import { EXTRAS } from '../lib/content';
import { useWorld } from '../store';
import { Envelope, Icon, Modal, TopBar } from '../ui';

export default function Notes() {
  const { t, tx, ctx, items, me, partner, name, addItem, subject, deleteItem, showToast } = useWorld();
  const [tab, setTab] = useState('inbox');
  const [text, setText] = useState('');
  const [ow, setOw] = useState(null);
  const [reading, setReading] = useState(null);
  const notes = items.filter(i => i.kind === 'note');
  const inbox = notes.filter(n => n.data.to === me);
  const sent = notes.filter(n => n.author === me);
  const rctx = { g: ctx.pg, pg: ctx.g, P: ctx.P, Pen: ctx.Pen }; // written FOR the partner
  const send = async (body, type = 'note', owIdx = null) => {
    await addItem('note', { to: partner, text: body, type, ow: owIdx });
    showToast(t('saved'));
  };
  return (
    <main className="page notes">
      <TopBar title={t('notes') + ' 💌'} back={null} />
      <div className="tabs">
        {['inbox', 'sent', 'compose'].map(k => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {k === 'compose' ? t('noteTo') : t(k)}{k === 'inbox' && inbox.some(n => !n.data.opened_at) ? ' •' : ''}
          </button>
        ))}
      </div>

      {tab === 'inbox' && (
        <div className="note-grid">
          {inbox.length === 0 && <div className="empty"><Icon name="notes" size={40} /><p>{t('notOpened')}</p></div>}
          {inbox.map(n => (
            <button key={n.id} className={'note-tile ' + (n.data.opened_at ? 'opened' : 'sealed')} onClick={() => setReading(n)}>
              <span className="seal"><Icon name="heart" fill size={18} /></span>
              <b>{n.data.ow != null ? tx(EXTRAS.openWhen[n.data.ow][0], EXTRAS.openWhen[n.data.ow][1]) : n.data.type === 'compliment' ? t('complimentFrom') : t('envelopeFrom', { name: name(n.author) })}</b>
              <small>{n.data.opened_at ? t('opened') : t('notOpened')} · {new Date(n.created_at).toLocaleDateString()}</small>
            </button>
          ))}
        </div>
      )}

      {tab === 'sent' && (
        <div className="sent-list">
          {sent.map(n => (
            <article key={n.id} className="entry">
              <header><small>{n.data.ow != null ? tx(EXTRAS.openWhen[n.data.ow][0], EXTRAS.openWhen[n.data.ow][1], rctx) : t('noteTo')}</small>
                <time>{n.data.opened_at ? '✓ ' + t('opened') : t('notOpened')}</time></header>
              <p>{n.data.text}</p>
              <div className="entry-tools"><button className="icon-btn" aria-label={t('del')} onClick={() => deleteItem(n.id)}><Icon name="trash" size={18} /></button></div>
            </article>
          ))}
        </div>
      )}

      {tab === 'compose' && (
        <section className="compose">
          <h3>{t('sendCompliment')}</h3>
          <div className="sugg">
            {EXTRAS.compliments.map((c, i) => {
              const txt = tx(c[0], c[1], rctx);
              return <button key={i} className="sugg-btn" onClick={() => send(txt, 'compliment')}>{txt}</button>;
            })}
          </div>
          <h3>{t('noteTo')}</h3>
          <textarea id="note-text" className="letter-pad" rows={7} value={text} onChange={e => setText(e.target.value)} placeholder={t('write')} maxLength={4000} />
          <p className="muted small">{t('openWhen')}</p>
          <div className="sugg">
            <button className={'sugg-btn ' + (ow === null ? 'on' : '')} onClick={() => setOw(null)}>{t('now')}</button>
            {EXTRAS.openWhen.map((o, i) => (
              <button key={i} className={'sugg-btn ' + (ow === i ? 'on' : '')} onClick={() => setOw(i)}>{tx(o[0], o[1], rctx)}</button>
            ))}
          </div>
          <button className="btn" disabled={!text.trim()} onClick={async () => { await send(text.trim(), 'note', ow); setText(''); setOw(null); setTab('sent'); }}>
            <Icon name="send" size={18} /> {t('send')}
          </button>
        </section>
      )}

      <Modal open={!!reading} onClose={() => setReading(null)} title={reading ? t('envelopeFrom', { name: name(reading.author) }) : ''}>
        {reading && (
          <Envelope key={reading.id} openInit={!!reading.data.opened_at}
            onOpen={() => !reading.data.opened_at && subject(reading.id, 'open').catch(() => {})}>
            <p className="letter-text">{reading.data.text}</p>
          </Envelope>
        )}
      </Modal>
    </main>
  );
}
