/* راسخ — insight3.js : حاسبة النجاح، أقل حاجة تنجح، طريق المنهج، ذاكرة الامتحانات */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI, P = root.Plan;
  const I = root.Insight || (root.Insight = {});
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  /* ============ الافتراضات ============ */
  /* الأرقام اللي بتطلع منها التوقعات — مكشوفة وقابلة للتعديل، مش سحر */
  function assumeOf(sub) {
    const a = sub.assume || (sub.assume = {});
    if (a.mw == null) a.mw = 68;
    if (a.aw == null) a.aw = 32;
    if (a.known == null) a.known = 70;
    if (a.mins == null) a.mins = 1.4;
    return a;
  }
  I.assumeOf = assumeOf;

  I.assumeSheet = function (subjectId, after) {
    const sub = S.getSubject(subjectId);
    if (!sub) return;
    const a = assumeOf(sub);
    U.sheet('<h2>الافتراضات</h2>' +
      '<p class="sub">الأرقام دي هي اللي بيطلع منها التوقع و«أقل حاجة تنجح». عدّلها تبقى أرقامك انت، مش أرقام مخفية.</p>' +
      '<div class="row" style="gap:8px;margin-bottom:8px">' +
        '<label class="field grow" style="margin:0"><span class="xs muted">وزن الإتقان ٪</span><input class="input" type="number" inputmode="decimal" data-a="mw" value="' + a.mw + '"></label>' +
        '<label class="field grow" style="margin:0"><span class="xs muted">وزن الدقة ٪</span><input class="input" type="number" inputmode="decimal" data-a="aw" value="' + a.aw + '"></label>' +
      '</div>' +
      '<div class="row" style="gap:8px;margin-bottom:8px">' +
        '<label class="field grow" style="margin:0"><span class="xs muted">إتقان كافٍ للبطاقة ٪</span><input class="input" type="number" inputmode="decimal" data-a="known" value="' + a.known + '"></label>' +
        '<label class="field grow" style="margin:0"><span class="xs muted">دقايق البطاقة</span><input class="input" type="number" inputmode="decimal" step="0.1" data-a="mins" value="' + a.mins + '"></label>' +
      '</div>' +
      '<p class="xs muted">التوقع = (متوسط إتقانك × وزن الإتقان) + (دقتك آخر أسبوعين × وزن الدقة). «أقل حاجة تنجح» بتعتبر البطاقة اللي إتقانها فوق «إتقان كافٍ» عارفة، وكل بطاقة بتساوي نفس الجزء من المنهج.</p>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn primary grow" data-x="ok">تمام</button>' +
        '<button class="btn ghost grow" data-x="reset">رجّع الافتراضي</button>' +
      '</div>', { after: (b) => {
        b.querySelectorAll('[data-a]').forEach((inp) => (inp.onchange = () => {
          const v = Number(inp.value);
          a[inp.dataset.a] = isFinite(v) && v > 0 ? v : a[inp.dataset.a];
          S.save();
        }));
        b.querySelector('[data-x="reset"]').onclick = () => {
          sub.assume = { mw: 68, aw: 32, known: 70, mins: 1.4 };
          S.save();
          U.closeSheet();
          if (after) after();
        };
        b.querySelector('[data-x="ok"]').onclick = () => { U.closeSheet(); if (after) after(); };
      } });
  };

  /* ============ حاسبة النجاح ============ */
  function gradeOf(sub) {
    const g = sub.grade || (sub.grade = { components: [], finalWeight: 40, target: 60 });
    if (!g.components) g.components = [];
    if (g.finalWeight == null) g.finalWeight = 40;
    if (g.target == null) g.target = 60;
    return g;
  }
  function gradeMath(g) {
    const used = g.components.reduce((a, c) => a + (Number(c.weight) || 0), 0);
    const earned = g.components.reduce((a, c) => a + ((Number(c.weight) || 0) * (Number(c.score) || 0)) / 100, 0);
    const finalW = Number(g.finalWeight) || 0;
    const target = Number(g.target) || 60;
    const need = finalW > 0 ? ((target - earned) / (finalW / 100)) : null;
    const maxPossible = earned + finalW;
    return { used, earned, finalW, target, need, maxPossible, current: earned };
  }

  I.success = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">🧮</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    if (!sub) return;
    const g = gradeOf(sub);
    const m = gradeMath(g);

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">حاسبة النجاح — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:22px;margin-top:3px">' + (m.need == null ? 'حدّد وزن الفاينل' : m.need <= 0 ? 'انت عدّيت الرقم!' : m.need > 100 ? 'الرقم ده مستحيل' : 'محتاج ' + Math.round(m.need) + '% في الفاينل') + '</h2>' +
        '<p class="small muted" style="margin-top:4px">' + (m.need == null ? 'اكتب وزن كل جزء ودرجتك فيه.' :
          m.need <= 0 ? 'درجاتك اللي جمعتها كفاية لوحدها. ذاكر عادي وريّح.' :
          m.need > 100 ? 'بالحساب، محتاج أكتر من 100٪. يعني محتاج درجات إضافية أو تعويض في جزء تاني — كلم الدكتور.' :
          'ده اللي لازم تجيبه في الفاينل عشان توصل ' + m.target + '٪. أقل من كده مش نهاية الدنيا، بس ده الرقم.') + '</p>' +
      '</section>';

    h += '<section class="card"><div class="card-h"><h3>الأجزاء</h3></div>';
    if (g.components.length) {
      h += g.components.map((c, i) =>
        '<div class="row" style="gap:8px;margin-bottom:8px;align-items:center">' +
          '<input class="input grow" data-cn="' + i + '" value="' + esc(c.name) + '" placeholder="اسم الجزء">' +
          '<input class="input" style="width:66px" type="number" inputmode="decimal" data-cw="' + i + '" value="' + (c.weight || '') + '" placeholder="وزن">' +
          '<input class="input" style="width:66px" type="number" inputmode="decimal" data-cs="' + i + '" value="' + (c.score == null ? '' : c.score) + '" placeholder="درجة">' +
          '<button class="icon-btn" data-del="' + i + '" style="width:32px;height:32px">' + U.icon('trash', 14) + '</button>' +
        '</div>').join('');
    } else {
      h += '<p class="xs muted">ضيف الأجزاء اللي اتقفلت: كويز، ميدتيرم، سكشن… واكتب وزنها من إجمالي المادة ودرجتك فيها.</p>';
    }
    h += '<button class="btn soft block sm" data-act="addcomp" style="margin-top:8px">+ ضيف جزء</button>' +
      '<div class="row" style="gap:8px;margin-top:12px">' +
        '<label class="field grow" style="margin:0"><span class="xs muted">وزن الفاينل ٪</span><input class="input" type="number" inputmode="decimal" data-final="1" value="' + g.finalWeight + '"></label>' +
        '<label class="field grow" style="margin:0"><span class="xs muted">الهدف ٪</span><input class="input" type="number" inputmode="decimal" data-target="1" value="' + g.target + '"></label>' +
      '</div>' +
      '<p class="xs muted" style="margin-top:8px">مجموع أوزان الأجزاء: ' + m.used + '٪ + الفاينل ' + m.finalW + '٪ = ' + (m.used + m.finalW) + '٪</p>' +
      '</section>';

    h += '<div class="tiles">' +
      '<div class="tile"><div class="v">' + Math.round(m.earned) + '٪</div><div class="k">مجموع لحد دلوقتي</div></div>' +
      '<div class="tile teal"><div class="v">' + (m.need == null ? '—' : Math.round(Math.max(0, Math.min(100, m.need))) + '٪') + '</div><div class="k">المطلوب في الفاينل</div></div>' +
      '<div class="tile gold"><div class="v">' + Math.round(m.maxPossible) + '٪</div><div class="k">أقصى درجة ممكنة</div></div>' +
    '</div>';

    h += '<div class="section-head"><h2>مواد تانية</h2></div><div class="chips">' +
      st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '<p class="xs muted" style="text-align:center;margin-top:10px">الحساب ده رياضي بحت: الأوزان اللي بتكتبها × درجاتك. مفيش تقديرات.</p>';
    h += '</div>';

    view(h, (v) => {
      const rerender = () => I.success(sub.id);
      v.querySelectorAll('[data-cn]').forEach((el) => (el.onchange = () => { g.components[+el.dataset.cn].name = el.value; S.save(); }));
      v.querySelectorAll('[data-cw]').forEach((el) => (el.onchange = () => { g.components[+el.dataset.cw].weight = Number(el.value) || 0; S.save(); rerender(); }));
      v.querySelectorAll('[data-cs]').forEach((el) => (el.onchange = () => { g.components[+el.dataset.cs].score = Number(el.value) || 0; S.save(); rerender(); }));
      v.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { g.components.splice(+b.dataset.del, 1); S.save(); rerender(); }));
      const add = v.querySelector('[data-act="addcomp"]');
      if (add) add.onclick = () => { g.components.push({ name: 'جزء ' + (g.components.length + 1), weight: 10, score: 0 }); S.save(); rerender(); };
      const fin = v.querySelector('[data-final]');
      if (fin) fin.onchange = () => { g.finalWeight = Number(fin.value) || 0; S.save(); rerender(); };
      const tgt = v.querySelector('[data-target]');
      if (tgt) tgt.onchange = () => { g.target = Number(tgt.value) || 60; S.save(); rerender(); };
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/success/' + b.dataset.sub; }));
    });
  };

  /* ============ أقل حاجة تنجح ============ */
  I.least = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">🎯</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    const cards = st.cards.filter((c) => c.subjectId === sub.id && !c.suspended);
    const target = Number((sub.grade && sub.grade.target) || 60);
    const assume = assumeOf(sub);
    const knownAt = Math.max(0.1, Math.min(1, (Number(assume.known) || 70) / 100));
    const now = Date.now();
    const daysLeft = sub.examAt ? Math.max(0, Math.ceil((sub.examAt - now) / 86400000)) : null;

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">أقل حاجة تنجح — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">لو الوقت ضاع، ذاكر ده بس</h2>' +
        '<p class="small muted" style="margin-top:4px">مش المنهج كله. أقل مجموعة بطاقات لو عرفتها توصل للنجاح.</p></section>';

    if (!cards.length) {
      h += '<div class="empty"><div class="glyph">📭</div><h3>مفيش بطاقات في المادة دي</h3><a class="btn primary" href="#/import/' + sub.id + '">استورد محتوى</a></div></div>';
      return view(h);
    }

    const ranked = cards.map((c) => ({ c, m: SR.mastery(c), risk: SR.risk(c, now) }))
      .sort((a, b) => (a.m - b.m) || (b.risk - a.risk));
    // كل بطاقة بتساهم بنفسها في متوسط الإتقان — نحسب كام بطاقة محتاجة توصل 0٫7
    const need = Math.ceil(cards.length * (target / 100));
    const already = cards.filter((c) => SR.mastery(c) >= knownAt).length;
    const toLearn = Math.max(0, need - already);
    const picked = ranked.filter((x) => x.m < knownAt).slice(0, toLearn);
    const mins = Math.round(picked.length * (Number(assume.mins) || 1.4));

    h += '<div class="tiles">' +
      '<div class="tile"><div class="v">' + picked.length + '</div><div class="k">بطاقة تكفيك</div></div>' +
      '<div class="tile teal"><div class="v">' + U.mins(mins) + '</div><div class="k">وقت تقديري</div></div>' +
      '<div class="tile gold"><div class="v">' + (daysLeft == null ? '—' : daysLeft) + '</div><div class="k">يوم فاضل</div></div>' +
    '</div>';

    if (!picked.length) {
      h += '<div class="card"><div class="small">انت بالفعل فوق الحد الأدنى — ' + already + ' بطاقة من ' + cards.length + ' فوق ' + Math.round(knownAt * 100) + '٪ إتقان. ذاكر براحتك، مش مضطر تلحّق.</div></div>';
    } else {
      h += '<section class="card"><div class="card-h"><h3>اللي لو عرفته تنجح</h3><span class="grow"></span><span class="badge">' + picked.length + '</span></div>' +
        picked.slice(0, 40).map((x) => '<div class="cheatrow"><div class="cheatq">' + esc(x.c.q.slice(0, 110)) + '</div>' +
          '<div class="cheatmeta"><span class="badge">' + Math.round(x.m * 100) + '% إتقان</span>' + (x.c.heading ? '<span class="badge">' + esc(x.c.heading) + '</span>' : '') + '</div></div>').join('') +
        '<button class="btn primary block" style="margin-top:10px" data-act="study">ذاكرهم دلوقتي</button></section>';
    }

    h += '<section class="card tight" style="border-color:rgba(255,200,97,.3);background:rgba(255,200,97,.05)">' +
      '<div class="row between" style="margin-bottom:4px"><span class="kicker">الافتراضات اللي الحساب ماشي عليها</span>' +
      '<button class="btn sm ghost" data-act="assume">عدّلها</button></div>' +
      '<div class="xs muted">1. البطاقة اللي إتقانها ' + Math.round(knownAt * 100) + '٪ أو أكتر بحسبها «عارفة».<br>' +
      '2. كل بطاقة بتساوي نفس الجزء من المنهج، والدرجة بتقرب من نسبة اللي عارفه.<br>' +
      '3. النجاح عند ' + target + '٪ من المنهج، والبطاقة بتاخد ' + (Number(assume.mins) || 1.4) + ' دقيقة تقريبًا.</div></section>';
    h += '<div class="chips">' + st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '</div>';

    view(h, (v) => {
      const s = v.querySelector('[data-act="study"]');
      if (s) s.onclick = () => root.Review.start({ cardIds: picked.slice(0, 30).map((x) => x.c.id) });
      const asb = v.querySelector('[data-act="assume"]');
      if (asb) asb.onclick = () => I.assumeSheet(sub.id, () => I.least(sub.id));
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/least/' + b.dataset.sub; }));
    });
  };

  root.Insight = I;
})(typeof window !== 'undefined' ? window : globalThis);
