/* راسخ — import2.js : قراءة PDF و DOCX والصور (OCR) — كلها على الجهاز */
(function (root) {
  'use strict';
  const D = document;
  const I = {};

  function loadScript(src) {
    return new Promise((res, rej) => {
      if (Array.from(D.scripts).some((s) => s.src.endsWith(src))) return res();
      const el = D.createElement('script');
      el.src = src;
      el.onload = () => res();
      el.onerror = () => rej(new Error('مش قادر أحمّل ' + src));
      D.head.appendChild(el);
    });
  }

  /* ---------- PDF ---------- */
  async function pdfText(file, onProgress) {
    await loadScript('vendor/pdf.min.js');
    const lib = root.pdfjsLib;
    if (!lib) throw new Error('محرّك PDF مش محمّل');
    lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    const buf = await file.arrayBuffer();
    const doc = await lib.getDocument({ data: buf }).promise;
    let out = '';
    for (let p = 1; p <= doc.numPages; p++) {
      if (onProgress) onProgress(p, doc.numPages);
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      let lastY = null;
      let line = '';
      tc.items.forEach((it) => {
        const y = it.transform ? Math.round(it.transform[5]) : lastY;
        if (lastY != null && y != null && Math.abs(y - lastY) > 4 && line) {
          out += line.trim() + '\n';
          line = '';
        }
        line += (it.str || '') + (it.hasEOL ? '\n' : ' ');
        lastY = y;
      });
      if (line.trim()) out += line.trim() + '\n';
      out += '\n';
    }
    return out.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------- DOCX (zip + xml) ---------- */
  async function inflateRaw(bytes) {
    if (!root.DecompressionStream) throw new Error('متصفح قديم — مش قادر يفك الضغط');
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function docxText(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const dv = new DataView(buf.buffer);
    // ابحث عن الـ central directory
    let eocd = -1;
    for (let i = buf.length - 22; i >= 0 && i > buf.length - 70000; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('الملف مش DOCX صالح');
    const count = dv.getUint16(eocd + 10, true);
    let ptr = dv.getUint32(eocd + 16, true);
    const entries = {};
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(ptr, true) !== 0x02014b50) break;
      const method = dv.getUint16(ptr + 10, true);
      const csize = dv.getUint32(ptr + 20, true);
      const nameLen = dv.getUint16(ptr + 28, true);
      const extraLen = dv.getUint16(ptr + 30, true);
      const commentLen = dv.getUint16(ptr + 32, true);
      const localOff = dv.getUint32(ptr + 42, true);
      const name = new TextDecoder('utf-8').decode(buf.subarray(ptr + 46, ptr + 46 + nameLen));
      entries[name] = { method, csize, localOff };
      ptr += 46 + nameLen + extraLen + commentLen;
    }
    const target = entries['word/document.xml'];
    if (!target) throw new Error('الملف مش مستند Word');
    const lo = target.localOff;
    if (dv.getUint32(lo, true) !== 0x04034b50) throw new Error('ملف مضغوط تالف');
    const lnameLen = dv.getUint16(lo + 26, true);
    const lextraLen = dv.getUint16(lo + 28, true);
    const start = lo + 30 + lnameLen + lextraLen;
    let data = buf.subarray(start, start + target.csize);
    if (target.method === 8) data = await inflateRaw(data);
    const xml = new TextDecoder('utf-8').decode(data);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    let out = '';
    doc.querySelectorAll('w\\:p, p').forEach((p) => {
      const texts = Array.from(p.querySelectorAll('w\\:t, t')).map((t) => t.textContent).join('');
      if (texts.trim()) out += texts.trim() + '\n';
    });
    return out.trim();
  }

  /* ---------- صور: OCR ---------- */
  let workerPromise = null;
  async function getWorker(onStatus) {
    if (workerPromise) return workerPromise;
    workerPromise = (async () => {
      await loadScript('vendor/tesseract.min.js');
      if (!root.Tesseract) throw new Error('محرّك OCR مش محمّل');
      const w = await root.Tesseract.createWorker('ara+eng', 1, {
        workerPath: 'vendor/tesseract-worker.min.js',
        corePath: 'vendor/',
        langPath: 'vendor/lang',
        logger: (m) => { if (onStatus && m.status) onStatus(m.status, m.progress); }
      });
      return w;
    })();
    return workerPromise;
  }

  async function ocrText(file, onStatus) {
    const w = await getWorker(onStatus);
    const url = URL.createObjectURL(file);
    try {
      if (onStatus) onStatus('بيقرا الصورة…', 0.2);
      const { data } = await w.recognize(url);
      return (data && data.text || '').trim();
    } finally { URL.revokeObjectURL(url); }
  }

  /* ---------- الواجهة ---------- */
  I.kind = function (file) {
    const n = (file.name || '').toLowerCase();
    if (n.endsWith('.pdf')) return 'pdf';
    if (n.endsWith('.docx')) return 'docx';
    if (n.endsWith('.txt') || n.endsWith('.md') || n.endsWith('.csv')) return 'text';
    if (/^image\//.test(file.type) || /\.(png|jpe?g|webp|heic)$/.test(n)) return 'image';
    return 'text';
  };

  I.read = async function (file, onStatus) {
    const k = I.kind(file);
    if (k === 'pdf') {
      const t = await pdfText(file, (p, n) => onStatus && onStatus('صفحة ' + p + ' من ' + n, p / n));
      return { text: t, kind: k, note: 'اتقرا من PDF' + (t.length < 40 ? ' — يبان إن الملف صور مش نص. لو كده، صوّر الصفحات وجرب من صورة.' : '') };
    }
    if (k === 'docx') {
      const t = await docxText(file);
      return { text: t, kind: k, note: 'اتقرا من Word' };
    }
    if (k === 'image') {
      const t = await ocrText(file, onStatus);
      return { text: t, kind: k, note: 'OCR على الجهاز — النص المطبوع بينفع، الخط اليدوي مش مضمون. راجع النص قبل الحفظ.' };
    }
    const t = await new Promise((res) => {
      const rd = new FileReader();
      rd.onload = () => res(String(rd.result || ''));
      rd.readAsText(file, 'utf-8');
    });
    return { text: t, kind: 'text', note: '' };
  };

  root.Import = I;
})(typeof window !== 'undefined' ? window : globalThis);
