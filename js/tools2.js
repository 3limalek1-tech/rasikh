/* راسخ — tools2.js : آلة حاسبة ورسم دوال + فيديو بمذكرات موقوتة */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI;
  const T = {};
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  /* ================= آلة حاسبة ================= */
  const FN = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp, log: Math.log10, ln: Math.log, round: Math.round, floor: Math.floor, ceil: Math.ceil
  };

  function tokenize(src) {
    const out = [];
    let i = 0;
    const s = String(src).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi');
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        let j = i;
        while (j < s.length && /[0-9.]/.test(s[j])) j++;
        out.push({ t: 'num', v: parseFloat(s.slice(i, j)) });
        i = j; continue;
      }
      if (/[a-zA-Z]/.test(c)) {
        let j = i;
        while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
        out.push({ t: 'id', v: s.slice(i, j).toLowerCase() });
        i = j; continue;
      }
      if ('+-*/^()!,'.includes(c)) { out.push({ t: c }); i++; continue; }
      i++;
    }
    return out;
  }

  function parse(tokens, vars) {
    let p = 0;
    function peek() { return tokens[p]; }
    function eat(t) { if (tokens[p] && tokens[p].t === t) { p++; return true; } return false; }
    function expr() {
      let v = term();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = tokens[p++].t;
        const r = term();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    function term() {
      let v = power();
      while (peek() && (peek().t === '*' || peek().t === '/')) {
        const op = tokens[p++].t;
        const r = power();
        v = op === '*' ? v * r : v / r;
      }
      return v;
    }
    function power() {
      let v = unary();
      if (peek() && peek().t === '^') { p++; const r = power(); v = Math.pow(v, r); }
      return v;
    }
    function unary() {
      if (peek() && peek().t === '-') { p++; return -unary(); }
      if (peek() && peek().t === '+') { p++; return unary(); }
      return postfix();
    }
    function postfix() {
      let v = atom();
      while (peek() && peek().t === '!') { p++; v = factorial(v); }
      return v;
    }
    function atom() {
      const tk = tokens[p];
      if (!tk) return 0;
      if (tk.t === 'num') { p++; return tk.v; }
      if (tk.t === '(') { p++; const v = expr(); eat(')'); return v; }
      if (tk.t === 'id') {
        p++;
        if (tk.v === 'pi') return Math.PI;
        if (tk.v === 'e') return Math.E;
        if (vars && tk.v in vars) return vars[tk.v];
        if (FN[tk.v]) {
          eat('(');
          const arg = expr();
          eat(')');
          return FN[tk.v](arg);
        }
        throw new Error('مش عارف ' + tk.v);
      }
      p++;
      return 0;
    }
    const val = expr();
    return val;
  }
  function factorial(n) { if (n < 0) return NaN; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }

  T.evalExpr = function (src, vars) {
    try {
      const v = parse(tokenize(src), vars);
      if (!isFinite(v)) return '∞';
      return Math.round(v * 1e10) / 1e10;
    } catch (e) { return 'خطأ'; }
  };

  T.calc = function () {
    let expr = '';
    let plotExpr = 'sin(x)';
    let xmin = -10, xmax = 10;
    const KEYS = [
      ['(', ')', '%', 'C'],
      ['7', '8', '9', '÷'],
      ['4', '5', '6', '×'],
      ['1', '2', '3', '−'],
      ['0', '.', '^', '+'],
      ['sin', 'cos', 'tan', '√'],
      ['π', 'e', 'x²', '=']
    ];
    let h = '<div class="stack">' +
      '<section class="card" style="padding:14px">' +
        '<div id="calcOut" class="calc-out">0</div>' +
        '<div id="calcExpr" class="calc-expr" dir="ltr"></div>' +
      '</section>' +
      '<section class="card" style="padding:10px"><div class="keys">' +
        KEYS.map((row) => row.map((k) => '<button class="key ' + (/^[=]$/.test(k) ? 'eq' : /^[C]$/.test(k) ? 'cl' : /[0-9.]/.test(k) ? 'num' : 'op') + '" data-k="' + k + '">' + k + '</button>').join('')).join('') +
      '</div></section>' +
      '<section class="card"><div class="card-h"><h3>رسم دالة</h3></div>' +
        '<div class="row" style="gap:8px;margin-bottom:8px">' +
          '<input class="input grow" id="fExpr" dir="ltr" value="' + esc(plotExpr) + '" placeholder="sin(x) أو x^2-3x+1">' +
          '<button class="btn sm primary" data-act="plot">ارسم</button>' +
        '</div>' +
        '<div class="row" style="gap:8px;margin-bottom:8px">' +
          '<input class="input" id="xmin" type="number" value="' + xmin + '" style="width:80px">' +
          '<input class="input" id="xmax" type="number" value="' + xmax + '" style="width:80px">' +
          '<button class="btn sm soft" data-act="zoomout">−</button><button class="btn sm soft" data-act="zoomin">+</button>' +
        '</div>' +
        '<canvas id="plot" width="640" height="380" style="width:100%;height:auto;border-radius:14px;background:rgba(255,255,255,.03)"></canvas>' +
        '<p class="xs muted" style="margin-top:6px">دوال مدعومة: sin, cos, tan, sqrt, log, ln, abs, exp. المتغير x.</p>' +
      '</section></div>';

    view(h, (v) => {
      const out = D.getElementById('calcOut');
      const ex = D.getElementById('calcExpr');
      const update = () => {
        ex.textContent = expr || '';
        const val = expr ? T.evalExpr(expr) : 0;
        out.textContent = val;
      };
      v.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => {
        const k = b.dataset.k;
        U.haptic(8);
        if (k === 'C') { expr = ''; update(); return; }
        if (k === '=') { update(); return; }
        if (k === '√') { expr += 'sqrt('; update(); return; }
        if (k === 'x²') { expr += '^2'; update(); return; }
        if (k === 'π') { expr += 'pi'; update(); return; }
        if (k === '÷') { expr += '/'; update(); return; }
        if (k === '×') { expr += '*'; update(); return; }
        if (k === '−') { expr += '-'; update(); return; }
        expr += k;
        update();
      }));
      const draw = () => {
        const c = D.getElementById('plot');
        const ctx = c.getContext('2d');
        const W = c.width, H = c.height;
        ctx.clearRect(0, 0, W, H);
        const f = D.getElementById('fExpr').value.trim() || 'sin(x)';
        xmin = parseFloat(D.getElementById('xmin').value) || -10;
        xmax = parseFloat(D.getElementById('xmax').value) || 10;
        if (xmax <= xmin) xmax = xmin + 1;
        const pts = [];
        for (let px = 0; px <= W; px++) {
          const x = xmin + ((xmax - xmin) * px) / W;
          let y;
          try { y = parse(tokenize(f), { x }); } catch (e) { y = NaN; }
          pts.push({ x, y });
        }
        const ys = pts.map((p) => p.y).filter((v2) => isFinite(v2));
        let ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys);
        if (!isFinite(ymin) || !isFinite(ymax)) { ymin = -1; ymax = 1; }
        if (ymax - ymin < 0.001) { ymax += 1; ymin -= 1; }
        const pad = (ymax - ymin) * 0.12;
        ymin -= pad; ymax += pad;
        const X = (x) => ((x - xmin) / (xmax - xmin)) * W;
        const Y = (y) => H - ((y - ymin) / (ymax - ymin)) * H;
        ctx.strokeStyle = 'rgba(255,255,255,.07)';
        ctx.lineWidth = 1;
        const stepX = (xmax - xmin) / 10;
        for (let i = 0; i <= 10; i++) {
          const gx = X(xmin + stepX * i);
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
        }
        const stepY = (ymax - ymin) / 8;
        for (let i = 0; i <= 8; i++) {
          const gy = Y(ymin + stepY * i);
          ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,.22)';
        ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(W, Y(0)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(X(0), 0); ctx.lineTo(X(0), H); ctx.stroke();
        ctx.strokeStyle = '#25e0c8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        let started = false;
        pts.forEach((p) => {
          if (!isFinite(p.y)) { started = false; return; }
          const px = X(p.x), py = Y(p.y);
          if (py < -2000 || py > 2000) { started = false; return; }
          if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.fillStyle = 'rgba(244,241,255,.5)';
        ctx.font = '13px system-ui';
        ctx.fillText('x: ' + xmin + ' → ' + xmax, 8, 16);
        ctx.fillText('y: ' + (Math.round(ymin * 100) / 100) + ' → ' + (Math.round(ymax * 100) / 100), 8, 32);
      };
      v.querySelector('[data-act="plot"]').onclick = draw;
      v.querySelector('[data-act="zoomin"]').onclick = () => { D.getElementById('xmin').value = xmin / 2; D.getElementById('xmax').value = xmax / 2; draw(); };
      v.querySelector('[data-act="zoomout"]').onclick = () => { D.getElementById('xmin').value = xmin * 2; D.getElementById('xmax').value = xmax * 2; draw(); };
      draw();
      update();
    });
  };

  /* ================= فيديو بمذكرات موقوتة ================= */
  function ytId(url) {
    const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(String(url).trim()) ? String(url).trim() : null);
  }
  T.ytId = ytId;

  /* ===== مشغّل ثابت =====
     الإطار بيتعمل مرة واحدة، وبيفضل في نفس المكان في الصفحة طول الوقت.
     التصغير والتكبير بيتغيروا بالـ CSS بس — مفيش نقل للإطار ولا إعادة إنشاء،
     وده اللي بيخلي الفيديو يكمّل وهو شغال وانت بتتنقل. */
  const YT = (function () {
    let host = null;
    let frame = null;
    let currentId = null;
    let mini = false;
    let closedByUser = false;
    let lastTime = 0;

    function ensure() {
      if (host) return host;
      host = D.createElement('div');
      host.id = 'ytHost';
      host.className = 'yt-host full';
      host.hidden = true;
      host.innerHTML =
        '<div class="yt-bar">' +
          '<span class="yt-title" id="ytTitle">محاضرة</span>' +
          '<span class="grow"></span>' +
          '<button class="icon-btn" data-yt="size" aria-label="تكبير أو تصغير">⤢</button>' +
          '<button class="icon-btn" data-yt="close" aria-label="قفل الفيديو">✕</button>' +
        '</div>' +
        '<div class="yt-frame-wrap">' +
          '<iframe id="ytFrame" src="about:blank" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen frameborder="0"></iframe>' +
          '<button class="yt-tap" data-yt="expand" aria-label="كبّر الفيديو"></button>' +
        '</div>';
      D.body.appendChild(host);
      frame = host.querySelector('#ytFrame');
      host.querySelector('[data-yt="size"]').onclick = () => setMini(!mini);
      host.querySelector('[data-yt="expand"]').onclick = () => setMini(false);
      host.querySelector('[data-yt="close"]').onclick = () => { closedByUser = true; close(); };
      window.addEventListener('message', (e) => {
        if (!/youtube/.test(e.origin || '')) return;
        try {
          const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
          if (d && d.info && typeof d.info.currentTime === 'number') lastTime = d.info.currentTime;
        } catch (err) {}
      });
      return host;
    }

    function post(msg) {
      try { if (frame && frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify(msg), '*'); } catch (e) {}
    }

    function setMini(on) {
      mini = !!on;
      if (!host) return;
      host.classList.toggle('mini', mini);
      host.classList.toggle('full', !mini);
    }

    function open(id, title, opts) {
      ensure();
      if (id && id !== currentId) {
        currentId = id;
        lastTime = 0;
        closedByUser = false;
        frame.src = 'https://www.youtube.com/embed/' + id + '?enablejsapi=1&playsinline=1&rel=0';
      }
      host.querySelector('#ytTitle').textContent = title || 'محاضرة';
      host.hidden = false;
      setMini(!!(opts && opts.mini));
      setTimeout(() => { post({ event: 'listening', id: 1, channel: 'widget' }); post({ event: 'command', func: 'playVideo', args: [] }); }, 1200);
    }

    function close() { if (host) host.hidden = true; }
    function isOpen() { return !!(host && !host.hidden); }
    function isMini() { return mini; }
    function id() { return currentId; }
    function time() { return lastTime; }
    function autoFor(routeName) {
      if (!isOpen()) return;
      if (routeName !== 'video' && !mini) setMini(true);
    }

    return { open, close, setMini, isOpen, isMini, id, time, post, autoFor };
  })();
  T.YT = YT;

  T.video = function (params) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">▶️</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const vids = st.videos || [];
    const current = params && params.id ? vids.find((x) => x.id === params.id) : vids[0];

    let h = '<div class="stack">';
    h += '<section class="card"><div class="card-h"><h3>محاضرة فيديو</h3></div>' +
      '<div class="row" style="gap:8px"><input class="input grow" id="ytUrl" dir="ltr" placeholder="https://youtube.com/watch?v=…">' +
      '<button class="btn sm primary" data-act="add">افتح</button></div>' +
      '<p class="xs muted" style="margin-top:6px">الفيديو محتاج نت (مش بيتحمّل مع التطبيق)، لكن الملاحظات محفوظة على جهازك.</p></section>';

    if (current) {
      const notes = (current.notes || []).slice().sort((a, b) => a.t - b.t);
      h += '<section class="card" style="padding:10px">' +
        '<div class="row between" style="margin-bottom:8px"><b class="small">' + esc(current.title) + '</b>' +
        '<button class="btn sm soft" data-act="showvid">' + (YT.isOpen() && YT.id() === current.videoId ? 'الفيديو شغال — كبّره' : 'شغّل الفيديو') + '</button></div>' +
        '<div class="row between" style="margin-top:2px">' +
        '<span class="xs muted">' + (YT.isOpen() ? 'بيشتغل وانت بتتنقل في التطبيق — صغّره يفضل في الركن.' : '') + '</span>' +
        '<button class="btn sm soft" data-act="note">+ ملاحظة عند الثانية دي</button></div>' +
        '<div id="notesList" style="margin-top:10px">' + (notes.length ? notes.map((n) =>
          '<div class="note-row" data-t="' + n.t + '"><span class="ts">' + fmtTs(n.t) + '</span><span class="grow">' + esc(n.text) + '</span>' +
          '<button class="icon-btn" data-delnote="' + n.t + '" style="width:26px;height:26px">' + U.icon('trash', 12) + '</button></div>').join('')
          : '<p class="xs muted">مفيش ملاحظات — أول ما تسمع حاجة مهمة، دوس «+ ملاحظة» وهتتربط بالثانية اللي انت فيها.</p>') + '</div>' +
      '</section>';
    }
    if (vids.length) {
      h += '<div class="section-head"><h2>محاضراتك</h2></div><div class="list">' +
        vids.map((x) => '<button class="lrow" data-vid="' + x.id + '"><span class="ico">▶️</span><span class="t"><b>' + esc(x.title) + '</b>' +
          '<span>' + (x.notes || []).length + ' ملاحظة</span></span></button>').join('') + '</div>';
    }
    h += '</div>';
    view(h, (v) => {
      v.querySelector('[data-act="add"]').onclick = () => {
        const url = D.getElementById('ytUrl').value.trim();
        const id = ytId(url);
        if (!id) { U.toast('اللينك مش مفهوم'); return; }
        const sub = st.subjects[0];
        const rec = S.addVideo({ subjectId: sub.id, title: 'محاضرة ' + U.arDate(Date.now()), videoId: id, notes: [] });
        location.hash = '#/video?id=' + rec.id;
      };
      v.querySelectorAll('[data-vid]').forEach((b) => (b.onclick = () => { location.hash = '#/video?id=' + b.dataset.vid; }));
      if (!current) return;
      const post = YT.post;
      const sv = v.querySelector('[data-act="showvid"]');
      if (sv) sv.onclick = () => {
        if (YT.isOpen() && YT.id() === current.videoId) YT.setMini(false);
        else YT.open(current.videoId, current.title, { mini: false });
      };
      /* الفيديو بيبدأ لوحده أول ما تفتح المحاضرة، ولو كان شغال بيفضل زي ما هو */
      if (!YT.isOpen() || YT.id() !== current.videoId) YT.open(current.videoId, current.title, { mini: false });
      v.querySelector('[data-act="note"]').onclick = () => {
        const t = Math.max(0, Math.floor(YT.time()));
        U.sheet('<h2>ملاحظة عند ' + fmtTs(t) + '</h2><p class="sub">هتتربط بالثانية دي، ودوس عليها ترجعلك لنفس اللحظة.</p>' +
          '<textarea class="input" id="noteText" style="min-height:80px" placeholder="اكتب اللي قاله…"></textarea>' +
          '<button class="btn primary block" style="margin-top:10px" data-x="save">احفظ</button>', { after: (b) => {
            b.querySelector('[data-x="save"]').onclick = () => {
              const txt = b.querySelector('#noteText').value.trim();
              if (!txt) return;
              current.notes = (current.notes || []).concat([{ t, text: txt }]);
              S.save();
              U.closeSheet();
              T.video({ id: current.id });
            };
          } });
      };
      v.querySelectorAll('[data-t]').forEach((row) => (row.onclick = () => {
        post({ event: 'command', func: 'seekTo', args: [parseFloat(row.dataset.t), true] });
        post({ event: 'command', func: 'playVideo', args: [] });
        U.toast('رجعت لـ ' + fmtTs(parseFloat(row.dataset.t)));
      }));
      v.querySelectorAll('[data-delnote]').forEach((b) => (b.onclick = (e) => {
        e.stopPropagation();
        current.notes = (current.notes || []).filter((n) => n.t !== parseFloat(b.dataset.delnote));
        S.save();
        T.video({ id: current.id });
      }));
    });
  };

  function fmtTs(s) {
    s = Math.max(0, Math.round(s));
    const m = Math.floor(s / 60), r = s % 60;
    return m + ':' + String(r).padStart(2, '0');
  }
  T.fmtTs = fmtTs;

  root.Tools = T;
})(typeof window !== 'undefined' ? window : globalThis);
