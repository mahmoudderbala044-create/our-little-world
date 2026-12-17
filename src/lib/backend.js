// Thin wrapper around Supabase: auth, database calls and the realtime channel.
import { createClient } from '@supabase/supabase-js';

const cfg = window.OLW_CONFIG || {};
export const configured = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);

// ?p=2 lets two people test on ONE computer (separate identity per tab profile)
const profile = new URLSearchParams(location.search).get('p') || '';
const authKey = 'olw-auth' + (profile ? '-' + profile : '');

export const sb = configured
  ? createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { storageKey: authKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 20 } },
    })
  : null;

const k = key => 'olw.' + (profile ? profile + '.' : '') + key;
export function load(key, fallback) {
  try { const v = localStorage.getItem(k(key)); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
}
export function save(key, value) {
  try { value === undefined ? localStorage.removeItem(k(key)) : localStorage.setItem(k(key), JSON.stringify(value)); } catch { /* private mode */ }
}

export async function ensureAuth() {
  const { data } = await sb.auth.getSession();
  if (data.session) return data.session.user;
  const { data: d, error } = await sb.auth.signInAnonymously();
  if (error) throw error;
  return d.user;
}

async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}
async function q(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data;
}

export const api = {
  createRoom: player => rpc('create_room', { p_player: player }),
  joinRoom: code => rpc('join_room', { p_code: code }),
  reclaim: (code, player, key) => rpc('reclaim_seat', { p_code: code, p_player: player, p_seat_key: key }),
  touch: room => rpc('touch', { p_room: room }),
  setState: (room, version, state) => rpc('set_state', { p_room: room, p_expected: version, p_state: state }),
  roundStatus: (room, ids) => rpc('round_status', { p_room: room, p_rounds: ids }),
  subject: (id, action) => rpc('subject_action', { p_id: id, p_action: action }),
  deleteRoom: room => rpc('delete_room', { p_room: room }),
  getState: room => q(sb.from('room_state').select('*').eq('room_id', room).maybeSingle()),
  members: room => q(sb.from('members').select('player,last_seen,joined_at').eq('room_id', room)),
  items: room => q(sb.from('items').select('*').eq('room_id', room).order('created_at', { ascending: false }).limit(3000)),
  answers: (room, ids) => q(sb.from('answers').select('round_id,player,content,created_at').eq('room_id', room).in('round_id', ids)),
  answer: (room, roundId, player, content) =>
    q(sb.from('answers').upsert({ room_id: room, round_id: roundId, player, content }, { onConflict: 'room_id,round_id,player' })),
  addItem: (room, kind, author, data, ref = null) =>
    q(sb.from('items').insert({ room_id: room, kind, author, data, ref }).select().single()),
  updateItem: (id, data) => q(sb.from('items').update({ data, updated_at: new Date().toISOString() }).eq('id', id).select().single()),
  deleteItem: id => q(sb.from('items').delete().eq('id', id)),
};

// One realtime channel per room: presence (who is online), broadcast signals
// (typing, hearts, "I answered") and database changes (RLS-protected).
export function connect(room, player, h) {
  const ch = sb.channel('room-' + room, { config: { presence: { key: player }, broadcast: { self: false } } });
  const tbl = (table, fn) => ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `room_id=eq.${room}` }, fn);
  ch.on('presence', { event: 'sync' }, () => h.presence(ch.presenceState()));
  ch.on('broadcast', { event: 'sig' }, ({ payload }) => h.signal(payload));
  tbl('room_state', p => p.new && h.state(p.new));
  tbl('items', p => h.item(p));
  tbl('answers', () => h.answers());
  tbl('members', () => h.members());
  let extra = {};
  ch.subscribe(async (status, err) => {
    if (status !== 'SUBSCRIBED') console.warn('[rt]', status, err?.message || '');
    h.status(status);
    if (status === 'SUBSCRIBED') {
      try { await ch.track({ player, ...extra, at: Date.now() }); } catch { /* retried on next sync */ }
      h.resync();
    }
  });
  return {
    send: payload => ch.send({ type: 'broadcast', event: 'sig', payload: { ...payload, from: player } }).catch(() => {}),
    track: x => { extra = x; return ch.track({ player, ...x, at: Date.now() }).catch(() => {}); },
    close: () => sb.removeChannel(ch),
  };
}
