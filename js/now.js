/* راسخ — now.js : «اعمل كده دلوقتي» — جملة واحدة تقول له يبدأ إيه */
(function (root) {
  'use strict';
  const S = root.Store, SR = root.SRS;

  function nightState() {
    const st = S.get();
    if (!st.profile.nightMode) return { on: false };
    const h = new Date().getHours();
    return { on: h >= 1 && h < 5, hour: h };
  }

  function queueFor(opts) {
    const st = S.get();
    const night = nightState().on;
    return SR.buildQueue(st.cards, {
      newLimit: night ? 0 : st.profile.newPerDay,
      max: (opts && opts.max) || 60,
      subjectId: (opts && opts.subjectId) || null
    });
  }

  /* returns {icon, kicker, text, sub, btn, action, href} */
  function decide() {
    const st = S.get();
    const now = Date.now();
    const cards = st.cards.filter((c) => !c.suspended);
    const night = nightState().on;
    const energy = S.energyState();

    if (!st.subjects.length) {
      return { icon: '👋', kicker: 'أول خطوة', text: 'اختار موادك — دقيقة واحدة وتبقى جاهز', sub: 'تسع مواد جاهزة، دوس على اللي عندك', btn: 'اختار المواد', href: '#/subjects' };
    }

    if (energy.over) {
      return {
        icon: '🌿', kicker: 'دماغك محتاجة بريك', text: 'قوم من مكانك ' + (st.profile.breakMin || 10) + ' دقايق — بعدها نكمل',
        sub: 'ذاكرت ' + energy.spent + ' دقيقة متواصلة. الراحة جزء من المذاكرة مش ضدها.',
        btn: 'أخدت البريك', action: 'break'
      };
    }

    if (!cards.length) {
      const sub = st.subjects[0];
      return { icon: '📥', kicker: 'ابدأ من هنا', text: 'الصق محاضرة أو حمّل PDF — وهنحوّله أسئلة', sub: 'أول مادة: ' + sub.emoji + ' ' + sub.name, btn: 'استورد محتوى', href: '#/import/' + sub.id };
    }

    // exam within 30 hours and a live plan
    const plan = (st.plans || []).find((p) => p.examAt > now && p.examAt - now < 30 * 3600000);
    if (plan) {
      const blk = plan.blocks.find((b) => b.kind === 'focus' && !b.done && b.end > now);
      if (blk) {
        const mins = Math.max(1, Math.round((blk.end - now) / 60000));
        return {
          icon: '🌙', kicker: 'خطة الليلة', text: 'بلوك ' + blk.subjectName + (blk.term ? ' · ' + blk.term : '') + ' — ' + Math.min(mins, 25) + ' دقيقة',
          sub: 'فاضل ' + Math.max(1, Math.round((plan.examAt - now) / 3600000)) + ' ساعة على الامتحان',
          btn: 'ابدأ البلوك', action: 'block', planId: plan.id, blockIndex: blk.index
        };
      }
    }

    const due = cards.filter((c) => SR.isDue(c, now)).length;
    const fresh = cards.filter(SR.isNew).length;
    const nextExam = st.subjects.filter((s) => s.examAt && s.examAt > now).sort((a, b) => a.examAt - b.examAt)[0];

    if (night && due === 0) {
      return { icon: '🌙', kicker: 'وضع الليل', text: 'بعد الواحدة بالليل المخ مش بيحفظ جديد — راجع بس', sub: 'مفيش حاجة مستحقة. نام، وبكرة الصبح نبدأ جديد.', btn: 'راجع الأضعف', action: 'weakest' };
    }

    if (due > 0) {
      const mins = Math.max(2, Math.round(due * 0.6));
      return {
        icon: '🔁', kicker: 'دلوقتي', text: 'راجع ' + due + ' بطاقة على وشك تنساها — ' + mins + ' دقيقة',
        sub: nextExam ? 'أقرب امتحان: ' + nextExam.name + ' · ' + root.UI.untilText(nextExam.examAt) : 'الأهم الأول، والباقي بعدين',
        btn: 'ابدأ', action: 'study'
      };
    }

    if (fresh > 0 && !night) {
      const n = Math.min(fresh, st.profile.newPerDay);
      return { icon: '✨', kicker: 'دلوقتي', text: 'عندك ' + root.UI.arCount(n, 'بطاقة واحدة', 'بطاقتين', 'بطاقات', 'بطاقة') + ' جديدة — خدهم واحد واحد', sub: 'الجديد هو اللي بيبني المخزون', btn: 'ابدأ', action: 'study' };
    }

    // weakest chapter
    const weak = weakestChapter();
    if (weak) {
      return { icon: '🎯', kicker: 'مفيش مستحق', text: 'أضعف حاجة عندك: ' + weak.term, sub: weak.subjectName + ' · إتقان ' + Math.round(weak.mastery * 100) + '%', btn: 'ذاكرها', action: 'term', subjectId: weak.subjectId, term: weak.term };
    }

    return { icon: '🌤️', kicker: 'يوم هادي', text: 'مفيش مستحق — ضيف محتوى جديد أو ارتاح', sub: 'المراجعة بتحصل لما تحتاجها، مش كل يوم بالعافية', btn: 'ضيف محاضرة', href: '#/subjects' };
  }

  function weakestChapter() {
    const st = S.get();
    let best = null;
    st.subjects.forEach((s) => {
      const cards = st.cards.filter((c) => c.subjectId === s.id && !c.suspended);
      if (cards.length < 3) return;
      const by = {};
      cards.forEach((c) => {
        const k = c.heading || c.term || 'عام';
        const b = by[k] || (by[k] = { n: 0, m: 0, ids: [] });
        b.n++; b.m += SR.mastery(c); b.ids.push(c.id);
      });
      Object.keys(by).forEach((k) => {
        const b = by[k];
        if (b.n < 2) return;
        const mastery = b.m / b.n;
        if (!best || mastery < best.mastery) best = { term: k, mastery, subjectId: s.id, subjectName: s.name, n: b.n };
      });
    });
    return best && best.mastery < 0.65 ? best : null;
  }

  root.Now = { decide, nightState, queueFor, weakestChapter };
})(typeof window !== 'undefined' ? window : globalThis);
