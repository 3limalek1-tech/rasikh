/* راسخ — files.js : ملفات كل مادة — الملف الأصلي بيتخزن مع المادة */
(function (root) {
  'use strict';
  const D = document;
  const S = root.Store, U = root.UI, B = root.Blobs;
  const F = root.Files = {};
  const esc = (s) => U.esc(s);

  function view(html, binder) {
    const v = D.getElementById('view');
    v.innerHTML = html;
    window.scrollTo({ top: 0 });
    if (binder) binder(v);
  }

  function listOf(sub) {
    if (!sub) return [];
    if (!Array.isArray(sub.files)) sub.files = [];
    return sub.files;
  }

  function sizeText(n) {
    const b = Number(n) || 0;
    if (b < 1024) return b + ' بايت';
    if (b < 1024 * 1024) return Math.round(b / 1024) + ' كيلو';
    return (Math.round((b / (1024 * 1024)) * 10) / 10) + ' ميجا';
  }

  function iconFor(mime, name) {
    const m = String(mime || '') + ' ' + String(name || '');
    if (/pdf/i.test(m)) return '📕';
    if (/image|png|jpe?g|heic/i.test(m)) return '🖼️';
    if (/word|docx|doc/i.test(m)) return '📘';
    if (/sheet|xls|csv/i.test(m)) return '📗';
    if (/presentation|ppt/i.test(m)) return '📙';
    return '📄';
  }

  /* حفظ ملف جديد في المادة — البلوب في IndexedDB والميتاداتا في الحالة */
  F.add = async function (subjectId, file, opts) {
    const sub = S.getSubject(subjectId);
    if (!sub || !file) return null;
    const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    try {
      if (B && B.put) await B.put('file-' + id, file);
    } catch (e) {
      U.toast('مش قادر أخزّن الملف على الجهاز');
      return null;
    }
    const meta = {
      id: id,
      name: file.name || 'ملف',
      size: file.size || 0,
      mime: file.type || '',
      at: Date.now(),
      sourceId: (opts && opts.sourceId) || null
    };
    listOf(sub).push(meta);
    S.save();
    return meta;
  };

  F.remove = async function (subjectId, fileId) {
    const sub = S.getSubject(subjectId);
    if (!sub) return;
    try { if (B && B.del) await B.del('file-' + fileId); } catch (e) {}
    sub.files = listOf(sub).filter((f) => f.id !== fileId);
    S.save();
  };

  F.open = async function (fileId) {
    try {
      const blob = await B.get('file-' + fileId);
      if (!blob) { U.toast('الملف مش موجود على الجهاز'); return; }
      const url = URL.createObjectURL(blob);
      const w = root.open(url, '_blank');
      if (!w) {
        const a = D.createElement('a');
        a.href = url;
        a.download = '';
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      U.toast('مش قادر أفتح الملف');
    }
  };

  /* الشاشة */
  F.screen = function (subjectId) {
    const st = S.get();
    if (!st.subjects.length) {
      view('<div class="empty"><div class="glyph">📁</div><h3>ضيف مادة الأول</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>');
      return;
    }
    const sub = subjectId ? S.getSubject(subjectId) : st.subjects[0];
    if (!sub) { view('<div class="empty"><div class="glyph">📁</div><h3>المادة مش موجودة</h3><a class="btn primary" href="#/subjects">روح لموادّي</a></div>'); return; }
    const files = listOf(sub).slice().sort((a, b) => b.at - a.at);

    let h = '<div class="stack">';
    h += '<section class="card hero"><div class="kicker">ملفات ' + esc(sub.emoji + ' ' + sub.name) + '</div>' +
      '<h2 style="font-size:20px;margin-top:3px">' + (files.length ? U.arCount(files.length, 'ملف واحد', 'ملفين', 'ملفات', 'ملف') : 'مفيش ملفات لسه') + '</h2>' +
      '<p class="small muted" style="margin-top:4px">كل ملف بترفعه للمادة بيتخزن هنا على جهازك — المحاضرة الأصلية، مش بس الأسئلة اللي طلعت منها.</p>' +
      '<label class="btn primary block" style="margin-top:12px">📎 ضيف ملف للمادة<input type="file" id="fileAdd" multiple style="display:none"></label></section>';

    if (files.length) {
      h += '<div class="list">' + files.map((f) =>
        '<div class="lrow" data-file="' + esc(f.id) + '">' +
        '<span class="ico">' + iconFor(f.mime, f.name) + '</span>' +
        '<span class="t"><b>' + esc(f.name) + '</b><span>' + sizeText(f.size) + ' · ' + U.arDate(f.at) + '</span></span>' +
        '<button class="btn sm soft" data-fopen="' + esc(f.id) + '">افتح</button>' +
        '<button class="icon-btn" data-fdel="' + esc(f.id) + '" aria-label="احذف الملف" style="width:32px;height:32px">' + U.icon('trash', 16) + '</button>' +
        '</div>').join('') + '</div>';
      h += '<p class="xs muted" style="text-align:center;line-height:1.7">الملفات على جهازك بس. مسح التطبيق أو بيانات الموقع بيمسحها — خد نسخة احتياطية من تقدّمي كل فترة.</p>';
    } else {
      h += '<div class="empty"><div class="glyph">📁</div><h3>ارفع أول ملف</h3>' +
        '<p>محاضرة PDF أو صور سلايدات — بتتخزن هنا وبتفضل مع المادة، وتقدر تفتحها في أي وقت.</p>' +
        '<label class="btn primary" style="display:inline-flex">ضيف ملف<input type="file" id="fileAdd2" multiple style="display:none"></label></div>';
    }
    h += '</div>';

    view(h, (v) => {
      const wire = (inp) => {
        if (!inp) return;
        inp.onchange = async () => {
          const fs = Array.from(inp.files || []);
          if (!fs.length) return;
          U.toast('بيحفظ ' + fs.length + ' ملف…');
          let n = 0;
          for (const f of fs) {
            const meta = await F.add(sub.id, f);
            if (meta) n++;
          }
          U.toast(n ? 'اتحفظ ' + n + ' ملف' : 'الملفات ما اتحفظتش');
          F.screen(sub.id);
        };
      };
      wire(v.querySelector('#fileAdd'));
      wire(v.querySelector('#fileAdd2'));
      v.querySelectorAll('[data-fopen]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); F.open(b.dataset.fopen); }));
      v.querySelectorAll('[data-file]').forEach((row) => (row.onclick = (e) => {
        if (e.target.closest('[data-fdel]') || e.target.closest('[data-fopen]')) return;
        F.open(row.dataset.file);
      }));
      v.querySelectorAll('[data-fdel]').forEach((b) => (b.onclick = async (e) => {
        e.stopPropagation();
        const id = b.dataset.fdel;
        U.sheet('<h2>تحذف الملف؟</h2><p class="sub">هيتشال من جهازك. المحاضرة النصية والأسئلة اللي طلعت منه مش هيتأثروا.</p>' +
          '<div class="row" style="gap:8px"><button class="btn ghost grow" data-x="no">لأ</button><button class="btn danger grow" data-x="yes">احذف</button></div>',
          { after: (bb) => {
            bb.querySelector('[data-x="no"]').onclick = U.closeSheet;
            bb.querySelector('[data-x="yes"]').onclick = async () => { await F.remove(sub.id, id); U.closeSheet(); F.screen(sub.id); };
          } });
      }));
    });
  };

  root.Files = F;
})(typeof window !== 'undefined' ? window : globalThis);
