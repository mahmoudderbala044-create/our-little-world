import g1 from '../data/g1.json';
import g2 from '../data/g2.json';
import g3 from '../data/g3.json';
import g4 from '../data/g4.json';
import g5 from '../data/g5.json';
import g6 from '../data/g6.json';
import g7 from '../data/g7.json';
import g8 from '../data/g8.json';
import g9 from '../data/g9.json';
import g10 from '../data/g10.json';
import extras from '../data/extras.json';

export const EXTRAS = extras;
export const BANK = { g1, g2, g3, g4, g5, g6, g7, g8, g9, g10 };

export const PLAYERS = {
  mahmoud: { ar: 'محمود', en: 'Mahmoud', g: 'm', initial: 'M' },
  maryoma: { ar: 'مريومة', en: 'Maryoma', g: 'f', initial: 'M' },
};
export const other = p => (p === 'mahmoud' ? 'maryoma' : 'mahmoud');

// mode decides the mechanics of each game (see Game.jsx)
export const GAMES = [
  { id: 'g1', mode: 'both', ar: 'افتح قلبك', en: 'Open Your Heart', sar: 'كلام عميق من القلب', sen: 'Deep talks', hue: ['#f6a6c1', '#c9a8ee'] },
  { id: 'g2', mode: 'guess', ar: 'شايفني إزاي؟', en: 'How Well Do You Know Me?', sar: 'واحد يجاوب والتاني يخمّن', sen: 'One answers, one guesses', hue: ['#b9a6f0', '#8fb8f2'] },
  { id: 'g3', mode: 'choice', ar: 'اختار واحكي', en: 'Choose & Explain', sar: 'اختيار وبعده الحكاية', sen: 'Pick, then tell why', hue: ['#f5a3b4', '#f7c8a0'] },
  { id: 'g4', mode: 'story', ar: 'احكيلي حكايتك', en: 'My Story', sar: 'حكايات وذكريات من زمان', sen: 'Stories that shaped us', hue: ['#e9b07c', '#f0a0b5'] },
  { id: 'g5', mode: 'both', ar: 'تخيّل لو إحنا...', en: 'Our Future', sar: 'أحلام وخيال سوا', sen: 'Dreams and what-ifs', hue: ['#8f8ff0', '#c79af0'] },
  { id: 'g6', mode: 'lang', ar: 'لغتي في الحب', en: 'Love Languages', sar: 'إزاي بتحب وتتحب', sen: 'How you give and receive love', hue: ['#ef8fb0', '#b98fe8'] },
  { id: 'g7', mode: 'both', ar: 'صراحة من غير أحكام', en: 'Honesty Without Judgment', sar: 'خمس مستويات من الصراحة', sen: 'Five levels of honesty', hue: ['#f28c8c', '#e7a0d0'], skip: true },
  { id: 'g8', mode: 'memory', ar: 'فاكر لما؟', en: 'Our Memories', sar: 'ذكرياتنا إحنا', sen: 'Our shared memories', hue: ['#9fb9e8', '#d3a6e6'] },
  { id: 'g9', mode: 'both', ar: 'لو كنت مكاني', en: 'In My Shoes', sar: 'نشوف بعيون بعض', sen: 'See through each other\'s eyes', hue: ['#86c5b6', '#a9a6ec'] },
  { id: 'g10', mode: 'letter', ar: 'حاجات بحبها فيك', en: 'Things I Love About You', sar: 'رسايل تقدير في ظرف', sen: 'Letters of appreciation', hue: ['#f4a0bd', '#f6c7d8'] },
];
export const gameById = id => GAMES.find(g => g.id === id);

export const LEVELS = {
  default: {
    ar: ['نتعرّف', 'شخصيتنا وذوقنا', 'ذكريات وتجارب', 'مشاعر وفهم', 'أحلام وكلام أعمق'],
    en: ['Getting to know', 'Personality & taste', 'Memories & experiences', 'Emotional understanding', 'Dreams & deeper talks'],
  },
  g7: {
    ar: ['خفيف ومضحك', 'شخصي وممتع', 'رومانسي', 'عميق ومن القلب', 'كلام عن علاقتنا'],
    en: ['Light & funny', 'Personal & interesting', 'Romantic', 'Deep & emotional', 'About us'],
  },
};
export const levelNames = (game, lang) => (LEVELS[game] || LEVELS.default)[lang];

// {masc|fem} → by the reader's gender, [masc|fem] → by the partner's gender, {P} → partner name
export function tpl(s, ctx) {
  if (!s) return '';
  return String(s)
    .replace(/\{P\}/g, ctx.P || '')
    .replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, a, b) => (ctx.g === 'f' ? b : a))
    .replace(/\[([^[\]|]*)\|([^[\]]*)\]/g, (_, a, b) => (ctx.pg === 'f' ? b : a));
}

