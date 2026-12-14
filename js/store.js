/* راسخ — store.js : الحالة والتخزين المحلي */
(function (root) {
  'use strict';
  const KEY = 'rasikh.state.v1';
  const MAX_REVIEWS = 4000;

  const uid = (p) => (p || 'x') + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);

  const DEFAULTS = () => ({
    v: 1,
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
      lastActiveDay: null
    },
    subjects: [],
    sources: [],
    cards: [],
    reviews: [],
    sessions: [],
    days: {},
    plans: []
  });

  let state = null;
  let saveTimer = null;
  let listeners = [];

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = Object.assign(DEFAULTS(), parsed);
        state.profile = Object.assign(DEFAULTS().profile, parsed.profile || {});
        state.subjects = parsed.subjects || [];
        state.cards = parsed.cards || [];
        state.reviews = parsed.reviews || [];
        state.sessions = parsed.sessions || [];
        state.days = parsed.days || {};
        state.sources = parsed.sources || [];
        state.plans = parsed.plans || [];
        return state;
      }
    } catch (e) {
      console.warn('load failed', e);
    }
    state = DEFAULTS();
    return state;
  }

  function get() { if (!state) load(); return state; }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 200);
    listeners.forEach((f) => { try { f(state); } catch (e) {} });
  }

  function flush() {
    clearTimeout(saveTimer);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.warn('save failed', e);
      if (root.UI && root.UI.toast) root.UI.toast('مساحة التخزين اتملّت — اعمل نسخة احتياطية من «تقدّمي»');
      return false;
    }
  }

  function onChange(fn) { listeners.push(fn); }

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
      createdAt: Date.now()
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
    save();
  }
  function subjectCards(id) { return get().cards.filter((c) => c.subjectId === id && !c.suspended); }

  /* ---------- cards ---------- */
  function addCard(card) {
    const s = get();
    const c = Object.assign({
      id: uid('c'),
      subjectId: null, sourceId: null, q: '', a: '', kind: 'cloze', term: '', heading: '', src: '',
      conf: 1, suspended: false, createdAt: Date.now(), edited: false,
      srs: { S: 0, D: 0, due: Date.now(), reps: 0, lapses: 0, last: 0, lastG: -1 },
      hist: { ok: 0, again: 0 }
    }, card);
    if (!c.srs) c.srs = { S: 0, D: 0, due: Date.now(), reps: 0, lapses: 0, last: 0, lastG: -1 };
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
    const item = Object.assign({ id: uid('src'), createdAt: Date.now(), chars: 0, cards: 0 }, src);
    s.sources.push(item);
    save();
    return item;
  }
  function removeSource(id) {
    const s = get();
    s.sources = s.sources.filter((x) => x.id !== id);
    s.cards = s.cards.filter((c) => c.sourceId !== id);
    save();
  }

  /* ---------- activity ---------- */
  function logReview(cardId, subjectId, grade, ms) {
    const s = get();
    s.reviews.push({ t: Date.now(), c: cardId, s: subjectId, g: grade, ms: ms || 0 });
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
    if (s.sessions.length > 800) s.sessions = s.sessions.slice(-800);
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
    // today counts only if already active; otherwise start from yesterday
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
    KEY, uid, get, load, save, flush, onChange, dayKey, startOfDay, addDays, daysBetween,
    PALETTE, addSubject, getSubject, updateSubject, removeSubject, subjectCards,
    addCard, addCards, getCard, updateCard, removeCard, addSource, removeSource,
    logReview, logMinutes, todayStats, streak, heatSeries, exportJSON, importJSON, reset
  };
})(typeof window !== 'undefined' ? window : globalThis);
