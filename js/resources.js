/* راسخ — resources.js : تحليل المادة على الجهاز + مصادر شرح متنوعة
   قاعدة صارمة: كل التحليل بيحصل على الجهاز. مفيش fetch ولا أي طلب شبكة من هنا.
   الروابط دي مجرد لينكات بتتفتح لما علي يدوس عليها بنفسه. */
(function (root) {
  'use strict';
  const S = root.Store, U = root.UI;
  const R = root.Resources = {};
  const esc = (s) => U.esc(s);

  /* ---------- كلمات مش مواضيع ---------- */
  const STOP = new Set(('the and for with that this from have has are was were will can not but you your they their our its his her she him who what when where which how all any each more most some such only also into than then them there these those been being does did doing done over under about after before again further once here both few other own same so too very just one two three use used using find given show prove value values number numbers example examples problem problems chapter section figure table page note notes lecture lec week part step solution answer question'.split(/\s+/)));
  const STOP_AR = new Set('في من على عن الى إلى ان أن إن كان كانت يكون تكون هذا هذه ذلك تلك التي الذي الذين ما ماذا متى كيف لماذا هو هي هم نحن انت أنت مع بدون بين حتى كل بعض غير لكن ثم قد لقد ولا وما وهو وهي أيضا أيضاً جدا جداً اكثر أكثر اقل أقل يمكن لازم يجب عند عندما بعد قبل فوق تحت خلال حول مثل نفس اي أي به بها له لها فيه فيها منه منها عليه عليها كلمة كلمات مثال أمثلة تمرين تمارين مسألة مسائل حل الحل شرح ملزمة محاضرة محاضرات الفصل الباب صفحة'.split(/\s+/));

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[^a-z0-9\u0600-\u06FF\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function words(t) { return norm(t).split(' ').filter(Boolean); }
  function clean(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }

  /* ---------- تصنيف المادة ---------- */
  const TRACKS = [
    { id: 'math', ar: 'رياضيات', kw: ['calculus', 'derivative', 'integral', 'limit', 'limits', 'function', 'matrix', 'matrices', 'algebra', 'geometry', 'vector', 'vectors', 'series', 'diff', 'integ', 'تفاضل', 'تكامل', 'نهاي', 'مشتق', 'مصفوف', 'جبر', 'هندسة', 'دالة', 'دوال', 'متجه', 'متجهات', 'رياضيات', 'رياضة'] },
    { id: 'physics', ar: 'فيزياء', kw: ['physics', 'mechanics', 'motion', 'force', 'energy', 'momentum', 'electricity', 'magnetic', 'magnetism', 'optics', 'wave', 'waves', 'thermo', 'newton', 'فيزياء', 'ميكانيكا', 'حركة', 'قوة', 'طاقة', 'كهرباء', 'مغناطيس', 'بصريات', 'موجات', 'حرارة', 'نيوتن'] },
    { id: 'electronics', ar: 'إلكترونيات', kw: ['electronic', 'electronics', 'circuit', 'circuits', 'diode', 'transistor', 'op-amp', 'opamp', 'resistor', 'capacitor', 'inductor', 'logic', 'digital', 'signal', 'amplifier', 'إلكترون', 'إلكترونيات', 'دائرة', 'دوائر', 'دايود', 'ترانزستور', 'مقاومة', 'مكثف', 'ملف', 'منطق', 'رقمي', 'إشارة', 'مكبر'] },
    { id: 'programming', ar: 'برمجة', kw: ['programming', 'code', 'coding', 'python', 'java', 'javascript', 'c++', 'cpp', 'loop', 'loops', 'array', 'arrays', 'function', 'functions', 'pointer', 'recursion', 'class', 'object', 'algorithm', 'sort', 'برمجة', 'برنامج', 'كود', 'بايثون', 'جافا', 'لوب', 'مصفوفة', 'دالة', 'مؤشر', 'خوارزمية', 'ترتيب'] },
    { id: 'english', ar: 'إنجليزي', kw: ['english', 'grammar', 'vocabulary', 'tense', 'tenses', 'essay', 'writing', 'reading', 'listening', 'speaking', 'verb', 'noun', 'preposition', 'انجليزي', 'إنجليزي', 'قواعد', 'كلمات', 'مفردات', 'زمن', 'أزمنة', 'مقال', 'كتابة', 'قراءة', 'استماع', 'تحدث', 'فعل', 'اسم', 'حرف جر'] },
    { id: 'chemistry', ar: 'كيمياء', kw: ['chemistry', 'chemical', 'reaction', 'reactions', 'organic', 'mole', 'moles', 'acid', 'base', 'atom', 'bond', 'كيمياء', 'كيميائي', 'تفاعل', 'عضوية', 'مول', 'حمض', 'قاعدة', 'ذرة', 'رابطة'] },
    { id: 'drawing', ar: 'رسم هندسي', kw: ['drawing', 'autocad', 'projection', 'isometric', 'descriptive', 'رسم', 'هندسة وصفية', 'مساقط', 'اوتوكاد', 'أوتوكاد'] },
    { id: 'statics', ar: 'ميكانيكا', kw: ['statics', 'dynamics', 'equilibrium', 'truss', 'friction', 'استاتيكا', 'ديناميكا', 'توازن', 'احتكاك', 'جسور'] }
  ];

  function detect(sub, srcs, cards, files) {
    const bag = [String((sub && sub.name) || '')]
      .concat(srcs.map((s) => String(s.title || '')))
      .concat(cards.slice(0, 200).map((c) => String(c.term || '') + ' ' + String(c.heading || '')))
      .concat(files.map((f) => String(f.name || '')))
      .join(' ').toLowerCase();
    let best = null, bestN = 0;
    TRACKS.forEach((t) => {
      let n = 0;
      t.kw.forEach((k) => { if (bag.indexOf(k) >= 0) n++; });
      if (n > bestN) { bestN = n; best = t; }
    });
    return bestN ? best : null;
  }

  /* ---------- المواضيع ---------- */
  R.analyze = function (subjectId) {
    const st = S.get();
    const sub = S.getSubject(subjectId);
    const cards = st.cards.filter((c) => c.subjectId === subjectId && !c.suspended);
    const srcs = st.sources.filter((s) => s.subjectId === subjectId);
    const files = (sub && sub.files) || [];
    const score = Object.create(null);
    const add = (t, w) => {
      const c = clean(t);
      if (!c || c.length < 3 || c.length > 40) return;
      const n = norm(c);
      if (!n || n.length < 3 || STOP.has(n) || STOP_AR.has(n)) return;
      if (/^\d+$/.test(n)) return;
      score[n] = (score[n] || 0) + w;
    };

    cards.forEach((c) => {
      add(c.term, 6);
      add(c.heading, 3);
      words(String(c.q || '').slice(0, 400)).forEach((w) => { if (w.length > 3) add(w, 1); });
    });
    srcs.forEach((s) => {
      add(String(s.title || '').replace(/\.\w+$/, ''), 4);
      words(String(s.text || '').slice(0, 20000)).forEach((w) => { if (w.length > 3) add(w, 1); });
    });
    files.forEach((f) => add(String(f.name || '').replace(/\.\w+$/, ''), 3));

    const topics = Object.keys(score).map((k) => ({ t: k, n: score[k] }))
      .sort((a, b) => b.n - a.n).slice(0, 10);

    return {
      topics: topics,
      track: detect(sub, srcs, cards, files),
      counts: { cards: cards.length, lectures: srcs.length, files: files.length, words: srcs.reduce((a, s) => a + (s.words || 0), 0) },
      empty: !topics.length
    };
  };

  /* ---------- المصادر المتحققة ----------
     كل واحد من دول اتفتح واتأكدت إنه موجود بالفعل (اسم القناة/الموقع مطابق). */
  const SRC = {
    math: [
      { name: 'Professor Leonard', url: 'https://www.youtube.com/@ProfessorLeonard', lang: 'en', why: 'كورسات Calculus كاملة على السبورة، أبطأ وأوضح من أي حد' },
      { name: '3Blue1Brown', url: 'https://www.youtube.com/@3blue1brown', lang: 'en', why: 'حدس بصري للتفاضل والتكامل والمتجهات' },
      { name: "Paul's Online Math Notes", url: 'https://tutorial.math.lamar.edu/', lang: 'en', why: 'ملخصات وأمثلة محلولة لكل درس — أحسن حاجة قبل الامتحان' },
      { name: 'Aderdour Mustapha — أضرضور مصطفى', url: 'https://www.youtube.com/@AdrdourMustapha', lang: 'ar', why: 'شرح رياضيات الجامعة بالعربي خطوة بخطوة' }
    ],
    physics: [
      { name: 'Michel van Biezen', url: 'https://www.youtube.com/@MichelvanBiezen', lang: 'en', why: 'مسائل فيزياء محلولة واحدة واحدة، من الميكانيكا للكهرباء' },
      { name: 'HyperPhysics', url: 'https://hyperphysics.phy-astr.gsu.edu/hbase/hframe.html', lang: 'en', why: 'خرايط مفاهيم مختصرة لكل موضوع فيزياء' },
      { name: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu/', lang: 'en', why: 'محاضرات وملازم الجامعة الأصلية مجانًا' },
      { name: 'شبكة الفيزياء التعليمية', url: 'https://www.hazemsakeek.net/', lang: 'ar', why: 'شرح فيزياء بالعربي وأسئلة محلولة' }
    ],
    electronics: [
      { name: 'Neso Academy', url: 'https://www.youtube.com/@nesoacademy', lang: 'en', why: 'إلكترونيات ومنطق رقمي بالترتيب اللي بيتدرس بيه فعلاً' },
      { name: 'All About Circuits', url: 'https://www.allaboutcircuits.com/', lang: 'en', why: 'شرح دوائر ومراجع مكتوبة لكل عنصر' },
      { name: 'Eletorial', url: 'https://www.eletorial.com/', lang: 'ar', why: 'منصة عربية لهندسة الكهرباء والإلكترونيات' }
    ],
    programming: [
      { name: 'Elzero Web School — أسامة الزيرو', url: 'https://www.youtube.com/@ElzeroWebSchool', lang: 'ar', why: 'أشهر شرح برمجة بالعربي، من الصفر وبتمارين' },
      { name: 'freeCodeCamp', url: 'https://www.freecodecamp.org/', lang: 'en', why: 'كورسات برمجة مجانية بشهادة وتمارين في المتصفح' },
      { name: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu/', lang: 'en', why: 'أساسيات علوم الحاسب من الجامعة نفسها' }
    ],
    english: [
      { name: 'zAmericanEnglish — إبراهيم عادل', url: 'https://www.youtube.com/@ZAmericanEnglish', lang: 'ar', why: 'تعلم إنجليزي بالعربي من الصفر للمحادثة' },
      { name: 'BBC Learning English', url: 'https://www.bbc.co.uk/learningenglish', lang: 'en', why: 'دروس قصيرة وقواعد ونطق من بي بي سي' },
      { name: 'Khan Academy', url: 'https://www.khanacademy.org/', lang: 'en', why: 'شرح إنجليزي بسيط بأمثلة وصوت' }
    ],
    chemistry: [
      { name: 'Khan Academy', url: 'https://www.khanacademy.org/', lang: 'en', why: 'كيمياء عامة وعضوية بشرح مبسط' },
      { name: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu/', lang: 'en', why: 'محاضرات كيمياء الجامعة كاملة' }
    ],
    drawing: [
      { name: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu/', lang: 'en', why: 'أساسيات الرسم الهندسي والمساقط' }
    ],
    statics: [
      { name: 'Michel van Biezen', url: 'https://www.youtube.com/@MichelvanBiezen', lang: 'en', why: 'مسائل استاتيكا وديناميكا محلولة' },
      { name: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu/', lang: 'en', why: 'ميكانيكا الجسيمات والأجسام الصلبة' }
    ]
  };

  const GENERAL = [
    { name: 'Khan Academy', url: 'https://www.khanacademy.org/', lang: 'en', why: 'شرح مبسط لكل المواد الأساسية' },
    { name: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu/', lang: 'en', why: 'محاضرات جامعية مجانية' },
    { name: 'ويكيبيديا العربية', url: 'https://ar.wikipedia.org/', lang: 'ar', why: 'تعريف سريع بأي مصطلح' }
  ];

  R.curated = function (trackId) {
    const own = SRC[trackId] || [];
    const seen = {};
    return own.concat(GENERAL).filter((x) => {
      if (seen[x.url]) return false;
      seen[x.url] = 1;
      return true;
    });
  };

  /* ---------- لينكات البحث (بتتفتح بس لما يدوس) ---------- */
  const enc = encodeURIComponent;
  function yt(q) { return 'https://www.youtube.com/results?search_query=' + enc(q); }
  function gg(q) { return 'https://www.google.com/search?q=' + enc(q); }
  function wk(q, lang) { return 'https://' + lang + '.wikipedia.org/w/index.php?search=' + enc(q); }

  function link(href, label) {
    return '<a class="chip" href="' + href + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
  }

  /* ---------- الشاشة ---------- */
  R.tab = function (subjectId) {
    const a = R.analyze(subjectId);
    const sub = S.getSubject(subjectId);
    let h = '';

    h += '<section class="card hero">' +
      '<div class="kicker">مصادر الشرح</div>' +
      '<h2 style="font-size:20px;margin-top:3px">' + (a.empty ? 'محتاج محتوى الأول' : 'المواضيع اللي في ' + esc((sub && sub.name) || 'المادة')) + '</h2>' +
      '<p class="small muted" style="margin-top:6px">' + (a.empty
        ? 'لسه مفيش محاضرات أو بطاقات في المادة دي. ضيف محاضرة أو ملف، وأنا هطلع منها المواضيع وأجيبلك مصادر شرح ليها.'
        : 'قرأت ' + a.counts.lectures + ' محاضرة و' + a.counts.cards + ' بطاقة و' + a.counts.files + ' ملف في المادة، وطلعت منها المواضيع دي.') + '</p>' +
      '<p class="xs muted" style="margin-top:8px">كل التحليل بيحصل على جهازك. مفيش أي كلمة من محاضراتك بتطلع لأي خدمة — الروابط دي بتفتح بس لما تدوس عليها بنفسك.</p>' +
      (a.track ? '<div class="chips" style="margin-top:10px"><span class="badge">' + esc(a.track.ar) + '</span></div>' : '') +
      '</section>';

    if (a.topics.length) {
      h += '<h3 style="font-size:16px;margin:2px 2px 0">المواضيع (' + a.topics.length + ')</h3>' +
        '<p class="xs muted" style="margin:0 2px 6px">دوس على أي بحث يفتحلك نتايج جاهزة — عربي وإنجليزي.</p>';
      h += a.topics.map((t) => {
        const qa = t.t + ' شرح';
        const qe = t.t + ' explained';
        return '<section class="card tight">' +
          '<div class="row between"><b style="font-size:15px">' + esc(t.t) + '</b>' +
            '<span class="xs muted">' + t.n + ' مرة في محتواك</span></div>' +
          '<div class="chips" style="margin-top:9px">' + link(yt(qa), '▶️ يوتيوب عربي') + link(gg(qa), '🔎 جوجل عربي') + link(wk(t.t, 'ar'), '📖 ويكيبيديا') + '</div>' +
          '<div class="chips" style="margin-top:6px">' + link(yt(qe), '▶️ YouTube') + link(gg(qe), '🔎 Google') + link(wk(t.t, 'en'), '📖 Wikipedia') + '</div>' +
          '</section>';
      }).join('');
    }

    const list = R.curated(a.track && a.track.id);
    h += '<h3 style="font-size:16px;margin:6px 2px 0">قنوات ومواقع للمادة</h3>' +
      '<p class="xs muted" style="margin:0 2px 6px">كلها متأكد منها وموجودة فعلاً. اللي بالعربي متعلم «عربي».</p>' +
      '<div class="list">' + list.map((x) =>
        '<a class="lrow" href="' + x.url + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="ico">' + (x.lang === 'ar' ? '🇪🇬' : '🌍') + '</span>' +
        '<span class="t"><b>' + esc(x.name) + '</b><span>' + esc(x.why) + '</span></span>' +
        '<span class="end">' + (x.lang === 'ar' ? 'عربي' : 'EN') + '</span></a>').join('') + '</div>';

    h += '<p class="xs muted" style="text-align:center;margin:12px 0 4px;line-height:1.7">' +
      'المصادر دي مقترحات مش جزء من محتواك. التطبيق مش بيحمّل ولا بيقرا الصفحات دي — بيفتحها في المتصفح أو يوتيوب عندك.</p>';

    return h;
  };

  root.Resources = R;
})(typeof window !== 'undefined' ? window : globalThis);
