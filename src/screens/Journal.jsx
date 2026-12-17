import React, { useState } from 'react';
import { JOURNAL_CATS } from '../lib/content';
import { useWorld } from '../store';
import { Icon, Modal, TopBar } from '../ui';

function Entry({ e, onEdit }) {
  const { me, partner, name, t, subject, deleteItem } = useWorld();
  const mine = e.author === me;
  const about = e.data.about === 'us' ? t('aboutUs') : e.data.about === me ? (mine ? t('aboutMe') : name(me)) : name(e.data.about);
  const pendingForMe = e.data.status === 'pending' && e.data.about === me && !mine;
  return (
    <article className={'entry ' + e.author + (e.data.status === 'pending' ? ' pending' : '') + (e.data.status === 'rejected' ? ' rejected' : '')}>
      <header>
        <span className={'chip ' + e.author}>{name(e.author)}</span>
        <small>→ {about}</small>
        <time>{new Date(e.created_at).toLocaleDateString()}</time>
      </header>
      <p>{e.data.text}</p>
      {pendingForMe && (
        <div className="consent">
          <small>{t('pending')}</small>
          <button className="chip-btn yes" onClick={() => subject(e.id, 'approve')}><Icon name="check" size={16} /> {t('approve')}</button>
          <button className="chip-btn" onClick={() => subject(e.id, 'reject')}>{t('decline')}</button>
        </div>
      )}
      {mine && e.data.status === 'pending' && <small className="muted">{t('awaitingConsent')}</small>}
      {mine && (
        <div className="entry-tools">
          <button className="icon-btn" aria-label={t('edit')} onClick={() => onEdit(e)}><Icon name="edit" size={18} /></button>
          <button className="icon-btn" aria-label={t('del')} onClick={() => deleteItem(e.id)}><Icon name="trash" size={18} /></button>
        </div>
      )}
    </article>
  );
}

export function EntryForm({ open, onClose, entry }) {
  const { t, lang, me, partner, name, addItem, updateItem } = useWorld();
  const [cat, setCat] = useState(entry?.data.cat || 'learned');
  const [about, setAbout] = useState(entry?.data.about || partner);
  const [text, setText] = useState(entry?.data.text || '');
  return (
    <Modal open={open} onClose={onClose} title={entry ? t('edit') : t('addDisc')}>
      <label className="field"><span>{t('category')}</span>
        <select value={cat} onChange={e => setCat(e.target.value)}>{JOURNAL_CATS.map(c => <option key={c.id} value={c.id}>{c[lang]}</option>)}</select>
      </label>
      <div className="seg">
        {[[partner, t('aboutYou')], ['us', t('aboutUs')], [me, t('aboutMe')]].map(([v, l]) => (
          <button key={v} type="button" className={about === v ? 'on' : ''} onClick={() => setAbout(v)}>{l}</button>
        ))}
      </div>
      <label className="field"><span>{t('details')}</span><textarea id="entry-text" rows={4} value={text} onChange={e => setText(e.target.value)} maxLength={3000} /></label>
      <button className="btn" disabled={!text.trim()} onClick={async () => {
        const status = about === partner ? (entry && entry.data.about === partner && entry.data.text === text.trim() ? entry.data.status : 'pending') : 'approved';
        const data = { ...(entry?.data || {}), cat, about, text: text.trim(), status };
        entry ? await updateItem(entry.id, data) : await addItem('journal', data);
        onClose();
      }}>{t('save')}</button>
    </Modal>
  );
}

export default function Journal() {
  const { t, lang, items, me } = useWorld();
  const [cat, setCat] = useState('all');
  const [form, setForm] = useState(null);
  const visible = items.filter(i => i.kind === 'journal' && (i.data.status === 'approved' || i.author === me || (i.data.status === 'pending' && i.data.about === me)));
  const pendingForMe = visible.filter(i => i.data.status === 'pending' && i.data.about === me && i.author !== me);
  const list = visible.filter(i => (cat === 'all' || i.data.cat === cat) && !pendingForMe.includes(i));
  return (
    <main className="page">
      <TopBar title={t('journal') + ' ❤️'} back={null} right={<button className="icon-btn" aria-label={t('add')} onClick={() => setForm({})}><Icon name="plus" /></button>} />
      {pendingForMe.length > 0 && (
        <section className="pending-box">
          <h3>{t('pending')}</h3>
          {pendingForMe.map(e => <Entry key={e.id} e={e} onEdit={() => {}} />)}
        </section>
      )}
      <div className="tabs scroll">
        <button className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>✦</button>
        {JOURNAL_CATS.map(c => <button key={c.id} className={cat === c.id ? 'on' : ''} onClick={() => setCat(c.id)}>{c[lang]}</button>)}
      </div>
      {list.length === 0 && <div className="empty"><Icon name="journal" size={40} /><p>{t('addDisc')}</p></div>}
      {list.map(e => <Entry key={e.id} e={e} onEdit={setForm} />)}
      {form && <EntryForm open onClose={() => setForm(null)} entry={form.id ? form : null} />}
    </main>
  );
}
