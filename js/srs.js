/* راسخ — srs.js : جدولة التكرار المتباعد (FSRS-4.5 مبسّط) */
(function (root) {
  'use strict';
  const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  const DECAY = -0.5;
  const FACTOR = 19 / 81;
  const DAY = 86400000;
  const MAX_S = 365;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const GRADES = [
    { g: 0, key: 'again', label: 'نسيت', cls: 'g0' },
    { g: 1, key: 'hard', label: 'صعب', cls: 'g1' },
    { g: 2, key: 'good', label: 'تمام', cls: 'g2' },
    { g: 3, key: 'easy', label: 'سهل', cls: 'g3' }
  ];

  function retrievability(S, elapsedDays) {
    if (!S || S <= 0) return 0;
    const t = Math.max(0, elapsedDays);
    return Math.pow(1 + FACTOR * (t / S), DECAY);
  }
  function elapsedDays(srs, now) {
    if (!srs.last) return 0;
    return Math.max(0, (now - srs.last) / DAY);
  }
  function initS(g) { return Math.max(0.12, W[clamp(g, 1, 4) - 1]); }
  function initD(g) { return clamp(W[4] - Math.exp(W[5] * (clamp(g, 1, 4) - 1)) + 1, 1, 10); }

  function nextS(S, D, R, g) {
    if (g === 1) {
      return clamp(W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)), 0.12, Math.max(0.12, S));
    }
    const hard = g === 2 ? W[15] : 1;
    const easy = g === 4 ? W[16] : 1;
    const inc = Math.exp(W[8]) * (11 - D) * Math.pow(Math.max(S, 0.1), -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * hard * easy;
    return clamp(S * (1 + inc), 0.12, MAX_S);
  }
  function nextD(D, g) {
    const Dp = D - W[6] * (g - 3);
    return clamp(W[7] * initD(4) + (1 - W[7]) * Dp, 1, 10);
  }

  /* review a card's srs object with grade g (1..4) */
  function schedule(srs, g, now) {
    now = now || Date.now();
    g = clamp(Math.round(g), 1, 4);
    const isNew = !srs.reps;
    const R = isNew ? 0.9 : retrievability(srs.S, elapsedDays(srs, now));
    let S, D;
    if (isNew) { S = initS(g); D = initD(g); }
    else { S = nextS(srs.S, srs.D, R, g); D = nextD(srs.D, g); }
    if (g === 1 && !isNew) srs.lapses = (srs.lapses || 0) + 1;
    srs.S = Math.round(S * 1000) / 1000;
    srs.D = Math.round(D * 1000) / 1000;
    srs.reps = (srs.reps || 0) + 1;
    srs.last = now;
    srs.lastG = g;
    let due;
    if (g === 1) due = now + 10 * 60000;
    else due = now + Math.max(1, Math.round(S)) * DAY;
    srs.due = due;
    return { S: srs.S, D: srs.D, due, days: Math.max(0, (due - now) / DAY) };
  }

  function intervalDays(srs, g, now) {
    const copy = Object.assign({}, srs);
    const r = schedule(copy, g, now || Date.now());
    return r.days;
  }

  function label(days, srs) {
    if (days <= 0) return 'دلوقتي';
    const mins = days * 1440;
    if (mins < 60) return Math.round(mins / 5) * 5 + ' د';
    if (days < 1) return Math.round(days * 24) + ' س';
    if (days < 1.6) return 'بكرة';
    if (days < 3.5) return Math.round(days) + ' أيام';
    if (days < 8) return Math.round(days) + ' أيام';
    if (days < 26) return Math.round(days / 7) + ' أسابيع';
    if (days < 320) return Math.round(days / 30) + ' شهور';
    return 'سنة';
  }

  function mastery(card) {
    const s = card.srs || {};
    const base = 1 - Math.exp(-(s.S || 0) / 26);
    const n = (card.hist && (card.hist.ok + card.hist.again)) || 0;
    const acc = n ? (card.hist.ok + 0.5) / (n + 1) : 0.4;
    const pen = Math.min(0.25, (s.lapses || 0) * 0.06);
    return clamp(0.62 * base + 0.38 * acc - pen, 0, 1);
  }

  function isNew(card) { return !card.srs || !card.srs.reps; }
  function isDue(card, now) { return !isNew(card) && card.srs.due <= (now || Date.now()); }
  function risk(card, now) {
    now = now || Date.now();
    if (isNew(card)) return 0.55;
    const R = retrievability(card.srs.S, elapsedDays(card.srs, now));
    return 1 - R;
  }

  /* build the daily queue: due first (most at risk), new cards up to limit, light interleaving by subject */
  function buildQueue(cards, opts) {
    const now = (opts && opts.now) || Date.now();
    const newLimit = opts && typeof opts.newLimit === 'number' ? opts.newLimit : 8;
    const maxCards = (opts && opts.max) || 400;
    const filterSubject = opts && opts.subjectId;
    const filterTerm = opts && opts.term;
    const pool = cards.filter((c) => !c.suspended &&
      (!filterSubject || c.subjectId === filterSubject) &&
      (!filterTerm || c.term === filterTerm));

    const due = pool.filter((c) => isDue(c, now));
    const fresh = pool.filter(isNew);
    const later = pool.filter((c) => !isNew(c) && !isDue(c, now));

    due.sort((a, b) => {
      const ra = risk(a, now) + (a.srs.lapses || 0) * 0.04;
      const rb = risk(b, now) + (b.srs.lapses || 0) * 0.04;
      return rb - ra;
    });
    fresh.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

    let picked = due.slice();
    const freshTake = fresh.slice(0, newLimit);
    picked = picked.concat(freshTake);

    // if nothing due and nothing new: pull the weakest 20 later cards so the app is never a dead end
    if (!picked.length) {
      later.sort((a, b) => risk(b, now) - risk(a, now));
      picked = later.slice(0, 12);
    }
    picked = interleave(picked);
    return picked.slice(0, maxCards);
  }

  /* round-robin by subject so one course doesn't dominate a session */
  function interleave(list) {
    const by = {};
    list.forEach((c) => { (by[c.subjectId] = by[c.subjectId] || []).push(c); });
    const keys = Object.keys(by);
    const out = [];
    let i = 0;
    while (out.length < list.length) {
      let added = false;
      keys.forEach((k) => {
        if (by[k][i]) { out.push(by[k][i]); added = true; }
      });
      i++;
      if (!added) break;
    }
    return out;
  }

  root.SRS = {
    GRADES, DAY, schedule, intervalDays, label, retrievability, elapsedDays,
    mastery, isNew, isDue, risk, buildQueue, interleave
  };
})(typeof window !== 'undefined' ? window : globalThis);
