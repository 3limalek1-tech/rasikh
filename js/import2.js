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
        /* لازم الملف نفسه مش الفولدر: المحرّك بيدوّر على نسخة SIMD اللي مش موجودة */
        corePath: 'vendor/tesseract-core-lstm.wasm.js',
        langPath: 'vendor/lang',
        logger: (m) => {
          if (!onStatus || !m.status) return;
          const map = {
            'loading tesseract core': 'بحمّل محرّك القراءة…',
            'initializing tesseract': 'بجهّز المحرّك…',
            'loading language traineddata': 'بحمّل اللغة…',
            'initializing api': 'بجهّز المحرّك…',
            'recognizing text': 'بيقرا الصورة…'
          };
          const ar = map[m.status];
          if (ar) onStatus(ar, m.progress);
        }
      });
      return w;
    })();
    return workerPromise;
  }

  /* تجهيز الصورة قبل القراءة: رمادي + تباين + تكبير — صور الموبايل بتطلع
     باهتة أو مايلة، ودي بتفرق كتير في قراءة النص المطبوع. */
  async function prepImage(file, onStatus) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error('الصورة مش مقروءة'));
        i.src = url;
      });
      let w = img.naturalWidth || img.width;
      let h = img.naturalHeight || img.height;
      if (!w || !h) return null;
      const long = Math.max(w, h);
      let scale = 1;
      if (long > 2200) scale = 2200 / long;            // صور كبيرة: تصغير مع الحفاظ على الوضوح
      else if (long < 1400) scale = Math.min(2, 1400 / long); // صور صغيرة: تكبير
      w = Math.round(w * scale);
      h = Math.round(h * scale);
      const c = D.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h);
      const px = data.data;
      const hist = new Uint32Array(256);
      for (let i = 0; i < px.length; i += 4) {
        const g = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) | 0;
        px[i] = g;
        hist[g]++;
      }
      const total = w * h;
      const cut = total * 0.02;
      let lo = 0;
      let hi = 255;
      let acc = 0;
      for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= cut) { lo = v; break; } }
      acc = 0;
      for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= cut) { hi = v; break; } }
      if (hi - lo < 40) { lo = 0; hi = 255; }
      const range = Math.max(1, hi - lo);
      const lut = new Uint8Array(256);
      for (let v = 0; v < 256; v++) lut[v] = Math.max(0, Math.min(255, Math.round(((v - lo) * 255) / range)));
      for (let i = 0; i < px.length; i += 4) {
        const g = lut[px[i]];
        px[i] = g; px[i + 1] = g; px[i + 2] = g; px[i + 3] = 255;
      }
      ctx.putImageData(data, 0, 0);
      return c;
    } catch (e) {
      return null;
    } finally { URL.revokeObjectURL(url); }
  }

  async function ocrText(file, onStatus) {
    const w = await getWorker(onStatus);
    if (onStatus) onStatus('بجهّز الصورة…', 0.15);
    const canvas = await prepImage(file, onStatus);
    try {
      if (onStatus) onStatus('بيقرا الصورة…', 0.3);
      const src = canvas || file;
      const { data } = await w.recognize(src);
      return (data && data.text || '').trim();
    } finally { if (!canvas) URL.revokeObjectURL(''); }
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
      return { text: t, kind: k, note: 'OCR على الجهاز — النص المطبوع بيطلع كويس بعد تحسين الصورة، والخط اليدوي ممكن يقرا وممكن لأ. راجع النص قبل الحفظ.' };
    }
    const t = await new Promise((res) => {
      const rd = new FileReader();
      rd.onload = () => res(String(rd.result || ''));
      rd.readAsText(file, 'utf-8');
    });
    return { text: t, kind: 'text', note: '' };
  };

  I.prepImage = prepImage;
  root.Import = I;
})(typeof window !== 'undefined' ? window : globalThis);