// edits made inside the app (by either player) sit on top of the built-in bank
let OVR = {};
export function setOverrides(o) { OVR = o; }
export const qKey = qi => (typeof qi === 'number' ? 'b' + qi : String(qi));
export const isCustom = qi => typeof qi === 'string' && qi.startsWith('c-');

export function question(game, qi, { withDeleted = false } = {}) {
  const o = OVR[game]?.[qKey(qi)];
  if (isCustom(qi)) {
    if (!o || (o.deleted && !withDeleted)) return null;
    return { game, qi, key: qi, level: o.level || 1, topic: game === 'g6' ? 'love' : 'any', dir: o.dir || 'r', ar: o.ar, en: o.en || o.ar, options: o.options, custom: true, deleted: !!o.deleted };
  }
  const r = BANK[game]?.[qi];
  if (!r) return null;
  const q = { game, qi, key: 'b' + qi, level: r[0], topic: r[1], ar: r[2], en: r[3] };
  if (game === 'g6') { q.dir = r[1]; q.topic = 'love'; q.options = r[4]; }
  else if (r[4]) q.options = r[4];
  if (o) {
    if (o.deleted) { if (!withDeleted) return null; q.deleted = true; }
    else Object.assign(q, { level: o.level || q.level, ar: o.ar, en: o.en || o.ar, options: o.options || q.options, dir: o.dir || q.dir, edited: true });
  }
  return q;
}

// every playable question of a game (built-in + added, minus deleted)
export function allQuestions(game) {
  const out = [];
  BANK[game].forEach((_, i) => { const q = question(game, i); if (q) out.push(q); });
  Object.keys(OVR[game] || {}).filter(isCustom).forEach(k => { const q = question(game, k); if (q) out.push(q); });
  return out;
}

// seeded random so both phones compute the same thing
export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (const c of String(seed)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
export function shuffle(arr, seed) {
  const r = rng(seed), a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// pick a question: chosen level or a mixed mode that slowly goes deeper
export function pickQuestion(game, level, used = [], played = 0) {
  let lv = level;
  if (level === 'mix') {
    const base = Math.min(5, 1 + Math.floor(played / 3));
    const roll = Math.random();
    lv = Math.max(1, Math.min(5, roll < 0.6 ? base : roll < 0.85 ? base - 1 : base + 1));
  }
  const usedSet = new Set(used);
  const all = allQuestions(game);
  let pool = all.filter(q => q.level === lv && !usedSet.has(q.qi));
  if (!pool.length) pool = all.filter(q => q.level === lv);
  if (!pool.length) pool = all.filter(q => !usedSet.has(q.qi));
  if (!pool.length) pool = all;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)].qi : 0;
}

export function followups(topic, seed, n = 3) {
  const F = EXTRAS.followups;
  const own = shuffle(F[topic] || [], seed + 'a').slice(0, 2);
  const any = shuffle(F.any, seed + 'b').slice(0, n - own.length);
  return [...own, ...any];
}

// Our Daily Moment: same five prompts on both phones for a given day
export function dailySet(day) {
  const r = rng('daily-' + day);
  const from = (game, levels) => {
    const idx = BANK[game].map((x, i) => i).filter(i => levels.includes(BANK[game][i][0]));
    return { game, qi: idx[Math.floor(r() * idx.length)] };
  };
  return [
    { kind: 'light', ...from('g7', [1]) },
    { kind: 'personality', ...from('g3', [2]) },
    { kind: 'memory', ...from('g8', [1, 2, 3]) },
    { kind: 'romantic', ...from('g7', [3]) },
    { kind: 'deep', ...from('g1', [4, 5]) },
  ];
}

export const LOVE_LANGS = {
  w: { ar: 'كلام التقدير', en: 'Words of affirmation' },
  t: { ar: 'الوقت المميز', en: 'Quality time' },
  s: { ar: 'الأفعال والمساعدة', en: 'Acts of service' },
  g: { ar: 'الهدايا اللي ليها معنى', en: 'Thoughtful gifts' },
  a: { ar: 'القرب والحضن', en: 'Physical affection' },
};

export const JOURNAL_CATS = [
  { id: 'learned', ar: 'حاجات عرفتها عنك', en: 'Things I learned about you' },
  { id: 'dreams', ar: 'أحلامك', en: 'Your dreams' },
  { id: 'favs', ar: 'حاجاتك المفضلة', en: 'Your favorite things' },
  { id: 'childhood', ar: 'حكايات طفولتك', en: 'Your childhood stories' },
  { id: 'happy', ar: 'حاجات بتفرّحك', en: 'Things that make you happy' },
  { id: 'support', ar: 'إزاي تحب تتدعم', en: 'How you like to be supported' },
  { id: 'memories', ar: 'ذكرياتنا', en: 'Our shared memories' },
  { id: 'together', ar: 'حاجات نفسنا نعيشها سوا', en: 'Things we want to experience together' },
];

export const todayStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
