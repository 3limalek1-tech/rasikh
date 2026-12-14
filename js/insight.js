/* راسخ — insight.js : ورقة الغلطات، حائط المفاهيم، أرشيف الإتقان، كلماتي */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI;
  const I = {};
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  /* ---------- ورقة الغلطات: تتكوّن من غلطاته هو ---------- */
  function wrongCards() {
    const st = S.get();
    return st.cards.filter((c) => !c.suspended && ((c.hist && c.hist.again > 0) || (c.srs && c.srs.lapses > 0) || S.reasonsOf(c.id)))
      .map((c) => {
        const r = S.reasonsOf(c.id) || {};
        const score = (c.hist.again || 0) * 2 + (c.srs.lapses || 0) * 3 + (r.understand || 0) * 1.5 + (r.forgot || 0);
        return { c, score };
      })
      .sort((a, b) => b.score - a.score);
  }

  I.cheat = function () {
    const st = S.get();
    const rows = wrongCards();
    let h = '<div class="stack">';
    h += '<section class="card hero"><div class="kicker">ورقة الغلطات</div>' +
      '<h2 style="font-size:20px;margin-top:3px">' + (rows.length ? rows.length + ' حاجة بتغلط فيها' : 'لسه مغلطتش — دي حاجة حلوة') + '</h2>' +
      '<p class="small muted" style="margin-top:4px">الورقة دي بتتبني من غلطاتك انت بس. مش كل المنهج — الحاجات اللي دماغك بتفلت منها.</p>' +
      (rows.length ? '<div class="hero-actions"><button class="btn primary" data-act="print">اطبعها</button>' +
        '<button class="btn" data-act="study">ذاكرها كلها</button></div>' : '') + '</section>';

    if (rows.length) {
      const bySub = {};
      rows.forEach((r) => { const k = r.c.subjectId || 'none'; (bySub[k] = bySub[k] || []).push(r); });
      Object.keys(bySub).forEach((k) => {
        const sub = S.getSubject(k);
        h += '<section class="card"><div class="card-h"><h3>' + esc(sub ? sub.emoji + ' ' + sub.name : 'بدون مادة') + '</h3>' +
          '<span class="grow"></span><span class="badge">' + bySub[k].length + '</span></div>';
        bySub[k].slice(0, 40).forEach((r) => {
          const tr = S.topReason(r.c.id);
          h += '<div class="cheatrow"><div class="cheatq" dir="auto">' + esc(r.c.q) + '</div>' +
            '<div class="cheata">' + esc(r.c.a).replace(/\n/g, ' · ') + '</div>' +
            '<div class="cheatmeta">' + (r.c.hist.again ? '<span class="badge due">غلطتها ' + r.c.hist.again + '</span>' : '') +
            (tr ? '<span class="badge">' + esc(tr.meta.short) + '</span>' : '') +
            (r.c.heading ? '<span class="badge">' + esc(r.c.heading) + '</span>' : '') + '</div></div>';
        });
        h += '</section>';
      });
      h += '<p class="xs muted" style="text-align:center">لو طبعت الورقة، اقراها بصوت عالي قبل الامتحان — ده أقوى من قراءة سايلة.</p>';
    } else {
      h += '<div class="empty"><div class="glyph">📄</div><h3>الورقة فاضية</h3><p>أول ما تغلط في بطاقة، هتظهر هنا لوحدها.</p><a class="btn primary" href="#/practice">ابدأ تمرين</a></div>';
    }
    h += '</div>';
    view(h, (v) => {
      const p = v.querySelector('[data-act="print"]');
      if (p) p.onclick = () => printSheet(rows);
      const s = v.querySelector('[data-act="study"]');
      if (s) s.onclick = () => root.Review.start({ cardIds: rows.slice(0, 30).map((r) => r.c.id) });
    });
  };

  function printSheet(rows) {
    const st = S.get();
    let html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>ورقة غلطاتي — راسخ</title>' +
      '<style>body{font-family:system-ui,sans-serif;padding:18px;color:#111;line-height:1.6}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:18px 0 6px;border-bottom:1px solid #ccc;padding-bottom:3px}' +
      '.r{margin:0 0 9px;page-break-inside:avoid}.q{font-weight:700;font-size:13px}.a{font-size:12.5px;color:#333}.m{font-size:10px;color:#777}' +
      '@media print{body{padding:6px}}</style></head><body><h1>ورقة غلطاتي — ' + U.arDate(Date.now(), true) + '</h1>' +
      '<div style="font-size:11px;color:#666">' + rows.length + ' حاجة، من غلطاتي في راسخ</div>';
    const bySub = {};
    rows.forEach((r) => { const k = r.c.subjectId || 'none'; (bySub[k] = bySub[k] || []).push(r); });
    Object.keys(bySub).forEach((k) => {
      const sub = S.getSubject(k);
      html += '<h2>' + U.esc(sub ? sub.name : 'عام') + '</h2>';
      bySub[k].forEach((r) => {
        html += '<div class="r"><div class="q">' + U.esc(r.c.q) + '</div><div class="a">' + U.esc(r.c.a).replace(/\n/g, ' · ') + '</div>' +
          (r.c.hist.again ? '<div class="m">غلطتها ' + r.c.hist.again + ' مرة</div>' : '') + '</div>';
      });
    });
    html += '</body></html>';
    const w = window.open('', '_blank');
    if (!w) { U.toast('المتصفح منع فتح نافذة الطباعة'); return; }
    w.document.write(html);
    w.document.close();
    setTimeout(() => { try { w.print(); } catch (e) {} }, 400);
  }

  /* ---------- حائط المفاهيم ---------- */
  I.wall = function (subjectId) {
    const st = S.get();
    const now = Date.now();
    const cards = st.cards.filter((c) => !c.suspended && (!subjectId || c.subjectId === subjectId));
    if (!cards.length) {
      view('<div class="empty"><div class="glyph">🧱</div><h3>الحائط فاضي</h3><p>ضيف محتوى الأول.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const items = cards.map((c) => ({
      id: c.id, term: c.term || c.heading || (c.q || '').slice(0, 26),
      m: SR.mastery(c), subject: S.getSubject(c.subjectId)
    })).sort((a, b) => a.m - b.m);
    const open = items.filter((x) => x.m < 0.8);
    const done = items.filter((x) => x.m >= 0.8);

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">حائط المفاهيم</div>' +
        '<h2 style="font-size:20px;margin-top:3px">' + open.length + ' مفهوم لسه مش راسخ</h2>' +
        '<p class="small muted" style="margin-top:4px">كل مفهوم بيروح من الحائط لما يرسخ. الحائط بيقصر لوحده — وده أحسن مؤشر إنك بتتقدم.</p>' +
        '<div class="tiles" style="margin-top:12px"><div class="tile"><div class="v">' + open.length + '</div><div class="k">فاضل</div></div>' +
        '<div class="tile teal"><div class="v">' + done.length + '</div><div class="k">راسخ</div></div></div>' +
      '</section>' +
      '<div class="wall">' + open.map((x) =>
        '<button class="brick" data-id="' + x.id + '" style="--bc:' + (x.subject ? x.subject.color : '#8b5cff') + '">' +
          '<span class="bt">' + esc(x.term.slice(0, 40)) + '</span>' +
          '<span class="bm">' + Math.round(x.m * 100) + '%</span></button>').join('') + '</div>';
    if (done.length) {
      h += '<div class="section-head"><h2>خرجوا من الحائط</h2></div><div class="wall done">' +
        done.slice(-30).reverse().map((x) => '<span class="brick ghostb" style="--bc:' + (x.subject ? x.subject.color : '#3ddc97') + '">' +
          '<span class="bt">' + esc(x.term.slice(0, 40)) + '</span><span class="bm">✓</span></span>').join('') + '</div>';
    }
    h += '</div>';
    view(h, (v) => {
      v.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => {
        const card = S.getCard(b.dataset.id);
        if (card) root.Review.start({ cardIds: [card.id] });
      }));
    });
  };

  /* ---------- أرشيف الإتقان ---------- */
  I.archive = function () {
    const st = S.get();
    const list = st.mastered.slice().sort((a, b) => b.t - a.t);
    let h = '<div class="stack">';
    if (!list.length) {
      h += '<div class="empty"><div class="glyph">🏛️</div><h3>الأرشيف لسه فاضي</h3><p>أول ما بطاقة توصل ٨٠٪ إتقان، هتتسجل هنا بالتاريخ — عشان ترجعله في يوم وحش وتشوف قد إيه عملت.</p><a class="btn primary" href="#/practice">ابدأ تمرين</a></div></div>';
      return view(h);
    }
    const byDay = {};
    list.forEach((m) => { const k = S.dayKey(m.t); (byDay[k] = byDay[k] || []).push(m); });
    h += '<section class="card hero"><div class="kicker">أرشيفك</div>' +
      '<h2 style="font-size:20px;margin-top:3px">' + list.length + ' حاجة راسخة</h2>' +
      '<p class="small muted" style="margin-top:4px">مش أرقام — دي حاجات كنت مش عارفها وبقيت عارفها.</p></section>';
    Object.keys(byDay).sort().reverse().forEach((k) => {
      const items = byDay[k];
      h += '<div class="tl-day"><span class="daypill">' + U.arDate(items[0].t, true) + '</span><span class="xs muted">' + items.length + ' حاجة</span></div>';
      h += '<div class="list">' + items.map((m) => {
        const sub = S.getSubject(m.subjectId);
        return '<button class="lrow" data-card="' + m.cardId + '"><span class="ico" style="background:rgba(61,220,151,.14);color:#3ddc97">✓</span>' +
          '<span class="t"><b>' + esc(m.q || m.term) + '</b><span>' + esc((sub ? sub.name : '') + (m.term ? ' · ' + m.term : '')) + '</span></span></button>';
      }).join('') + '</div>';
    });
    h += '</div>';
    view(h, (v) => {
      v.querySelectorAll('[data-card]').forEach((b) => (b.onclick = () => {
        const c = S.getCard(b.dataset.card);
        if (c) root.Review.start({ cardIds: [c.id] });
      }));
    });
  };

  /* ---------- كلماتي ---------- */
  I.words = function () {
    const st = S.get();
    const list = st.wordList.slice().sort((a, b) => (b.hits || 1) - (a.hits || 1));
    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">كلماتي</div>' +
        '<h2 style="font-size:20px;margin-top:3px">' + list.length + ' كلمة وقفت قصادك</h2>' +
        '<p class="small muted" style="margin-top:4px">كل كلمة هنا هي كلمة وقفت في سؤال وانت مش فاهمها. راجعها قبل الامتحان.</p></section>' +
      '<section class="card"><div class="row" style="gap:8px">' +
        '<input class="input grow" id="wEn" dir="ltr" placeholder="word">' +
        '<input class="input grow" id="wAr" placeholder="المعنى">' +
        '<button class="btn sm" data-act="add">ضيف</button></div></section>';
    if (!list.length) h += '<div class="empty"><div class="glyph">🔤</div><h3>لسه مفيش كلمات</h3><p>لما تدوس على أي كلمة إنجليزية في سؤال وتضيفها، هتظهر هنا.</p></div>';
    else h += '<div class="list">' + list.map((w) =>
      '<div class="lrow"><span class="ico" style="font-size:11px">EN</span><span class="t"><b dir="ltr" style="text-align:start;display:block">' + esc(w.en) + '</b>' +
      '<span>' + esc(w.ar || 'مش مترجمة') + (w.hits > 1 ? ' · وقفت ' + w.hits + ' مرات' : '') + '</span></span>' +
      '<button class="icon-btn" data-del="' + esc(w.en) + '" style="width:30px;height:30px" aria-label="حذف">' + U.icon('trash', 14) + '</button></div>').join('') + '</div>';
    h += '</div>';
    view(h, (v) => {
      v.querySelector('[data-act="add"]').onclick = () => {
        const en = D.getElementById('wEn').value.trim();
        const ar = D.getElementById('wAr').value.trim();
        if (!en) return;
        S.addWord(en, ar || root.Translate.lookup(en) || '');
        I.words();
      };
      v.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
        const st2 = S.get();
        st2.wordList = st2.wordList.filter((x) => x.en !== b.dataset.del);
        S.save(); I.words();
      }));
    });
  };

  root.Insight = I;
})(typeof window !== 'undefined' ? window : globalThis);
