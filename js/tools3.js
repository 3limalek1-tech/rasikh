/* راسخ — tools3.js : خريطة المفاهيم من مادته هو */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, SR = root.SRS, U = root.UI, E = root.Extract;
  const T = root.Tools || (root.Tools = {});
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  T.concept = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">🕸️</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    const cards = st.cards.filter((c) => c.subjectId === sub.id && !c.suspended);

    if (cards.length < 3) {
      view('<div class="empty"><div class="glyph">🕸️</div><h3>محتاج 3 بطاقات على الأقل</h3><p>الخريطة بتترسم من المصطلحات اللي في مادتك.</p><a class="btn primary" href="#/import/' + sub.id + '">استورد محتوى</a></div>');
      return;
    }

    // عقد: مصطلح أو عنوان، ولو مفيش، أهم الكلمات في البطاقات
    const nodeMap = {};
    const addNode = (k) => {
      if (!k || k.length < 2) return null;
      const key = k.trim();
      if (!nodeMap[key]) nodeMap[key] = { k: key, cards: [], m: 0 };
      return nodeMap[key];
    };
    cards.forEach((c) => {
      const key = (c.term || c.heading || '').trim();
      if (key) {
        const n = addNode(key);
        n.cards.push(c);
      } else {
        const toks = E.tokenize(c.q + ' ' + c.a).slice(0, 2);
        toks.forEach((t) => { const n = addNode(t.raw || t.k); if (n) n.cards.push(c); });
      }
    });
    let nodes = Object.keys(nodeMap).map((k) => nodeMap[k]).filter((n) => n.cards.length);
    if (nodes.length > 26) nodes = nodes.sort((a, b) => b.cards.length - a.cards.length).slice(0, 26);
    nodes.forEach((n) => { n.m = n.cards.reduce((a, c) => a + SR.mastery(c), 0) / n.cards.length; });

    // حواف: مصطلحين في نفس البطاقة أو نفس العنوان
    const edges = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const shared = a.cards.filter((c) => b.cards.includes(c)).length;
        const sameHeading = a.cards.some((c) => b.cards.some((d) => d.heading && c.heading === d.heading));
        if (shared || sameHeading) edges.push({ a: i, b: j, w: shared + (sameHeading ? 1 : 0) });
      }
    }

    // تخطيط قوى بسيط
    const W = 360, H = 420;
    nodes.forEach((n, i) => {
      const ang = (i / nodes.length) * Math.PI * 2;
      n.x = W / 2 + Math.cos(ang) * (W * 0.32) + (Math.random() - 0.5) * 30;
      n.y = H / 2 + Math.sin(ang) * (H * 0.32) + (Math.random() - 0.5) * 30;
      n.vx = 0; n.vy = 0;
      n.r = 12 + Math.min(20, n.cards.length * 3);
    });
    for (let it = 0; it < 220; it++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let d2 = dx * dx + dy * dy || 1;
          const rep = 1600 / d2;
          const d = Math.sqrt(d2);
          a.vx -= (dx / d) * rep; a.vy -= (dy / d) * rep;
          b.vx += (dx / d) * rep; b.vy += (dy / d) * rep;
        }
      }
      edges.forEach((e) => {
        const a = nodes[e.a], b = nodes[e.b];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - 90) * 0.012 * (1 + e.w * 0.4);
        a.vx += (dx / d) * f; a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
      });
      nodes.forEach((n) => {
        n.vx += (W / 2 - n.x) * 0.002;
        n.vy += (H / 2 - n.y) * 0.002;
        n.x += Math.max(-8, Math.min(8, n.vx));
        n.y += Math.max(-8, Math.min(8, n.vy));
        n.vx *= 0.82; n.vy *= 0.82;
        n.x = Math.max(n.r + 8, Math.min(W - n.r - 8, n.x));
        n.y = Math.max(n.r + 8, Math.min(H - n.r - 8, n.y));
      });
    }

    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="cmap" role="img" aria-label="خريطة المفاهيم">';
    edges.forEach((e) => {
      const a = nodes[e.a], b = nodes[e.b];
      svg += '<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="rgba(255,255,255,.16)" stroke-width="' + (0.6 + Math.min(2.4, e.w * 0.8)).toFixed(1) + '"/>';
    });
    nodes.forEach((n, i) => {
      const col = n.m < 0.35 ? '#ff6b8b' : n.m < 0.6 ? '#ffc861' : n.m < 0.82 ? '#8b5cff' : '#3ddc97';
      const label = n.k.length > 14 ? n.k.slice(0, 13) + '…' : n.k;
      const fs = Math.max(8, Math.min(11, n.r / 1.6));
      svg += '<g class="cnode" data-i="' + i + '">' +
        '<circle cx="' + n.x.toFixed(1) + '" cy="' + n.y.toFixed(1) + '" r="' + n.r.toFixed(1) + '" fill="' + col + '" fill-opacity=".18" stroke="' + col + '" stroke-width="1.4"/>' +
        '<text x="' + n.x.toFixed(1) + '" y="' + (n.y + fs * 0.35).toFixed(1) + '" text-anchor="middle" font-size="' + fs.toFixed(1) + '" fill="#f4f1ff" font-family="Readex Pro, sans-serif">' + esc(label) + '</text>' +
        '</g>';
    });
    svg += '</svg>';

    let h = '<div class="stack">' +
      '<section class="card hero"><div class="kicker">خريطة المفاهيم — ' + esc(sub.name) + '</div>' +
        '<h2 style="font-size:20px;margin-top:3px">' + nodes.length + ' مفهوم و' + edges.length + ' رابط</h2>' +
        '<p class="small muted" style="margin-top:4px">الخطوط دي مش من كتاب — دي من مادتك انت: مصطلحات بتظهر مع بعض في نفس البطاقة أو نفس المحاضرة. دوس على أي دايرة تذاكرها.</p></section>' +
      '<section class="card tight" style="padding:8px">' + svg +
        '<div class="map-legend"><span><i style="background:#ff6b8b"></i>ضعيف</span><span><i style="background:#ffc861"></i>متوسط</span><span><i style="background:#8b5cff"></i>كويس</span><span><i style="background:#3ddc97"></i>راسخ</span></div></section>' +
      '<div class="section-head"><h2>أضعف 6 مفاهيم</h2></div><div class="list">' +
        nodes.slice().sort((a, b) => a.m - b.m).slice(0, 6).map((n) => '<button class="lrow" data-term="' + esc(n.k) + '">' +
          '<span class="ico" style="background:rgba(255,107,139,.14);color:#ffb3c1">' + Math.round(n.m * 100) + '%</span>' +
          '<span class="t"><b>' + esc(n.k) + '</b><span>' + n.cards.length + ' بطاقة</span></span></button>').join('') + '</div>' +
      '<div class="chips">' + st.subjects.map((x) => '<button class="chip ' + (x.id === sub.id ? 'on' : '') + '" data-sub="' + x.id + '">' + esc(x.emoji + ' ' + x.name) + '</button>').join('') + '</div>' +
      '</div>';

    view(h, (v) => {
      v.querySelectorAll('[data-i]').forEach((g) => (g.onclick = () => {
        const n = nodes[+g.dataset.i];
        if (n) root.Review.start({ cardIds: n.cards.map((c) => c.id) });
      }));
      v.querySelectorAll('[data-term]').forEach((b) => (b.onclick = () => {
        const n = nodes.find((x) => x.k === b.dataset.term);
        if (n) root.Review.start({ cardIds: n.cards.map((c) => c.id) });
      }));
      v.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => { location.hash = '#/concept/' + b.dataset.sub; }));
    });
  };

  root.Tools = T;
})(typeof window !== 'undefined' ? window : globalThis);
