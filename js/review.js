/* راسخ — review.js : جلسة الاستدعاء */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI;

  const KIND_LABEL = {
    def: 'تعريف', list: 'قائمة', num: 'رقم', why: 'سبب', cloze: 'إكمال', concept: 'شرح', manual: 'بطاقتي'
  };

  let S0 = null; // session state

  function start(opts) {
    opts = opts || {};
    const all = S.get();
    let cards;
    if (opts.cardIds && opts.cardIds.length) {
      cards = opts.cardIds.map((id) => S.getCard(id)).filter(Boolean);
    } else {
      cards = SR.buildQueue(all.cards, {
        subjectId: opts.subjectId || null,
        term: opts.term || null,
        newLimit: opts.newLimit != null ? opts.newLimit : all.profile.newPerDay,
        max: opts.max || 60
      });
    }
    if (!cards.length) {
      U.toast('مفيش بطاقات مستحقة هنا — ارتاح أو أضف محتوى جديد');
      return null;
    }
    S0 = {
      queue: cards.map((c) => c.id),
      total: cards.length,
      idx: 0,
      done: 0,
      grades: [0, 0, 0, 0],
      startedAt: Date.now(),
      cardShownAt: Date.now(),
      revealed: false,
      typed: '',
      mode: opts.mode || 'read',
      listen: !!opts.listen,
      subjectId: opts.subjectId || null,
      term: opts.term || null,
      planBlockId: opts.planBlockId || null,
      planId: opts.planId || null,
      requeued: 0,
      again: []
    };
    mount();
    renderCard();
    return S0;
  }

  function mount() {
    let el = D.getElementById('runner');
    if (!el) {
      el = D.createElement('div');
      el.id = 'runner';
      el.className = 'runner';
      D.body.appendChild(el);
    }
    el.hidden = false;
    D.body.classList.add('running');
    const ib = D.getElementById('installBar'); if (ib) ib.hidden = true;
    D.body.style.overflow = 'hidden';
  }

  function unmount() {
    const el = D.getElementById('runner');
    if (el) { el.hidden = true; el.innerHTML = ''; }
    D.body.classList.remove('running');
    D.body.style.overflow = '';
    U.stopSpeak();
  }

  function currentCard() {
    return S.getCard(S0.queue[S0.idx]);
  }

  function subjectOf(card) { return card.subjectId ? S.getSubject(card.subjectId) : null; }

  function head() {
    const pct = S0.done / Math.max(1, S0.total + S0.requeued);
    return '<div class="runner-top">' +
      '<div class="runner-head">' +
        '<button class="icon-btn" data-act="quit" aria-label="إنهاء الجلسة" style="width:34px;height:34px">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<button class="icon-btn" data-act="report" aria-label="في مشكلة" title="في مشكلة" style="width:34px;height:34px;color:var(--gold)">!</button>' +
        '<span class="grow" id="runLabel">' + Math.min(S0.done + 1, S0.total + S0.requeued) + ' / ' + (S0.total + S0.requeued) + '</span>' +
        '<span class="dot"></span>' +
        '<span id="runTime">' + U.mins((Date.now() - S0.startedAt) / 60000) + '</span>' +
        (S0.listen ? '<span class="badge">🔊 سماع</span>' : '') +
      '</div>' +
      '<div class="runner-bar"><i style="width:' + Math.round(pct * 100) + '%"></i></div>' +
    '</div>';
  }

  function renderCard() {
    const el = D.getElementById('runner');
    const card = currentCard();
    if (!card) return finish();
    const sub = subjectOf(card);
    S0.revealed = false;
    S0.cardShownAt = Date.now();
    S0.typed = '';

    const meta = '<div class="qmeta">' +
      (sub ? '<span class="badge" style="border-color:' + sub.color + '55;color:' + sub.color + '">' + U.esc(sub.emoji + ' ' + sub.name) + '</span>' : '') +
      '<span class="badge">' + (KIND_LABEL[card.kind] || 'سؤال') + '</span>' +
      (card.heading ? '<span class="badge">' + U.esc(card.heading) + '</span>' : '') +
      (SR.isNew(card) ? '<span class="badge warn">جديدة</span>' : '') +
      (card.srs.lapses >= 2 ? '<span class="badge due">بتتنسي</span>' : '') +
    '</div>';

    el.innerHTML = head() +
      '<div class="runner-body">' +
        '<div class="qcard">' +
          meta +
          '<div class="qtext" id="qtext" dir="auto">' + fmtQ(card.q) + '</div>' +
          '<div id="trSlot" class="trbox" hidden></div>' +
          '<div id="answerSlot"></div>' +
        '</div>' +
      '</div>' +
      '<div class="runner-foot" id="foot">' + footIdle() + '</div>';

    bindIdle();
    if (S0.listen) {
      U.speak(card.q.replace(/⬜+/g, ' فراغ '));
    }
  }

  function fmtQ(q) {
    const TR = root.Translate;
    const hasEn = TR && TR.hasEnglish(q);
    const body = hasEn ? TR.markup(q) : U.esc(q);
    return body.replace(/⬜⬜|⬜/g, '<span style="color:var(--teal)">⬜⬜</span>');
  }
  function fmtA(a) {
    return U.esc(a).replace(/\n/g, '<br>');
  }

  function footIdle() {
    const card = currentCard();
    const hasEn = root.Translate && root.Translate.hasEnglish(card.q);
    return '<div class="row" style="gap:8px">' +
      '<button class="btn primary grow" data-act="reveal">أظهر الإجابة</button>' +
      (hasEn ? '<button class="icon-btn" data-act="tr" aria-label="الترجمة" title="عربي" style="width:48px;height:48px;font-weight:800;font-size:15px;color:var(--teal)">ع</button>' : '') +
      '<button class="icon-btn" data-act="type" aria-label="اكتب إجابتك" title="اكتب إجابتك" style="width:48px;height:48px">' + U.icon('edit', 20) + '</button>' +
      '<button class="icon-btn" data-act="say" aria-label="اسمع السؤال" style="width:48px;height:48px">' + U.icon('sound', 20) + '</button>' +
    '</div>';
  }

  function bindIdle() {
    const el = D.getElementById('runner');
    el.querySelector('[data-act="reveal"]').onclick = () => reveal();
    el.querySelector('[data-act="type"]').onclick = () => typeMode();
    el.querySelector('[data-act="say"]').onclick = () => U.speak(currentCard().q.replace(/⬜+/g, ' فراغ '));
    el.querySelector('[data-act="quit"]').onclick = () => confirmQuit();
    const rep = el.querySelector('[data-act="report"]');
    if (rep) rep.onclick = () => { if (root.App && root.App.openReport) root.App.openReport(); };
    const trBtn = el.querySelector('[data-act="tr"]');
    if (trBtn) trBtn.onclick = () => toggleTr();
    const qEl = D.getElementById('qtext');
    if (qEl && root.Translate) root.Translate.bindWords(qEl);
  }

  function typeMode() {
    const el = D.getElementById('runner');
    const card = currentCard();
    D.getElementById('foot').innerHTML =
      '<div class="stack sm">' +
        '<textarea class="typein" id="typein" placeholder="اكتب اللي فاكره… (مش لازم نفس الكلمات)"></textarea>' +
        '<div class="row" style="gap:8px"><button class="btn primary grow" data-act="check">قارن إجابتي</button>' +
        '<button class="btn ghost" data-act="skipType">تخطّى</button></div>' +
      '</div>';
    const ta = D.getElementById('typein');
    ta.focus();
    el.querySelector('[data-act="check"]').onclick = () => {
      S0.typed = ta.value.trim();
      reveal();
    };
    el.querySelector('[data-act="skipType"]').onclick = () => reveal();
  }

  function similarity(userText, answer) {
    const norm = (s) => root.Extract.normAr(s || '').split(/\s+/).filter((w) => w.length > 1);
    const a = norm(answer), b = norm(userText);
    if (!b.length) return 0;
    const setA = new Set(a), setB = new Set(b);
    let hit = 0;
    setB.forEach((w) => {
      if (setA.has(w)) { hit++; return; }
      // allow near-misses (Arabic prefixes/suffixes)
      for (const x of setA) { if (x.includes(w) || w.includes(x)) { hit += 0.7; break; } }
    });
    const recall = hit / Math.max(1, setA.size);
    const precision = hit / Math.max(1, setB.size);
    return Math.max(0, Math.min(1, 0.65 * recall + 0.35 * precision));
  }

  function reveal() {
    if (S0.revealed) return;
    S0.revealed = true;
    const card = currentCard();
    const el = D.getElementById('runner');
    const score = S0.typed ? similarity(S0.typed, card.a) : null;

    let scoreHtml = '';
    if (score != null) {
      const pct = Math.round(score * 100);
      const col = pct >= 65 ? 'var(--green)' : pct >= 35 ? 'var(--gold)' : 'var(--rose)';
      const msg = pct >= 65 ? 'قريب جدًا' : pct >= 35 ? 'نص الطريق' : 'بعيد — دي فرصة تعيدها';
      scoreHtml = '<div class="score-row" style="margin-bottom:10px"><span class="pct" style="color:' + col + '">' + pct + '%</span>' +
        '<span class="grow small muted">' + msg + '</span></div>';
    }

    const TR = root.Translate;
    const aTr = TR && TR.hasEnglish(card.a) ? '<div class="trbox" style="margin-top:8px"><span class="kicker">الإجابة بالعربي</span><div>' + U.esc(TR.arabicLine(card.a)) + '</div></div>' : '';
    D.getElementById('answerSlot').innerHTML = scoreHtml +
      '<div class="atext" dir="auto">' + fmtA(card.a) + '</div>' + aTr +
      (card.src ? '<div class="srcnote" style="margin-top:10px">من المحاضرة: ' + U.esc(card.src.slice(0, 220)) + (card.src.length > 220 ? '…' : '') + '</div>' : '');

    const now = Date.now();
    const gs = SR.GRADES.map((g) => {
      const d = SR.intervalDays(card.srs, g.g + 1, now);
      return '<button class="grade ' + g.cls + '" data-g="' + (g.g + 1) + '">' + g.label + '<small>' + (g.g === 0 ? '10 دقايق' : SR.label(d)) + '</small></button>';
    }).join('');

    D.getElementById('foot').innerHTML =
      '<div class="row between" style="margin-bottom:8px">' +
        '<span class="xs muted">قد إيه كانت صعبة عليك؟</span>' +
        '<span class="row" style="gap:2px">' +
          '<button class="icon-btn" data-act="say" aria-label="اسمع الإجابة" style="width:32px;height:32px">' + U.icon('sound', 16) + '</button>' +
          '<button class="icon-btn" data-act="edit" aria-label="تعديل البطاقة" style="width:32px;height:32px">' + U.icon('edit', 16) + '</button>' +
          '<button class="icon-btn" data-act="flag" aria-label="شيل البطاقة من المراجعة" style="width:32px;height:32px">' + U.icon('flag', 16) + '</button>' +
        '</span>' +
      '</div>' +
      '<div class="grades">' + gs + '</div>';

    D.getElementById('foot').querySelectorAll('[data-g]').forEach((b) => {
      b.onclick = () => grade(parseInt(b.dataset.g, 10));
    });
    el.querySelector('[data-act="say"]').onclick = () => U.speak(card.q.replace(/⬜+/g, ' فراغ ') + ' … ' + card.a);
    el.querySelector('[data-act="edit"]').onclick = () => editCard(card);
    el.querySelector('[data-act="flag"]').onclick = () => {
      S.updateCard(card.id, { suspended: true });
      U.toast('البطاقة اتشالت من المراجعة');
      next();
    };
    if (S0.listen) setTimeout(() => U.speak(card.a), 700);
  }

  function grade(g) {
    const card = currentCard();
    const now = Date.now();
    const res = SR.schedule(card.srs, g, now);
    card.hist = card.hist || { ok: 0, again: 0 };
    if (g >= 3) card.hist.ok++; else card.hist.again++;
    S.logReview(card.id, card.subjectId, g - 1, now - S0.cardShownAt);
    S0.grades[g - 1]++;
    S0.done++;
    if (g === 1) {
      S0.again.push(card.id);
      // show it once more at the end of this session
      if (S0.requeued < 12 && !S0.queue.slice(S0.idx + 1).includes(card.id)) {
        S0.queue.push(card.id);
        S0.requeued++;
      }
    }
    U.haptic(g === 1 ? [10, 40, 10] : 12);
    if (g === 1) { askReason(card, () => next()); return; }
    if (SR.mastery(card) > 0.8) S.markMastered(card);
    next();
  }

  function toggleTr() {
    const el = D.getElementById('trSlot');
    const TR = root.Translate;
    if (!el || !TR) return;
    if (!el.hidden) { el.hidden = true; return; }
    const card = currentCard();
    const chips = TR.gloss(card.q).filter((g) => g.len === 1 && g.ar && /[A-Za-z]/.test(g.en))
      .map((g) => '<span class="wchip' + (g.ar ? '' : ' unk') + '"><b dir="ltr">' + U.esc(g.en) + '</b>' + (g.ar ? ' · ' + U.esc(g.ar) : '') + '</span>').join('');
    el.innerHTML = '<span class="kicker">المعنى بالعربي</span><div style="margin-top:4px">' + U.esc(TR.arabicLine(card.q)) + '</div>' +
      (chips ? '<div class="wchips" style="margin-top:8px">' + chips + '</div>' : '');
    el.hidden = false;
  }

  /* «ليه غلطت؟» — كل سبب له علاج مختلف */
  function askReason(card, done) {
    const html = '<h2>ليه غلطت؟</h2><p class="sub">ده أهم سؤال في التطبيق — كل سبب له علاج مختلف.</p>' +
      '<div class="stack sm">' + S.REASONS.map((r) =>
        '<button class="reason" data-r="' + r.k + '"><i style="background:' + r.color + '"></i><span>' + r.label + '</span></button>').join('') + '</div>' +
      '<button class="btn ghost block" data-r="skip" style="margin-top:10px">مش متأكد — كمّل</button>';
    U.sheet(html, { after: (b) => {
      b.querySelectorAll('[data-r]').forEach((x) => (x.onclick = () => {
        const k = x.dataset.r;
        U.closeSheet();
        if (k !== 'skip') applyRemedy(card, k);
        done();
      }));
    } });
  }

  function applyRemedy(card, key) {
    S.bumpReason(card.id, key);
    const now = Date.now();
    if (key === 'understand') {
      S.updateCard(card.id, { needExplain: true });
      U.toast('اتسجلت في «محتاجة شرح» — هتلاقيها في التمرين');
    } else if (key === 'forgot') {
      if (S0 && !S0.queue.slice(S0.idx + 1).includes(card.id)) { S0.queue.push(card.id); S0.requeued++; }
      U.toast('هترجعلك تاني في نفس الجلسة');
    } else if (key === 'misread') {
      S.updateCard(card.id, { needPhrasing: true });
      U.toast('اتسجلت في مدرّب الصيغة — السؤال نفسه هو المشكلة');
    } else if (key === 'word') {
      const TR = root.Translate;
      const words = (card.q.match(/[A-Za-z][A-Za-z\-']{3,}/g) || []);
      if (TR && words.length) {
        const w = words.sort((a, b) => b.length - a.length)[0];
        S.addWord(w, TR.lookup(w) || '', card.id);
        U.toast('الكلمة اتسجلت: ' + w);
      } else U.toast('اتسجلت — راجع الترجمة');
    }
  }

  function next() {
    S0.idx++;
    U.stopSpeak();
    if (S0.idx >= S0.queue.length) return finish();
    renderCard();
    const lbl = D.getElementById('runLabel');
    if (lbl) lbl.textContent = Math.min(S0.done + 1, S0.total + S0.requeued) + ' / ' + (S0.total + S0.requeued);
    const bar = D.querySelector('.runner-bar > i');
    if (bar) bar.style.width = Math.round((S0.done / Math.max(1, S0.total + S0.requeued)) * 100) + '%';
  }

  function finish() {
    const mins = Math.max(1, Math.round((Date.now() - S0.startedAt) / 60000));
    S.logMinutes(mins, 'review');
    if (S0.planBlockId) {
      const plan = S.get().plans.find((p) => p.id === S0.planId);
      if (plan) {
        const b = plan.blocks.find((x) => x.index === S0.planBlockId);
        if (b) b.done = true;
        S.save();
      }
    }
    const ok = S0.grades[2] + S0.grades[3];
    const total = Math.max(1, S0.grades.reduce((a, b) => a + b, 0));
    const acc = Math.round((ok / total) * 100);
    const el = D.getElementById('runner');
    el.innerHTML = head() +
      '<div class="runner-body" style="justify-content:center">' +
        '<div class="summary-hero">' +
          '<div class="big">' + acc + '<span style="font-size:26px">%</span></div>' +
          '<div class="lbl">استدعاء صحيح من ' + total + ' بطاقة</div>' +
        '</div>' +
        '<div class="tiles" style="margin:8px 0 14px">' +
          '<div class="tile"><div class="v">' + total + '</div><div class="k">بطاقة</div></div>' +
          '<div class="tile teal"><div class="v">' + U.mins(mins) + '</div><div class="k">وقت</div></div>' +
          '<div class="tile gold"><div class="v">' + S.streak() + '</div><div class="k">يوم متواصل</div></div>' +
        '</div>' +
        '<div class="card tight" style="margin-bottom:12px">' +
          '<div class="xs muted" style="margin-bottom:6px">توزيع الإجابات</div>' +
          '<div class="row" style="gap:6px;font-size:12px">' +
            ['نسيت', 'صعب', 'تمام', 'سهل'].map((l, i) => '<span class="badge ' + (i === 0 ? 'due' : i === 3 ? 'ok' : '') + '">' + l + ' ' + S0.grades[i] + '</span>').join('') +
          '</div>' +
        '</div>' +
        (S0.grades[0] ? '<div class="card tight" style="border-color:rgba(255,200,97,.3)"><div class="small">' + S0.grades[0] + ' بطاقة نسيتها — هترجعلك تاني قريب. ده مش فشل، ده بالظبط اللي التطبيق بيشتغل عليه.</div></div>' : '') +
      '</div>' +
      '<div class="runner-foot"><button class="btn primary block" data-act="done">خلصت</button></div>';

    el.querySelector('[data-act="done"]').onclick = () => { unmount(); root.App.route(); };
    if (acc >= 70) U.confetti();
    U.haptic([15, 60, 15]);
    S0.finished = true;
  }

  function confirmQuit() {
    if (S0.done === 0) { unmount(); root.App.route(); return; }
    U.sheet('<h2>تسيب الجلسة؟</h2><p class="sub">اللي خلصته محفوظ. الباقي هيفضل مستحق.</p>' +
      '<div class="row" style="gap:8px"><button class="btn ghost grow" data-x="stay">كمّل</button><button class="btn danger grow" data-x="out">اخرج</button></div>',
      { after: (b) => {
        b.querySelector('[data-x="stay"]').onclick = () => U.closeSheet();
        b.querySelector('[data-x="out"]').onclick = () => { U.closeSheet(); unmount(); root.App.route(); };
      } });
  }

  function editCard(card) {
    U.sheet('<h2>تعديل البطاقة</h2><p class="sub">عدّل الصياغة لحد ما تبقى واضحة ليك.</p>' +
      '<label class="field"><span>السؤال</span><textarea class="input" id="eq" style="min-height:90px">' + U.esc(card.q) + '</textarea></label>' +
      '<label class="field"><span>الإجابة</span><textarea class="input" id="ea" style="min-height:90px">' + U.esc(card.a) + '</textarea></label>' +
      '<div class="row" style="gap:8px"><button class="btn primary grow" data-x="save">احفظ</button>' +
      '<button class="btn danger" data-x="del">' + U.icon('trash', 18) + '</button></div>',
      { after: (b) => {
        b.querySelector('[data-x="save"]').onclick = () => {
          const q = b.querySelector('#eq').value.trim(), a = b.querySelector('#ea').value.trim();
          if (!q || !a) { U.toast('السؤال والإجابة مطلوبين'); return; }
          S.updateCard(card.id, { q, a, conf: 1 });
          U.closeSheet();
          U.toast('اتعدلت');
          if (S0.revealed) revealAgain();
        };
        b.querySelector('[data-x="del"]').onclick = () => {
          S.removeCard(card.id);
          U.closeSheet();
          U.toast('اتمسحت');
          next();
        };
      } });
  }
  function revealAgain() { S0.revealed = false; renderCard(); }

  function keyboard(e) {
    if (!S0 || S0.finished) return;
    if (D.getElementById('sheetRoot') && !D.getElementById('sheetRoot').hidden) return;
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    if (!S0.revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); reveal(); }
    else if (S0.revealed && /^[1-4]$/.test(e.key)) grade(parseInt(e.key, 10));
  }
  D.addEventListener('keydown', keyboard);

  root.Review = { start, unmount, get session() { return S0; } };
})(typeof window !== 'undefined' ? window : globalThis);
