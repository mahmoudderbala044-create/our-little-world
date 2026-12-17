import React, { useState } from 'react';
import { api } from '../lib/backend';
import { PLAYERS } from '../lib/content';
import { STR } from '../lib/i18n';
import { useWorld } from '../store';
import { Avatar, Copy, Icon, useOnlineMap } from '../ui';

const errKey = m => (/room_full/.test(m) ? 'errFull' : /room_not_found/.test(m) ? 'errNotFound' : 'errGeneric');

function LangSwitch() {
  const { lang, setLang } = useWorld();
  return (
    <button className="lang-switch" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'English' : 'العربية'}</button>
  );
}

function Mark() {
  return (
    <div className="mark" aria-hidden="true">
      <span className="m1">م</span><span className="m2">م</span>
      <i><Icon name="heart" fill size={26} /></i>
    </div>
  );
}

export function Setup() {
  const { t } = useWorld();
  return (
    <main className="start">
      <Mark />
      <h1>{t('appName')}</h1>
      <div className="card"><h3>{t('setupTitle')}</h3><p>{t('setupBody')}</p></div>
    </main>
  );
}

export function BootError() {
  const { bootError, t } = useWorld();
  return (
    <main className="start">
      <Mark />
      <h1>{t('appName')}</h1>
      <div className="card"><p>{t('errGeneric')}</p><small className="muted ltr">{bootError}</small>
        <button className="btn" onClick={() => location.reload()}>↻</button></div>
    </main>
  );
}

export function Welcome() {
  const { t, lang, enter, bootError } = useWorld();
  const [mode, setMode] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(bootError ? t(errKey(bootError)) : '');
  const run = async fn => {
    setBusy(true); setErr('');
    try { enter(await fn()); } catch (e) { setErr(t(errKey(e.message))); } finally { setBusy(false); }
  };
  return (
    <main className="start">
      <LangSwitch />
      <Mark />
      <h1>{t('appName')} <Icon name="heart" fill size={28} style={{ color: 'var(--rose)', verticalAlign: '-4px' }} /></h1>
      <p className="tagline">{t('tagline')}</p>
      {!mode && (
        <div className="stack">
          <button className="btn big" onClick={() => setMode('create')}>{t('create')}</button>
          <button className="btn ghost big" onClick={() => setMode('join')}>{t('join')}</button>
        </div>
      )}
      {mode === 'create' && (
        <div className="card">
          <h3>{t('iAm')}</h3>
          <div className="who">
            {Object.keys(PLAYERS).map(p => (
              <button key={p} disabled={busy} className={'who-btn ' + p} onClick={() => run(() => api.createRoom(p))}>
                <span className={'avatar ' + p} style={{ width: 64, height: 64, fontSize: 28 }}><span>{PLAYERS[p][lang].slice(0, 1)}</span></span>
                <b>{PLAYERS[p][lang]}</b>
              </button>
            ))}
          </div>
          <button className="link" onClick={() => setMode(null)}>{t('back')}</button>
        </div>
      )}
      {mode === 'join' && (
        <form className="card" onSubmit={e => { e.preventDefault(); if (code.trim().length >= 6) run(() => api.joinRoom(code)); }}>
          <h3>{t('joinTitle')}</h3>
          <label className="field">
            <span>{t('codeLabel')}</span>
            <input id="join-code" className="code-input" value={code} maxLength={8} autoCapitalize="characters" autoComplete="off" dir="ltr"
              onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="ABCD2345" />
          </label>
          <button className="btn" disabled={busy || code.length < 6}>{t('enter')}</button>
          <button type="button" className="link" onClick={() => setMode(null)}>{t('back')}</button>
        </form>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </main>
  );
}

export function Waiting() {
  const { t, session, me, partner, members, go, markEntered } = useWorld();
  const on = useOnlineMap();
  const link = `${location.origin}${location.pathname}?join=${session.code}`;
  const both = members.length >= 2;
  const share = async () => {
    try { await navigator.share({ title: STR.ar.appName, text: t('waitingSub'), url: link }); } catch { /* cancelled */ }
  };
  return (
    <main className="start waiting">
      <LangSwitch />
      <div className="pair">
        <Avatar player={me} on size={72} />
        <div className={'pair-heart ' + (both ? 'beat' : '')}><Icon name="heart" fill size={30} /></div>
        <Avatar player={partner} on={both ? on[partner] : false} size={72} />
      </div>
      {both ? (
        <>
          <h1>{t('bothHere')}</h1>
          <button className="btn big" onClick={() => { markEntered(); go('home'); }}>{t('enterWorld')}</button>
        </>
      ) : (
        <>
          <h1>{t('waitingTitle')}</h1>
          <p className="tagline">{t('waitingSub')}</p>
          <div className="card invite">
            <div className="code-show"><small>{t('code')}</small><b dir="ltr">{session.code}</b></div>
            <div className="link-box" dir="ltr">{link}</div>
            <div className="row">
              <Copy text={link} />
              {navigator.share && <button className="btn ghost" onClick={share}><Icon name="share" size={18} /> {t('share')}</button>}
            </div>
          </div>
          <p className="muted small">{t('remind')}</p>
          <div className="loader" aria-hidden="true"><i /><i /><i /></div>
        </>
      )}
    </main>
  );
}
