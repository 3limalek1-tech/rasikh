/* راسخ — drglossary.js : قاموس الدكتور — كلامه هو، مش قاموس عام */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI;
  const G = root.DrDict = {};
  const esc = (s) => U.esc(s);
  let filter = '';

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  const STOP = new Set(('من في على عن إلى الى مع هذا هذه ذلك التي الذي اللي ما لا أن ان إن كان كانت يكون تكون هو هي هم هن لكن أو ثم قد كل بعض بين بعد قبل حتى إذا اذا كما لأن لان عند منذ دون غير سوف لم لن له لها به بها فيه فيها منه منها عليه عليها نحن انت أنت انا أنا كذلك أيضا ايضا حيث وهو وهي وكان وقد ولا وما فهو فهي كده كدا زي برضه برضو يعني فيه عشان علشان بشكل مثلا مثال جدا كمان تاني تانية أول اول آخر اخر نفس نفسها ذات ذاته كذلك هناك هنا الآن الان اليوم').split(/\s+/));
  const DEF_HINT = /(هو|هي|يعني|بتعني|يعرف|تُعرف|تعرف بأنها|بنسميه|بنسميها|عبارة عن|هي عملية|هو عملية|بيكون|بتكون|بيساوي|تساوي|بمعنى)/;

  function norm(w) {
    return String(w || '')
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064Aa-z0-9]/g, '');
  }

  function sentencesOf(text) {
    return String(text || '')
      .split(/(?<=[.!؟?])\s+|\n+/)
      .map((x) => x.trim())
      .filter((x) => x.length > 12);
  }

  function build(subjectId) {
    const st = S.get();
    const subs = st.subjects;
    if (!subs.length) return { none: true };
    const sub = subjectId ? S.getSubject(subjectId) : subs[0];
    if (!sub) return { none: true };
    const srcs = st.sources.filter((x) => x.subjectId === sub.id && x.text && (x.words || 0) >= 30);
    const terms = new Map();
    srcs.forEach((src) => {
      sentencesOf(src.text).forEach((sent) => {
        const seen = new Set();
        String(sent).split(/\s+/).forEach((raw) => {
          const w = norm(raw);
          if (w.length < 3) return;
          if (STOP.has(w)) return;
          if (/^\d+$/.test(w)) return;
          if (seen.has(w)) return;
          seen.add(w);
          let t = terms.get(w);
          if (!t) { t = { key: w, raw: String(raw).replace(/[^\u0621-\u064Aa-zA-Z0-9-]/g, ''), n: 0, lectures: new Set(), hits: [] }; terms.set(w, t); }
          t.n++;
          t.lectures.add(src.id);
          if (t.hits.length < 6) t.hits.push({ src: src.title || 'محاضرة', text: sent, def: DEF_HINT.test(sent) });
        });
      });
    });
    /* الحروف اللي بتتلزق في أول الكلمة (و ل ب ك ف) — «للدالة» تبقى «الدالة» */
    function bases(key) {
      const out = [];
      const m = key.match(/^[وفبلك]/);
      const rest = m ? key.slice(1) : key;
      if (m) out.push(rest);
      if (/^لل/.test(key)) out.push('ال' + key.slice(2));
      if (/^[وفبك]ال/.test(key)) out.push('ال' + key.slice(2));
      if (/^لل/.test(rest)) out.push('ال' + rest.slice(2));
      if (/^[وفبك]ال/.test(rest)) out.push('ال' + rest.slice(2));
      return out.filter((x) => x.length >= 3 && x !== key);
    }
    terms.forEach((t, key) => {
      const base = bases(key).find((x) => terms.has(x));
      if (base) {
        const b = terms.get(base);
        b.n += t.n;
        t.lectures.forEach((x) => b.lectures.add(x));
        t.hits.forEach((h) => { if (b.hits.length < 6) b.hits.push(h); });
        terms.delete(key);
      }
    });

    const list = Array.from(terms.values())
      .filter((t) => t.raw && (t.n >= 2 || t.hits.some((h) => h.def)))
      .sort((a, b) => (b.hits.filter((h) => h.def).length - a.hits.filter((h) => h.def).length) || (b.lectures.size - a.lectures.size) || (b.n - a.n))
      .slice(0, 60);
    return { sub, srcs, list };
  }

  G.screen = function (subjectId) {
    const b = build(subjectId);
    if (b.none) {
      view('<div class="empty"><div class="glyph">📖</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    if (!b.srcs.length) {
      view('<div class="stack"><section class="card hero"><div class="kicker">قاموس الدكتور · ' + esc(b.sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">محتاج محاضرة الأول</h2>' +
        '<p class="small muted" style="margin-top:4px">القاموس ده بيتبني من كلام الدكتور نفسه — كل كلمة ومعاها جمله اللي قالها فيها. ارفع محاضرة وارجع.</p></section>' +
        '<div class="empty"><div class="glyph">📄</div><h3>مفيش محاضرات محفوظة</h3><a class="btn primary" href="#/import/' + esc(b.sub.id) + '">ارفع محاضرة</a></div></div>');
      return;
    }

    const q = filter.trim().toLowerCase();
    const shown = q ? b.list.filter((t) => t.key.indexOf(norm(q)) >= 0 || String(t.raw).toLowerCase().indexOf(q) >= 0) : b.list;

    let h = '<div class="stack">';
    h += '<section class="card hero"><div class="kicker">قاموس الدكتور · ' + esc(b.sub.name) + '</div>' +
      '<h2 style="font-size:20px;margin-top:3px">' + b.list.length + ' كلمة من كلامه هو</h2>' +
      '<p class="small muted" style="margin-top:4px">مش قاموس عام — دي الكلمات اللي الدكتور بيستخدمها بنفسه، ومعاها جمله اللي قالها فيها من محاضراتك.</p></section>';

    h += '<input class="input" id="ddSearch" placeholder="دوّر على كلمة" value="' + esc(filter) + '" autocomplete="off">';

    if (!shown.length) {
      h += '<div class="empty"><div class="glyph">🔍</div><h3>مفيش كلمة بالاسم ده</h3><p>جرّب جزء من الكلمة.</p></div>';
    } else {
      h += '<div class="list">' + shown.map((t) => {
        const defs = t.hits.filter((x) => x.def).length;
        return '<button class="lrow" data-term="' + esc(t.key) + '">' +
          '<span class="ico">' + (defs ? '📌' : '💬') + '</span>' +
          '<span class="t"><b>' + esc(t.raw) + '</b>' +
          '<span>' + t.n + ' مرة · ' + U.arCount(t.lectures.size, 'محاضرة واحدة', 'محاضرتين', 'محاضرات', 'محاضرة') + (defs ? ' · فيها تعريف' : '') + '</span></span>' +
          '<span class="end chev">›</span></button>';
      }).join('') + '</div>';
    }

    h += '<p class="xs muted" style="text-align:center;margin-top:10px;line-height:1.7">كل جملة هنا من محاضراتك انت. مفيش حاجة جاية من برة.</p></div>';

    view(h, (v) => {
      const inp = v.querySelector('#ddSearch');
      if (inp) {
        inp.oninput = () => { filter = inp.value; const pos = inp.selectionStart; G.screen(subjectId); const ni = D.getElementById('ddSearch'); if (ni) { ni.focus(); try { ni.setSelectionRange(pos, pos); } catch (e) {} } };
      }
      v.querySelectorAll('[data-term]').forEach((row) => (row.onclick = () => {
        const t = b.list.find((x) => x.key === row.dataset.term);
        if (t) termSheet(t, b.sub);
      }));
    });
  };

  function termSheet(t, sub) {
    const defs = t.hits.filter((x) => x.def);
    let body = '<h2>' + esc(t.raw) + '</h2>' +
      '<p class="sub">' + t.n + ' مرة في ' + U.arCount(t.lectures.size, 'محاضرة واحدة', 'محاضرتين', 'محاضرات', 'محاضرة') + ' · ' + esc(sub.name) + '</p>';
    if (defs.length) {
      body += '<div class="xs muted" style="margin-bottom:6px">جملة التعريف</div>' +
        defs.slice(0, 2).map((x) => '<div style="padding:10px 12px;border-radius:12px;background:rgba(37,224,200,.08);border:1px solid rgba(37,224,200,.22);margin-bottom:8px;font-size:13.5px;line-height:1.8">' + esc(x.text) + '<div class="xs muted" style="margin-top:6px">' + esc(x.src) + '</div></div>').join('');
    }
    const others = t.hits.filter((x) => !x.def).slice(0, 3);
    if (others.length) {
      body += '<div class="xs muted" style="margin:10px 0 6px">وقالها كده كمان</div>' +
        others.map((x) => '<div style="padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid var(--line);margin-bottom:8px;font-size:13.5px;line-height:1.8">' + esc(x.text) + '<div class="xs muted" style="margin-top:6px">' + esc(x.src) + '</div></div>').join('');
    }
    body += '<div class="row" style="gap:8px;margin-top:12px">' +
      '<button class="btn primary grow" data-x="card">اعملها بطاقة</button>' +
      '<button class="btn ghost" data-x="close">قفل</button></div>' +
      '<p class="xs muted" style="margin-top:10px">البطاقة بتتضاف لمادة ' + esc(sub.name) + ' بسؤال من كلامه، وترجعلك في المراجعة.</p>';

    U.sheet(body, { after: (b) => {
      b.querySelector('[data-x="close"]').onclick = U.closeSheet;
      b.querySelector('[data-x="card"]').onclick = () => {
        const best = (t.hits.find((x) => x.def) || t.hits[0] || {}).text || '';
        S.addCard({
          subjectId: sub.id,
          sourceId: null,
          q: 'إيه معنى «' + t.raw + '» عند الدكتور؟',
          a: best || 'من محاضراتك — راجع الجملة اللي قالها فيها.',
          kind: 'def',
          term: t.raw,
          heading: 'قاموس الدكتور',
          lang: 'ar'
        });
        S.save();
        U.closeSheet();
        U.toast('اتضافت بطاقة — هتيجي في المراجعة');
      };
    } });
  }

  root.DrDict = G;
})(typeof window !== 'undefined' ? window : globalThis);
