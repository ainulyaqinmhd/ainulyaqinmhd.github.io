/* Speculative Kano Analysis: shared by playground.html and analysis.html. The page sets data-mode on <body>. */
var SD_MODE = document.body.getAttribute("data-mode") || "playground";
(function () {
  var KEY = SD_MODE === 'analysis' ? 'speculative-kano-study' : 'speculative-kano-v1';
  var ANS = [
    { k: 'L', t: 'I like it', fun: 4, dys: -2 },
    { k: 'E', t: 'I expect it', fun: 2, dys: -1 },
    { k: 'N', t: 'I am neutral', fun: 0, dys: 0 },
    { k: 'T', t: 'I can tolerate it', fun: -1, dys: 2 },
    { k: 'D', t: 'I dislike it', fun: -2, dys: 4 }
  ];
  // Kano table from the workbook: TABLE[functional][dysfunctional]
  var TABLE = {
    L: { L: 'Q', E: 'A', N: 'A', T: 'A', D: 'P' },
    E: { L: 'R', E: 'Q', N: 'I', T: 'I', D: 'M' },
    N: { L: 'R', E: 'I', N: 'I', T: 'I', D: 'M' },
    T: { L: 'R', E: 'I', N: 'I', T: 'Q', D: 'M' },
    D: { L: 'R', E: 'R', N: 'R', T: 'R', D: 'Q' }
  };
  var CATS = ['M', 'P', 'A', 'I', 'R', 'Q'];
  var CATNAME = { M: 'Must-be', P: 'Performance', A: 'Attractive', I: 'Indifferent', R: 'Reverse', Q: 'Questionable' };
  var CATVAR = { M: '--cat-m', P: '--cat-p', A: '--cat-a', I: '--cat-i', R: '--cat-r', Q: '--cat-q' };
  function ans(k) { for (var i = 0; i < ANS.length; i++) if (ANS[i].k === k) return ANS[i]; return null; }
  var uid = 0;
  function nid(p) { uid += 1; return p + Date.now().toString(36) + uid; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function exampleState() {
    var feats = [
      { id: 'f1', name: 'Customer rating score', desc: 'The robot rates you, and good ratings get faster service' },
      { id: 'f2', name: 'Face scan at the door', desc: 'Walk in without ordering or paying by hand' },
      { id: 'f3', name: 'Auto-pay from wallet', desc: 'The bill is taken from your digital wallet as you leave' },
      { id: 'f4', name: 'Apology in your language', desc: 'When it fails, the robot says sorry in your own language' }
    ];
    var segs = ['Everyday citizen', 'Vulnerable person', 'Company or government', 'The AI system'];
    var people = [
      { id: 'p1', name: 'Mei (citizen)', segment: segs[0] }, { id: 'p2', name: 'Kai (citizen)', segment: segs[0] },
      { id: 'p3', name: 'Ah-Ma, 82 (vulnerable)', segment: segs[1] }, { id: 'p4', name: 'Rina, no ID (vulnerable)', segment: segs[1] },
      { id: 'p5', name: 'Owner (company)', segment: segs[2] }, { id: 'p6', name: 'City inspector (government)', segment: segs[2] },
      { id: 'p7', name: 'Service robot (AI)', segment: segs[3] }, { id: 'p8', name: 'Rating model (AI)', segment: segs[3] }
    ];
    // [functional, dysfunctional, importance] per person, per feature f1..f4
    var data = {
      p1: [['N', 'N', 3], ['E', 'D', 6], ['L', 'N', 7], ['L', 'N', 5]],
      p2: [['T', 'N', 4], ['L', 'T', 6], ['L', 'T', 6], ['L', 'T', 4]],
      p3: [['D', 'L', 9], ['D', 'L', 9], ['T', 'N', 5], ['L', 'D', 8]],
      p4: [['D', 'N', 8], ['D', 'T', 10], ['D', 'N', 7], ['L', 'T', 7]],
      p5: [['L', 'D', 9], ['L', 'D', 8], ['L', 'D', 9], ['N', 'N', 3]],
      p6: [['L', 'T', 7], ['L', 'D', 9], ['E', 'D', 6], ['T', 'N', 2]],
      p7: [['L', 'D', 8], ['L', 'D', 7], ['N', 'N', 4], ['N', 'T', 3]],
      p8: [['L', 'D', 10], ['E', 'D', 8], ['N', 'T', 3], ['N', 'N', 2]]
    };
    var resp = {};
    Object.keys(data).forEach(function (pid) {
      data[pid].forEach(function (a, i) { resp[pid + '|' + feats[i].id] = { f: a[0], d: a[1], imp: a[2] }; });
    });
    return {
      isExample: true, project: 'The polite restaurant robot', team: 'Example',
      seed: 'What if restaurants only served customers their robots rated well, by 2045?',
      features: feats, segments: segs, people: people, resp: resp, filter: 'All', current: 'p1',
      dark: 'The face scan is Performance for the company and the AI, but Reverse for both vulnerable respondents: the same feature that speeds up service locks them out.',
      prov: 'Would you accept being scanned at every door if it made eating out faster for everyone else?'
    };
  }
  function blankState() {
    var segs = ['Everyday citizen', 'Vulnerable person', 'Company or government', 'The AI system'];
    var people = segs.map(function (s, i) { return { id: nid('p'), name: 'Respondent ' + (i + 1), segment: s }; });
    return {
      isExample: false, project: '', team: '', seed: '',
      features: [{ id: nid('f'), name: '', desc: '' }, { id: nid('f'), name: '', desc: '' }, { id: nid('f'), name: '', desc: '' }],
      segments: segs, people: people, resp: {}, filter: 'All', current: people[0].id, dark: '', prov: ''
    };
  }

  var state;
  try { var raw = localStorage.getItem(KEY); state = raw ? JSON.parse(raw) : null; } catch (e) { state = null; }
  if (!state || !Array.isArray(state.features) || !Array.isArray(state.people)) state = SD_MODE === 'analysis' ? blankState() : exampleState();

  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }, 250);
  }
  function markEdited() { if (state.isExample) { state.isExample = false; setBanner(); } }
  function code(i) { return 'F' + (i + 1); }
  function fname(f, i) { return (f.name && f.name.trim()) || code(i); }
  function pname(p, i) { return (p.name && p.name.trim()) || ('Respondent ' + (i + 1)); }

  // ---------- analysis ----------
  function catOf(r) { return r && r.f && r.d ? TABLE[r.f][r.d] : ''; }
  function mean(a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; }
  function sd(a, sample) {
    var n = a.length; if (n < (sample ? 2 : 1)) return null;
    var m = mean(a); var ss = a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0);
    return Math.sqrt(ss / (sample ? n - 1 : n));
  }
  function contCat(x, y) {
    if (x == null || y == null) return '';
    if ((y <= 2 && x <= -1) || (y <= -1 && x <= 2)) return 'R';
    if (y <= 2 && y >= -1 && x <= 2 && x >= -1) return 'I';
    if (y >= 2 && x >= -1 && x <= 2) return 'A';
    if (y <= 2 && x <= 4 && x >= 2) return 'M';
    if (y >= 2 && x >= 2) return 'P';
    return 'Q';
  }
  function analyse(segment) {
    var people = state.people.filter(function (p) { return segment === 'All' || p.segment === segment; });
    return state.features.map(function (f, i) {
      var rows = [];
      people.forEach(function (p) { var r = state.resp[p.id + '|' + f.id]; if (r && r.f && r.d) rows.push(r); });
      var counts = { M: 0, P: 0, A: 0, I: 0, R: 0, Q: 0 };
      var order = [];
      var xs = [], ys = [], zs = [], xsAll = [], ysAll = [], zsAll = [];
      rows.forEach(function (r) {
        var c = catOf(r); counts[c] += 1; if (order.indexOf(c) < 0) order.push(c);
        var fx = ans(r.d).dys, fy = ans(r.f).fun, z = Number(r.imp) || null;
        xsAll.push(fx); ysAll.push(fy); if (z != null) zsAll.push(z);
        if (c !== 'Q') { xs.push(fx); ys.push(fy); if (z != null) zs.push(z); }
      });
      var n = rows.length;
      var x = mean(xs), y = mean(ys), z = mean(zs);
      var best = '', bestN = 0;
      order.forEach(function (c) { if (counts[c] > bestN) { best = c; bestN = counts[c]; } });
      return {
        f: f, i: i, n: n, x: x, y: y, z: z, cont: contCat(x, y),
        sdx: sd(xsAll, true), sdy: sd(ysAll, true), sdz: sd(zsAll, false),
        counts: counts, disc: best
      };
    });
  }

  // ---------- rendering ----------
  function chip(c, extra) {
    if (!c) return '<span class="chip none">—</span>';
    return '<span class="chip ' + c + '" title="' + CATNAME[c] + '"><b>' + c + '</b>' + CATNAME[c] + (extra || '') + '</span>';
  }
  function fmt(v, d) { return v == null ? '—' : v.toFixed(d == null ? 2 : d); }

  function renderFeatures() {
    var el = document.getElementById('feat-list');
    var h = ['<div class="feat-row" aria-hidden="true"><span class="lbl">Code</span><span class="lbl">Feature</span><span class="lbl desc">Benefit to the person</span><span></span></div>'];
    state.features.forEach(function (f, i) {
      h.push('<div class="feat-row"><span class="code">' + code(i) + '</span>' +
        '<input type="text" id="fn-' + f.id + '" data-fname="' + f.id + '" value="' + esc(f.name) + '" placeholder="Feature name" aria-label="' + code(i) + ' name">' +
        '<input type="text" class="desc" id="fd-' + f.id + '" data-fdesc="' + f.id + '" value="' + esc(f.desc) + '" placeholder="What the person gets from it" aria-label="' + code(i) + ' benefit">' +
        (state.features.length > 1 ? '<button class="x" type="button" data-del-feat="' + f.id + '" aria-label="Remove ' + code(i) + '">✕</button>' : '<span></span>') + '</div>');
    });
    el.innerHTML = h.join('');
    document.getElementById('btn-add-feat').disabled = state.features.length >= 12;
  }
  function segOptions(sel) {
    return state.segments.map(function (s) { return '<option value="' + esc(s) + '"' + (s === sel ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
      (state.segments.indexOf(sel) < 0 ? '<option value="' + esc(sel || '') + '" selected>' + esc(sel || 'Unassigned') + '</option>' : '');
  }
  function renderPeople() {
    document.getElementById('seg-list').innerHTML = state.segments.map(function (s, i) {
      return '<span class="seg"><input type="text" id="seg-' + i + '" data-seg="' + i + '" value="' + esc(s) + '" size="' + Math.max(8, s.length) + '" aria-label="Group ' + (i + 1) + ' name">' +
        (state.segments.length > 1 ? '<button class="x" type="button" data-del-seg="' + i + '" aria-label="Remove group ' + esc(s) + '">✕</button>' : '') + '</span>';
    }).join('');
    var h = ['<div class="person-row" aria-hidden="true"><span class="lbl">Respondent</span><span class="lbl">Plays the role of</span><span></span><span></span></div>'];
    state.people.forEach(function (p, i) {
      var done = state.features.filter(function (f) { var r = state.resp[p.id + '|' + f.id]; return r && r.f && r.d; }).length;
      h.push('<div class="person-row"><input type="text" id="pn-' + p.id + '" data-pname="' + p.id + '" value="' + esc(p.name) + '" placeholder="Name or ID" aria-label="Respondent ' + (i + 1) + ' name">' +
        '<select id="ps-' + p.id + '" data-pseg="' + p.id + '" aria-label="Role of respondent ' + (i + 1) + '">' + segOptions(p.segment) + '</select>' +
        '<span class="progress">' + done + '/' + state.features.length + '</span>' +
        (state.people.length > 1 ? '<button class="x" type="button" data-del-person="' + p.id + '" aria-label="Remove respondent ' + (i + 1) + '">✕</button>' : '<span></span>') + '</div>');
    });
    document.getElementById('people-list').innerHTML = h.join('');
    document.getElementById('btn-add-person').disabled = state.people.length >= 40;
  }
  function renderAnswerPicker() {
    if (!state.people.some(function (p) { return p.id === state.current; })) state.current = state.people[0] && state.people[0].id;
    document.getElementById('sel-person').innerHTML = state.people.map(function (p, i) {
      return '<option value="' + p.id + '"' + (p.id === state.current ? ' selected' : '') + '>' + esc(pname(p, i)) + ' · ' + esc(p.segment || 'Unassigned') + '</option>';
    }).join('');
  }
  function answerSelect(id, kind, val, label) {
    var o = '<option value="">—</option>' + ANS.map(function (a) { return '<option value="' + a.k + '"' + (a.k === val ? ' selected' : '') + '>' + a.t + '</option>'; }).join('');
    return '<select id="' + id + '" data-ans="' + kind + '" aria-label="' + esc(label) + '">' + o + '</select>';
  }
  function renderAnswers() {
    renderAnswerPicker();
    var pid = state.current;
    var h = ['<tr><th>Code</th><th>Feature</th><th>If it <u>has</u> it (functional)</th><th>If it does <u>not</u> (dysfunctional)</th><th>Importance</th><th>Result</th></tr>'];
    state.features.forEach(function (f, i) {
      var r = state.resp[pid + '|' + f.id] || {};
      var imp = '<option value="">—</option>';
      for (var s = 1; s <= 10; s++) imp += '<option value="' + s + '"' + (Number(r.imp) === s ? ' selected' : '') + '>' + s + '</option>';
      h.push('<tr data-fid="' + f.id + '"><td class="code">' + code(i) + '</td><td><b>' + esc(fname(f, i)) + '</b>' + (f.desc ? '<div class="qtext">' + esc(f.desc) + '</div>' : '') + '</td>' +
        '<td>' + answerSelect('af-' + f.id, 'f', r.f, code(i) + ' functional answer') + '</td>' +
        '<td>' + answerSelect('ad-' + f.id, 'd', r.d, code(i) + ' dysfunctional answer') + '</td>' +
        '<td class="imp"><select id="ai-' + f.id + '" data-ans="imp" aria-label="' + code(i) + ' importance">' + imp + '</select></td>' +
        '<td class="cat">' + chip(catOf(r)) + '</td></tr>');
    });
    document.getElementById('ans-table').innerHTML = h.join('');
    updateProgress();
  }
  function updateProgress() {
    var total = state.people.length * state.features.length, done = 0;
    state.people.forEach(function (p) { state.features.forEach(function (f) { var r = state.resp[p.id + '|' + f.id]; if (r && r.f && r.d) done += 1; }); });
    document.getElementById('progress').textContent = done + ' of ' + total + ' answer pairs filled';
  }
  function renderFilter() {
    var opts = ['All'].concat(state.segments);
    if (opts.indexOf(state.filter) < 0) state.filter = 'All';
    document.getElementById('sel-filter').innerHTML = opts.map(function (s) {
      var n = s === 'All' ? state.people.length : state.people.filter(function (p) { return p.segment === s; }).length;
      return '<option value="' + esc(s) + '"' + (s === state.filter ? ' selected' : '') + '>' + (s === 'All' ? 'All respondents' : esc(s)) + ' (' + n + ')</option>';
    }).join('');
  }
  function renderLegend() {
    document.getElementById('legend').innerHTML = CATS.map(function (c) { return chip(c); }).join('');
  }
  function renderRules() {
    var h = ['<tr><th>Functional ↓ / Dysfunctional →</th>' + ANS.map(function (a) { return '<th>' + a.t + '<div class="scorecol">' + a.dys + '</div></th>'; }).join('') + '</tr>'];
    ANS.forEach(function (fa) {
      h.push('<tr><td><b>' + fa.t + '</b> <span class="scorecol">' + fa.fun + '</span></td>' + ANS.map(function (da) {
        var c = TABLE[fa.k][da.k]; return '<td><span class="chip ' + c + '" title="' + CATNAME[c] + '"><b>' + c + '</b></span></td>';
      }).join('') + '</tr>');
    });
    document.getElementById('rules').innerHTML = h.join('');
  }

  function renderResults() {
    var res = analyse(state.filter);
    var who = state.filter === 'All' ? 'all respondents' : state.filter;
    var h = ['<tr><th>Code</th><th>Feature</th><th class="num">n</th><th class="num" title="Average dysfunctional score">X</th><th class="num" title="Average functional score">Y</th><th class="num" title="Average importance">Imp.</th><th class="num" title="Standard deviation of X">SD X</th><th class="num" title="Standard deviation of Y">SD Y</th><th>Category</th></tr>'];
    res.forEach(function (r) {
      h.push('<tr><td class="code">' + code(r.i) + '</td><td>' + esc(fname(r.f, r.i)) + '</td><td class="num">' + r.n + '</td><td class="num">' + fmt(r.x) + '</td><td class="num">' + fmt(r.y) + '</td><td class="num">' + fmt(r.z, 1) + '</td><td class="num">' + fmt(r.sdx) + '</td><td class="num">' + fmt(r.sdy) + '</td><td>' + chip(r.cont) + '</td></tr>');
    });
    document.getElementById('res-table').innerHTML = h.join('');
    document.getElementById('chart-title').textContent = 'Kano map · ' + who;
    document.getElementById('chart').innerHTML = chartSVG(res);

    var d = ['<tr><th>Code</th><th>Feature</th><th class="num">n</th>' + CATS.map(function (c) { return '<th class="num" title="' + CATNAME[c] + '">' + c + ' %</th>'; }).join('') + '<th>Most common</th></tr>'];
    res.forEach(function (r) {
      d.push('<tr><td class="code">' + code(r.i) + '</td><td>' + esc(fname(r.f, r.i)) + '</td><td class="num">' + r.n + '</td>' +
        CATS.map(function (c) { return '<td class="num">' + (r.n ? Math.round(r.counts[c] / r.n * 100) : '—') + '</td>'; }).join('') +
        '<td>' + chip(r.disc) + '</td></tr>');
    });
    document.getElementById('disc-table').innerHTML = d.join('');
    document.getElementById('disc-title').textContent = 'Answer mix · ' + who;
    document.getElementById('disc-chart').innerHTML = discSVG(res);
    renderCompare();
  }

  // 100% stacked bar per feature; the most common category is outlined
  function discSVG(res) {
    var Wd = 560, L = 44, R = 14, T = 8, rowH = 34, barH = 24;
    var pw = Wd - L - R, Ht = T + res.length * rowH + 30;
    var s = ['<svg viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="Share of answers in each Kano category, per feature">'];
    [0, 25, 50, 75, 100].forEach(function (p) {
      var x = L + p / 100 * pw;
      s.push('<line x1="' + x + '" y1="' + T + '" x2="' + x + '" y2="' + (T + res.length * rowH) + '" style="stroke:var(--grid);stroke-width:1"/>');
      s.push('<text class="tick" x="' + x + '" y="' + (T + res.length * rowH + 16) + '" text-anchor="middle">' + p + '%</text>');
    });
    res.forEach(function (r, k) {
      var y = T + k * rowH + (rowH - barH) / 2;
      s.push('<text x="' + (L - 8) + '" y="' + (y + barH / 2 + 4) + '" text-anchor="end" style="font-size:12px;font-weight:600;fill:var(--accent)">' + code(r.i) + '</text>');
      if (!r.n) {
        s.push('<rect x="' + L + '" y="' + y + '" width="' + pw + '" height="' + barH + '" rx="3" style="fill:var(--grid)"/>');
        s.push('<text class="axis-label" x="' + (L + 10) + '" y="' + (y + barH / 2 + 4) + '">no answers</text>');
        return;
      }
      var x = L, best = null;
      CATS.forEach(function (c) {
        if (!r.counts[c]) return;
        var w = r.counts[c] / r.n * pw, pct = Math.round(r.counts[c] / r.n * 100);
        s.push('<g><title>' + esc(code(r.i) + ' ' + fname(r.f, r.i) + ': ' + CATNAME[c] + ' ' + pct + '% (' + r.counts[c] + ' of ' + r.n + ')') + '</title>' +
          '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + barH + '" style="fill:var(' + CATVAR[c] + ');stroke:var(--sheet);stroke-width:1"/>' +
          (w >= 34 ? '<text class="bar-label" x="' + (x + w / 2) + '" y="' + (y + barH / 2 + 4) + '" text-anchor="middle" style="fill:var(' + (c === 'Q' ? '--ink' : '--sheet') + ')">' + c + ' ' + pct + '%</text>' : '') + '</g>');
        if (c === r.disc) best = { x: x, w: w };
        x += w;
      });
      if (best) s.push('<rect x="' + (best.x + 1) + '" y="' + (y + 1) + '" width="' + Math.max(0, best.w - 2) + '" height="' + (barH - 2) + '" style="fill:none;stroke:var(--ink);stroke-width:2"/>');
    });
    s.push('</svg>');
    return s.join('');
  }

  function chartSVG(res) {
    var Wd = 560, Ht = 520, L = 56, R = 20, T = 20, B = 52;
    var pw = Wd - L - R, ph = Ht - T - B;
    function X(v) { return L + (v + 2) / 6 * pw; }
    function Y(v) { return T + (4 - v) / 6 * ph; }
    var s = ['<svg viewBox="0 0 ' + Wd + ' ' + Ht + '" role="img" aria-label="Kano map: features plotted by dysfunctional and functional score">'];
    function zone(x0, x1, y0, y1, v) { s.push('<rect x="' + X(x0) + '" y="' + Y(y1) + '" width="' + (X(x1) - X(x0)) + '" height="' + (Y(y0) - Y(y1)) + '" style="fill:var(' + v + ')"/>'); }
    zone(-2, -1, 2, 4, '--zone-q');
    zone(-1, 2, 2, 4, '--zone-a');
    zone(2, 4, 2, 4, '--zone-p');
    zone(-1, 2, -1, 2, '--zone-i');
    zone(2, 4, -2, 2, '--zone-m');
    zone(-2, -1, -2, 2, '--zone-r');
    zone(-1, 2, -2, -1, '--zone-r');
    for (var t = -2; t <= 4; t++) {
      s.push('<line x1="' + X(t) + '" y1="' + T + '" x2="' + X(t) + '" y2="' + (T + ph) + '" style="stroke:var(--sheet);stroke-width:1"/>');
      s.push('<line x1="' + L + '" y1="' + Y(t) + '" x2="' + (L + pw) + '" y2="' + Y(t) + '" style="stroke:var(--sheet);stroke-width:1"/>');
      s.push('<text class="tick" x="' + X(t) + '" y="' + (T + ph + 16) + '" text-anchor="middle">' + t + '</text>');
      s.push('<text class="tick" x="' + (L - 8) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + t + '</text>');
    }
    s.push('<rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" style="fill:none;stroke:var(--line)"/>');
    function zl(txt, x, y, v) { s.push('<text class="zone-label" x="' + X(x) + '" y="' + Y(y) + '" text-anchor="middle" style="fill:var(' + v + ')">' + txt + '</text>'); }
    zl('Attractive', 0.5, 3.6, '--cat-a'); zl('Performance', 3, 3.6, '--cat-p'); zl('Indifferent', 0.5, 1.6, '--cat-i');
    zl('Must-be', 3, -1.7, '--cat-m'); zl('Reverse', -1.5, -1.7, '--cat-r'); zl('Q', -1.5, 3.6, '--cat-q');
    s.push('<text class="axis-label" x="' + (L + pw / 2) + '" y="' + (Ht - 12) + '" text-anchor="middle">Dysfunctional score (X): how bad it is if the feature is missing →</text>');
    s.push('<text class="axis-label" transform="translate(16 ' + (T + ph / 2) + ') rotate(-90)" text-anchor="middle">Functional score (Y): how good it is when present →</text>');
    var pts = res.filter(function (r) { return r.x != null && r.y != null; });
    pts.sort(function (a, b) { return (b.z || 0) - (a.z || 0); });
    pts.forEach(function (r) {
      var rad = 7 + Math.sqrt(Math.max(1, r.z || 1) / 10) * 17;
      var cx = X(Math.max(-2, Math.min(4, r.x))), cy = Y(Math.max(-2, Math.min(4, r.y)));
      var c = r.cont || 'Q';
      s.push('<g><title>' + esc(code(r.i) + ' ' + fname(r.f, r.i) + ': X ' + fmt(r.x) + ', Y ' + fmt(r.y) + ', importance ' + fmt(r.z, 1) + ', ' + (CATNAME[c] || '')) + '</title>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + rad + '" style="fill:var(' + CATVAR[c] + ');fill-opacity:0.78;stroke:var(--sheet);stroke-width:2"/>' +
        '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" style="font-size:12px;font-weight:600;fill:var(--sheet)">' + code(r.i) + '</text></g>');
    });
    if (!pts.length) s.push('<text class="axis-label" x="' + (L + pw / 2) + '" y="' + (T + ph / 2) + '" text-anchor="middle">Fill in answers to see the map</text>');
    s.push('</svg>');
    return s.join('');
  }

  function renderCompare() {
    var segs = state.segments;
    var per = {};
    segs.forEach(function (sg) { per[sg] = analyse(sg); });
    var all = analyse('All');
    var h = ['<tr><th>Code</th><th>Feature</th>' + segs.map(function (sg) { return '<th>' + esc(sg) + '</th>'; }).join('') + '<th>All</th><th></th></tr>'];
    var flags = [];
    state.features.forEach(function (f, i) {
      var cats = segs.map(function (sg) { return per[sg][i].cont; });
      var good = [], bad = [];
      cats.forEach(function (c, k) { if (c === 'A' || c === 'P') good.push(segs[k]); if (c === 'R') bad.push(segs[k]); });
      var split = good.length && bad.length;
      if (split) flags.push({ f: fname(f, i), code: code(i), good: good, bad: bad });
      h.push('<tr><td class="code">' + code(i) + '</td><td>' + esc(fname(f, i)) + '</td>' +
        segs.map(function (sg) { var r = per[sg][i]; return '<td>' + (r.n ? chip(r.cont) : '<span class="chip none">no answers</span>') + '</td>'; }).join('') +
        '<td>' + chip(all[i].cont) + '</td><td>' + (split ? '<span class="flag">Provocation</span>' : '') + '</td></tr>');
    });
    document.getElementById('cmp-table').innerHTML = h.join('');
    var ins = [];
    flags.forEach(function (fl) {
      ins.push('<li class="crit"><b>' + fl.code + ' ' + esc(fl.f) + ':</b> wanted by ' + fl.good.map(esc).join(', ') + ', but Reverse for ' + fl.bad.map(esc).join(', ') + '. This is a strong place for your provocation.</li>');
    });
    var musts = all.filter(function (r) { return r.cont === 'M'; });
    if (musts.length) ins.push('<li><b>Must-be overall:</b> ' + musts.map(function (r) { return code(r.i) + ' ' + esc(fname(r.f, r.i)); }).join(', ') + '. In your future these are no longer a choice.</li>');
    var attr = all.filter(function (r) { return r.cont === 'A'; });
    if (attr.length) ins.push('<li><b>Attractive overall:</b> ' + attr.map(function (r) { return code(r.i) + ' ' + esc(fname(r.f, r.i)); }).join(', ') + '. Ask what happens when today’s delight becomes tomorrow’s must-be.</li>');
    if (!flags.length && !musts.length && !attr.length) ins.push('<li>Fill in answers for at least two groups to compare how different people experience the same feature.</li>');
    else if (!flags.length) ins.push('<li>No feature splits the groups into wanted and Reverse yet. Check whether every role card was played honestly.</li>');
    document.getElementById('insights').innerHTML = ins.join('');
  }

  function renderAll() {
    renderFeatures(); renderPeople(); renderAnswers(); renderFilter(); renderLegend(); renderRules(); renderResults();
  }
  function refreshResults() { renderPeople(); renderAnswerPicker(); updateProgress(); renderFilter(); renderResults(); }
  function setBanner() { document.getElementById('example-banner').hidden = !state.isExample; }
  function fillFields() {
    ['project', 'team', 'seed', 'dark', 'prov'].forEach(function (k) { document.getElementById('f-' + k).value = state[k] || ''; });
  }

  // ---------- events ----------
  ['project', 'team', 'seed', 'dark', 'prov'].forEach(function (k) {
    document.getElementById('f-' + k).addEventListener('input', function (e) { state[k] = e.target.value; markEdited(); save(); });
  });
  var featList = document.getElementById('feat-list');
  featList.addEventListener('input', function (e) {
    var t = e.target, f;
    if (t.dataset.fname) { f = state.features.find(function (x) { return x.id === t.dataset.fname; }); if (f) f.name = t.value; }
    else if (t.dataset.fdesc) { f = state.features.find(function (x) { return x.id === t.dataset.fdesc; }); if (f) f.desc = t.value; }
    else return;
    markEdited(); save();
    clearTimeout(featList.t); featList.t = setTimeout(function () { renderAnswers(); renderResults(); }, 400);
  });
  featList.addEventListener('click', function (e) {
    var b = e.target.closest('[data-del-feat]'); if (!b) return;
    var id = b.getAttribute('data-del-feat');
    state.features = state.features.filter(function (f) { return f.id !== id; });
    Object.keys(state.resp).forEach(function (k) { if (k.split('|')[1] === id) delete state.resp[k]; });
    markEdited(); save(); renderAll();
  });
  document.getElementById('btn-add-feat').addEventListener('click', function () {
    if (state.features.length >= 12) return;
    var f = { id: nid('f'), name: '', desc: '' }; state.features.push(f); markEdited(); save(); renderAll();
    var el = document.getElementById('fn-' + f.id); if (el) el.focus();
  });

  document.getElementById('seg-list').addEventListener('change', function (e) {
    var t = e.target; if (t.dataset.seg == null) return;
    var i = Number(t.dataset.seg), old = state.segments[i], nv = t.value.trim() || old;
    if (nv !== old && state.segments.indexOf(nv) > -1) { t.value = old; return; }
    state.segments[i] = nv;
    state.people.forEach(function (p) { if (p.segment === old) p.segment = nv; });
    if (state.filter === old) state.filter = nv;
    markEdited(); save(); renderAll();
  });
  document.getElementById('seg-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-del-seg]'); if (!b) return;
    var i = Number(b.getAttribute('data-del-seg')), name = state.segments[i];
    state.segments.splice(i, 1);
    state.people.forEach(function (p) { if (p.segment === name) p.segment = state.segments[0]; });
    markEdited(); save(); renderAll();
  });
  document.getElementById('btn-add-seg').addEventListener('click', function () {
    var n = 1, name; do { name = 'New group ' + n; n += 1; } while (state.segments.indexOf(name) > -1);
    state.segments.push(name); markEdited(); save(); renderAll();
    var el = document.getElementById('seg-' + (state.segments.length - 1)); if (el) { el.focus(); el.select(); }
  });
  var peopleList = document.getElementById('people-list');
  peopleList.addEventListener('input', function (e) {
    var t = e.target; if (!t.dataset.pname) return;
    var p = state.people.find(function (x) { return x.id === t.dataset.pname; }); if (p) p.name = t.value;
    markEdited(); save(); renderAnswerPicker();
  });
  peopleList.addEventListener('change', function (e) {
    var t = e.target; if (!t.dataset.pseg) return;
    var p = state.people.find(function (x) { return x.id === t.dataset.pseg; }); if (p) p.segment = t.value;
    markEdited(); save(); renderAnswerPicker(); renderFilter(); renderResults();
  });
  peopleList.addEventListener('click', function (e) {
    var b = e.target.closest('[data-del-person]'); if (!b) return;
    var id = b.getAttribute('data-del-person');
    state.people = state.people.filter(function (p) { return p.id !== id; });
    Object.keys(state.resp).forEach(function (k) { if (k.split('|')[0] === id) delete state.resp[k]; });
    markEdited(); save(); renderAll();
  });
  document.getElementById('btn-add-person').addEventListener('click', function () {
    var p = { id: nid('p'), name: 'Respondent ' + (state.people.length + 1), segment: state.segments[0] || '' };
    state.people.push(p); state.current = p.id; markEdited(); save(); renderAll();
    var el = document.getElementById('pn-' + p.id); if (el) { el.focus(); el.select(); }
  });

  document.getElementById('sel-person').addEventListener('change', function (e) { state.current = e.target.value; save(); renderAnswers(); });
  function step(d) {
    var i = state.people.findIndex(function (p) { return p.id === state.current; });
    var j = Math.max(0, Math.min(state.people.length - 1, i + d));
    if (j !== i) { state.current = state.people[j].id; save(); renderAnswers(); }
  }
  document.getElementById('btn-prev').addEventListener('click', function () { step(-1); });
  document.getElementById('btn-next').addEventListener('click', function () { step(1); });
  document.getElementById('ans-table').addEventListener('change', function (e) {
    var t = e.target, tr = t.closest('tr[data-fid]'); if (!tr || !t.dataset.ans) return;
    var k = state.current + '|' + tr.getAttribute('data-fid');
    var r = state.resp[k] || {};
    if (t.dataset.ans === 'imp') r.imp = t.value ? Number(t.value) : null; else r[t.dataset.ans] = t.value || '';
    state.resp[k] = r;
    tr.querySelector('td.cat').innerHTML = chip(catOf(r));
    markEdited(); save(); refreshResults();
  });
  document.getElementById('sel-filter').addEventListener('change', function (e) { state.filter = e.target.value; save(); renderResults(); });

  // ---------- CSV import ----------
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    var delim = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
  }
  function matchAnswer(t) {
    t = String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!t) return '';
    var map = { 'i like it': 'L', 'like': 'L', 'i expect it': 'E', 'expect': 'E', 'must-be': 'E', 'i am neutral': 'N', "i'm neutral": 'N', 'neutral': 'N', 'i can tolerate it': 'T', 'i can live with it': 'T', 'tolerate': 'T', 'live with': 'T', 'i dislike it': 'D', 'dislike': 'D' };
    if (map[t]) return map[t];
    if (/^[lentd]$/.test(t)) return t.toUpperCase();
    return null;
  }
  function iflash(m) { document.getElementById('import-status').textContent = m; var ss = document.getElementById('survey-status'); if (ss) ss.textContent = m; }
  document.getElementById('file-csv').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var rows = parseCSV(String(reader.result));
      if (rows.length < 2) { iflash('The file has no answer rows.'); e.target.value = ''; return; }
      if (rows[0].some(function (h) { return /\[F\d+ (fun|dys|imp)\]/i.test(h); })) { importWide(rows); e.target.value = ''; return; }
      var head = rows[0].map(function (c) { return c.trim().toLowerCase(); });
      function col(names) { for (var i = 0; i < head.length; i++) for (var j = 0; j < names.length; j++) if (head[i].indexOf(names[j]) === 0) return i; return -1; }
      var cF = col(['feature']), cU = col(['user', 'respondent']), cFu = col(['functional']), cD = col(['dysfunctional']), cI = col(['self-stated', 'importance']), cS = col(['segment', 'role', 'group']);
      if (cF < 0 || cU < 0 || cFu < 0 || cD < 0) { iflash('Missing columns. The file needs Feature, User, Functional and Dysfunctional.'); e.target.value = ''; return; }
      if (state.isExample) { state = blankState(); state.features = []; state.people = []; fillFields(); }
      var added = 0, skipped = 0;
      rows.slice(1).forEach(function (r) {
        var fk = (r[cF] || '').trim(), uk = (r[cU] || '').trim();
        var fa = matchAnswer(r[cFu]), da = matchAnswer(r[cD]);
        if (!fk || !uk || fa === null || da === null || !fa || !da) { skipped += 1; return; }
        var fi = state.features.findIndex(function (f, i) { return code(i).toLowerCase() === fk.toLowerCase() || (f.name || '').toLowerCase() === fk.toLowerCase(); });
        if (fi < 0) {
          if (state.features.length >= 12) { skipped += 1; return; }
          state.features.push({ id: nid('f'), name: /^f\d+$/i.test(fk) ? '' : fk, desc: '' }); fi = state.features.length - 1;
        }
        var p = state.people.find(function (x) { return (x.name || '').toLowerCase() === uk.toLowerCase(); });
        if (!p) {
          var sg = cS > -1 ? (r[cS] || '').trim() : '';
          if (sg && state.segments.indexOf(sg) < 0) state.segments.push(sg);
          p = { id: nid('p'), name: uk, segment: sg || state.segments[0] || '' }; state.people.push(p);
        }
        var imp = cI > -1 ? Math.round(Number(r[cI])) : NaN;
        state.resp[p.id + '|' + state.features[fi].id] = { f: fa, d: da, imp: isNaN(imp) ? null : Math.max(1, Math.min(10, imp)) };
        added += 1;
      });
      if (!state.people.length) state.people.push({ id: nid('p'), name: 'Respondent 1', segment: state.segments[0] });
      if (!state.features.length) state.features.push({ id: nid('f'), name: '', desc: '' });
      state.current = state.people[0].id; state.isExample = false;
      setBanner(); save(); renderAll();
      iflash('Brought in ' + added + ' answer pairs' + (skipped ? ', skipped ' + skipped + ' rows that were empty or unreadable' : '') + '.');
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  // ---------- export ----------
  function slug() {
    var base = (state.project || 'kano-analysis').toLowerCase().replace(/[^a-z0-9一-鿿]+/g, '-').replace(/^-+|-+$/g, '');
    return (base || 'kano-analysis').slice(0, 60);
  }
  function xflash(msg) { var s = document.getElementById('export-status'); s.textContent = msg; clearTimeout(xflash.t); xflash.t = setTimeout(function () { s.textContent = ''; }, 4500); }
  function download(blob, name) {
    var url = URL.createObjectURL(blob); var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function csvBlob(rows) { return new Blob(['﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }); }
  document.getElementById('btn-csv-ans').addEventListener('click', function () {
    var rows = [['Feature', 'User', 'Functional', 'Dysfunctional', 'Self-stated Importance', 'Functional Score', 'Dysfunctional Score', 'Category (Discrete)', 'Segment', 'Feature name']];
    state.features.forEach(function (f, i) {
      state.people.forEach(function (p, j) {
        var r = state.resp[p.id + '|' + f.id];
        if (!r || !r.f || !r.d) return;
        rows.push([code(i), pname(p, j), ans(r.f).t, ans(r.d).t, r.imp == null ? '' : r.imp, ans(r.f).fun, ans(r.d).dys, catOf(r), p.segment || '', fname(f, i)]);
      });
    });
    download(csvBlob(rows), slug() + '-answers.csv');
    xflash('Answers downloaded in the same columns as the workbook’s Responses sheet.');
  });
  document.getElementById('btn-csv-template').addEventListener('click', function () {
    // One row per feature and respondent, with answers already filled where they exist
    var rows = [['Feature', 'User', 'Functional', 'Dysfunctional', 'Self-stated Importance', 'Segment', 'Feature name']];
    state.people.forEach(function (p, j) {
      state.features.forEach(function (f, i) {
        var r = state.resp[p.id + '|' + f.id] || {};
        rows.push([code(i), pname(p, j), r.f ? ans(r.f).t : '', r.d ? ans(r.d).t : '', r.imp == null ? '' : r.imp, p.segment || '', f.name || '']);
      });
    });
    download(csvBlob(rows), slug() + '-template.csv');
    iflash('Template downloaded. Fill it in, save as CSV UTF-8, then choose it here.');
  });
  document.getElementById('btn-csv-res').addEventListener('click', function () {
    var rows = [['Project', state.project || ''], ['By', state.team || ''], ['What if', state.seed || ''], []];
    var groups = ['All'].concat(state.segments);
    rows.push(['Group', 'Feature', 'Name', 'n', 'Dysfunctional (X)', 'Functional (Y)', 'Importance (Z)', 'Category (continuous)', 'Std Dev X', 'Std Dev Y', 'Std Dev Z', 'M %', 'P %', 'A %', 'I %', 'R %', 'Q %', 'Category (discrete)']);
    groups.forEach(function (g) {
      analyse(g).forEach(function (r) {
        function pc(c) { return r.n ? Math.round(r.counts[c] / r.n * 1000) / 10 : ''; }
        function v(x, d) { return x == null ? '' : Number(x.toFixed(d)); }
        rows.push([g === 'All' ? 'All respondents' : g, code(r.i), fname(r.f, r.i), r.n, v(r.x, 2), v(r.y, 2), v(r.z, 2), r.cont ? CATNAME[r.cont] : '', v(r.sdx, 2), v(r.sdy, 2), v(r.sdz, 2), pc('M'), pc('P'), pc('A'), pc('I'), pc('R'), pc('Q'), r.disc ? CATNAME[r.disc] : '']);
      });
    });
    rows.push([]); rows.push(['Reading', state.dark || '']); rows.push(['Provocation', state.prov || '']);
    download(csvBlob(rows), slug() + '-results.csv');
    xflash('Results downloaded for all respondents and every group.');
  });
  document.getElementById('btn-json').addEventListener('click', function () {
    var d = JSON.parse(JSON.stringify(state)); d.format = 'speculative-kano'; d.version = 1;
    download(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }), slug() + '.json');
    xflash('Saved. Use “Open saved work” to continue later, on any device.');
  });
  document.getElementById('file-open').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var d = JSON.parse(reader.result);
        if (!d || !Array.isArray(d.features) || !Array.isArray(d.people)) throw new Error('bad');
        var s = {
          isExample: false, project: String(d.project || ''), team: String(d.team || ''), seed: String(d.seed || ''),
          features: d.features.slice(0, 12).map(function (f) { return { id: String(f.id), name: String(f.name || ''), desc: String(f.desc || '') }; }),
          segments: (Array.isArray(d.segments) && d.segments.length ? d.segments : ['Everyday citizen']).map(String),
          people: d.people.slice(0, 40).map(function (p) { return { id: String(p.id), name: String(p.name || ''), segment: String(p.segment || '') }; }),
          resp: {}, filter: 'All', current: '', dark: String(d.dark || ''), prov: String(d.prov || '')
        };
        Object.keys(d.resp || {}).forEach(function (k) {
          var r = d.resp[k] || {};
          s.resp[k] = { f: TABLE[r.f] ? r.f : '', d: TABLE.L[r.d] ? r.d : '', imp: r.imp == null ? null : Math.max(1, Math.min(10, Number(r.imp) || 1)) };
        });
        s.current = s.people[0] ? s.people[0].id : '';
        state = s; fillFields(); setBanner(); save(); renderAll();
        xflash('Opened “' + (state.project || file.name) + '”.');
      } catch (err) { xflash('That file is not a saved Kano analysis. Choose a .json file saved from this page.'); }
      e.target.value = '';
    };
    reader.readAsText(file);
  });
  document.getElementById('btn-pdf').addEventListener('click', function () { window.print(); });
  document.getElementById('btn-png').addEventListener('click', function () {
    if (typeof html2canvas !== 'function') { xflash('The image tool could not load. Check your internet connection, or use Print / Save as PDF.'); return; }
    var btn = this; btn.disabled = true; xflash('Making the image…');
    document.documentElement.classList.add('exporting');
    var target = document.querySelector('.wrap');
    html2canvas(target, { backgroundColor: getComputedStyle(document.body).backgroundColor, scale: 2, windowWidth: 1280 }).then(function (canvas) {
      document.documentElement.classList.remove('exporting');
      canvas.toBlob(function (blob) {
        btn.disabled = false;
        if (!blob) { xflash('The image could not be made. Try Print / Save as PDF.'); return; }
        download(blob, slug() + '.png'); xflash('Image downloaded.');
      }, 'image/png');
    }).catch(function () { document.documentElement.classList.remove('exporting'); btn.disabled = false; xflash('The image could not be made. Try Print / Save as PDF.'); });
  });

  var pending = {};
  function confirmClick(btn, key, label, ask, fn) {
    if (!state.isExample && !pending[key]) {
      pending[key] = true; btn.textContent = ask;
      setTimeout(function () { pending[key] = false; btn.textContent = label; }, 3000);
      return;
    }
    pending[key] = false; btn.textContent = label; fn();
  }
  function doClear() { state = blankState(); fillFields(); setBanner(); save(); renderAll(); xflash('Cleared. Start with your features.'); }
  document.getElementById('btn-clear').addEventListener('click', function (e) { confirmClick(e.currentTarget, 'clear', 'Clear for my project', 'Click again to erase', doClear); });
  document.getElementById('btn-clear-banner').addEventListener('click', doClear);
  document.getElementById('btn-example').addEventListener('click', function (e) {
    confirmClick(e.currentTarget, 'ex', 'Load example', 'Replace my work? Click again', function () { state = exampleState(); fillFields(); setBanner(); save(); renderAll(); });
  });

  // ---------- Excel, blank questionnaire and presentation (shared helpers in studio-kit.js) ----------
  var SK = window.StudioKit;
  function today() { return new Date().toISOString().slice(0, 10); }
  function num(x, d) { return x == null ? '' : { v: Number(x.toFixed(d == null ? 4 : d)), s: 'num' }; }
  function bold(v) { return { v: v, s: 'bold' }; }
  function answeredCount() {
    return state.people.filter(function (p) { return state.features.some(function (f) { var r = state.resp[p.id + '|' + f.id]; return r && r.f && r.d; }); }).length;
  }
  function buildXlsx() {
    var all = analyse('All');
    var sum = [[{ v: 'Speculative Kano Analysis', s: 'title' }], ['Project', state.project || ''], ['By', state.team || ''], ['What if', state.seed || ''],
      ['Respondents', state.people.length + ' (' + answeredCount() + ' with answers)'], ['Stakeholder groups', state.segments.join(', ')], ['Exported', today()], [],
      [bold('Code'), bold('Feature'), bold('Description'), bold('n'), bold('Dysfunctional (X)'), bold('Functional (Y)'), bold('Importance (Z)'), bold('Category (continuous)'), bold('Category (discrete)')]];
    all.forEach(function (r) { sum.push([code(r.i), fname(r.f, r.i), r.f.desc || '', r.n, num(r.x), num(r.y), num(r.z), r.cont ? CATNAME[r.cont] : '', r.disc ? CATNAME[r.disc] : '']); });
    sum.push([], ['Continuous category: from the average scores (X, Y). Discrete category: the most common Kano-table result.'], [], ['Your reading', state.dark || ''], ['Provocation', state.prov || '']);

    var res = [[bold('Group'), bold('Code'), bold('Feature'), bold('n'), bold('Dysfunctional (X)'), bold('Functional (Y)'), bold('Importance (Z)'), bold('Category (continuous)'), bold('SD X'), bold('SD Y'), bold('SD Z')]
      .concat(CATS.map(function (c) { return bold(CATNAME[c] + ' %'); })).concat([bold('Category (discrete)')])];
    ['All'].concat(state.segments).forEach(function (g) {
      analyse(g).forEach(function (r) {
        res.push([g === 'All' ? 'All respondents' : g, code(r.i), fname(r.f, r.i), r.n, num(r.x), num(r.y), num(r.z), r.cont ? CATNAME[r.cont] : '', num(r.sdx), num(r.sdy), num(r.sdz)]
          .concat(CATS.map(function (c) { return r.n ? { v: r.counts[c] / r.n, s: 'pct' } : ''; })).concat([r.disc ? CATNAME[r.disc] : '']));
      });
    });

    var ansRows = [[bold('Feature'), bold('Feature name'), bold('User'), bold('Segment'), bold('Functional'), bold('Dysfunctional'), bold('Self-stated Importance'), bold('Functional Score'), bold('Dysfunctional Score'), bold('Category (Discrete)')]];
    state.features.forEach(function (f, i) {
      state.people.forEach(function (p, j) {
        var r = state.resp[p.id + '|' + f.id]; if (!r || !r.f || !r.d) return;
        ansRows.push([code(i), fname(f, i), pname(p, j), p.segment || '', ans(r.f).t, ans(r.d).t, r.imp == null ? '' : r.imp, ans(r.f).fun, ans(r.d).dys, CATNAME[catOf(r)]]);
      });
    });

    var per = {}; state.segments.forEach(function (sg) { per[sg] = analyse(sg); });
    var cmp = [[bold('Code'), bold('Feature')].concat(state.segments.map(bold)).concat([bold('All'), bold('Split')])];
    state.features.forEach(function (f, i) {
      var cats = state.segments.map(function (sg) { return per[sg][i].cont; });
      var split = cats.some(function (c) { return c === 'A' || c === 'P'; }) && cats.indexOf('R') > -1;
      cmp.push([code(i), fname(f, i)].concat(state.segments.map(function (sg) { var r = per[sg][i]; return r.n ? CATNAME[r.cont] : 'no answers'; })).concat([all[i].cont ? CATNAME[all[i].cont] : '', split ? 'Wanted by some, Reverse for others' : '']));
    });

    var rules = [[bold('Functional ↓ / Dysfunctional →')].concat(ANS.map(function (a) { return bold(a.t + ' (' + a.dys + ')'); }))];
    ANS.forEach(function (fa) { rules.push([bold(fa.t + ' (' + fa.fun + ')')].concat(ANS.map(function (da) { return CATNAME[TABLE[fa.k][da.k]]; }))); });

    return SK.xlsx([
      { name: 'Summary', rows: sum, widths: [18, 30, 40, 6, 16, 16, 16, 22, 22] },
      { name: 'Results by group', rows: res, widths: [24, 8, 30, 6, 16, 16, 16, 22, 9, 9, 9, 14, 16, 14, 15, 12, 16, 20] },
      { name: 'Answers', rows: ansRows, widths: [8, 30, 26, 22, 18, 18, 12, 10, 10, 18] },
      { name: 'Compare groups', rows: cmp, widths: [8, 30].concat(state.segments.map(function () { return 22; })).concat([16, 34]) },
      { name: 'Kano rules', rows: rules, widths: [30, 18, 18, 18, 18, 18] }
    ]);
  }
  document.getElementById('btn-xlsx').addEventListener('click', function () {
    try { SK.download(buildXlsx(), slug() + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); xflash('Excel workbook downloaded: summary, results by group, answers, group comparison and the Kano rules.'); }
    catch (e) { xflash('The Excel file could not be made in this browser. Try Results (CSV).'); }
  });

  function drawQuestionnaire() {
    var C = { ink: '#17212B', muted: '#55626D', line: '#C3CCCF', accent: '#1F6F8B' };
    var P = SK.pager({ font: { display: "'Archivo'", body: "'Source Sans 3'" }, color: C, runHead: (state.project || 'Kano questionnaire') + ' · questionnaire' });
    var L = P.L, R = P.R, F = P.font;
    P.newPage(); P.y = 110;
    P.txt('Speculative Kano Analysis · questionnaire', L, P.y, F(600, 20, 'body'), C.accent);
    P.y += 60; P.y = P.wrap(state.project || 'Kano questionnaire', L, P.y, F(800, 42), C.ink, R - L, 50);
    if (state.seed) { P.y += 2; P.y = P.wrap(state.seed, L, P.y, F(400, 21, 'body'), C.muted, R - L, 30); }
    P.y += 4; P.line(L, P.y, R, P.y, C.accent, 4);
    P.y += 52; P.txt('Name or code: ____________________________', L, P.y, F(400, 21, 'body'), C.ink);
    P.txt('Role / group: ______________________', R, P.y, F(400, 21, 'body'), C.ink, 'right');
    P.y += 48;
    P.y = P.wrap('For each feature, tick ONE box in each row: how you feel if the object HAS the feature, and how you feel if it does NOT have it. Then circle how important the feature is to you, from 1 (not important) to 10 (very important). If you were given a role card, answer as that role, not as yourself.', L, P.y, F(400, 19, 'body'), C.muted, R - L, 28);
    var slot = (R - L) / 5;
    function options(y) {
      ANS.forEach(function (a, k) {
        var x = L + k * slot;
        P.g.strokeStyle = C.ink; P.g.lineWidth = 2; P.g.strokeRect(x, y - 19, 22, 22);
        P.txt(a.t, x + 32, y, F(400, 19, 'body'), C.ink);
      });
    }
    state.features.forEach(function (f, i) {
      P.ensure(f.desc ? 360 : 330);
      P.y += 54;
      P.txt(code(i), L, P.y, F(700, 22), C.accent);
      P.txt(fname(f, i), L + 58, P.y, F(700, 24), C.ink, 'left', R - L - 58);
      if (f.desc) { P.y += 30; P.y = P.wrap(f.desc, L + 58, P.y, F(400, 18, 'body'), C.muted, R - L - 58, 26) - 26; }
      P.y += 44; P.txt('If it HAS this feature, I feel:', L, P.y, F(600, 19, 'body'), C.ink);
      P.y += 40; options(P.y);
      P.y += 50; P.txt('If it does NOT have this feature, I feel:', L, P.y, F(600, 19, 'body'), C.ink);
      P.y += 40; options(P.y);
      P.y += 54; P.txt('How important is it to you?', L, P.y, F(600, 19, 'body'), C.ink);
      for (var n = 1; n <= 10; n++) {
        var cx = L + 400 + (n - 1) * 62;
        P.g.strokeStyle = C.line; P.g.lineWidth = 1.5; P.g.beginPath(); P.g.arc(cx, P.y - 7, 19, 0, Math.PI * 2); P.g.stroke();
        P.txt(String(n), cx, P.y, F(600, 18, 'body'), C.ink, 'center');
      }
      P.y += 30; P.line(L, P.y, R, P.y, C.line, 1);
    });
    P.footer('Enter the answers in the Kano worksheet (step 3: Answers), or type them into the CSV template.');
    return P.pages;
  }
  function saveQuestionnaire() {
    var go = function () {
      try { SK.download(SK.pdf(drawQuestionnaire()), slug() + '-questionnaire.pdf', 'application/pdf'); xflash('Blank questionnaire downloaded: ' + state.features.length + ' features, ready to print.'); iflash('Blank questionnaire downloaded.'); }
      catch (e) { xflash('The questionnaire could not be made in this browser.'); }
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go); else go();
  }
  document.querySelectorAll('[data-act="questionnaire"]').forEach(function (b) { b.addEventListener('click', saveQuestionnaire); });

  var deck = SK.deck({
    btnClass: 'btn small',
    title: function () { return state.project || 'Speculative Kano Analysis'; },
    context: function () { return { res: analyse(state.filter), who: state.filter === 'All' ? 'all respondents' : state.filter }; },
    slides: [
      function () {
        return '<p class="sk-eyebrow">Speculative Kano Analysis' + (state.team ? ' · ' + esc(state.team) : '') + '</p>' +
          '<p class="sk-big">' + esc(state.project || 'Untitled project') + '</p>' +
          (state.seed ? '<p class="sk-sub">' + esc(state.seed) + '</p>' : '') +
          '<p class="sk-sub">' + state.features.length + ' features · ' + answeredCount() + ' respondents answered, in ' + state.segments.length + ' stakeholder groups</p>';
      },
      function (c) {
        return '<div class="sk-two"><div class="chart-box">' + chartSVG(c.res) + '</div><div style="display:grid;gap:14px"><p class="sk-eyebrow">Kano map · ' + esc(c.who) + '</p><ul class="sk-list">' +
          c.res.map(function (r) { return '<li><b>' + code(r.i) + ' ' + esc(fname(r.f, r.i)) + '</b><br>' + (r.n ? chip(r.cont) + ' <span class="hint">n = ' + r.n + ', importance ' + fmt(r.z, 1) + '</span>' : '<span class="chip none">no answers</span>') + '</li>'; }).join('') +
          '</ul></div></div>';
      },
      function (c) {
        return '<p class="sk-eyebrow">Answer mix · ' + esc(c.who) + '</p><p class="sk-sub">Each answer pair sorted with the Kano table. The outlined part is the most common category; when it differs from the map, people are split.</p>' +
          '<div class="chart-box">' + discSVG(c.res) + '</div><div class="legend">' + CATS.map(function (k) { return chip(k); }).join('') + '</div>';
      },
      function () {
        return '<p class="sk-eyebrow">Same feature, different people</p><div class="tbl-scroll"><table>' + document.getElementById('cmp-table').innerHTML + '</table></div>' +
          '<ul class="insights">' + document.getElementById('insights').innerHTML + '</ul>';
      },
      function () {
        return '<p class="sk-eyebrow">Our reading</p><p class="sk-sub" style="color:var(--ink)">' + (state.dark ? esc(state.dark) : '<span class="hint">Write your reading in the worksheet.</span>') + '</p>' +
          '<p class="sk-eyebrow">Provocation for the class</p><p class="sk-quote">' + (state.prov ? esc(state.prov) : 'Is [trade-off] worth [benefit]?') + '</p>';
      }
    ]
  });
  document.getElementById('btn-present').addEventListener('click', function () { renderResults(); deck.open(); });

  // ---------- survey: survey CSV (one row per respondent) and its import ----------
  function surveyCols() {
    var cols = [];
    state.features.forEach(function (f, i) {
      var c = code(i), n = fname(f, i);
      cols.push({ i: i, k: 'fun', head: c + ' · ' + n + ' — if the object HAS it [' + c + ' fun]' });
      cols.push({ i: i, k: 'dys', head: c + ' · ' + n + ' — if it does NOT have it [' + c + ' dys]' });
      cols.push({ i: i, k: 'imp', head: c + ' · ' + n + ' — importance 1 to 10 [' + c + ' imp]' });
    });
    return cols;
  }
  function sflash(m) { var ss = document.getElementById('survey-status'); ss.textContent = m; clearTimeout(sflash.t); sflash.t = setTimeout(function () { ss.textContent = ''; }, 8000); }
  document.getElementById('btn-survey-csv').addEventListener('click', function () {
    var cols = surveyCols();
    var rows = [['Respondent name or code', 'Stakeholder group'].concat(cols.map(function (c) { return c.head; }))];
    rows.push(['# One row per respondent. In each "HAS it" and "does NOT have it" column write one of: I like it, I expect it, I am neutral, I can tolerate it, I dislike it. Importance is a number from 1 to 10. Stakeholder groups: ' + state.segments.join(', ') + '. Rows starting with # are ignored. Keep the [codes] in the header.']);
    state.people.forEach(function (p, j) {
      var row = [pname(p, j), p.segment || ''];
      cols.forEach(function (c) {
        var r = state.resp[p.id + '|' + state.features[c.i].id] || {};
        row.push(c.k === 'imp' ? (r.imp == null ? '' : r.imp) : (r[c.k === 'fun' ? 'f' : 'd'] ? ans(r[c.k === 'fun' ? 'f' : 'd']).t : ''));
      });
      rows.push(row);
    });
    download(csvBlob(rows), slug() + '-survey.csv');
    sflash('Survey CSV downloaded: one row per respondent. Fill it in, save as CSV, then choose Open CSV.');
  });
  function importWide(rows) {
    var head = rows[0], map = [], nameC = -1, segC = -1;
    head.forEach(function (h, i) {
      var m = String(h).match(/\[F(\d+) (fun|dys|imp)\]/i);
      if (m) map[i] = { fi: Number(m[1]) - 1, k: m[2].toLowerCase(), name: (String(h).match(/F\d+\s*·\s*([^\[—]+)/) || [])[1] };
      else if (nameC < 0 && /name|code|respondent|user/i.test(h)) nameC = i;
      else if (segC < 0 && /group|role|segment|stakeholder/i.test(h)) segC = i;
    });
    if (state.isExample) { state = blankState(); state.features = []; state.people = []; fillFields(); }
    var added = 0, people = 0, bad = 0;
    rows.slice(1).forEach(function (r, ri) {
      var first = String(r[0] || '').trim(), nm = nameC > -1 ? String(r[nameC] || '').trim() : '';
      if (first.charAt(0) === '#' || nm.charAt(0) === '#') return;
      if (!map.some(function (c, ci) { return c && String(r[ci] || '').trim(); })) return;
      nm = nm || ('Respondent ' + (state.people.length + 1));
      var p = state.people.find(function (x) { return (x.name || '').toLowerCase() === nm.toLowerCase(); });
      if (!p) {
        var sg = segC > -1 ? String(r[segC] || '').trim() : '';
        if (sg && state.segments.indexOf(sg) < 0) state.segments.push(sg);
        p = { id: nid('p'), name: nm, segment: sg || state.segments[0] || '' }; state.people.push(p); people += 1;
      }
      map.forEach(function (c, ci) {
        if (!c) return;
        while (state.features.length <= c.fi && state.features.length < 12) state.features.push({ id: nid('f'), name: '', desc: '' });
        var f = state.features[c.fi]; if (!f) return;
        if (!f.name && c.name) f.name = c.name.trim();
        var raw = String(r[ci] || '').trim(); if (!raw) return;
        var key = p.id + '|' + f.id, cur = state.resp[key] || {};
        if (c.k === 'imp') { var v = Math.round(Number((raw.match(/\d+(\.\d+)?/) || [])[0])); if (isNaN(v)) bad += 1; else cur.imp = Math.max(1, Math.min(10, v)); }
        else { var a = matchAnswer(raw); if (!a) { bad += 1; return; } cur[c.k === 'fun' ? 'f' : 'd'] = a; }
        state.resp[key] = cur;
      });
    });
    state.features.forEach(function (f) { state.people.forEach(function (p) { var r = state.resp[p.id + '|' + f.id]; if (r && r.f && r.d) added += 1; }); });
    if (!state.people.length) state.people.push({ id: nid('p'), name: 'Respondent 1', segment: state.segments[0] });
    if (!state.features.length) state.features.push({ id: nid('f'), name: '', desc: '' });
    state.current = state.people[0].id; state.isExample = false;
    setBanner(); save(); renderAll();
    iflash('Opened the survey: ' + people + ' new respondent' + (people === 1 ? '' : 's') + ', ' + added + ' complete answer pairs in total' + (bad ? ', ' + bad + ' cell' + (bad === 1 ? '' : 's') + ' could not be read and were left blank' : '') + '. See step 4 for the results.');
  }
  // On-page questionnaire (answer on this device, or share a link and paste answer codes)
  SK.survey({
    tool: 'kano', mount: document.getElementById('sv-live'), btnClass: 'btn small', questionnaireUrl: SD_MODE === 'analysis' ? 'questionnaire.html' : null, publish: SD_MODE === 'analysis', inbox: SD_MODE === 'analysis', notify: sflash,
    spec: function () {
      var choices = ANS.map(function (a) { return a.t; });
      return {
        title: state.project || 'Kano survey',
        intro: 'For each feature you will answer two questions: how you feel if the object HAS the feature, and how you feel if it does NOT have it. Then rate how important it is to you, from 1 to 10.' + (state.seed ? '\n\nScenario: ' + state.seed : '') + '\n\nIf you were given a role card, answer as that role, not as yourself.',
        fields: [{ key: 'name', label: 'Your name or code', type: 'text', required: true }].concat(state.segments.length ? [{ key: 'group', label: 'Which stakeholder group do you represent?', type: 'select', options: state.segments.slice(), required: true }] : []),
        sections: state.features.map(function (f, i) {
          return { title: code(i) + ' · ' + fname(f, i), help: f.desc || '', questions: [
            { key: f.id + '|f', type: 'choice', label: 'How do you feel if the object HAS this feature?', options: choices },
            { key: f.id + '|d', type: 'choice', label: 'How do you feel if the object does NOT have this feature?', options: choices },
            { key: f.id + '|imp', type: 'scale', label: 'How important is this feature to you?', lo: 1, hi: 10, loLabel: 'not important', hiLabel: 'very important' }
          ] };
        })
      };
    },
    onAnswers: function (list) {
      if (state.isExample) { state.isExample = false; state.people = []; state.resp = {}; setBanner(); }
      // drop unanswered placeholder respondents ("Respondent 1" …) once real answers arrive
      state.people = state.people.filter(function (p) { return !/^Respondent \d+$/.test(p.name || '') || state.features.some(function (f) { var x = state.resp[p.id + '|' + f.id]; return x && (x.f || x.d || x.imp != null); }); });
      list.forEach(function (r) {
        var nm = String(r.fields.name || '').trim().slice(0, 40) || ('Respondent ' + (state.people.length + 1)), sg = String(r.fields.group || '').trim();
        var p = state.people.find(function (x) { return (x.name || '').toLowerCase() === nm.toLowerCase(); });
        if (sg && state.segments.indexOf(sg) < 0) state.segments.push(sg);
        if (!p) { p = { id: nid('p'), name: nm, segment: sg || state.segments[0] || '' }; state.people.push(p); } else if (sg) p.segment = sg;
        state.features.forEach(function (f) {
          var fa = matchAnswer(r.a[f.id + '|f']), da = matchAnswer(r.a[f.id + '|d']), imp = r.a[f.id + '|imp'];
          if (!fa && !da && imp == null) return;
          state.resp[p.id + '|' + f.id] = { f: fa || '', d: da || '', imp: imp == null ? null : Math.max(1, Math.min(10, Math.round(imp))) };
        });
      });
      if (state.people.length) state.current = state.people[state.people.length - 1].id;
      save(); renderAll();
      var m = list.length + ' response' + (list.length === 1 ? '' : 's') + ' added. ' + state.people.length + ' respondent' + (state.people.length === 1 ? '' : 's') + ' in total: see step 4 for the results.';
      sflash(m); return m;
    }
  });
  SK.ensureStyle();

  fillFields(); setBanner(); renderAll();
})();
