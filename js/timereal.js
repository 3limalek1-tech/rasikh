/* راسخ — timereal.js : حاسبة الوقت الحقيقي */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI;
  const T = root.TimeReal = {};
  const esc = (s) => U.esc(s);
  const H = 3600000;

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  function cfg() {
    const p = S.get().profile;
    if (!p.timeReal) p.timeReal = { sleep: 7, meals: 1.5, transport: 60, classes: 0 };
    const c = p.timeReal;
    if (c.sleep == null) c.sleep = 7;
    if (c.meals == null) c.meals = 1.5;
    if (c.transport == null) c.transport = 60;
    if (c.classes == null) c.classes = 0;
    return c;
  }

  function fmtHours(h) {
    if (!h || h <= 0) return '٠';
    const total = Math.round(h * 60);
    const whole = Math.floor(total / 60);
    const mins = total % 60;
    if (whole === 0) return mins + ' دقيقة';
    if (mins < 5) return whole + ' ساعة';
    return whole + ' ساعة و' + mins + ' دقيقة';
  }

  function calc(subjectId) {
    const st = S.get();
    const now = Date.now();
    const c = cfg();
    const withExam = st.subjects.filter((s) => s.examAt && s.examAt > now).sort((a, b) => a.examAt - b.examAt);
    const sub = subjectId ? S.getSubject(subjectId) : null;
    const exam = sub && sub.examAt && sub.examAt > now ? sub : (withExam[0] || null);
    if (!exam) return { none: true, withExam, c };
    const days = Math.max(0, (exam.examAt - now) / 86400000);
    const total = (exam.examAt - now) / H;
    const sleep = c.sleep * days;
    const meals = c.meals * days;
    const transport = (c.transport / 60) * days;
    const classes = c.classes * days;
    const study = Math.max(0, total - sleep - meals - transport - classes);
    const lectures = st.sources.filter((x) => x.subjectId === exam.id && x.text && (x.words || 0) >= 40).length;
    const cards = st.cards.filter((k) => k.subjectId === exam.id && !k.suspended).length;
    const daysLeft = Math.max(1, Math.ceil(days));
    return {
      sub: exam, days, daysLeft, total, sleep, meals, transport, classes, study,
      lectures, cards,
      perLecture: lectures ? (study * 60) / lectures : 0,
      perDay: study / daysLeft,
      cardsPerDay: cards ? Math.ceil(cards / daysLeft) : 0,
      withExam, c
    };
  }

  T.screen = function (subjectId) {
    const r = calc(subjectId);

    if (r.none) {
      view('<div class="stack">' +
        '<section class="card hero"><div class="kicker">الوقت الحقيقي</div>' +
        '<h2 style="font-size:20px;margin-top:3px">محتاج تاريخ امتحان الأول</h2>' +
        '<p class="small muted" style="margin-top:4px">الحاسبة دي بتطرح من وقتك النوم والأكل والمواصلات والمحاضرات، وتقولك فاضل كام ساعة مذاكرة فعلًا. من غير تاريخ امتحان مفيش حاجة أحسبها.</p></section>' +
        '<div class="empty"><div class="glyph">📅</div><h3>سجّل تاريخ الامتحان</h3>' +
        '<p>من شاشة المادة نفسها — اكتب يوم الامتحان، وارجع هنا.</p>' +
        '<a class="btn primary" href="#/subjects">روح لموادّي</a></div></div>');
      return;
    }

    const c = r.c;
    const chips = (key, values, unit, fmt) => values.map((v) =>
      '<button class="chip ' + (c[key] === v ? 'on' : '') + '" data-c="' + key + '" data-v="' + v + '">' + (fmt ? fmt(v) : v) + ' ' + unit + '</button>').join('');

    let h = '<div class="stack">';

    if (r.withExam.length > 1) {
      h += '<div class="chips">' + r.withExam.map((s) =>
        '<button class="chip ' + (s.id === r.sub.id ? 'on' : '') + '" data-sub="' + s.id + '">' + esc(s.emoji + ' ' + s.name) + '</button>').join('') + '</div>';
    }

    h += '<section class="card hero"><div class="kicker">الوقت الحقيقي · ' + esc(r.sub.name) + '</div>' +
      '<h2 style="font-size:26px;margin-top:4px;line-height:1.35">فاضل ' + fmtHours(r.study) + ' مذاكرة</h2>' +
      '<p class="small muted" style="margin-top:4px">من دلوقتي لامتحان ' + U.arDateTime(r.sub.examAt) + ' — بعد ما تشيل النوم والأكل والمواصلات والمحاضرات.</p></section>';

    const line = (label, val, dim) => '<div class="row between" style="padding:9px 0;border-bottom:1px solid var(--line)">' +
      '<span class="small' + (dim ? ' muted' : '') + '">' + label + '</span>' +
      '<span class="mono small" dir="ltr" style="font-weight:800">' + val + '</span></div>';

    h += '<div class="section-head"><h2>الحساب</h2></div><section class="card tight">' +
      line('من دلوقتي للامتحان', fmtHours(r.total)) +
      line('نوم ' + c.sleep + ' ساعة في اليوم', '− ' + fmtHours(r.sleep)) +
      line('أكل ' + c.meals + ' ساعة في اليوم', '− ' + fmtHours(r.meals)) +
      line('مواصلات ' + c.transport + ' دقيقة في اليوم', '− ' + fmtHours(r.transport)) +
      (c.classes ? line('محاضرات ' + c.classes + ' ساعة في اليوم', '− ' + fmtHours(r.classes)) : '') +
      '<div class="row between" style="padding:11px 0 2px"><span class="small" style="font-weight:800">= وقت مذاكرة حقيقي</span>' +
      '<span class="mono" style="font-weight:900;color:var(--teal)">' + fmtHours(r.study) + '</span></div>' +
      '</section>';

    h += '<div class="section-head"><h2>ظبّطها على يومك</h2></div><section class="card tight">' +
      '<div class="xs muted" style="margin-bottom:6px">نوم في اليوم</div><div class="chips" style="margin-bottom:12px">' +
        chips('sleep', [5, 6, 7, 8, 9], 'ساعة') + '</div>' +
      '<div class="xs muted" style="margin-bottom:6px">أكل في اليوم</div><div class="chips" style="margin-bottom:12px">' +
        chips('meals', [1, 1.5, 2, 2.5], 'ساعة') + '</div>' +
      '<div class="xs muted" style="margin-bottom:6px">مواصلات في اليوم</div><div class="chips" style="margin-bottom:12px">' +
        chips('transport', [0, 30, 60, 90, 120], 'دقيقة') + '</div>' +
      '<div class="xs muted" style="margin-bottom:6px">محاضرات وكليات في اليوم</div><div class="chips">' +
        chips('classes', [0, 2, 4, 6, 8], 'ساعة') + '</div>' +
      '<p class="xs muted" style="margin-top:12px;line-height:1.7">لو نمت أقل من كده الوقت بيزيد على الورق — بس النوم اللي بيتشال بيتخصم من التركيز، فالرقم هنا مش بيشجّعك تسهر.</p>' +
      '</section>';

    h += '<div class="section-head"><h2>على الأرقام دي</h2></div><section class="card">' +
      '<div class="tiles">' +
        '<div class="tile"><div class="v">' + r.daysLeft + '</div><div class="k">يوم فاضل</div></div>' +
        '<div class="tile teal"><div class="v">' + (r.perDay ? r.perDay.toFixed(1) : '0') + '</div><div class="k">ساعة في اليوم</div></div>' +
        '<div class="tile violet"><div class="v">' + (r.lectures || '0') + '</div><div class="k">محاضرة</div></div>' +
      '</div>' +
      '<div class="small" style="margin-top:12px;line-height:1.9">' +
        (r.lectures
          ? 'كل محاضرة ليها <b>' + Math.round(r.perLecture) + ' دقيقة</b> تقريبًا من الوقت الحقيقي.<br>'
          : 'لسه مفيش محاضرات محفوظة في المادة دي — أول ما ترفع محاضرة الحساب بيتوزّع عليها.<br>') +
        (r.cards ? 'وعندك <b>' + r.cards + ' بطاقة</b> — يعني حوالي <b>' + r.cardsPerDay + ' بطاقة</b> في اليوم.' : 'ومفيش بطاقات لسه.') +
      '</div></section>';

    h += '<div class="section-head"><h2>ابدأ من هنا</h2></div><div class="list">' +
      '<a class="lrow" href="#/today"><span class="ico">▶️</span><span class="t"><b>ابدأ مراجعة النهاردة</b><span>بطاقات مستحقة على الوقت اللي فاضل</span></span><span class="end chev">›</span></a>' +
      '<a class="lrow" href="#/exam"><span class="ico">🗓️</span><span class="t"><b>خطة ليلة الامتحان</b><span>ساعة بساعة على الوقت الحقيقي</span></span><span class="end chev">›</span></a>' +
      '<a class="lrow" href="#/road"><span class="ico">🛣️</span><span class="t"><b>طريق المنهج</b><span>انت فين وفاضل كام</span></span><span class="end chev">›</span></a>' +
      '</div>';

    h += '<p class="xs muted" style="text-align:center;margin-top:10px;line-height:1.7">أرقام تقديرية من ساعتك انت — مش وعد. عدّل الافتراضات فوق وكل حاجة بتتحسب من جديد.</p>';
    h += '</div>';

    view(h, (v) => {
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => T.screen(b.dataset.sub)));
      v.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => {
        const cc = cfg();
        cc[b.dataset.c] = parseFloat(b.dataset.v);
        S.save();
        T.screen(r.sub.id);
      }));
    });
  };

  root.TimeReal = T;
})(typeof window !== 'undefined' ? window : globalThis);
