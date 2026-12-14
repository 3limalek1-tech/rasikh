/* راسخ — insight2.js : خريطة الأخطاء، ثبات المعلومة، حاسبة النجاح، أقل حاجة تنجح، طريق المنهج، ذاكرة الامتحانات */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI, P = root.Plan;
  const I = root.Insight || (root.Insight = {});
  const esc = (s) => U.esc(s);
  const DAY = 86400000;

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  /* ============ خريطة الأخطاء: الفصل مش المادة ============ */
  I.mistakes = function () {
    const st = S.get();
    const rows = [];
    st.subjects.forEach((s) => {
      const cards = st.cards.filter((c) => c.subjectId === s.id && !c.suspended);
      if (!cards.length) return;
      const by = {};
      cards.forEach((c) => {
        const k = c.heading || c.term || 'بدون فصل';
        const b = by[k] || (by[k] = { k, n: 0, m: 0, wrong: 0, seen: 0 });
        b.n++; b.m += SR.mastery(c);
        b.wrong += (c.hist && c.hist.again) || 0;
        b.seen += ((c.hist && (c.hist.ok + c.hist.again)) || 0);
      });
      Object.keys(by).forEach((k) => {
        const b = by[k];
        rows.push({ subject: s, chapter: k, n: b.n, mastery: b.m / b.n, rate: b.seen ? b.wrong / b.seen : 0, wrong: b.wrong, seen: b.seen });
      });
    });
    rows.sort((a, b) => b.rate - a.rate || a.mastery - b.mastery);

    let h = '<div class="stack">';
    if (!rows.length) {
      h += '<div class="empty"><div class="glyph">🗺️</div><h3>محتاج محتوى الأول</h3><p>الفصول بتتكوّن من عناوين المحاضرات اللي تستوردها.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div></div>';
      return view(h);
    }
    const worst = rows[0];
    h += '<section class="card hero"><div class="kicker">فين بتغلط بالظبط</div>' +
      '<h2 style="font-size:20px;margin-top:3px">' + esc(worst.chapter) + '</h2>' +
      '<p class="small muted" style="margin-top:4px">' + esc(worst.subject.name) + ' · نسبة الخطأ ' + Math.round(worst.rate * 100) + '% في ' + worst.n + ' بطاقة. ابدأ من هنا مش من أول المنهج.</p></section>';
    h += '<div class="card">';
    rows.slice(0, 24).forEach((r) => {
      const pct = Math.round(r.rate * 100);
      const col = pct >= 45 ? 'var(--rose)' : pct >= 25 ? 'var(--gold)' : 'var(--green)';
      h += '<div class="chaprow" data-sub="' + r.subject.id + '" data-ch="' + esc(r.chapter) + '">' +
        '<div class="row between"><span class="small" style="font-weight:600">' + esc(r.chapter) + '</span>' +
        '<span class="xs" style="color:' + col + '">' + pct + '% خطأ</span></div>' +
        '<div class="bar" style="margin:5px 0 3px"><i style="width:' + Math.max(3, pct) + '%;background:' + col + '"></i></div>' +
        '<div class="xs muted">' + esc(r.subject.emoji + ' ' + r.subject.name) + ' · ' + r.n + ' بطاقة · ' + Math.round(r.mastery * 100) + '% إتقان</div></div>';
    });
    h += '</div><p class="xs muted" style="text-align:center">دوس على أي فصل تذاكره لوحده</p></div>';
    view(h, (v) => {
      v.querySelectorAll('[data-ch]').forEach((b) => (b.onclick = () => {
        const cards = S.get().cards.filter((c) => c.subjectId === b.dataset.sub && (c.heading || c.term || 'بدون فصل') === b.dataset.ch && !c.suspended);
        if (cards.length) root.Review.start({ cardIds: cards.map((c) => c.id) });
      }));
    });
  };

  /* ============ ثبات المعلومة: يوم ورا يوم ============ */
  I.retention = function () {
    const st = S.get();
    const now = Date.now();
    const byCard = {};
    st.reviews.forEach((r) => { (byCard[r.c] = byCard[r.c] || []).push(r); });
    Object.keys(byCard).forEach((k) => byCard[k].sort((a, b) => a.t - b.t));

    const dayStats = {};
    let realPass = 0, realN = 0;
    const buckets = { 'أقل من يوم': [0, 0], '١-٣ أيام': [0, 0], '٤-٧ أيام': [0, 0], '٨-١٤ يوم': [0, 0], 'أكتر من ١٤': [0, 0] };

    Object.keys(byCard).forEach((cid) => {
      const rs = byCard[cid];
      for (let i = 1; i < rs.length; i++) {
        const gap = (rs[i].t - rs[i - 1].t) / DAY;
        if (gap < 0.5) continue;
        const pass = rs[i].g >= 2;
        realPass += pass ? 1 : 0; realN++;
        const key = gap < 1 ? 'أقل من يوم' : gap < 4 ? '١-٣ أيام' : gap < 8 ? '٤-٧ أيام' : gap < 15 ? '٨-١٤ يوم' : 'أكتر من ١٤';
        buckets[key][0] += pass ? 1 : 0; buckets[key][1]++;
        const dk = S.dayKey(rs[i].t);
        const d = dayStats[dk] || (dayStats[dk] = { pass: 0, n: 0 });
        d.pass += pass ? 1 : 0; d.n++;
      }
    });

    const days = Object.keys(dayStats).sort();
    const last7 = days.slice(-7);
    const avg7 = last7.length ? last7.reduce((a, k) => a + dayStats[k].pass / dayStats[k].n, 0) / last7.length : 0;
    const today = dayStats[S.dayKey()] || null;
    const yest = dayStats[S.dayKey(now - DAY)] || null;

    let h = '<div class="stack">';
    h += '<section class="card hero"><div class="kicker">ثبات المعلومة</div>' +
      '<h2 style="font-size:20px;margin-top:3px">' + (realN ? Math.round((realPass / realN) * 100) + '% بتفضل معاك' : 'لسه محتاج مراجعات') + '</h2>' +
      '<p class="small muted" style="margin-top:4px">ده مش نسبة إجابات صح — ده نسبة البطاقات اللي افتكرتها بعد يوم أو أكتر. ده الرقم اللي بيقولك المعلومة راسخة ولا بتتبخر.</p>' +
      '<div class="tiles" style="margin-top:12px"><div class="tile"><div class="v">' + (today ? Math.round((today.pass / today.n) * 100) + '%' : '—') + '</div><div class="k">النهاردة</div></div>' +
      '<div class="tile teal"><div class="v">' + (yest ? Math.round((yest.pass / yest.n) * 100) + '%' : '—') + '</div><div class="k">امبارح</div></div>' +
      '<div class="tile gold"><div class="v">' + Math.round(avg7 * 100) + '%</div><div class="k">متوسط أسبوع</div></div></div>' +
      '</section>';

    h += '<section class="card"><div class="card-h"><h3>كل ما الفترة تطول</h3></div>';
    Object.keys(buckets).forEach((k) => {
      const [p, n] = buckets[k];
      const pct = n ? Math.round((p / n) * 100) : 0;
      const col = pct >= 80 ? 'var(--green)' : pct >= 60 ? 'var(--gold)' : 'var(--rose)';
      h += '<div style="margin-bottom:10px"><div class="row between xs"><span>' + k + '</span><span class="muted">' + (n ? pct + '% من ' + n : 'لسه') + '</span></div>' +
        '<div class="bar" style="margin-top:4px"><i style="width:' + (n ? Math.max(3, pct) : 0) + '%;background:' + col + '"></i></div></div>';
    });
    h += '<p class="xs muted">لو الرقم بينزل بسرعة مع الوقت، معناها إنك بتحفظ مش بتفهم — والحل إنك تشرحها لنفسك، مش تعيدها أكتر.</p></section>';

    if (days.length > 1) {
      h += '<section class="card"><div class="card-h"><h3>آخر أيام</h3></div>' +
        days.slice(-10).map((k) => {
          const d = dayStats[k];
          const pct = Math.round((d.pass / d.n) * 100);
          return '<div class="row between" style="padding:4px 0"><span class="small">' + U.arDate(new Date(k).getTime(), true) + '</span>' +
            '<span class="small" style="color:' + (pct >= 75 ? 'var(--green)' : pct >= 55 ? 'var(--gold)' : 'var(--rose)') + '">' + pct + '% <span class="xs muted">(' + d.n + ')</span></span></div>';
        }).join('') + '</section>';
    }
    h += '</div>';
    view(h);
  };

  root.Insight = I;
})(typeof window !== 'undefined' ? window : globalThis);
