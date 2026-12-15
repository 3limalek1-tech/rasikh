/* راسخ — translate.js : ترجمة الأسئلة الإنجليزية بالقاموس (بدون إنترنت) + تفسير أي كلمة */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI, G = root.Glossary;
  const T = {};
  const CACHE_KEY = 'rasikh.tr.v1';

  /* كلمات إنجليزية مالهاش معنى لوحدها — بتتشال من السطر عشان الجملة تبقى مقروءة */
  const SKIP = new Set(['a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'of', 'to', 'in', 'on', 'at', 'by', 'it', 'its', 'that', 'this', 'these', 'those', 'as', 'do', 'does', 'did', 'has', 'have', 'had', 'will', 'would', 'can', 'could', 'should', 'may', 'might', 'must', 's', 't']);

  function norm(w) { return String(w || '').toLowerCase().replace(/[^a-z\-']/g, ''); }

  function lookup(word) {
    const w = norm(word);
    if (!w) return null;
    if (G.WORDS[w]) return G.WORDS[w];
    const tries = [
      w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, ''), w.replace(/ed$/, ''),
      w.replace(/ed$/, 'e'), w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/ly$/, ''),
      w.replace(/er$/, ''), w.replace(/est$/, ''), w.replace(/ness$/, ''), w.replace(/ment$/, '')
    ];
    for (let i = 0; i < tries.length; i++) if (G.WORDS[tries[i]]) return G.WORDS[tries[i]];
    return null;
  }

  /* longest-phrase-first gloss of a sentence */
  function gloss(text) {
    const raw = String(text || '');
    const words = raw.split(/(\s+)/);
    const out = [];
    let i = 0;
    const clean = words.filter((x) => x.trim()).map((x) => x.trim());
    while (i < clean.length) {
      let matched = null;
      for (let n = Math.min(5, clean.length - i); n >= 2; n--) {
        const phrase = clean.slice(i, i + n).map(norm).join(' ');
        if (G.PHRASES[phrase]) { matched = { len: n, en: clean.slice(i, i + n).join(' '), ar: G.PHRASES[phrase] }; break; }
      }
      if (matched) { out.push(matched); i += matched.len; continue; }
      const w = clean[i];
      out.push({ len: 1, en: w, ar: lookup(w) });
      i++;
    }
    return out;
  }

  function arabicLine(text) {
    const parts = gloss(text).filter((g) => !(g.len === 1 && SKIP.has(norm(g.en))));
    return parts.map((g) => g.ar || g.en).join(' ').replace(/\s{2,}/g, ' ').trim();
  }

  function hasEnglish(text) { return /[A-Za-z]{3,}/.test(String(text || '')); }

  /* cache for optional online help */
  function cacheGet(k) {
    try {
      const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      return all[k] || null;
    } catch (e) { return null; }
  }
  function cacheSet(k, v) {
    try {
      const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      all[k] = v;
      const keys = Object.keys(all);
      if (keys.length > 400) keys.slice(0, 100).forEach((x) => delete all[x]);
      localStorage.setItem(CACHE_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  /* قاموس أونلاين بدون أي مفتاح — بيشتغل بس لما يكون في نت، وبيكمّل اللي
     القاموس المحلي مش لاقيه. من غير نت السلوك زي ما هو بالحرف. */
  const MT_ENDPOINT = 'https://api.mymemory.translated.net/get';

  /* مفتاح المستخدم: القاموس الأونلاين مقفول افتراضيًا، ومفيش أي طلب وهو مقفول */
  function onlineOn() {
    const st = S.get();
    return !!(st.profile && st.profile.onlineDict);
  }

  async function onlineWord(word) {
    const w = String(word || '').trim();
    if (!w || !/^[A-Za-z][A-Za-z\-']*$/.test(w)) return null;
    const key = 'mt:' + norm(w);
    const hit = cacheGet(key);
    if (hit) return hit;
    try {
      const url = MT_ENDPOINT + '?q=' + encodeURIComponent(w) + '&langpair=en%7Car';
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (!res.ok) return null;
      const j = await res.json();
      let t = String((j && j.responseData && j.responseData.translatedText) || '').trim();
      if (!t || /^[A-Za-z0-9\s.,'\-]+$/.test(t)) return null;
      if (/MYMEMORY WARNING|QUERY LENGTH|INVALID|PLEASE SELECT|AUTO-DETECT/i.test(t)) return null;
      t = t.replace(/[\u064B-\u0652\u0670]/g, '').replace(/\s*,\s*/g, '، ');
      cacheSet(key, t);
      return t;
    } catch (e) { return null; }
  }

  function missingWords(text) {
    const seen = {};
    const out = [];
    gloss(text).forEach((x) => {
      if (x.len !== 1 || x.ar) return;
      const k = norm(x.en);
      if (!k || SKIP.has(k) || seen[k]) return;
      seen[k] = 1;
      out.push(x.en);
    });
    return out;
  }

  async function fillOnline(text, box) {
    if (!box || !navigator.onLine || !onlineOn()) return 0;
    const list = missingWords(text).slice(0, 12);
    if (!list.length) return 0;
    const note = box.querySelector('[data-mt-note]');
    if (note) note.textContent = 'بيدوّر على الكلمات الناقصة في قاموس أونلاين…';
    let got = 0;
    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      const ar = await onlineWord(w);
      if (!ar) continue;
      got++;
      const k = norm(w);
      box.querySelectorAll('[data-en]').forEach((el) => {
        if (el.getAttribute('data-en') !== k) return;
        el.classList.remove('unk');
        el.classList.add('mt');
        if (el.classList.contains('wchip')) el.innerHTML = '<b dir="ltr">' + U.esc(w) + '</b> · ' + U.esc(ar);
        else el.textContent = ar;
      });
    }
    if (note) {
      note.textContent = got
        ? 'كمّلت ' + got + ' كلمة من قاموس أونلاين — القاموس المحلي زي ما هو.'
        : 'الكلمات الناقصة مش موجودة في القاموس الأونلاين كمان.';
    }
    return got;
  }

  /* Wikipedia (keyless) — Arabic summary for a term, cached, fails quietly offline */
  async function wiki(term, lang) {
    const key = (lang || 'ar') + ':' + term.toLowerCase();
    const hit = cacheGet(key);
    if (hit) return hit;
    try {
      const l = lang || 'ar';
      const url = 'https://' + l + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(term.replace(/\s+/g, '_')) + '?redirect=true';
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (!res.ok) return null;
      const j = await res.json();
      if (!j || !j.extract) return null;
      const out = { title: j.title, extract: j.extract, url: j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page };
      cacheSet(key, out);
      return out;
    } catch (e) { return null; }
  }

  /* wrap English words in a container so each is tappable */
  function markup(text, opts) {
    const esc = U.esc;
    const parts = String(text || '').split(/(\b[A-Za-z][A-Za-z\-']{2,}\b)/g);
    return parts.map((p) => {
      if (/^[A-Za-z][A-Za-z\-']{2,}$/.test(p)) {
        return '<span class="w" data-word="' + esc(p) + '">' + esc(p) + '</span>';
      }
      return esc(p);
    }).join('');
  }

  function bindWords(container) {
    if (!container) return;
    container.querySelectorAll('[data-word]').forEach((el) => {
      el.onclick = (e) => { e.stopPropagation(); wordSheet(el.dataset.word); };
    });
  }

  function wordSheet(word) {
    const ar = lookup(word);
    const known = S.get().wordList.find((x) => x.en.toLowerCase() === word.toLowerCase());
    U.sheet('<h2 dir="ltr" style="text-align:start">' + U.esc(word) + '</h2>' +
      '<p class="sub" id="wsAr">' + (ar ? 'بالعربي: <b style="color:var(--teal)">' + U.esc(ar) + '</b>' : 'الكلمة دي مش في قاموس التطبيق — بندوّر عليها في قاموس أونلاين لو في نت.') + '</p>' +
      '<div id="wikiBox" class="small muted" style="min-height:20px"></div>' +
      '<div class="row" style="gap:8px;margin-top:12px">' +
        '<button class="btn soft grow" data-x="add">' + (known ? 'في قايمتك' : 'ضيفها لقايمتي') + '</button>' +
        '<button class="btn ghost" data-x="close">تمام</button>' +
      '</div>', { after: (b) => {
        b.querySelector('[data-x="close"]').onclick = U.closeSheet;
        b.querySelector('[data-x="add"]').onclick = () => {
          S.addWord(word, ar || '');
          U.toast('اتضافت لقايمة الكلمات');
          U.closeSheet();
        };
        if (!ar && navigator.onLine && onlineOn()) {
          onlineWord(word).then((t2) => {
            const box2 = D.getElementById('wsAr');
            if (!t2 || !box2) return;
            box2.innerHTML = 'بالعربي (قاموس أونلاين): <b style="color:var(--teal)">' + U.esc(t2) + '</b>';
          });
        }
        wiki(word, 'en').then((r) => {
          const box = D.getElementById('wikiBox');
          if (!box) return;
          if (!r) { box.textContent = ar ? '' : 'مفيش نت أو مفيش نتيجة — الكلمة اتسجلت عشان ترجعهالك بعدين.'; return; }
          box.innerHTML = '<div class="card tight" style="margin-top:6px"><div class="small">' + U.esc(r.extract.slice(0, 320)) + '…</div></div>';
        });
      } });
  }

  /* ---------- شاشة الترجمة ---------- */
  T.screen = function () {
    const st = S.get();
    const en = st.cards.filter((c) => !c.suspended && /[A-Za-z]{3,}/.test(c.q));
    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">كلمة بكلمة</div>' +
        '<h2 style="font-size:20px;margin-top:3px">السؤال الإنجليزي بلغتك</h2>' +
        '<p class="small muted" style="margin-top:4px">دوس على أي كلمة في أي سؤال وهتلاقي معناها. الترجمة دي بالقاموس — مش ترجمة بشرية، بس كفاية تفهم المطلوب.</p></section>' +
      '<section class="card tight"><div class="row between" style="gap:10px;align-items:center">' +
        '<div style="flex:1"><b class="small">قاموس أونلاين</b>' +
        '<div class="xs muted" style="margin-top:3px;line-height:1.7">' + (onlineOn()
          ? 'شغال: الكلمات اللي مش في القاموس المحلي بتتبعت لخدمة ترجمة عامة (MyMemory) عشان تجيب معناها. لو قفلته، مفيش أي كلمة بتطلع من جهازك.'
          : 'مقفول: مفيش أي حاجة بتطلع من جهازك. لو شغّلته، الكلمات اللي مش في القاموس المحلي بتتبعت لخدمة ترجمة عامة (MyMemory) عشان تجيب معناها.') + '</div></div>' +
        '<button class="btn sm ' + (onlineOn() ? 'primary' : 'ghost') + '" data-act="onlinedict" style="flex:0 0 auto">' + (onlineOn() ? 'شغال' : 'مقفول') + '</button>' +
      '</div>' +
      '<p class="xs muted" style="margin-top:8px">ملاحظة: لو دوست على كلمة وسألت عنها، التطبيق بيسأل ويكيبيديا عن الكلمة دي بس — ده فعل انت بتعمله بنفسك، مش طلب تلقائي.</p></section>' +
      '<section class="card"><div class="field"><span>أو الصق أي سؤال إنجليزي</span>' +
        '<textarea class="input" id="trIn" style="min-height:80px" dir="ltr" placeholder="Which of the following is NOT true about …"></textarea></div>' +
        '<button class="btn primary block" data-act="tr">ترجم</button>' +
        '<div id="trOut" style="margin-top:12px"></div></section>';

    h += '<div class="section-head"><h2>أسئلتك الإنجليزية (' + en.length + ')</h2></div>';
    if (!en.length) h += '<div class="empty"><div class="glyph">🌐</div><h3>مفيش أسئلة إنجليزية</h3><p>لما تستورد محتوى إنجليزي، هتظهر هنا.</p></div>';
    else h += '<div class="list">' + en.slice(0, 40).map((c) =>
      '<button class="lrow" data-q="' + c.id + '"><span class="ico">EN</span><span class="t"><b dir="ltr" style="text-align:start;display:block">' + U.esc(c.q.slice(0, 80)) + '</b>' +
      '<span>' + U.esc(arabicLine(c.q).slice(0, 60)) + '…</span></span></button>').join('') + '</div>';
    h += '</div>';

    const v = D.getElementById('view');
    v.innerHTML = h;
    window.scrollTo({ top: 0 });
    const render = (text) => {
      const g = gloss(text);
      const line = g.map((x) => x.ar ? U.esc(x.ar) : '<span class="unk" data-en="' + U.esc(norm(x.en)) + '">' + U.esc(x.en) + '</span>').join(' ');
      const chips = g.filter((x) => x.len === 1 && !SKIP.has(norm(x.en))).map((x) => x.ar
        ? '<span class="wchip"><b dir="ltr">' + U.esc(x.en) + '</b> · ' + U.esc(x.ar) + '</span>'
        : '<span class="wchip unk" data-en="' + U.esc(norm(x.en)) + '"><b dir="ltr">' + U.esc(x.en) + '</b> · ؟</span>').join('');
      return '<div class="card tight"><div class="kicker">المعنى التقريبي</div>' +
        '<div style="margin-top:6px;font-size:15px;line-height:1.9">' + line + '</div>' +
        '<div class="kicker" style="margin-top:12px">كلمة بكلمة</div><div class="wchips">' + chips + '</div>' +
        '<div class="xs muted" data-mt-note style="margin-top:8px"></div></div>';
    };
    const odb = D.querySelector('[data-act="onlinedict"]');
    if (odb) odb.onclick = () => {
      const stt = S.get();
      stt.profile.onlineDict = !stt.profile.onlineDict;
      S.save();
      U.toast(stt.profile.onlineDict ? 'القاموس الأونلاين اتفعّل' : 'القاموس الأونلاين اتقفل — مفيش حاجة بتطلع من جهازك');
      T.screen();
    };
    D.querySelector('[data-act="tr"]').onclick = () => {
      const t = D.getElementById('trIn').value.trim();
      if (!t) { U.toast('اكتب سؤال'); return; }
      D.getElementById('trOut').innerHTML = render(t);
      bindWords(D.getElementById('trOut'));
      fillOnline(t, D.getElementById('trOut'));
    };
    D.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => {
      const c = S.getCard(b.dataset.q);
      D.getElementById('trIn').value = c.q;
      D.getElementById('trOut').innerHTML = render(c.q);
      bindWords(D.getElementById('trOut'));
      fillOnline(c.q, D.getElementById('trOut'));
      D.getElementById('trOut').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
  };

  T.gloss = gloss;
  T.arabicLine = arabicLine;
  T.hasEnglish = hasEnglish;
  T.lookup = lookup;
  T.markup = markup;
  T.bindWords = bindWords;
  T.wordSheet = wordSheet;
  T.wiki = wiki;
  T.onlineOn = onlineOn;
  T.onlineWord = onlineWord;
  T.fillOnline = fillOnline;
  T.missingWords = missingWords;
  root.Translate = T;
})(typeof window !== 'undefined' ? window : globalThis);
