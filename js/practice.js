/* راسخ — practice.js : التمرين — سباق، بالعكس، صيغة السؤال، دقيقة واحدة */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI, E = root.Extract;
  const P = {};

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }
  const esc = (s) => U.esc(s);

  function subjectChips(selected, multi) {
    const st = S.get();
    return '<div class="chips" id="pSubs">' + st.subjects.map((s) =>
      '<button class="chip ' + ((selected || []).includes(s.id) ? 'on' : '') + '" data-s="' + s.id + '">' + esc(s.emoji + ' ' + s.name) + '</button>').join('') + '</div>';
  }
  function bindChips(box, set) {
    box.querySelectorAll('#pSubs .chip').forEach((b) => (b.onclick = () => {
      const id = b.dataset.s;
      if (set.has(id)) { set.delete(id); b.classList.remove('on'); } else { set.add(id); b.classList.add('on'); }
    }));
  }

  /* ============================ مركز التمرين ============================ */
  P.hub = function () {
    const st = S.get();
    const now = Date.now();
    const cards = st.cards.filter((c) => !c.suspended);
    const due = cards.filter((c) => SR.isDue(c, now) || SR.isNew(c)).length;
    const night = root.Now.nightState().on;

    const group = (title, items) => '<div class="section-head"><h2>' + title + '</h2></div>' +
      '<div class="tool-grid">' + items.map((x) =>
        '<a class="tool" href="' + x.href + '"><span class="tico" style="--tc:' + (x.color || '#8b5cff') + '">' + x.icon + '</span>' +
        '<b>' + x.title + '</b><span>' + x.sub + '</span></a>').join('') + '</div>';

    let h = '<div class="stack">';
    h += '<section class="card hero"><div class="kicker">تمرين</div>' +
      '<h2 style="font-size:20px;margin-top:3px">' + (due ? due + ' بطاقة جاهزة للتمرين' : 'ابدأ بتمرين خفيف') + '</h2>' +
      '<p class="small muted" style="margin-top:4px">التمرين مش مذاكرة زيادة — ده اللي بيخلّي المعلومة تثبت.</p></section>';

    if (night) {
      h += '<div class="card tight" style="border-color:rgba(139,92,255,.35);background:rgba(139,92,255,.08)"><div class="row" style="gap:10px">' +
        '<span style="font-size:20px">🌙</span><div class="grow small">وضع الليل شغال: بعد الواحدة بالليل بنراجع بس، مش بنحفظ جديد.</div></div></div>';
    }

    h += group('قبل ما تذاكر', [
      { href: '#/daily', icon: '🗺️', title: 'خريطة الطريق', sub: 'جملة واحدة تقولك تعمل إيه النهاردة', color: '#25e0c8' },
      { href: '#/time', icon: '⏳', title: 'حاسبة الوقت', sub: 'كام ساعة مذاكرة فاضلة فعلاً', color: '#ffc861' },
      { href: '#/pretest', icon: '🤔', title: 'امتحنّي قبل ما أذاكر', sub: 'أسئلة قبل ما تقرا', color: '#8b5cff' },
      { href: '#/drdict', icon: '📖', title: 'قاموس الدكتور', sub: 'كلماته هو ومعاها جمله', color: '#4aa8ff' },
      { href: '#/myvoice', icon: '🎙️', title: 'صوتك الصبح', sub: 'سجّل بالليل واسمعه الصبح', color: '#c084fc' }
    ]);

    h += group('التمرين الأساسي', [
      { href: '#/minute', icon: '⏱️', title: 'دقيقة واحدة', sub: 'سؤال واحد وخلاص', color: '#25e0c8' },
      { href: '#/race', icon: '🏁', title: 'سباق مع نفسك', sub: '10 أسئلة على الوقت', color: '#ffc861' },
      { href: '#/voice', icon: '🎧', title: 'بلا إيدين', sub: 'بيسمعك ويصحّح', color: '#8b5cff' },
      { href: '#/reverse', icon: '🔄', title: 'بالعكس', sub: 'إجابة وتطلّع السؤال', color: '#4aa8ff' },
      { href: '#/explain', icon: '🎙️', title: 'اشرحها لنفسك', sub: 'سمّعها وهنقولك فاتك إيه', color: '#c084fc' }
    ]);

    h += group('الامتحان الإنجليزي', [
      { href: '#/phrasing', icon: '🔤', title: 'مدرّب الصيغة', sub: 'كلمات زي NOT و EXCEPT و Most likely', color: '#ff6b8b' },
      { href: '#/translate', icon: '🌐', title: 'كلمة بكلمة', sub: 'ترجمة أي سؤال إنجليزي', color: '#3ddc97' }
    ]);

    h += group('أوراق ومحاكاة', [
      { href: '#/mock', icon: '📝', title: 'محاكاة امتحان', sub: 'بصيغة دكتورك', color: '#ffc861' },
      { href: '#/paper', icon: '🖨️', title: 'امتحان على ورق', sub: 'اطبع، حل، وارجع صحّح', color: '#4aa8ff' },
      { href: '#/cheat', icon: '📄', title: 'ورقة الغلطات', sub: 'من غلطاتك انت بس', color: '#ff6b8b' },
      { href: '#/occlusion', icon: '🖼️', title: 'غطّي الصورة', sub: 'امتحن نفسك في الرسمة', color: '#25e0c8' }
    ]);

    h += group('تحليل', [
      { href: '#/wall', icon: '🧱', title: 'حائط المفاهيم', sub: 'اللي لسه مش راسخ', color: '#ff6b8b' },
      { href: '#/mistakes', icon: '🗺️', title: 'خريطة الأخطاء', sub: 'الفصل الغلط بالظبط', color: '#ffc861' },
      { href: '#/retention', icon: '📈', title: 'ثبات المعلومة', sub: 'يوم ورا يوم', color: '#25e0c8' },
      { href: '#/archive', icon: '🏛️', title: 'أرشيف الإتقان', sub: 'كل حاجة راسخة', color: '#3ddc97' }
    ]);

    h += group('أدوات', [
      { href: '#/calc', icon: '🧮', title: 'آلة حاسبة ورسم', sub: 'دوال ورسم بياني', color: '#8b5cff' },
      { href: '#/video', icon: '▶️', title: 'محاضرة فيديو', sub: 'ملاحظات بالثانية', color: '#ff6b8b' },
      { href: '#/concept', icon: '🕸️', title: 'خريطة المفاهيم', sub: 'من مادتك انت', color: '#25e0c8' }
    ]);

    h += '</div>';
    view(h);
  };

  /* ============================ دقيقة واحدة ============================ */
  P.minute = function () {
    const st = S.get();
    const night = root.Now.nightState().on;
    const queue = root.Now.queueFor({ max: 20 });
    const card = queue[0];
    if (!card) {
      view('<div class="empty"><div class="glyph">⏱️</div><h3>مفيش سؤال جاهز</h3><p>ضيف محتوى الأول عشان يبقى عندك أسئلة.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = S.getSubject(card.subjectId);
    let left = 60;
    let timer = null;
    let done = false;

    const h = '<div class="stack">' +
      '<section class="card" style="text-align:center;padding:16px">' +
        '<div class="row between"><span class="badge">' + esc(sub ? sub.emoji + ' ' + sub.name : 'سؤال') + '</span>' +
        '<span class="mono" id="mTimer" style="font-family:var(--ff-display);font-weight:900;font-size:26px;color:var(--teal)">0:60</span></div>' +
        '<div class="bar" style="margin:10px 0 16px"><i id="mBar" style="width:100%;transition:width 1s linear"></i></div>' +
        '<div dir="auto" style="font-family:var(--ff-display);font-weight:800;font-size:19px;line-height:1.7">' + esc(card.q).replace(/⬜+/g, '<span style="color:var(--teal)">⬜⬜</span>') + '</div>' +
        '<div id="mAns" hidden class="atext" style="margin-top:14px;text-align:start">' + esc(card.a).replace(/\n/g, '<br>') + '</div>' +
        '<div class="row" style="gap:8px;margin-top:16px" id="mBtns">' +
          '<button class="btn primary grow" data-act="reveal">أظهر</button>' +
        '</div>' +
      '</section>' +
      '<p class="xs muted" style="text-align:center">سؤال واحد. لو خلصت بدري، ده مش مشكلة — التكرار الصغير أهم من الجلسة الطويلة.</p>' +
      '</div>';

    view(h, (v) => {
      const tick = () => {
        left--;
        const t = D.getElementById('mTimer');
        const b = D.getElementById('mBar');
        if (t) t.textContent = '0:' + String(Math.max(0, left)).padStart(2, '0');
        if (b) b.style.width = Math.max(0, (left / 60) * 100) + '%';
        if (left <= 0) {
          clearInterval(timer);
          if (t) t.style.color = 'var(--rose)';
          if (!done) reveal();
        }
      };
      timer = setInterval(tick, 1000);
      const reveal = () => {
        if (done) return;
        done = true;
        clearInterval(timer);
        D.getElementById('mAns').hidden = false;
        D.getElementById('mBtns').innerHTML = '<button class="btn ghost grow" data-act="no">نسيت</button><button class="btn primary grow" data-act="yes">افتكرتها</button>';
        D.querySelector('[data-act="no"]').onclick = () => grade(1);
        D.querySelector('[data-act="yes"]').onclick = () => grade(3);
      };
      const grade = (g) => {
        SR.schedule(card.srs, g, Date.now());
        card.hist = card.hist || { ok: 0, again: 0 };
        if (g >= 3) card.hist.ok++; else card.hist.again++;
        S.logReview(card.id, card.subjectId, g - 1, (60 - left) * 1000, { mode: 'minute' });
        S.markMastered(card);
        U.haptic(g === 1 ? [10, 40, 10] : 12);
        U.toast(g >= 3 ? 'تمام — كده السؤال راسخ' : 'هيرجعلك قريب');
        location.hash = '#/today';
      };
      D.querySelector('[data-act="reveal"]').onclick = reveal;
    });
  };

  /* ============================ سباق مع نفسه ============================ */
  P.race = function (params) {
    const st = S.get();
    const now = Date.now();
    const pool = st.cards.filter((c) => !c.suspended);
    if (pool.length < 6) {
      view('<div class="empty"><div class="glyph">🏁</div><h3>محتاج 6 بطاقات على الأقل</h3><p>السباق محتاج أسئلة كفاية. ضيف محاضرة الأول.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const chosen = new Set(params && params.sub ? [params.sub] : []);
    const yesterdayBest = bestRace(1);
    const h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">سباق</div>' +
        '<h2 style="font-size:20px;margin-top:3px">10 أسئلة — اكسر رقمك</h2>' +
        '<p class="small muted" style="margin-top:4px">' + (yesterdayBest ? 'أحسن رقم امبارح: ' + yesterdayBest.correct + '/10 في ' + Math.round(yesterdayBest.ms / 1000) + ' ثانية' : 'دي أول مرة — هنعمل رقمك الأساسي النهاردة') + '</p>' +
      '</section>' +
      '<section class="card"><div class="field"><span>من مواد (اختياري)</span>' + subjectChips([], false) + '</div>' +
      '<button class="btn primary block" data-act="go">يلا بينا</button></section>' +
      (st.races.length ? '<div class="section-head"><h2>آخر السباقات</h2></div><div class="list">' + st.races.slice(0, 8).map((r) =>
        '<div class="lrow"><span class="ico" style="background:rgba(255,200,97,.15);color:#ffc861">' + r.correct + '</span>' +
        '<span class="t"><b>' + r.correct + ' / ' + r.total + '</b><span>' + U.arDateTime(r.t) + ' · ' + Math.round(r.ms / 1000) + ' ث</span></span></div>').join('') + '</div>' : '') +
      '</div>';
    view(h, (v) => {
      bindChips(v, chosen);
      v.querySelector('[data-act="go"]').onclick = () => startRace(Array.from(chosen)[0] || null);
    });

    function startRace(subjectId) {
      const cards = root.Now.queueFor({ max: 60, subjectId });
      const items = cards.slice(0, 10).map((c) => ({ card: c, options: optionsFor(c, pool) }));
      if (!items.length) { U.toast('مفيش أسئلة'); return; }
      let idx = 0, correct = 0, t0 = Date.now();
      render();

      function render() {
        if (idx >= items.length) return finish();
        const it = items[idx];
        const hh = '<div class="stack">' +
          '<section class="card" style="padding:14px">' +
            '<div class="row between"><span class="badge">' + (idx + 1) + ' / ' + items.length + '</span>' +
            '<span class="mono" id="rTime">0.0</span></div>' +
            '<div class="bar" style="margin:8px 0 14px"><i style="width:' + Math.round((idx / items.length) * 100) + '%"></i></div>' +
            '<div dir="auto" style="font-family:var(--ff-display);font-weight:800;font-size:18px;line-height:1.7">' + esc(it.card.q).replace(/⬜+/g, '<span style="color:var(--teal)">⬜⬜</span>') + '</div>' +
            '<div class="stack sm" style="margin-top:14px" id="rOpts">' + it.options.map((o, i) =>
              '<button class="opt" data-o="' + i + '" dir="auto">' + esc(o) + '</button>').join('') + '</div>' +
          '</section></div>';
        view(hh, (v) => {
          v.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => pick(parseInt(b.dataset.o, 10), b)));
        });
      }
      function pick(i, btn) {
        const it = items[idx];
        const ok = it.options[i] === it.card.a;
        btn.classList.add(ok ? 'ok' : 'bad');
        if (ok) correct++;
        else D.querySelectorAll('[data-o]').forEach((b) => { if (b.textContent === it.card.a) b.classList.add('ok'); });
        U.haptic(ok ? 12 : [10, 40, 10]);
        setTimeout(() => { idx++; render(); }, 620);
      }
      function finish() {
        const ms = Date.now() - t0;
        const rec = S.addRace({ subjectId, correct, total: items.length, ms });
        const prev = bestRace(1);
        const beat = prev && (correct > prev.correct || (correct === prev.correct && ms < prev.ms));
        view('<div class="stack"><section class="card hero" style="text-align:center">' +
          '<div class="kicker">نتيجتك</div>' +
          '<div style="font-family:var(--ff-display);font-weight:900;font-size:52px;margin:6px 0">' + correct + '<span style="font-size:22px;color:var(--muted)">/' + items.length + '</span></div>' +
          '<p class="small muted">' + Math.round(ms / 1000) + ' ثانية · ' + (beat ? 'كسرت رقمك 🎉' : prev ? 'رقمك الأحسن: ' + prev.correct + '/' + prev.total : 'ده رقمك الأساسي') + '</p>' +
          '<div class="hero-actions"><a class="btn primary" href="#/race">تاني</a><a class="btn ghost" href="#/today">خلاص</a></div>' +
          '</section></div>');
        if (beat || correct >= 7) U.confetti();
      }
    }

    function optionsFor(card, pool) {
      const same = pool.filter((c) => c.id !== card.id && c.subjectId === card.subjectId && c.a && c.a.length < 120);
      const others = pool.filter((c) => c.id !== card.id && c.a && c.a.length < 120);
      const bag = (same.length >= 3 ? same : others).slice();
      const opts = [card.a];
      for (let i = 0; i < 3 && bag.length; i++) {
        const k = Math.floor(Math.random() * bag.length);
        const cand = bag.splice(k, 1)[0].a;
        if (!opts.includes(cand)) opts.push(cand);
      }
      while (opts.length < 4) opts.push('—');
      for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = opts[i]; opts[i] = opts[j]; opts[j] = t; }
      return opts;
    }
  };

  function bestRace(daysBack) {
    const st = S.get();
    const from = S.startOfDay(S.addDays(Date.now(), -(daysBack || 1)));
    const races = st.races.filter((r) => r.t >= from);
    if (!races.length) return null;
    return races.slice().sort((a, b) => (b.correct - a.correct) || (a.ms - b.ms))[0];
  }
  P.bestRace = bestRace;

  root.Practice = P;
})(typeof window !== 'undefined' ? window : globalThis);
