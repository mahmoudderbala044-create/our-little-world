import { createClient } from '@supabase/supabase-js';
const URL = process.env.SB_URL || 'http://127.0.0.1:54321';
const KEY = process.env.SB_KEY;
const mk = () => createClient(URL, KEY, { auth: { persistSession: false } });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const A = mk(), B = mk(), C = mk();
for (const c of [A, B, C]) { const { error } = await c.auth.signInAnonymously(); if (error) throw error; }

// create + join
const { data: room, error: e1 } = await A.rpc('create_room', { p_player: 'mahmoud' });
ok(!e1 && room.code.length === 8 && room.seat_key, 'Mahmoud creates a room with 8-char code + seat key');
const { data: jb, error: e2 } = await B.rpc('join_room', { p_code: room.code.toLowerCase() });
ok(!e2 && jb.player === 'maryoma', 'Maryoma joins with the code (case-insensitive) and gets the other seat');
const { error: e3 } = await C.rpc('join_room', { p_code: room.code });
ok(e3 && /room_full/.test(e3.message), 'A third person is refused (room_full)');
const { data: cRooms } = await C.from('rooms').select('*');
const { data: cState } = await C.from('room_state').select('*').eq('room_id', room.room_id);
ok(cRooms.length === 0 && cState.length === 0, 'Outsider cannot read the room or its state');
const { data: again } = await A.rpc('join_room', { p_code: room.code });
ok(again.player === 'mahmoud', 'Rejoining after refresh returns the same seat');
const { error: badCode } = await C.rpc('join_room', { p_code: 'ZZZZZZZZ' });
ok(badCode && /room_not_found/.test(badCode.message), 'Wrong code → room_not_found');

// realtime: B listens for answers + state
const evts = [];
const ch = B.channel('t').on('postgres_changes', { event: '*', schema: 'public', table: 'answers', filter: `room_id=eq.${room.room_id}` }, p => evts.push(['ans', p.new?.player]))
  .on('postgres_changes', { event: '*', schema: 'public', table: 'room_state', filter: `room_id=eq.${room.room_id}` }, p => evts.push(['state', p.new?.version]));
await new Promise(r => { ch.on('system', {}, m => m.extension === 'postgres_changes' && m.status === 'ok' && r()); ch.subscribe(); });

// shared state with optimistic concurrency
const s1 = await A.rpc('set_state', { p_room: room.room_id, p_expected: 0, p_state: { screen: 'game', game: 'g1' } });
ok(s1.data.ok && s1.data.version === 1, 'Shared state updates (version 1)');
const s2 = await B.rpc('set_state', { p_room: room.room_id, p_expected: 0, p_state: { screen: 'x' } });
ok(!s2.data.ok && s2.data.state.game === 'g1', 'Stale update is rejected and returns the latest state');
const s3 = await C.rpc('set_state', { p_room: room.room_id, p_expected: 1, p_state: {} });
ok(s3.error, 'Outsider cannot change the state');

// private answers + simultaneous reveal
const R = 'g1:001:x1';
await A.from('answers').insert({ room_id: room.room_id, round_id: R, player: 'mahmoud', content: { text: 'سر محمود' } });
const { data: bSees1 } = await B.from('answers').select('*').eq('round_id', R);
ok(bSees1.length === 0, 'Maryoma cannot see Mahmoud\'s answer before she answers');
const { data: st } = await B.rpc('round_status', { p_room: room.room_id, p_rounds: [R] });
ok(st.length === 1 && st[0].player === 'mahmoud' && !('content' in st[0]), 'She can see THAT he answered (no content)');
const { error: fake } = await B.from('answers').insert({ room_id: room.room_id, round_id: 'r2', player: 'mahmoud', content: {} });
ok(fake, 'Maryoma cannot answer pretending to be Mahmoud');
const { error: upd1 } = await A.from('answers').update({ content: { text: 'سر محمود (معدّل)' } }).eq('round_id', R).eq('player', 'mahmoud');
ok(!upd1, 'He can still edit his answer before the reveal');
await B.from('answers').insert({ room_id: room.room_id, round_id: R, player: 'maryoma', content: { text: 'سر مريومة' } });
const { data: bSees2 } = await B.from('answers').select('*').eq('round_id', R);
const { data: aSees2 } = await A.from('answers').select('*').eq('round_id', R);
ok(bSees2.length === 2 && aSees2.length === 2, 'After both answer, both see both answers');
ok(aSees2.find(x => x.player === 'mahmoud').content.text.includes('معدّل'), 'The edited answer is the one revealed');
const { data: upd2 } = await A.from('answers').update({ content: { text: 'change after reveal' } }).eq('round_id', R).eq('player', 'mahmoud').select();
ok(!upd2 || upd2.length === 0, 'Answers are locked after the reveal');
const { data: cAns } = await C.from('answers').select('*');
ok(cAns.length === 0, 'Outsider sees no answers');

// items + consent
const { data: it, error: ie } = await A.from('items').insert({ room_id: room.room_id, kind: 'journal', author: 'mahmoud', data: { text: 'بتحب الشاي بالنعناع', about: 'maryoma', status: 'pending' } }).select().single();
ok(!ie && it.id, 'Mahmoud saves a discovery about Maryoma (pending her consent)');
const { error: be } = await B.from('items').update({ data: { text: 'hacked' } }).eq('id', it.id).select();
const { data: chk } = await A.from('items').select('*').eq('id', it.id).single();
ok(chk.data.text === 'بتحب الشاي بالنعناع', 'Maryoma cannot edit Mahmoud\'s entry');
const { error: ae } = await A.rpc('subject_action', { p_id: it.id, p_action: 'approve' });
ok(ae && /not_subject/.test(ae.message), 'Mahmoud cannot approve his own note about her');
const { data: ap } = await B.rpc('subject_action', { p_id: it.id, p_action: 'approve' });
ok(ap.data.status === 'approved', 'Maryoma approves → status approved');
const { error: ci } = await C.from('items').insert({ room_id: room.room_id, kind: 'note', author: 'mahmoud', data: {} });
ok(ci, 'Outsider cannot add items');
const { data: delMine } = await A.from('items').delete().eq('id', it.id).select();
ok(delMine.length === 1, 'Author can delete own entry');

// reclaim seat on a new device
const D = mk(); await D.auth.signInAnonymously();
const { error: rbad } = await D.rpc('reclaim_seat', { p_code: room.code, p_player: 'mahmoud', p_seat_key: 'wrong' });
ok(rbad && /bad_seat_key/.test(rbad.message), 'Wrong seat key cannot take a seat');
const { data: rok, error: rerr } = await D.rpc('reclaim_seat', { p_code: room.code, p_player: 'mahmoud', p_seat_key: room.seat_key });
ok(!rerr && rok.player === 'mahmoud', 'Correct seat key moves Mahmoud to a new phone');
const { data: dAns } = await D.from('answers').select('*').eq('round_id', R);
ok(dAns.length === 2, 'New phone keeps access to past answers');
const { data: aOld } = await A.from('room_state').select('*');
ok(aOld.length === 0, 'The old device loses access');

await sleep(1500);
ok(evts.some(e => e[0] === 'state'), 'Realtime: state change reached Maryoma');
ok(evts.some(e => e[0] === 'ans' && e[1] === 'mahmoud'), 'Realtime: Mahmoud\'s answer event reached her after reveal');
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
