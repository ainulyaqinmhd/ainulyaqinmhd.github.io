/*
  Studio kit: shared helpers for the Speculative Design worksheets (Kano, House of Quality).
  - StudioKit.xlsx(sheets)      → a real .xlsx file (Uint8Array), no library needed
  - StudioKit.deck(opts)        → a full-screen presentation overlay
  - StudioKit.pager(opts)       → draw A4 pages on canvases (for printable PDFs)
  - StudioKit.pdf(canvases)     → a PDF (Uint8Array) with one image page per canvas
  - StudioKit.download(data, name, mime)
  The deck uses the page's own CSS tokens: --paper, --sheet, --ink, --muted, --line, --accent, --display, --body, --mono.
*/
(function () {
  'use strict';

  /* ---------- download ---------- */
  function download(data, name, mime) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ---------- zip (stored, no compression) ---------- */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], cen = [], off = 0;
    function u16(x) { return [x & 255, (x >>> 8) & 255]; }
    function u32(x) { return [x & 255, (x >>> 8) & 255, (x >>> 16) & 255, (x >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
      var common = [].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      var loc = new Uint8Array([].concat(u32(0x04034b50), common));
      parts.push(loc, name, data);
      cen.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), common, u16(0), u16(0), u16(0), u32(0), u32(off))), name);
      off += loc.length + name.length + data.length;
    });
    var cenLen = cen.reduce(function (a, b) { return a + b.length; }, 0);
    var end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cenLen), u32(off), u16(0)));
    var list = parts.concat(cen, [end]), out = new Uint8Array(list.reduce(function (a, b) { return a + b.length; }, 0)), p = 0;
    list.forEach(function (b) { out.set(b, p); p += b.length; });
    return out;
  }

  /* ---------- xlsx ---------- */
  // cell: string | number | {v, s, f}. Styles: 1 bold, 2 percent 0.0%, 3 number 0.00, 4 big bold title, 5 whole number
  var STYLE = { bold: 1, pct: 2, num: 3, title: 4, int: 5 };
  function xe(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function colL(i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function sheetXML(rows, widths) {
    var body = rows.map(function (r, ri) {
      return '<row r="' + (ri + 1) + '">' + (r || []).map(function (c, ci) {
        if (c === null || c === undefined || c === '') return '';
        var ref = colL(ci) + (ri + 1), o = typeof c === 'object' ? c : { v: c };
        var s = o.s ? ' s="' + (typeof o.s === 'string' ? STYLE[o.s] : o.s) + '"' : '';
        if (o.f) return '<c r="' + ref + '"' + s + '><f>' + xe(o.f) + '</f>' + (typeof o.v === 'number' && isFinite(o.v) ? '<v>' + o.v + '</v>' : '') + '</c>';
        if (typeof o.v === 'number' && isFinite(o.v)) return '<c r="' + ref + '"' + s + '><v>' + o.v + '</v></c>';
        return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xe(o.v) + '</t></is></c>';
      }).join('') + '</row>';
    }).join('');
    var cols = widths ? '<cols>' + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + cols + '<sheetData>' + body + '</sheetData></worksheet>';
  }
  function xlsx(sheets) {
    var used = {};
    sheets = sheets.map(function (s, k) {
      var nm = String(s.name || 'Sheet' + (k + 1)).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31) || 'Sheet' + (k + 1);
      while (used[nm]) nm = nm.slice(0, 28) + '~' + k;
      used[nm] = 1;
      return { name: nm, xml: sheetXML(s.rows, s.widths) };
    });
    var ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + ct + '.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + ct + '.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + ct + '.worksheet+xml"/>'; }).join('') + '</Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + xe(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><calcPr fullCalcOnLoad="1"/></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0%"/><numFmt numFmtId="165" formatCode="0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/><xf numFmtId="164" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" xfId="0" applyNumberFormat="1"/><xf fontId="2" xfId="0" applyFont="1"/><xf numFmtId="1" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
    ].concat(sheets.map(function (s, i) { return { name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: s.xml }; }));
    return zip(files);
  }

  /* ---------- PDF from canvases (one JPEG image per A4 page) ---------- */
  function pdf(canvases) {
    var imgs = canvases.map(function (cv) {
      var bin = atob(cv.toDataURL('image/jpeg', 0.9).split(',')[1]), jpg = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) jpg[i] = bin.charCodeAt(i);
      return { jpg: jpg, w: cv.width, h: cv.height };
    });
    var pw = 595.28, ph = 841.89;
    var enc = new TextEncoder(), chunks = [], offs = [], len = 0;
    function put(x) { var b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; }
    function obj(id, body, stream) { offs[id] = len; put(id + ' 0 obj\n' + body + '\n'); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); }
    var content = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q', k = imgs.length, info = 3 + 3 * k, size = info + 1;
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + imgs.map(function (m, i) { return (3 + 3 * i) + ' 0 R'; }).join(' ') + '] /Count ' + k + ' >>');
    imgs.forEach(function (m, i) {
      var pg = 3 + 3 * i;
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + (pg + 2) + ' 0 R >> >> /Contents ' + (pg + 1) + ' 0 R >>');
      obj(pg + 1, '<< /Length ' + content.length + ' >>', enc.encode(content));
      obj(pg + 2, '<< /Type /XObject /Subtype /Image /Width ' + m.w + ' /Height ' + m.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + m.jpg.length + ' >>', m.jpg);
    });
    obj(info, '<< /Producer (Speculative Design studio worksheet) >>');
    var xref = len;
    var xr = 'xref\n0 ' + size + '\n0000000000 65535 f \n';
    for (var i = 1; i < size; i++) xr += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    put(xr);
    put('trailer\n<< /Size ' + size + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    var out = new Uint8Array(len), p = 0; chunks.forEach(function (b) { out.set(b, p); p += b.length; });
    return out;
  }

  /* ---------- A4 page drawing ---------- */
  // opts: {font: {display, body}, color: {ink, muted, line, accent}, runHead}
  function pager(opts) {
    var W = 1240, H = 1754, L = 96, R = W - 96, BOT = H - 120;
    var C = opts.color, P = { pages: [], g: null, y: 0, W: W, H: H, L: L, R: R, BOT: BOT };
    P.font = function (w, s, kind) { return w + ' ' + s + 'px ' + (kind === 'body' ? opts.font.body : opts.font.display) + ", 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', Arial, sans-serif"; };
    P.fit = function (s, max) { s = String(s); var g = P.g; if (g.measureText(s).width <= max) return s; while (s.length > 1 && g.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; };
    P.txt = function (s, x, y, font, col, align, max) { var g = P.g; g.font = font; g.fillStyle = col || C.ink; g.textAlign = align || 'left'; g.fillText(max ? P.fit(s, max) : s, x, y); };
    P.wrap = function (s, x, y, font, col, max, lh) { // returns new y
      var g = P.g; g.font = font; var words = String(s).split(/\s+/), line = '';
      words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { P.txt(line, x, y, font, col); y += lh; line = w; } else line = t; });
      if (line) { P.txt(line, x, y, font, col); y += lh; }
      return y;
    };
    P.line = function (x1, y1, x2, y2, col, w) { var g = P.g; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    P.newPage = function () {
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H; P.pages.push(cv); P.g = cv.getContext('2d'); P.g.fillStyle = '#fff'; P.g.fillRect(0, 0, W, H);
      if (P.pages.length > 1) { P.y = 100; P.txt(opts.runHead || '', L, P.y, P.font(700, 22), C.ink, 'left', R - L - 200); P.y += 16; P.line(L, P.y, R, P.y, C.accent, 2); P.y += 30; }
    };
    P.ensure = function (h) { if (P.y + h > BOT) P.newPage(); };
    P.footer = function (note) {
      P.pages.forEach(function (cv, i) { P.g = cv.getContext('2d'); P.txt(note, L, H - 70, P.font(400, 16, 'body'), C.muted, 'left', R - L - 140); P.txt('Page ' + (i + 1) + ' of ' + P.pages.length, R, H - 70, P.font(400, 16, 'body'), C.muted, 'right'); });
    };
    return P;
  }

  /* ---------- presentation overlay ---------- */
  var css = '.sk-deck{position:fixed;inset:0;z-index:1000;background:var(--paper);color:var(--ink);font-family:var(--body);display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding:clamp(16px,3vw,40px) clamp(16px,5vw,72px)}' +
    '.sk-deck[hidden]{display:none}' +
    '.sk-top{display:flex;justify-content:space-between;gap:16px;align-items:baseline;border-bottom:2px solid var(--accent);padding-bottom:12px}' +
    '.sk-top h2{font-family:var(--display);font-size:clamp(22px,2.6vw,40px);margin:0;overflow-wrap:anywhere}' +
    '.sk-top p{font-family:var(--mono);color:var(--muted);white-space:nowrap;margin:0}' +
    '.sk-stage{overflow:auto;display:grid;align-content:center;gap:clamp(14px,2vw,28px);padding:clamp(12px,2vw,28px) 0}' +
    '.sk-stage>*{margin:0}' +
    '.sk-eyebrow{font-family:var(--mono);font-size:clamp(12px,1vw,15px);letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}' +
    '.sk-big{font-family:var(--display);font-weight:800;font-size:clamp(30px,4.4vw,68px);line-height:1.06;letter-spacing:-.02em;text-wrap:balance}' +
    '.sk-big b{color:var(--accent)}' +
    '.sk-sub{font-size:clamp(16px,1.6vw,24px);color:var(--muted);max-width:64ch;line-height:1.45}' +
    '.sk-two{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:clamp(20px,4vw,56px);align-items:center}' +
    '.sk-stage svg{display:block;width:100%;height:auto;max-height:64vh}' +
    '.sk-stage table{font-size:clamp(14px,1.35vw,20px)}' +
    '.sk-stage th,.sk-stage td{padding:clamp(6px,.8vw,12px) clamp(8px,1vw,14px)}' +
    '.sk-list{list-style:none;margin:0;padding:0;display:grid;gap:clamp(8px,1vw,14px);font-size:clamp(15px,1.5vw,22px)}' +
    '.sk-list li{padding:clamp(10px,1vw,16px) clamp(12px,1.2vw,18px);border-radius:10px;background:var(--sheet);border:1px solid var(--line)}' +
    '.sk-bars{display:grid;gap:clamp(10px,1.3vw,18px)}' +
    '.sk-bar{display:grid;grid-template-columns:minmax(5em,1fr) minmax(0,1.8fr) auto;gap:12px;align-items:center;font-size:clamp(15px,1.7vw,26px)}' +
    '.sk-bar .t{height:clamp(22px,2.6vw,40px);background:var(--grid,var(--line));border-radius:6px;overflow:hidden}' +
    '.sk-bar .f{height:100%;background:var(--ink)}' +
    '.sk-bar.sk-lead .f{background:var(--accent)}' +
    '.sk-bar .v{text-align:right;font-family:var(--mono);font-weight:600}' +
    '.sk-bar .n{overflow-wrap:anywhere;color:var(--ink)}' +
    '.sk-quote{font-family:var(--display);font-weight:700;font-size:clamp(24px,3.2vw,48px);line-height:1.15;text-wrap:balance;border-left:6px solid var(--accent);padding-left:clamp(14px,2vw,28px)}' +
    '.sk-nav{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:12px}' +
    '.sk-dots{display:flex;gap:8px}.sk-dots i{width:28px;height:4px;border-radius:2px;background:var(--line)}.sk-dots i.on{background:var(--accent)}' +
    '.sk-nav small{color:var(--muted);font-size:13px}.sk-nav .grp{display:flex;gap:8px}' +
    '@media(max-width:760px){.sk-two{grid-template-columns:minmax(0,1fr)}}';
  // opts: {title: () => string, slides: [(ctx) => html], context: () => any, btnClass: 'btn small'}
  function deck(opts) {
    if (!document.getElementById('sk-style')) { var st = document.createElement('style'); st.id = 'sk-style'; st.textContent = css; document.head.appendChild(st); }
    var bc = opts.btnClass || 'btn small';
    var el = document.createElement('div');
    el.className = 'sk-deck no-export'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Presentation');
    el.innerHTML = '<div class="sk-top"><h2></h2><p></p></div><div class="sk-stage"></div>' +
      '<div class="sk-nav"><div class="sk-dots"></div><small>Arrow keys to move · Esc to close</small><div class="grp">' +
      '<button type="button" class="' + bc + '" data-sk="prev">Previous</button><button type="button" class="' + bc + ' primary" data-sk="next">Next</button><button type="button" class="' + bc + '" data-sk="close">Close</button></div></div>';
    document.body.appendChild(el);
    var stage = el.querySelector('.sk-stage'), slide = 0, opener = null;
    function render() {
      var ctx = opts.context ? opts.context() : null;
      el.querySelector('.sk-top h2').textContent = opts.title();
      el.querySelector('.sk-top p').textContent = (slide + 1) + ' of ' + opts.slides.length;
      stage.innerHTML = opts.slides[slide](ctx); stage.scrollTop = 0;
      el.querySelector('.sk-dots').innerHTML = opts.slides.map(function (s, i) { return '<i class="' + (i === slide ? 'on' : '') + '"></i>'; }).join('');
      el.querySelector('[data-sk="prev"]').disabled = slide === 0;
      el.querySelector('[data-sk="next"]').disabled = slide === opts.slides.length - 1;
    }
    function go(d) { slide = Math.max(0, Math.min(opts.slides.length - 1, slide + d)); render(); }
    function open() {
      opener = document.activeElement; slide = 0; el.hidden = false; document.body.style.overflow = 'hidden'; render();
      el.querySelector('[data-sk="next"]').focus();
      try { var r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(function () {}); } catch (e) {}
    }
    function close() {
      el.hidden = true; document.body.style.overflow = '';
      try { if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); } catch (e) {}
      if (opener && opener.focus) opener.focus();
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sk]'); if (!b) return;
      if (b.dataset.sk === 'prev') go(-1); else if (b.dataset.sk === 'next') go(1); else close();
    });
    document.addEventListener('keydown', function (e) {
      if (el.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
    });
    return { open: open, close: close, go: go, el: el };
  }

  function bars(items) { // items: [{name, value, label}] sorted by caller; first is highlighted
    var max = Math.max.apply(null, items.map(function (x) { return x.value; }).concat([0.0001]));
    return '<div class="sk-bars">' + items.map(function (x, i) {
      return '<div class="sk-bar' + (i === 0 && x.value > 0 ? ' sk-lead' : '') + '"><span class="n">' + x.name + '</span><div class="t"><div class="f" style="width:' + (x.value / max * 100).toFixed(1) + '%"></div></div><span class="v">' + x.label + '</span></div>';
    }).join('') + '</div>';
  }

  window.StudioKit = { download: download, xlsx: xlsx, pdf: pdf, pager: pager, deck: deck, bars: bars, colL: colL };
})();
