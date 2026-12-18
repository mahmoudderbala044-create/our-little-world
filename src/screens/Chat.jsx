import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useWorld } from '../store';
import { gameById } from '../lib/content';
import { Icon, Modal, TopBar } from '../ui';

const QUICK = ['❤️', '🥰', '😂', '🤗', '🌷', '✨'];

export function useChatInfo() {
  const { items, me, partner } = useWorld();
  return useMemo(() => {
    const msgs = items.filter(i => i.kind === 'msg' && i.ref === 'chat' && i.data.type === 'chat')
      .sort((a, b) => (a.created_at > b.created_at ? 1 : -1));
    const readOf = p => items.find(i => i.kind === 'msg' && i.ref === 'chat-read' && i.author === p);
    const myRead = readOf(me), theirRead = readOf(partner);
    const unread = msgs.filter(m => m.author === partner && (!myRead || m.created_at > myRead.data.at)).length;
    return { msgs, myRead, theirRead, unread };
  }, [items, me, partner]);
}

export default function Chat({ embedded = false }) {
  const { t, me, partner, name, addItem, updateItem, deleteItem, signal, typing, lang, rs, go } = useWorld();
  const { msgs, myRead, theirRead } = useChatInfo();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const lastSig = useRef(0);
  const isTyping = typing && typing.round === 'chat' && typing.until > Date.now();
  const [, force] = useState(0);
  useEffect(() => { if (isTyping) { const id = setTimeout(() => force(x => x + 1), 4600); return () => clearTimeout(id); } }, [typing]);

  // scroll to newest and mark as read
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    const last = msgs[msgs.length - 1];
    if (!last) return;
    const at = last.created_at;
    if (myRead && myRead.data.at >= at) return;
    (myRead ? updateItem(myRead.id, { at }) : addItem('msg', { type: 'read', at }, 'chat-read')).catch(() => {});
  }, [msgs.length]);

  const send = async body => {
    const v = (body ?? text).trim();
    if (!v || busy) return;
    setBusy(true);
    try { await addItem('msg', { type: 'chat', text: v }, 'chat'); if (body == null) setText(''); }
    finally { setBusy(false); }
  };
  const fmtDay = d => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtTime = d => new Date(d).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en', { hour: 'numeric', minute: '2-digit' });
  const myLast = [...msgs].reverse().find(m => m.author === me);
  const seen = myLast && theirRead && theirRead.data.at >= myLast.created_at;

  const r = rs.state?.round;
  const active = !embedded && r && Date.now() - (r.at || 0) < 3 * 3600e3 ? gameById(r.game) : null;
  let lastDay = '';
  const Wrap = embedded ? 'div' : 'main';
  return (
    <Wrap className={embedded ? 'chat embedded' : 'page chat'}>
      {!embedded && <TopBar title={t('chat') + ' 💬'} back={null} />}
      {active && (
        <button className="back-to-game" onClick={() => go('game', active.id)}>
          <Icon name={active.id} size={18} /> {t('backToGame', { game: active[lang] })}
        </button>
      )}
      <div className="chat-list">
        {msgs.length === 0 && <div className="empty"><Icon name="chat" size={40} /><p>{t('chatEmpty')}</p></div>}
        {msgs.map(m => {
          const day = new Date(m.created_at).toDateString();
          const sep = day !== lastDay; lastDay = day;
          const mine = m.author === me;
          const emojiOnly = /^\p{Extended_Pictographic}{1,3}$/u.test(m.data.text.replace(/\s|\uFE0F/g, ''));
          return (
            <React.Fragment key={m.id}>
              {sep && <div className="chat-day">{fmtDay(m.created_at)}</div>}
              <div className={'chat-row ' + (mine ? 'mine' : 'theirs')}>
                <div className={'chat-bubble ' + m.author + (emojiOnly ? ' big' : '')}>
                  <p>{m.data.text}</p>
                  <time>{fmtTime(m.created_at)}{mine && m === myLast && seen ? ' · ' + t('seen') : ''}</time>
                </div>
                {mine && <button className="chat-del" aria-label={t('del')} onClick={() => deleteItem(m.id)}><Icon name="trash" size={14} /></button>}
              </div>
            </React.Fragment>
          );
        })}
        {isTyping && <div className="chat-row theirs"><div className={'chat-bubble typing ' + partner}><span /><span /><span /></div></div>}
        <div ref={endRef} />
      </div>
      <div className="chat-compose">
        <div className="chat-quick">
          {QUICK.map(e => <button key={e} onClick={() => send(e)} aria-label={e}>{e}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); send(); }}>
          <textarea id="chat-input" rows={1} value={text} placeholder={t('chatPlaceholder', { name: name(partner) })} maxLength={2000}
            onChange={e => {
              setText(e.target.value);
              if (Date.now() - lastSig.current > 2200) { lastSig.current = Date.now(); signal({ t: 'typing', round: 'chat' }); }
            }}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
          <button className="chat-send" disabled={!text.trim() || busy} aria-label={t('send')}><Icon name="send" size={20} /></button>
        </form>
      </div>
    </Wrap>
  );
}

// chat on top of any screen (used inside the games), closing it returns to the same spot
export function ChatButton() {
  const { t, nav } = useWorld();
  const { unread } = useChatInfo();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [nav.name, nav.arg]);
  useEffect(() => { document.body.dataset.chatOpen = open ? '1' : ''; }, [open]);
  return (
    <>
      <button className="icon-btn chat-open" aria-label={t('chat')} title={t('chat')} onClick={() => setOpen(true)}>
        <Icon name="chat" />{unread > 0 && !open && <em className="badge">{unread > 9 ? '9+' : unread}</em>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('chat') + ' 💬'} className="chat-sheet">
        <Chat embedded />
      </Modal>
    </>
  );
}
