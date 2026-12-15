/* راسخ — store.js : الحالة والتخزين المحلي */
(function (root) {
  'use strict';
  const KEY = 'rasikh.state.v2';
  const BAK = 'rasikh.state.bak';
  const OLD_KEY = 'rasikh.state.v1';
  const MAX_REVIEWS = 6000;

  const uid = (p) => (p || 'x') + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);

  const DEFAULTS = () => ({
    v: 2,
    created: Date.now(),
    profile: {
      name: 'علي',
      theme: 'dark',
      dailyGoal: 30,
      newPerDay: 8,
      tts: true,
      haptics: true,
      listenPause: 4,
      onboarded: false,
      installDismissed: false,
      lastActiveDay: null,
      nightMode: true,
      translate: true,
      targetGrade: 80,
      energyLimit: 90,
      breakMin: 10,
      autoSpeakQuiz: true
    },
    subjects: [],
    sources: [],
    cards: [],
    reviews: [],
    sessions: [],
    days: {},
    plans: [],
    races: [],
    examLog: [],
    mastered: [],
    videos: [],
    occlusions: [],
    papers: [],
    mocks: [],
    reasons: {},
    wordList: [],
    energy: { day: null, since: 0, lastBreak: 0 }
  });

  const ARRAYS = ['subjects', 'sources', 'cards', 'reviews', 'sessions', 'plans', 'races', 'examLog', 'mastered', 'videos', 'occlusions', 'papers', 'mocks', 'wordList'];

  let state = null;
  let saveTimer = null;
  let lastBak = 0;
  let listeners = [];

  /* حالة التحميل: ok = اتقرأت، empty = مفيش بيانات أصلاً، error = في بيانات بس مش مقروءة.
     الفرق بين empty و error هو الفرق بين «مفيش حاجة» و«حاجتك موجودة ومش عارفين نقراها» —
     والاتنين كانوا بيبانوا نفس الحاجة. */
  let loadStatus = 'new';
  let loadError = '';
  let brokenRaw = null;

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY);
    } catch (e) {
      loadStatus = 'error';
      loadError = 'مش قادر أقرا التخزين: ' + ((e && e.message) || e);
      state = DEFAULTS();
      return state;
    }
    if (!raw) {
      loadStatus = 'empty';
      state = DEFAULTS();
      return state;
    }
    try {
      const parsed = JSON.parse(raw);
      state = Object.assign(DEFAULTS(), parsed);
      state.profile = Object.assign(DEFAULTS().profile, parsed.profile || {});
      ARRAYS.forEach((k) => { if (!Array.isArray(state[k])) state[k] = []; });
      state.days = parsed.days || {};
      state.reasons = parsed.reasons || {};
      state.energy = Object.assign({ day: null, since: 0, lastBreak: 0 }, parsed.energy || {});
      state.v = 2;
      loadStatus = 'ok';
      return state;
    } catch (e) {
      loadStatus = 'error';
      loadError = 'البيانات المحفوظة مش مقروءة: ' + ((e && e.message) || e);
      brokenRaw = raw;
      console.warn('load failed', e);
      state = DEFAULTS();
      return state;
    }
  }

  function status() {
    let raw = null;
    try { raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY); } catch (e) { raw = null; }
    let counts = null;
    if (raw) {
      try {
        const p = JSON.parse(raw);
        counts = {
          subjects: (p.subjects || []).length,
          cards: (p.cards || []).length,
          reviews: (p.reviews || []).length,
          sources: (p.sources || []).length
        };
      } catch (e) { counts = null; }
    }
    return {
      status: loadStatus,
      error: loadError,
      key: KEY,
      hasRaw: !!raw,
      rawSize: raw ? raw.length : 0,
      raw: raw,
      counts: counts,
      backup: backupInfo(),
      loaded: state ? { subjects: state.subjects.length, cards: state.cards.length, reviews: state.reviews.length } : null
    };
  }

  /* نحتفظ بالنسخة اللي مش قادرة تتقرا قبل أي كتابة، عشان تفضل قابلة للاسترجاع */
  function stashBroken() {
    if (!brokenRaw) return false;
    try { localStorage.setItem(KEY + '.broken', brokenRaw); return true; } catch (e) { return false; }
  }

  function get() { if (!state) load(); return state; }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 200);
    listeners.forEach((f) => { try { f(state); } catch (e) {} });
  }

  function flush() {
    clearTimeout(saveTimer);
    if (loadStatus === 'error') {
      /* ممنوع نكتب فوق بيانات مش قادرين نقراها */
      console.warn('save blocked: state unreadable');
      return false;
    }
    try {
      const json = JSON.stringify(state);
      localStorage.setItem(KEY, json);
      /* نسخة داخلية بتتجدد كل شوية — أي فقد بعد كده يترجع بضغطة من غير ما ينزل ملف */
      if (Date.now() - lastBak > 5 * 60 * 1000 && (state.subjects.length || state.cards.length || state.sources.length)) {
        try { localStorage.setItem(BAK, json); lastBak = Date.now(); } catch (e2) {}
      }
      return true;
    } catch (e) {
      console.warn('save failed', e);
      if (root.UI && root.UI.toast) root.UI.toast('مساحة التخزين اتملّت — اعمل نسخة احتياطية من «تقدّمي»');
      return false;
    }
  }

  function onChange(fn) { listeners.push(fn); }

  /* ---------- النسخة الداخلية ---------- */
  function backupInfo() {
    let raw = null;
    try { raw = localStorage.getItem(BAK); } catch (e) { raw = null; }
    let counts = null;
    if (raw) {
      try {
        const p = JSON.parse(raw);
        counts = { subjects: (p.subjects || []).length, cards: (p.cards || []).length, sources: (p.sources || []).length, reviews: (p.reviews || []).length };
      } catch (e) { counts = null; }
    }
    return { has: !!raw, size: raw ? raw.length : 0, counts: counts };
  }

  function restoreBackup() {
    let raw = null;
    try { raw = localStorage.getItem(BAK); } catch (e) { return { ok: false, why: 'مش قادر أقرا النسخة' }; }
    if (!raw) return { ok: false, why: 'مفيش نسخة داخلية' };
    let p = null;
    try { p = JSON.parse(raw); } catch (e) { return { ok: false, why: 'النسخة الداخلية مش مقروءة' }; }
    if (!p || !Array.isArray(p.subjects)) return { ok: false, why: 'النسخة الداخلية ناقصة' };
    state = Object.assign(DEFAULTS(), p);
    loadStatus = 'ok';
    loadError = '';
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    listeners.forEach((f) => { try { f(state); } catch (e) {} });
    return { ok: true, counts: { subjects: state.subjects.length, cards: state.cards.length, sources: state.sources.length } };
  }

  /* ---------- dates ---------- */
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  function dayKey(ts) {
    const d = ts ? new Date(ts) : new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function startOfDay(ts) {
    const d = ts ? new Date(ts) : new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  function daysBetween(a, b) { return Math.round((startOfDay(b) - startOfDay(a)) / 86400000); }
  function addDays(ts, n) { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); }

  /* ---------- subjects ---------- */
  const PALETTE = ['#8b5cff', '#25e0c8', '#ffc861', '#ff6b8b', '#4aa8ff', '#3ddc97', '#c084fc', '#fb923c'];

  function addSubject(name, opts) {
    const s = get();
    const sub = {
      id: uid('s'),
      name: (name || '').trim() || 'مادة',
      emoji: (opts && opts.emoji) || '📘',
      color: (opts && opts.color) || PALETTE[s.subjects.length % PALETTE.length],
      examAt: (opts && opts.examAt) || null,
      credits: (opts && opts.credits) || 1,
      createdAt: Date.now(),
      grade: (opts && opts.grade) || { total: 100, components: [], target: null }
    };
    s.subjects.push(sub);
    save();
    return sub;
  }
  function getSubject(id) { return get().subjects.find((x) => x.id === id) || null; }
  function updateSubject(id, patch) {
    const sub = getSubject(id);
    if (!sub) return null;
    Object.assign(sub, patch);
    save();
    return sub;
  }
  function removeSubject(id) {
    const s = get();
    s.subjects = s.subjects.filter((x) => x.id !== id);
    s.cards = s.cards.filter((c) => c.subjectId !== id);
    s.sources = s.sources.filter((x) => x.subjectId !== id);
    s.videos = s.videos.filter((x) => x.subjectId !== id);
    s.occlusions = s.occlusions.filter((x) => x.subjectId !== id);
    s.papers = s.papers.filter((x) => x.subjectId !== id);
    s.mocks = s.mocks.filter((x) => x.subjectId !== id);
    save();
  }
  function subjectCards(id) { return get().cards.filter((c) => c.subjectId === id && !c.suspended); }

  /* ---------- cards ---------- */
  function addCard(card) {
    const s = get();
    const c = Object.assign({
      id: uid('c'),
      subjectId: null, sourceId: null, q: '', a: '', kind: 'cloze', term: '', heading: '', src: '',
      lang: 'ar', conf: 1, suspended: false, createdAt: Date.now(), edited: false,
      srs: { S: 0, D: 0, due: Date.now(), reps: 0, lapses: 0, last: 0, lastG: -1 },
      hist: { ok: 0, again: 0 }
    }, card);
    if (!c.srs) c.srs = { S: 0, D: 0, due: Date.now(), reps: 0, lapses: 0, last: 0, lastG: -1 };
    if (!c.hist) c.hist = { ok: 0, again: 0 };
    if (!c.lang) c.lang = /[A-Za-z]/.test(c.q) && !/[\u0621-\u064A]/.test(c.q) ? 'en' : 'ar';
    s.cards.push(c);
    return c;
  }
  function addCards(list) {
    const s = get();
    const made = list.map((c) => addCard(c));
    save();
    return made;
  }
  function getCard(id) { return get().cards.find((c) => c.id === id) || null; }
  function updateCard(id, patch) {
    const c = getCard(id);
    if (!c) return null;
    Object.assign(c, patch, { edited: true });
    save();
    return c;
  }
  function removeCard(id) {
    const s = get();
    s.cards = s.cards.filter((c) => c.id !== id);
    save();
  }
  function addSource(src) {
    const s = get();
    const item = Object.assign({ id: uid('src'), createdAt: Date.now(), chars: 0, cards: 0, kind: 'text' }, src);
    s.sources.push(item);
    save();
    return item;
  }
  function updateSource(id, patch) {
    const s = get();
    const src = s.sources.find((x) => x.id === id);
    if (!src) return null;
    Object.assign(src, patch);
    save();
    return src;
  }
  function removeSource(id) {
    const s = get();
    s.sources = s.sources.filter((x) => x.id !== id);
    s.cards = s.cards.filter((c) => c.sourceId !== id);
    save();
  }

  /* ---------- activity ---------- */
  function logReview(cardId, subjectId, grade, ms, extra) {
    const s = get();
    const rec = { t: Date.now(), c: cardId, s: subjectId, g: grade, ms: ms || 0 };
    if (extra && extra.reason) rec.r = extra.reason;
    if (extra && extra.mode) rec.m = extra.mode;
    s.reviews.push(rec);
    if (s.reviews.length > MAX_REVIEWS) s.reviews = s.reviews.slice(-MAX_REVIEWS);
    const k = dayKey();
    const d = s.days[k] || (s.days[k] = { cards: 0, min: 0, ok: 0, n: 0 });
    d.cards += 1;
    d.n += 1;
    if (grade >= 2) d.ok += 1;
    s.profile.lastActiveDay = k;
    save();
  }
  function logMinutes(min, kind) {
    if (!min || min <= 0) return;
    const s = get();
    const k = dayKey();
    const d = s.days[k] || (s.days[k] = { cards: 0, min: 0, ok: 0, n: 0 });
    d.min = Math.round((d.min + min) * 10) / 10;
    s.sessions.push({ t: Date.now(), min, kind: kind || 'focus' });
    if (s.sessions.length > 900) s.sessions = s.sessions.slice(-900);
    save();
  }
  function todayStats() {
    const s = get();
    return s.days[dayKey()] || { cards: 0, min: 0, ok: 0, n: 0 };
  }
  function streak() {
    const s = get();
    const goal = Math.max(5, Math.round(s.profile.dailyGoal * 0.5));
    let n = 0;
    let ts = Date.now();
    const today = s.days[dayKey()] || { cards: 0, min: 0 };
    const todayActive = today.cards >= 1 || today.min >= 5;
    if (!todayActive) ts = addDays(ts, -1);
    for (let i = 0; i < 400; i++) {
      const d = s.days[dayKey(ts)];
      const active = d && (d.cards >= Math.min(goal, 10) || d.min >= 10 || (d.cards >= 1 && d.min >= 5));
      if (active) { n++; ts = addDays(ts, -1); } else break;
    }
    return n;
  }
  function heatSeries(weeks) {
    const s = get();
    const out = [];
    const w = weeks || 12;
    const start = startOfDay(addDays(Date.now(), -(w * 7 - 1)));
    for (let i = 0; i < w * 7; i++) {
      const ts = addDays(start, i);
      const d = s.days[dayKey(ts)] || null;
      const score = d ? d.cards + d.min * 0.6 : 0;
      out.push({ ts, key: dayKey(ts), score, d });
    }
    return out;
  }

  /* ---------- wrong-answer reasons ---------- */
  const REASONS = [
    { k: 'understand', label: 'مش فاهم الفكرة', short: 'مش فاهم', color: '#8b5cff' },
    { k: 'forgot', label: 'كنت عارفها ونسيتها', short: 'نسيت', color: '#4aa8ff' },
    { k: 'misread', label: 'مقرأتش السؤال صح', short: 'مقريتش', color: '#ffc861' },
    { k: 'word', label: 'مش عارف الكلمة', short: 'كلمة', color: '#ff6b8b' }
  ];
  function bumpReason(cardId, key) {
    const s = get();
    const r = s.reasons[cardId] || (s.reasons[cardId] = { understand: 0, forgot: 0, misread: 0, word: 0 });
    r[key] = (r[key] || 0) + 1;
    save();
    return r;
  }
  function reasonsOf(cardId) { return get().reasons[cardId] || null; }
  function topReason(cardId) {
    const r = reasonsOf(cardId);
    if (!r) return null;
    let best = null, n = 0;
    Object.keys(r).forEach((k) => { if (r[k] > n) { n = r[k]; best = k; } });
    return best ? { key: best, n, meta: REASONS.find((x) => x.k === best) } : null;
  }

  /* ---------- mastery archive ---------- */
  function markMastered(card) {
    const s = get();
    if (s.mastered.some((m) => m.cardId === card.id)) return false;
    s.mastered.push({ t: Date.now(), cardId: card.id, subjectId: card.subjectId, term: card.term || card.heading || '', q: (card.q || '').slice(0, 120) });
    if (s.mastered.length > 1500) s.mastered = s.mastered.slice(-1500);
    save();
    return true;
  }
  function isMastered(cardId) { return get().mastered.some((m) => m.cardId === cardId); }

  /* ---------- word list ---------- */
  function addWord(en, ar, cardId) {
    const s = get();
    const key = String(en || '').trim().toLowerCase();
    if (!key) return null;
    let w = s.wordList.find((x) => x.en.toLowerCase() === key);
    if (w) { w.hits = (w.hits || 1) + 1; save(); return w; }
    w = { en: String(en).trim(), ar: ar || '', hits: 1, addedAt: Date.now(), cardId: cardId || null };
    s.wordList.push(w);
    save();
    return w;
  }

  /* ---------- misc collections ---------- */
  function push(list, item, cap) {
    const s = get();
    s[list].unshift(item);
    if (s[list].length > (cap || 200)) s[list] = s[list].slice(0, cap || 200);
    save();
    return item;
  }
  function addRace(r) { return push('races', Object.assign({ id: uid('r'), t: Date.now() }, r), 300); }
  function addExamLog(e) { return push('examLog', Object.assign({ id: uid('e'), t: Date.now() }, e), 100); }
  function addVideo(v) { return push('videos', Object.assign({ id: uid('v'), t: Date.now() }, v), 100); }
  function addOcclusion(o) { return push('occlusions', Object.assign({ id: uid('o'), t: Date.now(), reps: 0, hits: 0 }, o), 100); }
  function addPaper(p) { return push('papers', Object.assign({ id: uid('pp'), t: Date.now() }, p), 100); }
  function addMock(m) { return push('mocks', Object.assign({ id: uid('m'), t: Date.now() }, m), 60); }
  function getMock(id) { return get().mocks.find((x) => x.id === id) || null; }
  function updateMock(id, patch) {
    const m = getMock(id);
    if (!m) return null;
    Object.assign(m, patch);
    save();
    return m;
  }

  /* ---------- energy (90-minute gate) ---------- */
  function energyState() {
    const s = get();
    const k = dayKey();
    const e = s.energy || (s.energy = { day: null, since: 0, lastBreak: 0 });
    if (e.day !== k) { e.day = k; e.since = 0; e.lastBreak = 0; }
    const today = s.days[k] || { min: 0 };
    const sinceBreak = e.since ? (Date.now() - e.since) / 60000 : 0;
    const spent = Math.round((today.min || 0) + sinceBreak);
    return {
      spent,
      limit: s.profile.energyLimit || 90,
      over: spent >= (s.profile.energyLimit || 90),
      sinceBreak: Math.round(sinceBreak)
    };
  }
  function energyTick() {
    const s = get();
    const e = s.energy;
    if (e && e.day === dayKey() && !e.since) { e.since = Date.now(); save(); }
  }
  function energyBreak() {
    const s = get();
    const e = s.energy || (s.energy = {});
    e.day = dayKey();
    e.since = Date.now();
    e.lastBreak = Date.now();
    const d = s.days[dayKey()] || (s.days[dayKey()] = { cards: 0, min: 0, ok: 0, n: 0 });
    d.min = 0;
    save();
    return energyState();
  }
  function nightNow() {
    const h = new Date().getHours();
    return h >= 1 && h < 5;
  }

  /* ---------- share a subject (study partner) ---------- */
  function exportSubject(id) {
    const s = get();
    const sub = getSubject(id);
    if (!sub) return null;
    const cards = s.cards.filter((c) => c.subjectId === id).map((c) => ({ q: c.q, a: c.a, kind: c.kind, term: c.term, heading: c.heading, src: c.src, lang: c.lang }));
    return JSON.stringify({ app: 'rasikh', kind: 'subject', v: 1, name: sub.name, emoji: sub.emoji, cards }, null, 1);
  }
  function importSubject(text) {
    const parsed = JSON.parse(text);
    if (!parsed || parsed.kind !== 'subject' || !Array.isArray(parsed.cards)) throw new Error('مش ملف مادة');
    const s = get();
    let sub = s.subjects.find((x) => x.name === parsed.name);
    if (!sub) sub = addSubject(parsed.name, { emoji: parsed.emoji || '📘' });
    const seen = new Set(s.cards.map((c) => c.subjectId + '|' + c.q + '|' + c.a));
    let added = 0;
    parsed.cards.forEach((c) => {
      const k = sub.id + '|' + c.q + '|' + c.a;
      if (seen.has(k)) return;
      seen.add(k);
      addCard(Object.assign({ subjectId: sub.id }, c));
      added++;
    });
    save();
    return { subject: sub, added };
  }

  /* ---------- import / export ---------- */
  function exportJSON() {
    return JSON.stringify({ app: 'rasikh', exportedAt: new Date().toISOString(), state: get() }, null, 1);
  }
  function importJSON(text, mode) {
    const parsed = JSON.parse(text);
    const incoming = parsed.state || parsed;
    if (!incoming || !Array.isArray(incoming.cards)) throw new Error('ملف غير صالح');
    if (mode === 'replace') {
      state = Object.assign(DEFAULTS(), incoming);
      flush();
      return state;
    }
    const s = get();
    const map = {};
    (incoming.subjects || []).forEach((sub) => {
      const existing = s.subjects.find((x) => x.name === sub.name);
      if (existing) { map[sub.id] = existing.id; }
      else { s.subjects.push(sub); map[sub.id] = sub.id; }
    });
    const existingQ = new Set(s.cards.map((c) => c.q + '|' + c.a));
    (incoming.cards || []).forEach((c) => {
      if (existingQ.has(c.q + '|' + c.a)) return;
      c.subjectId = map[c.subjectId] || s.subjects[0] && s.subjects[0].id || null;
      s.cards.push(c);
    });
    Object.keys(incoming.days || {}).forEach((k) => {
      if (!s.days[k]) s.days[k] = incoming.days[k];
    });
    flush();
    return s;
  }
  function reset() {
    state = DEFAULTS();
    flush();
    return state;
  }

  root.Store = {
    KEY, uid, get, load, save, flush, onChange, status, stashBroken, backupInfo, restoreBackup, dayKey, startOfDay, addDays, daysBetween,
    PALETTE, addSubject, getSubject, updateSubject, removeSubject, subjectCards,
    addCard, addCards, getCard, updateCard, removeCard, addSource, updateSource, removeSource,
    logReview, logMinutes, todayStats, streak, heatSeries, exportJSON, importJSON, reset,
    REASONS, bumpReason, reasonsOf, topReason, markMastered, isMastered,
    addWord, addRace, addExamLog, addVideo, addOcclusion, addPaper, addMock, getMock, updateMock,
    energyState, energyTick, energyBreak, nightNow, exportSubject, importSubject
  };
})(typeof window !== 'undefined' ? window : globalThis);
