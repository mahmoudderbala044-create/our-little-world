import React, { useMemo, useState } from 'react';
import { LOVE_LANGS, allQuestions, gameById, levelNames, uid } from '../lib/content';
import { useWorld } from '../store';
import { Icon, Modal, TopBar } from '../ui';

const CODES = ['w', 't', 's', 'g', 'a'];
const needsOptions = g => g === 'g3' || g === 'g6';

// add or edit a question; saved as a new record so either player can change any question
export function QuestionEditor({ game, q, onClose, onSaved }) {
  const { t, tx, lang, addItem, showToast } = useWorld();
  const names = levelNames(game, lang);
  const [level, setLevel] = useState(q?.level || 1);
  const [ar, setAr] = useState(q ? tx(q.ar, q.ar) : '');
  const [en, setEn] = useState(q?.en && q.en !== q.ar ? tx(q.en, q.en) : '');
  const [dir, setDir] = useState(q?.dir || 'r');
  const initOpts = () => {
    if (game === 'g6') return CODES.map(c => { const o = q?.options?.find(x => x[2] === c); return o ? tx(o[0], o[0]) : ''; });
    return (q?.options || []).map(o => tx(o[0], o[0])).concat(['', '', '', '']).slice(0, 4);
  };
  const [opts, setOpts] = useState(initOpts);
  const [busy, setBusy] = useState(false);
  const optList = game === 'g6'
    ? CODES.map((c, i) => [opts[i].trim(), opts[i].trim(), c]).filter(o => o[0])
    : opts.map(o => o.trim()).filter(Boolean).map(o => [o, o]);
  const valid = ar.trim() && (!needsOptions(game) || optList.length >= 2) && (game !== 'g6' || optList.length === 5);
  const save = async () => {
    setBusy(true);
    try {
      const key = q?.key || 'c-' + uid();
      const data = { type: 'qedit', game, key, level, ar: ar.trim(), en: en.trim() || ar.trim() };
      if (optList.length) data.options = optList;
      if (game === 'g6') data.dir = dir;
      await addItem('msg', data, 'qedit');
      showToast(t('saved'));
      onSaved?.(key); onClose();
    } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={q ? t('qEdit') : t('qAdd')}>
      <label className="field"><span>{t('qTextAr')}</span>
        <textarea id="qe-ar" rows={3} value={ar} onChange={e => setAr(e.target.value)} maxLength={500} /></label>
      <label className="field"><span>{t('qTextEn')}</span>
        <textarea id="qe-en" rows={2} value={en} onChange={e => setEn(e.target.value)} maxLength={500} dir="ltr" /></label>
      <label className="field"><span>{t('level')}</span>
        <select value={level} onChange={e => setLevel(+e.target.value)}>
          {names.map((n, i) => <option key={i} value={i + 1}>{i + 1} · {n}</option>)}
        </select></label>
      {game === 'g6' && (
        <div className="seg">
          <button type="button" className={dir === 'r' ? 'on' : ''} onClick={() => setDir('r')}>{t('llReceive')}</button>
          <button type="button" className={dir === 'e' ? 'on' : ''} onClick={() => setDir('e')}>{t('llExpress')}</button>
        </div>
      )}
      {(needsOptions(game) || game === 'g2') && (
        <div className="field"><span>{game === 'g2' ? t('qOptsOptional') : t('qOpts')}</span>
          {(game === 'g6' ? CODES : [0, 1, 2, 3]).map((c, i) => (
            <input key={i} id={'qe-o' + i} value={opts[i]} maxLength={200}
              placeholder={game === 'g6' ? LOVE_LANGS[c][lang] : `${i + 1}`}
              onChange={e => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} />
          ))}
        </div>
      )}
      <button className="btn" disabled={!valid || busy} onClick={save}>{t('save')}</button>
    </Modal>
  );
}

export function useDeleteQuestion() {
  const { addItem, showToast, t } = useWorld();
  return async (game, q) => {
    await addItem('msg', { type: 'qedit', game, key: q.key, deleted: true }, 'qedit');
    showToast(t('qDeleted'));
  };
}

export default function Bank({ game }) {
  const { t, tx, lang, items, name } = useWorld();
  const g = gameById(game);
  const [level, setLevel] = useState(0);
  const [search, setSearch] = useState('');
  const [edit, setEdit] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const del = useDeleteQuestion();
  const list = useMemo(() => allQuestions(game), [game, items]);
  const editor = useMemo(() => {
    const m = {};
    items.filter(i => i.kind === 'msg' && i.ref === 'qedit' && i.data.game === game).forEach(i => { if (!m[i.data.key] || m[i.data.key].created_at < i.created_at) m[i.data.key] = i; });
    return m;
  }, [items, game]);
  if (!g) return null;
  const names = levelNames(game, lang);
  const shown = list.filter(q => (!level || q.level === level) && (!search || tx(q.ar, q.en).includes(search)));
  return (
    <main className="page bank">
      <TopBar title={t('allQuestions')} back={'game-' + game} right={<button className="icon-btn" aria-label={t('qAdd')} onClick={() => setEdit({})}><Icon name="plus" /></button>} />
      <p className="muted center">{g[lang]} · {list.length} {t('questions')}</p>
      <input id="bank-search" className="bank-search" value={search} onChange={e => setSearch(e.target.value)} placeholder={t('search')} />
      <div className="tabs scroll">
        <button className={!level ? 'on' : ''} onClick={() => setLevel(0)}>✦</button>
        {names.map((n, i) => <button key={i} className={level === i + 1 ? 'on' : ''} onClick={() => setLevel(i + 1)}>{i + 1} · {n}</button>)}
      </div>
      <button className="btn ghost big" onClick={() => setEdit({})}><Icon name="plus" size={18} /> {t('qAdd')}</button>
      <ul className="bank-list">
        {shown.map(q => {
          const by = editor[q.key];
          return (
            <li key={q.key}>
              <div>
                <small>{q.level} · {names[q.level - 1]}{q.custom ? ' · ' + t('qMine') : q.edited ? ' · ' + t('qEdited') : ''}{by ? ' · ' + name(by.author) : ''}</small>
                <p>{tx(q.ar, q.en)}</p>
                {q.options && <small className="muted">{q.options.map(o => tx(o[0], o[1])).join(' · ')}</small>}
              </div>
              <div className="bank-tools">
                <button className="icon-btn" aria-label={t('edit')} onClick={() => setEdit(q)}><Icon name="edit" size={18} /></button>
                <button className="icon-btn" aria-label={t('del')} onClick={() => setConfirm(q)}><Icon name="trash" size={18} /></button>
              </div>
            </li>
          );
        })}
      </ul>
      {edit && <QuestionEditor game={game} q={edit.key ? edit : null} onClose={() => setEdit(null)} />}
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={t('qDelete')}>
        {confirm && <p>{tx(confirm.ar, confirm.en)}</p>}
        <div className="row">
          <button className="btn danger" onClick={async () => { await del(game, confirm); setConfirm(null); }}>{t('yesDelete')}</button>
          <button className="btn ghost" onClick={() => setConfirm(null)}>{t('cancel')}</button>
        </div>
      </Modal>
    </main>
  );
}
