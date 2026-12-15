/* راسخ — screens.js : الشاشات */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, P = root.Plan, U = root.UI, E = root.Extract;
  const Screens = {};

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  function esc(s) { return U.esc(s); }
  function qfmt(q) { return esc(q).replace(/⬜⬜|⬜/g, '<span style="color:var(--teal)">⬜⬜</span>'); }

  /* تنبيه النسخة الاحتياطية — سطر واحد، بس لما يكون في بيانات تستاهل */
  function backupBlock(st, allow) {
    if (allow === false) return '';
    const live = st.cards.filter((c) => !c.suspended).length;
    if (live < 25) return '';
    const last = Number(st.profile.lastExport || 0);
    const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
    if (last && days < 14) return '';
    return '<section class="card tight" style="padding:10px 12px;border-color:rgba(255,200,97,.3);background:rgba(255,200,97,.05)">' +
      '<div class="row between" style="gap:10px;align-items:center">' +
        '<span class="xs" style="line-height:1.6;flex:1">' + (last ? 'آخر نسخة احتياطية من ' + days + ' يوم.' : 'مفيش نسخة احتياطية لسه —') +
        ' كل بياناتك على الموبايل بس.</span>' +
        '<button class="btn sm soft" data-act="backup" style="flex:0 0 auto">نزّل نسخة</button>' +
      '</div></section>';
  }

  function installCard(st, allow) {
    if (allow === false) return '';
    if (st.profile.installDismissed) return '';
    if (matchMedia('(display-mode: standalone)').matches) return '';
    return '<section class="card tight" style="border-color:rgba(139,92,255,.35);background:rgba(139,92,255,.07)">' +
      '<div class="row between" style="gap:10px;align-items:center">' +
        '<div style="flex:1"><b class="small">ثبّت راسخ</b>' +
        '<div class="xs muted" style="margin-top:2px">يفتح من الشاشة الرئيسية ويشتغل بدون نت.</div></div>' +
        '<button class="btn sm primary" data-act="install" style="flex:0 0 auto">تثبيت</button>' +
        '<button class="icon-btn" data-act="installdismiss" aria-label="مش دلوقتي" style="flex:0 0 auto">✕</button>' +
      '</div></section>';
  }

  /* بطاقة تفعيل الإشعارات — مرة واحدة، ووقت ما يكون في بطاقات فعلًا */
  function notifyCard(st, allow) {
    if (!allow) return '';
    if (!root.Notify) return '';
    if (st.profile.notifyAsked) return '';
    if (!st.cards.length) return '';
    const s = root.Notify.state();
    if (s.perm === 'granted' || s.perm === 'denied' || s.perm === 'unsupported') return '';
    if (s.ios && !s.standalone) {
      return '<section class="card tight" style="border-color:rgba(255,200,97,.35);background:rgba(255,200,97,.07)">' +
        '<div class="row between" style="gap:10px;align-items:center">' +
          '<div style="flex:1"><b class="small">إشعارات على الآيفون</b>' +
          '<div class="xs muted" style="margin-top:2px">ضيف راسخ للشاشة الرئيسية الأول (مشاركة ← إضافة إلى الشاشة الرئيسية)، وبعدها تقدر تفعّل الإشعارات.</div></div>' +
          '<button class="icon-btn" data-act="ntdismiss" aria-label="مش دلوقتي" style="flex:0 0 auto">✕</button>' +
        '</div></section>';
    }
    return '<section class="card tight" style="border-color:rgba(94,234,212,.35);background:rgba(94,234,212,.06)">' +
      '<div class="row between" style="gap:10px;align-items:center">' +
        '<div style="flex:1"><b class="small">أذكّرك بالمراجعة؟</b>' +
        '<div class="xs muted" style="margin-top:2px">إشعار محلي من جهازك لما تكون في مراجعة مستحقة أو امتحان قرب. مفيش سيرفر ومفيش حساب.</div></div>' +
        '<button class="btn sm primary" data-act="nton" style="flex:0 0 auto">فعّل</button>' +
        '<button class="icon-btn" data-act="ntdismiss" aria-label="مش دلوقتي" style="flex:0 0 auto">✕</button>' +
      '</div></section>';
  }

  function downloadBackup() {
    const st = S.get();
    const blob = new Blob([S.exportJSON()], { type: 'application/json' });
    const a = D.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'rasikh-backup-' + S.dayKey() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    st.profile.lastExport = Date.now();
    S.save();
    U.toast('النسخة اتنزلت — احفظها في مكان آمن');
  }

  /* ============================ اليوم ============================ */
  Screens.today = function () {
    const st = S.get();
    const now = Date.now();
    const cards = st.cards.filter((c) => !c.suspended);
    const due = cards.filter((c) => SR.isDue(c, now)).length;
    const fresh = cards.filter(SR.isNew).length;
    const queue = SR.buildQueue(cards, { newLimit: st.profile.newPerDay, max: 60 });
    const today = S.todayStats();
    const goal = Math.max(10, st.profile.dailyGoal);
    const pct = Math.min(1, today.cards / goal);
    const streak = S.streak();
    const examSubs = st.subjects.filter((s) => s.examAt && s.examAt > now).sort((a, b) => a.examAt - b.examAt);
    const nextExam = examSubs[0];
    const quick = queue[0];

    if (!st.subjects.length) return Screens.firstRun();

    const act = root.Now.decide();
    const night = root.Now.nightState().on;
    const energy = S.energyState();

    const morn = isMorning() ? morningCandidate() : null;
    let h = '<div class="stack">';
    if (morn) h += morningBlock(morn);
    h += absenceBlock();
    h += '<section class="card hero fadein donow">' +
      '<div class="row between" style="align-items:flex-start">' +
        '<div class="grow">' +
          '<span class="kicker">' + esc(act.kicker) + ' · ' + U.arDate(now, true) + '</span>' +
          '<h2 class="donow-line">' + esc(act.text) + '</h2>' +
          (act.sub ? '<p class="small muted" style="margin-top:6px">' + esc(act.sub) + '</p>' : '') +
        '</div>' +
        '<div class="donow-ring">' + U.ring(pct, 62, 6, '<div><div class="ring-n" style="font-size:17px">' + today.cards + '</div><div class="ring-l">/' + goal + '</div></div>') + '</div>' +
      '</div>' +
      '<div class="hero-actions">' +
        '<button class="btn primary" data-act="donow">' + esc(act.btn) + '</button>' +
        (quick && act.action !== 'study' ? '<button class="btn" data-act="minute">دقيقة واحدة</button>' : '') +
        '<a class="btn ghost" href="#/practice">تمرين</a>' +
      '</div>' +
      (night ? '<div class="nightnote">🌙 وضع الليل — بعد الواحدة بالليل مراجعة بس، مفيش جديد</div>' : '') +
      (energy.over ? '<div class="nightnote" style="border-color:rgba(255,200,97,.4);color:var(--gold)">⏳ ذاكرت ' + energy.spent + ' دقيقة — خد بريك ' + (st.profile.breakMin || 10) + ' دقايق</div>' : '') +
    '</section>';

    /* أدوات اليوم في صف واحد — عشان ميبقوش مدفونين في تقدّمي */
    h += '<div class="chips" style="gap:6px;margin-bottom:2px">' +
      '<a class="chip" href="#/daily">🗺️ خطتي</a>' +
      '<a class="chip" href="#/time">⏳ وقتي</a>' +
      '<a class="chip" href="#/pretest">🤔 امتحنّي</a>' +
      '<a class="chip" href="#/drdict">📖 قاموس الدكتور</a>' +
      '<a class="chip" href="#/myvoice">🎙️ صوتي</a>' +
      '</div>';
    if (root.Daily) h += root.Daily.card();
    if (root.VoiceNote) h += root.VoiceNote.card();
    h += '<div class="quietline">' +
      '<span><b>' + due + '</b> مستحق</span><span class="dot">·</span>' +
      '<span><b>' + U.mins(today.min) + '</b> مذاكرة النهاردة</span><span class="dot">·</span>' +
      '<span><b>' + streak + '</b> يوم متواصل</span>' +
    '</div>';

    /* بطاقة واحدة تنبيه بس في المرة: التثبيت أولًا، والنسخة الاحتياطية تستنى
       لحد ما التثبيت يتقفل. ولو الامتحان قرب، مكان التنبيه للامتحان. */
    const examSoon = !!(nextExam && (nextExam.examAt - now) < 48 * 3600000);
    const instEligible = !st.profile.installDismissed && !matchMedia('(display-mode: standalone)').matches;
    if (root.Lecture) h += root.Lecture.tenCard();
    h += installCard(st, !examSoon);
    h += notifyCard(st, !examSoon && !instEligible);
    h += backupBlock(st, !examSoon && !instEligible);

    if (nextExam) {
      const hours = Math.max(0, Math.ceil((nextExam.examAt - now) / 3600000));
      const daysLeft = Math.floor(hours / 24);
      const bigN = hours >= 48 ? daysLeft : hours;
      const bigL = hours >= 48 ? 'يوم' : 'ساعة';
      h += '<section class="card" style="border-color:' + nextExam.color + '44;background:radial-gradient(120% 120% at 0% 0%,' + nextExam.color + '22,transparent 60%),linear-gradient(160deg,var(--panel),var(--panel-2))">' +
        '<div class="row between">' +
          '<div><div class="kicker">أقرب امتحان</div><h3 style="font-size:17px;margin-top:2px">' + esc(nextExam.emoji + ' ' + nextExam.name) + '</h3>' +
          '<p class="small muted" style="margin-top:3px">' + U.arDateTime(nextExam.examAt) + ' · فاضل ' + U.untilText(nextExam.examAt) + '</p></div>' +
          '<div style="text-align:center"><div class="mono" style="font-family:var(--ff-display);font-weight:900;font-size:26px;color:' + nextExam.color + '">' + bigN + '</div><div class="xs muted">' + bigL + '</div></div>' +
        '</div>' +
        '<button class="btn soft block" style="margin-top:12px" data-act="plan" data-sub="' + nextExam.id + '">' + U.icon('moon', 18) + ' خطة ليلة الامتحان</button>' +
      '</section>';
    }

    if (quick) {
      h += '<section class="card" id="minuteCard">' +
        '<div class="card-h"><span class="badge">استدعاء سريع</span><span class="grow"></span><span class="xs muted">دقيقة واحدة</span></div>' +
        '<div id="minuteBody">' + minuteBody(quick) + '</div>' +
      '</section>';
    }

    const subs = st.subjects.filter((s) => st.cards.some((c) => c.subjectId === s.id));
    if (subs.length) {
      h += '<div class="section-head"><h2>خريطة النسيان</h2><a class="link" href="#/map">الخريطة كلها</a></div>';
      h += '<div class="stack sm">';
      subs.slice(0, 4).forEach((s) => {
        const curve = P.forgettingCurve(s.id, 6, now);
        const stt = P.subjectStats(s.id, now);
        const rl = P.riskLabel(stt.mastery);
        h += '<a class="card tight" href="#/subject/' + s.id + '" style="display:flex;gap:12px;align-items:center">' +
          '<div style="flex:0 0 auto">' + U.ring(stt.mastery, 44, 5, '') + '</div>' +
          '<div class="grow" style="min-width:0"><div class="row between"><b style="font-size:14px">' + esc(s.name) + '</b><span class="badge ' + rl.cls + '">' + rl.t + '</span></div>' +
          '<div style="margin-top:4px">' + U.sparkline(curve, { h: 26 }) + '</div>' +
          '<div class="xs muted" style="margin-top:2px">متوقع تفتكر ' + Math.round(curve[curve.length - 1] * 100) + '% بعد 6 أيام · ' + stt.due + ' مستحق</div></div>' +
        '</a>';
      });
      h += '</div>';
    }

    h += '<div class="section-head"><h2>استمرارك</h2><a class="link" href="#/stats">التفاصيل</a></div>';
    h += '<section class="card tight">' + U.heatmap(12) +
      '<div class="heat-legend">أقل <i style="width:10px;height:10px;border-radius:3px;background:rgba(255,255,255,.06);display:inline-block"></i><i style="width:10px;height:10px;border-radius:3px;background:rgba(139,92,255,.5);display:inline-block"></i><i style="width:10px;height:10px;border-radius:3px;background:linear-gradient(135deg,#8b5cff,#25e0c8);display:inline-block"></i> أكتر</div>' +
      '</section>';
    h += '</div>';

    view(h, (v) => {
      if (morn) bindMorning(morn);
      const cb = v.querySelector('[data-act="comeback"]');
      if (cb) cb.onclick = () => {
        const pool = S.get().cards.filter((c) => !c.suspended && SR.isDue(c, Date.now()))
          .sort((a, b) => SR.risk(b, Date.now()) - SR.risk(a, Date.now())).slice(0, 20);
        if (pool.length) root.Review.start({ cardIds: pool.map((c) => c.id) });
      };
      const sb = v.querySelector('[data-act="donow"]');
      if (sb) sb.onclick = () => {
        U.haptic();
        const a = act;
        if (a.href) { location.hash = a.href; return; }
        if (a.action === 'break') { S.energyBreak(); U.toast('تمام — ارجع بعد شوية'); Screens.today(); return; }
        if (a.action === 'study') { root.Review.start({}); return; }
        if (a.action === 'weakest') {
          const q = root.Now.queueFor({ max: 12 });
          if (q.length) root.Review.start({ cardIds: q.map((c) => c.id) });
          return;
        }
        if (a.action === 'term') {
          const cards = S.get().cards.filter((c) => c.subjectId === a.subjectId && (c.term || c.heading) === a.term);
          if (cards.length) root.Review.start({ cardIds: cards.map((c) => c.id) });
          return;
        }
        if (a.action === 'block') {
          const plan = S.get().plans.find((p) => p.id === a.planId);
          const b = plan && plan.blocks.find((x) => x.index === a.blockIndex);
          if (b) root.Review.start({ cardIds: b.cardIds, planBlockId: b.index, planId: plan.id });
          return;
        }
        root.Review.start({});
      };
      const tb = v.querySelector('[data-act="ten"]');
      if (tb) tb.onclick = () => root.Lecture.startTen();
      const ib = v.querySelector('[data-act="install"]');
      if (ib) ib.onclick = async () => {
        const p = root.App && root.App.deferredInstall;
        if (!p) { U.toast('من قائمة المتصفح: النقط التلاتة ← تثبيت التطبيق'); return; }
        p.prompt();
        try { await p.userChoice; } catch (e) {}
        root.App.deferredInstall = null;
        root.App.route();
      };
      v.querySelectorAll('[data-act="nton"]').forEach((b) => (b.onclick = async () => {
        const r = await root.Notify.ask();
        U.toast(r === 'granted' ? 'تمام — هذكّرك بالمراجعة والامتحانات' : 'الإشعارات ما اتفعّلتش — تقدر تفعّلها من تقدّمي');
        Screens.today();
      }));
      v.querySelectorAll('[data-act="ntdismiss"]').forEach((b) => (b.onclick = () => {
        S.get().profile.notifyAsked = true;
        S.save();
        Screens.today();
      }));
      const idb = v.querySelector('[data-act="installdismiss"]');
      if (idb) idb.onclick = () => { S.get().profile.installDismissed = true; S.save(); root.App.route(); };
      const bk = v.querySelector('[data-act="backup"]');
      if (bk) bk.onclick = downloadBackup;
      const mb = v.querySelector('[data-act="minute"]');
      if (mb) mb.onclick = () => { U.haptic(); root.Review.start({ cardIds: [quick.id] }); };
      const pb = v.querySelector('[data-act="plan"]');
      if (pb) pb.onclick = () => { location.hash = '#/exam?sub=' + pb.dataset.sub; };
      bindMinute(quick);
    });
  };

  function minuteBody(card) {
    const sub = S.getSubject(card.subjectId);
    return '<div class="qmeta" style="margin-bottom:8px">' +
        (sub ? '<span class="badge">' + esc(sub.emoji + ' ' + sub.name) + '</span>' : '') +
        '<span class="badge">' + esc(card.heading || 'بطاقة') + '</span></div>' +
      '<div dir="auto" style="font-family:var(--ff-display);font-weight:800;font-size:17px;line-height:1.6">' + qfmt(card.q) + '</div>' +
      '<div id="minuteAnswer" hidden dir="auto" style="margin-top:10px" class="atext">' + esc(card.a).replace(/\n/g, '<br>') + '</div>' +
      '<div class="row" style="gap:8px;margin-top:12px" id="minuteBtns">' +
        '<button class="btn primary grow" data-act="m-reveal">أظهر</button>' +
        '<button class="btn ghost" data-act="m-full">الجلسة كلها</button>' +
      '</div>';
  }

  function bindMinute(card) {
    const v = D.getElementById('view');
    const rev = v.querySelector('[data-act="m-reveal"]');
    const full = v.querySelector('[data-act="m-full"]');
    if (full) full.onclick = () => root.Review.start({});
    if (!rev) return;
    rev.onclick = () => {
      D.getElementById('minuteAnswer').hidden = false;
      D.getElementById('minuteBtns').innerHTML = '<button class="btn ghost grow" data-act="m-again">نسيت</button><button class="btn primary grow" data-act="m-ok">افتكرتها</button>';
      const doGrade = (g) => {
        SR.schedule(card.srs, g, Date.now());
        if (g >= 3) card.hist.ok++; else card.hist.again++;
        S.logReview(card.id, card.subjectId, g - 1, 9000);
        U.haptic();
        U.toast(g >= 3 ? 'تمام — رجعت في وقتها' : 'هتيجي تاني قريب');
        Screens.today();
      };
      v.querySelector('[data-act="m-again"]').onclick = () => doGrade(1);
      v.querySelector('[data-act="m-ok"]').onclick = () => doGrade(3);
    };
  }

  /* ============================ سؤال الصبح ============================ */
  function morningCandidate() {
    const st = S.get();
    const now = Date.now();
    if (st.profile.morningDone === S.dayKey()) return null;
    const cards = st.cards.filter((c) => !c.suspended);
    if (!cards.length) return null;
    const due = cards.filter((c) => SR.isDue(c, now));
    const pool = due.length ? due : cards.filter((c) => !SR.isNew(c));
    if (!pool.length) return null;
    return pool.slice().sort((a, b) => SR.risk(b, now) - SR.risk(a, now))[0];
  }
  function isMorning() { const h = new Date().getHours(); return h >= 5 && h < 12; }

  function morningBlock(card) {
    const sub = S.getSubject(card.subjectId);
    return '<section class="card morning fadein" id="morningCard">' +
      '<div class="row between"><span class="kicker">سؤال الصبح</span>' +
      '<span class="badge">' + esc(sub ? sub.emoji + ' ' + sub.name : '') + '</span></div>' +
      '<div class="qtext" dir="auto" style="margin-top:10px;font-size:18px">' + qfmt(card.q) + '</div>' +
      '<div id="mornAns" hidden dir="auto" class="atext" style="margin-top:10px">' + esc(card.a).replace(/\n/g, '<br>') + '</div>' +
      '<div class="row" style="gap:8px;margin-top:14px" id="mornBtns">' +
        '<button class="btn primary grow" data-act="morn-reveal">أظهر</button>' +
        '<button class="btn ghost" data-act="morn-later">بعدين</button>' +
      '</div>' +
      '<p class="xs muted" style="margin-top:8px">سؤال واحد بس — ده أكتر حاجة دماغك على وشك تنساها النهاردة.</p>' +
    '</section>';
  }

  function bindMorning(card) {
    const rev = D.querySelector('[data-act="morn-reveal"]');
    const later = D.querySelector('[data-act="morn-later"]');
    if (later) later.onclick = () => {
      S.get().profile.morningDone = S.dayKey();
      S.save();
      const el = D.getElementById('morningCard');
      if (el) el.remove();
    };
    if (!rev) return;
    rev.onclick = () => {
      D.getElementById('mornAns').hidden = false;
      D.getElementById('mornBtns').innerHTML = '<button class="btn ghost grow" data-act="morn-no">نسيت</button><button class="btn primary grow" data-act="morn-yes">افتكرتها</button>';
      const g = (grade) => {
        SR.schedule(card.srs, grade, Date.now());
        card.hist = card.hist || { ok: 0, again: 0 };
        if (grade >= 3) card.hist.ok++; else card.hist.again++;
        S.logReview(card.id, card.subjectId, grade - 1, 0, { mode: 'morning' });
        if (SR.mastery(card) > 0.8) S.markMastered(card);
        S.get().profile.morningDone = S.dayKey();
        S.save();
        U.haptic(grade === 1 ? [10, 40, 10] : 12);
        U.toast(grade >= 3 ? 'صباح الفل 😄' : 'هترجعلك النهاردة');
        Screens.today();
      };
      D.querySelector('[data-act="morn-no"]').onclick = () => g(1);
      D.querySelector('[data-act="morn-yes"]').onclick = () => g(3);
    };
  }

  /* ============================ لو غبت ============================ */
  function absenceBlock() {
    const st = S.get();
    const now = Date.now();
    const last = st.profile.lastActiveDay;
    if (!last) return '';
    const lastTs = new Date(last + 'T12:00:00').getTime();
    const gap = Math.max(0, S.daysBetween(lastTs, now));
    if (gap < 2) return '';
    const cards = st.cards.filter((c) => !c.suspended);
    const behind = cards.filter((c) => SR.isDue(c, now)).length;
    if (!behind) return '';
    const take = Math.min(20, behind);
    return '<section class="card comeback fadein">' +
      '<div class="kicker">رجعلي بعد ' + gap + ' أيام</div>' +
      '<h3 style="font-size:17px;margin-top:4px">مش هنكدّس عليك</h3>' +
      '<p class="small muted" style="margin-top:5px">عندك ' + behind + ' بطاقة اتأخرت. لو حاولنا نلمّهم كلهم في يوم، هتكره التطبيق. هنبدأ بأهم ' + take + ' النهاردة، والباقي هيتوزّع على الأيام الجاية لوحده.</p>' +
      '<button class="btn primary block" style="margin-top:12px" data-act="comeback">ابدأ بـ ' + take + ' بس</button>' +
    '</section>';
  }

  /* ============================ أول مرة ============================ */
  const SEED_SUBJECTS = [
    ['CO101 — مقدمة علوم الحاسب', '💻'],
    ['MA104 — رياضيات متقطعة', '🔢'],
    ['Electronics 1', '⚡'],
    ['مبادئ الإدارة', '📊'],
    ['IT Essentials', '🖥️'],
    ['Calculus', '📐'],
    ['Math 0', '➗'],
    ['Aptech Computer Skills', '🧩'],
    ['قضايا مجتمعية', '🌍']
  ];

  Screens.firstRun = function () {
    const st = S.get();
    const h = '<div class="stack">' +
      '<div class="fadein" style="padding:18px 4px 0">' +
        '<div class="kicker">أهلاً يا ' + esc(st.profile.name) + '</div>' +
        '<div class="hero-title" style="margin-top:6px">ذاكر <span class="hl">بالاستدعاء</span><br>مش بإعادة القراءة</div>' +
        '<p class="muted" style="margin-top:10px;font-size:14px;line-height:1.8">أغلب الناس بتذاكر بإعادة القراءة — أضعف طريقة. راسخ بيحوّل محاضرتك لأسئلة، ويقولك كل يوم تذاكر إيه بالظبط قبل ما تنساه.</p>' +
      '</div>' +
      '<div class="card fadein d1"><div class="card-h"><h3>1 · اختار موادك</h3></div>' +
        '<div class="chips" id="seedChips">' + SEED_SUBJECTS.map((s, i) => '<button class="chip" data-i="' + i + '">' + s[1] + ' ' + esc(s[0]) + '</button>').join('') + '</div>' +
        '<div class="row" style="gap:8px;margin-top:10px"><input class="input grow" id="newSub" placeholder="أو اكتب اسم مادة تانية"><button class="btn sm" data-act="addSub">إضافة</button></div>' +
      '</div>' +
      '<div class="card fadein d2"><div class="card-h"><h3>2 · وبعدها 3 خطوات وخلاص</h3></div>' +
        '<div class="stack sm small">' +
          '<div class="row"><span style="font-size:17px">1️⃣</span><span class="grow">ارفع محاضرة PDF أو صورة — التطبيق يقراها ويحوّلها أسئلة.</span></div>' +
          '<div class="row"><span style="font-size:17px">2️⃣</span><span class="grow">جاوب الأسئلة كل يوم — ده اللي بيثبّت، مش إعادة القراءة.</span></div>' +
          '<div class="row"><span style="font-size:17px">3️⃣</span><span class="grow">قبل الامتحان: خريطة نقاط ضعفك وخطة ليلة الامتحان.</span></div>' +
        '</div>' +
      '</div>' +
      '<button class="btn primary block fadein d3" data-act="go" disabled id="goBtn">ابدأ</button>' +
      '<p class="xs muted" style="text-align:center">كل حاجة على جهازك — مفيش حساب، مفيش سيرفر، ويشتغل بدون نت.</p>' +
    '</div>';
    view(h, (v) => {
      const chosen = new Set();
      v.querySelectorAll('#seedChips .chip').forEach((b) => {
        b.onclick = () => {
          const name = SEED_SUBJECTS[parseInt(b.dataset.i, 10)][0];
          if (chosen.has(name)) { chosen.delete(name); b.classList.remove('on'); }
          else { chosen.add(name); b.classList.add('on'); }
          const gb = D.getElementById('goBtn');
          gb.disabled = chosen.size === 0;
          gb.textContent = chosen.size ? 'ابدأ بـ ' + chosen.size + ' مواد' : 'ابدأ';
        };
      });
      v.querySelector('[data-act="addSub"]').onclick = () => {
        const inp = D.getElementById('newSub');
        const name = inp.value.trim();
        if (!name) return;
        const found = SEED_SUBJECTS.find((s) => s[0] === name);
        S.addSubject(name, { emoji: found ? found[1] : '📘' });
        inp.value = '';
        U.toast('اتضافت: ' + name);
        const gb = D.getElementById('goBtn');
        gb.disabled = false;
        gb.textContent = 'ابدأ';
      };
      D.getElementById('goBtn').onclick = () => {
        let firstId = null;
        chosen.forEach((name) => {
          const found = SEED_SUBJECTS.find((s) => s[0] === name);
          const made = S.addSubject(name, { emoji: found ? found[1] : '📘' });
          if (!firstId) firstId = made && made.id;
        });
        S.get().profile.onboarded = true;
        S.save();
        if (firstId) { location.hash = '#/import/' + firstId; root.App.route(); }
        else { location.hash = '#/subjects'; root.App.route(); }
      };
    });
  };

  /* ============================ استرجاع ============================ */
  Screens.recover = function () {
    const info = S.status ? S.status() : { status: 'new' };
    const st = S.get();
    const now = { subjects: st.subjects.length, cards: st.cards.length, reviews: st.reviews.length };

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">استرجاع البيانات</div>' +
        '<h2 style="font-size:20px;margin-top:3px">اللي محفوظ فعلاً على جهازك</h2>' +
        '<p class="small muted" style="margin-top:4px">الشاشة دي بتقرا التخزين زي ما هو، من غير ما تلمسه. مفيش كتابة هنا.</p></section>';

    h += '<section class="card"><div class="card-h"><h3>الحالة</h3></div>' +
      '<div class="stack sm">' +
        '<div class="row between"><span class="small">حالة القراءة</span><b class="small">' +
          (info.status === 'ok' ? 'اتقرأت تمام' : info.status === 'empty' ? 'مفيش بيانات محفوظة' : info.status === 'error' ? 'في بيانات بس مش مقروءة' : 'لسه') + '</b></div>' +
        '<div class="row between"><span class="small">مفتاح التخزين</span><b class="small" dir="ltr">' + esc(info.key || '') + '</b></div>' +
        '<div class="row between"><span class="small">حجم المحفوظ</span><b class="small">' + (info.hasRaw ? Math.round(info.rawSize / 1024) + ' كيلوبايت' : 'مفيش') + '</b></div>' +
        (info.counts ? '<div class="row between"><span class="small">جوه الملف</span><b class="small">' + info.counts.subjects + ' مادة · ' + info.counts.cards + ' بطاقة · ' + info.counts.reviews + ' مراجعة · ' + info.counts.sources + ' محاضرة</b></div>' : '') +
        (info.backup && info.backup.has ? '<div class="row between"><span class="small">نسخة داخلية محفوظة</span><b class="small">' +
          (info.backup.counts ? info.backup.counts.subjects + ' مادة · ' + info.backup.counts.cards + ' بطاقة · ' + info.backup.counts.sources + ' محاضرة' : 'فيها بيانات') + '</b></div>' : '') +
        '<div class="row between"><span class="small">اللي التطبيق شايفه دلوقتي</span><b class="small">' + now.subjects + ' مادة · ' + now.cards + ' بطاقة · ' + now.reviews + ' مراجعة</b></div>' +
        (info.error ? '<div class="xs" style="color:var(--rose)">' + esc(info.error) + '</div>' : '') +
      '</div>';

    if (info.status === 'error') {
      h += '<div class="card tight" style="margin-top:10px;border-color:rgba(255,107,139,.4);background:rgba(255,107,139,.08)">' +
        '<div class="xs">التطبيق مش هيكتب فوق البيانات دي. نزّل الملف الخام الأول واحفظه — ده اللي فيه شغلك، وبعدها نقدر نحاول نصلّحه.</div></div>';
    }

    h += '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">' +
      (info.hasRaw ? '<button class="btn soft grow" data-act="raw">نزّل الملف الخام</button>' : '') +
      (info.backup && info.backup.has ? '<button class="btn primary grow" data-act="restore">استرجع النسخة الداخلية</button>' : '') +
      '<button class="btn ghost grow" data-act="import">استرجع من نسخة احتياطية</button>' +
      '</div></section>';

    if (info.status === 'error') {
      h += '<section class="card tight"><div class="card-h"><h3>لو الملف الخام سليم</h3></div>' +
        '<div class="xs muted">لو الملف اللي نزّلته فتح عندك وطلع JSON سليم، ابعتلي أول ٢٠٠ حرف منه وأنا أقولك إيه اللي اتكسر. متعملش «ابدأ من جديد» قبل ما تحفظ الملف ده.</div>' +
        '<button class="btn danger block sm" style="margin-top:10px" data-act="wipe">ابدأ من جديد (بيمسح الباقي)</button></section>';
    }

    h += '</div>';

    view(h, (v) => {
      const raw = v.querySelector('[data-act="raw"]');
      if (raw) raw.onclick = () => {
        const i2 = S.status();
        if (!i2.raw) { U.toast('مفيش حاجة تتنزّل'); return; }
        const blob = new Blob([i2.raw], { type: 'application/json' });
        const a = D.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'rasikh-raw-' + S.dayKey() + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        U.toast('الملف اتنزل — احفظه قبل أي حاجة تانية');
      };
      const rb = v.querySelector('[data-act="restore"]');
      if (rb) rb.onclick = () => {
        const bi = S.backupInfo();
        U.sheet('<h2>ترجع للنسخة الداخلية؟</h2><p class="sub">النسخة دي فيها ' +
          (bi.counts ? bi.counts.subjects + ' مادة و' + bi.counts.cards + ' بطاقة و' + bi.counts.sources + ' محاضرة' : 'بيانات محفوظة') +
          '. لو رجعتلها، اللي على الشاشة دلوقتي هيتشال مكانها.</p>' +
          '<div class="row" style="gap:8px"><button class="btn ghost grow" data-x="no">لأ</button><button class="btn primary grow" data-x="yes">رجّعها</button></div>',
          { after: (b) => {
            b.querySelector('[data-x="no"]').onclick = U.closeSheet;
            b.querySelector('[data-x="yes"]').onclick = () => {
              const r = S.restoreBackup();
              U.closeSheet();
              if (!r.ok) { U.toast(r.why); return; }
              U.toast('اترجعت — ' + r.counts.sources + ' محاضرة و' + r.counts.cards + ' بطاقة');
              location.hash = '#/today';
              try { root.App.route(); } catch (e) {}
            };
          } });
      };
      const imp = v.querySelector('[data-act="import"]');
      if (imp) imp.onclick = () => settingAction('import');
      const wipe = v.querySelector('[data-act="wipe"]');
      if (wipe) wipe.onclick = () => {
        U.sheet('<h2>تبدأ من جديد؟</h2><p class="sub">ده بيمسح البيانات المحفوظة نهائيًا. متعملهاش قبل ما تنزّل الملف الخام.</p>' +
          '<div class="row" style="gap:8px"><button class="btn ghost grow" data-x="no">لأ</button><button class="btn danger grow" data-x="yes">امسح</button></div>',
          { after: (b) => {
            b.querySelector('[data-x="no"]').onclick = U.closeSheet;
            b.querySelector('[data-x="yes"]').onclick = () => {
              try { localStorage.removeItem(S.KEY); localStorage.removeItem(S.KEY + '.broken'); } catch (e) {}
              U.closeSheet();
              location.reload();
            };
          } });
      };
    });
  };

  /* ============================ المواد ============================ */
  Screens.subjects = function () {
    const st = S.get();
    const now = Date.now();
    let h = '<div class="stack">';
    h += '<div class="row between" style="margin:2px 2px 0"><h2 style="font-size:19px">موادّك (' + st.subjects.length + ')</h2>' +
      '<button class="btn sm soft" data-act="add">' + U.icon('plus', 16) + ' مادة</button></div>';
    if (!st.subjects.length) {
      h += '<div class="empty"><div class="glyph">📚</div><h3>ابدأ بمادة واحدة</h3><p>ضيف مادة، وبعدها الصق محاضرة أو ملزمة وهنحوّلها لأسئلة.</p><button class="btn primary" data-act="add">ضيف مادة</button></div>';
    } else {
      h += '<div class="sub-grid">';
      st.subjects.forEach((s) => {
        const cards = st.cards.filter((c) => c.subjectId === s.id && !c.suspended);
        const due = cards.filter((c) => SR.isDue(c, now) || SR.isNew(c)).length;
        const stt = P.subjectStats(s.id, now);
        const exam = s.examAt && s.examAt > now ? U.untilText(s.examAt) : null;
        h += '<a class="sub" href="#/subject/' + s.id + '">' +
          '<div class="glyph" style="--sc:' + s.color + '">' + esc(s.emoji) + '</div>' +
          '<div class="body"><h3>' + esc(s.name) + '</h3>' +
            '<div class="meta">' +
              '<span class="badge">' + cards.length + ' بطاقة</span>' +
              (due ? '<span class="badge due">' + due + ' مستحق</span>' : '<span class="badge ok">متظبط</span>') +
              (exam ? '<span class="badge warn">امتحان ' + exam + '</span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="mring">' + U.ring(stt.mastery, 42, 5, '') + '</div>' +
        '</a>';
      });
      h += '</div>';
    }
    h += '</div>';
    view(h, (v) => {
      v.querySelectorAll('[data-act="add"]').forEach((b) => (b.onclick = addSubjectSheet));
    });
  };

  function addSubjectSheet() {
    const EMOJIS = ['📘', '💻', '🔢', '⚡', '📊', '🖥️', '🧪', '🌍', '🧠', '📐', '🎨', '⚖️'];
    U.sheet('<h2>مادة جديدة</h2><p class="sub">اسمها زي ما بتحب تناديها.</p>' +
      '<label class="field"><span>الاسم</span><input class="input" id="sName" placeholder="مثال: مبادئ الإدارة"></label>' +
      '<div class="field"><span>أيقونة</span><div class="emoji-pick" id="emojiPick">' + EMOJIS.map((e, i) => '<button data-e="' + e + '" class="' + (i === 0 ? 'on' : '') + '">' + e + '</button>').join('') + '</div></div>' +
      '<div class="field"><span>لون</span><div class="color-pick" id="colorPick">' + S.PALETTE.map((c, i) => '<button data-c="' + c + '" style="background:' + c + '" class="' + (i === 0 ? 'on' : '') + '"></button>').join('') + '</div></div>' +
      '<label class="field"><span>تاريخ الامتحان (اختياري)</span><input class="input" id="sExam" type="datetime-local"></label>' +
      '<button class="btn primary block" data-x="save">ضيف</button>',
      { after: (b) => {
        let emoji = EMOJIS[0], color = S.PALETTE[0];
        b.querySelectorAll('#emojiPick button').forEach((x) => (x.onclick = () => {
          b.querySelectorAll('#emojiPick button').forEach((y) => y.classList.remove('on'));
          x.classList.add('on'); emoji = x.dataset.e;
        }));
        b.querySelectorAll('#colorPick button').forEach((x) => (x.onclick = () => {
          b.querySelectorAll('#colorPick button').forEach((y) => y.classList.remove('on'));
          x.classList.add('on'); color = x.dataset.c;
        }));
        b.querySelector('[data-x="save"]').onclick = () => {
          const name = b.querySelector('#sName').value.trim();
          if (!name) { U.toast('اكتب اسم المادة'); return; }
          const ex = b.querySelector('#sExam').value;
          S.addSubject(name, { emoji, color, examAt: ex ? new Date(ex).getTime() : null });
          U.closeSheet();
          U.toast('اتضافت');
          root.App.route();
        };
      } });
  }

  /* ============================ مادة ============================ */
  Screens.subject = function (id, tab) {
    const st = S.get();
    const s = S.getSubject(id);
    if (!s) { location.hash = '#/subjects'; return; }
    const now = Date.now();
    const cards = st.cards.filter((c) => c.subjectId === id && !c.suspended);
    const stt = P.subjectStats(id, now);
    tab = tab || 'cards';
    const due = cards.filter((c) => SR.isDue(c, now) || SR.isNew(c)).length;

    let h = '<div class="stack">';
    h += '<section class="card hero" style="border-color:' + s.color + '33">' +
      '<div class="hero-top">' +
        U.ring(stt.mastery, 84, 8, '<div><div class="ring-n" style="color:' + s.color + '">' + Math.round(stt.mastery * 100) + '</div><div class="ring-l">إتقان %</div></div>') +
        '<div class="hero-txt"><h2 style="font-size:22px">' + esc(s.emoji + ' ' + s.name) + '</h2>' +
        '<p>' + U.arCount(cards.length, 'بطاقة واحدة', 'بطاقتين', 'بطاقات', 'بطاقة') + ' · ' + due + ' مستحق' + (s.examAt ? ' · امتحان ' + U.untilText(s.examAt) : '') + '</p></div>' +
      '</div>' +
      '<div class="hero-actions">' +
        '<button class="btn primary" data-act="study">' + (due ? 'ذاكر ' + Math.min(due, 60) : 'مراجعة') + '</button>' +
        '<button class="btn" data-act="import">' + U.icon('plus', 18) + ' محتوى</button>' +
      '</div>' +
    '</section>';

    const pred = root.Insight && root.Insight.predict ? root.Insight.predict(id) : null;
    if (pred && pred.n >= 3) {
      const okp = pred.score >= pred.target;
      h += '<section class="card tight">' +
        '<div class="row between"><span class="kicker">توقع درجتك في الفاينل</span>' +
        '<span class="badge ' + (okp ? 'ok' : 'due') + '">' + pred.score + '٪</span></div>' +
        U.sparkline(pred.series.length ? pred.series : [pred.score], { h: 38 }) +
        '<p class="xs muted" style="margin-top:4px">الحساب: إتقانك (' + Math.round(pred.mastery * 100) + '٪) × ' + Math.round(pred.wm * 100) + '٪ + دقتك آخر أسبوعين (' + Math.round(pred.acc * 100) + '٪) × ' + Math.round(pred.wa * 100) + '٪. ' +
        (okp ? 'فوق هدفك (' + pred.target + '٪) — كمّل بنفس الطريقة.' : 'أقل من هدفك (' + pred.target + '٪) — <a href="#/least/' + id + '" style="color:var(--teal)">شوف أقل حاجة تنجح</a>.') +
        ' <button class="linkbtn" data-act="assume">عدّل الافتراضات</button>' +
        '</p></section>';
    }

    h += '<div class="quicklinks">' +
      '<a href="#/road/' + id + '"><span>🛣️</span>طريق</a>' +
      '<a href="#/success/' + id + '"><span>🎯</span>النجاح</a>' +
      '<a href="#/least/' + id + '"><span>🪫</span>الأدنى</a>' +
      '<a href="#/mock/' + id + '"><span>📝</span>امتحان</a>' +
      '<a href="#/exams/' + id + '"><span>🧠</span>ذاكرة</a>' +
      '<a href="#/paper/' + id + '"><span>🖨️</span>ورق</a>' +
      '<a href="#/files/' + id + '"><span>📁</span>ملفات</a>' +
      '<a href="#/subject/' + id + '/resources"><span>🔎</span>مصادر</a>' +
      '</div>';

    h += '<div class="seg" id="subTabs">' +
      [['cards', 'البطاقات'], ['sources', 'محتوى المادة'], ['resources', 'مصادر'], ['map', 'الخريطة']].map((x) =>
        '<button data-t="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>';

    if (tab === 'cards') {
      if (!cards.length) {
        h += '<div class="empty"><div class="glyph">✍️</div><h3>مفيش بطاقات لسه</h3><p>الصق محاضرة أو ملزمة، والتطبيق هيحوّلها لأسئلة استدعاء.</p><button class="btn primary" data-act="import">ضيف محتوى</button></div>';
      } else {
        h += '<input class="input" id="cardSearch" placeholder="دوّر في البطاقات…">';
        h += '<div class="list" id="cardList">' + cards.slice().reverse().map((c) => {
          const m = SR.mastery(c);
          const col = m < 0.35 ? 'var(--rose)' : m < 0.65 ? 'var(--gold)' : 'var(--green)';
          const ico = c.kind === 'def' ? '📖' : c.kind === 'list' ? '📋' : c.kind === 'num' ? '🔢' : c.kind === 'why' ? '🤔' : '⬜';
          return '<button class="lrow" data-card="' + c.id + '">' +
            '<span class="ico" style="background:' + col + '22;color:' + col + '">' + ico + '</span>' +
            '<span class="t"><b>' + esc(c.q.slice(0, 90)) + '</b><span>' + esc((c.heading || c.term || '').slice(0, 40)) + (c.suspended ? ' · موقوفة' : '') + '</span></span>' +
            '<span class="end">' + Math.round(m * 100) + '%</span></button>';
        }).join('') + '</div>';
      }
    } else if (tab === 'sources') {
      const srcs = st.sources.filter((x) => x.subjectId === id);
      const nFiles = (s.files || []).length;
      h += '<a class="btn block soft" href="#/files/' + id + '">📁 ملفات المادة' + (nFiles ? ' (' + nFiles + ')' : '') + '</a>' +
        '<p class="xs muted" style="margin:6px 2px 10px">ملفات المحاضرات الأصلية (PDF والسلايدات) بتتخزن جوه المادة وتتفتح من هنا في أي وقت.</p>';
      h += '<button class="btn block soft" data-act="import">' + U.icon('plus', 18) + ' استورد محاضرة أو ملزمة</button>' +
        '<div class="row" style="gap:8px;margin-top:8px">' +
          '<a class="btn ghost grow sm" href="#/repeat/' + id + '">🔁 المتكرر</a>' +
          '<a class="btn ghost grow sm" href="#/tail/' + id + '">⏭️ آخره</a>' +
        '</div>' +
        (srcs.some((x) => st.cards.some((c) => c.sourceId === x.id)) ? '<button class="btn block soft" style="margin-top:8px" data-pretest-first="' + id + '">🤔 امتحنّي قبل ما أذاكر</button>' : '') +
        (srcs.length ? '<button class="btn block ghost" style="margin-top:8px" data-drdict="' + id + '">📖 قاموس الدكتور</button>' : '') +
        '<button class="btn block ghost" style="margin-top:8px" data-act="share">' + U.icon('download', 18) + ' شارك المادة مع زميل</button>' +
        '<p class="xs muted" style="margin-top:6px">بتنزّل ملف صغير فيه بطاقات المادة. زميلك يفتح راسخ ويستورد نفس الملف — من غير حساب ولا سيرفر.</p>';
      if (!srcs.length) h += '<div class="empty"><div class="glyph">📄</div><h3>مفيش محتوى محفوظ</h3><p>أي محاضرة تحمّلها أو تلصقها بتتحفظ هنا لوحدها — الملف الأصلي بيتخزن في «ملفات المادة».</p>' +
        '<button class="btn primary" data-act="import">استورد أول محاضرة</button></div>';
      else h += '<p class="xs muted" style="margin-bottom:8px">' + srcs.length + ' محاضرة محفوظة — دوس على أي واحدة تفتحها أو تعيد توليد أسئلتها.</p>' +
        '<div class="list">' + srcs.slice().reverse().map((x) =>
        '<div class="lrow" data-src="' + x.id + '"><span class="ico">📄</span><span class="t"><b>' + esc(x.title) + '</b>' +
        '<span>' + (x.words || Math.round((x.chars || 0) / 5)) + ' كلمة · ' + (x.cards || 0) + ' بطاقة · ' + U.arDate(x.createdAt) + (x.status === 'draft' ? ' · محفوظة' : '') + '</span></span>' +
        '<button class="icon-btn" data-pretest="' + x.id + '" aria-label="امتحنّي قبل ما أذاكر" style="width:32px;height:32px;color:var(--gold)">؟</button>' +
        '<button class="icon-btn" data-delsrc="' + x.id + '" aria-label="حذف المصدر" style="width:32px;height:32px">' + U.icon('trash', 16) + '</button></div>').join('') + '</div>';
    } else if (tab === 'resources') {
      h += root.Resources.tab(id);
    } else {
      h += termMap(id);
      const curve = P.forgettingCurve(id, 7, now);
      h += '<section class="card tight"><div class="card-h"><h3>منحنى النسيان</h3></div>' + U.sparkline(curve, { h: 44 }) +
        '<div class="row between xs muted" style="margin-top:6px"><span>النهاردة ' + Math.round(curve[0] * 100) + '%</span><span>بعد أسبوع ' + Math.round(curve[curve.length - 1] * 100) + '%</span></div>' +
        '<p class="xs muted" style="margin-top:8px">ده متوسط احتمال إنك تفتكر بطاقات المادة لو مذاكرتهاش. كل ما الخط ينزل أسرع، كل ما محتاج مراجعة أقرب.</p></section>';
    }
    h += '</div>';

    view(h, (v) => {
      v.querySelectorAll('#subTabs button').forEach((b) => (b.onclick = () => Screens.subject(id, b.dataset.t)));
      const st1 = v.querySelector('[data-act="study"]');
      if (st1) st1.onclick = () => root.Review.start({ subjectId: id });
      v.querySelectorAll('[data-act="import"]').forEach((b) => (b.onclick = () => { location.hash = '#/import/' + id; }));
      v.querySelectorAll('[data-act="assume"]').forEach((b) => (b.onclick = () => {
        if (root.Insight && root.Insight.assumeSheet) root.Insight.assumeSheet(id, () => Screens.subject(id, tab));
      }));
      const shareBtn = v.querySelector('[data-act="share"]');
      if (shareBtn) shareBtn.onclick = () => {
        const data = S.exportSubject(id);
        if (!data) return;
        const blob = new Blob([data], { type: 'application/json' });
        const a = D.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'rasikh-' + (s.name || 'subject').replace(/\s+/g, '-') + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        U.toast('الملف اتنزل — ابعته لزميلك');
      };
      v.querySelectorAll('[data-pretest]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); location.hash = '#/pretest/' + b.dataset.pretest; }));
      const dd = v.querySelector('[data-drdict]');
      if (dd) dd.onclick = () => { location.hash = '#/drdict/' + dd.dataset.drdict; };
      const pf = v.querySelector('[data-pretest-first]');
      if (pf) pf.onclick = () => {
        const first = st.sources.filter((x) => x.subjectId === pf.dataset.pretestFirst && st.cards.some((c) => c.sourceId === x.id)).slice(-1)[0];
        if (first) location.hash = '#/pretest/' + first.id;
      };
      v.querySelectorAll('[data-src]').forEach((row) => (row.onclick = (e) => {
        if (e.target.closest('[data-delsrc]') || e.target.closest('[data-pretest]')) return;
        location.hash = '#/import/' + id + '?src=' + row.dataset.src;
      }));
      v.querySelectorAll('[data-delsrc]').forEach((b) => (b.onclick = () => {
        const srcId = b.dataset.delsrc;
        const n = S.get().cards.filter((c) => c.sourceId === srcId).length;
        U.sheet('<h2>تحذف المصدر؟</h2><p class="sub">هيتشال معاه ' + n + ' بطاقة.</p><div class="row" style="gap:8px"><button class="btn ghost grow" data-x="no">لأ</button><button class="btn danger grow" data-x="yes">احذف</button></div>',
          { after: (bb) => {
            bb.querySelector('[data-x="no"]').onclick = U.closeSheet;
            bb.querySelector('[data-x="yes"]').onclick = () => { S.removeSource(srcId); U.closeSheet(); Screens.subject(id, 'sources'); };
          } });
      }));
      const cs = v.querySelector('#cardSearch');
      if (cs) cs.oninput = () => {
        const q = E.normAr(cs.value);
        v.querySelectorAll('#cardList [data-card]').forEach((row) => {
          const card = S.getCard(row.dataset.card);
          row.style.display = !q || E.normAr(card.q + ' ' + card.a).includes(q) ? '' : 'none';
        });
      };
      v.querySelectorAll('[data-card]').forEach((row) => (row.onclick = () => cardSheet(row.dataset.card, () => Screens.subject(id, tab))));
    });
  };

  function cardSheet(cardId, after) {
    const card = S.getCard(cardId);
    if (!card) return;
    const m = Math.round(SR.mastery(card) * 100);
    U.sheet('<h2>البطاقة</h2><p class="sub">' + esc(card.heading || card.term || '') + ' · إتقان ' + m + '%</p>' +
      '<label class="field"><span>السؤال</span><textarea class="input" id="cq" style="min-height:80px">' + esc(card.q) + '</textarea></label>' +
      '<label class="field"><span>الإجابة</span><textarea class="input" id="ca" style="min-height:80px">' + esc(card.a) + '</textarea></label>' +
      '<div class="row" style="gap:8px;margin-bottom:8px">' +
        '<button class="btn primary grow" data-x="save">احفظ</button>' +
        '<button class="btn ghost" data-x="suspend">' + (card.suspended ? 'رجّعها' : 'وقّفها') + '</button>' +
        '<button class="btn danger" data-x="del">' + U.icon('trash', 18) + '</button>' +
      '</div>' +
      (card.src ? '<p class="srcnote">' + esc(card.src) + '</p>' : ''),
      { after: (b) => {
        b.querySelector('[data-x="save"]').onclick = () => {
          const q = b.querySelector('#cq').value.trim(), a = b.querySelector('#ca').value.trim();
          if (!q || !a) { U.toast('السؤال والإجابة مطلوبين'); return; }
          S.updateCard(card.id, { q, a, conf: 1 });
          U.closeSheet(); U.toast('اتعدلت'); if (after) after();
        };
        b.querySelector('[data-x="suspend"]').onclick = () => {
          S.updateCard(card.id, { suspended: !card.suspended });
          U.closeSheet(); U.toast(card.suspended ? 'رجعت للمراجعة' : 'اتوقفت'); if (after) after();
        };
        b.querySelector('[data-x="del"]').onclick = () => {
          S.removeCard(card.id); U.closeSheet(); U.toast('اتمسحت'); if (after) after();
        };
      } });
  }

  /* ============================ خريطة المصطلحات ============================ */
  function termMap(subjectId) {
    const now = Date.now();
    const stt = P.subjectStats(subjectId, now);
    const terms = stt.terms.slice(0, 16);
    if (!terms.length) return '<div class="empty"><div class="glyph">🗺️</div><h3>الخريطة فاضية</h3><p>ضيف محتوى الأول، وبعدها هتشوف المصطلحات اللي محتاجة شغل.</p></div>';
    const W = 340, H = 260;
    const maxCards = Math.max.apply(null, terms.map((t) => t.cards));
    const placed = [];
    const rand = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
    terms.forEach((t, i) => {
      const r = 16 + Math.sqrt(t.cards / maxCards) * 30;
      let cx, cy, tries = 0;
      do {
        const ang = i * 2.399 + rand(i) * 0.8;
        const rad = 26 + Math.sqrt(i + 0.4) * 42 + rand(i + 7) * 12;
        cx = W / 2 + Math.cos(ang) * rad * 1.18;
        cy = H / 2 + Math.sin(ang) * rad * 0.82;
        cx = Math.max(r + 6, Math.min(W - r - 6, cx));
        cy = Math.max(r + 6, Math.min(H - r - 6, cy));
        tries++;
      } while (tries < 40 && placed.some((p) => Math.hypot(p.x - cx, p.y - cy) < p.r + r + 3));
      placed.push({ x: cx, y: cy, r, t });
    });
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="خريطة نقاط الضعف">' +
      '<defs><radialGradient id="mg" cx="50%" cy="0%" r="90%"><stop offset="0" stop-color="#8b5cff" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#mg)"/>';
    placed.forEach((p) => {
      const m = p.t.mastery;
      const col = m < 0.35 ? '#ff6b8b' : m < 0.6 ? '#ffc861' : m < 0.82 ? '#8b5cff' : '#3ddc97';
      const label = p.t.term.length > 16 ? p.t.term.slice(0, 15) + '…' : p.t.term;
      const fs = Math.max(8, Math.min(12, p.r / 2.6));
      svg += '<g class="bub" data-term="' + esc(p.t.term) + '">' +
        '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + p.r.toFixed(1) + '" fill="' + col + '" fill-opacity="' + (0.14 + (1 - m) * 0.22).toFixed(2) + '" stroke="' + col + '" stroke-opacity=".55" stroke-width="1.2"/>' +
        '<text x="' + p.x.toFixed(1) + '" y="' + (p.y + fs * 0.35).toFixed(1) + '" text-anchor="middle" font-size="' + fs.toFixed(1) + '" fill="#f4f1ff" font-family="Readex Pro, sans-serif">' + esc(label) + '</text>' +
        '<text x="' + p.x.toFixed(1) + '" y="' + (p.y + p.r - 4).toFixed(1) + '" text-anchor="middle" font-size="8" fill="rgba(255,255,255,.55)" font-family="Readex Pro, sans-serif">' + p.t.cards + '</text>' +
        '</g>';
    });
    svg += '</svg>';
    return '<section class="card tight" style="padding:10px">' + svg +
      '<div class="map-legend"><span><i style="background:#ff6b8b"></i>ضعيف</span><span><i style="background:#ffc861"></i>متوسط</span><span><i style="background:#8b5cff"></i>كويس</span><span><i style="background:#3ddc97"></i>راسخ</span></div>' +
      '<p class="xs muted" style="text-align:center;margin-top:6px">دوس على أي دايرة تذاكر بطاقاتها لوحدها</p></section>';
  }

  /* ============================ الخريطة ============================ */
  Screens.map = function () {
    const st = S.get();
    const now = Date.now();
    const subs = st.subjects.filter((s) => st.cards.some((c) => c.subjectId === s.id));
    let h = '<div class="stack">';
    if (!subs.length) {
      h += '<div class="empty"><div class="glyph">🗺️</div><h3>الخريطة هتظهر لما تضيف محتوى</h3><p>ضيف مادة ومحاضرة، وهنرسملك خريطة نقاط ضعفك.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div></div>';
      return view(h);
    }
    const all = subs.map((s) => P.subjectStats(s.id, now));
    const weakest = subs.slice().sort((a, b) => P.subjectStats(a.id, now).mastery - P.subjectStats(b.id, now).mastery)[0];
    const totalDue = all.reduce((a, x) => a + x.due + x.fresh, 0);

    h += '<section class="card hero"><div class="kicker">قبل الامتحان</div>' +
      '<h2 style="font-size:20px;margin-top:3px">أضعف مادة عندك: ' + esc(weakest.name) + '</h2>' +
      '<p class="small muted" style="margin-top:4px">' + totalDue + ' بطاقة محتاجة شغل على مستوى كل المواد. الخريطة دي بتقولك تبدأ منين.</p>' +
      '<div class="hero-actions"><button class="btn primary" data-act="plan">' + U.icon('moon', 18) + ' اعمل خطة ليلة الامتحان</button></div></section>';

    subs.forEach((s) => {
      const stt = P.subjectStats(s.id, now);
      const curve = P.forgettingCurve(s.id, 7, now);
      const drop = Math.round((curve[0] - curve[curve.length - 1]) * 100);
      h += '<section class="card">' +
        '<div class="card-h"><h3>' + esc(s.emoji + ' ' + s.name) + '</h3><span class="grow"></span>' +
        '<span class="badge ' + P.riskLabel(stt.mastery).cls + '">' + P.riskLabel(stt.mastery).t + '</span></div>' +
        '<div class="row" style="gap:12px;align-items:flex-start">' +
          '<div class="grow" style="min-width:0">' + U.sparkline(curve, { h: 40 }) +
            '<div class="xs muted" style="margin-top:4px">لو مذاكرتش: هتفقد ' + Math.max(0, drop) + '% خلال أسبوع · إتقان ' + Math.round(stt.mastery * 100) + '%</div>' +
          '</div>' +
          '<button class="btn sm soft" data-study="' + s.id + '">ذاكر</button>' +
        '</div>' +
        termMap(s.id) +
      '</section>';
    });
    h += '</div>';
    view(h, (v) => {
      v.querySelectorAll('[data-study]').forEach((b) => (b.onclick = () => root.Review.start({ subjectId: b.dataset.study })));
      const pb = v.querySelector('[data-act="plan"]');
      if (pb) pb.onclick = () => { location.hash = '#/exam'; };
      v.querySelectorAll('[data-term]').forEach((g) => (g.onclick = () => {
        const term = g.dataset.term;
        const card = S.get().cards.find((c) => (c.term === term || c.heading === term) && !c.suspended);
        if (card) root.Review.start({ subjectId: card.subjectId, term });
      }));
    });
  };

  /* ============================ استيراد ============================ */
  /* حالة الاستيراد بتعيش بره الرسم. كائن واحد لكل مادة، بيفضل موجود مهما حصل
     إعادة رسم للشاشة (زي ما بيحصل لما ترجع من شاشة اختيار الملفات في أندرويد).
     العدّاد واسم الزرار ومعالج الضغط كلهم بيقروا من الكائن ده وقت التنفيذ،
     مش من نسخة قديمة اتعملت وقت الرسم. */
  const IMP = {};
  function impState(subjectId) {
    let s = IMP[subjectId];
    if (!s) {
      s = IMP[subjectId] = {
        files: [],
        pasted: '',
        title: '',
        draftId: null,
        density: 'normal',
        status: '',
        srcLoaded: null,
        extracted: null,
        seq: 0
      };
    }
    return s;
  }
  function impWords(t) { return String(t || '').trim().split(/\s+/).filter(Boolean).length; }
  function impFilesText(s) {
    return s.files.filter((f) => f.status === 'ok' && f.text).map((f) => f.text).join('\n\n');
  }
  function impPasted(s) {
    const ta = D.getElementById('impText');
    const live = ta ? String(ta.value || '') : '';
    return (live.trim() ? live : String(s.pasted || '')).trim();
  }
  function impCombined(s) {
    return [impPasted(s), impFilesText(s).trim()].filter(Boolean).join('\n\n');
  }
  function impTitleValue(s) {
    const inp = D.getElementById('impTitle');
    const live = inp ? String(inp.value || '').trim() : '';
    return live || String(s.title || '').trim();
  }

  /* كل حاجة بتقرا الحالة الحالية وتكتب في العناصر الموجودة دلوقتي بالـ id */
  function impSync(subjectId) {
    const s = impState(subjectId);
    const w = impWords(impCombined(s));
    const cnt = D.getElementById('impCount');
    if (cnt) cnt.textContent = w + ' كلمة' + (s.files.length ? ' · ' + s.files.length + ' ملف' : '');
    const gen = D.getElementById('genBtn');
    if (gen) {
      gen.disabled = w === 0;
      gen.textContent = w === 0 ? 'حوّلها أسئلة' : 'حوّلها أسئلة (' + w + ' كلمة)';
    }
    const clr = D.getElementById('clearFiles');
    if (clr) clr.hidden = !s.files.length;
    const stt = D.getElementById('impStatus');
    if (stt && s.status) stt.textContent = s.status;
    const ti = D.getElementById('impTitle');
    if (ti && !ti.value && s.title) ti.value = s.title;
    return w;
  }

  function impRenderFiles(subjectId) {
    const s = impState(subjectId);
    const list = D.getElementById('fileList');
    if (!list) return;
    list.innerHTML = s.files.map((f) => {
      const cls = f.status === 'ok' ? 'ok' : f.status === 'bad' ? 'bad' : '';
      return '<div class="filerow" data-fid="' + esc(f.id) + '">' +
        '<span class="fico">📄</span>' +
        '<span class="fname">' + esc(f.name) + '</span>' +
        '<span class="fstat ' + cls + '">' + esc(f.label || 'جارٍ القراءة…') + '</span>' +
        '<button class="icon-btn" data-rmfile="' + esc(f.id) + '" aria-label="شيل الملف" style="width:26px;height:26px;flex:0 0 auto">' + U.icon('trash', 13) + '</button>' +
        '</div>';
    }).join('');
    list.querySelectorAll('[data-rmfile]').forEach((b) => {
      b.onclick = () => {
        s.files = s.files.filter((f) => f.id !== b.dataset.rmfile);
        impRenderFiles(subjectId);
        impSync(subjectId);
      };
    });
  }

  /* حفظ النص المستورد في المادة على طول — من غير ما يستنى زرار الحفظ */
  function impPersist(subjectId, titleHint) {
    const s = impState(subjectId);
    const text = impCombined(s);
    const words = impWords(text);
    if (words < 5) return null;
    const title = impTitleValue(s) || titleHint || ('محاضرة ' + U.arDate(Date.now()));
    const chars = text.length;
    if (s.draftId) {
      const rec = S.updateSource(s.draftId, { text, words, chars, title });
      if (rec) return rec;
    }
    const made = S.addSource({ subjectId, title, text, words, chars, cards: 0, status: 'draft' });
    s.draftId = made.id;
    return made;
  }

  function impPreview(subjectId) {
    const s = impState(subjectId);
    const res = s.extracted;
    const pv = D.getElementById('preview');
    if (!res || !pv) return;
    const title = impTitleValue(s) || ('محاضرة ' + U.arDate(Date.now()));
    const kinds = res.stats.byKind || {};
    const label = { def: 'تعريف', list: 'قائمة', num: 'رقم', why: 'سبب', cloze: 'إكمال', concept: 'شرح' };
    let ph = '<section class="card"><div class="card-h"><h3>الأسئلة الجاهزة (' + res.cards.length + ')</h3></div>' +
      '<div class="chips" style="margin-bottom:12px">' + Object.keys(kinds).map((k) => '<span class="badge">' + (label[k] || k) + ' ' + kinds[k] + '</span>').join('') + '</div>' +
      '<div class="stack sm" id="prevList">';
    res.cards.forEach((c, i) => {
      ph += '<div class="card tight" data-prev="' + i + '" style="padding:11px 12px">' +
        '<div class="row between" style="margin-bottom:4px"><span class="badge">' + (label[c.kind] || c.kind) + '</span>' +
        '<button class="icon-btn" data-del="' + i + '" style="width:28px;height:28px" aria-label="شيل">' + U.icon('trash', 14) + '</button></div>' +
        '<div dir="auto" style="font-size:14px;font-weight:600;line-height:1.6">' + qfmt(c.q) + '</div>' +
        '<div class="small muted" style="margin-top:4px;line-height:1.7">' + esc(c.a).replace(/\n/g, ' · ') + '</div>' +
      '</div>';
    });
    ph += '</div><button class="btn primary block" style="margin-top:12px" data-act="save">احفظ ' + res.cards.length + ' بطاقة</button>' +
      '<p class="xs muted" style="margin-top:8px">شيل أي سؤال مش عاجبك — الباقي هيتحفظ ويدخل جدول المراجعة.</p></section>';
    pv.innerHTML = ph;
    pv.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
      res.cards.splice(parseInt(b.dataset.del, 10), 1);
      impPreview(subjectId);
    }));
    pv.querySelector('[data-act="save"]').onclick = () => {
      const before = S.get().cards.filter((c) => c.subjectId === subjectId && !c.suspended);
      const text = impCombined(s);
      const words = impWords(text);
      const chars = text.length;
      let src = s.draftId ? S.updateSource(s.draftId, { title, chars, cards: res.cards.length, status: 'ready', text, words }) : null;
      if (!src) {
        src = S.addSource({ subjectId, title, chars, cards: res.cards.length, text, words, status: 'ready' });
        s.draftId = src.id;
      }
      res.cards.forEach((c) => S.addCard(Object.assign({ subjectId, sourceId: src.id }, c)));
      U.toast('اتحفظت ' + res.cards.length + ' بطاقة');
      U.haptic([12, 40, 12]);
      s.files = [];
      s.pasted = '';
      s.title = '';
      s.draftId = null;
      s.extracted = null;
      s.status = '';
      s.srcLoaded = null;
      if (before.length) return lectureHook(before);
      location.hash = '#/subject/' + subjectId;
      root.App.route();
    };
    pv.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  Screens.import = function (subjectId, params) {
    const s = S.getSubject(subjectId);
    if (!s) { location.hash = '#/subjects'; return; }
    const st = impState(subjectId);

    if (params && params.src && st.srcLoaded !== params.src) {
      const src = S.get().sources.find((x) => x.id === params.src);
      if (src) {
        st.srcLoaded = params.src;
        st.draftId = src.id;
        st.pasted = src.text || '';
        st.title = src.title || '';
        st.extracted = null;
        st.status = 'المحاضرة دي محفوظة عندك من ' + U.arDate(src.createdAt) + ' — تقدر تعيد توليد الأسئلة أو تمسحها';
      }
    }

    let h = '<div class="stack">';
    if (!root.Import) {
      h += '<div class="card tight" style="border-color:rgba(255,107,139,.5);background:rgba(255,107,139,.09)">' +
        '<b class="small">النسخة القديمة لسه شغالة</b>' +
        '<div class="xs muted" style="margin-top:4px">محرّك قراءة PDF/Word مش محمّل. روح «تقدّمي» → «تحديث التطبيق».</div></div>';
    }
    h += '<section class="card"><div class="card-h"><h3>استورد محتوى — ' + esc(s.name) + '</h3></div>' +
      '<label class="field"><span>عنوان المحاضرة</span><input class="input" id="impTitle" value="' + esc(st.title) + '" placeholder="مثال: المحاضرة 5 — التنظيم"></label>' +
      '<div class="row between" style="gap:8px;margin-bottom:6px">' +
        '<label class="btn sm ghost" style="cursor:pointer">' + U.icon('upload', 16) + ' اختار ملف أو أكتر' +
          '<input type="file" id="impFile" multiple accept=".txt,.md,.csv,.pdf,.docx,image/*,text/plain,application/pdf" hidden></label>' +
        '<span class="xs muted" id="impCount">0 كلمة</span>' +
      '</div>' +
      '<div id="fileList" class="stack sm" style="margin-bottom:8px"></div>' +
      '<button class="btn ghost block sm" id="clearFiles" hidden style="margin-bottom:10px">مسح الملفات</button>' +
      '<label class="field"><span>أو الصق النص هنا (اختياري)</span><textarea class="input" id="impText" dir="auto" placeholder="الصق المحاضرة أو الملزمة… كل ما النص يكون منظم بعناوين ونقاط، كل ما الأسئلة تطلع أحسن">' + esc(st.pasted) + '</textarea></label>' +
      '<div class="field"><span>كثافة الأسئلة</span><div class="seg" id="densSeg">' +
        '<button data-d="light">خفيف</button><button data-d="normal">متوسط</button><button data-d="rich">غني</button></div></div>' +
      '<button class="btn primary block" id="genBtn" data-act="gen" disabled>حوّلها أسئلة</button>' +
      '<p class="xs muted" id="impStatus" style="margin-top:8px">PDF، Word، صورة، أو نص — كله بيتقرا على جهازك. الصور بتمر على OCR: النص المطبوع بينفع، الخط اليدوي مش مضمون.</p>' +
    '</section><div id="preview"></div></div>';

    view(h, (v) => {
      const el = (id) => D.getElementById(id);

      /* الصفوف المحفوظة في الحالة تترسم من الأول — عشان تعيش أي إعادة رسم */
      impRenderFiles(subjectId);

      const ta = el('impText');
      ta.oninput = () => {
        st.pasted = ta.value;
        impSync(subjectId);
        clearTimeout(ta._pt);
        ta._pt = setTimeout(() => impPersist(subjectId), 900);
      };

      const ti = el('impTitle');
      ti.oninput = () => { st.title = ti.value.trim(); };

      v.querySelectorAll('#densSeg button').forEach((b) => {
        b.classList.toggle('on', b.dataset.d === st.density);
        b.onclick = () => {
          v.querySelectorAll('#densSeg button').forEach((x) => x.classList.remove('on'));
          b.classList.add('on');
          st.density = b.dataset.d;
        };
      });

      el('clearFiles').onclick = () => {
        st.files = [];
        st.status = 'اتمسحت الملفات — تقدر تختار غيرها';
        impRenderFiles(subjectId);
        impSync(subjectId);
      };

      el('impFile').onchange = async (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;
        let okCount = 0;
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          const rec = { id: 'f' + (++st.seq), name: f.name, text: '', status: 'reading', label: 'جارٍ القراءة…', words: 0 };
          st.files.push(rec);
          try { if (root.Files && root.Files.add) root.Files.add(subjectId, f).catch(function () {}); } catch (e) {}
          st.status = 'بيقرا ' + (i + 1) + ' من ' + files.length + ': ' + f.name;
          impRenderFiles(subjectId);
          impSync(subjectId);
          const slow = setTimeout(() => {
            if (rec.status !== 'reading') return;
            rec.label = 'لسه بيقرا… (ملف كبير)';
            st.status = 'الملف كبير — سيب الشاشة مفتوحة، بيقرا على جهازك';
            impRenderFiles(subjectId);
            impSync(subjectId);
          }, 8000);
          try {
            const res = await root.Import.read(f, (label, pct) => {
              rec.label = label + (pct != null && pct < 1 ? ' ' + Math.round(pct * 100) + '٪' : '');
              impRenderFiles(subjectId);
            });
            clearTimeout(slow);
            const text = String((res && res.text) || '').trim();
            const w = impWords(text);
            if (w >= 5) {
              rec.text = text;
              rec.words = w;
              rec.status = 'ok';
              rec.label = w + ' كلمة ✓';
              okCount++;
            } else {
              rec.status = 'bad';
              rec.label = (res && (res.kind === 'image' || res.scanned)) ? 'مفيش نص — جرّب صورة أوضح' : 'الملف فاضي — مفيش نص فيه';
            }
            if (!impTitleValue(st)) {
              st.title = f.name.replace(/\.[^.]+$/, '');
              el('impTitle').value = st.title;
            }
            impPersist(subjectId, f.name.replace(/\.[^.]+$/, ''));
          } catch (err) {
            clearTimeout(slow);
            console.warn(err);
            const why = String((err && (err.message || err.error || err)) || '');
            rec.status = 'bad';
            rec.label = /importScripts|worker|corePath|NetworkError|wasm/i.test(why)
              ? 'محرّك القراءة مش قادر يحمّل ملفاته — جرّب «تحديث التطبيق»'
              : (/حمّل|load|محمّل/i.test(why) ? 'محرّك القراءة مش محمّل — حدّث التطبيق'
                : ('فشل: ' + (why.slice(0, 40) || 'الملف مش مقروء')));
          }
          impRenderFiles(subjectId);
          impSync(subjectId);
        }
        const total = impSync(subjectId);
        st.status = okCount
          ? 'جاهز — ' + okCount + ' ملف اتقرا، الإجمالي ' + total + ' كلمة. دوس «حوّلها أسئلة»'
          : 'مفيش نص اتقرا من الملفات دي — جرّب ملف تاني أو الصق النص';
        impSync(subjectId);
      };

      el('genBtn').onclick = () => {
        /* بيقرا المحتوى من الحالة الحالية نفسها اللي العدّاد بيقرا منها */
        const text = impCombined(st);
        const wc = impWords(text);
        if (wc === 0) { U.toast('لسه مفيش محتوى — اختار ملف من فوق أو الصق المحاضرة الأول'); return; }
        if (wc < 40) { U.toast('النص ' + wc + ' كلمة بس — محتاج 40 كلمة على الأقل'); return; }
        const res = E.run(text, { density: st.density });
        if (!res.cards.length) { U.toast('مفيش أسئلة اتطلعت — جرّب نص أوضح أو كثافة أعلى'); return; }
        st.extracted = res;
        impPersist(subjectId);
        impPreview(subjectId);
      };

      if (st.extracted) impPreview(subjectId);
      impSync(subjectId);
    });
  };

  /* وصلة المحاضرات: قبل الجديد، سؤال من اللي فات */
  function lectureHook(prevCards) {
    const now = Date.now();
    const card = prevCards.slice().sort((a, b) => SR.risk(b, now) - SR.risk(a, now))[0];
    if (!card) return;
    const sub = S.getSubject(card.subjectId);
    U.sheet('<h2>قبل ما نبدأ الجديد</h2><p class="sub">من المحاضرة اللي فاتت — عشان الجديد يتعلّق بالقديم مش يبقى جزيرة لوحده.</p>' +
      '<div class="card tight"><div class="qmeta" style="margin-bottom:6px"><span class="badge">' + U.esc(sub ? sub.name : '') + '</span>' +
      (card.heading ? '<span class="badge">' + U.esc(card.heading) + '</span>' : '') + '</div>' +
      '<div style="font-weight:700;font-size:15px;line-height:1.7">' + U.esc(card.q) + '</div>' +
      '<div id="hookAns" hidden class="atext" style="margin-top:10px">' + U.esc(card.a).replace(/\n/g, '<br>') + '</div></div>' +
      '<div class="row" style="gap:8px;margin-top:12px" id="hookBtns"><button class="btn primary grow" data-x="reveal">أظهر</button></div>',
      { after: (b) => {
        b.querySelector('[data-x="reveal"]').onclick = () => {
          b.querySelector('#hookAns').hidden = false;
          b.querySelector('#hookBtns').innerHTML = '<button class="btn ghost grow" data-x="no">نسيت</button><button class="btn primary grow" data-x="yes">افتكرتها</button>';
          const done = (g) => {
            SR.schedule(card.srs, g, Date.now());
            card.hist = card.hist || { ok: 0, again: 0 };
            if (g >= 3) card.hist.ok++; else card.hist.again++;
            S.logReview(card.id, card.subjectId, g - 1, 0, { mode: 'hook' });
            U.closeSheet();
            location.hash = '#/subject/' + card.subjectId;
            root.App.route();
          };
          b.querySelector('[data-x="no"]').onclick = () => done(1);
          b.querySelector('[data-x="yes"]').onclick = () => done(3);
        };
      } });
  }

  /* ============================ ليلة الامتحان ============================ */
  Screens.exam = function (params) {
    const st = S.get();
    const now = Date.now();
    const preselect = params && params.sub ? [params.sub] : [];
    const subs = st.subjects;
    if (!subs.length) {
      view('<div class="empty"><div class="glyph">🌙</div><h3>محتاج مادة الأول</h3><p>ضيف مادة ومحتوى، وبعدها نقدر نعمل خطة.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const withExam = subs.filter((s) => s.examAt && s.examAt > now);
    const defaultExam = withExam.length ? withExam[0].examAt : null;
    const fmtLocal = (ts) => {
      const d = new Date(ts);
      const p = (n) => String(n).padStart(2, '0');
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
    };
    const chosen = new Set(preselect.length ? preselect : (withExam.length ? [withExam[0].id] : subs.slice(0, 1).map((s) => s.id)));

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">وضع ليلة الامتحان</div>' +
        '<h2 style="font-size:20px;margin-top:3px">الوقت اللي فاضل يتحوّل خطة</h2>' +
        '<p class="small muted" style="margin-top:4px">اختار المواد ووقت الامتحان. الخطة هتترتب على أضعف حاجة عندك، وتحسب البريك والنوم لو في وقت.</p>' +
      '</section>' +
      '<section class="card">' +
        '<div class="field"><span>المواد</span><div class="chips" id="exSubs">' +
          subs.map((s) => '<button class="chip ' + (chosen.has(s.id) ? 'on' : '') + '" data-s="' + s.id + '">' + esc(s.emoji + ' ' + s.name) + '</button>').join('') +
        '</div></div>' +
        '<label class="field"><span>وقت الامتحان</span><input class="input" id="exAt" type="datetime-local" value="' + fmtLocal(defaultExam || (now + 12 * 3600000)) + '"></label>' +
        '<div class="row between" style="margin-bottom:12px"><span class="small">احسب 5 ساعات نوم</span>' +
          '<button class="switch on" id="exSleep" role="switch" aria-checked="true"></button></div>' +
        '<button class="btn primary block" data-act="build">اعمل الخطة</button>' +
      '</section>' +
      '<div id="planOut"></div></div>';

    view(h, (v) => {
      v.querySelectorAll('#exSubs .chip').forEach((b) => (b.onclick = () => {
        const id = b.dataset.s;
        if (chosen.has(id)) { chosen.delete(id); b.classList.remove('on'); }
        else { chosen.add(id); b.classList.add('on'); }
      }));
      const sw = D.getElementById('exSleep');
      let sleep = true;
      sw.onclick = () => { sleep = !sleep; sw.classList.toggle('on', sleep); sw.setAttribute('aria-checked', String(sleep)); };
      v.querySelector('[data-act="build"]').onclick = () => {
        const val = D.getElementById('exAt').value;
        if (!val) { U.toast('حدد وقت الامتحان'); return; }
        if (!chosen.size) { U.toast('اختار مادة على الأقل'); return; }
        const plan = P.buildExamPlan({ examAt: new Date(val).getTime(), subjectIds: Array.from(chosen), sleep });
        if (!plan) { U.toast('وقت الامتحان لازم يكون في المستقبل'); return; }
        st.plans.unshift(plan);
        if (st.plans.length > 6) st.plans.pop();
        S.save();
        renderPlan(plan);
      };
      if (st.plans[0] && st.plans[0].examAt > now) renderPlan(st.plans[0]);
    });

    function renderPlan(plan) {
      const out = D.getElementById('planOut');
      const focus = plan.blocks.filter((b) => b.kind === 'focus');
      const doneN = focus.filter((b) => b.done).length;
      let ph = '<section class="card"><div class="card-h"><h3>خطتك لحد الامتحان</h3><span class="grow"></span>' +
        '<span class="badge">' + plan.covered + ' / ' + plan.dueTotal + ' بطاقة</span></div>' +
        '<div class="tiles" style="margin-bottom:12px">' +
          '<div class="tile"><div class="v">' + U.mins(plan.studyMinutes) + '</div><div class="k">مذاكرة</div></div>' +
          '<div class="tile teal"><div class="v">' + focus.length + '</div><div class="k">جلسة</div></div>' +
          '<div class="tile gold"><div class="v">' + doneN + '/' + focus.length + '</div><div class="k">خلصت</div></div>' +
        '</div>' +
        (plan.warnings.length ? '<div class="stack sm" style="margin-bottom:12px">' + plan.warnings.map((w) =>
          '<div class="card tight" style="border-color:rgba(255,200,97,.28);background:rgba(255,200,97,.06);padding:10px 12px"><span class="small">' + esc(w) + '</span></div>').join('') + '</div>' : '') +
        '<div class="tl">';
      plan.blocks.forEach((b) => {
        if (b.kind === 'break' || b.kind === 'sleep') {
          ph += '<div class="tl-item brk"><div class="plan-card brk"><div class="plan-time">' + U.clock(b.start) + ' — ' + U.clock(b.end) + '</div>' +
            '<h4>' + esc(b.label || 'بريك') + '</h4><div class="xs muted">' + esc(b.note || '') + '</div></div></div>';
          return;
        }
        if (b.kind === 'exam') {
          ph += '<div class="tl-item"><div class="plan-card" style="border-color:rgba(37,224,200,.35);background:rgba(37,224,200,.08)">' +
            '<div class="plan-time">' + U.clock(b.start) + '</div><h4>الامتحان</h4><div class="xs muted">' + esc(b.note || '') + '</div></div></div>';
          return;
        }
        if (b.kind === 'final') {
          ph += '<div class="tl-item"><div class="plan-card"><div class="plan-time">' + U.clock(b.start) + ' — ' + U.clock(b.end) + '</div>' +
            '<h4>' + esc(b.label) + '</h4><div class="xs muted">' + esc(b.note || '') + '</div></div></div>';
          return;
        }
        const isNow = Date.now() >= b.start && Date.now() < b.end;
        ph += '<div class="tl-item' + (isNow ? ' now' : '') + '"><div class="plan-card">' +
          '<div class="row between"><span class="plan-time">' + U.clock(b.start) + ' — ' + U.clock(b.end) + '</span>' +
          (b.done ? '<span class="badge ok">اتعملت</span>' : '') + '</div>' +
          '<h4>' + esc(b.subjectName) + (b.term ? ' · ' + esc(b.term) : '') + '</h4>' +
          '<div class="row between" style="margin-top:6px"><span class="xs muted">' + b.cards + ' بطاقة</span>' +
          (b.done ? '' : '<button class="btn sm soft" data-block="' + b.index + '">ابدأ الجلسة</button>') + '</div></div></div>';
      });
      ph += '</div></section>';
      out.innerHTML = ph;
      out.querySelectorAll('[data-block]').forEach((btn) => (btn.onclick = () => {
        const b = plan.blocks.find((x) => x.index === parseInt(btn.dataset.block, 10));
        if (b) root.Review.start({ cardIds: b.cardIds, planBlockId: b.index, planId: plan.id });
      }));
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  /* ============================ تقدّمي ============================ */
  Screens.stats = function () {
    const st = S.get();
    const now = Date.now();
    const cards = st.cards;
    let ok = 0, n = 0, min = 0;
    Object.keys(st.days).forEach((k) => { ok += st.days[k].ok || 0; n += st.days[k].n || 0; min += st.days[k].min || 0; });
    const acc = n ? Math.round((ok / n) * 100) : 0;
    const mastered = cards.filter((c) => SR.mastery(c) > 0.8).length;
    const streak = S.streak();
    const weak = cards.filter((c) => !c.suspended && !SR.isNew(c)).sort((a, b) => SR.mastery(a) - SR.mastery(b)).slice(0, 5);

    if (!cards.length) {
      const diag = S.status ? S.status() : { status: 'empty' };
      let h0 = '<div class="stack">';
      if (diag.status === 'error') {
        h0 += '<div class="empty"><div class="glyph">🧰</div><h3>في حاجة مش مظبوطة</h3>' +
          '<p>في بيانات محفوظة على الجهاز بس التطبيق مش قادر يقراها — دي مش حالة «مفيش محتوى». متعملش أي حاجة تمسح، افتح الاسترجاع وشوف اللي محفوظ.</p>' +
          '<a class="btn primary" href="#/recover">افتح الاسترجاع</a></div>';
      } else {
        h0 += '<div class="empty"><div class="glyph">📊</div><h3>مفيش محتوى لسه</h3>' +
          '<p>الأرقام هنا بتتحرك أول ما تذاكر أول بطاقة. ابدأ بمحاضرة، والتطبيق يحوّلها أسئلة.</p>' +
          '<a class="btn primary" href="#/subjects">ضيف محتوى</a></div>';
      }
      /* الأرقام مش موجودة، لكن الإعدادات والنسخة الاحتياطية ورقم البناء لازم يكونوا موجودين دايماً —
         قبل كده كانوا بيختفوا كلهم مع أول شاشة فاضية، والشاشة تبقى صفحة واحدة مش بتتحرك */
      h0 += dataBlock() + settingsBlock() + footerLine();
      h0 += '</div>';
      view(h0, (v) => {
        v.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => settingAction(b.dataset.set)));
      });
      return;
    }

    let h = '<div class="stack">';
    if (!n) {
      h += '<section class="card tight" style="border-color:rgba(37,224,200,.3);background:rgba(37,224,200,.06)">' +
        '<div class="small">مفيش مراجعة لسه — أول ما تجاوب أول بطاقة، الأرقام والخريطة هنا هتبدأ تتحرك.</div>' +
        '<a class="btn sm soft" style="margin-top:8px" href="#/today">ابدأ مراجعة</a></section>';
    }
    h += '<section class="card hero"><div class="row between"><div><div class="kicker">إجمالي</div>' +
      '<h2 style="font-size:22px">' + acc + '% استدعاء صحيح</h2>' +
      '<p class="small muted">من ' + n + ' مراجعة · ' + U.mins(min) + ' مذاكرة</p></div>' +
      '<div style="text-align:center"><div style="font-family:var(--ff-display);font-weight:900;font-size:34px;color:var(--gold)">' + streak + '</div><div class="xs muted">يوم متواصل</div></div></div>' +
      '</section>';
    h += '<div class="tiles">' +
      '<div class="tile"><div class="v">' + cards.length + '</div><div class="k">بطاقة</div></div>' +
      '<div class="tile teal"><div class="v">' + mastered + '</div><div class="k">راسخة</div></div>' +
      '<div class="tile violet"><div class="v">' + st.subjects.length + '</div><div class="k">مادة</div></div>' +
    '</div>';
    h += '<div class="section-head"><h2>آخر 16 أسبوع</h2></div><section class="card tight">' + U.heatmap(16) + '</section>';

    if (cards.length) {
      h += '<div class="section-head"><h2>الإتقان لكل مادة</h2></div><section class="card">';
      st.subjects.forEach((s) => {
        const stt = P.subjectStats(s.id, now);
        if (!stt.cards) return;
        h += '<div style="margin-bottom:11px"><div class="row between xs" style="margin-bottom:4px"><span>' + esc(s.emoji + ' ' + s.name) + '</span><span class="muted">' + Math.round(stt.mastery * 100) + '%</span></div>' +
          '<div class="bar"><i style="width:' + Math.round(stt.mastery * 100) + '%"></i></div></div>';
      });
      h += '</section>';
    }

    if (weak.length) {
      h += '<div class="section-head"><h2>أضعف 5 بطاقات</h2></div><div class="list">' +
        weak.map((c) => {
          const m = Math.round(SR.mastery(c) * 100);
          return '<button class="lrow" data-card="' + c.id + '"><span class="ico" style="background:rgba(255,107,139,.15);color:#ffb3c1">' + m + '%</span>' +
            '<span class="t"><b>' + esc(c.q.slice(0, 80)) + '</b><span>' + esc(c.heading || c.term || '') + '</span></span></button>';
        }).join('') + '</div>';
    }

    const pred = P.subjectStats ? null : null;
    h += '<div class="section-head"><h2>تحليل وتخطيط</h2></div><div class="list">' +
      row('🗺️', 'خريطة الأخطاء', 'فين بالظبط بتغلط', 'go:#/mistakes') +
      row('📈', 'ثبات المعلومة', 'بتفضل معاك ولا بتتبخر', 'go:#/retention') +
      row('🎯', 'حاسبة النجاح', 'عايز كام في الفاينل', 'go:#/success') +
      row('🪫', 'أقل حاجة تنجح', 'لو الوقت ضاع', 'go:#/least') +
      row('🗺️', 'خريطة الطريق اليومية', 'جملة واحدة تقولك تعمل إيه النهاردة', 'go:#/daily') +
      row('📖', 'قاموس الدكتور', 'كلماته هو ومعاها جمله', 'go:#/drdict') +
      row('🎙️', 'صوتك الصبح', 'سجّل شرحك بالليل واسمعه الصبح', 'go:#/myvoice') +
      row('⏳', 'حاسبة الوقت الحقيقي', 'كام ساعة مذاكرة فاضلة بعد النوم والمواصلات', 'go:#/time') +
      row('🛣️', 'طريق المنهج', 'انت فين وفاضل كام', 'go:#/road') +
      row('🧠', 'ذاكرة الامتحانات', 'الدكتور بيجيب إيه', 'go:#/exams') +
      row('🧱', 'حائط المفاهيم', 'اللي لسه مش راسخ', 'go:#/wall') +
      row('🏛️', 'أرشيف الإتقان', 'كل حاجة راسخة، بالتاريخ', 'go:#/archive') +
      row('🔤', 'كلماتي', 'الكلمات اللي وقفت قصادك', 'go:#/words') +
      '</div>';

    h += dataBlock() + settingsBlock() + footerLine();
    h += '</div>';

    view(h, (v) => {
      v.querySelectorAll('[data-card]').forEach((b) => (b.onclick = () => cardSheet(b.dataset.card, () => Screens.stats())));
      v.querySelectorAll('[data-set]').forEach((b) => (b.onclick = () => settingAction(b.dataset.set)));
    });

    function footerLine() {
      return '<p class="xs muted" style="text-align:center;margin-top:6px">راسخ · بناء ' + (root.App && root.App.BUILD || '') + ' · كل حاجة محفوظة على جهازك · شغال بدون نت</p>';
    }

    function dataBlock() {
      const pz = st.profile.persist || {};
      return '<div class="section-head"><h2>بياناتك فين</h2></div>' +
        '<section class="card tight"><div class="small" style="line-height:1.9">' +
          'كل حاجة — المواد، المحاضرات، البطاقات، تقدمك — متخزنة جوه متصفح الموبايل على الجهاز ده، مفيش سيرفر.<br>' +
          '• مسح <b>سجل التصفح</b> أو الكوكيز لوحدهم مش بيمسح حاجة.<br>' +
          '• <b>مسح بيانات الموقع</b> (Clear site data) بيمسح كل حاجة. من كروم: الإعدادات ← الخصوصية والأمان ← مسح بيانات التصفح ← بيانات المواقع، أو الإعدادات ← إعدادات المواقع ← التخزين.' +
        '</div>' +
        '<div class="xs muted" style="margin-top:8px">' +
          (pz.ok
            ? '✅ المتصفح وافق يحتفظ بالبيانات، فمش هيمسحها لوحده لما مساحة الجهاز تضيق.'
            : (pz.at ? '⚠️ المتصفح رفض التخزين الدائم — يعني ممكن يمسح البيانات لوحده لو مساحة الجهاز ضاقت. خد نسخة احتياطية بانتظام.' : 'بنسأل المتصفح دلوقتي…')) +
          (st.profile.lastExport ? '<br>آخر نسخة احتياطية: ' + U.arDate(st.profile.lastExport) + '.' : '<br>لسه مفيش نسخة احتياطية.') +
        '</div>' +
        '<button class="btn soft block sm" style="margin-top:10px" data-set="export">نزّل نسخة احتياطية</button></section>';
    }

    function settingsBlock() {
      return '<div class="section-head"><h2>إعدادات</h2></div><div class="list">' +
        row('🌗', 'الشكل', st.profile.theme === 'light' ? 'نهاري' : 'ليلي', 'theme') +
        row('🎯', 'هدف النهاردة', st.profile.dailyGoal + ' بطاقة', 'goal') +
        row('✨', 'بطاقات جديدة كل يوم', String(st.profile.newPerDay), 'newpd') +
        row('🔔', 'الإشعارات', (root.Notify ? root.Notify.label() : 'مقفولة'), 'notify') +
        row('🔊', 'قراءة الأسئلة بصوت', st.profile.tts ? 'مفعّلة' : 'مقفولة', 'tts') +
        row('📳', 'اهتزاز', st.profile.haptics ? 'مفعّل' : 'مقفول', 'haptics') +
        row('🌙', 'وضع الليل', st.profile.nightMode ? 'مراجعة بس بعد 1 ص' : 'مقفول', 'night') +
        row('🌐', 'ترجمة الأسئلة', st.profile.translate ? 'عربي تحت كل سؤال إنجليزي' : 'مقفولة', 'tr') +
        row('🔒', 'قاموس أونلاين', st.profile.onlineDict ? 'شغال — كلمات بتتبعت لخدمة ترجمة' : 'مقفول — مفيش حاجة بتطلع', 'dict') +
        row('⏳', 'حد التعب', 'بريك بعد ' + st.profile.energyLimit + ' دقيقة', 'energy') +
        row('⬇️', 'نسخة احتياطية', 'نزّل ملف بكل بياناتك', 'export') +
        row('⬆️', 'استرجاع نسخة', 'من ملف', 'import') +
        row('🧰', 'استرجاع البيانات', 'اللي محفوظ فعلاً على جهازك', 'go:#/recover') +
        row('🛠️', 'في مشكلة؟', 'كود بالشاشة والبناء يتبعتلي', 'report') +
        row('🔄', 'تحديث التطبيق', 'لو حاسس إن نسخة قديمة شغالة', 'update') +
        row('ℹ️', 'عن راسخ', 'إزاي بيشتغل', 'about') +
        '</div>';
    }

    function row(ico, title, val, key) {
      return '<button class="lrow" data-set="' + key + '"><span class="ico">' + ico + '</span>' +
        '<span class="t"><b>' + title + '</b><span>' + val + '</span></span><span class="end chev">›</span></button>';
    }
  };

  function settingAction(key) {
    const st = S.get();
    if (key.indexOf('go:') === 0) { location.hash = key.slice(3); return; }
    if (key === 'report') { if (root.App && root.App.openReport) root.App.openReport(); return; }
    if (key === 'notify') { if (root.Notify) root.Notify.sheet(); return; }
    if (key === 'dict') {
      const on = !!st.profile.onlineDict;
      U.sheet('<h2>قاموس أونلاين</h2><p class="sub">القاموس اللي جوه التطبيق شغال بدون نت وبيغطي أكتر من 900 كلمة. لو في كلمة مش موجودة، تقدر تخلّي التطبيق يسأل خدمة ترجمة عامة (MyMemory) — بس ساعتها الكلمة بتطلع من جهازك.</p>' +
        '<p class="sub">' + (on ? 'دلوقتي شغال: الكلمات الناقصة بتتبعت للموقع.' : 'دلوقتي مقفول: مفيش أي كلمة بتطلع من جهازك.') + '</p>' +
        '<button class="btn primary block" data-x="t">' + (on ? 'اقفله' : 'شغّله') + '</button>', { after: (b) => {
          b.querySelector('[data-x="t"]').onclick = () => {
            st.profile.onlineDict = !st.profile.onlineDict;
            S.save();
            U.closeSheet();
            U.toast(st.profile.onlineDict ? 'اتفعّل' : 'اتقفل — مفيش حاجة بتطلع');
            Screens.stats();
          };
        } });
      return;
    }
    if (key === 'update') {
      U.sheet('<h2>تحديث التطبيق</h2><p class="sub">ده بيمسح النسخة المحفوظة ويجيب أحدث نسخة من النت. بياناتك (المواد والبطاقات) مش بتتمسح.</p>' +
        '<button class="btn primary block" data-x="go">حدّث دلوقتي</button>', { after: (b) => {
          b.querySelector('[data-x="go"]').onclick = async () => {
            U.toast('بيحدّث…');
            try {
              if (navigator.serviceWorker) {
                const regs = await navigator.serviceWorker.getRegistrations();
                await Promise.all(regs.map((r) => r.unregister()));
              }
              if (root.caches) {
                const keys = await caches.keys();
                await Promise.all(keys.map((k) => caches.delete(k)));
              }
            } catch (e) {}
            location.reload();
          };
        } });
      return;
    }
    if (key === 'night') {
      st.profile.nightMode = !st.profile.nightMode; S.save(); U.toast(st.profile.nightMode ? 'وضع الليل شغال' : 'وضع الليل مقفول'); Screens.stats();
    } else if (key === 'tr') {
      st.profile.translate = !st.profile.translate; S.save(); Screens.stats();
    } else if (key === 'energy') {
      U.sheet('<h2>بعد كام دقيقة تاخد بريك؟</h2><p class="sub">التطبيق هيقترح عليك توقف وتقوم من مكانك.</p><div class="chips" id="echips">' +
        [45, 60, 75, 90, 120].map((n) => '<button class="chip ' + (st.profile.energyLimit === n ? 'on' : '') + '" data-e="' + n + '">' + n + ' دقيقة</button>').join('') + '</div>',
        { after: (b) => b.querySelectorAll('[data-e]').forEach((x) => (x.onclick = () => { st.profile.energyLimit = parseInt(x.dataset.e, 10); S.save(); U.closeSheet(); Screens.stats(); })) });
    } else if (key === 'theme') {
      st.profile.theme = st.profile.theme === 'light' ? 'dark' : 'light';
      D.documentElement.setAttribute('data-theme', st.profile.theme);
      S.save(); Screens.stats();
    } else if (key === 'tts') {
      st.profile.tts = !st.profile.tts; S.save(); Screens.stats();
    } else if (key === 'haptics') {
      st.profile.haptics = !st.profile.haptics; S.save(); Screens.stats();
    } else if (key === 'goal') {
      U.sheet('<h2>هدف النهاردة</h2><p class="sub">كام بطاقة تحس إنها إنجاز حقيقي؟</p><div class="chips" id="gchips">' +
        [10, 20, 30, 45, 60, 90].map((n) => '<button class="chip ' + (st.profile.dailyGoal === n ? 'on' : '') + '" data-g="' + n + '">' + n + ' بطاقة</button>').join('') + '</div>',
        { after: (b) => b.querySelectorAll('[data-g]').forEach((x) => (x.onclick = () => { st.profile.dailyGoal = parseInt(x.dataset.g, 10); S.save(); U.closeSheet(); Screens.stats(); })) });
    } else if (key === 'newpd') {
      U.sheet('<h2>بطاقات جديدة يوميًا</h2><p class="sub">الجديد بيتبني عليه — لو كتير هتتعب، لو قليل هتبطأ.</p><div class="chips" id="nchips">' +
        [4, 8, 12, 20, 30].map((n) => '<button class="chip ' + (st.profile.newPerDay === n ? 'on' : '') + '" data-n="' + n + '">' + n + '</button>').join('') + '</div>',
        { after: (b) => b.querySelectorAll('[data-n]').forEach((x) => (x.onclick = () => { st.profile.newPerDay = parseInt(x.dataset.n, 10); S.save(); U.closeSheet(); Screens.stats(); })) });
    } else if (key === 'export') {
      downloadBackup();
    } else if (key === 'import') {
      const inp = D.createElement('input');
      inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => {
        const f = inp.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const text = String(rd.result);
            let parsed = null;
            try { parsed = JSON.parse(text); } catch (e2) {}
            if (parsed && parsed.kind === 'subject') {
              const r = S.importSubject(text);
              U.toast('اتضافت مادة ' + r.subject.name + ' — ' + r.added + ' بطاقة');
            } else {
              S.importJSON(text, 'merge');
              U.toast('اتضافت البيانات');
            }
            root.App.route();
          } catch (e) { U.toast('الملف مش صالح'); }
        };
        rd.readAsText(f);
      };
      inp.click();
    } else if (key === 'about') {
      U.sheet('<h2>إزاي راسخ بيشتغل</h2>' +
        '<div class="stack sm small">' +
        '<p><b>الاستدعاء:</b> بدل ما تقرا تاني، التطبيق يسألك. المحاولة إنك تفتكر هي اللي بتثبّت — حتى لو غلطت.</p>' +
        '<p><b>الجدولة:</b> كل بطاقة ليها «ثبات» في ذاكرتك. التطبيق بيحسب احتمال إنك تفتكرها النهاردة، ويرجّعها قبل ما تنسى بالظبط.</p>' +
        '<p><b>الخريطة:</b> بتجمع البطاقات الضعيفة على شكل دوائر — كل ما الدايرة أحمر، كل ما محتاجة شغل أكتر.</p>' +
        '<p><b>خصوصيتك:</b> كل حاجة في متصفحك (localStorage). مفيش حساب، مفيش سيرفر، مفيش تحليلات. اعمل نسخة احتياطية من هنا كل فترة.</p>' +
        '<p class="xs muted">ملاحظة صريحة: استخراج الأسئلة آلي على الجهاز، فممكن يطلع سؤال مش دقيق — عدّله أو شيله.</p>' +
        '</div>' +
        '<button class="btn danger block" style="margin-top:12px" data-x="reset">امسح كل البيانات</button>',
        { after: (b) => b.querySelector('[data-x="reset"]').onclick = () => {
          U.sheet('<h2>متأكد؟</h2><p class="sub">هيتشال كل حاجة — المواد والبطاقات والتقدّم.</p><div class="row" style="gap:8px"><button class="btn ghost grow" data-x="no">لأ</button><button class="btn danger grow" data-x="yes">امسح</button></div>',
            { after: (bb) => {
              bb.querySelector('[data-x="no"]').onclick = U.closeSheet;
              bb.querySelector('[data-x="yes"]').onclick = () => { S.reset(); U.closeSheet(); location.hash = '#/today'; root.App.route(); };
            } });
        } });
    }
  }

  root.Screens = Screens;
})(typeof window !== 'undefined' ? window : globalThis);
