import { createClient } from '@supabase/supabase-js';
const KEY = process.env.SB_KEY, URL='http://127.0.0.1:54321';
const A = createClient(URL, KEY, { auth: { persistSession: false } }), B = createClient(URL, KEY, { auth: { persistSession: false } });
await A.auth.signInAnonymously(); await B.auth.signInAnonymously();
const { data: room } = await A.rpc('create_room', { p_player: 'mahmoud' });
await B.rpc('join_room', { p_code: room.code });
const ev = [];
const ch = B.channel('x-'+room.room_id).on('postgres_changes', { event: '*', schema: 'public', table: 'room_state', filter: `room_id=eq.${room.room_id}` }, p => ev.push(p.new.version))
 .on('system', {}, m => console.log('system', JSON.stringify(m).slice(0,200)))
 .on('broadcast', { event: 'ping' }, m => console.log('bc', m.payload));
ch.subscribe((s, e) => console.log('status', s, e?.message||''));
await new Promise(r => setTimeout(r, 4000));
await A.rpc('set_state', { p_room: room.room_id, p_expected: 0, p_state: { a: 1 } });
const chA = A.channel('x-'+room.room_id); await new Promise(r => chA.subscribe(s => s==='SUBSCRIBED'&&r()));
await chA.send({ type: 'broadcast', event: 'ping', payload: { hi: 1 } });
await new Promise(r => setTimeout(r, 3000));
console.log('events', ev); process.exit(0);
