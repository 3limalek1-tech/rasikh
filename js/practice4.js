/* راسخ — practice4.js : اشرحها لنفسك (تسجيل صوتي) + قايمة «محتاجة شرح» */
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

  function keyTerms(text) {
    const words = root.Extract.normAr(text || '').split(/\s+/).filter((w) => w.length > 3);
    const seen = new Set();
    const out = [];
    words.forEach((w) => { if (!seen.has(w)) { seen.add(w); out.push(w); } });
    return out;
  }

  P.explain = function (cardId) {
    const st = S.get();
    const need = st.cards.filter((c) => !c.suspended && c.needExplain);
    const pool = need.length ? need : st.cards.filter((c) => !c.suspended).sort((a, b) => SR.mastery(a) - SR.mastery(b)).slice(0, 8);
    if (!pool.length) {
      view('<div class="empty"><div class="glyph">🎙️</div><h3>مفيش حاجة تشرحها</h3><p>ضيف محتوى الأول.</p><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const card = cardId ? S.getCard(cardId) : pool[0];
    if (!card) return;

    let rec = null;
    let chunks = [];
    let transcript = '';
    let listening = false;
    let startedAt = 0;
    const SR2 = root.SpeechRecognition || root.webkitSpeechRecognition;

    const h = '<div class="stack">' +
      '<section class="card"><div class="kicker">اشرحها لنفسك</div>' +
        '<div style="font-family:var(--ff-display);font-weight:800;font-size:18px;line-height:1.8;margin-top:6px">' + esc(card.q) + '</div>' +
        '<div class="row between" style="margin-top:10px"><span class="xs muted">' + esc(card.heading || card.term || '') + '</span>' +
        '<button class="btn sm ghost" data-act="answer">شوف الإجابة</button></div>' +
        '<div id="exAnswer" class="atext" hidden style="margin-top:10px">' + esc(card.a).replace(/\n/g, '<br>') + '</div>' +
      '</section>' +
      '<section class="card" style="text-align:center">' +
        '<div id="exState" class="small muted">اشرح الفكرة بصوتك كأنك بتشرحها لصاحبك</div>' +
        '<button class="btn primary" id="exRec" style="margin-top:12px;width:96px;height:96px;border-radius:50%;font-size:26px">🎙️</button>' +
        '<div id="exTime" class="mono xs" style="margin-top:8px">0:00</div>' +
        '<p class="xs muted" style="margin-top:10px">التسجيل على جهازك. التطبيق بيسمع الكلام ويقارنه بنقط الإجابة — مش بيفهم معنى، بيقيس التغطية.</p>' +
      '</section>' +
      '<div id="exResult"></div>' +
      (pool.length > 1 ? '<div class="section-head"><h2>حاجات تانية محتاجة شرح</h2></div><div class="list">' +
        pool.filter((c) => c.id !== card.id).slice(0, 6).map((c) => '<button class="lrow" data-card="' + c.id + '"><span class="ico">🎙️</span>' +
          '<span class="t"><b>' + esc(c.q.slice(0, 80)) + '</b><span>' + esc(c.heading || '') + '</span></span></button>').join('') + '</div>' : '') +
      '</div>';

    view(h, (v) => {
      v.querySelectorAll('[data-card]').forEach((b) => (b.onclick = () => P.explain(b.dataset.card)));
      v.querySelector('[data-act="answer"]').onclick = () => { D.getElementById('exAnswer').hidden = false; };
      const btn = D.getElementById('exRec');
      const state = D.getElementById('exState');
      const timeEl = D.getElementById('exTime');
      let timer = null;

      const finish = (text) => {
        clearInterval(timer);
        const terms = keyTerms(card.a + ' ' + card.q);
        const said = new Set(keyTerms(text));
        const missed = terms.filter((w) => !said.has(w) && !Array.from(said).some((x) => x.includes(w) || w.includes(x)));
        const covered = terms.length ? Math.round(((terms.length - missed.length) / terms.length) * 100) : 0;
        card.explainLog = (card.explainLog || []).concat([{ t: Date.now(), text: text.slice(0, 600), covered }]);
        S.save();
        const col = covered >= 70 ? 'var(--green)' : covered >= 40 ? 'var(--gold)' : 'var(--rose)';
        D.getElementById('exResult').innerHTML = '<section class="card"><div class="card-h"><h3>اللي قلته</h3></div>' +
          (text ? '<div class="small" style="line-height:1.8">' + esc(text) + '</div>' : '<p class="xs muted">مفيش نص مسموع — جرب تاني أو اكتب شرحك تحت.</p>') +
          '<div class="score-row" style="margin-top:10px"><span class="pct" style="color:' + col + '">' + covered + '%</span>' +
          '<span class="grow small muted">من نقط الإجابة اللي غطيتها</span></div>' +
          (missed.length ? '<div class="xs muted" style="margin-top:6px">نقط ما قلتهاش: ' + esc(missed.slice(0, 10).join(' · ')) + '</div>' : '<div class="small" style="color:var(--green);margin-top:6px">غطيت كل النقط الأساسية.</div>') +
          '<div class="row" style="gap:8px;margin-top:12px"><button class="btn ghost grow" data-act="retry">تاني</button>' +
          '<button class="btn primary grow" data-act="ok">تمام</button></div></section>';
        D.querySelector('[data-act="retry"]').onclick = () => P.explain(card.id);
        D.querySelector('[data-act="ok"]').onclick = () => {
          if (covered >= 50) S.updateCard(card.id, { needExplain: false });
          location.hash = '#/practice';
        };
      };

      btn.onclick = async () => {
        if (rec && rec.state === 'recording') {
          rec.stop();
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          chunks = [];
          rec = new MediaRecorder(stream);
          rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
          rec.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            if (listening && SR2) { try { listening = false; } catch (e) {} }
            btn.textContent = '🎙️';
            btn.style.background = '';
            state.textContent = 'خلصت — دي نتيجتك';
            finish(transcript);
          };
          rec.start();
          startedAt = Date.now();
          btn.textContent = '⏹';
          btn.style.background = 'var(--rose)';
          state.textContent = 'بيسجل… اتكلم براحتك';
          timer = setInterval(() => {
            const s = Math.floor((Date.now() - startedAt) / 1000);
            timeEl.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
          }, 500);
          if (SR2) {
            try {
              const sr = new SR2();
              sr.lang = 'ar-EG';
              sr.continuous = true;
              sr.interimResults = true;
              sr.onresult = (e) => {
                let t = '';
                for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + ' ';
                transcript = t.trim();
                state.textContent = 'بيسمعك… ' + transcript.slice(-60);
              };
              sr.start();
              listening = true;
              const stopRec = rec;
              const origStop = stopRec.stop.bind(stopRec);
              stopRec.stop = () => { try { sr.stop(); } catch (e) {} origStop(); };
            } catch (e) { /* transcription optional */ }
          }
        } catch (e) {
          U.toast('محتاج إذن الميكروفون');
        }
      };
    });
  };

  root.Practice = P;
})(typeof window !== 'undefined' ? window : globalThis);
