import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { PLAYERS } from './lib/content';
import { isPlaying, startMusic, stopMusic } from './lib/music';
import { useWorld } from './store';

const P = {
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z',
  g1: 'M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20zM9 11.5c.6-1 1.5-1.4 2.5-1.2',
  g2: 'M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15 15l5 5M8.5 9.5c.5-1 1.3-1.5 2.3-1.6',
  g3: 'M8 15s-4.5-2.8-4.5-6.1A2.6 2.6 0 0 1 8 7.4a2.6 2.6 0 0 1 4.5 1.5C12.5 12.2 8 15 8 15zM16 20s-4.5-2.8-4.5-6.1a2.6 2.6 0 0 1 4.5-1.5 2.6 2.6 0 0 1 4.5 1.5c0 3.3-4.5 6.1-4.5 6.1z',
  g4: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13',
  g5: 'M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1zM17 4l.6 1.4L19 6l-1.4.6L17 8l-.6-1.4L15 6l1.4-.6z',
  g6: 'M3.5 7h17v11h-17zM3.5 7.5 12 13l8.5-5.5M12 17.2s-2.3-1.4-2.3-3a1.3 1.3 0 0 1 2.3-.8 1.3 1.3 0 0 1 2.3.8c0 1.6-2.3 3-2.3 3z',
  g7: 'M12 21c-3.9 0-6-2.8-6-5.8 0-3.9 3.6-5.6 3.8-9.7 2 1.6 3 3.3 3 5 1-.8 1.7-2 1.8-3.6 2 1.8 3.4 4.6 3.4 8.1 0 3.4-2.1 6-6 6z',
  g8: 'M4 8h3l1.6-2.5h6.8L17 8h3v11H4zM12 10a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
  g9: 'M8.5 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM16 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 19.5c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5M14.5 14.2c3-.2 6.5 1.3 6.5 5.3',
  g10: 'M12 21v-8M12 13c-3.2 0-5.2-2.3-5.2-6.2L9.5 9 12 4.8 14.5 9l2.7-2.2c0 3.9-2 6.2-5.2 6.2zM12 17.5c-1.8-1.8-4.4-2-6-1M12 18.5c1.8-1.8 4.4-2 6-1',
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  journal: 'M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v15H7a2 2 0 0 1-2-2V4.5zM5 18a2 2 0 0 1 2-2h11.5M9 8h6M9 11h4',
  notes: 'M3.5 6.5h17v11h-17zM3.5 7 12 12.5 20.5 7',
  timeline: 'M12 3v18M12 6.5a1.6 1.6 0 1 1 0 .1zM12 12a1.6 1.6 0 1 1 0 .1zM12 17.5a1.6 1.6 0 1 1 0 .1zM14.5 6.5H19M5 12h4.5M14.5 17.5H19',
  settings: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 2.8l1.6 2.6 3-.6.6 3 2.6 1.6-1.4 2.6 1.4 2.6-2.6 1.6-.6 3-3-.6-1.6 2.6-1.6-2.6-3 .6-.6-3-2.6-1.6 1.4-2.6L3.2 9.4l2.6-1.6.6-3 3 .6z',
  gift: 'M4 10.5h16V20H4zM3 7h18v3.5H3zM12 7v13M12 7c-1.6-3.2-5.5-3.6-5.5-1.5C6.5 7 9.5 7 12 7c2.5 0 5.5 0 5.5-1.5 0-2.1-3.9-1.7-5.5 1.5z',
  sun: 'M12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  back: 'M15 5l-7 7 7 7',
  send: 'M4 12 20 4l-4 16-4.5-6.5zM11.5 13.5 20 4',
  check: 'M5 12.5 10 17.5 19.5 7',
  close: 'M6 6l12 12M18 6 6 18',
  copy: 'M8 8h11v12H8zM5 16V4h11',
  share: 'M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v7h14v-7',
  plus: 'M12 5v14M5 12h14',
  trash: 'M5 7h14M10 7V4.5h4V7M6.5 7l1 13h9l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  dream: 'M5 18c0-4 3-7 7-7s7 3 7 7M12 3v3M5.5 6.5l2 2M18.5 6.5l-2 2M3 18h18',
  chat: 'M4 5h16v11H9l-5 4z',
};

export function Icon({ name, size = 22, fill = false, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
      <path d={P[name] || P.heart} />
    </svg>
  );
}

export function Avatar({ player, on, size = 44, label = true }) {
  const { name } = useWorld();
  const p = PLAYERS[player];
  return (
    <div className="avatar-wrap">
      <div className={'avatar ' + player} style={{ width: size, height: size, fontSize: size * 0.42 }}>
        <span>{name(player).slice(0, 1)}</span>
        {on !== undefined && <i className={'dot ' + (on ? 'on' : 'off')} aria-label={on ? 'online' : 'offline'} />}
      </div>
      {label && <small>{name(player)}</small>}
    </div>
  );
}

