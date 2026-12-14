/* راسخ — exam2.js : امتحان على ورق + إدخال الإجابات بعد الحل */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI, X = root.Exam;
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  X.paper = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">🖨️</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    const papers = st.papers.filter((p) => p.subjectId === sub.id);
    const paperMocks = st.mocks.filter((m) => m.subjectId === sub.id && m.mode === 'paper');

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">امتحان على ورق — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">اطبع، حل بالقلم، وارجع صحّح</h2>' +
        '<p class="small muted" style="margin-top:4px">الحل على ورق أقرب للامتحان الحقيقي من الشاشة. بعد ما تخلص، دخّل إجاباتك والتطبيق يصحّح ويجدول الغلط.</p></section>' +
      '<section class="card"><div class="row between" style="margin-bottom:10px"><span class="small">عدد الأسئلة</span>' +
        '<div class="seg" id="pSeg">' + [10, 15, 20, 30].map((n, i) => '<button data-n="' + n + '" class="' + (i === 1 ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
        '<button class="btn primary block" data-act="make">اعمل ورقة</button></section>';

    if (paperMocks.length) {
      h += '<div class="section-head"><h2>أوراق عملتها</h2></div><div class="list">' +
        paperMocks.slice(0, 8).map((m) => '<div class="lrow"><span class="ico">🖨️</span>' +
          '<span class="t"><b>' + m.items.length + ' سؤال · ' + U.arDate(m.t) + '</b><span>' + (m.score == null ? 'مستنية إجاباتك' : m.score + '٪') + '</span></span>' +
          '<button class="btn sm soft" data-enter="' + m.id + '">' + (m.score == null ? 'دخّل' : 'شوف') + '</button></div>').join('') + '</div>';
    }
    h += '<div class="chips">' + st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '</div>';

    view(h, (v) => {
      let count = 15;
      v.querySelectorAll('#pSeg button').forEach((b) => (b.onclick = () => {
        v.querySelectorAll('#pSeg button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on'); count = +b.dataset.n;
      }));
      v.querySelector('[data-act="make"]').onclick = () => {
        const style = papers[0] ? papers[0].analysis.top : 'true';
        const mock = X.build(sub.id, count, style);
        if (!mock) { U.toast('محتاج ٤ بطاقات على الأقل'); return; }
        const rec = S.addMock({ subjectId: sub.id, title: 'ورقة ' + U.arDate(Date.now()), items: mock.items, answers: {}, score: null, mode: 'paper' });
        printPaper(rec, sub);
        X.paper(sub.id);
      };
      v.querySelectorAll('[data-enter]').forEach((b) => (b.onclick = () => enter(b.dataset.enter)));
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/paper/' + b.dataset.sub; }));
    });
  };

  function printPaper(mock, sub) {
    let html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + U.esc(sub.name) + ' — امتحان</title>' +
      '<style>body{font-family:system-ui,sans-serif;padding:22px;color:#111;line-height:1.7;max-width:760px;margin:auto}' +
      'h1{font-size:20px;margin:0 0 2px}.meta{font-size:12px;color:#666;margin-bottom:14px}' +
      '.q{margin:0 0 14px;page-break-inside:avoid}.q b{font-size:13.5px}.o{font-size:13px;margin:2px 0 0 0;padding-right:18px}' +
      '.sheet{page-break-before:always}.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;font-size:12px}' +
      '.cell{border:1px solid #999;border-radius:6px;padding:5px;text-align:center}' +
      '@media print{body{padding:8px}}</style></head><body>' +
      '<h1>امتحان — ' + U.esc(sub.name) + '</h1>' +
      '<div class="meta">' + mock.items.length + ' سؤال · ' + U.arDate(Date.now(), true) + ' · من راسخ</div>';
    mock.items.forEach((it, i) => {
      html += '<div class="q"><b>' + (i + 1) + '. ' + U.esc(it.stem) + '</b>' +
        it.options.map((o, j) => '<div class="o">' + 'ABCD'[j] + ') ' + U.esc(o) + '</div>').join('') + '</div>';
    });
    html += '<div class="sheet"><h1>ورقة الإجابات</h1><div class="meta">حل على الورق، وبعدها دخّل إجاباتك في التطبيق عشان يصحّح.</div><div class="grid">';
    mock.items.forEach((it, i) => { html += '<div class="cell">' + (i + 1) + '<br>____</div>'; });
    html += '</div></div></body></html>';
    const w = window.open('', '_blank');
    if (!w) { U.toast('المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ'); return; }
    w.document.write(html);
    w.document.close();
    setTimeout(() => { try { w.print(); } catch (e) {} }, 500);
  }

  function enter(mockId) {
    const mock = S.getMock(mockId);
    if (!mock) return;
    const answers = Object.assign({}, mock.answers || {});
    let h = '<div class="stack"><section class="card"><div class="card-h"><h3>دخّل إجاباتك</h3></div>' +
      '<p class="xs muted" style="margin-bottom:10px">دوس على الحرف اللي اخترته لكل سؤال. سيب اللي مش عارفه فاضي.</p>';
    mock.items.forEach((it, i) => {
      h += '<div class="ansrow"><span class="qn">' + (i + 1) + '</span><div class="ansbtns">' +
        'ABCD'.split('').map((L, j) => '<button class="ansbtn ' + (answers[i] === j ? 'on' : '') + '" data-q="' + i + '" data-a="' + j + '">' + L + '</button>').join('') +
        '</div></div>';
    });
    h += '<button class="btn primary block" style="margin-top:12px" data-act="score">صحّح</button></section></div>';
    view(h, (v) => {
      v.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => {
        const qi = +b.dataset.q;
        answers[qi] = +b.dataset.a;
        v.querySelectorAll('[data-q="' + qi + '"]').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
      }));
      v.querySelector('[data-act="score"]').onclick = () => {
        let correct = 0;
        mock.items.forEach((it, i) => { if (answers[i] === it.correct) correct++; });
        const score = Math.round((correct / mock.items.length) * 100);
        S.updateMock(mock.id, { answers, score, finishedAt: Date.now() });
        mock.items.forEach((it, i) => {
          const c = S.getCard(it.cardId);
          if (!c || answers[i] == null) return;
          const ok = answers[i] === it.correct;
          SR.schedule(c.srs, ok ? 3 : 1, Date.now());
          c.hist = c.hist || { ok: 0, again: 0 };
          if (ok) c.hist.ok++; else c.hist.again++;
          S.logReview(c.id, c.subjectId, ok ? 2 : 0, 0, { mode: 'paper' });
        });
        U.toast('اتصحح: ' + score + '٪');
        location.hash = '#/paper/' + mock.subjectId;
      };
    });
  }

  root.Exam = X;
})(typeof window !== 'undefined' ? window : globalThis);
