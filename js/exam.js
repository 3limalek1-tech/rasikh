/* راسخ — exam.js : محاكاة امتحان بصيغة الدكتور + تحليل أوراق قديمة */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI;
  const X = {};
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  const STEM_PATTERNS = [
    { k: 'not', re: /which of the following is (not|false)|all of the following except|not true/i, label: 'NOT / EXCEPT' },
    { k: 'most', re: /most likely|best describes|primary purpose|main idea/i, label: 'Most likely / best describes' },
    { k: 'according', re: /according to/i, label: 'According to' },
    { k: 'define', re: /define|definition|is defined as|يعرف|تعريف/i, label: 'تعريف' },
    { k: 'compare', re: /compare|difference between|contrast/i, label: 'قارن / الفرق' },
    { k: 'calc', re: /calculate|compute|solve|find the value/i, label: 'احسب / حل' },
    { k: 'true', re: /which statement|which of the following statements/i, label: 'Which statement' }
  ];

  X.analyze = function (text) {
    const t = String(text || '');
    const qCount = Math.max((t.match(/\?/g) || []).length, (t.match(/^\s*\d+[\.\)]/gm) || []).length, 1);
    const optLines = (t.match(/^\s*[A-Da-d][\.\)\-]\s+/gm) || []).length;
    const perQ = Math.max(2, Math.round(optLines / qCount)) || 4;
    const stems = {};
    STEM_PATTERNS.forEach((p) => { const m = t.match(new RegExp(p.re.source, 'gi')); if (m) stems[p.k] = m.length; });
    const ar = (t.match(/[\u0621-\u064A]/g) || []).length;
    const en = (t.match(/[A-Za-z]/g) || []).length;
    const lang = en > ar * 0.6 ? 'en' : 'ar';
    const top = Object.keys(stems).sort((a, b) => stems[b] - stems[a])[0] || 'true';
    return { qCount, perQ: Math.min(5, Math.max(2, perQ)), stems, lang, top, words: t.split(/\s+/).length };
  };

  function pickStem(kind, card) {
    const term = (card.term || card.heading || '').trim();
    switch (kind) {
      case 'not': return 'أي مما يلي ليس صحيحًا عن «' + (term || card.q.slice(0, 40)) + '»؟';
      case 'most': return 'أي مما يلي يوصف بشكل أفضل: ' + card.q.replace(/[؟?]\s*$/, '') + '؟';
      case 'according': return 'حسب المحاضرة، ' + card.q.replace(/[؟?]\s*$/, '') + '؟';
      case 'define': return 'عرّف: ' + (term || card.q.replace(/[؟?]\s*$/, '')) + '؟';
      case 'compare': return 'أي مما يلي يوضح الفرق المتعلق بـ «' + (term || card.q.slice(0, 30)) + '»؟';
      case 'calc': return card.q;
      default: return card.q;
    }
  }

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  X.build = function (subjectId, count, style) {
    const st = S.get();
    const pool = st.cards.filter((c) => c.subjectId === subjectId && !c.suspended && c.a && c.a.length < 160);
    if (pool.length < 4) return null;
    const queue = root.Now.queueFor({ subjectId, max: 80 });
    const picked = (queue.length ? queue : pool).filter((c) => c.a && c.a.length < 160).slice(0, count);
    const items = picked.map((c) => {
      const opts = [c.a];
      const bag = pool.filter((x) => x.id !== c.id && x.a !== c.a);
      while (opts.length < 4 && bag.length) {
        const cand = bag.splice(Math.floor(Math.random() * bag.length), 1)[0].a;
        if (!opts.includes(cand)) opts.push(cand);
      }
      while (opts.length < 4) opts.push('—');
      shuffle(opts);
      return { cardId: c.id, stem: pickStem(style, c), options: opts, correct: opts.indexOf(c.a), answerText: c.a };
    });
    return { items, style };
  };

  /* ---------- الشاشة ---------- */
  X.screen = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">📝</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    const papers = st.papers.filter((p) => p.subjectId === sub.id);
    const mocks = st.mocks.filter((m) => m.subjectId === sub.id);
    const lastPaper = papers[0];

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">محاكاة امتحان — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">' + (lastPaper ? 'بصيغة دكتورك' : 'امتحن نفسك بصيغة الامتحان') + '</h2>' +
        '<p class="small muted" style="margin-top:4px">' + (lastPaper ? 'الصيغة متعلمة من الورقة اللي رفعتها: ' + lastPaper.analysis.qCount + ' سؤال، ' + lastPaper.analysis.perQ + ' اختيارات، وأكتر صيغة ' + (STEM_PATTERNS.find((p) => p.k === lastPaper.analysis.top) || {}).label : 'ارفع امتحان قديم (أو الصق نصه) والتطبيق يقلّده في الصيغة.') + '</p></section>';

    h += '<section class="card"><div class="card-h"><h3>امتحان قديم (اختياري)</h3></div>' +
      '<label class="field"><span>الصق نص الامتحان القديم</span><textarea class="input" id="ppText" style="min-height:90px" placeholder="الصق نص ورقة امتحان قديمة — الأسئلة والاختيارات"></textarea></label>' +
      '<div class="row" style="gap:8px"><button class="btn soft grow sm" data-act="savePaper">حلّل الصيغة</button>' +
      '<label class="btn ghost sm" style="cursor:pointer">من ملف<input type="file" id="ppFile" accept=".txt,.md,text/plain" hidden></label></div></section>';

    if (papers.length) {
      h += '<div class="section-head"><h2>الصيغة اللي اتعلمتها</h2></div>';
      papers.slice(0, 3).forEach((p) => {
        h += '<div class="card tight"><div class="row between"><b class="small">' + esc(p.title) + '</b><span class="badge">' + U.arDate(p.t) + '</span></div>' +
          '<div class="chips" style="margin-top:8px">' +
          '<span class="badge">' + p.analysis.qCount + ' سؤال</span>' +
          '<span class="badge">' + p.analysis.perQ + ' اختيارات</span>' +
          '<span class="badge">' + (p.analysis.lang === 'en' ? 'إنجليزي' : 'عربي') + '</span>' +
          Object.keys(p.analysis.stems).map((k) => '<span class="badge">' + esc((STEM_PATTERNS.find((x) => x.k === k) || {}).label || k) + ' ×' + p.analysis.stems[k] + '</span>').join('') +
          '</div></div>';
      });
    }

    h += '<section class="card"><div class="card-h"><h3>امتحان جديد</h3></div>' +
      '<div class="row between" style="margin-bottom:10px"><span class="small">عدد الأسئلة</span>' +
        '<div class="seg" id="mcSeg">' + [5, 10, 15, 20].map((n, i) => '<button data-n="' + n + '" class="' + (i === 1 ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
      '<button class="btn primary block" data-act="go">ابدأ الامتحان</button>' +
      '<p class="xs muted" style="margin-top:8px">الأسئلة من مادتك انت، بس بالشكل اللي الدكتور بيستخدمه. ده تدريب على الصيغة والوقت — مش تسريب امتحان.</p></section>';

    if (mocks.length) {
      h += '<div class="section-head"><h2>امتحاناتك</h2></div><div class="list">' +
        mocks.slice(0, 6).map((m) => '<button class="lrow" data-mock="' + m.id + '"><span class="ico" style="background:rgba(255,200,97,.15);color:#ffc861">' + (m.score == null ? '…' : m.score + '٪') + '</span>' +
          '<span class="t"><b>' + m.items.length + ' سؤال · ' + esc(m.title) + '</b><span>' + U.arDateTime(m.t) + '</span></span></button>').join('') + '</div>';
    }
    h += '<div class="chips">' + st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '</div>';

    view(h, (v) => {
      let count = 10;
      v.querySelectorAll('#mcSeg button').forEach((b) => (b.onclick = () => {
        v.querySelectorAll('#mcSeg button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on'); count = +b.dataset.n;
      }));
      const savePaper = (text, title) => {
        const a = X.analyze(text);
        S.addPaper({ subjectId: sub.id, title: title || ('ورقة ' + U.arDate(Date.now())), text, analysis: a });
        U.toast('اتحللت: ' + a.qCount + ' سؤال · ' + a.perQ + ' اختيارات');
        X.screen(sub.id);
      };
      v.querySelector('[data-act="savePaper"]').onclick = () => {
        const t = D.getElementById('ppText').value.trim();
        if (t.split(/\s+/).length < 20) { U.toast('النص قصير — الصق الامتحان كامل'); return; }
        savePaper(t);
      };
      const f = D.getElementById('ppFile');
      if (f) f.onchange = () => {
        const file = f.files[0]; if (!file) return;
        const rd = new FileReader();
        rd.onload = () => savePaper(String(rd.result || ''), file.name.replace(/\.[^.]+$/, ''));
        rd.readAsText(file, 'utf-8');
      };
      v.querySelector('[data-act="go"]').onclick = () => {
        const style = papers[0] ? papers[0].analysis.top : 'true';
        const mock = X.build(sub.id, count, style);
        if (!mock) { U.toast('محتاج 4 بطاقات على الأقل في المادة'); return; }
        const rec = S.addMock({ subjectId: sub.id, title: (STEM_PATTERNS.find((p) => p.k === style) || {}).label || 'عام', items: mock.items, answers: {}, score: null, startedAt: Date.now() });
        X.run(rec.id);
      };
      v.querySelectorAll('[data-mock]').forEach((b) => (b.onclick = () => X.run(b.dataset.mock)));
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/mock/' + b.dataset.sub; }));
    });
  };

  /* ---------- تشغيل الامتحان ---------- */
  X.run = function (mockId) {
    const st = S.get();
    const mock = S.getMock(mockId);
    if (!mock) { location.hash = '#/mock'; return; }
    let idx = 0;
    const answers = Object.assign({}, mock.answers || {});
    let t0 = Date.now();

    function render() {
      if (idx >= mock.items.length) return finish();
      const it = mock.items[idx];
      const picked = answers[idx];
      const hh = '<div class="stack">' +
        '<section class="card"><div class="row between"><span class="badge">سؤال ' + (idx + 1) + ' / ' + mock.items.length + '</span>' +
        '<span class="mono xs" id="mkTime">' + Math.round((Date.now() - t0) / 1000) + ' ث</span></div>' +
        '<div class="bar" style="margin:8px 0 14px"><i style="width:' + Math.round((idx / mock.items.length) * 100) + '%"></i></div>' +
        '<div dir="auto" style="font-family:var(--ff-display);font-weight:800;font-size:17px;line-height:1.8">' + esc(it.stem) + '</div>' +
        '<div class="stack sm" style="margin-top:14px">' + it.options.map((o, i) =>
          '<button class="opt ' + (picked === i ? 'sel' : '') + '" data-o="' + i + '" dir="auto"><span class="ol">' + 'ABCD'[i] + '</span><span>' + esc(o) + '</span></button>').join('') + '</div>' +
        '<div class="row" style="gap:8px;margin-top:14px">' +
          (idx > 0 ? '<button class="btn ghost" data-act="prev">السابق</button>' : '') +
          '<button class="btn primary grow" data-act="next">' + (idx === mock.items.length - 1 ? 'سلّم' : 'التالي') + '</button>' +
        '</div></section>' +
        '<p class="xs muted" style="text-align:center">زي الامتحان الحقيقي — مفيش تصحيح قبل التسليم.</p></div>';
      view(hh, (v) => {
        v.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
          answers[idx] = +b.dataset.o;
          v.querySelectorAll('[data-o]').forEach((x) => x.classList.remove('sel'));
          b.classList.add('sel');
          U.haptic();
        }));
        const nx = v.querySelector('[data-act="next"]');
        nx.onclick = () => {
          if (answers[idx] == null) { U.toast('اختار إجابة أو سجّل إنك مش عارف'); return; }
          idx++; render();
        };
        const pv = v.querySelector('[data-act="prev"]');
        if (pv) pv.onclick = () => { idx--; render(); };
      });
      clearInterval(render._t);
      render._t = setInterval(() => {
        const el = D.getElementById('mkTime');
        if (el) el.textContent = Math.round((Date.now() - t0) / 1000) + ' ث';
      }, 1000);
    }

    function finish() {
      clearInterval(render._t);
      let correct = 0;
      mock.items.forEach((it, i) => { if (answers[i] === it.correct) correct++; });
      const score = Math.round((correct / mock.items.length) * 100);
      S.updateMock(mock.id, { answers, score, finishedAt: Date.now() });
      // schedule from the exam: right = good, wrong = again
      mock.items.forEach((it, i) => {
        const c = S.getCard(it.cardId);
        if (!c) return;
        const ok = answers[i] === it.correct;
        SR.schedule(c.srs, ok ? 3 : 1, Date.now());
        c.hist = c.hist || { ok: 0, again: 0 };
        if (ok) c.hist.ok++; else c.hist.again++;
        S.logReview(c.id, c.subjectId, ok ? 2 : 0, 0, { mode: 'mock' });
      });
      S.logMinutes(Math.max(1, Math.round((Date.now() - t0) / 60000)), 'mock');

      const wrong = mock.items.map((it, i) => ({ it, i })).filter((x) => answers[x.i] !== x.it.correct);
      let h = '<div class="stack"><section class="card hero" style="text-align:center">' +
        '<div class="kicker">نتيجة الامتحان</div>' +
        '<div style="font-family:var(--ff-display);font-weight:900;font-size:54px;margin:4px 0">' + score + '<span style="font-size:22px;color:var(--muted)">٪</span></div>' +
        '<p class="small muted">' + correct + ' من ' + mock.items.length + ' · ' + Math.round((Date.now() - t0) / 60000) + ' دقيقة</p></section>';
      if (wrong.length) {
        h += '<div class="section-head"><h2>اللي غلطت فيه</h2></div>';
        wrong.forEach((w) => {
          h += '<div class="card tight"><div class="small" style="font-weight:700">' + esc(w.it.stem) + '</div>' +
            '<div class="xs" style="color:var(--rose);margin-top:6px">إجابتك: ' + esc(w.it.options[answers[w.i]] || '—') + '</div>' +
            '<div class="xs" style="color:var(--green);margin-top:2px">الصح: ' + esc(w.it.answerText) + '</div></div>';
        });
      } else {
        h += '<div class="card tight" style="border-color:rgba(61,220,151,.35)"><div class="small">كل حاجة صح. جرب امتحان أطول أو صيغة أصعب.</div></div>';
      }
      h += '<div class="row" style="gap:8px"><a class="btn primary grow" href="#/mock">امتحان تاني</a><a class="btn ghost grow" href="#/today">خلصت</a></div></div>';
      view(h);
      if (score >= 70) U.confetti();
    }

    render();
  };

  root.Exam = X;
})(typeof window !== 'undefined' ? window : globalThis);
