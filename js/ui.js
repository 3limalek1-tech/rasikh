/* راسخ — ui.js : أدوات الواجهة */
(function (root) {
  'use strict';
  const D = document;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, el) => (el || D).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || D).querySelectorAll(sel));

  const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const AR_DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

  function arDate(ts, withDay) {
    const d = new Date(ts);
    const s = d.getDate() + ' ' + AR_MONTHS[d.getMonth()];
    return withDay ? AR_DAYS[d.getDay()] + '، ' + s : s;
  }
  function arDateTime(ts) {
    const d = new Date(ts);
    return arDate(ts, true) + ' — ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function clock(ts) {
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return 'سهران لسه؟';
    if (h < 12) return 'صباح الخير';
    if (h < 17) return 'نهارك سعيد';
    if (h < 21) return 'مساء الخير';
    return 'مساء الخير';
  }
  function untilText(ts) {
    const ms = ts - Date.now();
    if (ms <= 0) return 'فات';
    const h = Math.floor(ms / 3600000);
    if (h < 1) return 'أقل من ساعة';
    if (h < 24) return arCount(h, 'ساعة واحدة', 'ساعتين', 'ساعات', 'ساعة');
    const d = Math.round(h / 24);
    if (d === 1) return 'بكرة';
    if (d < 30) return arCount(d, 'يوم واحد', 'يومين', 'أيام', 'يوم');
    return arCount(Math.round(d / 30), 'شهر واحد', 'شهرين', 'شهور', 'شهر');
  }
  const nf = (n) => new Intl.NumberFormat('en-US').format(n);
  function mins(m) {
    if (!m) return '0';
    if (m < 60) return Math.round(m) + ' د';
    const h = Math.floor(m / 60), r = Math.round(m % 60);
    return h + ' س' + (r ? ' ' + r + ' د' : '');
  }

  function toast(msg, ms) {
    const t = D.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('show'), ms || 2200);
  }

  function haptic(pattern) {
    try {
      if (!root.Store || !root.Store.get().profile.haptics) return;
      if (navigator.vibrate) navigator.vibrate(pattern || 12);
    } catch (e) {}
  }

  /* ---- sheet ---- */
  function sheet(html, opts) {
    const rootEl = D.getElementById('sheetRoot');
    const body = D.getElementById('sheetBody');
    body.innerHTML = html;
    rootEl.hidden = false;
    D.body.style.overflow = 'hidden';
    if (opts && opts.after) opts.after(body);
    return body;
  }
  function closeSheet() {
    const rootEl = D.getElementById('sheetRoot');
    rootEl.hidden = true;
    D.getElementById('sheetBody').innerHTML = '';
    D.body.style.overflow = '';
  }

  /* ---- svg bits ---- */
  function ring(pct, size, stroke, inner) {
    const s = size || 76;
    const r = (s - (stroke || 7)) / 2;
    const c = 2 * Math.PI * r;
    const v = Math.max(0, Math.min(1, pct));
    return '<div class="ring" style="width:' + s + 'px;height:' + s + 'px">' +
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '">' +
      '<defs><linearGradient id="rg' + s + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cff"/><stop offset="1" stop-color="#25e0c8"/></linearGradient></defs>' +
      '<circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="' + (stroke || 7) + '"/>' +
      '<circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" fill="none" stroke="url(#rg' + s + ')" stroke-width="' + (stroke || 7) + '" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - v)) + '" style="transition:stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)"/>' +
      '</svg><div class="ring-c">' + (inner || '') + '</div></div>';
  }

  function sparkline(values, opts) {
    const w = 100, h = (opts && opts.h) || 34;
    const max = Math.max.apply(null, values.concat([0.001]));
    const min = Math.min.apply(null, values);
    const pts = values.map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * w;
      const y = h - ((v - min) / Math.max(0.001, max - min)) * (h - 4) - 2;
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    const id = 'sp' + Math.random().toString(36).slice(2, 7);
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#25e0c8" stop-opacity=".45"/><stop offset="1" stop-color="#25e0c8" stop-opacity="0"/></linearGradient></defs>' +
      '<polyline points="' + pts + '" fill="none" stroke="#25e0c8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
      '<polygon points="0,' + h + ' ' + pts + ' ' + w + ',' + h + '" fill="url(#' + id + ')"/></svg>';
  }

  function heatmap(weeks) {
    const series = root.Store.heatSeries(weeks || 12);
    const max = Math.max.apply(null, series.map((d) => d.score).concat([1]));
    let html = '<div class="heat">';
    series.forEach((d) => {
      const lvl = d.score === 0 ? 0 : d.score < max * 0.25 ? 1 : d.score < max * 0.5 ? 2 : d.score < max * 0.8 ? 3 : 4;
      const isToday = d.key === root.Store.dayKey();
      html += '<i class="l' + lvl + (isToday ? ' today' : '') + '" title="' + d.key + ' — ' + (d.d ? d.d.cards : 0) + ' بطاقة"></i>';
    });
    html += '</div>';
    return html;
  }

  /* ---- speech ---- */
  let voice = null;
  function pickVoice() {
    if (!('speechSynthesis' in root)) return null;
    const vs = speechSynthesis.getVoices();
    if (!vs.length) return null;
    voice = vs.find((v) => /ar[-_]EG/i.test(v.lang)) || vs.find((v) => /^ar/i.test(v.lang)) || null;
    return voice;
  }
  function speak(text, onEnd) {
    if (!('speechSynthesis' in root)) { if (onEnd) onEnd(); return false; }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text || '').replace(/⬜+/g, ' فراغ '));
      const v = voice || pickVoice();
      if (v) u.voice = v;
      u.lang = (v && v.lang) || 'ar-EG';
      u.rate = 0.95;
      u.pitch = 1;
      if (onEnd) u.onend = onEnd;
      speechSynthesis.speak(u);
      return true;
    } catch (e) { if (onEnd) onEnd(); return false; }
  }
  function stopSpeak() { try { speechSynthesis.cancel(); } catch (e) {} }

  /* ---- misc ---- */
  function confetti() {
    const c = D.createElement('canvas');
    c.className = 'confetti';
    c.width = innerWidth * devicePixelRatio;
    c.height = innerHeight * devicePixelRatio;
    D.body.appendChild(c);
    const ctx = c.getContext('2d');
    const cols = ['#8b5cff', '#25e0c8', '#ffc861', '#ff6b8b'];
    const parts = Array.from({ length: 70 }, () => ({
      x: c.width / 2, y: c.height * 0.35,
      vx: (Math.random() - 0.5) * 9 * devicePixelRatio,
      vy: (Math.random() - 0.9) * 11 * devicePixelRatio,
      r: (Math.random() * 3 + 2) * devicePixelRatio,
      c: cols[(Math.random() * cols.length) | 0], a: 1
    }));
    let t0 = performance.now();
    (function frame(t) {
      const dt = 1;
      ctx.clearRect(0, 0, c.width, c.height);
      parts.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.28 * devicePixelRatio; p.a -= 0.012;
        ctx.globalAlpha = Math.max(0, p.a);
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      });
      if (t - t0 < 1400) requestAnimationFrame(frame);
      else c.remove();
    })(t0);
  }

  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
    sound: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M16 9a4 4 0 010 6"/><path d="M19 6a8 8 0 010 12"/>',
    mute: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M17 9l4 6M21 9l-4 6"/>',
    flag: '<path d="M5 3v18"/><path d="M5 4h11l-2 4 2 4H5"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/>',
    map: '<circle cx="6" cy="7" r="2"/><circle cx="18" cy="6" r="1.6"/><circle cx="12" cy="13" r="2.4"/><circle cx="7" cy="18" r="1.6"/>',
    fire: '<path d="M12 2c1.5 4 5 5.5 5 9.5A5 5 0 017 11.5C7 9 8.2 7.6 9.3 6.2 10 5.3 10.6 4.4 11 3c.3.9.6 1.6 1 2.2"/>',
    download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/>',
    upload: '<path d="M12 21V9"/><path d="M7 14l5-5 5 5"/><path d="M4 3h16"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>'
  };
  function icon(name, size, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || '') + '</svg>';
  }

  function openModal(title, bodyHtml, opts) {
    return sheet('<h2>' + esc(title) + '</h2>' + (opts && opts.sub ? '<p class="sub">' + esc(opts.sub) + '</p>' : '') + bodyHtml);
  }


  /* عدّ عربي سليم: 1 بطاقة، بطاقتين، 3-10 بطاقات، 11+ بطاقة */
  function arCount(n, one, two, few, many) {
    n = Number(n) || 0;
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return n + ' ' + few;
    return n + ' ' + many;
  }

  root.UI = {
    esc, $, $$, arDate, arDateTime, clock, greeting, untilText, nf, mins, toast, haptic,
    sheet, closeSheet, ring, sparkline, heatmap, speak, stopSpeak, confetti, icon, openModal, AR_MONTHS, AR_DAYS,
    arCount
};
})(typeof window !== 'undefined' ? window : globalThis);
