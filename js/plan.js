/* راسخ — plan.js : خريطة الضعف، منحنى النسيان، خطة ليلة الامتحان */
(function (root) {
  'use strict';
  const SRS = root.SRS;
  const DAY = 86400000;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function cardsOf(subjectId, all) {
    return (all || root.Store.get().cards).filter((c) => c.subjectId === subjectId && !c.suspended);
  }

  function subjectStats(subjectId, now) {
    now = now || Date.now();
    const cards = cardsOf(subjectId);
    let due = 0, fresh = 0, sumM = 0, ok = 0, n = 0;
    const terms = {};
    cards.forEach((c) => {
      if (SRS.isNew(c)) fresh++;
      else if (SRS.isDue(c, now)) due++;
      const m = SRS.mastery(c);
      sumM += m;
      n += c.hist.ok + c.hist.again;
      ok += c.hist.ok;
      const key = c.term || c.heading || 'عام';
      const t = terms[key] || (terms[key] = { term: key, cards: 0, sum: 0, due: 0 });
      t.cards++; t.sum += m;
      if (SRS.isDue(c, now) || SRS.isNew(c)) t.due++;
    });
    const termList = Object.keys(terms).map((k) => ({
      term: k, cards: terms[k].cards, due: terms[k].due,
      mastery: terms[k].sum / terms[k].cards,
      risk: 1 - terms[k].sum / terms[k].cards
    })).sort((a, b) => b.risk - a.risk);
    return {
      cards: cards.length, due, fresh, terms: termList,
      mastery: cards.length ? sumM / cards.length : 0,
      retention: n ? ok / n : 0
    };
  }

  function forgettingCurve(subjectId, days, now) {
    now = now || Date.now();
    days = days || 7;
    const cards = cardsOf(subjectId).filter((c) => !SRS.isNew(c));
    const out = [];
    for (let d = 0; d <= days; d++) {
      const t = now + d * DAY;
      let sum = 0;
      cards.forEach((c) => {
        const el = (t - c.srs.last) / DAY;
        sum += SRS.retrievability(c.srs.S, el);
      });
      out.push(cards.length ? sum / cards.length : 1);
    }
    return out;
  }

  function riskLabel(m) {
    if (m < 0.35) return { t: 'ضعيف', cls: 'due' };
    if (m < 0.6) return { t: 'متوسط', cls: 'warn' };
    if (m < 0.82) return { t: 'كويس', cls: 'ok' };
    return { t: 'راسخ', cls: 'ok' };
  }

  function triage(cards, capacity, now) {
    now = now || Date.now();
    const ranked = cards.slice().sort((a, b) => SRS.risk(b, now) - SRS.risk(a, now));
    return { take: ranked.slice(0, capacity), rest: ranked.slice(capacity) };
  }

  const fmtTime = (ts) => {
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };

  /* build an hour-by-hour plan from now until the exam */
  function buildExamPlan(opts) {
    const now = opts.now || Date.now();
    const examAt = opts.examAt;
    const subjectIds = opts.subjectIds || [];
    const includeSleep = opts.sleep !== false;
    const all = root.Store.get();
    const subjects = all.subjects.filter((s) => subjectIds.includes(s.id));
    if (!subjects.length || !examAt || examAt <= now) return null;

    const totalMin = Math.floor((examAt - now) / 60000);
    const blocks = [];
    const CARDS_PER_BLOCK = 18;

    // pools: subject + its cards ranked by risk
    const pools = subjects.map((s) => {
      const cards = cardsOf(s.id);
      const st = subjectStats(s.id, now);
      const ranked = cards.slice().sort((a, b) => SRS.risk(b, now) - SRS.risk(a, now));
      const weight = (1.15 - st.mastery) * (s.credits || 1);
      return { subject: s, ranked, weight, mastery: st.mastery, due: st.due + st.fresh, cursor: 0, quota: 0 };
    });
    const dueTotal = pools.reduce((a, p) => a + p.ranked.length, 0);

    // sleep window: 5h, ending 2h before the exam, only if there is room
    let sleepMin = 0;
    let sleepStart = 0, sleepEnd = 0;
    if (includeSleep && totalMin > 9 * 60) {
      const end = examAt - 2 * 3600000;
      const start = end - 5 * 3600000;
      if (start > now + 45 * 60000) { sleepMin = 300; sleepStart = start; sleepEnd = end; }
    }

    // the final stretch ends 30 min before the exam
    const finalEnd = examAt - 30 * 60000;
    const studyEnd = finalEnd - 5 * 60000;

    const segments = sleepMin ? [[now, sleepStart], [sleepEnd, studyEnd]] : [[now, studyEnd]];

    // how many focus blocks are worth building
    const maxUseful = Math.max(1, Math.ceil(dueTotal / CARDS_PER_BLOCK));
    const planned = [];
    let sinceBreak = 0;
    segments.forEach(([a, b]) => {
      let t = a;
      while (t + 25 * 60000 <= b && planned.length < maxUseful) {
        planned.push({ start: t, end: t + 25 * 60000 });
        t += 25 * 60000;
        sinceBreak++;
        const brk = sinceBreak % 4 === 0 ? 20 : 5;
        if (t + brk * 60000 > b) break;
        t += brk * 60000;
      }
    });

    const capacity = planned.length * CARDS_PER_BLOCK;
    const totalWeight = pools.reduce((a, p) => a + p.weight, 0) || 1;
    pools.forEach((p) => { p.quota = Math.round((p.weight / totalWeight) * capacity); });
    let diff = capacity - pools.reduce((a, p) => a + p.quota, 0);
    let guard = 0;
    while (diff !== 0 && pools.length && guard++ < 500) {
      const p = pools[guard % pools.length];
      if (diff > 0) { p.quota++; diff--; }
      else if (p.quota > 0) { p.quota--; diff++; }
    }

    planned.forEach((fb, idx) => {
      let pool = pools.filter((p) => p.quota > 0 && p.cursor < p.ranked.length).sort((a, b) => b.quota - a.quota)[0];
      if (!pool) pool = pools.slice().filter((p) => p.cursor < p.ranked.length).sort((a, b) => a.mastery - b.mastery)[0];
      if (!pool) return;
      const take = Math.min(CARDS_PER_BLOCK, Math.max(1, pool.quota || CARDS_PER_BLOCK), pool.ranked.length - pool.cursor);
      const slice = pool.ranked.slice(pool.cursor, pool.cursor + take);
      pool.cursor += take;
      pool.quota = Math.max(0, pool.quota - take);
      const terms = {};
      slice.forEach((c) => { const k = c.term || c.heading || 'عام'; terms[k] = (terms[k] || 0) + 1; });
      const topTerm = Object.keys(terms).sort((a, b) => terms[b] - terms[a])[0] || '';
      blocks.push({
        kind: 'focus', start: fb.start, end: fb.end, subjectId: pool.subject.id,
        subjectName: pool.subject.name, term: topTerm, cardIds: slice.map((c) => c.id),
        cards: slice.length, done: false, index: idx
      });
      const next = planned[idx + 1];
      if (next) {
        const gap = Math.round((next.start - fb.end) / 60000);
        if (gap >= 4) {
          blocks.push({ kind: 'break', start: fb.end, end: next.start, label: gap >= 15 ? 'بريك طويل' : 'بريك', note: gap >= 15 ? 'قوم اتمشى واشرب مية — الدماغ بتثبّت وقت الراحة' : 'بريك قصير: ابعد عن الشاشة' });
        }
      }
    });

    if (sleepMin) {
      blocks.push({ kind: 'sleep', start: sleepStart, end: sleepEnd, label: 'نوم', note: '5 ساعات نوم قبل الامتحان — النوم بيثبّت اللي ذاكرته' });
    }

    const covered = blocks.filter((b) => b.kind === 'focus').reduce((a, b) => a + b.cards, 0);
    if (finalEnd > now) {
      const lastEnd = blocks.filter((b) => b.kind === 'focus').reduce((a, b) => Math.max(a, b.end), now);
      const fStart = Math.max(lastEnd, finalEnd - 25 * 60000);
      if (finalEnd - fStart >= 8 * 60000) {
        blocks.push({ kind: 'final', start: fStart, end: finalEnd, label: 'مراجعة أخيرة', note: 'اقرا الأضعف بس، واكتب على ورقة اللي فاكره من غير ما تبص' });
      }
    }
    blocks.push({ kind: 'exam', start: examAt, end: examAt, label: 'الامتحان', note: 'بالتوفيق يا علي 🤍' });
    blocks.sort((a, b) => a.start - b.start);

    return {
      id: root.Store.uid('p'),
      createdAt: now, examAt, subjectIds,
      blocks, capacity, covered, dueTotal,
      studyMinutes: Math.round(planned.length * 25),
      sleepMinutes: sleepMin,
      warnings: buildWarnings({ covered, dueTotal, focusBlocks: planned, sleepMin, totalMin, pools })
    };
  }

  function buildWarnings(x) {
    const w = [];
    if (x.dueTotal > x.covered) {
      w.push('عندك ' + x.dueTotal + ' بطاقة، والوقت يكفي ' + x.covered + '. الخطة بترتبهم بالأضعف الأول، والباقي هيتأجل — ده أذكى من إنك تحاول تلمّ كل حاجة.');
    }
    if (!x.focusBlocks.length) w.push('الوقت ضيق جدًا — الخطة هتكون مراجعة سريعة بس. ذاكر الأضعف واقفل الباقي.');
    if (x.totalMin > 8 * 60 && !x.sleepMin) w.push('مفيش نوم في الخطة. لو تقدر تنام ولو 3 ساعات، ده هيحسّن استدعاءك أكتر من ساعة مذاكرة زيادة.');
    if (x.pools && x.pools.some((p) => p.mastery < 0.3)) {
      const weak = x.pools.filter((p) => p.mastery < 0.3).map((p) => p.subject.name).join(' و');
      w.push(weak + ' أضعف مادة عندك — خدت وقت أكبر في الخطة.');
    }
    return w;
  }

  root.Plan = { subjectStats, forgettingCurve, riskLabel, triage, buildExamPlan, fmtTime, cardsOf };
})(typeof window !== 'undefined' ? window : globalThis);
