/* راسخ — daily.js : خريطة الطريق اليومية — جملة واحدة في اليوم */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI;
  const Y = root.Daily = {};
  const esc = (s) => U.esc(s);
  const DAY = 86400000;

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  /* الأرقام كلها من بياناته: بطاقات لسه مش راسخة ÷ أيام فاضلة */
  function plan() {
    const st = S.get();
    const now = Date.now();
    const subs = st.subjects.slice();
    const withExam = subs.filter((s) => s.examAt && s.examAt > now).sort((a, b) => a.examAt - b.examAt);
    const focus = withExam[0] || subs.filter((s) => st.cards.some((c) => c.subjectId === s.id))[0] || null;
    if (!focus) return { none: true };
    const cards = st.cards.filter((c) => c.subjectId === focus.id && !c.suspended);
    const left = cards.filter((c) => SR.mastery(c) <= 0.8);
    const days = focus.examAt && focus.examAt > now ? Math.max(1, Math.ceil((focus.examAt - now) / DAY)) : null;
    const perDay = days ? Math.ceil(left.length / days) : Math.min(left.length, st.profile.newPerDay || 8);
    const mins = Math.max(5, Math.round((perDay * 0.75) / 5) * 5);
    const due = cards.filter((c) => SR.isDue(c, now)).length;
    return { focus, cards, left, days, perDay, mins, due, withExam };
  }

  /* الجملة اللي بتظهر في الرئيسية وفي الشاشة */
  Y.sentence = function (p) {
    if (!p || p.none) return null;
    const sub = esc(p.focus.name);
    if (!p.cards.length) {
      return {
        line: 'مفيش بطاقات في «' + sub + '» لسه — ارفع محاضرة واحدة النهاردة وتبدأ.',
        sub: 'من غير محتوى مفيش خطة. محاضرة واحدة كفاية للبداية.',
        href: '#/import/' + p.focus.id, cta: 'ارفع محاضرة'
      };
    }
    if (!p.left.length) {
      return {
        line: 'المنهج في «' + sub + '» راسخ — النهاردة مراجعة بس، ١٠ دقايق.',
        sub: 'مفيش بطاقة ضعيفة فاضلة. راجع اللي مستحق وسيب الباقي.',
        href: '#/today', cta: 'راجع المستحق'
      };
    }
    const days = p.days;
    const minsTxt = U.arCount(p.mins, 'دقيقة واحدة', 'دقيقتين', 'دقايق', 'دقيقة');
    const cardsTxt = U.arCount(p.perDay, 'بطاقة واحدة', 'بطاقتين', 'بطاقات', 'بطاقة');
    const line = 'النهاردة <b>' + minsTxt + '</b> على «' + sub + '» — <b>' + cardsTxt + '</b>.' +
      (days ? ' بكده توصل للامتحان وانت خالص.' : '');
    const subline = days
      ? 'فاضل ' + U.arCount(p.left.length, 'بطاقة واحدة', 'بطاقتين', 'بطاقات', 'بطاقة') + ' على ' + U.arCount(days, 'يوم واحد', 'يومين', 'أيام', 'يوم') + ' — يعني ' + cardsTxt + ' في اليوم. لو زوّدت النهاردة، اليوم اللي بعده بيخف.'
      : 'مفيش تاريخ امتحان متسجل، فالحساب على ' + cardsTxt + ' في اليوم.';
    return { line: line, sub: subline, href: '#/today', cta: 'ابدأ ' + cardsTxt };
  };

  /* بطاقة قصيرة في الرئيسية */
  Y.card = function () {
    const p = plan();
    const s = Y.sentence(p);
    if (!s) return '';
    return '<a class="card tight" href="#/daily" style="display:block;border-color:rgba(37,224,200,.28);background:rgba(37,224,200,.05)">' +
      '<div class="row between" style="align-items:flex-start;gap:10px">' +
        '<div class="grow"><div class="kicker">خطة النهاردة</div>' +
        '<div class="small" style="margin-top:3px;line-height:1.75">' + s.line + '</div></div>' +
        '<span class="end chev" style="align-self:center">›</span>' +
      '</div></a>';
  };

  /* الشاشة الكاملة */
  Y.screen = function () {
    const p = plan();
    if (!p || p.none) {
      view('<div class="stack"><section class="card hero"><div class="kicker">خريطة الطريق</div>' +
        '<h2 style="font-size:20px;margin-top:3px">محتاج مادة الأول</h2>' +
        '<p class="small muted" style="margin-top:4px">الخطة اليومية بتتحسب من بطاقاتك وامتحانك. ضيف مادة ومحاضرة، وأنا أقولك كل يوم تعمل إيه في سطر واحد.</p></section>' +
        '<div class="empty"><div class="glyph">🗺️</div><h3>ابدأ بمادة</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div></div>');
      return;
    }
    const s = Y.sentence(p);
    const sub = p.focus;
    let h = '<div class="stack">';
    h += '<section class="card hero"><div class="kicker">خريطة الطريق · ' + U.arDate(Date.now(), true) + '</div>' +
      '<h2 style="font-size:22px;margin-top:6px;line-height:1.5">' + s.line + '</h2>' +
      '<p class="small muted" style="margin-top:8px;line-height:1.8">' + s.sub + '</p>' +
      '<a class="btn primary block" style="margin-top:14px" href="' + s.href + '">' + esc(s.cta) + '</a></section>';

    h += '<div class="section-head"><h2>الحساب</h2></div><section class="card tight">' +
      '<div class="row between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="small">' + esc(sub.emoji + ' ' + sub.name) + '</span>' +
      '<span class="mono small" style="font-weight:800">' + p.cards.length + ' بطاقة</span></div>' +
      '<div class="row between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="small">لسه مش راسخة</span>' +
      '<span class="mono small" style="font-weight:800">' + p.left.length + '</span></div>' +
      (p.days ? '<div class="row between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="small">فاضل للامتحان</span>' +
        '<span class="mono small" style="font-weight:800">' + p.days + ' يوم</span></div>' : '') +
      '<div class="row between" style="padding:11px 0 2px"><span class="small" style="font-weight:800">هدف النهاردة</span>' +
      '<span class="mono" style="font-weight:900;color:var(--teal)">' + U.arCount(p.perDay, 'بطاقة', 'بطاقتين', 'بطاقات', 'بطاقة') + ' · ' + U.arCount(p.mins, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة') + '</span></div>' +
      '</section>';

    if (p.withExam.length > 1) {
      h += '<div class="section-head"><h2>باقي المواد</h2></div><div class="list">' +
        p.withExam.slice(1).map((x) => {
          const cs = p.focus && x.id === p.focus.id ? [] : S.get().cards.filter((c) => c.subjectId === x.id && !c.suspended);
          const lf = cs.filter((c) => SR.mastery(c) <= 0.8).length;
          const dd = Math.max(1, Math.ceil((x.examAt - Date.now()) / DAY));
          return '<a class="lrow" href="#/subject/' + x.id + '"><span class="ico">' + esc(x.emoji) + '</span>' +
            '<span class="t"><b>' + esc(x.name) + '</b><span>' + lf + ' بطاقة فاضلة · ' + dd + ' يوم</span></span>' +
            '<span class="end chev">›</span></a>';
        }).join('') + '</div>';
    }

    h += '<div class="section-head"><h2>لو عايز تفاصيل أكتر</h2></div><div class="list">' +
      '<a class="lrow" href="#/time"><span class="ico">⏳</span><span class="t"><b>حاسبة الوقت الحقيقي</b><span>كام ساعة مذاكرة فاضلة فعلاً</span></span><span class="end chev">›</span></a>' +
      '<a class="lrow" href="#/road"><span class="ico">🛣️</span><span class="t"><b>طريق المنهج</b><span>انت فين وفاضل كام</span></span><span class="end chev">›</span></a>' +
      '<a class="lrow" href="#/least"><span class="ico">🪫</span><span class="t"><b>أقل حاجة تنجح</b><span>لو الوقت ضاع</span></span><span class="end chev">›</span></a>' +
      '</div>';

    h += '<p class="xs muted" style="text-align:center;margin-top:10px;line-height:1.7">جملة واحدة كل يوم، محسوبة من بطاقاتك — مش كلام تحفيز.</p></div>';
    view(h);
  };

  root.Daily = Y;
})(typeof window !== 'undefined' ? window : globalThis);
