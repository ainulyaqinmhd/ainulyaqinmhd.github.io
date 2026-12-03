/* Speculative House of Quality: shared by playground.html and analysis.html. The page sets data-mode on <body>. */
var SD_MODE = document.body.getAttribute("data-mode") || "playground";
(function () {
  var KEY = SD_MODE === 'analysis' ? 'speculative-hoq-study' : 'speculative-hoq-v1';
  var W = 120;
  var REL_STEPS = [0, 1, 3, 9];
  var ROOF_STEPS = ['', '+', '++', '-', '--'];
  var uid = 0;
  function nid(p) { uid += 1; return p + Date.now().toString(36) + uid; }

  function exampleState() {
    return {
      isExample: true,
      project: 'The polite restaurant robot',
      team: 'Example',
      seed: 'What if restaurants only served customers their robots rated well, by 2045?',
      features: [
        { id: 'f1', name: 'Customer rating score' },
        { id: 'f2', name: 'Face scan at the door' },
        { id: 'f3', name: 'Auto-pay from wallet' }
      ],
      needs: [
        { id: 'n1', who: 'Everyday citizen', need: 'Fast, easy service', imp: 3 },
        { id: 'n2', who: 'Elderly person, no smartphone', need: 'Can still order a meal', imp: 1 },
        { id: 'n3', who: 'Restaurant company', need: 'Cut staff costs', imp: 5 },
        { id: 'n4', who: 'The robot (AI system)', need: 'Avoid “difficult” customers', imp: 4 }
      ],
      rel: {
        'n1|f1': 1, 'n1|f2': 3, 'n1|f3': 9,
        'n2|f1': 0, 'n2|f2': 0, 'n2|f3': 0,
        'n3|f1': 9, 'n3|f2': 9, 'n3|f3': 9,
        'n4|f1': 9, 'n4|f2': 3, 'n4|f3': 1
      },
      roof: { 'f1|f2': '+', 'f2|f3': '++' },
      dark: 'The customer rating score: it scores highest (84) and serves the company and the robot, while the elderly person gets 0 from every feature.',
      prov: 'Is a faster, cheaper restaurant worth it if some people are never served?'
    };
  }
  function blankState() {
    return {
      isExample: false, project: '', team: '', seed: '',
      features: [{ id: nid('f'), name: '' }, { id: nid('f'), name: '' }, { id: nid('f'), name: '' }],
      needs: [
        { id: nid('n'), who: 'Everyday citizen', need: '', imp: 3 },
        { id: nid('n'), who: 'Vulnerable person', need: '', imp: 1 },
        { id: nid('n'), who: 'Company or government', need: '', imp: 5 },
        { id: nid('n'), who: 'The AI system', need: '', imp: 4 }
      ],
      rel: {}, roof: {}, dark: '', prov: ''
    };
  }

  var state;
  try { var raw = localStorage.getItem(KEY); state = raw ? JSON.parse(raw) : null; } catch (e) { state = null; }
  if (!state || !state.features || !state.needs) state = SD_MODE === 'analysis' ? blankState() : exampleState();

  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }, 250);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function rel(n, f) { return state.rel[n + '|' + f] || 0; }
  function pairKey(a, b) { return a + '|' + b; }
  function sym(v) { return v === 9 ? '●' : v === 3 ? '○' : v === 1 ? '△' : '·'; }
  function relWord(v) { return v === 9 ? 'strong' : v === 3 ? 'medium' : v === 1 ? 'weak' : 'none'; }
  function roofWord(v) { return v === '++' ? 'strongly support' : v === '+' ? 'support' : v === '-' ? 'work against' : v === '--' ? 'strongly work against' : 'no link'; }
  function roofShow(v) { return v === '-' ? '−' : v === '--' ? '−−' : v; }
  function fname(f, i) { return (f.name && f.name.trim()) || ('Feature ' + String.fromCharCode(65 + i)); }
  function nname(n, i) { return (n.who && n.who.trim()) || ('Stakeholder ' + (i + 1)); }

  var house = document.getElementById('house');

  function buildRoof() {
    var n = state.features.length;
    var H = n * W / 2;
    var widthPx = n * W;
    var parts = ['<svg width="' + widthPx + '" height="' + H + '" viewBox="0 0 ' + widthPx + ' ' + H + '" role="group" aria-label="Roof: correlations between features">'];
    parts.push('<polygon class="outline" points="0,' + H + ' ' + widthPx + ',' + H + ' ' + (widthPx / 2) + ',0"/>');
    for (var i = 0; i < n; i++) {
      for (var j = i + 1; j < n; j++) {
        var cx = ((i + j) / 2 + 0.5) * W;
        var cy = H - (j - i) * W / 2;
        var k = pairKey(state.features[i].id, state.features[j].id);
        var v = state.roof[k] || '';
        var cls = v.indexOf('-') === 0 ? 'neg' : v ? 'pos' : '';
        var label = fname(state.features[i], i) + ' and ' + fname(state.features[j], j) + ': ' + roofWord(v) + '. Press to change.';
        parts.push('<g class="pair ' + cls + '" tabindex="0" role="button" data-pair="' + k + '" aria-label="' + esc(label) + '">' +
          '<polygon points="' + cx + ',' + (cy - W / 2) + ' ' + (cx + W / 2) + ',' + cy + ' ' + cx + ',' + (cy + W / 2) + ' ' + (cx - W / 2) + ',' + cy + '"/>' +
          '<text x="' + cx + '" y="' + (cy + 6) + '">' + esc(roofShow(v)) + '</text></g>');
      }
    }
    parts.push('</svg>');
    return parts.join('');
  }

  function render() {
    var n = state.features.length;
    house.style.gridTemplateColumns = 'var(--need-w) var(--imp-w) repeat(' + n + ', var(--fw)) var(--served-w)';
    var h = [];
    // roof row
    h.push('<div class="cell blank roof-label" style="grid-column: span 2"><b style="color:var(--ink)">Roof</b><span>Do two features help or fight each other? Click a diamond.</span></div>');
    h.push('<div class="cell blank roof-wrap" style="grid-column: span ' + n + '">' + (n > 1 ? buildRoof() : '') + '</div>');
    h.push('<div class="cell blank"></div>');
    // header row
    h.push('<div class="cell head hrow-first hcol-first">Needs (WHAT)<small>Who, and what they need</small></div>');
    h.push('<div class="cell head hrow-first">Importance<small>1–5, by power</small></div>');
    state.features.forEach(function (f, i) {
      h.push('<div class="cell head feat-head hrow-first">' +
        '<span class="tag">HOW ' + String.fromCharCode(65 + i) + (n > 2 ? ' <button class="x" type="button" data-del-feat="' + f.id + '" aria-label="Remove feature ' + String.fromCharCode(65 + i) + '">✕</button>' : '') + '</span>' +
        '<textarea id="feat-' + f.id + '" data-feat="' + f.id + '" placeholder="Feature name" aria-label="Feature ' + String.fromCharCode(65 + i) + ' name">' + esc(f.name) + '</textarea></div>');
    });
    h.push('<div class="cell head hrow-first">Served?<small>Sum of relationships</small></div>');
    // need rows
    state.needs.forEach(function (nd, r) {
      h.push('<div class="cell need hcol-first"><div class="need-top">' +
        '<input type="text" class="who" id="who-' + nd.id + '" data-who="' + nd.id + '" value="' + esc(nd.who) + '" placeholder="Stakeholder" aria-label="Stakeholder ' + (r + 1) + '">' +
        (state.needs.length > 2 ? '<button class="x" type="button" data-del-need="' + nd.id + '" aria-label="Remove stakeholder ' + (r + 1) + '">✕</button>' : '') +
        '</div><input type="text" class="what" id="need-' + nd.id + '" data-need="' + nd.id + '" value="' + esc(nd.need) + '" placeholder="needs to…" aria-label="Need of stakeholder ' + (r + 1) + '"></div>');
      var opts = '';
      for (var s = 1; s <= 5; s++) opts += '<option value="' + s + '"' + (nd.imp === s ? ' selected' : '') + '>' + s + '</option>';
      h.push('<div class="cell imp"><select id="imp-' + nd.id + '" data-imp="' + nd.id + '" aria-label="Importance for stakeholder ' + (r + 1) + '">' + opts + '</select></div>');
      state.features.forEach(function (f) {
        var v = rel(nd.id, f.id);
        h.push('<div class="cell rel"><button type="button" data-rel="' + nd.id + '|' + f.id + '" data-v="' + v + '"><span class="sym">' + sym(v) + '</span><span class="num">' + v + '</span></button></div>');
      });
      h.push('<div class="cell served" id="served-' + nd.id + '"></div>');
    });
    // score row
    h.push('<div class="cell score-label hcol-first" style="grid-column: span 2">Feature score<small>Σ importance × relationship</small></div>');
    state.features.forEach(function (f) { h.push('<div class="cell score" id="score-' + f.id + '"></div>'); });
    h.push('<div class="cell blank"></div>');
    house.innerHTML = h.join('');
    document.getElementById('btn-add-feat').disabled = n >= 6;
    document.getElementById('btn-add-need').disabled = state.needs.length >= 7;
    updateRelLabels();
    compute();
  }

  function updateRelLabels() {
    house.querySelectorAll('button[data-rel]').forEach(function (b) {
      var parts = b.getAttribute('data-rel').split('|');
      var ni = state.needs.findIndex(function (x) { return x.id === parts[0]; });
      var fi = state.features.findIndex(function (x) { return x.id === parts[1]; });
      var v = Number(b.getAttribute('data-v'));
      b.setAttribute('aria-label', fname(state.features[fi], fi) + ' for ' + nname(state.needs[ni], ni) + ': ' + v + ', ' + relWord(v) + '. Press to change.');
    });
  }

  function compute() {
    var scores = state.features.map(function (f) {
      return state.needs.reduce(function (sum, nd) { return sum + nd.imp * rel(nd.id, f.id); }, 0);
    });
    var max = Math.max.apply(null, scores.concat([0]));
    var order = scores.map(function (s, i) { return { s: s, i: i }; }).sort(function (a, b) { return b.s - a.s; });
    state.features.forEach(function (f, i) {
      var el = document.getElementById('score-' + f.id);
      if (!el) return;
      var rank = order.findIndex(function (o) { return o.i === i; }) + 1;
      var pct = max ? Math.round(scores[i] / max * 100) : 0;
      el.className = 'cell score' + (max && scores[i] === max ? ' top' : '');
      el.innerHTML = '<span class="val">' + scores[i] + '</span><span class="bar"><span style="width:' + pct + '%"></span></span><span class="rank">' + (max ? 'Rank ' + rank : '—') + '</span>';
    });
    var served = state.needs.map(function (nd) {
      return state.features.reduce(function (sum, f) { return sum + rel(nd.id, f.id); }, 0);
    });
    var smax = Math.max.apply(null, served.concat([0]));
    state.needs.forEach(function (nd, r) {
      var el = document.getElementById('served-' + nd.id);
      if (!el) return;
      var v = served[r], pill;
      if (!smax) pill = '<span class="pill none">Not scored</span>';
      else if (v === 0) pill = '<span class="pill crit">Left out</span>';
      else if (v < smax / 3) pill = '<span class="pill warn">Underserved</span>';
      else pill = '<span class="pill good">Served</span>';
      el.innerHTML = pill + '<span class="pts">' + v + ' pts</span>';
    });
    renderInsights(scores, served);
  }

  function renderInsights(scores, served) {
    var out = [];
    var max = Math.max.apply(null, scores.concat([0]));
    if (!max) {
      out.push({ t: 'Fill the matrix to see which feature the future will build first.' });
    } else {
      var ti = scores.indexOf(max);
      out.push({ t: '<b>Built first:</b> “' + esc(fname(state.features[ti], ti)) + '” has the highest score (' + max + ').' });
      var smax = Math.max.apply(null, served);
      var bi = served.indexOf(smax);
      out.push({ t: '<b>Best served:</b> ' + esc(nname(state.needs[bi], bi)) + ' (' + smax + ' pts).' });
      var left = state.needs.filter(function (nd, i) { return served[i] === 0; });
      if (left.length) {
        out.push({ c: 'crit', t: '<b>Left out:</b> ' + left.map(function (nd) { return esc(nname(nd, state.needs.indexOf(nd))); }).join(', ') + ' ' + (left.length > 1 ? 'get' : 'gets') + ' nothing from any feature.' });
      } else {
        var smin = Math.min.apply(null, served);
        var wi = served.indexOf(smin);
        out.push({ c: 'warn', t: '<b>Least served:</b> ' + esc(nname(state.needs[wi], wi)) + ' (' + smin + ' pts).' });
      }
    }
    var conflicts = [];
    for (var i = 0; i < state.features.length; i++) {
      for (var j = i + 1; j < state.features.length; j++) {
        var v = state.roof[pairKey(state.features[i].id, state.features[j].id)] || '';
        if (v.indexOf('-') === 0) conflicts.push('“' + esc(fname(state.features[i], i)) + '” works against “' + esc(fname(state.features[j], j)) + '”');
      }
    }
    out.push(conflicts.length ? { c: 'warn', t: '<b>Built-in conflict:</b> ' + conflicts.join('; ') + '.' } : { t: '<b>Roof:</b> no conflicts marked yet. Are any two features really in harmony for everyone?' });
    document.getElementById('insights').innerHTML = out.map(function (o) { return '<li' + (o.c ? ' class="' + o.c + '"' : '') + '>' + o.t + '</li>'; }).join('');
  }

  function setBanner() { document.getElementById('example-banner').hidden = !state.isExample; }
  function fillFields() {
    document.getElementById('f-project').value = state.project || '';
    document.getElementById('f-team').value = state.team || '';
    document.getElementById('f-seed').value = state.seed || '';
    document.getElementById('f-dark').value = state.dark || '';
    document.getElementById('f-prov').value = state.prov || '';
  }
  function markEdited() { if (state.isExample) { state.isExample = false; setBanner(); } }

  // events
  house.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-rel]');
    if (b) {
      var k = b.getAttribute('data-rel');
      var cur = REL_STEPS.indexOf(state.rel[k] || 0);
      var next = REL_STEPS[(cur + (e.shiftKey ? REL_STEPS.length - 1 : 1)) % REL_STEPS.length];
      state.rel[k] = next;
      b.setAttribute('data-v', next);
      b.querySelector('.sym').textContent = sym(next);
      b.querySelector('.num').textContent = next;
      markEdited(); updateRelLabels(); compute(); save();
      return;
    }
    var g = e.target.closest('g.pair');
    if (g) { cycleRoof(g.getAttribute('data-pair'), e.shiftKey); return; }
    var df = e.target.closest('[data-del-feat]');
    if (df) {
      var fid = df.getAttribute('data-del-feat');
      state.features = state.features.filter(function (f) { return f.id !== fid; });
      Object.keys(state.rel).forEach(function (k) { if (k.split('|')[1] === fid) delete state.rel[k]; });
      Object.keys(state.roof).forEach(function (k) { if (k.split('|').indexOf(fid) > -1) delete state.roof[k]; });
      markEdited(); render(); save(); return;
    }
    var dn = e.target.closest('[data-del-need]');
    if (dn) {
      var nid2 = dn.getAttribute('data-del-need');
      state.needs = state.needs.filter(function (x) { return x.id !== nid2; });
      Object.keys(state.rel).forEach(function (k) { if (k.split('|')[0] === nid2) delete state.rel[k]; });
      markEdited(); render(); save();
    }
  });
  house.addEventListener('keydown', function (e) {
    var g = e.target.closest && e.target.closest('g.pair');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); cycleRoof(g.getAttribute('data-pair'), e.shiftKey); }
  });
  function cycleRoof(k, back) {
    var cur = ROOF_STEPS.indexOf(state.roof[k] || '');
    state.roof[k] = ROOF_STEPS[(cur + (back ? ROOF_STEPS.length - 1 : 1)) % ROOF_STEPS.length];
    markEdited();
    var wrap = house.querySelector('.roof-wrap');
    wrap.innerHTML = buildRoof();
    var again = wrap.querySelector('g.pair[data-pair="' + k + '"]');
    if (again) again.focus();
    compute(); save();
  }
  house.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset.feat) { var f = state.features.find(function (x) { return x.id === t.dataset.feat; }); if (f) f.name = t.value; }
    else if (t.dataset.who) { var a = state.needs.find(function (x) { return x.id === t.dataset.who; }); if (a) a.who = t.value; }
    else if (t.dataset.need) { var b = state.needs.find(function (x) { return x.id === t.dataset.need; }); if (b) b.need = t.value; }
    else return;
    markEdited(); updateRelLabels(); compute(); save();
  });
  house.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.imp) {
      var nd = state.needs.find(function (x) { return x.id === t.dataset.imp; });
      if (nd) nd.imp = Number(t.value);
      markEdited(); compute(); save();
    }
  });
  [['f-project', 'project'], ['f-team', 'team'], ['f-seed', 'seed'], ['f-dark', 'dark'], ['f-prov', 'prov']].forEach(function (p) {
    document.getElementById(p[0]).addEventListener('input', function (e) { state[p[1]] = e.target.value; markEdited(); save(); });
  });
  document.getElementById('btn-add-feat').addEventListener('click', function () {
    if (state.features.length >= 6) return;
    state.features.push({ id: nid('f'), name: '' }); markEdited(); render(); save();
  });
  document.getElementById('btn-add-need').addEventListener('click', function () {
    if (state.needs.length >= 7) return;
    state.needs.push({ id: nid('n'), who: '', need: '', imp: 3 }); markEdited(); render(); save();
  });

  var pendingClear = false;
  function clearHouse(btn) {
    if (!state.isExample && !pendingClear) {
      pendingClear = true;
      btn.textContent = 'Click again to erase';
      setTimeout(function () { pendingClear = false; btn.textContent = 'Clear for my project'; }, 3000);
      return;
    }
    pendingClear = false;
    btn.textContent = 'Clear for my project';
    state = blankState(); fillFields(); setBanner(); render(); save();
    flash('Cleared. Start with your stakeholders.');
  }
  document.getElementById('btn-clear').addEventListener('click', function (e) { clearHouse(e.currentTarget); });
  document.getElementById('btn-clear-banner').addEventListener('click', function (e) { clearHouse(e.currentTarget); });
  var pendingExample = false;
  document.getElementById('btn-example').addEventListener('click', function (e) {
    var btn = e.currentTarget;
    if (!state.isExample && !pendingExample) {
      pendingExample = true; btn.textContent = 'Replace my work? Click again';
      setTimeout(function () { pendingExample = false; btn.textContent = 'Load example'; }, 3000);
      return;
    }
    pendingExample = false; btn.textContent = 'Load example';
    state = exampleState(); fillFields(); setBanner(); render(); save();
  });

  function summary() {
    var scores = state.features.map(function (f) { return state.needs.reduce(function (s, nd) { return s + nd.imp * rel(nd.id, f.id); }, 0); });
    var lines = [];
    lines.push('SPECULATIVE HOUSE OF QUALITY');
    lines.push('Project: ' + (state.project || '—'));
    lines.push('By: ' + (state.team || '—'));
    lines.push('What if: ' + (state.seed || '—'));
    lines.push('');
    lines.push('Features: ' + state.features.map(function (f, i) { return String.fromCharCode(65 + i) + ' = ' + fname(f, i); }).join(' | '));
    lines.push('');
    lines.push(['Stakeholder: need', 'Imp'].concat(state.features.map(function (f, i) { return String.fromCharCode(65 + i); })).concat(['Served']).join('\t'));
    state.needs.forEach(function (nd, r) {
      var row = [nname(nd, r) + ': ' + (nd.need || '—'), nd.imp];
      var tot = 0;
      state.features.forEach(function (f) { var v = rel(nd.id, f.id); tot += v; row.push(v); });
      row.push(tot);
      lines.push(row.join('\t'));
    });
    lines.push(['Feature score', ''].concat(scores).join('\t'));
    var roofLines = [];
    for (var i = 0; i < state.features.length; i++) for (var j = i + 1; j < state.features.length; j++) {
      var v = state.roof[pairKey(state.features[i].id, state.features[j].id)];
      if (v) roofLines.push(String.fromCharCode(65 + i) + ' & ' + String.fromCharCode(65 + j) + ': ' + roofWord(v));
    }
    lines.push('');
    lines.push('Roof: ' + (roofLines.length ? roofLines.join('; ') : 'none marked'));
    lines.push('');
    lines.push('Darkest feature: ' + (state.dark || '—'));
    lines.push('Provocation: ' + (state.prov || '—'));
    return lines.join('\n');
  }
  function flash(msg) {
    var s = document.getElementById('status'); s.textContent = msg;
    clearTimeout(flash.t); flash.t = setTimeout(function () { s.textContent = ''; }, 3500);
  }
  document.getElementById('btn-copy').addEventListener('click', function () {
    var text = summary();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      flash(ok ? 'Summary copied. Paste it into your report.' : 'Copy was blocked. Take a screenshot of the house instead.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash('Summary copied. Paste it into your report.'); }, fallback);
    } else fallback();
  });

  // ---------- export ----------
  function slug() {
    var base = (state.project || 'house-of-quality').toLowerCase().replace(/[^a-z0-9一-鿿]+/g, '-').replace(/^-+|-+$/g, '');
    return (base || 'house-of-quality').slice(0, 60);
  }
  function xflash(msg) {
    var s = document.getElementById('export-status'); s.textContent = msg;
    clearTimeout(xflash.t); xflash.t = setTimeout(function () { s.textContent = ''; }, 4000);
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  document.getElementById('btn-csv').addEventListener('click', function () {
    var rows = [];
    rows.push(['Project', state.project || '']);
    rows.push(['By', state.team || '']);
    rows.push(['What if', state.seed || '']);
    rows.push([]);
    rows.push(['Stakeholder', 'Need', 'Importance'].concat(state.features.map(function (f, i) { return fname(f, i); })).concat(['Served (pts)']));
    state.needs.forEach(function (nd, r) {
      var tot = 0, row = [nname(nd, r), nd.need || '', nd.imp];
      state.features.forEach(function (f) { var v = rel(nd.id, f.id); tot += v; row.push(v); });
      row.push(tot); rows.push(row);
    });
    rows.push(['Feature score', '', ''].concat(state.features.map(function (f) {
      return state.needs.reduce(function (s, nd) { return s + nd.imp * rel(nd.id, f.id); }, 0);
    })));
    rows.push([]);
    rows.push(['Roof: feature', 'Roof: feature', 'Relationship']);
    for (var i = 0; i < state.features.length; i++) for (var j = i + 1; j < state.features.length; j++) {
      var v = state.roof[pairKey(state.features[i].id, state.features[j].id)];
      if (v) rows.push([fname(state.features[i], i), fname(state.features[j], j), roofWord(v)]);
    }
    rows.push([]);
    rows.push(['Darkest feature', state.dark || '']);
    rows.push(['Provocation', state.prov || '']);
    var csv = '﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), slug() + '.csv');
    xflash('CSV downloaded. It opens in Excel or Google Sheets.');
  });
  document.getElementById('btn-json').addEventListener('click', function () {
    var data = JSON.parse(JSON.stringify(state)); data.format = 'speculative-hoq'; data.version = 1;
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), slug() + '.json');
    xflash('Saved. Use “Open saved work” to continue later, on any device.');
  });
  document.getElementById('file-open').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var d = JSON.parse(reader.result);
        if (!d || !Array.isArray(d.features) || !Array.isArray(d.needs)) throw new Error('bad');
        state = {
          isExample: false, project: d.project || '', team: d.team || '', seed: d.seed || '',
          features: d.features.slice(0, 6).map(function (f) { return { id: String(f.id), name: String(f.name || '') }; }),
          needs: d.needs.slice(0, 7).map(function (n) { return { id: String(n.id), who: String(n.who || ''), need: String(n.need || ''), imp: Math.min(5, Math.max(1, Number(n.imp) || 3)) }; }),
          rel: {}, roof: {}, dark: d.dark || '', prov: d.prov || ''
        };
        Object.keys(d.rel || {}).forEach(function (k) { var v = Number(d.rel[k]); if (REL_STEPS.indexOf(v) > -1) state.rel[k] = v; });
        Object.keys(d.roof || {}).forEach(function (k) { if (ROOF_STEPS.indexOf(d.roof[k]) > -1) state.roof[k] = d.roof[k]; });
        fillFields(); setBanner(); render(); save();
        xflash('Opened “' + (state.project || file.name) + '”.');
      } catch (err) { xflash('That file is not a saved House of Quality. Choose a .json file saved from this page.'); }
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
    var bg = getComputedStyle(document.body).backgroundColor;
    html2canvas(target, { backgroundColor: bg, scale: 2, useCORS: true, windowWidth: Math.max(target.scrollWidth + 64, 1280) }).then(function (canvas) {
      document.documentElement.classList.remove('exporting');
      canvas.toBlob(function (blob) {
        btn.disabled = false;
        if (!blob) { xflash('The image could not be made. Try Print / Save as PDF.'); return; }
        download(blob, slug() + '.png'); xflash('Image downloaded.');
      }, 'image/png');
    }).catch(function () {
      document.documentElement.classList.remove('exporting'); btn.disabled = false;
      xflash('The image could not be made. Try Print / Save as PDF.');
    });
  });

  // ---------- Excel and presentation (shared helpers in studio-kit.js) ----------
  var SK = window.StudioKit;
  function letter(i) { return String.fromCharCode(65 + i); }
  function scoreList() { return state.features.map(function (f) { return state.needs.reduce(function (s, nd) { return s + nd.imp * rel(nd.id, f.id); }, 0); }); }
  function servedList() { return state.needs.map(function (nd) { return state.features.reduce(function (s, f) { return s + rel(nd.id, f.id); }, 0); }); }
  function servedStatus(v, smax) { return !smax ? 'Not scored' : v === 0 ? 'Left out' : v < smax / 3 ? 'Underserved' : 'Served'; }
  function servedPill(v, smax) { var t = servedStatus(v, smax); return '<span class="pill ' + ({ 'Not scored': 'none', 'Left out': 'crit', 'Underserved': 'warn', 'Served': 'good' })[t] + '">' + t + '</span>'; }
  function insightText() { return Array.prototype.map.call(document.querySelectorAll('#insights li'), function (li) { return li.textContent; }); }
  function bold(v) { return { v: v, s: 'bold' }; }

  function buildXlsx() {
    var F = state.features, N = state.needs, scores = scoreList(), served = servedList(), smax = Math.max.apply(null, served.concat([0]));
    var r0 = 7, rN = r0 + N.length - 1, fc = function (i) { return SK.colL(3 + i); }, lastF = fc(F.length - 1), servedCol = SK.colL(3 + F.length);
    var house = [[{ v: 'Speculative House of Quality', s: 'title' }], ['Project', state.project || ''], ['By', state.team || ''], ['What if', state.seed || ''], [],
      [bold('Stakeholder'), bold('Need'), bold('Importance (1–5)')].concat(F.map(function (f, i) { return bold(letter(i) + ': ' + fname(f, i)); })).concat([bold('Served (pts)'), bold('Status')])];
    N.forEach(function (nd, r) {
      var row = r0 + r;
      house.push([nname(nd, r), nd.need || '', nd.imp].concat(F.map(function (f) { return rel(nd.id, f.id); }))
        .concat([{ f: 'SUM(D' + row + ':' + lastF + row + ')', v: served[r] }, servedStatus(served[r], smax)]));
    });
    var sRow = rN + 1;
    house.push([bold('Feature score'), '', ''].concat(F.map(function (f, i) { return { f: 'SUMPRODUCT($C$' + r0 + ':$C$' + rN + ',' + fc(i) + r0 + ':' + fc(i) + rN + ')', v: scores[i], s: 1 }; })));
    house.push([bold('Rank'), '', ''].concat(F.map(function (f, i) { return { f: 'RANK(' + fc(i) + sRow + ',$D$' + sRow + ':$' + lastF + '$' + sRow + ')', v: scores.filter(function (x) { return x > scores[i]; }).length + 1 }; })));
    house.push([], ['Relationship: 9 = strong, 3 = medium, 1 = weak, 0 = none. Feature score = Σ (importance × relationship). Change a number and the scores update.']);

    var max = Math.max.apply(null, scores.concat([0]));
    var order = scores.map(function (s, i) { return i; }).sort(function (a, b) { return scores[b] - scores[a]; });
    var rank = [[bold('Rank'), bold('Feature'), bold('Score'), bold('Share of top score')]];
    order.forEach(function (i, k) { rank.push([k + 1, letter(i) + ': ' + fname(F[i], i), scores[i], max ? { v: scores[i] / max, s: 'pct' } : '']); });
    rank.push([], [bold('Stakeholder'), bold('Need'), bold('Served (pts)'), bold('Status')]);
    N.forEach(function (nd, r) { rank.push([nname(nd, r), nd.need || '', served[r], servedStatus(served[r], smax)]); });

    var roof = [[bold('Feature'), bold('Feature'), bold('Mark'), bold('Meaning')]];
    for (var i = 0; i < F.length; i++) for (var j = i + 1; j < F.length; j++) {
      var v = state.roof[pairKey(F[i].id, F[j].id)];
      if (v) roof.push([letter(i) + ': ' + fname(F[i], i), letter(j) + ': ' + fname(F[j], j), roofShow(v), roofWord(v)]);
    }
    if (roof.length === 1) roof.push(['No roof links marked yet.']);

    var sum = [[{ v: 'Summary', s: 'title' }], ['Project', state.project || ''], ['By', state.team || ''], ['What if', state.seed || ''], ['Exported', new Date().toISOString().slice(0, 10)], [], [bold('What the house shows')]];
    insightText().forEach(function (t) { sum.push([t]); });
    sum.push([], ['Darkest feature', state.dark || ''], ['Provocation', state.prov || '']);

    return SK.xlsx([
      { name: 'House', rows: house, widths: [28, 30, 16].concat(F.map(function () { return 18; })).concat([13, 13]) },
      { name: 'Ranking', rows: rank, widths: [28, 34, 14, 18] },
      { name: 'Roof', rows: roof, widths: [30, 30, 8, 24] },
      { name: 'Summary', rows: sum, widths: [24, 80] }
    ]);
  }
  document.getElementById('btn-xlsx').addEventListener('click', function () {
    try { SK.download(buildXlsx(), slug() + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); xflash('Excel workbook downloaded. Feature scores are live formulas.'); }
    catch (e) { xflash('The Excel file could not be made in this browser. Try Spreadsheet (CSV).'); }
  });

  var deck = SK.deck({
    btnClass: 'btn small',
    title: function () { return state.project || 'Speculative House of Quality'; },
    context: function () { var s = scoreList(), v = servedList(); return { scores: s, served: v, max: Math.max.apply(null, s.concat([0])), smax: Math.max.apply(null, v.concat([0])) }; },
    slides: [
      function () {
        return '<p class="sk-eyebrow">Speculative House of Quality' + (state.team ? ' · ' + esc(state.team) : '') + '</p>' +
          '<p class="sk-big">' + esc(state.project || 'Untitled project') + '</p>' +
          (state.seed ? '<p class="sk-sub">' + esc(state.seed) + '</p>' : '') +
          '<p class="sk-sub">' + state.needs.length + ' stakeholders · ' + state.features.length + ' features</p>';
      },
      function (c) {
        var F = state.features;
        var h = '<p class="sk-eyebrow">The house: who needs what, and which feature serves them</p><div class="tbl-scroll"><table class="sk-house"><tr><th>Stakeholder · need</th><th class="c">Imp.</th>' +
          F.map(function (f, i) { return '<th class="c">' + letter(i) + '<br><small>' + esc(fname(f, i)) + '</small></th>'; }).join('') + '<th>Served</th></tr>';
        state.needs.forEach(function (nd, r) {
          h += '<tr><td><b>' + esc(nname(nd, r)) + '</b><br><small>' + esc(nd.need || '—') + '</small></td><td class="c">' + nd.imp + '</td>' +
            F.map(function (f) { var v = rel(nd.id, f.id); return '<td class="c sym" title="' + relWord(v) + '">' + sym(v) + '</td>'; }).join('') +
            '<td>' + servedPill(c.served[r], c.smax) + ' <small>' + c.served[r] + ' pts</small></td></tr>';
        });
        h += '<tr class="tot"><td><b>Feature score</b></td><td></td>' + F.map(function (f, i) { return '<td class="c' + (c.max && c.scores[i] === c.max ? ' top' : '') + '">' + c.scores[i] + '</td>'; }).join('') + '<td></td></tr></table></div>' +
          '<p class="hint">● strong (9) · ○ medium (3) · △ weak (1) · score = Σ importance × relationship</p>';
        return h;
      },
      function (c) {
        var order = c.scores.map(function (s, i) { return i; }).sort(function (a, b) { return c.scores[b] - c.scores[a]; });
        var top = order[0];
        return '<p class="sk-eyebrow">What the future builds first</p><p class="sk-big" style="font-size:clamp(26px,3.4vw,52px)">' +
          (c.max ? '<b>' + esc(fname(state.features[top], top)) + '</b> scores highest (' + c.max + ')' : 'Fill the matrix to rank the features') + '</p>' +
          SK.bars(order.map(function (i) { return { name: letter(i) + ' · ' + esc(fname(state.features[i], i)), value: c.scores[i], label: String(c.scores[i]) }; }));
      },
      function (c) {
        var order = c.served.map(function (s, i) { return i; }).sort(function (a, b) { return c.served[b] - c.served[a]; });
        return '<div class="sk-two"><div style="display:grid;gap:14px"><p class="sk-eyebrow">Who the house serves</p>' +
          SK.bars(order.map(function (r) { return { name: esc(nname(state.needs[r], r)), value: c.served[r], label: c.served[r] + ' pts' }; })) +
          '</div><ul class="insights">' + document.getElementById('insights').innerHTML + '</ul></div>';
      },
      function () {
        return '<p class="sk-eyebrow">Darkest feature</p><p class="sk-sub" style="color:var(--ink)">' + (state.dark ? esc(state.dark) : '<span class="hint">Write your reading in the worksheet.</span>') + '</p>' +
          '<p class="sk-eyebrow">Provocation for the class</p><p class="sk-quote">' + (state.prov ? esc(state.prov) : 'Is [trade-off] worth [benefit]?') + '</p>';
      }
    ]
  });
  document.getElementById('btn-present').addEventListener('click', function () { render(); deck.open(); });

  // ---------- survey: questionnaire, survey CSV and import ----------
  function ncode(r) { return 'N' + (r + 1); }
  function sflash(m) { var ss = document.getElementById('survey-status'); ss.textContent = m; clearTimeout(sflash.t); sflash.t = setTimeout(function () { ss.textContent = ''; }, 9000); }
  function needLabel(nd, r) { return nname(nd, r) + ': ' + (nd.need || 'need ' + (r + 1)); }
  var REL_COLS = ['0 · none', '1 · weak', '3 · medium', '9 · strong'];
  function surveyCols() {
    var cols = [];
    state.needs.forEach(function (nd, r) { cols.push({ head: ncode(r) + ' · ' + needLabel(nd, r) + ' — importance 1 to 5 [imp ' + nd.id + ']' }); });
    state.needs.forEach(function (nd, r) { state.features.forEach(function (f, i) { cols.push({ head: ncode(r) + ' ↔ ' + letter(i) + ' · ' + fname(f, i) + ' — 0, 1, 3 or 9 [rel ' + nd.id + ' ' + f.id + ']' }); }); });
    return cols;
  }
  document.getElementById('btn-survey-csv').addEventListener('click', function () {
    var rows = [['Respondent name or code', 'Role'].concat(surveyCols().map(function (c) { return c.head; }))];
    rows.push(['# One row per respondent. Importance columns: 1 (not important) to 5 (essential). Relationship columns (optional, for the team or experts): 0 none, 1 weak, 3 medium, 9 strong. Leave a cell blank to skip it. Rows starting with # are ignored. Keep the [codes] in the header.']);
    rows.push(['Respondent 1', '']);
    var csv = '﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), slug() + '-survey.csv');
    sflash('Survey CSV downloaded: one row per respondent. Fill it in, save as CSV, then choose Open CSV.');
  });
  function parseCSV(text) {
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ''; }); });
  }
  function snapRel(x) { return [0, 1, 3, 9].reduce(function (b, v) { return Math.abs(v - x) < Math.abs(b - x) ? v : b; }, 0); }
  function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  // All survey answers (CSV or on-page questionnaire) are kept, and the house is recalculated from all of them.
  function applySurvey(src) {
    var all = state.surveyResp || [], imp = {}, relv = {};
    var hasN = function (id) { return state.needs.some(function (x) { return x.id === id; }); }, hasF = function (id) { return state.features.some(function (x) { return x.id === id; }); };
    all.forEach(function (r) {
      Object.keys(r.a || {}).forEach(function (k) {
        var v = r.a[k], p = k.split('|'); if (v == null) return;
        if (p[0] === 'imp' && hasN(p[1]) && v >= 1 && v <= 5) (imp[p[1]] = imp[p[1]] || []).push(v);
        else if (p[0] === 'rel' && hasN(p[1]) && hasF(p[2]) && v >= 0 && v <= 9) (relv[p[1] + '|' + p[2]] = relv[p[1] + '|' + p[2]] || []).push(v);
      });
    });
    var sum = { src: src, n: all.length, imp: {}, rel: 0 };
    state.needs.forEach(function (nd) {
      var a = imp[nd.id]; if (!a) return;
      var m = a.reduce(function (x, y) { return x + y; }, 0) / a.length;
      sum.imp[nd.id] = { mean: m, n: a.length };
      nd.imp = Math.max(1, Math.min(5, Math.round(m)));
    });
    Object.keys(relv).forEach(function (k) { var v = snapRel(median(relv[k])); if (v) state.rel[k] = v; else delete state.rel[k]; sum.rel += 1; });
    state.survey = sum;
    markEdited(); render(); save();
    return sum;
  }
  function addResponses(list, src) {
    state.surveyResp = (state.surveyResp || []).concat(list);
    var sum = applySurvey(src);
    return 'Added ' + list.length + ' response' + (list.length === 1 ? '' : 's') + ' from ' + src + '. ' + sum.n + ' in total: ' + Object.keys(sum.imp).length + ' importance values' + (sum.rel ? ' and ' + sum.rel + ' relationships' : '') + ' now come from the survey.';
  }
  document.getElementById('file-survey').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      e.target.value = '';
      var rows = parseCSV(String(reader.result).replace(/^﻿/, ''));
      if (rows.length < 2) { sflash('The file has no answer rows.'); return; }
      var head = rows[0], map = [], nameC = -1;
      head.forEach(function (h, i) {
        var m = String(h).match(/\[imp ([A-Za-z0-9_-]+)\]/), r = String(h).match(/\[rel ([A-Za-z0-9_-]+) ([A-Za-z0-9_-]+)\]/);
        if (m) map[i] = { k: 'imp', n: m[1] }; else if (r) map[i] = { k: 'rel', n: r[1], f: r[2] };
        else if (nameC < 0 && /name|code|respondent/i.test(h)) nameC = i;
      });
      if (!map.some(Boolean)) { sflash('This file has no [imp …] or [rel …] columns. Start from “Download survey CSV” for this house.'); return; }
      var list = [], bad = 0, unknown = 0;
      rows.slice(1).forEach(function (r) {
        if (String(r[0] || '').trim().charAt(0) === '#' || (nameC > -1 && String(r[nameC] || '').trim().charAt(0) === '#')) return;
        var a = {}, any = false;
        map.forEach(function (c, ci) {
          if (!c) return;
          var v = SK.leadNum(r[ci]); if (v === null) return;
          if (!state.needs.some(function (x) { return x.id === c.n; }) || (c.k === 'rel' && !state.features.some(function (x) { return x.id === c.f; }))) { unknown += 1; return; }
          if (c.k === 'imp' ? (v < 1 || v > 5) : (v < 0 || v > 9)) { bad += 1; return; }
          a[c.k === 'imp' ? 'imp|' + c.n : 'rel|' + c.n + '|' + c.f] = v; any = true;
        });
        if (any) list.push({ name: (nameC > -1 ? String(r[nameC] || '').trim() : '') || 'Respondent', a: a });
      });
      if (!list.length) { sflash('No answers found in ' + file.name + '. ' + (unknown ? 'The codes do not match this house: open the house the survey was made from.' : '')); return; }
      sflash(addResponses(list, file.name) + (bad ? ' ' + bad + ' out-of-range cell' + (bad === 1 ? '' : 's') + ' skipped.' : '') + (unknown ? ' ' + unknown + ' cell' + (unknown === 1 ? '' : 's') + ' for removed stakeholders or features skipped.' : ''));
    };
    reader.readAsText(file);
  });
  function renderSurvey() {
    var sv = state.survey, el = document.getElementById('survey-res'), resp = state.surveyResp || [];
    if (!sv || !resp.length) { el.innerHTML = SD_MODE === 'analysis' ? '<p class="hint">No answers yet. They appear here as they arrive.</p>' : ''; return; }
    var rows = state.needs.map(function (nd, r) {
      var x = sv.imp[nd.id];
      return '<tr><td>' + esc(needLabel(nd, r)) + '</td><td class="num">' + (x ? x.n : '–') + '</td><td class="num">' + (x ? x.mean.toFixed(2) : '–') + '</td><td class="num">' + nd.imp + '</td></tr>';
    }).join('');
    var names = resp.map(function (r) { return r.name; });
    el.innerHTML = '<p class="hint" style="margin-top:6px"><b>' + resp.length + ' survey response' + (resp.length === 1 ? '' : 's') + '</b> so far (' + esc(names.slice(0, 8).join(', ')) + (names.length > 8 ? ', …' : '') + ')' + (sv.rel ? '; ' + sv.rel + ' relationships set from the median answer' : '') + '. <button class="btn small" type="button" id="sv-clear">Clear survey answers</button></p>' +
      '<div style="overflow-x:auto"><table class="svtab"><tr><th>Stakeholder · need</th><th style="text-align:right">Answers</th><th style="text-align:right">Mean importance</th><th style="text-align:right">Used in the house</th></tr>' + rows + '</table></div>';
  }
  document.getElementById('survey-res').addEventListener('click', function (e) {
    if (!e.target.closest('#sv-clear')) return;
    state.surveyResp = []; state.survey = null; save(); renderSurvey();
    sflash('Survey answers cleared. The house keeps its current values.');
  });
  function drawSurveyForm() {
    var C = { ink: '#17212B', muted: '#55626D', line: '#C3CCCF', accent: '#1F6F8B' };
    var P = SK.pager({ font: { display: "'Archivo'", body: "'Source Sans 3'" }, color: C, runHead: (state.project || 'House of Quality') + ' · questionnaire' });
    var L = P.L, R = P.R, F = P.font;
    function circles(vals, x0, step, y) { vals.forEach(function (v, k) { var x = x0 + k * step; P.g.strokeStyle = C.line; P.g.lineWidth = 1.5; P.g.beginPath(); P.g.arc(x, y - 7, 19, 0, Math.PI * 2); P.g.stroke(); P.txt(String(v), x, y, F(600, 18, 'body'), C.ink, 'center'); }); }
    P.newPage(); P.y = 110;
    P.txt('Speculative House of Quality · questionnaire', L, P.y, F(600, 20, 'body'), C.accent);
    P.y += 60; P.y = P.wrap(state.project || 'House of Quality survey', L, P.y, F(800, 40), C.ink, R - L, 48) - 48;
    if (state.seed) { P.y += 36; P.y = P.wrap(state.seed, L, P.y, F(400, 20, 'body'), C.muted, R - L, 28) - 28; }
    P.y += 26; P.line(L, P.y, R, P.y, C.accent, 4);
    P.y += 50; P.txt('Name or code: ____________________________', L, P.y, F(400, 21, 'body'), C.ink); P.txt('Role: ______________________', R, P.y, F(400, 21, 'body'), C.ink, 'right');
    P.y += 60; P.txt('Part A · How important is each need?', L, P.y, F(700, 26), C.ink);
    P.y += 34; P.txt('Circle one number: 1 = not important, 5 = essential.', L, P.y, F(400, 18, 'body'), C.muted);
    state.needs.forEach(function (nd, r) {
      P.ensure(70); P.y += 56;
      P.txt(ncode(r), L, P.y, F(700, 19), C.accent);
      P.txt(needLabel(nd, r), L + 54, P.y, F(600, 19, 'body'), C.ink, 'left', 560);
      circles([1, 2, 3, 4, 5], R - 4 * 62 - 20, 62, P.y);
      P.y += 22; P.line(L, P.y, R, P.y, C.line, 1);
    });
    P.ensure(200); P.y += 70; P.txt('Part B · How strongly does each feature serve each need? (team or experts)', L, P.y, F(700, 24), C.ink, 'left', R - L);
    P.y += 34; P.txt('Circle one number per row: 0 = not at all, 1 = weak, 3 = medium, 9 = strong.', L, P.y, F(400, 18, 'body'), C.muted);
    state.needs.forEach(function (nd, r) {
      P.ensure(80 + state.features.length * 50);
      P.y += 54; P.txt(ncode(r) + ' · ' + needLabel(nd, r), L, P.y, F(700, 20), C.ink, 'left', R - L);
      state.features.forEach(function (f, i) {
        P.y += 50; P.txt(letter(i) + ' · ' + fname(f, i), L + 34, P.y, F(400, 18, 'body'), C.muted, 'left', 520);
        circles([0, 1, 3, 9], R - 3 * 62 - 20, 62, P.y);
      });
      P.y += 22; P.line(L, P.y, R, P.y, C.line, 1);
    });
    P.footer('Type the answers into the survey CSV, then open it on the House of Quality page.');
    return P.pages;
  }
  document.getElementById('btn-hq-pdf').addEventListener('click', function () {
    var go = function () { try { SK.download(SK.pdf(drawSurveyForm()), slug() + '-questionnaire.pdf', 'application/pdf'); sflash('Questionnaire downloaded, ready to print.'); } catch (e) { sflash('The questionnaire could not be made in this browser.'); } };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go); else go();
  });
  // On-page questionnaire (answer on this device, or share a link and paste answer codes)
  SK.survey({
    tool: 'hoq', mount: document.getElementById('sv-live'), btnClass: 'btn small', questionnaireUrl: SD_MODE === 'analysis' ? 'questionnaire.html' : null, publish: SD_MODE === 'analysis', inbox: SD_MODE === 'analysis', notify: sflash,
    spec: function () {
      var withRel = document.getElementById('sv-rel').checked;
      var sections = [{ title: 'How important is each need?', help: '1 = not important, 5 = essential.' + (state.seed ? '\n\nScenario: ' + state.seed : ''),
        questions: state.needs.map(function (nd, r) { return { key: 'imp|' + nd.id, type: 'scale', label: needLabel(nd, r), lo: 1, hi: 5, loLabel: 'not important', hiLabel: 'essential' }; }) }];
      if (withRel) state.needs.forEach(function (nd, r) {
        sections.push({ title: ncode(r) + ' · ' + needLabel(nd, r), help: 'How strongly does each feature serve this need? 0 = not at all, 1 = weak, 3 = medium, 9 = strong.',
          questions: state.features.map(function (f, i) { return { key: 'rel|' + nd.id + '|' + f.id, type: 'choice', label: letter(i) + ' · ' + fname(f, i), options: REL_COLS }; }) });
      });
      return { title: (state.project || 'House of Quality') + ': what matters, and to whom?',
        intro: 'Rate how important each need is' + (withRel ? ', then how strongly each feature serves each need' : '') + '. If you were given a role card, answer as that role, not as yourself.',
        fields: [{ key: 'name', label: 'Your name or code', type: 'text', required: true }, { key: 'role', label: 'Your role', type: 'text', required: false }], sections: sections };
    },
    onAnswers: function (list) {
      var m = addResponses(list.map(function (r) {
        var a = {}; Object.keys(r.a).forEach(function (k) { var v = r.a[k]; a[k] = typeof v === 'string' ? SK.leadNum(v) : v; });
        return { name: String(r.fields.name || '').trim() || 'Respondent', role: r.fields.role || '', a: a };
      }), 'the on-page questionnaire');
      sflash(m); return m;
    }
  });
  var renderHouse = render; render = function () { renderHouse(); renderSurvey(); };
  SK.ensureStyle(); renderSurvey();

  fillFields(); setBanner(); render();
})();
