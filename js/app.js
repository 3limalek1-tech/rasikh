/* راسخ — app.js : التوجيه والتشغيل */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI;

  const BUILD = '39';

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
    setChrome(name, title, sub, !['today', 'subjects', 'map', 'stats', 'practice'].includes(name));

    try {
      switch (name) {
        case 'subjects': root.Screens.subjects(); break;
        case 'subject': root.Screens.subject(parts[1], parts[2]); break;
        case 'import': root.Screens.import(parts[1], params); break;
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

  function init() {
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

    // service worker
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').then((reg) => {
          reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', () => {
              if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                // a new version is ready: take over and reload once
                if (!sessionStorage.getItem('rasikh.reloaded')) {
                  sessionStorage.setItem('rasikh.reloaded', '1');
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
      if (document.hidden || document.getElementById('runner')) return;
      // شاشة الاستيراد بتبني نفسها من حالتها المحفوظة، ومش محتاجة تتعرّض
      // لإعادة رسم وهي بتقرا ملف — الرجوع من شاشة اختيار الملفات كان بيعيد رسمها
      if (parseHash().name === 'import') return;
      route();
    });
  }

  root.App = { route, init, parseHash, BUILD };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
