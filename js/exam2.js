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
        if (!mock) { U.toast('محتاج 4 بطاقات على الأقل'); return; }
        const rec = S.addMock({ subjectId: sub.id, title: 'ورقة ' + U.arDate(Date.now()), items: mock.items, answers: {}, score: null, mode: 'paper' });
        printPaper(rec, sub);
        X.paper(sub.id);
      };
      v.querySelectorAll('[data-enter]').forEach((b) => (b.onclick = () => enter(b.dataset.enter)));
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/paper/' + b.dataset.sub; }));
    });
  };

  function nQs(n) { return n <= 10 ? n + ' أسئلة' : n + ' سؤال'; }

  function paperHtml(mock, sub) {
    let h = '<div class="paper" dir="rtl">' +
      '<div class="paper-head"><h1>امتحان — ' + U.esc(sub.name) + '</h1>' +
      '<div class="paper-meta">' + nQs(mock.items.length) + ' · ' + U.arDate(Date.now(), true) + ' · من راسخ</div>' +
      '<div class="paper-fields"><span>الاسم:</span><span>المجموعة:</span><span>الزمن: 45 دقيقة</span></div></div>' +
      '<ol class="paper-qs">';
    mock.items.forEach((it, i) => {
      h += '<li class="paper-q"><div class="stem">' + (i + 1) + '. ' + U.esc(it.stem) + '</div>' +
        '<ul class="opts">' + it.options.map((o, j) => '<li>' + 'ABCD'[j] + ') ' + U.esc(o) + '</li>').join('') + '</ul>' +
        '<div class="ansline">الإجابة: <span class="abox"></span></div></li>';
    });
    h += '</ol><section class="paper-sheet"><h2>ورقة الإجابات</h2>' +
      '<div class="paper-meta">حل على الورق، وبعدها دخّل إجاباتك في التطبيق عشان يصحّح.</div>' +
      '<div class="paper-grid">' + mock.items.map((it, i) => '<div class="cell"><b>' + (i + 1) + '</b>____</div>').join('') + '</div>' +
      '</section><div class="paper-foot">راسخ · ' + U.esc(sub.name) + '</div></div>';
    return h;
  }

  function closePaper() {
    const root = D.getElementById('printRoot');
    if (root) { root.hidden = true; root.innerHTML = ''; }
    D.body.classList.remove('paper-open');
    D.body.style.overflow = '';
    D.removeEventListener('keydown', onPaperKey);
  }

  function onPaperKey(e) { if (e.key === 'Escape') closePaper(); }

  /* ورقة قابلة للطباعة جوه التطبيق: مفيش نوافذ منبثقة (أندرويد بيمنعها كتير)،
     والزرار «اطبع» بيفتح شاشة الطباعة بلمسة من المستخدم — وده اللي بيشتغل على الموبايل. */
  function printPaper(mock, sub) {
    let root = D.getElementById('printRoot');
    if (!root) {
      root = D.createElement('div');
      root.id = 'printRoot';
      D.body.appendChild(root);
    }
    root.innerHTML = '<div class="paper-toolbar">' +
        '<button class="btn primary" data-act="print">اطبع الورقة</button>' +
        '<button class="btn ghost" data-act="close">رجوع</button>' +
        '<span class="grow"></span>' +
      '</div>' +
      '<div class="paper-hint">لو مش هتطبعها، اختار «حفظ كـ PDF» في شاشة الطباعة وهتلاقي الملف في التنزيلات.</div>' +
      paperHtml(mock, sub);
    root.hidden = false;
    D.body.classList.add('paper-open');
    D.body.style.overflow = 'hidden';
    root.scrollTop = 0;
    root.querySelector('[data-act="print"]').onclick = () => {
      try { window.print(); } catch (e) { U.toast('المتصفح مش راضي يفتح الطباعة — جرّب من قائمة المتصفح ← طباعة'); }
    };
    root.querySelector('[data-act="close"]').onclick = closePaper;
    D.addEventListener('keydown', onPaperKey);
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
