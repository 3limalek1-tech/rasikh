/* راسخ — voicenote.js : صوتك الصبح — سجّل شرحك بالليل واسمع نفسك الصبح */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI, B = root.Blobs;
  const V = root.VoiceNote = {};
  const esc = (s) => U.esc(s);

  let rec = null;      /* MediaRecorder */
  let chunks = [];
  let startedAt = 0;
  let timer = null;
  let player = null;
  let playingId = null;

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  function notes() {
    const st = S.get();
    if (!Array.isArray(st.voiceNotes)) st.voiceNotes = [];
    return st.voiceNotes;
  }

  function supported() {
    return !!(root.navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && root.MediaRecorder);
  }

  function clock(sec) {
    const m = Math.floor(sec / 60), s = Math.round(sec % 60);
    return m + ':' + String(s).padStart(2, '0');
  }

  /* التسجيل اللي المفروض يسمعه الصبح: اتعمل بعد الخمسة العصر ولسه ما اتسمعش */
  V.morning = function () {
    const now = new Date();
    const list = notes().filter((n) => !n.heard);
    return list.filter((n) => {
      const d = new Date(n.at);
      const sameMorning = now.getTime() - d.getTime() < 36 * 3600000;
      return sameMorning && (d.getHours() >= 17 || d.getDate() !== now.getDate());
    }).sort((a, b) => b.at - a.at);
  };

  V.card = function () {
    const m = V.morning();
    if (!m.length) return '';
    const n = m[0];
    return '<section class="card tight" style="border-color:rgba(255,200,97,.3);background:rgba(255,200,97,.05)">' +
      '<div class="row between" style="gap:10px;align-items:center">' +
        '<div class="grow"><div class="kicker">صوتك من امبارح</div>' +
        '<div class="small" style="margin-top:3px;line-height:1.7">' + esc(n.title || 'شرحك') + ' — اسمع نفسك وانت بتشرح.</div></div>' +
        '<button class="btn sm primary" data-vplay="' + esc(n.id) + '">▶️ اسمع</button>' +
      '</div></section>';
  };

  V.screen = function () {
    const list = notes().slice().sort((a, b) => b.at - a.at);
    let h = '<div class="stack">';
    h += '<section class="card hero"><div class="kicker">صوتك الصبح</div>' +
      '<h2 style="font-size:20px;margin-top:3px">اشرحه بصوتك بالليل، واسمعه الصبح</h2>' +
      '<p class="small muted" style="margin-top:4px">لما تشرح حاجة بصوتك انت، بتبان حاجات مش بتظهر وانت بتقرا. سجّل شرحك، وفي الصبح هتلاقيه مستنيك هنا.</p></section>';

    if (!supported()) {
      h += '<div class="empty"><div class="glyph">🎙️</div><h3>المتصفح ده مش بيسجّل صوت</h3>' +
        '<p>التسجيل محتاج متصفح بيدعم الميكروفون واتصال آمن. جرّب تفتح التطبيق من كروم.</p></div></div>';
      view(h);
      return;
    }

    h += '<section class="card"><div class="card-h"><h3>تسجيل جديد</h3><span class="grow"></span><span class="xs muted" id="vnState">جاهز</span></div>' +
      '<input class="input" id="vnTitle" placeholder="بتشرح إيه؟ (مثال: قاعدة السلسلة)" autocomplete="off" maxlength="80">' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn primary grow" id="vnRec">🎙️ ابدأ التسجيل</button>' +
        '<button class="btn ghost" id="vnStop" hidden>⏹ وقف واحفظ</button>' +
      '</div>' +
      '<p class="xs muted" style="margin-top:10px;line-height:1.7">الصوت بيتخزن على جهازك انت بس. مفيش حاجة بتطلع من الموبايل.</p></section>';

    h += '<div class="section-head"><h2>تسجيلاتك</h2></div>';
    if (!list.length) {
      h += '<div class="empty"><div class="glyph">🎧</div><h3>مفيش تسجيلات لسه</h3><p>جرّب مرة واحدة — سجّل شرحك لقاعدة واحدة وشوف الفرق بكرة الصبح.</p></div>';
    } else {
      h += '<div class="list">' + list.map((n) => '<div class="lrow" data-note="' + esc(n.id) + '">' +
        '<span class="ico">🎙️</span>' +
        '<span class="t"><b>' + esc(n.title || 'شرح') + '</b>' +
        '<span>' + U.arDateTime(n.at) + ' · ' + clock(n.sec || 0) + (n.heard ? '' : ' · للصبح') + '</span></span>' +
        '<button class="btn sm soft" data-vplay="' + esc(n.id) + '">▶️</button>' +
        '<button class="icon-btn" data-vdel="' + esc(n.id) + '" aria-label="حذف التسجيل" style="width:32px;height:32px">' + U.icon('trash', 16) + '</button>' +
        '</div>').join('') + '</div>';
    }
    h += '</div>';

    view(h, (v) => {
      const btn = v.querySelector('#vnRec');
      const stop = v.querySelector('#vnStop');
      const state = v.querySelector('#vnState');
      const title = v.querySelector('#vnTitle');
      if (btn) btn.onclick = () => startRec(btn, stop, state, title);
      if (stop) stop.onclick = () => stopRec(btn, stop, state, title);
      v.querySelectorAll('[data-vplay]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); play(b.dataset.vplay); }));
      v.querySelectorAll('[data-vdel]').forEach((b) => (b.onclick = (e) => {
        e.stopPropagation();
        const id = b.dataset.vdel;
        U.sheet('<h2>تحذف التسجيل؟</h2><p class="sub">الصوت هيتشال من الجهاز خلاص.</p><div class="row" style="gap:8px">' +
          '<button class="btn ghost grow" data-x="no">لأ</button><button class="btn danger grow" data-x="yes">احذف</button></div>',
          { after: (bb) => {
            bb.querySelector('[data-x="no"]').onclick = U.closeSheet;
            bb.querySelector('[data-x="yes"]').onclick = () => { remove(id); U.closeSheet(); V.screen(); };
          } });
      }));
    });
  };

  async function startRec(btn, stop, state, title) {
    try {
      state.textContent = 'بيسأل إذن الميكروفون…';
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = [];
      const mime = root.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = async () => {
        clearInterval(timer);
        const sec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const blob = new Blob(chunks, { type: chunks[0] && chunks[0].type || 'audio/webm' });
        try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
        const id = 'vn' + Date.now().toString(36);
        try {
          if (B && B.put) await B.put(id, blob);
        } catch (e) {
          U.toast('مش قادر أحفظ الصوت على الجهاز');
          return;
        }
        const st = S.get();
        if (!Array.isArray(st.voiceNotes)) st.voiceNotes = [];
        st.voiceNotes.push({ id: id, title: (title.value || '').trim() || 'شرح', at: Date.now(), sec: sec, heard: false });
        S.save();
        U.toast('اتحفظ — هتلاقيه الصبح');
        V.screen();
      };
      startedAt = Date.now();
      rec.start();
      btn.hidden = true;
      stop.hidden = false;
      state.textContent = 'بيسجّل… 0:00';
      timer = setInterval(() => { state.textContent = 'بيسجّل… ' + clock((Date.now() - startedAt) / 1000); }, 500);
    } catch (e) {
      state.textContent = 'الميكروفون مش متاح';
      U.toast('محتاج إذن الميكروفون من المتصفح');
    }
  }

  function stopRec(btn, stop, state, title) {
    try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) {}
    btn.hidden = false;
    stop.hidden = true;
    state.textContent = 'بيحفظ…';
  }

  async function play(id) {
    const n = notes().find((x) => x.id === id);
    if (!n) return;
    if (playingId === id && player) {
      try { player.pause(); } catch (e) {}
      player = null; playingId = null;
      return;
    }
    try {
      const blob = await B.get(id);
      if (!blob) { U.toast('التسجيل مش موجود على الجهاز'); return; }
      if (player) { try { player.pause(); } catch (e) {} }
      player = new Audio(URL.createObjectURL(blob));
      playingId = id;
      player.onended = () => { playingId = null; player = null; };
      await player.play();
      n.heard = true;
      S.save();
    } catch (e) {
      U.toast('مش قادر أشغّل التسجيل');
    }
  }

  async function remove(id) {
    try { if (B && B.del) await B.del(id); } catch (e) {}
    const st = S.get();
    st.voiceNotes = notes().filter((x) => x.id !== id);
    S.save();
  }

  root.VoiceNote = V;
})(typeof window !== 'undefined' ? window : globalThis);
