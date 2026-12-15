/* راسخ — lecture.js : أدوات المحتوى — المتكرر، آخر المحاضرة، اسمع، وعشرة قبل النوم */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI, SR = root.SRS;
  const L = {};
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  /* ---------------- تحليل النص ---------------- */
  const AR_STOP = new Set(('من في على عن إلى الى مع هذا هذه ذلك التي الذي اللي ما لا أن ان إن كان كانت يكون تكون هو هي هم هن لكن أو ثم قد كل بعض بين بعد قبل حتى إذا اذا كما لأن لان عند منذ دون غير سوف لم لن له لها به بها فيه فيها منه منها عليه عليها نحن انت أنت انا أنا كذلك أيضا ايضا حيث وهو وهي وكان وقد ولا وما فهو فهي كده كدا زي برضه برضو يعني فيه فيها اللي عشان علشان بشكل مثلا مثال جدا').split(/\s+/));
  const EN_STOP = new Set(('the and of to in is are was were that this with for on as by it its from at be been or an a which not can will would may also than then when where what how more most such into their there these those they we you has have had do does did but if so no all any one two three use used using each other only some very both same new first last over under between within during about above below').split(/\s+/));

  function norm(w) {
    return String(w || '')
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064Aa-z0-9]/g, '');
  }

  function terms(text) {
    const out = new Map();
    String(text || '').split(/\s+/).forEach((raw) => {
      const w = norm(raw);
      if (w.length < 3) return;
      if (AR_STOP.has(w) || EN_STOP.has(w)) return;
      if (/^\d+$/.test(w)) return;
      out.set(w, (out.get(w) || 0) + 1);
    });
    return out;
  }

  /* ---------------- المتكرر ---------------- */
  L.repeat = function (subjectId) {
    const st = S.get();
    const subs = st.subjects;
    if (!subs.length) {
      view('<div class="empty"><div class="glyph">🔁</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : subs[0];
    const srcs = st.sources.filter((x) => x.subjectId === sub.id && x.text && x.words >= 30);

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">المتكرر — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">اللي الدكتور بيعيده</h2>' +
        '<p class="small muted" style="margin-top:4px">باقارن محاضراتك ببعضها وأطلع الكلمات اللي بتتكرر في أكتر من محاضرة. اللي بيتقال تاني، بييجي في الامتحان عادةً.</p></section>';

    if (srcs.length < 2) {
      h += '<div class="empty"><div class="glyph">📚</div><h3>محتاج محاضرتين على الأقل</h3>' +
        '<p>المقارنة بتحصل بين محاضرات نفس المادة. ارفع محاضرة تانية وارجع هنا.</p>' +
        '<a class="btn primary" href="#/import/' + sub.id + '">استورد محاضرة</a></div></div>';
      view(h);
      return;
    }

    const perSrc = srcs.map((s) => ({ s, t: terms(s.text) }));
    const df = new Map();
    perSrc.forEach((p) => {
      p.t.forEach((n, w) => {
        if (n < 2) return; /* الكلمة لازم تتكرر جوه المحاضرة نفسها */
        const rec = df.get(w) || { w, srcs: [], total: 0 };
        rec.srcs.push(p.s);
        rec.total += n;
        df.set(w, rec);
      });
    });

    const hits = Array.from(df.values()).filter((x) => x.srcs.length >= 2)
      .sort((a, b) => (b.srcs.length - a.srcs.length) || (b.total - a.total))
      .slice(0, 60);

    if (!hits.length) {
      h += '<div class="empty"><div class="glyph">🤷</div><h3>مفيش تكرار واضح</h3>' +
        '<p>مفيش كلمة جوهرية بتتكرر في محاضرتين. ده ممكن يكون طبيعي لو المحاضرات مواضيعها بعيدة عن بعض.</p></div></div>';
      view(h);
      return;
    }

    h += '<div class="tiles">' +
      '<div class="tile violet"><div class="v">' + hits.length + '</div><div class="k">كلمة متكررة</div></div>' +
      '<div class="tile teal"><div class="v">' + srcs.length + '</div><div class="k">محاضرة اتقارنت</div></div>' +
    '</div>';

    h += '<section class="card"><div class="card-h"><h3>اللي بيتكرر</h3></div><div class="stack sm">';
    hits.forEach((x) => {
      h += '<div class="rep-row" data-w="' + esc(x.w) + '">' +
        '<div class="row between"><b dir="auto">' + esc(x.w) + '</b>' +
        '<span class="badge">' + x.srcs.length + ' محاضرة · ' + x.total + ' مرة</span></div>' +
        '<div class="xs muted" style="margin-top:3px">' + x.srcs.slice(0, 4).map((s) => esc(s.title)).join(' · ') + '</div>' +
      '</div>';
    });
    h += '</div></section>';

    h += '<div class="card tight" style="border-color:rgba(255,200,97,.3);background:rgba(255,200,97,.05)">' +
      '<div class="xs muted">ده تشابه نصي: كلمات جوهرية اتكررت في أكتر من محاضرة بعد شيل كلمات الحشو. مش تحليل معنى، ومش ضمان إنها في الامتحان — بس التكرار إشارة قوية، وهي أصدق إشارة متاحة من غير ما حد يقولك المنهج.</div></div>';

    h += '<div class="chips">' + subs.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '</div>';

    view(h, (v) => {
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/repeat/' + b.dataset.sub; }));
    });
  };

  /* ---------------- اللي قاله في الآخر ---------------- */
  function tailOf(text) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    if (words.length < 40) return words.join(' ');
    const n = Math.max(120, Math.min(400, Math.round(words.length * 0.15)));
    return words.slice(-n).join(' ');
  }

  L.tail = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">⏭️</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    const srcs = st.sources.filter((x) => x.subjectId === sub.id && x.text && x.words >= 40).slice().reverse();
    const vids = (st.videos || []).filter((x) => x.subjectId === sub.id);

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">اللي قاله في الآخر — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">آخر كل محاضرة</h2>' +
        '<p class="small muted" style="margin-top:4px">آخر جزء من المحاضرة هو اللي فيه الملخص وتلميحات الامتحان عادةً. هنا بتلاقيه من كل محاضرة في مكان واحد.</p></section>';

    if (!srcs.length && !vids.length) {
      h += '<div class="empty"><div class="glyph">📄</div><h3>مفيش محاضرات محفوظة</h3>' +
        '<a class="btn primary" href="#/import/' + sub.id + '">استورد محاضرة</a></div></div>';
      view(h);
      return;
    }

    srcs.forEach((s) => {
      const t = tailOf(s.text);
      const words = t.split(/\s+/).length;
      h += '<section class="card tight"><div class="row between" style="margin-bottom:6px">' +
        '<b class="small">' + esc(s.title) + '</b><span class="badge">آخر ' + words + ' كلمة</span></div>' +
        '<div class="tail-text" dir="auto">' + esc(t.slice(0, 320)) + (t.length > 320 ? '…' : '') + '</div>' +
        (t.length > 320 ? '<details style="margin-top:6px"><summary class="xs" style="color:var(--teal);cursor:pointer">اقرا الآخرة كلها</summary>' +
          '<div class="small muted" dir="auto" style="margin-top:6px;line-height:1.9">' + esc(t) + '</div></details>' : '') +
        '<div class="row" style="gap:8px;margin-top:10px">' +
          '<button class="btn sm soft" data-speak="' + s.id + '">🔊 اسمعها</button>' +
          '<a class="btn sm ghost" href="#/import/' + sub.id + '?src=' + s.id + '">افتح المحاضرة</a>' +
        '</div></section>';
    });

    vids.forEach((v) => {
      const notes = (v.notes || []).slice().sort((a, b) => b.t - a.t).slice(0, 3);
      h += '<section class="card tight"><div class="row between" style="margin-bottom:6px">' +
        '<b class="small">' + esc(v.title) + '</b><span class="badge">فيديو</span></div>' +
        (notes.length
          ? notes.map((n) => '<div class="xs muted" style="margin-top:3px">عند ' + (root.Tools ? root.Tools.fmtTs(n.t) : n.t) + ' — ' + esc(n.text) + '</div>').join('')
          : '<div class="xs muted">مفيش ملاحظات قرب الآخر. لو سمعت تلميح، دوّن ملاحظة وهتظهر هنا.</div>') +
        '<button class="btn sm soft" style="margin-top:10px" data-jump="' + esc(v.videoId) + '">▶️ افتح الفيديو</button></section>';
    });

    h += '<div class="card tight" style="border-color:rgba(255,200,97,.3);background:rgba(255,200,97,.05)">' +
      '<div class="xs muted">ده استنتاج من عادة المحاضرات: الملخص والتلميحات بتبقى في الآخر. مش قاعدة مضمونة — في دكاترة بيقولوا التلميح في أول دقيقة.</div></div>';
    h += '<div class="chips">' + st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '</div>';

    view(h, (v) => {
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/tail/' + b.dataset.sub; }));
      v.querySelectorAll('[data-speak]').forEach((b) => (b.onclick = () => L.speakSheet(b.dataset.speak)));
      v.querySelectorAll('[data-jump]').forEach((b) => (b.onclick = () => {
        if (root.Tools && root.Tools.YT) root.Tools.YT.open(b.dataset.jump, 'محاضرة', { mini: false });
      }));
    });
  };

  /* ---------------- اسمع محاضرة ---------------- */
  let say = { chunks: [], i: 0, rate: 0.95, playing: false, voice: null };

  function pickVoice() {
    try {
      const vs = speechSynthesis.getVoices() || [];
      return vs.find((v) => /ar/i.test(v.lang)) || null;
    } catch (e) { return null; }
  }

  function chunkText(text, size) {
    const parts = String(text || '').replace(/\s+/g, ' ').match(new RegExp('.{1,' + (size || 220) + '}(\\s|$)', 'g')) || [];
    return parts.map((p) => p.trim()).filter(Boolean);
  }

  function playNext() {
    if (!say.playing) return;
    if (say.i >= say.chunks.length) { say.playing = false; updateBar('خلصت'); return; }
    const u = new SpeechSynthesisUtterance(say.chunks[say.i]);
    const v = say.voice || pickVoice();
    if (v) u.voice = v;
    u.lang = (v && v.lang) || 'ar-EG';
    u.rate = say.rate;
    u.onend = () => { if (!say.playing) return; say.i++; updateBar('بيقرا ' + (say.i + 1) + ' من ' + say.chunks.length); playNext(); };
    u.onerror = () => { say.playing = false; updateBar('وقف — جرّب تاني'); };
    try { speechSynthesis.speak(u); } catch (e) { say.playing = false; updateBar('المتصفح مش راضي يقرا'); }
  }

  function updateBar(txt) {
    const el = D.getElementById('spkStatus');
    if (el && txt) el.textContent = txt;
    const btn = D.getElementById('spkPlay');
    if (btn) btn.textContent = say.playing ? '⏸ وقف' : '▶️ شغّل';
  }

  L.speakSheet = function (sourceId) {
    const src = S.get().sources.find((x) => x.id === sourceId);
    if (!src) { U.toast('المحاضرة مش موجودة'); return; }
    if (!('speechSynthesis' in root)) { U.toast('المتصفح ده مش بيدعم القراءة الصوتية'); return; }
    const words = String(src.text || '').split(/\s+/).filter(Boolean).length;
    U.sheet('<h2>اسمع المحاضرة</h2>' +
      '<p class="sub">' + esc(src.title) + ' · ' + words + ' كلمة · تقديريًا ' + Math.max(1, Math.round(words / 130)) + ' دقيقة</p>' +
      '<div class="row" style="gap:8px;margin-bottom:10px"><span class="xs muted grow">السرعة</span>' +
        '<div class="seg" id="spkRate"><button data-r="0.8">هادية</button><button data-r="0.95" class="on">عادية</button><button data-r="1.15">سريعة</button></div></div>' +
      '<div class="xs muted" id="spkStatus" style="min-height:20px;margin-bottom:10px">جاهزة — دوس شغّل</div>' +
      '<div class="row" style="gap:8px"><button class="btn primary grow" id="spkPlay">▶️ شغّل</button>' +
      '<button class="btn ghost" data-x="close">قفل</button></div>' +
      '<p class="xs muted" style="margin-top:10px">بيقرا بصوت الموبايل. لو الصوت مش عربي واضح، غيّر صوت النظام من إعدادات الجهاز.</p>',
      { after: (b) => {
        say = { chunks: chunkText(src.text), i: 0, rate: 0.95, playing: false, voice: null };
        b.querySelector('[data-x="close"]').onclick = () => { say.playing = false; try { speechSynthesis.cancel(); } catch (e) {} U.closeSheet(); };
        b.querySelectorAll('#spkRate button').forEach((x) => (x.onclick = () => {
          b.querySelectorAll('#spkRate button').forEach((y) => y.classList.remove('on'));
          x.classList.add('on');
          say.rate = parseFloat(x.dataset.r);
          if (say.playing) { try { speechSynthesis.cancel(); } catch (e) {} setTimeout(playNext, 150); }
        }));
        b.querySelector('#spkPlay').onclick = () => {
          if (say.playing) { say.playing = false; try { speechSynthesis.cancel(); } catch (e) {} updateBar('وقف'); return; }
          say.playing = true;
          updateBar('بيقرا ' + (say.i + 1) + ' من ' + say.chunks.length);
          playNext();
        };
      } });
  };

  /* ---------------- عشرة قبل النوم ---------------- */
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  L.tenKey = function () {
    const h = new Date().getHours();
    const base = h < 12 ? Date.now() - 86400000 : Date.now();
    return S.dayKey(base);
  };

  L.tenIds = function () {
    const st = S.get();
    const key = L.tenKey();
    const rec = st.profile.nightTen;
    if (rec && rec.date === key && rec.ids && rec.ids.length) return rec.ids;
    const cards = st.cards.filter((c) => !c.suspended);
    if (!cards.length) return [];
    const picked = cards
      .map((c) => ({ id: c.id, h: hashStr(key + ':' + c.id) }))
      .sort((a, b) => a.h - b.h)
      .slice(0, 10)
      .map((x) => x.id);
    st.profile.nightTen = { date: key, ids: picked };
    S.save();
    return picked;
  };

  L.tenCard = function () {
    const st = S.get();
    const hour = new Date().getHours();
    const night = hour >= 20 || hour < 2;
    const morning = hour >= 5 && hour < 12;
    if (!night && !morning) return '';
    const ids = L.tenIds();
    if (!ids.length) return '';
    const done = ids.filter((id) => {
      const c = S.getCard(id);
      return c && c.srs && c.srs.last && S.dayKey(c.srs.last) === S.dayKey();
    }).length;
    const label = morning ? 'نفس العشرة — صباح الخير' : '١٠ قبل النوم';
    const sub = morning
      ? 'نفس البطاقات اللي قفلت بيها امبارح، أول حاجة النهاردة.'
      : 'آخر حاجة تعملها قبل ما تنام — العشرة دول بيثبتوا أكتر من ساعة مذاكرة الصبح.';
    return '<section class="card tight" style="border-color:rgba(139,92,255,.4);background:rgba(139,92,255,.08)">' +
      '<div class="row between" style="gap:10px;align-items:center">' +
        '<div style="flex:1"><b class="small">' + label + '</b>' +
        '<div class="xs muted" style="margin-top:3px;line-height:1.7">' + sub + '</div></div>' +
        '<div style="text-align:center;flex:0 0 auto"><div style="font-weight:900;font-size:20px">' + (ids.length - done) + '</div><div class="xs muted">فاضل</div></div>' +
      '</div>' +
      '<button class="btn primary block" style="margin-top:10px" data-act="ten">' + (done ? 'كمّل العشرة' : 'ابدأ العشرة') + '</button>' +
      '</section>';
  };

  L.startTen = function () {
    const ids = L.tenIds();
    if (!ids.length) { U.toast('مفيش بطاقات لسه'); return; }
    root.Review.start({ cardIds: ids });
  };

  root.Lecture = L;
})(typeof window !== 'undefined' ? window : globalThis);
