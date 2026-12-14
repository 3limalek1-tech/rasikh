/* راسخ — insight4.js : طريق المنهج، ذاكرة الامتحانات، توقّع الدرجة */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI;
  const I = root.Insight || (root.Insight = {});
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  /* ============ طريق المنهج ============ */
  I.road = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">🛣️</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    const cards = st.cards.filter((c) => c.subjectId === sub.id && !c.suspended);
    const chapters = [];
    const idx = {};
    cards.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).forEach((c) => {
      const k = c.heading || c.term || 'بدون عنوان';
      if (!idx[k]) { idx[k] = { k, n: 0, m: 0, ids: [] }; chapters.push(idx[k]); }
      idx[k].n++; idx[k].m += SR.mastery(c); idx[k].ids.push(c.id);
    });
    const now = Date.now();
    const days = sub.examAt ? Math.max(0, Math.ceil((sub.examAt - now) / 86400000)) : null;
    const pos = chapters.length ? chapters.filter((c) => c.m / c.n >= 0.7).length : 0;

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">طريق ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">' + (chapters.length ? pos + ' من ' + chapters.length + ' محطة خلصت' : 'لسه الطريق فاضي') + '</h2>' +
        '<p class="small muted" style="margin-top:4px">' + (days == null ? 'حدّد تاريخ الامتحان عشان تشوف فاضل كام.' : 'فاضل ' + days + ' يوم للامتحان. كل محطة بتتقفل لما إتقانها يوصل 70٪.') + '</p></section>';

    h += '<div class="road">';
    chapters.forEach((c, i) => {
      const m = c.m / c.n;
      const done = m >= 0.7;
      const active = !done && chapters.slice(0, i).every((x) => x.m / x.n >= 0.7);
      h += '<div class="stop ' + (done ? 'done' : active ? 'active' : '') + '" data-ids="' + c.ids.join(',') + '">' +
        '<div class="dot">' + (done ? '✓' : (i + 1)) + '</div>' +
        '<div class="stopbody"><div class="row between"><b>' + esc(c.k) + '</b><span class="xs ' + (done ? '' : 'muted') + '">' + Math.round(m * 100) + '%</span></div>' +
        '<div class="bar" style="margin-top:5px"><i style="width:' + Math.max(2, Math.round(m * 100)) + '%"></i></div>' +
        '<div class="xs muted" style="margin-top:3px">' + c.n + ' بطاقة' + (done ? ' · خلصت' : '') + '</div></div></div>';
    });
    if (chapters.length) {
      h += '<div class="stop exam"><div class="dot">🎓</div><div class="stopbody"><b>الامتحان</b>' +
        '<div class="xs muted">' + (sub.examAt ? U.arDateTime(sub.examAt) : 'حدّد التاريخ من المادة') + '</div></div></div>';
    }
    h += '</div>';
    if (!chapters.length) h += '<div class="empty"><div class="glyph">📚</div><h3>مفيش محطات</h3><p>استورد محاضرة وعناوينها هتبقى محطات الطريق.</p><a class="btn primary" href="#/import/' + sub.id + '">استورد</a></div>';
    h += '<div class="chips">' + st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '</div>';

    view(h, (v) => {
      v.querySelectorAll('[data-ids]').forEach((el) => (el.onclick = () => {
        const ids = el.dataset.ids.split(',').filter(Boolean);
        if (ids.length) root.Review.start({ cardIds: ids });
      }));
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/road/' + b.dataset.sub; }));
    });
  };

  /* ============ ذاكرة الامتحانات ============ */
  I.examMemory = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">🧠</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    const logs = st.examLog.filter((e) => e.subjectId === sub.id);
    const cards = st.cards.filter((c) => c.subjectId === sub.id);

    // vocabulary من بطاقاته: مصطلح أو عنوان
    const vocab = new Set();
    cards.forEach((c) => {
      if (c.term && c.term.length > 2) vocab.add(c.term);
      if (c.heading && c.heading.length > 2) vocab.add(c.heading);
    });

    const topicCount = {};
    const stemCount = {};
    logs.forEach((e) => {
      const text = (e.text || '');
      const low = text.toLowerCase();
      vocab.forEach((v) => {
        if (low.includes(v.toLowerCase())) topicCount[v] = (topicCount[v] || 0) + 1;
      });
      [['NOT', /not\b/i], ['Except', /except/i], ['Most likely', /most likely/i], ['Definition', /(define|definition|يعرف|تعريف)/i], ['Compare', /(compare|difference|قارن|الفرق)/i], ['Calculate', /(calculate|solve|احسب|حل)/i]]
        .forEach(([k, re]) => { if (re.test(text)) stemCount[k] = (stemCount[k] || 0) + 1; });
    });
    const topics = Object.keys(topicCount).sort((a, b) => topicCount[b] - topicCount[a]);

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">ذاكرة الامتحانات — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">' + (logs.length ? 'الدكتور بيجيب إيه؟' : 'سجّل أول امتحان') + '</h2>' +
        '<p class="small muted" style="margin-top:4px">بعد كل امتحان، اكتب بسرعة اللي جه فيه. مع الوقت، التطبيق بيوريك اللي بيتكرر — مش تخمين، ده عدّ على كلامك انت.</p></section>';

    h += '<section class="card"><div class="card-h"><h3>امتحان جديد</h3></div>' +
      '<label class="field"><span>اللي جه في الامتحان</span><textarea class="input" id="emText" style="min-height:90px" placeholder="مثال: تعريف الـ supply chain، سؤال NOT عن الفروق بين…، مسألة حساب…"></textarea></label>' +
      '<div class="row between" style="margin-bottom:10px"><span class="small">تاريخ الامتحان</span><input class="input" type="date" id="emDate" style="width:160px" value="' + S.dayKey() + '"></div>' +
      '<button class="btn primary block" data-act="save">سجّل</button></section>';

    if (logs.length) {
      if (topics.length) {
        h += '<section class="card"><div class="card-h"><h3>بيتكرر</h3></div>' +
          topics.slice(0, 14).map((t) => {
            const n = topicCount[t];
            const pct = Math.round((n / logs.length) * 100);
            return '<div class="row between" style="padding:5px 0"><span class="small">' + esc(t) + '</span>' +
              '<span class="badge ' + (pct >= 50 ? 'due' : '') + '">' + n + ' من ' + logs.length + ' امتحانات</span></div>';
          }).join('') +
          '<p class="xs muted" style="margin-top:8px">دي مواضيع ظهرت في كلامك عن امتحانات فعلية. لو حاجة ظهرت في نص الامتحانات، دي أولوية.</p></section>';
      }
      if (Object.keys(stemCount).length) {
        h += '<section class="card"><div class="card-h"><h3>صيغة أسئلته</h3></div>' +
          Object.keys(stemCount).map((k) => '<div class="row between" style="padding:4px 0"><span class="small" dir="ltr">' + esc(k) + '</span><span class="xs muted">' + stemCount[k] + ' مرة</span></div>').join('') +
          '<button class="btn soft block sm" style="margin-top:8px" data-act="phrasing">درّبني على دي</button></section>';
      }
      h += '<div class="section-head"><h2>كل الامتحانات</h2></div><div class="list">' +
        logs.map((e) => '<div class="lrow" style="align-items:flex-start"><span class="ico">📝</span><span class="t"><b>' + U.arDate(e.t) + '</b><span>' + esc((e.text || '').slice(0, 140)) + '</span></span>' +
          '<button class="icon-btn" data-del="' + e.id + '" style="width:30px;height:30px">' + U.icon('trash', 14) + '</button></div>').join('') + '</div>';
    }
    h += '<div class="chips">' + st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '</div>';

    view(h, (v) => {
      v.querySelector('[data-act="save"]').onclick = () => {
        const text = D.getElementById('emText').value.trim();
        if (!text) { U.toast('اكتب اللي جه'); return; }
        const d = D.getElementById('emDate').value;
        S.addExamLog({ subjectId: sub.id, text, at: d ? new Date(d).getTime() : Date.now() });
        U.toast('اتسجل');
        I.examMemory(sub.id);
      };
      v.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
        const s2 = S.get();
        s2.examLog = s2.examLog.filter((x) => x.id !== b.dataset.del);
        S.save(); I.examMemory(sub.id);
      }));
      const ph = v.querySelector('[data-act="phrasing"]');
      if (ph) ph.onclick = () => { location.hash = '#/phrasing'; };
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/exams/' + b.dataset.sub; }));
    });
  };

  /* ============ توقّع الدرجة ============ */
  I.predict = function (subjectId) {
    const st = S.get();
    const cards = st.cards.filter((c) => c.subjectId === subjectId && !c.suspended);
    if (!cards.length) return null;
    const mastery = cards.reduce((a, c) => a + SR.mastery(c), 0) / cards.length;
    // آخر 14 يوم: دقة الاستدعاء
    const from = Date.now() - 14 * 86400000;
    const rs = st.reviews.filter((r) => r.s === subjectId && r.t >= from);
    const acc = rs.length ? rs.filter((r) => r.g >= 2).length / rs.length : 0.6;
    const n = rs.length;
    const conf = Math.min(1, n / 60);
    const subj = st.subjects.find((x) => x.id === subjectId) || {};
    const asm = (I.assumeOf ? I.assumeOf(subj) : { mw: 68, aw: 32 });
    const mw = Number(asm.mw) || 68;
    const aw = Number(asm.aw) || 32;
    const sum = mw + aw || 100;
    const wm = mw / sum;
    const wa = aw / sum;
    const score = Math.round(100 * (wm * mastery + wa * acc));
    // منحنى: توقع لكل يوم من آخر 10 أيام
    const byDay = {};
    rs.forEach((r) => { const k = S.dayKey(r.t); const d = byDay[k] || (byDay[k] = { p: 0, n: 0 }); d.n++; if (r.g >= 2) d.p++; });
    const days = Object.keys(byDay).sort();
    const series = days.map((k) => {
      const d = byDay[k];
      const dayAcc = d.p / d.n;
      return Math.round(100 * (wm * mastery + wa * dayAcc));
    });
    const target = Number((st.subjects.find((s) => s.id === subjectId) || {}).grade ? st.subjects.find((s) => s.id === subjectId).grade.target : 60) || 60;
    return { score, conf, series, target, mastery, acc, n, wm, wa };
  };

  root.Insight = I;
})(typeof window !== 'undefined' ? window : globalThis);