export function FloatingBits() {
  const { motion } = useWorld();
  const bits = useMemo(() => Array.from({ length: 16 }, (_, i) => ({
    k: i, x: (i * 61) % 100, d: 14 + ((i * 7) % 12), delay: -((i * 3.7) % 20), s: 10 + ((i * 5) % 14),
    shape: ['heart', 'star', 'dot', 'heart'][i % 4],
  })), []);
  return (
    <div className={'bits ' + (motion ? 'move' : '')} aria-hidden="true">
      {bits.map(b => (
        <span key={b.k} style={{ left: b.x + '%', width: b.s, height: b.s, animationDuration: b.d + 's', animationDelay: b.delay + 's' }} className={b.shape}>
          {b.shape !== 'dot' && <svg viewBox="0 0 24 24"><path d={b.shape === 'heart' ? P.heart : P.star} fill="currentColor" /></svg>}
        </span>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, children, title, className = '' }) {
  useEffect(() => {
    if (!open) return;
    const k = e => e.key === 'Escape' && onClose?.();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className={'modal ' + className} role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="close"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function TopBar({ title, back = 'home', right }) {
  const { go, t } = useWorld();
  return (
    <header className="topbar">
      {back ? <button className="icon-btn flip" onClick={() => go(back)} aria-label={t('back')}><Icon name="back" /></button> : <span />}
      <h2>{title}</h2>
      <div className="topbar-right">{right}</div>
    </header>
  );
}

export function BottomNav() {
  const { nav, go, t, items, me, partner } = useWorld();
  const read = items.find(i => i.kind === 'msg' && i.ref === 'chat-read' && i.author === me);
  const unread = items.filter(i => i.kind === 'msg' && i.ref === 'chat' && i.author === partner && (!read || i.created_at > read.data.at)).length;
  const tabs = [['home', 'home'], ['chat', 'chat'], ['journal', 'journal'], ['notes', 'notes'], ['settings', 'settings']];
  return (
    <nav className="bottomnav">
      {tabs.map(([id, ic]) => (
        <button key={id} className={nav.name === id ? 'on' : ''} onClick={() => go(id)}>
          <span className="nav-ic"><Icon name={ic} size={21} />{id === 'chat' && unread > 0 && nav.name !== 'chat' && <em className="badge">{unread > 9 ? '9+' : unread}</em>}</span>
          <span>{t(id)}</span>
        </button>
      ))}
    </nav>
  );
}

export function Toast() {
  const { toast, setToast } = useWorld();
  if (!toast) return null;
  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.text}</span>
      {toast.action && <button onClick={() => { toast.action.run(); setToast(null); }}>{toast.action.label}</button>}
    </div>
  );
}

export function ConnBanner() {
  const { online, conn, t, phase } = useWorld();
  if (phase !== 'room') return null;
  if (!online) return <div className="conn off">{t('offlineBanner')}</div>;
  if (conn !== 'SUBSCRIBED' && conn !== 'CONNECTING') return <div className="conn">{t('reconnecting')}</div>;
  return null;
}

export function Envelope({ from, children, openInit = false, onOpen }) {
  const { t, name } = useWorld();
  const [open, setOpen] = useState(openInit);
  return (
    <div className={'envelope ' + (open ? 'open' : '')}>
      <div className="env-body">
        <div className="env-letter">{open && children}</div>
        <div className="env-front" />
        <div className="env-flap" />
        {!open && (
          <button className="env-btn" onClick={() => { setOpen(true); onOpen?.(); }}>
            <Icon name="heart" fill size={18} /> {t('openEnvelope')}
          </button>
        )}
      </div>
      {from && <small className="env-from">{t('envelopeFrom', { name: name(from) })}</small>}
    </div>
  );
}

export function Copy({ text, label }) {
  const { t } = useWorld();
  const [ok, setOk] = useState(false);
  return (
    <button className="btn ghost" onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch {
        const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch { /* ignore */ } ta.remove();
      }
      setOk(true); setTimeout(() => setOk(false), 1800);
    }}><Icon name={ok ? 'check' : 'copy'} size={18} /> {ok ? t('copied') : label || t('copyLink')}</button>
  );
}

export function useOnlineMap() {
  const { presence, me, partner } = useWorld();
  return { [me]: true, [partner]: !!presence[partner] };
}

// background music: starts on the first tap (browsers block autoplay), pauses when the app is hidden
export function MusicButton() {
  const { music, setMusic, t } = useWorld();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!music) { stopMusic(); setOn(false); return; }
    const go = () => { if (document.visibilityState === 'visible') startMusic().then(() => setOn(isPlaying())); };
    const first = () => { go(); removeEventListener('pointerdown', first); };
    addEventListener('pointerdown', first);
    const vis = () => (document.visibilityState === 'visible' ? go() : (stopMusic(), setOn(false)));
    document.addEventListener('visibilitychange', vis);
    go();
    return () => { removeEventListener('pointerdown', first); document.removeEventListener('visibilitychange', vis); };
  }, [music]);
  return (
    <button className={'music-btn ' + (music && on ? 'on' : '')} aria-pressed={music} aria-label={t('music')} title={t('music')}
      onClick={e => { e.stopPropagation(); setMusic(!music); }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z" />
        {!music && <path d="M3 3l18 18" />}
      </svg>
      {music && on && <span className="eq"><i /><i /><i /></span>}
    </button>
  );
}
