/* راسخ — app.js : التوجيه والتشغيل */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI;

  /* ===== سجل آخر الأخطاء — بيغذي زرار «في مشكلة» ===== */
  const esc2 = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ERRS = [];
  function logErr(kind, msg, where) {
    try {
      ERRS.push({ t: Date.now(), kind: kind, msg: String(msg == null ? '' : msg).slice(0, 240), where: String(where || '').slice(0, 80) });
      if (ERRS.length > 12) ERRS.shift();
    } catch (e) {}
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('error', (e) => {
      const f = String((e && e.filename) || '').split('/').pop();
      logErr('error', (e && e.message) || 'خطأ', f + ':' + ((e && e.lineno) || 0));
    });
    window.addEventListener('unhandledrejection', (e) => {
      const r = e && e.reason;
      logErr('promise', (r && r.message) || r || 'وعد فشل', '');
    });
  }

  const BUILD = '60';
  if (typeof window !== 'undefined') window.__RASIKH_BUILD = BUILD;

  const TITLES = {
    today: ['النهاردة', ''],
    subjects: ['موادّي', ''],
    subject: ['مادة', ''],
    import: ['استيراد محتوى', ''],
    map: ['الخريطة', 'نقاط ضعفك ومنحنى النسيان'],
    exam: ['ليلة الامتحان', 'خطة ساعة بساعة'],
    stats: ['تقدّمي', 'أرقامك وإعداداتك'],
    video: ['محاضرة فيديو', 'ملاحظات مربوطة بالثانية'],
    calc: ['آلة حاسبة ورسم', 'للفيزياء والرياضة'],
    concept: ['خريطة المفاهيم', 'الصورة الكبيرة من مادتك'],
    practice: ['تمرين', 'الاستدعاء بأشكال مختلفة'],
    minute: ['دقيقة واحدة', 'سؤال واحد وخلاص'],
    race: ['سباق مع نفسك', '10 أسئلة على الوقت'],
    voice: ['بلا إيدين', 'بيسمعك ويصحّح'],
    reverse: ['بالعكس', 'إجابة وتطلّع السؤال'],
    phrasing: ['مدرّب الصيغة', 'كلمات زي NOT و EXCEPT و Most likely'],
    translate: ['كلمة بكلمة', 'السؤال الإنجليزي بلغتك'],
    mock: ['محاكاة امتحان', 'بصيغة دكتورك'],
    paper: ['امتحان على ورق', 'اطبع، حل، وصحّح'],
    cheat: ['ورقة الغلطات', 'من غلطاتك انت بس'],
    occlusion: ['غطّي الصورة', 'امتحن نفسك في الرسمة'],
    wall: ['حائط المفاهيم', 'اللي لسه مش راسخ'],
    archive: ['أرشيف الإتقان', 'كل حاجة راسخة، بالتاريخ'],
    mistakes: ['خريطة الأخطاء', 'فين بالظبط بتغلط'],
    retention: ['ثبات المعلومة', 'يوم ورا يوم'],
    success: ['حاسبة النجاح', 'عايز كام في الفاينل'],
    least: ['أقل حاجة تنجح', 'لو الوقت ضاع'],
    road: ['طريق المنهج', 'انت فين وفاضل كام'],
    exams: ['ذاكرة الامتحانات', 'الدكتور بيجيب إيه'],
    words: ['كلماتي', 'الكلمات اللي وقفت قصادك'],
    repeat: ['المتكرر', 'اللي الدكتور بيعيده'],
    time: ['حاسبة الوقت', 'كام ساعة مذاكرة فاضلة فعلاً'],
    daily: ['خريطة الطريق', 'جملة واحدة كل يوم'],
    pretest: ['امتحنّي', 'اسأل نفسك قبل ما تقرا'],
    drdict: ['قاموس الدكتور', 'كلامه هو، مش قاموس عام'],
    myvoice: ['صوتك الصبح', 'اشرح بالليل واسمع نفسك الصبح'],
    tail: ['اللي قاله في الآخر', 'آخر كل محاضرة'],
    recover: ['استرجاع البيانات', 'اللي محفوظ فعلاً على جهازك'],
    explain: ['اشرحها لنفسك', 'سمّعها بصوتك']
  };

  function parseHash() {
    const raw = (location.hash || '#/today').replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    const params = {};
    (qs || '').split('&').filter(Boolean).forEach((kv) => {
      const [k, v] = kv.split('=');
      params[decodeURIComponent(k)] = decodeURIComponent(v || '');
    });
    return { name: parts[0] || 'today', parts, params };
  }

  function setChrome(name, title, sub, back) {
    D.getElementById('appbar').hidden = false;
    D.getElementById('pageTitle').textContent = title;
    D.getElementById('pageSub').textContent = sub || '';
    D.getElementById('backBtn').hidden = !back;
    D.querySelectorAll('.tab').forEach((t) => {
      const k = t.dataset.tab;
      const PRACTICE = ['practice', 'minute', 'race', 'voice', 'reverse', 'phrasing', 'translate', 'mock', 'paper', 'cheat', 'occlusion', 'calc', 'video', 'concept', 'explain'];
      const on = (name === k) || (name === 'subject' && k === 'subjects') || (name === 'import' && k === 'subjects') ||
        (k === 'practice' && PRACTICE.includes(name)) ||
        (k === 'stats' && ['stats', 'wall', 'archive', 'mistakes', 'retention', 'success', 'least', 'road', 'exams', 'words'].includes(name));
      t.classList.toggle('on', on);
    });
    const st = S.get();
    D.getElementById('streakNum').textContent = S.streak();
  }

  function route() {
    /* أي تنقّل بيقفل أي ورقة مفتوحة وبيفكّ قفل السكرول —
       لو ورقة اتقفلت غلط أو الصفحة اتسابت مقفولة، الشاشة كلها بتتجمد */
    try {
      const sr = D.getElementById('sheetRoot');
      if (sr && !sr.hidden) U.closeSheet();
    } catch (e) {}
    if (D.body.style.overflow) D.body.style.overflow = '';
    const { name, parts, params } = parseHash();
    const st = S.get();
    D.documentElement.setAttribute('data-theme', st.profile.theme || 'dark');
    const meta = TITLES[name] || ['راسخ', ''];
    let title = meta[0], sub = meta[1];

    if (name === 'subject') {
      const s = S.getSubject(parts[1]);
      title = s ? s.name : 'مادة';
      sub = s ? (s.emoji + ' · ' + st.cards.filter((c) => c.subjectId === s.id).length + ' بطاقة') : '';
    }
    if (name === 'import') {
      const s = S.getSubject(parts[1]);
      sub = s ? s.name : '';
    }
    if (name === 'files') {
      const s = S.getSubject(parts[1]);
      title = 'ملفات المادة';
      sub = s ? (s.emoji + ' ' + s.name) : '';
    }
    setChrome(name, title, sub, !['today', 'subjects', 'map', 'stats', 'practice'].includes(name));

    try {
      switch (name) {
        case 'subjects': root.Screens.subjects(); break;
        case 'subject': root.Screens.subject(parts[1], parts[2]); break;
        case 'import': root.Screens.import(parts[1], params); break;
        case 'files': root.Files.screen(parts[1]); break;
        case 'map': root.Screens.map(); break;
        case 'exam': root.Screens.exam(params); break;
        case 'stats': root.Screens.stats(); break;
        case 'video': root.Tools.video(params); break;
        case 'calc': root.Tools.calc(); break;
        case 'concept': root.Tools.concept(parts[1]); break;
        case 'practice': root.Practice.hub(); break;
        case 'minute': root.Practice.minute(); break;
        case 'race': root.Practice.race(params); break;
        case 'voice': root.Practice.voice(params); break;
        case 'reverse': root.Practice.reverse(); break;
        case 'phrasing': root.Practice.phrasing(); break;
        case 'translate': root.Translate.screen(); break;
        case 'mock': root.Exam.screen(parts[1]); break;
        case 'paper': root.Exam.paper(parts[1]); break;
        case 'cheat': root.Insight.cheat(); break;
        case 'occlusion': root.Practice.occlusion(parts[1]); break;
        case 'wall': root.Insight.wall(); break;
        case 'archive': root.Insight.archive(); break;
        case 'mistakes': root.Insight.mistakes(); break;
        case 'retention': root.Insight.retention(); break;
        case 'success': root.Insight.success(parts[1]); break;
        case 'least': root.Insight.least(parts[1]); break;
        case 'road': root.Insight.road(parts[1]); break;
        case 'exams': root.Insight.examMemory(parts[1]); break;
        case 'words': root.Insight.words(); break;
        case 'repeat': root.Lecture.repeat(parts[1]); break;
        case 'time': root.TimeReal.screen(parts[1]); break;
        case 'daily': root.Daily.screen(); break;
        case 'pretest': root.Pretest.screen(parts[1]); break;
        case 'drdict': root.DrDict.screen(parts[1]); break;
        case 'myvoice': root.VoiceNote.screen(); break;
        case 'tail': root.Lecture.tail(parts[1]); break;
        case 'recover': root.Screens.recover(); break;
        case 'explain': root.Practice.explain(parts[1]); break;
        default: root.Screens.today();
      }
      if (root.Tools && root.Tools.YT) root.Tools.YT.autoFor(name);
    } catch (e) {
      console.error(e);
      D.getElementById('view').innerHTML = '<div class="empty"><div class="glyph">😵</div><h3>حصلت مشكلة</h3><p>' + U.esc(e.message) + '</p><a class="btn primary" href="#/today">رجوع</a></div>';
    }
  }

  /* ===== «في مشكلة» — كود قصير بيوصف الشاشة والبناء وآخر خطأ ===== */
  function screenKey() {
    const { name } = parseHash();
    return String(name || 'today').toUpperCase().slice(0, 5);
  }

  function reportCode() {
    const key = screenKey();
    const last = ERRS.length ? ERRS[ERRS.length - 1] : null;
    const seed = key + BUILD + (last ? last.msg : 'ok');
    let x = 7;
    for (let i = 0; i < seed.length; i++) x = (x * 31 + seed.charCodeAt(i)) & 0xffff;
    return 'R' + BUILD + '-' + key + '-' + (last ? 'E' : 'N') + x.toString(36).toUpperCase().padStart(3, '0').slice(-3);
  }

  function reportText(note) {
    const { name, parts, params } = parseHash();
    const route = '#/' + [name || 'today'].concat(parts.slice(1)).join('/') + (Object.keys(params).length ? '?' + JSON.stringify(params) : '');
    const title = (D.getElementById('pageTitle') || {}).textContent || '';
    const vw = Math.round(window.innerWidth), vh = Math.round(window.innerHeight);
    const dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
    const ua = navigator.userAgent || '';
    const android = /Android/i.test(ua) ? 'Android' : (/iPhone|iPad/i.test(ua) ? 'iOS' : 'كمبيوتر');
    const chrome = (ua.match(/Chrome\/(\d+)/) || [])[1] || (ua.match(/Version\/(\d+)/) || [])[1] || '?';
    const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ? 'نعم' : 'لأ';
    let diag = { status: '?', counts: null };
    try { diag = S.status ? S.status() : diag; } catch (e) {}
    const counts = (diag && diag.counts) || {};
    const last = ERRS.length ? ERRS[ERRS.length - 1] : null;
    const pad = (n) => String(n).padStart(2, '0');
    const t = new Date();
    const when = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()) + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes());
    const lines = [
      'راسخ — تقرير مشكلة',
      'الكود: ' + reportCode(),
      'البناء: ' + BUILD,
      'الشاشة: ' + title + ' (' + route + ')',
      'المقاس: ' + vw + '×' + vh + ' · dpr ' + dpr,
      'المتصفح: ' + android + ' · Chrome ' + chrome + ' · مثبّت: ' + standalone,
      'البيانات: ' + (counts.cards == null ? '؟' : counts.cards + ' بطاقة · ' + counts.subjects + ' مادة') + ' · التخزين: ' + (diag.status || '?'),
      'آخر خطأ: ' + (last ? (last.kind + ': ' + last.msg + (last.where ? ' @' + last.where : '')) : 'مفيش'),
      'الوقت: ' + when
    ];
    if (ERRS.length > 1) lines.push('أخطاء قبلها: ' + ERRS.slice(0, -1).map((e) => e.kind + ':' + e.msg).join(' | '));
    if (note) lines.push('ملاحظتي: ' + note);
    return lines.join('\n');
  }

  function copyText(txt) {
    const fallback = () => {
      try {
        const ta = D.createElement('textarea');
        ta.value = txt;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        D.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, txt.length);
        const ok = D.execCommand('copy');
        ta.remove();
        return ok;
      } catch (e) { return false; }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).then(() => true).catch(fallback);
    }
    return Promise.resolve(fallback());
  }

  function openReport() {
    const code = reportCode();
    const body = U.sheet(
      '<h2>في مشكلة؟</h2>' +
      '<p class="sub">مش محتاج تشرح حاجة. الكود ده فيه الشاشة اللي انت فيها ورقم البناء وآخر خطأ — ابعتهولي زي ما هو وأنا أعرف أوصل للمشكلة.</p>' +
      '<div class="issue-code" id="issueCode">' + U.esc(code) + '</div>' +
      '<textarea id="issueNote" class="issue-note" rows="2" placeholder="لو عايز، اكتب في سطر إيه اللي حصل"></textarea>' +
      '<textarea id="issueText" class="issue-text" readonly rows="7">' + U.esc(reportText('')) + '</textarea>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn primary grow" data-x="copycode">انسخ الكود</button>' +
        '<button class="btn soft grow" data-x="copyall">انسخ التقرير كله</button>' +
      '</div>' +
      '<p class="xs muted" style="margin-top:10px;line-height:1.7">لو الكود لوحده مش كفاية، التقرير فيه تفاصيل أكتر. مفيش حاجة بتتبعت لوحدها — كل ده على جهازك لحد ما تبعته.</p>',
      { after: (b) => {
        const note = b.querySelector('#issueNote');
        const txt = b.querySelector('#issueText');
        const refresh = () => { txt.value = reportText((note.value || '').trim()); };
        note.addEventListener('input', refresh);
        b.querySelector('[data-x="copycode"]').onclick = () => copyText(code).then((ok) => U.toast(ok ? 'الكود اتنسخ' : 'انسخه بإيدك من فوق'));
        b.querySelector('[data-x="copyall"]').onclick = () => { refresh(); copyText(txt.value).then((ok) => U.toast(ok ? 'التقرير اتنسخ' : 'علّم على النص وانسخه')); };
      } }
    );
    return body;
  }

  /* ===== سلامة النسخة =====
     لو التطبيق شغال بكاش فيه index.html من نسخة وملفات JS من نسخة تانية،
     الشاشة بتفتح ورقم البناء بيبان صح لكن الأجزاء الجديدة مش موجودة.
     بنفحص وجود كل موديول بعد التشغيل، ولو ناقص بنصلّح النسخة مرة واحدة. */
  const MODULES = ['Store', 'UI', 'SRS', 'Extract', 'Plan', 'Now', 'Review', 'Practice',
    'Translate', 'Exam', 'Insight', 'Lecture', 'Screens', 'Tools', 'TimeReal', 'Daily',
    'Pretest', 'DrDict', 'VoiceNote', 'Blobs', 'Glossary'];

  function missingModules() {
    return MODULES.filter((m) => !root[m]);
  }

  async function dropShell() {
    try {
      if (navigator.serviceWorker) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if (root.caches) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch (e) {}
  }

  /* بنرجّع الشل في الكاش قبل الـ reload، عشان مفيش لحظة التطبيق فيها بلا نسخة محفوظة */
  async function prewarm() {
    try {
      if (!navigator.serviceWorker) return;
      const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      await navigator.serviceWorker.ready;
      if (reg.active) reg.active.postMessage('rewarm');
      for (let i = 0; i < 15; i++) {
        const ks = root.caches ? await caches.keys() : [];
        if (ks.length) {
          const c = await caches.open(ks[0]);
          if ((await c.keys()).length > 10) return;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    } catch (e) {}
  }

  async function repair(reason) {
    const key = 'rasikh.repair.' + BUILD;
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, '1');
    } catch (e) {}
    logErr('repair', String(reason || ''), '');
    try { if (root.__rasikhShowBootError) root.__rasikhShowBootError('بصلّح نسخة التطبيق… استنى ثانية وهيفتح لوحده.'); } catch (e) {}
    await dropShell();
    await prewarm();
    location.replace(location.pathname + '?fresh=' + Date.now() + (location.hash || ''));
    return true;
  }

  /* ===== تحديث النسخة: بنسأل عن رقم البناء الحقيقي، مش بنستنى كاش =====
     مهم: مبنمسحش الكاش ولا بنلغي السيرفس وركر هنا. المسح الذاتي كان بيسيب
     التطبيق بلحظة من غير نسخة محفوظة، وده اللي بيطلّع شاشة فاضية. التحديث
     بيمشي بدورة السيرفس وركر الطبيعية: sw.js بيتغير → نسخة جديدة بتتثبت
     بكاش كامل → activate بيمسح القديم → الصفحة بتعمل reload مرة واحدة. */
  let buildCheckedAt = 0;
  async function checkBuild() {
    if (Date.now() - buildCheckedAt < 15000) return;
    buildCheckedAt = Date.now();
    let latest = '';
    try {
      const res = await fetch('build.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res || !res.ok) return;
      const j = await res.json();
      latest = String((j && j.build) || '');
    } catch (e) { return; }
    if (!latest || latest === BUILD) return;
    const run = D.getElementById('runner');
    if (run && !run.hidden) return; /* مش بنقطع جلسة مذاكرة */
    try {
      if (!navigator.serviceWorker) return;
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) { repair('no-sw'); return; }
      await reg.update();
      if (reg.waiting) reg.waiting.postMessage('skip-waiting');
      /* استنى دورة التحديث؛ لو مطلعش سيرفس وركر جديد، يبقى الكاش عالق — نصلّح */
      for (let i = 0; i < 10; i++) {
        if (reg.installing || reg.waiting) return;
        await new Promise((r) => setTimeout(r, 400));
      }
      repair('stale-build');
    } catch (e) {}
  }

  /* لو الكاش اتفضّى والسيرفس وركر لسه مسيطر، التطبيق بيقوله يعيد تعبئته */
  async function ensureShell() {
    try {
      if (!navigator.serviceWorker || !navigator.serviceWorker.ready) return;
      const reg = await navigator.serviceWorker.ready;
      if (!reg || !reg.active) return;
      const keys = root.caches ? await caches.keys() : [];
      if (!keys.length) reg.active.postMessage('rewarm');
    } catch (e) {}
  }

  /* شاشة فشل واضحة — التطبيق عمره ما بيسيب شاشة فاضية */
  function bootFallback(why) {
    try {
      const bar = D.getElementById('appbar');
      if (bar) bar.hidden = false;
      const v = D.getElementById('view');
      if (!v) return;
      v.innerHTML = '<div class="empty" style="padding:26px 8px">' +
        '<div class="glyph">🛠️</div>' +
        '<h3>التطبيق مش قادر يفتح الشاشة</h3>' +
        '<p>حصل خطأ وأنا بجهّز الصفحة. بياناتك مش بتتمس — جرّب «حاول تاني»، ولو ما اشتغلتش ابعتلي كود «في مشكلة».</p>' +
        '<button class="btn primary" id="bootRetry" style="margin-top:6px">حاول تاني</button>' +
        '<p class="xs muted" style="margin-top:12px">بناء ' + BUILD + (why ? ' · ' + esc2(String(why).slice(0, 90)) : '') + '</p>' +
        '</div>';
      const b = D.getElementById('bootRetry');
      if (b) b.onclick = () => { try { location.hash = '#/today'; route(); } catch (e) { location.reload(); } };
    } catch (e) {}
  }

  /* ===== السحب بين التبويبات =====
     في العربي الصفحة بتتقليب من الشمال: السحب لليسار = التبويب اللي بعده.
     الضغط على التبويبات زي ما هو، والسحب بيتجاهل أي حاجة بتتحرك أفقي بنفسها
     (شرايط الكروت، خريطة الأسبوع، المشغّل، الرسم) وأي ورقة أو جلسة مفتوحة. */
  const TABS = ['today', 'subjects', 'practice', 'map', 'stats'];

  function initSwipe() {
    /* كروسل حقيقي: الصفحة بتمشي مع الصباع ١:١، والصفحة الجارة بتظهر من جنبها،
       وسيبه بيروح بالعزم اللي في إيده. مفيش «نطة» من صفحة لصفحة. */
    const RENDER = {
      today: () => root.Screens.today(),
      subjects: () => root.Screens.subjects(),
      practice: () => root.Practice.hub(),
      map: () => root.Screens.map(),
      stats: () => root.Screens.stats()
    };
    let sx = 0, sy = 0, tracking = false, horizontal = false, decided = false;
    let raf = 0, dx = 0, dir = 0, nextIdx = -1, peekOn = false, classic = false;
    let lastX = 0, lastT = 0, vx = 0;

    function horizontalScroller(el) {
      let n = el;
      for (let i = 0; n && i < 7; i++, n = n.parentElement) {
        if (n.nodeType !== 1) break;
        if (n.hasAttribute('data-noswipe')) return true;
        const tag = n.tagName;
        if (tag === 'CANVAS' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'VIDEO' || tag === 'IFRAME' || tag === 'SELECT') return true;
        let st = null;
        try { st = getComputedStyle(n); } catch (e) { st = null; }
        if (st && (st.overflowX === 'auto' || st.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 4) return true;
      }
      return false;
    }

    function blocked() {
      const sr = D.getElementById('sheetRoot');
      if (sr && !sr.hidden) return true;
      const rn = D.getElementById('runner');
      if (rn && !rn.hidden) return true;
      const pr = D.getElementById('printRoot');
      if (pr && !pr.hidden) return true;
      return false;
    }

    function W() { return window.innerWidth || 360; }

    function peekEl() {
      let p = D.getElementById('peek');
      if (!p) {
        p = D.createElement('div');
        p.id = 'peek';
        p.setAttribute('aria-hidden', 'true');
        p.innerHTML = '<div class="view" id="peekView"></div>';
        D.body.appendChild(p);
      }
      return p;
    }

    /* بنرسم الصفحة الجارة في بانل بره الشاشة — مرة واحدة عند بداية السحب.
       بنستعير الـ id #view لحظيًا عشان كل الشاشات بترسم فيه. */
    function renderPeek(name) {
      const p = peekEl();
      const inner = D.getElementById('peekView');
      const live = D.getElementById('view');
      const ab = D.getElementById('appbar');
      const tb = D.getElementById('tabbar');
      if (!inner || !live || !RENDER[name]) return false;
      const top = ab && !ab.hidden ? ab.getBoundingClientRect().bottom : 0;
      p.style.top = Math.max(0, Math.round(top)) + 'px';
      p.style.bottom = Math.round(tb ? Math.max(0, window.innerHeight - tb.getBoundingClientRect().top) : 0) + 'px';
      p.style.display = 'block';
      live.id = 'viewLive';
      inner.id = 'view';
      const rs = window.scrollTo;
      window.scrollTo = function () {};
      try { RENDER[name](); } catch (e) { inner.innerHTML = ''; }
      window.scrollTo = rs;
      inner.id = 'peekView';
      live.id = 'view';
      p.scrollTop = 0;
      return true;
    }

    function paint() {
      raf = 0;
      const v = D.getElementById('view');
      const p = D.getElementById('peek');
      const w = W();
      const d = nextIdx < 0 ? dx * 0.3 : dx;
      if (v) v.style.transform = 'translate3d(' + d + 'px,0,0)';
      if (p && peekOn) p.style.transform = 'translate3d(' + ((dir < 0 ? w : -w) + dx) + 'px,0,0)';
    }

    function cancel() {
      const v = D.getElementById('view');
      const p = D.getElementById('peek');
      const ease = 'transform .17s cubic-bezier(.2,.8,.25,1)';
      if (v) { v.style.transition = ease; v.style.transform = 'translate3d(0,0,0)'; }
      if (p && peekOn) { p.style.transition = ease; p.style.transform = 'translate3d(' + (dir < 0 ? W() : -W()) + 'px,0,0)'; }
      setTimeout(() => {
        if (v) { v.style.transition = ''; v.style.transform = ''; v.style.willChange = ''; }
        if (p) { p.style.display = 'none'; p.style.transition = ''; p.style.transform = ''; }
        peekOn = false;
      }, 190);
    }

    function commit() {
      const v = D.getElementById('view');
      const p = D.getElementById('peek');
      const w = W();
      const dur = Math.abs(vx) > 1.1 ? 170 : 235;
      const ease = 'transform ' + dur + 'ms cubic-bezier(.2,.85,.25,1)';
      if (v) { v.style.transition = ease; v.style.transform = 'translate3d(' + (dir < 0 ? -w : w) + 'px,0,0)'; }
      if (p) { p.style.transition = ease; p.style.transform = 'translate3d(0,0,0)'; }
      setTimeout(() => {
        location.hash = '#/' + TABS[nextIdx];
        try { route(); } catch (e) {}
        if (v) { v.style.transition = 'none'; v.style.transform = 'translate3d(0,0,0)'; }
        if (p) { p.style.display = 'none'; p.style.transition = 'none'; p.style.transform = ''; }
        peekOn = false;
        requestAnimationFrame(() => {
          if (v) { v.style.transition = ''; v.style.transform = ''; v.style.willChange = ''; }
        });
      }, dur + 14);
    }

    function jump() {
      if (nextIdx < 0) return;
      location.hash = '#/' + TABS[nextIdx];
      try { route(); } catch (e) {}
      const v = D.getElementById('view');
      const p = D.getElementById('peek');
      if (v) { v.style.transition = ''; v.style.transform = ''; v.style.willChange = ''; }
      if (p) { p.style.display = 'none'; p.style.transition = ''; p.style.transform = ''; }
      peekOn = false;
    }

    D.addEventListener('touchstart', (e) => {
      tracking = false; horizontal = false; decided = false; dx = 0; vx = 0;
      dir = 0; nextIdx = -1; classic = false;
      if (e.touches.length !== 1) return;
      if (TABS.indexOf(parseHash().name) < 0) return;
      if (blocked() || horizontalScroller(e.target)) return;
      tracking = true;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      lastX = sx; lastT = e.timeStamp || Date.now();
      const v = D.getElementById('view');
      if (v) v.style.willChange = 'transform';
    }, { passive: true });

    D.addEventListener('touchmove', (e) => {
      if (!tracking) return;
      const x = e.touches[0].clientX;
      const ddx = x - sx;
      const ddy = e.touches[0].clientY - sy;
      if (!decided && (Math.abs(ddx) > 7 || Math.abs(ddy) > 7)) {
        decided = true;
        horizontal = Math.abs(ddx) > Math.abs(ddy) * 1.15;
        if (!horizontal) { tracking = false; const v0 = D.getElementById('view'); if (v0) v0.style.willChange = ''; return; }
        /* من فوق الصفحة بس بنعمل كروسل — لو هو نازل في نص الصفحة نرجّح النقلة العادية */
        classic = window.scrollY > 8;
        dir = ddx < 0 ? -1 : 1;
        const i = TABS.indexOf(parseHash().name);
        const n = dir < 0 ? i - 1 : i + 1;
        nextIdx = n >= 0 && n < TABS.length ? n : -1;
        if (!classic && nextIdx >= 0) {
          peekOn = renderPeek(TABS[nextIdx]);
          const p = D.getElementById('peek');
          if (p && peekOn) {
            p.style.transition = 'none';
            p.style.transform = 'translate3d(' + (dir < 0 ? W() : -W()) + 'px,0,0)';
          }
        }
      }
      if (!decided || !horizontal) return;
      const now = e.timeStamp || Date.now();
      const dt = now - lastT;
      if (dt > 0) vx = vx * 0.72 + ((x - lastX) / dt) * 0.28;
      lastX = x; lastT = now;
      const w = W();
      dx = Math.max(-w * 0.96, Math.min(w * 0.96, ddx * 0.98));
      const v = D.getElementById('view');
      if (v) v.style.transition = 'none';
      if (!raf) raf = requestAnimationFrame(paint);
    }, { passive: true });

    D.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      const t = e.changedTouches[0];
      const ddx = t.clientX - sx;
      const ddy = t.clientY - sy;
      const w = W();
      if (!horizontal || Math.abs(ddx) < 12 || Math.abs(ddx) < Math.abs(ddy)) {
        if (decided) cancel(); else { const v = D.getElementById('view'); if (v) v.style.willChange = ''; }
        return;
      }
      if (nextIdx < 0) { cancel(); return; }
      const far = Math.abs(ddx) > w * 0.24;
      const flick = Math.abs(vx) > 0.5 && (vx < 0) === (dir < 0);
      if (classic) { if (far || flick) jump(); else cancel(); return; }
      if (far || flick) commit(); else cancel();
    }, { passive: true });

    D.addEventListener('touchcancel', () => {
      tracking = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (peekOn) cancel();
      else { const v = D.getElementById('view'); if (v) { v.style.transition = ''; v.style.transform = ''; v.style.willChange = ''; } }
    }, { passive: true });
  }

  function init() {
    try { boot(); } catch (e) {
      logErr('init', (e && e.message) || e, 'init');
      const msg = (e && e.message) || String(e);
      if (root.__rasikhShowBootError) root.__rasikhShowBootError('حصل خطأ وأنا بجهّز الصفحة (' + esc2(String(msg).slice(0, 80)) + '). جرّب «حاول تاني».');
      else bootFallback(msg);
    }
  }

  function boot() {
    S.load();
    /* نخلي المتصفح يحتفظ بالبيانات بدل ما يمسحها لو الجهاز ضاق — ونسجّل النتيجة بصدق */
    (async () => {
      try {
        if (!navigator.storage || !navigator.storage.persist) {
          S.get().profile.persist = { ok: false, why: 'المتصفح ده مش بيدعم التخزين الدائم', at: Date.now() };
          S.save();
          return;
        }
        /* لو البيانات المحفوظة مش مقروءة، ممنوع نكتب أي حاجة فوقها */
        if (S.status && S.status().status === 'error') return;
        const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
        const ok = already || await navigator.storage.persist();
        S.get().profile.persist = { ok: !!ok, at: Date.now() };
        S.save();
      } catch (e) {}
    })();
    const st = S.get();
    D.documentElement.setAttribute('data-theme', st.profile.theme || 'dark');
    if (!st.profile.name) st.profile.name = 'علي';

    D.getElementById('backBtn').onclick = () => { if (history.length > 1) history.back(); else location.hash = '#/today'; };
    D.getElementById('streakPill').onclick = () => { location.hash = '#/stats'; };
    D.querySelector('.sheet-scrim').onclick = U.closeSheet;

    window.addEventListener('hashchange', route);
    route();

    /* رقم البناء ظاهر فوق من غير سكرول، والزرار اللي جنبه بيفتح «في مشكلة» من أي شاشة */
    const bp = D.getElementById('buildPill');
    if (bp) { bp.textContent = 'بناء ' + BUILD; bp.onclick = openReport; }
    const rb = D.getElementById('reportBtn');
    if (rb) rb.onclick = openReport;
    const vv = D.getElementById('view');
    if (!vv || !vv.children.length) bootFallback('شاشة فاضية');

    /* نسخة ناقصة = كاش مخلوط. بنصلّح بدل ما الأجزاء الجديدة تفضل مختفية */
    const miss = missingModules();
    if (miss.length) {
      logErr('modules', miss.join(','), 'boot');
      repair('missing:' + miss.slice(0, 3).join(','));
    }
    initSwipe();
    setTimeout(checkBuild, 1200);
    setTimeout(checkBuild, 30000);
    setTimeout(ensureShell, 2500);

    // لو في بيانات محفوظة مش مقروءة، بانر ثابت + شاشة استرجاع
    const diag = S.status ? S.status() : null;
    if (diag && diag.status === 'error') {
      const b = D.createElement('div');
      b.className = 'datawarn';
      b.innerHTML = '<b>في بيانات محفوظة مش مقروءة</b><span>مش هنكتب فوقها ولا هنمسحها.</span><a href="#/recover">افتح الاسترجاع</a>';
      D.body.appendChild(b);
    }

    // first-run check
    if (!st.subjects.length && !st.profile.onboarded) {
      // Screens.today already renders the first-run screen
    }

    /* الإشعارات المحلية: نعيد ضبط المؤقتات كل مرة الصفحة ترجع للواجهة،
       لأن المتصفح بيوقف المؤقتات وهي في الخلفية. */
    try {
      if (root.Notify) {
        root.Notify.arm();
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) { try { root.Notify.arm(); } catch (e) {} }
        });
        window.addEventListener('focus', () => { try { root.Notify.arm(); } catch (e) {} });
        if (navigator.serviceWorker) {
          navigator.serviceWorker.addEventListener('message', (ev) => {
            const d = ev.data || {};
            if (d && d.go) { try { location.hash = d.go; route(); } catch (e) {} }
          });
        }
      }
    } catch (e) {}

    // service worker
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
          try { reg.update(); } catch (e) {}
          reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', () => {
              if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                // a new version is ready: take over and reload once
                if (sessionStorage.getItem('rasikh.reloaded') !== BUILD) {
                  sessionStorage.setItem('rasikh.reloaded', BUILD);
                  nw.postMessage('skip-waiting');
                  setTimeout(() => location.reload(), 400);
                }
              }
            });
          });
        }).catch((e) => console.warn('sw', e));
      });
      let refreshed = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshed) return;
        refreshed = true;
        ensureShell();
      });
    }

    // install prompt
    let deferred = null;
    const bar = D.getElementById('installBar');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferred = e;
      /* مفيش بار عايم فوق المحتوى — البطاقة بقت جوه الصفحة نفسها */
      if (root.App) root.App.deferredInstall = deferred;
      if (/^#\/today/.test(location.hash || '#/today')) { try { root.App.route(); } catch (err) {} }
    });
    D.getElementById('installClose').onclick = () => {
      bar.hidden = true;
      D.body.classList.remove('has-install');
      S.get().profile.installDismissed = true;
      S.save();
    };
    D.getElementById('installBtn').onclick = async () => {
      if (!deferred) { U.toast('من قائمة المتصفح: تثبيت التطبيق'); return; }
      deferred.prompt();
      try { await deferred.userChoice; } catch (e) {}
      bar.hidden = true;
      D.body.classList.remove('has-install');
      deferred = null;
    };

    // keep the day fresh when the app comes back
    document.addEventListener('visibilitychange', () => {
      const run = document.getElementById('runner');
      if (document.hidden || (run && !run.hidden)) return;
      // شاشة الاستيراد بتبني نفسها من حالتها المحفوظة، ومش محتاجة تتعرّض
      // لإعادة رسم وهي بتقرا ملف — الرجوع من شاشة اختيار الملفات كان بيعيد رسمها
      if (parseHash().name === 'import') return;
      route();
      checkBuild();
    });
  }

  root.App = { route, init, parseHash, BUILD, openReport, checkBuild };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
