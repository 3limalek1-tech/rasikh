/* راسخ — extract.js : تحويل نص المحاضرة إلى بطاقات استدعاء (عربي + إنجليزي) */
(function (root) {
  'use strict';

  const AR_DIAC = /[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g;
  const AR_LETTERS = /[\u0621-\u064A]/;
  const DIGITS = /[0-9\u0660-\u0669]/;

  const STOP = new Set(('من في على إلى عن أن إن كان كانت يكون تكون هذا هذه ذلك تلك التي الذي الذين اللاتي هو هي هم هن نحن أنا أنت كنت ليس ليست ما لا لم لن قد كل بعض غير بين بعد قبل عند حتى إذا أو ثم كما أي أيها يا مع ضد حول خلال ضمن دون سوف سيكون وكان وهذا وهذه ولكن لكن بل أما إما فإن فإنه كذلك هناك هنا عليه عليها عليهما فيه فيها منهم بها به له لها لهم ولا وما ومن وفي وعلى وأن وإن ثم كذلك أيضا فقط جدا مثلا مثل حيث بينما أثناء عبر نحو وفق حسب أيّ ب كلّ جميع عدة نحو مقدار خلال طوال لدى عندها حينها الآن اليوم أمس غدا دائما أبدا ربما لعل لكنه لكنها وهي وهو وهما وكذلك أيضا كذا هكذا إلخ الخ آخره آخر أخرى آخرون أول قبل بعد فوق تحت أمام خلف يمين شمال داخل خارج').split(/\s+/));
  const STOP_EN = new Set(('the a an of and or to in on for with by as at from that this these those is are was were be been being it its it\'s their there here which who whom whose what when where why how not no yes can could should would may might must will shall do does did done have has had also more most less least such than then them they we you your our i he she his her if but so about into over under between within during before after above below up down out off again further once only own same too very s t just don now').split(/\s+/));

  function stripDiac(s) { return (s || '').replace(AR_DIAC, ''); }
  function normAr(s) {
    return stripDiac(s)
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064A0-9A-Za-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function normKey(s) {
    return normAr(s).toLowerCase().replace(/[^\w\u0621-\u064A ]/g, '').replace(/\s+/g, ' ').trim();
  }
  function words(s) { return (s || '').trim().split(/\s+/).filter(Boolean); }
  function isStop(w) {
    const k = normAr(w);
    if (!k) return true;
    if (STOP.has(k) || STOP_EN.has(k.toLowerCase())) return true;
    return k.length < 3 && !DIGITS.test(k);
  }
  function cleanLine(l) {
    return l.replace(/\u00a0/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e]/g, '')
      .replace(/^[\s\-–—•·*]+/, '').replace(/\s+/g, ' ').trim();
  }
  function isPageNoise(l) {
    if (!l) return true;
    if (/^[\d\s\-\/\.]+$/.test(l)) return true;
    if (/^(page|صفحة|الفصل|chapter)\s*[\d\u0660-\u0669]+$/i.test(l)) return true;
    if (l.length < 3) return true;
    return false;
  }

  /* ---------- structure ---------- */
  function parseBlocks(text) {
    const lines = (text || '').replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    lines.forEach((raw) => {
      const l = cleanLine(raw);
      if (isPageNoise(l)) return;
      const numbered = /^([0-9\u0660-\u0669]{1,2}[\.\)\-]|[-–—•·*])\s+/.test(raw.trim());
      const shortNoEnd = l.length <= 72 && !/[.؟!؛:]$/.test(l) && !/[,،]$/.test(l);
      const endsColon = /:$/.test(l) && l.length <= 80;
      const isHeading = (shortNoEnd && words(l).length <= 9) || endsColon;
      if (numbered) blocks.push({ type: 'item', text: l.replace(/^([0-9\u0660-\u0669]{1,2}[\.\)\-]|[-–—•·*])\s+/, '') });
      else if (isHeading) blocks.push({ type: 'heading', text: l.replace(/:$/, '') });
      else blocks.push({ type: 'para', text: l });
    });
    return blocks;
  }

  function splitSentences(text) {
    const out = [];
    const parts = text.split(/(?<=[.!؟?؛;])\s+|\s*[•·]\s*/);
    parts.forEach((p) => {
      let s = p.trim();
      if (!s) return;
      if (s.length > 300) {
        // split very long runs on commas, keeping groups of ~180 chars
        const chunks = s.split(/(?<=[،,])\s+/);
        let cur = '';
        chunks.forEach((c) => {
          if ((cur + ' ' + c).length > 220 && cur) { out.push(cur.trim()); cur = c; }
          else cur = (cur ? cur + ' ' : '') + c;
        });
        if (cur.trim()) out.push(cur.trim());
      } else out.push(s);
    });
    const merged = [];
    out.forEach((s) => {
      if (merged.length && /^(لأن|لأنه|لأنها|بسبب|نتيجة|حيث|وذلك|كما أن|إذ|حتى|كي|لكي)\b/.test(s)) {
        merged[merged.length - 1] = merged[merged.length - 1] + ' ' + s;
      } else merged.push(s);
    });
    return merged.filter((s) => words(s).length >= 4);
  }

  /* ---------- term scoring ---------- */
  function collectSentences(blocks) {
    const items = [];
    let heading = '';
    let lastPara = '';
    blocks.forEach((b, bi) => {
      if (b.type === 'heading') { heading = b.text; lastPara = ''; return; }
      if (b.type === 'item') { items.push({ text: b.text, heading, bi, kind: 'item', prev: lastPara }); return; }
      const sents = splitSentences(b.text);
      sents.forEach((s, si) => items.push({ text: s, heading, bi, kind: 'para', first: si === 0, prev: lastPara }));
      if (sents.length) lastPara = sents[0];
    });
    return items;
  }

  function termStats(items) {
    const df = {};         // term -> number of blocks
    const tf = {};         // term -> total occurrences
    const inHeading = {};
    items.forEach((it) => {
      const seen = new Set();
      const toks = tokenize(it.text);
      toks.forEach((t) => {
        tf[t.k] = (tf[t.k] || 0) + 1;
        if (!seen.has(t.k)) { df[t.k] = (df[t.k] || 0) + 1; seen.add(t.k); }
      });
      if (it.heading) tokenize(it.heading).forEach((t) => { inHeading[t.k] = true; });
    });
    return { df, tf, inHeading, n: Math.max(1, items.length) };
  }

  function tokenize(sentence) {
    const out = [];
    const re = /[\u0621-\u064A][\u0621-\u064A\u064B-\u0652]{1,}|[A-Za-z][A-Za-z0-9+#\-\/\.]{1,}/g;
    let m;
    while ((m = re.exec(sentence))) {
      const raw = m[0];
      const k = normAr(raw);
      if (!k || isStop(k)) continue;
      const arabic = AR_LETTERS.test(raw);
      let score = 0;
      score += Math.min(4, k.length / 2.2);
      if (/^ال/.test(k) && k.length > 4) score += 0.8;           // definite article = noun phrase
      if (!arabic) score += raw[0] === raw[0].toUpperCase() ? 1.6 : 0.9;  // latin terms
      if (DIGITS.test(raw)) score += 0.4;
      if (/[A-Z]{2,}/.test(raw)) score += 1.2;
      out.push({ raw, k, arabic, score, start: m.index, end: m.index + raw.length });
    }
    return out;
  }

  function scoreTerms(toks, stats) {
    const n = stats.n;
    const scored = toks.map((t) => {
      const df = stats.df[t.k] || 1;
      const idf = Math.log(1 + n / df);       // rare across blocks = specific
      const tf = stats.tf[t.k] || 1;
      let s = t.score * (0.6 + idf) * (1 + Math.log(1 + tf) * 0.25);
      if (stats.inHeading[t.k]) s *= 1.5;
      return Object.assign({}, t, { s });
    });
    scored.sort((a, b) => b.s - a.s);
    return scored;
  }

  /* ---------- card builders ---------- */
  const DEF_AR = /^(.{2,48}?)\s*(?:هو|هي|هما|عبارة عن|يُعرَّف بأنه|يعرف بأنه|تُعرَّف بأنها|تعرف بأنها|يُعرف بأنه|المقصود به|المقصود بها|يعني|تعني|يقصد بها|يقصد به|هي عبارة عن|هو عبارة عن)\s+(.{12,})$/;
  const DEF_EN = /^(.{3,48}?)\s+(?:is|are|means|refers to|is defined as|can be defined as)\s+(.{14,})$/i;
  const LIST_LEAD = /(تشمل|يشمل|تنقسم|ينقسم|تتكون|يتكون|منها|أنواع|خصائص|مكونات|عناصر|أهم|مميزات|عيوب|أمثلة|يتمثل|تتمثل|يشترط|شروط|مراحل|خطوات|أهداف|وظائف|مصادر)/;
  const WHY = /(.{12,})\s*(?:لأن|بسبب|نتيجة ل|وذلك لأن|حيث إن|حيث أن|كي|لكي|حتى)\s+(.{12,})/;

  function trimAnswer(s, max) {
    const t = s.trim().replace(/\s+/g, ' ');
    const lim = max || 300;
    if (t.length <= lim) return t;
    const cut = t.slice(0, lim);
    const dot = Math.max(cut.lastIndexOf('،'), cut.lastIndexOf(','));
    return (dot > 120 ? cut.slice(0, dot) : cut) + '…';
  }

  function buildFromSentence(it, scored, usedTerms, density) {
    const out = [];
    const text = it.text;
    const best = scored.filter((t) => !usedTerms.has(t.k));
    const wc = words(text).length;

    // 1) definition
    let m = text.match(DEF_AR) || text.match(DEF_EN);
    if (m && wc >= 6) {
      let subj = m[1].replace(/^[-–—:،\s]+/, '').trim();
      const pred = m[2].trim();
      const badSubj = words(subj).length > 6 || /[=<>]/.test(subj) || /\b(where|which|that|states|means|shows|includes|contains)\b/i.test(subj) || /[،,]/.test(subj);
      if (subj.length >= 2 && subj.length <= 48 && pred.length >= 12 && !badSubj && normKey(pred) !== normKey(subj)) {
        out.push({
          kind: 'def', term: subj,
          q: 'إيه المقصود بـ «' + subj + '»؟',
          a: trimAnswer(pred, 320), conf: 0.92, src: text, heading: it.heading
        });
        usedTerms.add(normKey(subj));
      }
    }

    // 2) enumerated list
    if (out.length < 1 && LIST_LEAD.test(text)) {
      const after = text.split(/[:：]/).pop();
      const parts = after.split(/\s*(?:،|,|؛|;|\s-\s|\d[\.\)]\s)\s*/).map((x) => x.trim()).filter((x) => words(x).length >= 1 && x.length > 1);
      if (parts.length >= 3 && parts.length <= 9) {
        let lead = text.split(/[:：]/)[0] || '';
        lead = lead.replace(/\s*(?:تشمل|يشمل|تشمل على|تنقسم إلى|ينقسم إلى|تتكون من|يتكون من|منها|يتمثل في|تتمثل في|توجد|وهي|هي|كما يلي)\s*$/, '').trim();
        if (lead.length < 5) lead = (text.match(new RegExp('.{0,60}' + LIST_LEAD.source)) || [''])[0].replace(/[:：]$/, '').trim();
        out.push({
          kind: 'list', term: (best[0] && best[0].raw) || '',
          q: 'اذكر: ' + (lead.length >= 6 ? trimAnswer(lead, 70) : 'العناصر المذكورة'),
          a: parts.map((p, i) => (i + 1) + '. ' + p).join('\n'),
          conf: 0.86, src: text, heading: it.heading
        });
      }
    }

    // 3) numeric fact
    if (out.length < 1) {
      const nums = text.match(/[0-9\u0660-\u0669]+(?:[.,][0-9]+)?\s*(?:%|في المية|بالمية|سنة|عام|كيلو|متر|ثانية|دقيقة|ساعة|درجة|جيجا|ميجا|بايت|جنيه|دولار)?/g);
      if (nums && nums.length <= 3 && DIGITS.test(text) && wc >= 6) {
        const target = nums.sort((a, b) => b.length - a.length)[0];
        const idx = text.indexOf(target);
        const qText = text.slice(0, idx) + ' ⬜ ' + text.slice(idx + target.length);
        out.push({
          kind: 'num', term: target.trim(),
          q: 'كمّل الرقم: ' + trimAnswer(qText, 240),
          a: target.trim(), conf: 0.78, src: text, heading: it.heading
        });
      }
    }

    // 4) why / cause
    if (out.length < 1) {
      const wm = text.match(WHY);
      if (wm && words(wm[1]).length >= 3) {
        out.push({
          kind: 'why', term: (best[0] && best[0].raw) || '',
          q: 'ليه ' + trimAnswer(wm[1].replace(/^(و|ف|ثم)\s*/, ''), 120) + '؟',
          a: trimAnswer(wm[2], 260), conf: 0.7, src: text, heading: it.heading
        });
      }
    }

    // 5) cloze — the workhorse
    if (out.length < 1 && best.length) {
      let t = best[0];
      // widen a bare noun to its phrase ("اتخاذ" + "القرار")
      const nextTok = best.find((x) => x.start >= t.end && x.start - t.end <= 2 && !isStop(x.raw) && x.k !== t.k);
      const definiteNoun = nextTok && /^ال/.test(nextTok.raw) && !/^(وال|بال|كال|فال|لل)/.test(nextTok.raw);
      if (nextTok && definiteNoun && t.raw.length + nextTok.raw.length < 28 && !AR_DIGIT.test(t.raw)) {
        const joined = text.slice(t.start, nextTok.end).trim();
        if (words(joined).length === 2) t = Object.assign({}, t, { raw: joined, end: nextTok.end });
      }
      const occurrences = (text.match(new RegExp(escapeRe(t.raw), 'g')) || []).length;
      const sentenceOk = wc >= 6 && wc <= 42 && occurrences === 1 && t.raw.length >= 3;
      if (sentenceOk) {
        const qText = text.slice(0, t.start) + ' ⬜⬜ ' + text.slice(t.end);
        out.push({
          kind: 'cloze', term: stripDiac(t.raw),
          q: trimAnswer(qText, 260),
          a: stripDiac(t.raw).replace(/[.،,؛:]+$/, ''), conf: Math.min(0.82, 0.55 + t.s / 12), src: text, heading: it.heading
        });
      }
    }

    // 6) heading explain (only for first sentence under a heading)
    if (out.length < 1 && it.heading && it.first && words(it.heading).length <= 8 && wc >= 8) {
      out.push({
        kind: 'concept', term: it.heading,
        q: 'اشرح باختصار: ' + it.heading,
        a: trimAnswer(text, 260), conf: 0.58, src: text, heading: it.heading
      });
    }
    return out;
  }

  const AR_DIGIT = /[0-9\u0660-\u0669]/;
  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function buildListCards(items) {
    const out = [];
    const groups = {};
    items.forEach((it) => {
      if (it.kind !== 'item') return;
      const key = it.heading || '_';
      (groups[key] = groups[key] || []).push(it.text);
    });
    Object.keys(groups).forEach((k) => {
      const g = groups[k].filter((x) => x.length > 2 && words(x).length <= 22);
      if (g.length >= 3 && g.length <= 10) {
        out.push({
          kind: 'list', term: k === '_' ? '' : k,
          q: 'اذكر ' + (k === '_' ? 'النقاط المذكورة' : 'عناصر ' + k),
          a: g.slice(0, 9).map((x, i) => (i + 1) + '. ' + trimAnswer(x, 90)).join('\n'),
          conf: 0.8, src: g.slice(0, 3).join(' / '), heading: k === '_' ? '' : k
        });
      }
    });
    return out;
  }

  function dedupe(cards) {
    const seenQ = new Set();
    const out = [];
    cards.forEach((c) => {
      const qk = normKey(c.q).slice(0, 90);
      const ak = normKey(c.a).slice(0, 60);
      if (!qk || !ak) return;
      if (seenQ.has(qk + '|' + ak)) return;
      // a cloze whose answer already appears inside its own question is a bad card
      if (c.kind === 'cloze' && normKey(c.q).includes(normKey(c.a))) return;
      if (c.kind === 'cloze' && words(c.a).length > 4) return;
      seenQ.add(qk + '|' + ak);
      out.push(c);
    });
    return out;
  }

  const DENSITY = { light: 0.55, normal: 1, rich: 1.7 };

  function run(text, opts) {
    opts = opts || {};
    const density = DENSITY[opts.density] || 1;
    const blocks = parseBlocks(text);
    const items = collectSentences(blocks);
    const stats = termStats(items);
    const usedTerms = new Set();
    const cards = [];

    items.forEach((it) => {
      if (it.kind === 'item') return;
      const toks = tokenize(it.text);
      if (!toks.length) return;
      const scored = scoreTerms(toks, stats);
      const made = buildFromSentence(it, scored, usedTerms, density);
      made.forEach((c) => cards.push(c));
    });
    buildListCards(items).forEach((c) => cards.push(c));

    let list = dedupe(cards);
    const order = new Map();
    items.forEach((it, i) => order.set(it.text, i));
    list.sort((a, b) => (order.get(a.src) || 0) - (order.get(b.src) || 0));
    const wordCount = words(text).length;
    const cap = Math.max(8, Math.min(400, Math.round((wordCount / 12) * density)));
    if (list.length > cap) {
      // even coverage across the whole document rather than only the highest-confidence cards
      const step = list.length / cap;
      const picked = [];
      for (let i = 0; i < cap; i++) picked.push(list[Math.min(list.length - 1, Math.floor(i * step))]);
      list = Array.from(new Set(picked));
    }

    const byKind = {};
    list.forEach((c) => { byKind[c.kind] = (byKind[c.kind] || 0) + 1; });
    return {
      cards: list,
      stats: {
        words: wordCount, blocks: blocks.length, sentences: items.length,
        headings: blocks.filter((b) => b.type === 'heading').length,
        byKind, cap
      }
    };
  }

  root.Extract = { run, normAr, normKey, stripDiac, parseBlocks, splitSentences, tokenize, dedupe };
})(typeof window !== 'undefined' ? window : globalThis);
