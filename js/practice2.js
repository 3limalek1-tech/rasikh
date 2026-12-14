/* راسخ — practice2.js : بالعكس + مدرّب صيغة السؤال الإنجليزي */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI, E = root.Extract;
  const P = root.Practice || (root.Practice = {});
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  function tokens(s) {
    return (E.normAr(s || '').split(/\s+/).filter((w) => w.length > 2));
  }
  function overlap(userText, target) {
    const a = tokens(target), b = new Set(tokens(userText));
    if (!a.length) return { score: 0, missed: [] };
    let hit = 0;
    const missed = [];
    a.forEach((w) => {
      if (b.has(w)) hit++;
      else if (Array.from(b).some((x) => x.includes(w) || w.includes(x))) hit += 0.6;
      else missed.push(w);
    });
    return { score: hit / a.length, missed };
  }

  /* ============================ بالعكس ============================ */
  P.reverse = function () {
    const st = S.get();
    const queue = root.Now.queueFor({ max: 40 });
    if (!queue.length) {
      view('<div class="empty"><div class="glyph">🔄</div><h3>مفيش بطاقات</h3><p>ضيف محتوى الأول.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    let i = 0;
    render();

    function render() {
      if (i >= queue.length) return done();
      const card = queue[i];
      const sub = S.getSubject(card.subjectId);
      view('<div class="stack">' +
        '<section class="card"><div class="row between"><span class="badge">' + esc(sub ? sub.name : '') + '</span><span class="xs muted">' + (i + 1) + ' / ' + queue.length + '</span></div>' +
        '<div class="kicker" style="margin-top:10px">الإجابة دي</div>' +
        '<div class="atext" style="font-size:16px">' + esc(card.a).replace(/\n/g, '<br>') + '</div>' +
        '<div class="kicker" style="margin-top:16px">اكتب السؤال اللي الإجابة دي بتجاوبه</div>' +
        '<textarea class="input" id="revIn" style="min-height:80px;margin-top:6px" placeholder="مثال: إيه المقصود بـ…؟"></textarea>' +
        '<button class="btn primary block" style="margin-top:10px" data-act="check">قارن</button>' +
        '<div id="revOut" style="margin-top:12px"></div>' +
        '</section></div>', (v) => {
        v.querySelector('[data-act="check"]').onclick = () => {
          const txt = D.getElementById('revIn').value.trim();
          if (!txt) { U.toast('اكتب حاجة'); return; }
          const r = overlap(txt, card.q);
          const pct = Math.round(Math.min(1, r.score) * 100);
          const col = pct >= 60 ? 'var(--green)' : pct >= 30 ? 'var(--gold)' : 'var(--rose)';
          const missed = r.missed.slice(0, 6);
          D.getElementById('revOut').innerHTML =
            '<div class="score-row"><span class="pct" style="color:' + col + '">' + pct + '%</span><span class="grow small muted">قربك من صيغة السؤال الأصلي</span></div>' +
            '<div class="card tight" style="margin-top:8px"><div class="xs muted">السؤال الأصلي</div><div style="margin-top:4px">' + esc(card.q) + '</div></div>' +
            (missed.length ? '<p class="xs muted" style="margin-top:8px">كلمات جوهرية فاتتك: ' + esc(missed.join(' · ')) + '</p>' : '') +
            '<button class="btn primary block" style="margin-top:10px" data-act="next">اللي بعده</button>';
          D.querySelector('[data-act="next"]').onclick = () => {
            SR.schedule(card.srs, pct >= 60 ? 3 : pct >= 30 ? 2 : 1, Date.now());
            S.logReview(card.id, card.subjectId, pct >= 60 ? 2 : 0, 0, { mode: 'reverse' });
            i++; render();
          };
        };
      });
    }
    function done() {
      view('<div class="empty"><div class="glyph">✅</div><h3>خلصت</h3><p>الاستدعاء بالعكس بيقوّي الربط في الاتجاهين.</p><a class="btn primary" href="#/practice">رجوع للتمرين</a></div>');
    }
  };

  /* ============================ مدرّب الصيغة ============================ */
  const STEMS = [
    { en: 'Which of the following is NOT true?', ar: 'أي مما يلي غير صحيح؟', trap: 'السؤال بيطلب الغلط. تلات إجابات صح وواحدة غلط — اقرأ «NOT» الأول.' },
    { en: 'All of the following are correct EXCEPT', ar: 'كل ما يلي صحيح ما عدا', trap: 'زي NOT بالظبط. «EXCEPT» = استثني.' },
    { en: 'Which of the following is the MOST likely?', ar: 'أي مما يلي الأكثر احتمالاً؟', trap: 'مش «صح/غلط» — لازم ترتب. لو اتنين صح، اختار الأقرب للحقيقة.' },
    { en: 'Which of the following is the LEAST likely?', ar: 'أي مما يلي الأقل احتمالاً؟', trap: 'عكس اللي فوق. خد بالك من LEAST.' },
    { en: 'The best answer is', ar: 'أفضل إجابة هي', trap: 'كل الاختيارات ممكن تكون صح شوية — المطلوب الأدق.' },
    { en: 'Which statement best describes…', ar: 'أي عبارة توصف… بشكل أفضل', trap: 'الوصف الكامل، مش الجزء.' },
    { en: 'It can be inferred from the above that', ar: 'يُستنتج من الكلام السابق أن', trap: 'الإجابة مش مكتوبة حرفيًا — استنتاج.' },
    { en: 'According to the passage', ar: 'حسب النص', trap: 'الإجابة من النص نفسه، مش من معلوماتك.' },
    { en: 'Which of the following is NOT a function of…', ar: 'أي مما يلي ليس من وظائف…', trap: 'وظايف المكوّن. اختار اللي مش وظيفة.' },
    { en: 'The primary purpose of … is to', ar: 'الغرض الأساسي من … هو', trap: 'الغرض العام مش التفصيلة.' },
    { en: 'Which of the following would most likely result in', ar: 'أي مما يلي يؤدي على الأرجح إلى', trap: 'نتيجة، مش تعريف. سبب ونتيجة.' },
    { en: 'Which of the following is an example of', ar: 'أي مما يلي مثال على', trap: 'مثال ملموس، مش تعريف.' },
    { en: 'Which of the following pairs is correctly matched?', ar: 'أي زوج من الأزواج التالية متطابق صح؟', trap: 'راجع كل زوج لوحده — غالبًا واحد غلط.' },
    { en: 'Which of the following statements is FALSE?', ar: 'أي العبارات التالية خطأ؟', trap: 'زي NOT — بس بصيغة تانية. نفس الفخ.' },
    { en: 'Choose the correct statement about', ar: 'اختار العبارة الصحيحة عن', trap: 'واحدة بس صح — الباقي فيه تفصيلة غلط.' },
    { en: 'Which of the following is the main idea?', ar: 'أي مما يلي الفكرة الرئيسية؟', trap: 'الفكرة العامة، مش تفصيلة.' }
  ];

  P.phrasing = function () {
    const st = S.get();
    const progress = st.profile.phrasing || { asked: 0, right: 0, seen: [] };
    view('<div class="stack">' +
      '<section class="card hero"><div class="kicker">مدرّب الصيغة</div>' +
        '<h2 style="font-size:20px;margin-top:3px">الإنجليزي مش مادتك — الصيغة هي المشكلة</h2>' +
        '<p class="small muted" style="margin-top:4px">' + (progress.asked ? 'جاوبت ' + progress.asked + ' مرة، صح ' + progress.right : 'كل سؤال إنجليزي بيقولك المطلوب بطريقة. لو فهمت الصيغة، نص السؤال اتحل.') + '</p></section>' +
      '<section class="card"><div class="card-h"><h3>اختار اللي السؤال بيطلبه</h3></div>' +
        '<div id="stemBox"></div></section>' +
      '<div class="section-head"><h2>كل الصيغ</h2></div><div class="list">' +
        STEMS.map((s) => '<div class="lrow" style="align-items:flex-start"><span class="ico" style="background:rgba(255,107,139,.12);color:#ffb3c1">EN</span>' +
          '<span class="t"><b dir="ltr" style="text-align:start;display:block;font-family:var(--ff-body)">' + esc(s.en) + '</b><span>' + esc(s.ar) + ' — ' + esc(s.trap) + '</span></span></div>').join('') +
      '</div></div>', () => ask());

    function ask() {
      const box = D.getElementById('stemBox');
      if (!box) return;
      const item = STEMS[Math.floor(Math.random() * STEMS.length)];
      const opts = [item.ar];
      while (opts.length < 4) {
        const o = STEMS[Math.floor(Math.random() * STEMS.length)].ar;
        if (!opts.includes(o)) opts.push(o);
      }
      for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = opts[i]; opts[i] = opts[j]; opts[j] = t; }
      box.innerHTML = '<div dir="ltr" style="font-family:var(--ff-body);font-size:17px;font-weight:700;line-height:1.6;text-align:left;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.05)">' + esc(item.en) + '</div>' +
        '<div class="stack sm" style="margin-top:12px">' + opts.map((o, i) => '<button class="opt" data-o="' + i + '">' + esc(o) + '</button>').join('') + '</div>' +
        '<div id="stemFb" style="margin-top:10px"></div>';
      box.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
        const ok = b.textContent === item.ar;
        b.classList.add(ok ? 'ok' : 'bad');
        const p = st.profile.phrasing || (st.profile.phrasing = { asked: 0, right: 0 });
        p.asked++; if (ok) p.right++;
        S.save();
        D.getElementById('stemFb').innerHTML = '<div class="card tight" style="border-color:rgba(37,224,200,.3)"><div class="small"><b>' + (ok ? 'صح.' : 'لأ — دي معناها: ' + item.ar) + '</b><br>' + esc(item.trap) + '</div></div>' +
          '<button class="btn primary block" style="margin-top:10px" data-act="next">سؤال تاني</button>';
        D.querySelector('[data-act="next"]').onclick = ask;
        U.haptic(ok ? 12 : [10, 40, 10]);
      }));
    }
  };

  root.Practice = P;
})(typeof window !== 'undefined' ? window : globalThis);
