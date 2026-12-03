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
    '@media(max-width:760px){.sk-two{grid-template-columns:minmax(0,1fr)}}' +
    /* survey section cards and dialogs */
    '.sk-survey{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}' +
    '.sk-scard{border:1px solid var(--line);border-radius:12px;padding:16px 18px;display:grid;gap:8px;align-content:start;background:var(--sheet)}' +
    '.sk-scard .k{font-family:var(--mono);font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--accent)}' +
    '.sk-scard h3{margin:0;font-family:var(--display);font-size:17px}' +
    '.sk-scard p{margin:0;font-size:14px;color:var(--muted);line-height:1.5}' +
    '.sk-scard .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;align-items:center}' +
    '.sk-flow{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:13px;color:var(--muted);margin:0}' +
    '.sk-flow b{color:var(--ink)}' +
    '.sk-modal{position:fixed;inset:0;z-index:1100;background:rgba(10,14,18,.45);display:grid;place-items:center;padding:16px}' +
    '.sk-modal[hidden]{display:none}' +
    '.sk-mcard{background:var(--sheet);color:var(--ink);border-radius:14px;max-width:780px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:24px;display:grid;gap:14px;font-family:var(--body);box-shadow:0 20px 60px rgba(0,0,0,.25)}' +
    '.sk-mhead{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}' +
    '.sk-mhead h2{font-family:var(--display);margin:0;font-size:22px}' +
    '.sk-mmeta,.sk-mnote{color:var(--muted);font-size:13px;margin:0}' +
    '.sk-mopts{display:flex;flex-wrap:wrap;gap:4px 18px}' +
    '.sk-mopts label{display:inline-flex;gap:8px;align-items:center;font-size:14px;min-height:36px;cursor:pointer}' +
    '.sk-mopts input{width:18px;height:18px;accent-color:var(--accent)}' +
    '.sk-steps{margin:0;padding-left:20px;display:grid;gap:6px;font-size:14px;line-height:1.5}' +
    '.sk-macts{display:flex;flex-wrap:wrap;gap:10px;align-items:center}' +
    '.sk-macts a{font-weight:600;color:var(--accent)}' +
    '.sk-mmsg{font-size:13px;color:var(--muted)}' +
    '.sk-mcard pre{max-height:260px;overflow:auto;background:var(--paper);border-radius:8px;padding:12px;font:12px/1.5 var(--mono);white-space:pre;margin:8px 0 0}' +
    '.sk-mcard summary{cursor:pointer;font-weight:600;font-size:14px}';
  function ensureStyle() { if (!document.getElementById('sk-style')) { var st = document.createElement('style'); st.id = 'sk-style'; st.textContent = css; document.head.appendChild(st); } }
  // opts: {title: () => string, slides: [(ctx) => html], context: () => any, btnClass: 'btn small'}
  function deck(opts) {
    ensureStyle();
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

  /* ---------- Questionnaire page: shows only the questionnaire ----------
     The questions come from a shared link (#take=…) or, on the researcher's own device, from the Analysis page.
     On-device answers are queued and picked up by the Analysis page; link answers become an answer code. */
  function questionnairePage(o) {
    ensureStyle();
    var tool = o.tool, SPECKEY = 'sd-spec-' + tool, INBOX = 'sd-inbox-' + tool, mount = o.mount;
    function stored() { try { return JSON.parse(localStorage.getItem(SPECKEY) || 'null'); } catch (e) { return null; } }
    function waiting() { try { return JSON.parse(localStorage.getItem(INBOX) || '[]').length; } catch (e) { return 0; } }
    var sv = survey({ tool: tool, btnClass: o.btnClass || '', finishLabel: 'Finish',
      spec: function () { return stored() || { title: '', sections: [] }; },
      onClose: card,
      onAnswers: function (list) {
        var sp = stored(), keys = sv.keysOf(sp), h = sv.specHash(sp), q = [];
        try { q = JSON.parse(localStorage.getItem(INBOX) || '[]'); } catch (e) { q = []; }
        list.forEach(function (r) { q.push('SDS-' + tool + '-' + b64e(JSON.stringify({ h: h, f: r.fields, v: keys.map(function (k) { return r.a[k] == null ? null : r.a[k]; }), t: r.at }))); });
        try { localStorage.setItem(INBOX, JSON.stringify(q)); } catch (e) { return 'Your browser blocked saving. Please tell the researcher.'; }
        return 'Your answers are saved on this device. Pass it to the next person, or tap Finish.';
      } });
    function card() {
      if (!mount) return;
      var sp = stored(), n = waiting();
      if (!sp || !sp.sections || !sp.sections.length) {
        mount.innerHTML = '<div class="sk-qcard"><h2>No questionnaire on this device yet</h2>' +
          '<p><b>Answering a survey?</b> Open the link you were given: it contains the questions.</p>' +
          '<p><b>Running the study?</b> Set up the items on the <a href="' + escS(o.analysisUrl) + '">Analysis page</a> first. Its questionnaire then appears here on this device, ready to pass around. To reach other devices, use <b>Share a link</b> on the Analysis page.</p></div>';
        return;
      }
      var nq = sv.keysOf(sp).length;
      mount.innerHTML = '<div class="sk-qcard"><span class="k">Ready on this device</span><h2>' + escS(sp.title) + '</h2>' +
        '<p>' + nq + ' question' + (nq === 1 ? '' : 's') + ' in ' + sp.sections.length + ' part' + (sp.sections.length === 1 ? '' : 's') + '. Each person answers in turn; answers are saved on this device and appear on the <a href="' + escS(o.analysisUrl) + '">Analysis page</a> of this browser.</p>' +
        '<div class="acts"><button type="button" class="sk-rbtn pri" data-qp="start">Start the questionnaire</button></div>' +
        '<p class="sk-qn">' + (n ? n + ' answer' + (n === 1 ? '' : 's') + ' waiting to be picked up by the Analysis page.' : 'No answers waiting.') + ' To collect on other devices, use <b>Share a link</b> on the Analysis page.</p></div>';
    }
    if (mount) mount.addEventListener('click', function (e) { if (e.target.closest('[data-qp="start"]')) sv.start(); });
    window.addEventListener('storage', function (e) { if (e.key === SPECKEY || e.key === INBOX) card(); });
    card();
    return sv;
  }

  /* ---------- Study flow bar: Set up → Collect → Check → Results → Report ----------
     steps: [{id, label, status: () => string}] — id is the element that starts the stage. */
  function flowBar(o) {
    var bar = o.mount; if (!bar) return;
    bar.innerHTML = o.steps.map(function (st, i) {
      return '<a href="#' + st.id + '" data-i="' + i + '"><span class="n">' + (i + 1) + '</span><b>' + escS(st.label) + '</b><small></small></a>';
    }).join('');
    var links = Array.prototype.slice.call(bar.querySelectorAll('a'));
    function status() { o.steps.forEach(function (st, i) { var t = ''; try { t = st.status ? st.status() : ''; } catch (e) { } links[i].querySelector('small').textContent = t || ' '; }); }
    function current() {
      var top = bar.getBoundingClientRect().bottom + 24, cur = 0;
      o.steps.forEach(function (st, i) { var el = document.getElementById(st.id); if (el && el.getBoundingClientRect().top <= top) cur = i; });
      if (window.scrollY > 40 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = o.steps.length - 1;
      links.forEach(function (a, i) { a.classList.toggle('on', i === cur); a.classList.toggle('done', i < cur); if (i === cur) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
    }
    var raf = 0;
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; current(); }); }, { passive: true });
    bar.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-i]'); if (!a) return; e.preventDefault();
      var el = document.getElementById(o.steps[+a.dataset.i].id); if (!el) return;
      var y = el.getBoundingClientRect().top + window.scrollY - bar.offsetHeight - 16;
      window.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    status(); current(); setInterval(status, 1200);
    return { refresh: function () { status(); current(); } };
  }
  // number parsing for survey answers: "9 strong" → 9, "◀ 5" → 5, "" → null
  function leadNum(x) { var m = String(x == null ? '' : x).match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; }

  /* ---------- On-page questionnaire: answer on this device, or share a link and collect answer codes ---------- */
  // opts: {tool: 'kano', mount: element, btnClass, spec: () => spec, onAnswers: (list) => message}
  // spec: {title, intro, fields: [{key, label, type: 'text'|'select', options, required}],
  //        sections: [{title, help, questions: [{key, label, help, type: 'choice'|'scale'|'pair', options, lo, hi, loLabel, hiLabel, a, b, required}]}]}
  // Answers: choice → option text, scale → number, pair → slider position −8..8 (negative = left item matters more).
  var PAIRWORD = { 2: 'equal to moderately', 3: 'moderately', 4: 'moderately to strongly', 5: 'strongly', 6: 'strongly to very strongly', 7: 'very strongly', 8: 'very to extremely', 9: 'extremely' };
  var surveyCss = '.sk-live{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 24px;align-items:center;padding:18px 20px;border-radius:12px;background:var(--accent-soft,var(--acc-soft,var(--paper)));border:1px solid var(--accent);margin:0 0 14px}' +
    '.sk-live .k{font-family:var(--mono,monospace);font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--accent)}' +
    '.sk-live h3{margin:4px 0;font-family:var(--display);font-size:19px}.sk-live p{margin:0;font-size:14px;color:var(--muted);line-height:1.5}' +
    '.sk-live .acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}.sk-live .n{font-size:13px;color:var(--muted);margin-top:6px}' +
    '@media(max-width:760px){.sk-live{grid-template-columns:minmax(0,1fr)}.sk-live .acts{justify-content:flex-start}}' +
    '.sk-run{position:fixed;inset:0;z-index:1200;background:var(--paper);color:var(--ink);overflow:auto;font-family:var(--body)}.sk-run[hidden]{display:none}' +
    '.sk-rin{max-width:720px;margin:0 auto;padding:clamp(18px,4vw,40px) 16px 130px}' +
    '.sk-rtop{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:8px;font-size:13px;color:var(--muted)}' +
    '.sk-rbar{height:6px;background:var(--line);border-radius:3px;overflow:hidden;margin-bottom:26px}.sk-rbar i{display:block;height:100%;background:var(--accent);transition:width .3s}' +
    '.sk-rin h1{font-family:var(--display);font-size:clamp(26px,5vw,40px);margin:0 0 10px;line-height:1.15}' +
    '.sk-rin h2{font-family:var(--display);font-size:clamp(20px,3.6vw,28px);margin:0 0 6px;line-height:1.2}' +
    '.sk-rhelp{color:var(--muted);margin:0 0 20px;white-space:pre-line;line-height:1.6}' +
    '.sk-q{background:var(--sheet);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin-bottom:14px}' +
    '.sk-q.sk-miss{border-color:#B3261E;box-shadow:0 0 0 2px rgba(179,38,30,.15)}' +
    '.sk-ql{font-weight:600;margin:0 0 10px;line-height:1.45}.sk-qh{color:var(--muted);font-size:14px;margin:-6px 0 10px}' +
    '.sk-opts{display:flex;flex-wrap:wrap;gap:8px}' +
    '.sk-run .sk-opt{font:inherit;font-size:15px;min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--line);background:var(--sheet);color:var(--ink);cursor:pointer;transform:none;box-shadow:none}' +
    '.sk-run .sk-opt:hover{border-color:var(--accent);background:var(--sheet);color:var(--ink)}' +
    '.sk-run .sk-opt[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}' +
    '.sk-opts.num{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:6px}.sk-opts.num .sk-opt{padding:8px 0;text-align:center;min-width:0}' +
    '.sk-ends{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--muted);margin-top:6px}' +
    '.sk-field{display:grid;gap:6px;margin-bottom:16px}.sk-field label{font-weight:600;font-size:14px}' +
    '.sk-field input,.sk-field select{font:inherit;font-size:16px;color:var(--ink);background:var(--sheet);border:1px solid var(--line);border-radius:10px;padding:11px 12px;width:100%;box-sizing:border-box}' +
    '.sk-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.2fr) minmax(0,1fr);gap:10px;align-items:center}' +
    '.sk-pair b{font-family:var(--display);overflow-wrap:anywhere}.sk-pair b+input+b{text-align:right}.sk-pair input{width:100%}' +
    '.sk-pv{margin:8px 0 0;font-size:14px;color:var(--muted)}.sk-pv b{color:var(--ink)}' +
    '.sk-pticks{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);padding:0 4px}' +
    '@media(max-width:520px){.sk-pair{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.sk-pair input{grid-column:1/-1;grid-row:2}}' +
    '.sk-rnav{position:fixed;left:0;right:0;bottom:0;background:var(--sheet);border-top:1px solid var(--line);padding:12px 16px;z-index:1201}' +
    '.sk-rnav>div{max-width:720px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;gap:10px}' +
    '.sk-run .sk-rbtn{font:inherit;font-weight:600;font-size:15px;min-height:46px;padding:0 22px;border-radius:999px;border:1px solid var(--line);background:var(--sheet);color:var(--ink);cursor:pointer}' +
    '.sk-run .sk-rbtn.pri{background:var(--accent);border-color:var(--accent);color:#fff}.sk-run .sk-rbtn:disabled{opacity:.4;cursor:default}' +
    '.sk-rmsg{color:#B3261E;font-size:14px;min-height:1.3em;margin:0 0 8px}' +
    '.sk-code{width:100%;box-sizing:border-box;min-height:120px;font:12px/1.45 var(--mono,monospace);word-break:break-all;border:1px solid var(--line);border-radius:10px;padding:10px;background:var(--paper);color:var(--ink)}' +
    '.sk-done{display:grid;gap:14px}.sk-done .acts{display:flex;flex-wrap:wrap;gap:10px}' +
    '.sk-qcard{background:var(--sheet);border:1px solid var(--line);border-radius:16px;padding:clamp(20px,4vw,32px);display:grid;gap:12px}' +
    '.sk-qcard .k{font-family:var(--mono,monospace);font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--accent)}' +
    '.sk-qcard h2{margin:0;font-family:var(--display);font-size:clamp(22px,4vw,30px)}.sk-qcard p{margin:0;line-height:1.6}.sk-qcard a{color:var(--accent);font-weight:600}' +
    '.sk-qcard .acts{display:flex;flex-wrap:wrap;gap:10px}.sk-qn{font-size:14px;color:var(--muted)}' +
    '.sk-qcard .sk-rbtn{font:inherit;font-weight:600;font-size:16px;min-height:50px;padding:0 26px;border-radius:999px;border:1px solid var(--accent);background:var(--accent);color:#fff;cursor:pointer}';
  function b64e(str) { var b = new TextEncoder().encode(str), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; var bin = atob(str), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return new TextDecoder().decode(b); }
  function bytesB64(b) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64Bytes(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; var bin = atob(str), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }
  function packLink(obj) {   // shorter links with deflate where the browser supports it
    var json = JSON.stringify(obj);
    if (typeof CompressionStream === 'undefined') return Promise.resolve('j' + b64e(json));
    var cs = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Response(cs).arrayBuffer().then(function (ab) { return 'z' + bytesB64(new Uint8Array(ab)); }, function () { return 'j' + b64e(json); });
  }
  function unpackLink(s) {
    if (s.charAt(0) === 'j') return Promise.resolve(JSON.parse(b64d(s.slice(1))));
    var ds = new Blob([b64Bytes(s.slice(1))]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(ds).text().then(JSON.parse);
  }
  function keysOf(spec) { var k = []; spec.sections.forEach(function (s) { s.questions.forEach(function (q) { k.push(q.key); }); }); return k; }
  function specHash(spec) { var s = keysOf(spec).join('\n'), h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function escS(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function survey(opts) {
    ensureStyle();
    if (!document.getElementById('sk-survey-style')) { var st = document.createElement('style'); st.id = 'sk-survey-style'; st.textContent = surveyCss; document.head.appendChild(st); }
    var bc = opts.btnClass || '', tool = opts.tool;
    var run = document.createElement('div'); run.className = 'sk-run no-export'; run.hidden = true;
    run.setAttribute('role', 'dialog'); run.setAttribute('aria-modal', 'true'); run.setAttribute('aria-label', 'Questionnaire');
    document.body.appendChild(run);
    var R = null;   // {spec, mode: 'local'|'remote', page, f, a, count}
    function totalPages() { return R.spec.sections.length + 1; }
    function qHTML(q) {
      var v = R.a[q.key], h = '<div class="sk-q" data-q="' + escS(q.key) + '"><p class="sk-ql">' + escS(q.label) + (q.required === false ? ' <span style="font-weight:400;color:var(--muted)">(optional)</span>' : '') + '</p>' + (q.help ? '<p class="sk-qh">' + escS(q.help) + '</p>' : '');
      if (q.type === 'choice') h += '<div class="sk-opts">' + q.options.map(function (o) { return '<button type="button" class="sk-opt" data-v="' + escS(o) + '" aria-pressed="' + (v === o) + '">' + escS(o) + '</button>'; }).join('') + '</div>';
      else if (q.type === 'scale') {
        var n = q.hi - q.lo + 1, nums = []; for (var i = q.lo; i <= q.hi; i++) nums.push(i);
        h += '<div class="sk-opts num" style="--n:' + Math.min(n, 11) + '">' + nums.map(function (x) { return '<button type="button" class="sk-opt" data-v="' + x + '" aria-pressed="' + (v === x) + '">' + x + '</button>'; }).join('') + '</div>' +
          (q.loLabel || q.hiLabel ? '<div class="sk-ends"><span>' + escS(q.lo + ' = ' + (q.loLabel || '')) + '</span><span>' + escS(q.hi + ' = ' + (q.hiLabel || '')) + '</span></div>' : '');
      }
      else if (q.type === 'pair') {
        h += '<div class="sk-pair"><b>' + escS(q.a) + '</b><input type="range" min="-8" max="8" step="1" value="' + (v == null ? 0 : v) + '" aria-label="' + escS(q.a + ' versus ' + q.b) + '"><b>' + escS(q.b) + '</b></div>' +
          '<div class="sk-pticks" aria-hidden="true"><span>9</span><span>7</span><span>5</span><span>3</span><span>1</span><span>3</span><span>5</span><span>7</span><span>9</span></div>' +
          '<p class="sk-pv">' + pairText(q, v) + '</p><div class="sk-opts" style="margin-top:8px"><button type="button" class="sk-opt" data-eq="1" aria-pressed="' + (v === 0) + '">They matter equally</button></div>';
      }
      return h + '</div>';
    }
    function pairText(q, v) {
      if (v == null) return 'Move the slider toward the item that matters more, or choose “They matter equally”.';
      if (v === 0) return '<b>Equal</b>: both matter the same.';
      var m = 1 + Math.abs(v); return '<b>' + escS(v < 0 ? q.a : q.b) + '</b> matters ' + PAIRWORD[m] + ' more (' + m + ').';
    }
    function findQ(key) { var r = null; R.spec.sections.forEach(function (s) { s.questions.forEach(function (q) { if (q.key === key) r = q; }); }); return r; }
    function render() {
      var p = R.page, n = totalPages(), sp = R.spec, h = '';
      var head = '<div class="sk-rtop"><span>' + escS(sp.title) + '</span>' + (R.mode === 'local' && p <= sp.sections.length ? '<button type="button" class="sk-rbtn" data-r="close" style="min-height:36px;padding:0 14px">Close</button>' : '') + '</div>' +
        '<div class="sk-rbar"><i style="width:' + (Math.min(p, n) / n * 100).toFixed(1) + '%"></i></div>';
      var nav = '';
      if (p === 0) {
        h = '<h1>' + escS(sp.title) + '</h1><p class="sk-rhelp">' + escS(sp.intro || '') + '</p>' +
          (sp.fields || []).map(function (f) {
            var v = R.f[f.key] || '', id = 'skf-' + f.key;
            return '<div class="sk-field"><label for="' + id + '">' + escS(f.label) + (f.required ? '' : ' <span style="font-weight:400;color:var(--muted)">(optional)</span>') + '</label>' +
              (f.type === 'select' ? '<select id="' + id + '" data-f="' + f.key + '"><option value="">Choose…</option>' + f.options.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + escS(o) + '</option>'; }).join('') + '</select>'
                : '<input id="' + id + '" data-f="' + f.key + '" value="' + escS(v) + '" maxlength="60" autocomplete="off">') + '</div>';
          }).join('') + '<p class="sk-rhelp">' + sp.sections.length + ' part' + (sp.sections.length === 1 ? '' : 's') + ' · ' + keysOf(sp).length + ' questions</p>';
        nav = '<span></span><button type="button" class="sk-rbtn pri" data-r="next">Start</button>';
      } else if (p <= sp.sections.length) {
        var s = sp.sections[p - 1];
        h = '<p class="sk-rtop" style="margin:0 0 6px">Part ' + p + ' of ' + sp.sections.length + '</p><h2>' + escS(s.title) + '</h2>' + (s.help ? '<p class="sk-rhelp">' + escS(s.help) + '</p>' : '<div style="height:12px"></div>') + s.questions.map(qHTML).join('');
        nav = '<button type="button" class="sk-rbtn" data-r="back">Back</button><button type="button" class="sk-rbtn pri" data-r="next">' + (p === sp.sections.length ? 'Submit' : 'Next') + '</button>';
      } else if (R.mode === 'local') {
        h = '<div class="sk-done"><h1>Thank you!</h1><p class="sk-rhelp">' + escS(R.saved || 'Your answers have been added.') + '</p><p class="sk-rhelp">' + R.count + ' person' + (R.count === 1 ? '' : 's') + ' answered on this device in this session.</p>' +
          '<div class="acts"><button type="button" class="sk-rbtn pri" data-r="again">Next person</button><button type="button" class="sk-rbtn" data-r="close">' + escS(opts.finishLabel || 'Finish and see the results') + '</button></div></div>';
      } else {
        h = '<div class="sk-done"><h1>Thank you!</h1><p class="sk-rhelp">Your answers are <b>not sent automatically</b>. Copy this answer code and send it to the person who shared the questionnaire (chat, email or LMS), or download it as a file.</p>' +
          '<textarea class="sk-code" readonly>' + escS(R.code) + '</textarea><div class="acts"><button type="button" class="sk-rbtn pri" data-r="copy">Copy answer code</button><button type="button" class="sk-rbtn" data-r="dl">Download as file</button></div><p class="sk-rmsg" style="color:var(--muted)" role="status"></p></div>';
      }
      run.innerHTML = '<div class="sk-rin">' + head + '<p class="sk-rmsg" role="alert"></p>' + h + '</div>' + (nav ? '<div class="sk-rnav"><div>' + nav + '</div></div>' : '');
      run.scrollTop = 0;
      var first = run.querySelector('[data-f], .sk-opt, input[type=range]'); if (p === 0 && first) first.focus();
    }
    function missing() {
      var p = R.page, miss = [];
      if (p === 0) (R.spec.fields || []).forEach(function (f) { if (f.required && !String(R.f[f.key] || '').trim()) miss.push('field'); });
      else R.spec.sections[p - 1].questions.forEach(function (q) { if (q.required !== false && R.a[q.key] == null) { miss.push(q.key); var el = run.querySelector('[data-q="' + (window.CSS && CSS.escape ? CSS.escape(q.key) : q.key) + '"]'); if (el) el.classList.add('sk-miss'); } });
      return miss;
    }
    function codeFor(rec) { return 'SDS-' + tool + '-' + b64e(JSON.stringify({ h: specHash(R.spec), f: rec.f, v: keysOf(R.spec).map(function (k) { return rec.a[k] == null ? null : rec.a[k]; }), t: rec.at })); }
    function submit() {
      var rec = { f: R.f, a: R.a, at: new Date().toISOString() };
      if (R.mode === 'local') { R.saved = opts.onAnswers([{ fields: rec.f, a: rec.a, at: rec.at }]) || ''; R.count += 1; }
      else R.code = codeFor(rec);
      R.page += 1; render();
    }
    run.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var qd = b.closest('[data-q]');
      if (qd && b.classList.contains('sk-opt')) {
        var q = findQ(qd.dataset.q);
        if (b.dataset.eq) { R.a[q.key] = 0; qd.querySelector('input[type=range]').value = 0; }
        else R.a[q.key] = q.type === 'scale' ? Number(b.dataset.v) : b.dataset.v;
        qd.classList.remove('sk-miss');
        qd.querySelectorAll('.sk-opt').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        if (q.type === 'pair') qd.querySelector('.sk-pv').innerHTML = pairText(q, R.a[q.key]);
        return;
      }
      var act = b.dataset.r, msgEl = run.querySelector('.sk-rmsg');
      if (act === 'next') {
        if (missing().length) { msgEl.textContent = R.page === 0 ? 'Please fill in the required fields.' : 'Please answer every question on this page.'; return; }
        if (R.page === R.spec.sections.length) submit(); else { R.page += 1; render(); }
      }
      else if (act === 'back') { R.page = Math.max(0, R.page - 1); render(); }
      else if (act === 'again') { R.f = {}; R.a = {}; R.page = 0; R.saved = ''; render(); }
      else if (act === 'close') { run.hidden = true; document.body.style.overflow = ''; if (R.mode === 'remote') location.hash = ''; if (opts.onClose) opts.onClose(); }
      else if (act === 'copy') {
        var ta = run.querySelector('.sk-code'), m = run.querySelectorAll('.sk-rmsg')[1];
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(R.code).then(function () { m.textContent = 'Copied. Now paste it in a message to the researcher.'; }, function () { ta.select(); m.textContent = 'Select the code and copy it by hand.'; });
        else { ta.select(); m.textContent = 'Select the code and copy it by hand.'; }
      }
      else if (act === 'dl') download(R.code, 'answer-code-' + tool + '.txt', 'text/plain;charset=utf-8');
    });
    run.addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset.f) { R.f[t.dataset.f] = t.value; return; }
      var qd = t.closest('[data-q]'); if (!qd || t.type !== 'range') return;
      var q = findQ(qd.dataset.q); R.a[q.key] = Number(t.value); qd.classList.remove('sk-miss');
      qd.querySelector('.sk-pv').innerHTML = pairText(q, R.a[q.key]);
      qd.querySelector('[data-eq]').setAttribute('aria-pressed', String(R.a[q.key] === 0));
    });
    run.addEventListener('change', function (e) { if (e.target.dataset.f) R.f[e.target.dataset.f] = e.target.value; });
    function start(spec, mode) {
      R = { spec: spec, mode: mode, page: 0, f: {}, a: {}, count: R && R.mode === 'local' ? R.count : 0 };
      if (!keysOf(spec).length) { alert('There are no questions yet. Set up the items first.'); return; }
      run.hidden = false; document.body.style.overflow = 'hidden'; render();
    }
    // ----- share link and answer codes -----
    var modal = document.createElement('div'); modal.className = 'sk-modal no-export'; modal.hidden = true;
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
    document.body.appendChild(modal);
    function openModal(html) { modal.innerHTML = '<div class="sk-mcard">' + html + '</div>'; modal.hidden = false; document.body.style.overflow = 'hidden'; var f = modal.querySelector('textarea,button'); if (f) f.focus(); }
    function closeModal() { modal.hidden = true; document.body.style.overflow = ''; }
    modal.addEventListener('click', function (e) {
      if (e.target === modal) { closeModal(); return; }
      var b = e.target.closest('[data-skm]'); if (!b) return;
      var msg = modal.querySelector('.sk-mmsg');
      if (b.dataset.skm === 'close') closeModal();
      else if (b.dataset.skm === 'copylink') {
        var t = modal.querySelector('textarea').value;
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { msg.textContent = 'Link copied. Share it with your respondents.'; }, function () { modal.querySelector('textarea').select(); msg.textContent = 'Select the link and copy it by hand.'; });
        else { modal.querySelector('textarea').select(); msg.textContent = 'Select the link and copy it by hand.'; }
      }
      else if (b.dataset.skm === 'try') { closeModal(); window.open(modal.querySelector('textarea').value, '_blank', 'noopener'); }
      else if (b.dataset.skm === 'import') { msg.textContent = importCodes(modal.querySelector('textarea').value); }
    });
    modal.addEventListener('change', function (e) {
      if (e.target.type !== 'file') return;
      var files = Array.prototype.slice.call(e.target.files || []), ta = modal.querySelector('textarea');
      Promise.all(files.map(function (f) { return f.text(); })).then(function (txts) { ta.value = (ta.value ? ta.value + '\n' : '') + txts.join('\n'); e.target.value = ''; });
    });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (!modal.hidden) closeModal(); });
    function shareLink() {
      var spec = opts.spec(); spec.tool = tool;
      if (!keysOf(spec).length) { alert('There are no questions yet. Set up the items first.'); return; }
      packLink(spec).then(function (p) {
        var url = (opts.questionnaireUrl ? new URL(opts.questionnaireUrl, location.href).href.split('#')[0] : location.href.split('#')[0]) + '#take=' + p;
        openModal('<div class="sk-mhead"><div><h2>Share the questionnaire</h2><p class="sk-mmeta">' + escS(spec.title) + ' · ' + keysOf(spec).length + ' questions</p></div><button type="button" class="' + bc + '" data-skm="close">Close</button></div>' +
          '<ol class="sk-steps"><li>Send this link to your respondents (chat, email, LMS or a QR code).</li><li>Each person answers on their own phone or computer. At the end they get an <b>answer code</b>.</li><li>They send the code back to you. Click <b>Paste answer codes</b> on this page to add everyone at once.</li></ol>' +
          '<textarea class="sk-code" readonly style="min-height:90px">' + escS(url) + '</textarea>' +
          '<div class="sk-macts"><button type="button" class="' + bc + ' primary" data-skm="copylink">Copy link</button><button type="button" class="' + bc + '" data-skm="try">Try it yourself</button><span class="sk-mmsg" role="status"></span></div>' +
          '<p class="sk-mnote">The questions travel inside the link, so nothing is stored online. If you change the items later, share a new link: answer codes only match the questionnaire they were made for.</p>');
      });
    }
    function openPaste() {
      openModal('<div class="sk-mhead"><div><h2>Paste answer codes</h2><p class="sk-mmeta">Codes start with SDS-' + tool + '-. Paste as many as you like, one per line.</p></div><button type="button" class="' + bc + '" data-skm="close">Close</button></div>' +
        '<textarea class="sk-code" style="min-height:180px" placeholder="SDS-' + tool + '-…"></textarea>' +
        '<div class="sk-macts"><button type="button" class="' + bc + ' primary" data-skm="import">Add these answers</button><label class="' + bc + '" style="display:inline-flex;align-items:center;cursor:pointer">Or choose code files<input type="file" accept=".txt,text/plain" multiple hidden></label><span class="sk-mmsg" role="status"></span></div>');
    }
    function importCodes(text) {
      var r = parseCodes(text);
      if (r.list.length && !modal.hidden) modal.querySelector('textarea').value = '';
      return r.msg;
    }
    function parseCodes(text) {
      var spec = opts.spec(), keys = keysOf(spec), h = specHash(spec), list = [], other = 0, stale = 0, bad = 0, seen = {};
      var re = /SDS-([a-z]+)-([A-Za-z0-9_-]+)/g, m;
      while ((m = re.exec(text))) {
        if (seen[m[2]]) continue; seen[m[2]] = 1;
        if (m[1] !== tool) { other += 1; continue; }
        try {
          var d = JSON.parse(b64d(m[2]));
          if (d.h !== h || !Array.isArray(d.v) || d.v.length !== keys.length) { stale += 1; continue; }
          var a = {}; keys.forEach(function (k, i) { if (d.v[i] != null) a[k] = d.v[i]; });
          list.push({ fields: d.f || {}, a: a, at: d.t });
        } catch (err) { bad += 1; }
      }
      var out = list.length ? (opts.onAnswers(list) || ('Added ' + list.length + ' response' + (list.length === 1 ? '' : 's') + '.')) : 'No usable answer codes found.';
      if (stale) out += ' ' + stale + ' code' + (stale === 1 ? ' was' : 's were') + ' made for a different version of this questionnaire (the items changed) and skipped.';
      if (other) out += ' ' + other + ' code' + (other === 1 ? ' belongs' : 's belong') + ' to a different worksheet.';
      if (bad) out += ' ' + bad + ' code' + (bad === 1 ? ' was' : 's were') + ' damaged (copied only partly?).';
      return { list: list, msg: out };
    }
    // ----- on-device hand-off between the Questionnaire page and the Analysis page (same browser) -----
    var SPECKEY = 'sd-spec-' + tool, INBOX = 'sd-inbox-' + tool, lastSpec = '';
    function publish() {
      if (!opts.publish) return;
      try { var sp = opts.spec(); sp.tool = tool; var j = JSON.stringify(sp); if (j !== lastSpec) { localStorage.setItem(SPECKEY, j); lastSpec = j; } } catch (e) { }
    }
    function drainInbox() {
      if (!opts.inbox) return;
      var codes = [];
      try { codes = JSON.parse(localStorage.getItem(INBOX) || '[]'); } catch (e) { codes = []; }
      if (!codes.length) return;
      try { localStorage.removeItem(INBOX); } catch (e) { }
      var r = parseCodes(codes.join('\n'));
      if (opts.notify) opts.notify(r.list.length ? 'From the Questionnaire page on this device: ' + r.msg : r.msg);
    }
    if (opts.publish) { setTimeout(publish, 50); setInterval(publish, 1500); }
    if (opts.inbox) {
      setTimeout(drainInbox, 300);
      window.addEventListener('storage', function (e) { if (e.key === INBOX && e.newValue) drainInbox(); });
      window.addEventListener('focus', drainInbox);
    }
    if (opts.mount) {
      opts.mount.innerHTML = '<div class="sk-live"><div><span class="k">On this page · recommended</span><h3>Answer the questionnaire here</h3>' +
        '<p>Open a clean questionnaire on this device and pass it around: each submission goes straight into the analysis. Or share a link: people answer on their own phones and send back a short answer code.</p></div>' +
        '<div class="acts"><button type="button" class="' + bc + ' primary" data-sv="start">Start on this device</button>' + (opts.questionnaireUrl ? '<a class="' + bc + '" href="' + escS(opts.questionnaireUrl) + '" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">Open the Questionnaire page ↗</a>' : '') + '<button type="button" class="' + bc + '" data-sv="link">Share a link</button><button type="button" class="' + bc + '" data-sv="paste">Paste answer codes</button></div></div>';
      opts.mount.addEventListener('click', function (e) {
        var b = e.target.closest('[data-sv]'); if (!b) return;
        if (b.dataset.sv === 'start') start(opts.spec(), 'local'); else if (b.dataset.sv === 'link') shareLink(); else openPaste();
      });
    }
    // A respondent opening a shared link: show only the questionnaire
    var hm = (location.hash || '').match(/^#take=([jz][A-Za-z0-9_-]+)/);
    if (hm) unpackLink(hm[1]).then(function (spec) {
      if (!spec || spec.tool !== tool || !Array.isArray(spec.sections)) throw new Error('bad');
      start(spec, 'remote');
    }).catch(function () { alert('This questionnaire link is damaged. Ask for the link again.'); });
    return { start: function () { start(opts.spec(), 'local'); }, shareLink: shareLink, openPaste: openPaste, importCodes: importCodes, publish: publish, drainInbox: drainInbox, keysOf: keysOf, specHash: specHash, codeFor: function (rec) { var keep = R; R = { spec: opts.spec() }; var c = codeFor(rec); R = keep; return c; }, run: run };
  }

  window.StudioKit = { download: download, xlsx: xlsx, pdf: pdf, pager: pager, deck: deck, bars: bars, colL: colL, ensureStyle: ensureStyle, leadNum: leadNum, survey: survey, questionnairePage: questionnairePage, flowBar: flowBar };
})();
