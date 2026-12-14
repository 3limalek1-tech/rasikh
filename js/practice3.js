/* راسخ — practice3.js : التمرين الصوتي + تغطية الصور */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI;
  const P = root.Practice || (root.Practice = {});
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  function speechOK() {
    return !!(root.SpeechRecognition || root.webkitSpeechRecognition);
  }
  function similarity(userText, answer) {
    const norm = (s) => root.Extract.normAr(s || '').split(/\s+/).filter((w) => w.length > 1);
    const a = norm(answer), b = norm(userText);
    if (!b.length) return 0;
    const setA = new Set(a), setB = new Set(b);
    let hit = 0;
    setB.forEach((w) => {
      if (setA.has(w)) { hit++; return; }
      for (const x of setA) { if (x.includes(w) || w.includes(x)) { hit += 0.7; break; } }
    });
    return Math.max(0, Math.min(1, 0.65 * (hit / Math.max(1, setA.size)) + 0.35 * (hit / Math.max(1, setB.size))));
  }

  /* ================= بلا إيدين ================= */
  P.voice = function () {
    const st = S.get();
    const queue = root.Now.queueFor({ max: 15 });
    if (!queue.length) {
      view('<div class="empty"><div class="glyph">🎧</div><h3>مفيش أسئلة</h3><p>ضيف محتوى الأول.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const supported = speechOK();
    let i = 0;
    let listening = false;
    let rec = null;

    function render() {
      if (i >= queue.length) {
        view('<div class="empty"><div class="glyph">🎉</div><h3>خلصت</h3><p>التمرين الصوتي بيقوّي الاستدعاء السريع — زي ما هتتكلم في الامتحان الشفهي.</p><a class="btn primary" href="#/practice">رجوع</a></div>');
        return;
      }
      const card = queue[i];
      const sub = S.getSubject(card.subjectId);
      view('<div class="stack">' +
        '<section class="card hero" style="text-align:center">' +
          '<div class="kicker">' + esc(sub ? sub.emoji + ' ' + sub.name : '') + ' · ' + (i + 1) + ' / ' + queue.length + '</div>' +
          '<div dir="auto" style="font-family:var(--ff-display);font-weight:800;font-size:19px;line-height:1.8;margin-top:8px">' + esc(card.q).replace(/⬜+/g, '<span style="color:var(--teal)">⬜⬜</span>') + '</div>' +
          '<div id="vState" class="small muted" style="margin-top:10px">التطبيق هيقرا السؤال، وبعدها يسمعك</div>' +
          '<div id="vHeard" class="atext" style="margin-top:12px;text-align:start;min-height:20px"></div>' +
          '<div id="vScore" style="margin-top:10px"></div>' +
          '<div class="hero-actions" style="justify-content:center">' +
            '<button class="btn primary" data-act="listen">🎤 اسمعني</button>' +
            '<button class="btn ghost" data-act="skip">شوف الإجابة</button>' +
          '</div>' +
          '<p class="xs muted" style="margin-top:12px">السماع بيشتغل على كروم بميكروفون ونت. التصحيح تقريبي بالكلمات المشتركة — مش فهم للكلام.</p>' +
        '</section></div>', (v) => {
        v.querySelector('[data-act="listen"]').onclick = () => listen(card);
        v.querySelector('[data-act="skip"]').onclick = () => showAnswer(card, null);
      });
      setTimeout(() => { if (st.profile.autoSpeakQuiz) U.speak(card.q.replace(/⬜+/g, ' فراغ ')); }, 250);
    }

    function listen(card) {
      if (!supported) {
        U.toast('المتصفح ده مش بيدعم الاستماع — استخدم «اكتب إجابتك»');
        return;
      }
      if (listening) return;
      U.stopSpeak();
      const SR2 = root.SpeechRecognition || root.webkitSpeechRecognition;
      rec = new SR2();
      rec.lang = /[A-Za-z]{3,}/.test(card.q) && !/[\u0621-\u064A]/.test(card.q) ? 'en-US' : 'ar-EG';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      const heard = D.getElementById('vHeard');
      const state = D.getElementById('vState');
      listening = true;
      if (state) state.textContent = 'بيسمعك… اتكلم';
      rec.onresult = (e) => {
        let txt = '';
        for (let k = 0; k < e.results.length; k++) txt += e.results[k][0].transcript + ' ';
        if (heard) heard.textContent = txt.trim();
      };
      rec.onerror = (e) => {
        listening = false;
        if (state) state.textContent = e.error === 'not-allowed' ? 'محتاج إذن الميكروفون من إعدادات كروم' : 'مش سامع — جرب تاني';
      };
      rec.onend = () => {
        listening = false;
        const txt = (heard && heard.textContent || '').trim();
        if (txt) showAnswer(card, txt);
        else if (state) state.textContent = 'مفيش صوت — دوس «اسمعني» تاني';
      };
      try { rec.start(); } catch (e) { listening = false; }
    }

    function showAnswer(card, heardText) {
      const score = heardText ? similarity(heardText, card.a) : null;
      const pct = score == null ? null : Math.round(score * 100);
      const col = pct == null ? 'var(--muted)' : pct >= 65 ? 'var(--green)' : pct >= 35 ? 'var(--gold)' : 'var(--rose)';
      const sub = S.getSubject(card.subjectId);
      view('<div class="stack"><section class="card">' +
        '<div class="kicker">الإجابة</div>' +
        '<div class="atext" dir="auto" style="margin-top:6px">' + esc(card.a).replace(/\n/g, '<br>') + '</div>' +
        (pct != null ? '<div class="score-row" style="margin-top:12px"><span class="pct" style="color:' + col + '">' + pct + '%</span><span class="grow small muted">تطابق كلامك مع الإجابة</span></div>' +
          '<div class="xs muted">سمعت: ' + esc(heardText) + '</div>' : '') +
        '<div class="row" style="gap:8px;margin-top:14px">' +
          '<button class="btn ghost grow" data-g="1">نسيت</button>' +
          '<button class="btn grow" data-g="2">قريب</button>' +
          '<button class="btn primary grow" data-g="3">قلتها صح</button>' +
        '</div></section></div>', (v) => {
        v.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => {
          const g = +b.dataset.g;
          SR.schedule(card.srs, g, Date.now());
          card.hist = card.hist || { ok: 0, again: 0 };
          if (g >= 2) card.hist.ok++; else card.hist.again++;
          S.logReview(card.id, card.subjectId, g - 1, 0, { mode: 'voice' });
          if (SR.mastery(card) > 0.8) S.markMastered(card);
          i++;
          render();
        }));
      });
    }
    render();
  };

  /* ================= تغطية الصور ================= */
  P.occlusion = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">🖼️</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    const sets = st.occlusions.filter((o) => o.subjectId === sub.id);

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">غطّي الصورة — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">امتحن نفسك في الرسمة</h2>' +
        '<p class="small muted" style="margin-top:4px">صوّر رسمة من الملزمة، وحدّد الأجزاء اللي عايز تغطيها. بعدها تشوف الصورة والأجزاء متغطية — وتفتكر انت.</p></section>' +
      '<label class="btn primary block" style="cursor:pointer">📷 اختار صورة من الملفات' +
        '<input type="file" id="ocFile" accept="image/*" hidden></label>';
    if (sets.length) {
      h += '<div class="section-head"><h2>صورك</h2></div><div class="list">' +
        sets.map((o) => '<button class="lrow" data-oc="' + o.id + '"><span class="ico">🖼️</span><span class="t"><b>' + esc(o.title) + '</b>' +
          '<span>' + o.boxes.length + ' جزء · اتراجعت ' + (o.reps || 0) + ' مرة</span></span></button>').join('') + '</div>';
    }
    h += '<div class="chips">' + st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>';
    h += '</div>';
    view(h, (v) => {
      v.querySelector('#ocFile').onchange = async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const blob = await root.Blobs.compress(f, 1400, 0.82);
          const key = 'oc-' + Date.now().toString(36);
          await root.Blobs.put(key, blob);
          const rec = S.addOcclusion({ subjectId: sub.id, title: f.name.replace(/\.[^.]+$/, ''), blobId: key, boxes: [] });
          location.hash = '#/occlusion';
          editSet(rec.id);
        } catch (err) { U.toast('الصورة مش مقروءة'); }
      };
      v.querySelectorAll('[data-oc]').forEach((b) => (b.onclick = () => studySet(b.dataset.oc)));
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/occlusion/' + b.dataset.sub; }));
    });
  };

  /* محرر التغطية: ارسم مستطيلات على الصورة */
  async function editSet(id) {
    const rec = S.get().occlusions.find((o) => o.id === id);
    if (!rec) return;
    const blob = await root.Blobs.get(rec.blobId);
    if (!blob) { U.toast('الصورة مش موجودة'); return; }
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const maxW = 360;
      const scale = maxW / img.width;
      const w = maxW, hh = Math.round(img.height * scale);
      let boxes = rec.boxes.slice();
      const html = '<div class="stack"><section class="card" style="padding:10px">' +
        '<p class="xs muted" style="margin-bottom:8px">اسحب بإصبعك على الجزء اللي عايز تغطيه، وبعدها اكتب اسمه.</p>' +
        '<div id="ocWrap" style="position:relative;width:' + w + 'px;margin:0 auto;touch-action:none">' +
          '<img src="' + url + '" style="width:100%;display:block;border-radius:12px">' +
          '<canvas id="ocCanvas" width="' + w + '" height="' + hh + '" style="position:absolute;inset:0;width:100%;height:100%"></canvas>' +
        '</div>' +
        '<div id="ocCount" class="xs muted" style="margin-top:8px">' + boxes.length + ' جزء متحدد</div>' +
        '<button class="btn primary block" style="margin-top:10px" data-act="done">خلصت — ابدأ التمرين</button>' +
      '</section></div>';
      view(html, (v) => {
        const cv = D.getElementById('ocCanvas');
        const ctx = cv.getContext('2d');
        const draw = () => {
          ctx.clearRect(0, 0, cv.width, cv.height);
          boxes.forEach((b, i) => {
            ctx.fillStyle = 'rgba(10,10,20,.92)';
            ctx.fillRect(b.x * cv.width, b.y * cv.height, b.w * cv.width, b.h * cv.height);
            ctx.strokeStyle = 'rgba(139,92,255,.9)';
            ctx.lineWidth = 2;
            ctx.strokeRect(b.x * cv.width, b.y * cv.height, b.w * cv.width, b.h * cv.height);
            ctx.fillStyle = '#8b5cff';
            ctx.font = 'bold 13px system-ui';
            ctx.fillText(String(i + 1), b.x * cv.width + 6, b.y * cv.height + 16);
          });
        };
        draw();
        let sx = 0, sy = 0, drawing = false, cur = null;
        const pos = (e) => {
          const r = cv.getBoundingClientRect();
          const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
          const cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
          return { x: Math.max(0, Math.min(1, cx / r.width)), y: Math.max(0, Math.min(1, cy / r.height)) };
        };
        const start = (e) => { e.preventDefault(); const p = pos(e); sx = p.x; sy = p.y; drawing = true; cur = null; };
        const move = (e) => {
          if (!drawing) return;
          e.preventDefault();
          const p = pos(e);
          cur = { x: Math.min(sx, p.x), y: Math.min(sy, p.y), w: Math.abs(p.x - sx), h: Math.abs(p.y - sy), label: '' };
          draw();
          if (cur.w > 0.01 && cur.h > 0.005) {
            ctx.fillStyle = 'rgba(10,10,20,.92)';
            ctx.fillRect(cur.x * cv.width, cur.y * cv.height, cur.w * cv.width, cur.h * cv.height);
            ctx.strokeStyle = '#25e0c8';
            ctx.strokeRect(cur.x * cv.width, cur.y * cv.height, cur.w * cv.width, cur.h * cv.height);
          }
        };
        const end = (e) => {
          if (!drawing) return;
          drawing = false;
          if (cur && cur.w > 0.02 && cur.h > 0.01) {
            const idx = boxes.length;
            U.sheet('<h2>اسم الجزء</h2><p class="sub">اكتب اللي الجزء ده بيمثله — ده اللي هتحاول تفتكره.</p>' +
              '<input class="input" id="ocLabel" placeholder="مثال: المقاومة R1">' +
              '<button class="btn primary block" style="margin-top:10px" data-x="ok">تمام</button>', { after: (b) => {
                const inp = b.querySelector('#ocLabel');
                setTimeout(() => inp.focus(), 120);
                b.querySelector('[data-x="ok"]').onclick = () => {
                  const label = inp.value.trim() || ('جزء ' + (idx + 1));
                  boxes.push({ x: cur.x, y: cur.y, w: cur.w, h: cur.h, label });
                  U.closeSheet();
                  draw();
                  D.getElementById('ocCount').textContent = boxes.length + ' جزء متحدد';
                };
              } });
          }
          cur = null;
        };
        cv.addEventListener('mousedown', start);
        cv.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);
        cv.addEventListener('touchstart', start, { passive: false });
        cv.addEventListener('touchmove', move, { passive: false });
        cv.addEventListener('touchend', end);
        v.querySelector('[data-act="done"]').onclick = () => {
          if (!boxes.length) { U.toast('حدّد جزء واحد على الأقل'); return; }
          rec.boxes = boxes;
          S.save();
          URL.revokeObjectURL(url);
          studySet(rec.id);
        };
      });
    };
    img.src = url;
  }

  /* التمرين: الأجزاء متغطية */
  async function studySet(id) {
    const rec = S.get().occlusions.find((o) => o.id === id);
    if (!rec) return;
    const blob = await root.Blobs.get(rec.blobId);
    if (!blob) { U.toast('الصورة مش موجودة'); return; }
    const url = URL.createObjectURL(blob);
    const revealed = new Set();
    const render = () => {
      const boxesHtml = rec.boxes.map((b, i) =>
        '<div class="ocbox ' + (revealed.has(i) ? 'on' : '') + '" data-b="' + i + '" style="left:' + (b.x * 100) + '%;top:' + (b.y * 100) + '%;width:' + (b.w * 100) + '%;height:' + (b.h * 100) + '%">' +
          '<span>' + (revealed.has(i) ? esc(b.label) : '؟') + '</span></div>').join('');
      view('<div class="stack"><section class="card" style="padding:10px">' +
        '<div class="row between" style="margin-bottom:8px"><b class="small">' + esc(rec.title) + '</b>' +
        '<button class="btn sm ghost" data-act="edit">تعديل</button></div>' +
        '<div class="ocstage" style="position:relative"><img src="' + url + '" style="width:100%;display:block;border-radius:12px">' + boxesHtml + '</div>' +
        '<div class="row" style="gap:8px;margin-top:12px">' +
          '<button class="btn ghost grow" data-act="all">اكشف الكل</button>' +
          '<button class="btn primary grow" data-act="again">حفظ التقدم</button>' +
        '</div>' +
        '<p class="xs muted" style="margin-top:8px">دوس على أي مربع عشان تكشفه. لو عرفتهم كلهم من غير كشف، اتبعت للمراجعة.</p>' +
      '</section></div>', (v) => {
        v.querySelectorAll('[data-b]').forEach((el) => (el.onclick = () => {
          revealed.add(+el.dataset.b);
          render();
        }));
        v.querySelector('[data-act="all"]').onclick = () => { rec.boxes.forEach((_, i) => revealed.add(i)); render(); };
        v.querySelector('[data-act="edit"]').onclick = () => { URL.revokeObjectURL(url); editSet(rec.id); };
        v.querySelector('[data-act="again"]').onclick = () => {
          rec.reps = (rec.reps || 0) + 1;
          if (revealed.size >= rec.boxes.length * 0.7) rec.hits = (rec.hits || 0) + 1;
          S.save();
          URL.revokeObjectURL(url);
          U.toast('اتسجل — ' + revealed.size + ' من ' + rec.boxes.length + ' كشفتهم');
          location.hash = '#/practice';
        };
      });
    };
    render();
  }

  P.editOcclusion = editSet;
  P.studyOcclusion = studySet;
  root.Practice = P;
})(typeof window !== 'undefined' ? window : globalThis);
