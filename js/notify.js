/* راسخ — notify.js : إشعارات محلية (مفيش سيرفر ومفيش push)
   اللي بيشتغل فعلًا: إشعارات بتتطلق من الصفحة وهي عايشة (مفتوحة أو في الخلفية قريب)
   + محاولة تحديث في الخلفية (Periodic Sync) على أندرويد لو التطبيق مثبّت.
   اللي مش بيشتغل: إشعار مضمون والتطبيق مقفول تمامًا — مفيش سيرفر يبعت، والمتصفح
   بيوقف مؤقتات الصفحة لما تفضل في الخلفية. بنقول ده للمستخدم بصراحة في الشاشة. */
(function (root) {
  'use strict';
  const S = root.Store, U = root.UI;
  const N = root.Notify = {};
  const META_CACHE = 'rasikh-meta';
  const META_URL = './notify.json';

  function perm() {
    try { return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission; } catch (e) { return 'unsupported'; }
  }
  N.perm = perm;
  N.isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  N.standalone = () => {
    try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; }
  };
  N.supported = () => perm() !== 'unsupported';
  N.on = () => N.supported() && perm() === 'granted' && !!S.get().profile.notifyOn;

  N.state = function () {
    const st = S.get();
    return {
      perm: perm(),
      on: N.on(),
      ios: N.isIOS(),
      standalone: N.standalone(),
      periodic: !!(navigator.serviceWorker && 'periodicSync' in navigator.serviceWorker),
      at: st.profile.notifyAt || '20:00'
    };
  };

  async function reg() { try { return await navigator.serviceWorker.ready; } catch (e) { return null; } }

  N.show = async function (title, body, tag, hash) {
    if (!N.on()) return false;
    const r = await reg();
    if (!r) return false;
    try {
      await r.showNotification(title, {
        body: body,
        tag: tag || 'rasikh',
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
        dir: 'rtl',
        lang: 'ar',
        data: { url: hash || '#/today' }
      });
      return true;
    } catch (e) { return false; }
  };

  N.test = function () {
    return N.show('راسخ', 'الإشعارات شغالة ✓ هذكّرك بالمراجعة اللي مستحقة وبالامتحانات.', 'test', '#/today');
  };

  /* ---------- التفعيل ---------- */
  N.ask = async function () {
    const st = S.get();
    st.profile.notifyAsked = true;
    if (!N.supported()) { S.save(); return 'unsupported'; }
    let r = perm();
    if (r === 'default') {
      try { r = await Notification.requestPermission(); } catch (e) { r = 'denied'; }
    }
    if (r === 'granted') {
      st.profile.notifyOn = true;
      S.save();
      N.arm();
      N.test();
    } else {
      S.save();
    }
    return r;
  };

  N.toggle = async function (v) {
    const st = S.get();
    if (!v) { st.profile.notifyOn = false; S.save(); N.disarm(); return false; }
    if (!N.supported()) return false;
    if (perm() === 'granted') { st.profile.notifyOn = true; S.save(); N.arm(); return true; }
    const r = await N.ask();
    return r === 'granted';
  };

  /* ---------- اللي التطبيق عارفه ---------- */
  function dueCount() {
    const st = S.get();
    const now = Date.now();
    const srs = root.SRS || root.SR;
    if (!srs || !srs.isDue) return 0;
    try {
      return st.cards.filter((c) => !c.suspended && (srs.isDue(c, now) || srs.isNew(c))).length;
    } catch (e) { return 0; }
  }
  N.dueCount = dueCount;

  function nextExam() {
    const st = S.get();
    const now = Date.now();
    return st.subjects.filter((s) => s.examAt && s.examAt > now).sort((a, b) => a.examAt - b.examAt)[0] || null;
  }

  /* ---------- الجدولة ---------- */
  let timers = [];
  const CAP = 12 * 3600000; /* أبعد من كده المتصفح بيوقف المؤقت وهو في الخلفية */

  function disarmAll() { timers.forEach((t) => clearTimeout(t)); timers = []; }

  function add(ms, fn) {
    if (!(ms > 0) || ms > CAP) return;
    timers.push(setTimeout(() => { try { fn(); } catch (e) {} }, ms));
  }

  N.disarm = function () { disarmAll(); };

  N.arm = function () {
    disarmAll();
    if (!N.on()) return;
    const st = S.get();
    const now = Date.now();

    /* تذكير المذاكرة اليومي في الوقت اللي اختاره */
    const parts = String(st.profile.notifyAt || '20:00').split(':');
    const at = new Date();
    at.setHours(parseInt(parts[0], 10) || 20, parseInt(parts[1], 10) || 0, 0, 0);
    let t = at.getTime();
    if (t <= now + 60000) t += 86400000;
    const due = dueCount();
    if (due > 0) {
      add(t - now, () => N.show('راسخ', 'عندك ' + due + ' بطاقة مستحقة النهاردة. عشر دقايق وخلاص.', 'daily', '#/practice'));
    }

    /* عدّاد الامتحان: قبل يوم وقبل ٣ ساعات */
    st.subjects.forEach((s) => {
      if (!s.examAt) return;
      [[24 * 3600000, 'فاضل يوم على امتحان ' + s.name + '.'],
       [3 * 3600000, 'فاضل ٣ ساعات على امتحان ' + s.name + '. راجع أقل حاجة تنجح.']].forEach((x) => {
        const d = s.examAt - x[0] - now;
        if (d > 0 && d < CAP) {
          add(d, () => N.show('امتحان ' + s.name, x[1], 'exam-' + s.id, '#/subject/' + s.id));
        }
      });
    });

    N.syncMeta();
    N.periodic();
  };

  /* ---------- ملخص للـ service worker (بيقراه في التحديث اللي في الخلفية) ---------- */
  N.syncMeta = async function () {
    try {
      const c = await caches.open(META_CACHE);
      const ex = nextExam();
      const st = S.get();
      const body = JSON.stringify({
        on: N.on(),
        due: dueCount(),
        exam: ex ? { name: ex.name, at: ex.examAt } : null,
        at: st.profile.notifyAt || '20:00',
        updated: Date.now()
      });
      await c.put(META_URL, new Response(body, { headers: { 'Content-Type': 'application/json' } }));
    } catch (e) {}
  };

  /* ---------- محاولة تحديث في الخلفية (أندرويد، تطبيق مثبّت) ---------- */
  N.periodic = async function () {
    try {
      if (!('periodicSync' in navigator.serviceWorker)) return false;
      const r = await reg();
      if (!r || !r.periodicSync) return false;
      try {
        const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
        if (st && st.state === 'denied') return false;
      } catch (e) {}
      await r.periodicSync.register('rasikh-daily', { minInterval: 12 * 3600000 });
      return true;
    } catch (e) { return false; }
  };

  /* ---------- واجهة ---------- */
  N.label = function () {
    const s = N.state();
    if (!s.perm || s.perm === 'unsupported') return 'مش مدعومة على المتصفح ده';
    if (s.perm === 'denied') return 'مقفولة من إعدادات المتصفح';
    if (s.ios && !s.standalone) return 'محتاجة تضيف التطبيق للشاشة';
    if (s.on) return 'مفعّلة · ' + s.at;
    return 'مقفولة';
  };

  N.sheet = function () {
    const s = N.state();
    const iosBlocked = s.ios && !s.standalone;
    let h = '<h2>إشعارات</h2>';
    h += '<p class="sub">راسخ يبعتلك إشعار محلي من جهازك — مفيش سيرفر ومفيش حساب. الإشعارات دي بتذكّرك بالمراجعة المستحقة، خطة النهاردة، وقرب الامتحان.</p>';

    if (!s.perm || s.perm === 'unsupported') {
      h += '<p class="sub" style="color:var(--rose)">المتصفح اللي فاتح بيه التطبيق مش بيدعم الإشعارات. جرّب كروم على أندرويد، أو ضيف التطبيق للشاشة الرئيسية على الآيفون (iOS 16.4 أو أحدث).</p>';
    } else if (iosBlocked) {
      h += '<p class="sub" style="color:var(--gold)">انت على آيفون/سفاري. عشان الإشعارات تشتغل لازم تضيف راسخ للشاشة الرئيسية الأول: زرار المشاركة ← «إضافة إلى الشاشة الرئيسية»، وبعدها افتحه من الأيقونة وفعّل الإشعارات من هنا. من غير كده مش هتشتغل خالص.</p>';
    } else if (s.perm === 'denied') {
      h += '<p class="sub" style="color:var(--rose)">انت قافل الإشعارات للموقع من إعدادات المتصفح. افتح إعدادات الموقع (الأيقونة جنب العنوان) ← الإشعارات ← اسمح، وبعدها ارجع هنا.</p>';
    }

    h += '<div class="row between" style="margin:12px 0 6px"><span class="small">التذكير اليومي</span><b class="small">' + (s.on ? 'مفعّل' : 'مقفول') + '</b></div>';
    h += '<div class="chips" id="ntAt" style="margin-bottom:12px">' +
      ['18:00', '20:00', '21:00', '22:00'].map((x) => '<button class="chip ' + (s.at === x ? 'on' : '') + '" data-at="' + x + '">' + (x === '18:00' ? '٦ م' : x === '20:00' ? '٨ م' : x === '21:00' ? '٩ م' : '١٠ م') + '</button>').join('') +
      '</div>';

    if (s.perm === 'granted') {
      h += '<button class="btn ' + (s.on ? 'ghost' : 'primary') + ' block" data-x="t">' + (s.on ? 'اقفل الإشعارات' : 'شغّل الإشعارات') + '</button>';
      if (s.on) h += '<button class="btn ghost block sm" style="margin-top:8px" data-x="test">جرّب إشعار دلوقتي</button>';
    } else if (s.perm === 'default' && !iosBlocked) {
      h += '<button class="btn primary block" data-x="t">فعّل الإشعارات</button>';
    }

    h += '<div class="card tight" style="margin-top:12px;border-color:rgba(255,200,97,.35);background:rgba(255,200,97,.06)">' +
      '<b class="small">الحقيقة كاملة عن الموثوقية</b>' +
      '<div class="xs muted" style="margin-top:6px;line-height:1.8">' +
      '• الإشعار بيطلع من التطبيق نفسه. طول ما التطبيق مفتوح أو لسه في الخلفية، التذكير بيوصل في وقته.<br>' +
      '• لو قافل التطبيق تمامًا، المتصفح بيوقف مؤقتاته — فمفيش ضمان إن التذكير يوصل. مفيش سيرفر يبعت نيابة عنك.<br>' +
      '• على أندرويد وانت مثبّت التطبيق، التطبيق بيحاول «تحديث في الخلفية» مرة كل ١٢ ساعة تقريبًا — المتصفح هو اللي بيقرر امتى، وممكن يتأخر أو ميحصلش.<br>' +
      '• للامتحانات: الإشعار مش بديل. حطّ المنبه كمان.' +
      '</div></div>';

    U.sheet(h, { after: (b) => {
      b.querySelectorAll('[data-at]').forEach((x) => (x.onclick = () => {
        S.get().profile.notifyAt = x.dataset.at;
        S.save();
        N.arm();
        U.closeSheet();
        N.sheet();
      }));
      const t = b.querySelector('[data-x="t"]');
      if (t) t.onclick = async () => {
        const s2 = N.state();
        const ok = s2.on ? (await N.toggle(false), false) : await N.toggle(true);
        U.closeSheet();
        U.toast(ok ? 'الإشعارات اتفعّلت' : (s2.on ? 'الإشعارات اتقفلت' : 'مش قادر أفعّلها — شوف الرسالة اللي فوق'));
        N.sheet();
      };
      const te = b.querySelector('[data-x="test"]');
      if (te) te.onclick = async () => {
        const ok = await N.test();
        U.toast(ok ? 'بعته — شوف شريط الإشعارات' : 'مش قادر أبعت إشعار دلوقتي');
      };
    } });
  };

  root.Notify = N;
})(typeof window !== 'undefined' ? window : globalThis);
