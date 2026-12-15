/* راسخ — pretest.js : امتحنّي قبل ما أذاكر (اختبار قبلي) */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI;
  const Pre = root.Pretest = {};
  const esc = (s) => U.esc(s);

  let run = null; /* { src, ids, idx, revealed, known, unknown } */

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  function cardById(id) { return S.getCard(id); }

  Pre.screen = function (sourceId) {
    const st = S.get();
    /* من غير تحديد محاضرة: نختار آخر محاضرة فيها أسئلة */
    if (!sourceId) {
      const withCards = st.sources.filter((x) => st.cards.some((c) => c.sourceId === x.id && !c.suspended));
      sourceId = withCards.length ? withCards[withCards.length - 1].id : (st.sources[0] || {}).id;
    }
    const src = st.sources.find((x) => x.id === sourceId);
    if (!src) {
      view('<div class="empty"><div class="glyph">🤔</div><h3>المحاضرة مش موجودة</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const all = st.cards.filter((c) => c.sourceId === sourceId && !c.suspended);
    if (all.length < 2) {
      view('<div class="stack"><section class="card hero"><div class="kicker">اختبار قبلي · ' + esc(src.title) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">محتاج أسئلة الأول</h2>' +
        '<p class="small muted" style="margin-top:4px">الاختبار القبلي بيسألك قبل ما تقرا — بس لازم يكون في أسئلة من المحاضرة. حوّل المحاضرة أسئلة الأول وارجع.</p></section>' +
        '<div class="empty"><div class="glyph">📄</div><h3>' + all.length + ' سؤال بس</h3>' +
        '<p>محتاج سؤالين على الأقل عشان الاختبار يبقى له معنى.</p>' +
        '<a class="btn primary" href="#/import/' + esc(src.subjectId) + '?src=' + esc(src.id) + '">حوّلها أسئلة</a></div></div>');
      return;
    }
    const fresh = all.filter((c) => !c.srs || !c.srs.reps);
    const pool = (fresh.length >= 2 ? fresh : all).slice();
    /* ترتيب ثابت لكل محاولة: الأسئلة اللي لسه ما اتسألش عنها الأول */
    pool.sort((a, b) => (a.pretest || 0) - (b.pretest || 0));
    const pick = pool.slice(0, Math.min(4, pool.length));
    run = { src: src, ids: pick.map((c) => c.id), idx: 0, revealed: false, known: 0, unknown: 0 };
    render();
  };

  function render() {
    if (!run) return;
    const st = S.get();
    const src = run.src;
    const card = cardById(run.ids[run.idx]);

    if (!card) { finish(); return; }

    const n = run.ids.length;
    let h = '<div class="stack">';
    h += '<section class="card tight" style="border-color:rgba(139,92,255,.3);background:rgba(139,92,255,.06)">' +
      '<div class="row between"><span class="kicker">اختبار قبلي · ' + esc(src.title) + '</span>' +
      '<span class="xs muted">' + (run.idx + 1) + ' / ' + n + '</span></div>' +
      '<p class="xs muted" style="margin-top:6px;line-height:1.7">ده مش امتحان. دي محاولة تفتكر قبل ما تعرف — المحاولة نفسها هي اللي بتخلّي المذاكرة تثبت بعدها. مش عارف؟ قول مش عارف، ده طبيعي.</p>' +
      '</section>';

    h += '<section class="card">' +
      (card.heading ? '<div class="badge" style="margin-bottom:8px">' + esc(card.heading) + '</div>' : '') +
      '<div class="qtext" dir="auto" style="font-family:var(--ff-display);font-weight:800;font-size:19px;line-height:1.6">' + esc(card.q) + '</div>';

    if (!run.revealed) {
      h += '<button class="btn primary block" style="margin-top:16px" data-x="reveal">شوف الإجابة</button>';
      h += '<p class="xs muted" style="text-align:center;margin-top:10px">حاول تفتكر الأول — ١٠ ثواني كفاية.</p>';
    } else {
      h += '<div style="margin-top:14px;padding:12px 14px;border-radius:14px;background:rgba(37,224,200,.08);border:1px solid rgba(37,224,200,.25)">' +
        '<div class="xs muted" style="margin-bottom:4px">الإجابة</div>' +
        '<div class="small" dir="auto" style="line-height:1.8">' + esc(card.a) + '</div></div>';
      h += '<div class="row" style="gap:8px;margin-top:14px">' +
        '<button class="btn primary grow" data-x="known">عرفتها</button>' +
        '<button class="btn ghost grow" data-x="unknown">مش عارفها</button></div>';
    }
    h += '</section>';
    h += '</div>';

    view(h, (v) => {
      const rv = v.querySelector('[data-x="reveal"]');
      if (rv) rv.onclick = () => { run.revealed = true; render(); };
      const kn = v.querySelector('[data-x="known"]');
      if (kn) kn.onclick = () => grade(true);
      const un = v.querySelector('[data-x="unknown"]');
      if (un) un.onclick = () => grade(false);
    });
  }

  function grade(known) {
    const card = cardById(run.ids[run.idx]);
    if (card) {
      card.pretest = Date.now();
      card.pretestKnew = !!known;
      S.save();
    }
    if (known) run.known++; else run.unknown++;
    run.idx++;
    run.revealed = false;
    if (run.idx >= run.ids.length) finish(); else render();
  }

  function finish() {
    const src = run.src;
    const known = run.known, unknown = run.unknown, total = run.ids.length;
    let h = '<div class="stack">';
    h += '<section class="card hero"><div class="kicker">خلصت الاختبار القبلي</div>' +
      '<h2 style="font-size:22px;margin-top:4px">' + (unknown ? 'دلوقتي اقرا، والأسئلة دي هتلاقيها سهلة' : 'دلوقتي اقرا، وبص على اللي عرفته') + '</h2>' +
      '<p class="small muted" style="margin-top:6px">' + (known ? 'عرفت ' + known + ' من ' + total + '. ' : '') +
      (unknown ? 'والباقي (' + unknown + ') لسه مش راسخ — دي بالظبط اللي المذاكرة هتثبتها.' : '') + '</p>' +
      '<div class="row" style="gap:8px;margin-top:14px">' +
        '<button class="btn primary grow" data-x="read">اقرا المحاضرة دلوقتي</button>' +
      '</div></section>';

    h += '<div class="list">' +
      '<a class="lrow" href="#/today"><span class="ico">▶️</span><span class="t"><b>راجع بعد ما تقرا</b><span>الأسئلة دي هتيجي في المراجعة النهاردة</span></span><span class="end chev">›</span></a>' +
      '<a class="lrow" href="#/import/' + esc(src.subjectId) + '?src=' + esc(src.id) + '"><span class="ico">📄</span><span class="t"><b>المحاضرة والأسئلة</b><span>عدّل أو ضيف أسئلة</span></span><span class="end chev">›</span></a>' +
      '</div>';
    h += '<p class="xs muted" style="text-align:center;margin-top:10px;line-height:1.7">الاختبار القبلي مش بيتحسب في أرقامك — هو بس بيهيّئ دماغك للموضوع.</p></div>';

    view(h, (v) => {
      const rd = v.querySelector('[data-x="read"]');
      if (rd) rd.onclick = () => readSheet(src);
    });
  }

  function readSheet(src) {
    const text = String(src.text || '');
    U.sheet('<h2>' + esc(src.title) + '</h2>' +
      '<p class="sub">' + (src.words || Math.round(text.length / 5)) + ' كلمة</p>' +
      '<div style="max-height:58vh;overflow:auto;font-size:14.5px;line-height:1.9;white-space:pre-wrap">' + esc(text) + '</div>' +
      '<div class="row" style="gap:8px;margin-top:12px">' +
        '<button class="btn primary grow" data-x="done">خلصت القراءة</button>' +
      '</div>', { after: (b) => {
        b.querySelector('[data-x="done"]').onclick = () => {
          U.closeSheet();
          location.hash = '#/today';
        };
      } });
  }

  root.Pretest = Pre;
})(typeof window !== 'undefined' ? window : globalThis);
