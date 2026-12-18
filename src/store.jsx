import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, configured, connect, ensureAuth, load, save } from './lib/backend';
import { BANK, PLAYERS, gameById, other, pickQuestion, setOverrides, tpl, uid } from './lib/content';
import { STR } from './lib/i18n';

const Ctx = createContext(null);
export const useWorld = () => useContext(Ctx);

const parseHash = () => {
  const h = location.hash.replace(/^#/, '') || 'home';
  const i = h.indexOf('-');
  return i > 0 ? { name: h.slice(0, i), arg: h.slice(i + 1) } : { name: h, arg: null };
};

function mergeItem(list, p) {
  if (p.eventType === 'DELETE') return list.filter(x => x.id !== p.old?.id);
  const row = p.new;
  const rest = list.filter(x => x.id !== row.id);
  return [row, ...rest].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}

export function WorldProvider({ children }) {
  const [lang, setLangS] = useState(load('lang', 'ar'));
  const [motion, setMotionS] = useState(load('motion', !matchMedia('(prefers-reduced-motion: reduce)').matches));
  const [music, setMusicS] = useState(load('music', true));
  const [phase, setPhase] = useState('loading');
  const [bootError, setBootError] = useState('');
  const [session, setSession] = useState(load('session', null));
  const [members, setMembers] = useState([]);
  const [presence, setPresence] = useState({});
  const [rs, setRs] = useState({ state: {}, version: 0 });
  const [items, setItems] = useState([]);
  const [conn, setConn] = useState('CONNECTING');
  const [online, setOnline] = useState(navigator.onLine);
  const [ansTick, setAnsTick] = useState(0);
  const [typing, setTyping] = useState(null);
  const [heartTick, setHeartTick] = useState(0);
  const [toast, setToast] = useState(null);
  const [nav, setNav] = useState(parseHash());
  const [enteredMap, setEnteredMap] = useState(load('entered', {}));
  const [rtKey, setRtKey] = useState(0);
  const chan = useRef(null);
  const navRef = useRef(nav);
  navRef.current = nav;
  const chatToast = useRef(null);
  const rsRef = useRef(rs);
  rsRef.current = rs;

  useMemo(() => {
    const o = {};
    items.filter(i => i.kind === 'msg' && i.ref === 'qedit').sort((a, b) => (a.created_at > b.created_at ? 1 : -1))
      .forEach(i => { (o[i.data.game] ||= {})[i.data.key] = i.data; });
    setOverrides(o);
  }, [items]);
  const me = session?.player || null;
  const partner = me ? other(me) : null;
  const room = session?.roomId;
  const entered = !!(room && enteredMap[room]);
  const markEntered = () => { const m = { ...enteredMap, [room]: true }; save('entered', m); setEnteredMap(m); };
  const name = (p, l = lang) => (p ? PLAYERS[p][l] : '');
  const ctx = useMemo(() => ({ g: me ? PLAYERS[me].g : 'm', pg: partner ? PLAYERS[partner].g : 'f', P: partner ? PLAYERS[partner].ar : '', Pen: partner ? PLAYERS[partner].en : '' }), [me]);

  const t = useCallback((key, vars = {}) => {
    let s = STR[lang][key] ?? STR.ar[key] ?? key;
    s = tpl(s, lang === 'ar' ? ctx : { ...ctx, P: ctx.Pen });
    return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : `{${k}}`));
  }, [lang, ctx]);
  const tx = useCallback((ar, en, c = ctx) => (lang === 'ar' ? tpl(ar, c) : tpl(en, { ...c, P: c.Pen })), [lang, ctx]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.motion = motion ? 'on' : 'off';
  }, [lang, motion]);
  const setLang = l => { setLangS(l); save('lang', l); };
  const setMotion = m => { setMotionS(m); save('motion', m); };
  const setMusic = m => { setMusicS(m); save('music', m); };

  const showToast = useCallback((text, action) => {
    setToast({ text, action, id: uid() });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), toast.action ? 9000 : 3200);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    const on = () => setNav(parseHash());
    addEventListener('hashchange', on);
    const up = () => setOnline(true), down = () => setOnline(false);
    addEventListener('online', up); addEventListener('offline', down);
    return () => { removeEventListener('hashchange', on); removeEventListener('online', up); removeEventListener('offline', down); };
  }, []);
  const go = (name, arg) => { location.hash = name + (arg ? '-' + arg : ''); };

  const enter = useCallback((r, prev) => {
    const s = { roomId: r.room_id, code: r.code, player: r.player, seatKey: r.seat_key || prev?.seatKey || null };
    save('session', s);
    setSession(s);
    setPhase('room');
  }, []);
  const leave = useCallback(() => { save('session', undefined); setSession(null); setPhase('welcome'); }, []);

  // ---------- boot ----------
  useEffect(() => {
    (async () => {
      if (!configured) return setPhase('setup');
      try {
        await ensureAuth();
        const url = new URL(location.href);
        const code = url.searchParams.get('join'), seat = url.searchParams.get('seat'), key = url.searchParams.get('key');
        if (code) {
          ['join', 'seat', 'key'].forEach(k => url.searchParams.delete(k));
          history.replaceState(null, '', url.pathname + url.search + location.hash);
        }
        const prev = load('session', null);
        if (code && seat && key) return enter(await api.reclaim(code, seat, key), { seatKey: key });
        if (code && (!prev || prev.code !== code.toUpperCase())) {
          try { return enter(await api.joinRoom(code)); } catch (e) { setBootError(e.message); return setPhase('welcome'); }
        }
        if (prev) {
          try { return enter(await api.joinRoom(prev.code), prev); }
          catch (e) {
            if (prev.seatKey) { try { return enter(await api.reclaim(prev.code, prev.player, prev.seatKey), prev); } catch { /* fall through */ } }
            save('session', undefined); setSession(null);
          }
        }
        setPhase('welcome');
      } catch (e) {
        setBootError(e.message || String(e));
        setPhase('error');
      }
    })();
  }, []);

  // ---------- live room ----------
  const refresh = useCallback(async () => {
    if (!room) return;
    const [s, m, it] = await Promise.all([api.getState(room), api.members(room), api.items(room)]);
    if (!s) { showToast('…'); leave(); return; }
    setRs(prev => (s.version >= prev.version ? s : prev));
    setMembers(m); setItems(it); setAnsTick(x => x + 1);
  }, [room]);

  useEffect(() => {
    if (phase !== 'room' || !room) return;
    let alive = true;
    const c = connect(room, me, {
      presence: st => alive && setPresence(Object.fromEntries(Object.entries(st).map(([k, arr]) => [k, arr[arr.length - 1]]))),
      signal: p => {
        if (p.t === 'typing') setTyping({ round: p.round, until: Date.now() + 4500 });
        if (p.t === 'answered') { setTyping(null); setAnsTick(x => x + 1); }
        if (p.t === 'heart') setHeartTick(x => x + 1);
        if (p.t === 'items') api.items(room).then(it => alive && setItems(it)).catch(() => {});
      },
      state: row => setRs(prev => (row.version >= prev.version ? row : prev)),
      item: p => { setItems(prev => mergeItem(prev, p)); chatToast.current?.(p); },
      answers: () => setAnsTick(x => x + 1),
      members: () => api.members(room).then(m => alive && setMembers(m)).catch(() => {}),
      status: s => alive && setConn(s),
      resync: () => refresh().catch(() => {}),
    });
    chan.current = c;
    refresh().catch(() => {});
    api.touch(room).catch(() => {});
    const iv = setInterval(() => { if (document.visibilityState === 'visible') api.touch(room).catch(() => {}); }, 60000);
    const poll = setInterval(() => { if (document.visibilityState === 'visible') refresh().catch(() => {}); }, 45000);
    const vis = () => document.visibilityState === 'visible' && refresh().catch(() => {});
    document.addEventListener('visibilitychange', vis);
    addEventListener('online', vis);
    return () => {
      alive = false; c.close(); chan.current = null;
      clearInterval(iv); clearInterval(poll);
      document.removeEventListener('visibilitychange', vis); removeEventListener('online', vis);
    };
  }, [phase, room, me, rtKey]);

  // if the live channel fails, poll quickly and rebuild it after a short pause
  useEffect(() => {
    if (phase !== 'room' || conn === 'SUBSCRIBED' || conn === 'CONNECTING') return;
    const fast = setInterval(() => refresh().catch(() => {}), 5000);
    const rebuild = setTimeout(() => setRtKey(k => k + 1), 8000);
    return () => { clearInterval(fast); clearTimeout(rebuild); };
  }, [conn, phase]);

  // tell me when my partner starts a round somewhere else
  const lastRound = useRef(undefined);
  useEffect(() => {
    if (!rs.room_id) return;
    const r = rs.state?.round, id = r?.id || '';
    if (lastRound.current === undefined) { lastRound.current = id; return; }
    if (id === lastRound.current) return;
    lastRound.current = id;
    if (!r || r.startedBy !== partner) return;
    if (!(nav.name === 'game' && nav.arg === r.game)) {
      const g = gameById(r.game);
      showToast(t('partnerPlaying', { game: g[lang] }), { label: t('joinRound'), run: () => go('game', r.game) });
    }
  }, [rs.state?.round?.id, rs.room_id]);

  chatToast.current = p => {
    const r = p.new;
    if (p.eventType !== 'INSERT' || !r || r.kind !== 'msg' || r.ref !== 'chat' || r.author !== partner || navRef.current.name === 'chat' || document.body.dataset.chatOpen === '1') return;
    showToast('💬 ' + name(partner) + ': ' + String(r.data.text).slice(0, 60), { label: t('openChat'), run: () => go('chat') });
  };

  useEffect(() => { if (heartTick) showToast('💗 ' + name(partner)); }, [heartTick]);

  // ---------- actions ----------
  const signal = p => chan.current?.send(p);

  const setRoomState = useCallback(async fn => {
    let cur = rsRef.current;
    for (let i = 0; i < 4; i++) {
      const next = fn(cur.state || {});
      if (!next) return null;
      const r = await api.setState(room, cur.version, next);
      cur = { state: r.state, version: r.version };
      setRs(prev => (r.version >= prev.version ? { ...prev, ...cur } : prev));
      if (r.ok) return r;
    }
    return null;
  }, [room]);

  const addItem = useCallback(async (kind, data, ref = null) => {
    const row = await api.addItem(room, kind, me, data, ref);
    setItems(prev => mergeItem(prev, { eventType: 'INSERT', new: row }));
    return row;
  }, [room, me]);
  const updateItem = useCallback(async (id, data) => {
    const row = await api.updateItem(id, data);
    setItems(prev => mergeItem(prev, { eventType: 'UPDATE', new: row }));
    return row;
  }, []);
  const deleteItem = useCallback(async id => {
    await api.deleteItem(id);
    setItems(prev => prev.filter(x => x.id !== id));
  }, []);
  const subject = useCallback(async (id, action) => {
    const row = await api.subject(id, action);
    setItems(prev => mergeItem(prev, { eventType: 'UPDATE', new: row }));
    signal({ t: 'items' });
  }, []);
  const answer = useCallback(async (roundId, content) => {
    await api.answer(room, roundId, me, content);
    signal({ t: 'answered', round: roundId });
    setAnsTick(x => x + 1);
  }, [room, me]);

  // start a new question in a game (guarded so two taps never start two rounds)
  const startRound = useCallback(async (gameId, level, opts = {}) => {
    const g = gameById(gameId);
    let made = null;
    await setRoomState(s => {
      if (opts.expect !== undefined && (s.round?.id || null) !== opts.expect) return null;
      const fresh = !s.round || Date.now() - (s.round.at || 0) > 3 * 3600e3;
      const played = fresh ? 0 : s.played?.[gameId] || 0;
      const used = s.used?.[gameId] || [];
      const qi = opts.qi ?? pickQuestion(gameId, level, used, played);
      const needsLead = ['guess', 'story', 'memory'].includes(g.mode);
      const prevLead = s.lead?.[gameId];
      const lead = needsLead ? opts.lead || (prevLead ? other(prevLead) : me) : null;
      const cap = Math.floor(BANK[gameId].length * 0.6);
      if (qi == null) return null;
      made = { id: uid(), game: gameId, qi, level, step: 0, lead, startedBy: me, at: Date.now(), seed: uid() };
      return {
        ...s, round: made,
        level: { ...(s.level || {}), [gameId]: level },
        used: { ...(s.used || {}), [gameId]: [...used.filter(x => x !== qi), qi].slice(-cap) },
        played: { ...(fresh ? {} : s.played || {}), [gameId]: played + 1 },
        lead: { ...(s.lead || {}), [gameId]: lead },
      };
    });
    if (made) addItem('round', { game: gameId, qi: made.qi, level }, made.id).catch(() => {});
    return made;
  }, [setRoomState, addItem, me]);

  const nextStep = useCallback(round => setRoomState(s =>
    s.round?.id === round.id && s.round.step === round.step ? { ...s, round: { ...s.round, step: round.step + 1 } } : null), [setRoomState]);

  const value = {
    lang, setLang, motion, setMotion, music, setMusic, phase, entered, markEntered, bootError, session, me, partner, room, name, ctx, t, tx,
    members, presence, rs, items, conn, online, ansTick, typing, toast, setToast, showToast, nav, go,
    enter, leave, refresh, signal, setRoomState, addItem, updateItem, deleteItem, subject, answer, startRound, nextStep,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// status + revealed answers for one or more rounds; re-checks on every realtime hint
export function useRounds(ids) {
  const { room, ansTick, me } = useWorld();
  const [data, setData] = useState({});
  const key = ids.join('|');
  useEffect(() => {
    if (!room || !ids.length) return;
    let dead = false;
    const run = async () => {
      const [st, an] = await Promise.all([api.roundStatus(room, ids), api.answers(room, ids)]);
      const d = {};
      for (const id of ids) d[id] = { status: [], ans: {} };
      for (const r of st) d[r.round_id]?.status.push(r.player);
      for (const a of an) if (d[a.round_id]) d[a.round_id].ans[a.player] = a.content;
      if (!dead) setData(d);
    };
    run().catch(() => {});
    const iv = setInterval(() => document.visibilityState === 'visible' && run().catch(() => {}), 6000);
    return () => { dead = true; clearInterval(iv); };
  }, [room, key, ansTick]);
  return data;
}

export function stepInfo(data, id, me, partner) {
  const d = data[id] || { status: [], ans: {} };
  const mine = d.status.includes(me), theirs = d.status.includes(partner);
  return { mine, theirs, revealed: mine && theirs && !!d.ans[partner], myAns: d.ans[me], theirAns: d.ans[partner], loaded: !!data[id] };
}
