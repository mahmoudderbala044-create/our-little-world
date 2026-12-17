import React, { useState } from 'react';
import { todayStr } from '../lib/content';
import { useWorld } from '../store';
import { Icon, Modal, TopBar } from '../ui';

function TimelineForm({ entry, onClose }) {
  const { t, addItem, updateItem } = useWorld();
  const [date, setDate] = useState(entry?.data.date || todayStr());
  const [title, setTitle] = useState(entry?.data.title || '');
  const [text, setText] = useState(entry?.data.text || '');
  return (
    <Modal open onClose={onClose} title={entry ? t('edit') : t('timelineAdd')}>
      <label className="field"><span>{t('date')}</span><input id="tl-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label className="field"><span>{t('title')}</span><input id="tl-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} /></label>
      <label className="field"><span>{t('details')}</span><textarea id="tl-text" rows={4} value={text} onChange={e => setText(e.target.value)} maxLength={4000} /></label>
      <button className="btn" disabled={!title.trim() || !date} onClick={async () => {
        const data = { ...(entry?.data || {}), date, title: title.trim(), text: text.trim() };
        entry ? await updateItem(entry.id, data) : await addItem('timeline', data);
        onClose();
      }}>{t('save')}</button>
    </Modal>
  );
}

export default function Timeline() {
  const { t, items, me, name, deleteItem } = useWorld();
  const [form, setForm] = useState(null);
  const list = items.filter(i => i.kind === 'timeline').sort((a, b) => (a.data.date < b.data.date ? 1 : -1));
  return (
    <main className="page">
      <TopBar title={t('timeline')} back={null} right={<button className="icon-btn" aria-label={t('add')} onClick={() => setForm({})}><Icon name="plus" /></button>} />
      {list.length === 0 && <div className="empty"><Icon name="timeline" size={40} /><p>{t('timelineAdd')}</p></div>}
      <ol className="timeline">
        {list.map(e => (
          <li key={e.id} className={e.author}>
            <time>{new Date(e.data.date + 'T12:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</time>
            <h4>{e.data.title}</h4>
            {e.data.text && <p>{e.data.text}</p>}
            <small className="muted">{name(e.author)}</small>
            {e.author === me && (
              <div className="entry-tools">
                <button className="icon-btn" aria-label={t('edit')} onClick={() => setForm(e)}><Icon name="edit" size={18} /></button>
                <button className="icon-btn" aria-label={t('del')} onClick={() => deleteItem(e.id)}><Icon name="trash" size={18} /></button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {form && <TimelineForm entry={form.id ? form : null} onClose={() => setForm(null)} />}
    </main>
  );
}

export function Dreams() {
  const { t, items, me, name, addItem, updateItem, deleteItem } = useWorld();
  const [title, setTitle] = useState('');
  const list = items.filter(i => i.kind === 'dream').sort((a, b) => (a.data.done === b.data.done ? (a.created_at < b.created_at ? 1 : -1) : a.data.done ? 1 : -1));
  return (
    <main className="page">
      <TopBar title={t('dreams') + ' 🌙'} />
      <form className="own-q big" onSubmit={async e => { e.preventDefault(); if (!title.trim()) return; await addItem('dream', { title: title.trim(), done: false }); setTitle(''); }}>
        <input id="dream-title" value={title} onChange={e => setTitle(e.target.value)} placeholder={t('dreamAdd')} maxLength={300} />
        <button className="icon-btn" aria-label={t('add')}><Icon name="plus" /></button>
      </form>
      {list.length === 0 && <div className="empty"><Icon name="dream" size={40} /><p>{t('dreamAdd')}</p></div>}
      <ul className="dreams">
        {list.map(d => (
          <li key={d.id} className={d.data.done ? 'done' : ''}>
            <button className="tick" aria-pressed={!!d.data.done} onClick={() => updateItem(d.id, { ...d.data, done: !d.data.done })}>
              {d.data.done && <Icon name="check" size={18} />}
            </button>
            <div><b>{d.data.title}</b>{d.data.note && <small>{d.data.note}</small>}<em>{name(d.author)}</em></div>
            {d.author === me && <button className="icon-btn" aria-label={t('del')} onClick={() => deleteItem(d.id)}><Icon name="trash" size={18} /></button>}
          </li>
        ))}
      </ul>
    </main>
  );
}
