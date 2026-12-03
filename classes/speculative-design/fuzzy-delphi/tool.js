/* Fuzzy Delphi: shared by playground.html and analysis.html. The page sets data-mode on <body>. */
var SD_MODE = document.body.getAttribute("data-mode") || "playground";
{
const SK = window.StudioKit;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okId = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(x);
const okName = (x, d) => String(x == null ? '' : x).slice(0, 40) || d;
const geo = a => Math.exp(a.reduce((s, x) => s + Math.log(x), 0) / a.length);
const f2 = x => (Math.round(x * 100) / 100).toFixed(2);
const FDMAX = 30, FDEX = 60, AHPMAX = 7;

/* ---------- state ---------- */
const FD_EX_ITEMS = ['Answer accuracy', 'Chat data privacy', 'Teacher control', 'Chinese–English support', 'Cost per student', 'Works offline', 'Integrity checks', 'Accessibility', 'Provider brand', 'Explains, not answers'];
function fdExample() {
  // Made-up teaching data: 8 imaginary experts rating 10 candidate criteria for an AI study assistant.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = [9, 9, 7, 8, 5, 3, null, 7, 2, 8];
  const items = FD_EX_ITEMS.map((n, i) => ({id:'d' + (i + 1), name:n}));
  const ex = Array.from({length:8}, (_, e) => {
    const r = {};
    items.forEach((it, i) => {
      const b = base[i] === null ? (e % 2 ? 9 : 3) : base[i];          // integrity checks split the panel in two
      const m = Math.max(1, Math.min(10, b + Math.round(rnd() * 2 - 1)));
      const lo = Math.max(1, m - 1 - Math.round(rnd() * 2)), hi = Math.min(10, m + 1 + Math.round(rnd()));
      r[it.id] = [lo, m, hi];
    });
    return {id:'e' + (e + 1), name:'Expert ' + (e + 1), r};
  });
  return {topic:'Which AI study assistant should the university adopt?', items, ex, m:'tfn', thr:7, ei:0, example:true};
}
function fdBlank() { return {topic:'', items:[{id:'d1', name:'Candidate 1'}, {id:'d2', name:'Candidate 2'}, {id:'d3', name:'Candidate 3'}], ex:[{id:'e1', name:'Expert 1', r:{}}], m:'tfn', thr:7, ei:0}; }
function fdClean(d) {
  if (!d || !Array.isArray(d.items) || !Array.isArray(d.ex || d.experts)) return null;
  const seen = new Set();
  const items = d.items.slice(0, FDMAX).map((it, i) => {let id = okId(it.id) && !seen.has(it.id) ? it.id : 'd' + (i + 1); while (seen.has(id)) id += 'x'; seen.add(id); return {id, name:okName(it.name, 'Candidate ' + (i + 1))};});
  const num = x => {const v = Math.round(Number(x)); return x === null || x === '' || !Number.isFinite(v) ? null : Math.max(1, Math.min(10, v));};
  const ex = (d.ex || d.experts).slice(0, FDEX).map((e, i) => {
    const r = {}, src = e.r || e.ratings || {};
    items.forEach(it => {const t = src[it.id]; if (Array.isArray(t)) r[it.id] = [num(t[0]), num(t[1]), num(t[2])];});
    return {id:'e' + (i + 1), name:String(e.name || 'Expert ' + (i + 1)).slice(0, 40), r};
  });
  return {topic:String(d.topic || '').slice(0, 100), items, ex:ex.length ? ex : [{id:'e1', name:'Expert 1', r:{}}], m:d.m === 'dtfn' || d.method === 'double' ? 'dtfn' : 'tfn', thr:Math.max(1, Math.min(10, Number(d.thr || d.threshold) || 7)), ei:0, example:d.example === true};
}
// Same storage key the AHP Playground used, so earlier Delphi work carries over.
const AHPNAME = SD_MODE === 'analysis' ? 'AHP Analysis' : 'AHP Playground';
const FDKEY = SD_MODE === 'analysis' ? 'fd-study' : 'ahp-play-fd';
let fd = (() => {try {return fdClean(JSON.parse(localStorage.getItem(FDKEY)));} catch (e) {return null;}})() || (SD_MODE === 'analysis' ? fdBlank() : fdExample());
const save = () => {try {localStorage.setItem(FDKEY, JSON.stringify(fd));} catch (e) {}};
const topic = () => (fd.topic || '').trim() || 'Fuzzy Delphi screening';
const methodName = () => fd.m === 'tfn' ? 'triangular fuzzy numbers' : 'double triangular fuzzy numbers';

/* ---------- maths ---------- */
function triple(e, id) {     // one expert's rating of one item, sorted; null when incomplete for the current method
  const t = e.r[id]; if (!t) return null;
  if (fd.m === 'tfn') {if (t.some(x => x === null)) return null; return [...t].sort((a, b) => a - b);}
  if (t[0] === null || t[2] === null) return null; return [Math.min(t[0], t[2]), null, Math.max(t[0], t[2])];
}
const orderOff = (e, id) => {const t = e.r[id]; if (!t) return false; const v = fd.m === 'tfn' ? t : [t[0], t[2]]; return v.every(x => x !== null) && v.some((x, i) => i && x < v[i - 1]);};
function trimSD(a) {          // drop values beyond mean ± 2 SD before the double-triangular test
  if (a.length < 3) return a;
  const m = a.reduce((s, x) => s + x, 0) / a.length, sd = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
  const k = a.filter(x => Math.abs(x - m) <= 2 * sd + 1e-9); return k.length ? k : a;
}
function item(it) {
  const ts = fd.ex.map(e => triple(e, it.id)).filter(Boolean), n = ts.length;
  if (!n) return {it, n, ok:false};
  if (fd.m === 'tfn') {
    const l = Math.min(...ts.map(t => t[0])), m = geo(ts.map(t => t[1])), u = Math.max(...ts.map(t => t[2])), S = (l + m + u) / 3;
    return {it, n, ok:true, l, m, u, S, cons:true, keep:S >= fd.thr - 1e-9};
  }
  const C = trimSD(ts.map(t => t[0])), O = trimSD(ts.map(t => t[2]));
  const CL = Math.min(...C), CM = geo(C), CU = Math.max(...C), OL = Math.min(...O), OM = geo(O), OU = Math.max(...O);
  let G, cons = true; const Z = CU - OL, M = OM - CM;
  if (CU <= OL) G = (CM + OM) / 2;
  else if (Z < M) G = (CU * OM - OL * CM) / ((CU - CM) + (OM - OL));
  else {G = NaN; cons = false;}
  return {it, n, ok:true, CL, CM, CU, OL, OM, OU, Z, M, S:G, cons, keep:cons && G >= fd.thr - 1e-9, dropped:ts.length * 2 - C.length - O.length};
}
const results = () => fd.items.map(item);
const kept = () => results().filter(r => r.keep).sort((a, b) => b.S - a.S);
const hasData = () => fd.ex.some(e => fd.items.some(it => triple(e, it.id)));
const rated = e => fd.items.filter(it => triple(e, it.id)).length;

/* ---------- rendering ---------- */
function chartHTML(scored) {
  return scored.length ? `<div class="fdchart" style="--thr:${((fd.thr - 1) / 9 * 100).toFixed(2)}%">${scored.map(r => `<div class="bar${r.keep ? ' lead' : ''}"><span class="n">${esc(r.it.name)}</span><div class="t"><div class="f" style="width:${((r.S - 1) / 9 * 100).toFixed(1)}%"></div><i class="thr" aria-hidden="true"></i></div><span class="v">${f2(r.S)}</span></div>`).join('')}</div><p class="note">Bars run from 1 to 10. Orange bars are kept; the vertical line is the threshold (${fd.thr}).</p>` : '';
}
function resultTable(R) {
  const tfn = fd.m === 'tfn';
  const head = tfn
    ? '<th>Candidate</th><th class="n">n</th><th class="n">l (min)</th><th class="n">m (geo. mean)</th><th class="n">u (max)</th><th class="n">Score</th><th>Decision</th>'
    : '<th>Candidate</th><th class="n">n</th><th class="n">Conservative L / M / U</th><th class="n">Optimistic L / M / U</th><th class="n">Z / M</th><th class="n">Consensus G</th><th>Decision</th>';
  const row = r => {
    if (!r.ok) return `<tr><td>${esc(r.it.name)}</td><td class="n">0</td><td colspan="5" class="muted">No complete ratings yet</td></tr>`;
    const dec = !r.cons ? '<b class="bad">No consensus: run another round</b>' : r.keep ? '<b class="ok">Keep</b>' : '<span class="muted">Drop</span>';
    return tfn
      ? `<tr class="${r.keep ? 'sel' : ''}"><td>${esc(r.it.name)}</td><td class="n">${r.n}</td><td class="n">${f2(r.l)}</td><td class="n">${f2(r.m)}</td><td class="n">${f2(r.u)}</td><td class="n">${f2(r.S)}</td><td>${dec}</td></tr>`
      : `<tr class="${r.keep ? 'sel' : ''}"><td>${esc(r.it.name)}${r.dropped ? ` <span class="muted">(${r.dropped} outlier${r.dropped === 1 ? '' : 's'} removed)</span>` : ''}</td><td class="n">${r.n}</td><td class="n">${f2(r.CL)} / ${f2(r.CM)} / ${f2(r.CU)}</td><td class="n">${f2(r.OL)} / ${f2(r.OM)} / ${f2(r.OU)}</td><td class="n">${r.CU <= r.OL ? 'no overlap' : f2(r.Z) + ' / ' + f2(r.M)}</td><td class="n">${r.cons ? f2(r.S) : '–'}</td><td>${dec}</td></tr>`;
  };
  return `<div class="scroll"><table class="rtab"><tr>${head}</tr>${R.map(row).join('')}</table></div>`;
}
function renderSettings() {
  const tfn = fd.m === 'tfn';
  $('settings').innerHTML = `<label class="decision" for="topic">Topic: what are the candidates for?<input id="topic" maxlength="100" value="${esc(fd.topic || '')}" placeholder="e.g. Which AI study assistant should the university adopt?"></label>
<div class="rtools">
<span class="grp" role="group" aria-label="Method"><button type="button" data-m="tfn" aria-pressed="${tfn}">Triangular: lowest, most likely, highest</button><button type="button" data-m="dtfn" aria-pressed="${!tfn}">Double triangular: conservative, optimistic</button></span>
<label class="chk">Keep if score ≥ <input type="number" id="thr" class="fdn" min="1" max="10" step="0.1" value="${fd.thr}"></label>
<button type="button" data-act="mean">Threshold = average score</button>
</div>
<p class="note">${tfn ? 'Each expert rates every candidate three times on 1 to 10: the lowest, most likely and highest importance. Per candidate: l = smallest lowest, m = geometric mean of most likely, u = largest highest. Score = (l + m + u) ÷ 3.' : 'Each expert gives a conservative (lowest acceptable) and an optimistic (highest) value on 1 to 10. Values beyond 2 standard deviations are removed, then the two triangles are compared with the gray-zone test (see the cheatsheet). If the triangles overlap too much, the panel has not agreed: send the results back and ask again.'}</p>
${fd.example ? '<p class="hint">Example data: ten candidate criteria for an AI study assistant at YZU, rated by eight imaginary experts. These are made-up numbers for practice. Press <b>Start empty</b> in step 2 to enter your own.</p>' : ''}`;
}
function renderPeople() {
  const E = fd.ex[Math.min(fd.ei, fd.ex.length - 1)];
  $('people').innerHTML = `<h3>Candidates <span class="muted" style="font-weight:400">(${fd.items.length})</span></h3>
<div class="fditems" style="margin-top:8px">${fd.items.map((it, i) => `<div class="fdi"><span class="tag">${i + 1}</span><input class="fld" data-name="${it.id}" value="${esc(it.name)}" maxlength="40" aria-label="Candidate ${i + 1} name"><button type="button" data-del="${it.id}" aria-label="Remove ${esc(it.name)}" ${fd.items.length < 3 ? 'disabled' : ''}>−</button></div>`).join('')}</div>
<div class="rtools"><button type="button" data-act="additem" ${fd.items.length >= FDMAX ? 'disabled' : ''}>Add candidate</button><button type="button" data-act="fromahp">Copy names from the ${AHPNAME}</button></div>
<h3 style="margin-top:18px">Experts <span class="muted" style="font-weight:400">(${fd.ex.length})</span></h3>
<div class="scroll"><table class="rtab"><tr><th>Expert</th><th class="n">Rated</th><th></th></tr>${fd.ex.map((e, i) => `<tr class="${e === E ? 'sel' : ''}"><td><input class="fld" data-ex="${i}" value="${esc(e.name)}" maxlength="40" aria-label="Expert name"></td><td class="n">${rated(e)}/${fd.items.length}</td><td class="acts"><button type="button" data-sel="${i}">Rate</button><button type="button" data-exdel="${i}" ${fd.ex.length < 2 ? 'disabled' : ''} aria-label="Remove ${esc(e.name)}">Remove</button></td></tr>`).join('')}</table></div>
<div class="rtools"><button type="button" data-act="addex" ${fd.ex.length >= FDEX ? 'disabled' : ''}>Add expert</button><button type="button" data-act="blank">Start empty</button><button type="button" data-act="example">Load example</button></div>`;
}
function renderRatings() {
  const E = fd.ex[Math.min(fd.ei, fd.ex.length - 1)], tfn = fd.m === 'tfn';
  const lab = tfn ? ['Lowest', 'Most likely', 'Highest'] : ['Conservative', '', 'Optimistic'];
  const cell = (it, k) => {const t = E.r[it.id] || [null, null, null]; return `<td><input type="number" class="fdn" min="1" max="10" step="1" inputmode="numeric" data-r="${it.id}" data-k="${k}" value="${t[k] === null || t[k] === undefined ? '' : t[k]}" aria-label="${esc(E.name)}: ${esc(it.name)}, ${lab[k].toLowerCase()}"></td>`;};
  $('ratings').innerHTML = `<div class="rtools" style="margin-top:0"><b>${esc(E.name)}</b><span class="muted">${rated(E)} of ${fd.items.length} rated</span>
<span class="grp"><button type="button" data-step="-1" ${fd.ei === 0 ? 'disabled' : ''}>← Previous expert</button><button type="button" data-step="1" ${fd.ei >= fd.ex.length - 1 ? 'disabled' : ''}>Next expert →</button></span></div>
<div class="scroll"><table class="rtab fdrate"><tr><th>Candidate</th><th>${lab[0]}</th>${tfn ? `<th>${lab[1]}</th>` : ''}<th>${lab[2]}</th></tr>
${fd.items.map(it => `<tr><td>${esc(it.name)}${orderOff(E, it.id) ? ' <span class="bad">out of order, sorted for the calculation</span>' : ''}</td>${cell(it, 0)}${tfn ? cell(it, 1) : ''}${cell(it, 2)}</tr>`).join('')}</table></div>
<p class="note">1 = not important at all, 10 = essential. Whole numbers. Collecting on paper? Print the <b>Rating form (PDF)</b>, then type each expert’s numbers here, or fill the <b>Delphi CSV</b> and open it.</p>`;
}
function renderResults() {
  const R = results(), K = kept(), scored = R.filter(r => r.ok && r.cons).sort((a, b) => b.S - a.S), nc = R.filter(r => r.ok && !r.cons);
  const send = Math.min(K.length, AHPMAX);
  $('results').innerHTML = !hasData() ? '<p class="hint">No complete ratings yet. Rate the candidates in step 3.</p>' : `<div class="kpis"><div class="kpi acc"><b>${K.length}</b><span>kept of ${fd.items.length}</span></div><div class="kpi"><b>${fd.ex.length}</b><span>experts</span></div><div class="kpi"><b>${fd.thr}</b><span>threshold</span></div>${nc.length ? `<div class="kpi"><b class="bad">${nc.length}</b><span>no consensus</span></div>` : ''}</div>
${resultTable(R)}${chartHTML(scored)}
${nc.length ? `<p class="todo-note"><b>No consensus yet:</b> ${nc.map(r => esc(r.it.name)).join(', ')}. Share the results with the panel and run another round on ${nc.length === 1 ? 'this candidate' : 'these candidates'}.</p>` : ''}
<div class="sendbox"><p>${K.length < 2 ? 'At least 2 kept candidates are needed before they can become AHP criteria.' : K.length > AHPMAX ? `${K.length} candidates passed. AHP compares at most ${AHPMAX} per group, so the top ${AHPMAX} by score will be sent.` : `Send the ${send} kept candidate${send === 1 ? '' : 's'} to the ${AHPNAME} as criteria. This replaces the criteria there.`}</p><button type="button" class="yel" id="send" ${K.length < 2 ? 'disabled' : ''}>Send to ${AHPNAME} →</button></div>`;
  $('res-sum').textContent = hasData() ? `${methodName()} · keep if score ≥ ${fd.thr}` : '';
  $('sum').textContent = `${fd.items.length} candidates · ${fd.ex.length} expert${fd.ex.length === 1 ? '' : 's'}${fd.example ? ' · example data' : ''}`;
}
function render() {renderSettings(); renderPeople(); renderRatings(); renderResults();}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.closest('.sk-deck, .sk-modal, .sk-run')) return;
  const d = b.dataset;
  if (d.m) fd.m = d.m;
  else if (d.sel) fd.ei = +d.sel;
  else if (d.step) fd.ei = Math.max(0, Math.min(fd.ex.length - 1, fd.ei + +d.step));
  else if (d.exdel) {fd.ex.splice(+d.exdel, 1); fd.ei = Math.min(fd.ei, fd.ex.length - 1); fd.example = false;}
  else if (d.del) {fd.items = fd.items.filter(it => it.id !== d.del); fd.ex.forEach(x => delete x.r[d.del]); fd.example = false;}
  else if (d.act === 'additem') {let k = 1, id; do id = 'd' + k++; while (fd.items.some(it => it.id === id)); fd.items.push({id, name:'Candidate ' + (fd.items.length + 1)}); fd.example = false;}
  else if (d.act === 'addex') {fd.ex.push({id:'e' + (fd.ex.length + 1), name:'Expert ' + (fd.ex.length + 1), r:{}}); fd.ei = fd.ex.length - 1; fd.example = false;}
  else if (d.act === 'blank') {if (!confirmTwice(b, 'Start empty', 'Erase this panel? Click again')) return; fd = fdBlank();}
  else if (d.act === 'example') {if (!fd.example && !confirmTwice(b, 'Load example', 'Replace your work? Click again')) return; fd = fdExample();}
  else if (d.act === 'fromahp') {
    let names = [];
    try {const s = JSON.parse(localStorage.getItem(SD_MODE === 'analysis' ? 'ahp-study-1' : 'ahp-play-3')); if (s && Array.isArray(s.crit)) {names = s.crit.flatMap(c => c.subs && c.subs.length ? c.subs.map(x => x.name) : [c.name]); if (!fd.topic && s.title) fd.topic = String(s.title).slice(0, 100);}} catch (err) {}
    if (names.length < 2) {msg('No AHP criteria found in this browser. Open the ' + AHPNAME + ' first, or type the candidates here.'); return;}
    fd.items = names.slice(0, FDMAX).map((n, i) => ({id:'d' + (i + 1), name:String(n).slice(0, 40)})); fd.ex.forEach(x => {x.r = {};}); fd.example = false;
    msg(`Copied ${fd.items.length} names from the ${AHPNAME}. Ratings were cleared.`);
  }
  else if (d.act === 'mean') {const sc = results().filter(r => r.ok && r.cons).map(r => r.S); if (sc.length) fd.thr = Math.round(sc.reduce((s, x) => s + x, 0) / sc.length * 100) / 100;}
  else if (b.id === 'send') {sendToAHP(b); return;}
  else return;
  save(); render();
});
const pend = {};
function confirmTwice(b, label, ask) {
  if (pend[label]) {pend[label] = false; return true;}
  pend[label] = true; b.textContent = ask; setTimeout(() => {pend[label] = false; b.textContent = label;}, 3500); return false;
}
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.r) {
    const E = fd.ex[fd.ei], v = t.value.trim() === '' ? null : Math.max(1, Math.min(10, Math.round(Number(t.value))));
    const r = E.r[d.r] || (E.r[d.r] = [null, null, null]); r[+d.k] = Number.isFinite(v) ? v : null;
    fd.example = false; save(); renderRatings(); renderPeople(); renderResults();
    const again = document.querySelector(`[data-r="${d.r}"][data-k="${d.k}"]`);
    if (again) {const nx = [...document.querySelectorAll('.fdrate input')]; const i = nx.indexOf(again); (nx[i + 1] || again).focus();}
    return;
  }
  if (t.id === 'topic') {fd.topic = t.value.slice(0, 100); fd.example = false;}
  else if (t.id === 'thr') {const v = Number(t.value); if (Number.isFinite(v)) fd.thr = Math.max(1, Math.min(10, v));}
  else if (d.name) {const it = fd.items.find(x => x.id === d.name); if (it) it.name = t.value.slice(0, 40) || it.name; fd.example = false;}
  else if (d.ex !== undefined) {fd.ex[+d.ex].name = t.value.slice(0, 40) || fd.ex[+d.ex].name;}
  else return;
  save(); render();
});
function sendToAHP(b) {
  const K = kept().slice(0, AHPMAX);
  if (K.length < 2) return;
  if (!b.dataset.armed) {b.dataset.armed = '1'; b.textContent = 'Replace the AHP criteria? Click again'; setTimeout(renderResults, 4000); return;}
  try {localStorage.setItem('ahp-from-delphi', JSON.stringify({topic:(fd.topic || '').trim(), names:K.map(r => r.it.name), at:Date.now()}));}
  catch (e) {msg('Your browser blocked saving. Copy the kept names by hand.'); return;}
  location.href = '../ahp/' + SD_MODE + '.html#from-delphi';
}

/* ---------- files ---------- */
const stamp = () => new Date().toISOString().slice(0, 10);
const fileBase = () => 'fuzzy-delphi-' + ((fd.topic || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'panel') + '-' + stamp();
function msg(t) {$('expmsg').textContent = t; $('survey-status').textContent = t; clearTimeout(msg.t); msg.t = setTimeout(() => {$('expmsg').textContent = ''; $('survey-status').textContent = '';}, 8000);}
function csvCell(x) {x = String(x == null ? '' : x); return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x;}
function parseCSV(text) {
  const rows = [], n = text.length; let row = [], cell = '', q = false;
  for (let i = 0; i < n; i++) {
    const ch = text[i];
    if (q) {if (ch === '"') {if (text[i + 1] === '"') {cell += '"'; i++;} else q = false;} else cell += ch;}
    else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';' || ch === '\t') {row.push(cell); cell = '';}
    else if (ch === '\n' || ch === '\r') {if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '';}
    else cell += ch;
  }
  if (cell !== '' || row.length) {row.push(cell); rows.push(row);}
  return rows.filter(r => r.some(c => c.trim() !== ''));
}
/* Delphi CSV: one row per expert, three columns per candidate */
function toCSV() {
  const cols = []; fd.items.forEach(it => ['lowest', 'most likely', 'highest'].forEach((w, k) => cols.push({it, k, head:`[fd ${it.id} ${k}] ${it.name} (${w})`})));
  const rows = [['Expert', ...cols.map(c => c.head)], ['# How to fill: one row per expert. Rate each candidate from 1 (not important) to 10 (essential): lowest, most likely and highest. For the double triangular method, "lowest" is the conservative value and "highest" is the optimistic value; "most likely" may stay blank. Rows starting with # are ignored. Keep the [codes] in the header.', ...cols.map(() => '')]];
  fd.ex.forEach(e => rows.push([e.name, ...cols.map(c => {const t = e.r[c.it.id]; return t && t[c.k] !== null && t[c.k] !== undefined ? t[c.k] : '';})]));
  return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}
function fromCSV(rows) {
  if (!rows.length) throw new Error('empty file');
  const head = rows[0], items = [], ix = {};
  const clean = h => String(h).replace(/\[fd [^\]]*\]/, '').replace(/\s*\[[^\]]*\]?\s*$/, '').replace(/\s*\((lowest|most likely|highest|conservative|optimistic)\)\s*$/i, '').replace(/\s+[—-]\s*(lowest|most likely|highest|conservative|optimistic)\s*$/i, '').trim();
  let nameC = -1;
  const map = head.map((h, ci) => {
    const m = String(h).match(/\[fd ([A-Za-z0-9_-]{1,20}) ([012])\]/);
    if (!m) {if (nameC < 0 && /expert|name|code|respondent/i.test(h)) nameC = ci; return null;}
    if (!ix[m[1]]) {ix[m[1]] = true; const known = fd.items.find(it => it.id === m[1]); items.push({id:m[1], name:known ? known.name : okName(clean(h), 'Candidate ' + (items.length + 1))});}
    return {id:m[1], k:+m[2]};
  });
  if (nameC < 0 && map[0] === null && !/time|date/i.test(head[0])) nameC = 0;
  if (!items.length) throw new Error('no [fd …] columns; start from the Delphi CSV button');
  let bad = 0;
  const ex = rows.slice(1).filter(r => !String(r[0] || '').trim().startsWith('#') && !(nameC > -1 && String(r[nameC] || '').trim().startsWith('#')) && map.some((c, ci) => c && String(r[ci] || '').trim())).slice(0, FDEX).map((r, i) => {
    const R = {};
    map.forEach((c, ci) => {if (!c) return; const s = String(r[ci] || '').trim(); if (!s) return; const v = SK.leadNum(s) === null ? NaN : SK.leadNum(s); if (!Number.isFinite(v) || v < 1 || v > 10) {bad++; return;} (R[c.id] = R[c.id] || [null, null, null])[c.k] = Math.round(v);});
    return {id:'e' + (i + 1), name:(nameC > -1 ? String(r[nameC] || '').trim().slice(0, 40) : '') || 'Expert ' + (i + 1), r:R};
  });
  if (!ex.length) throw new Error('no expert rows');
  return {items:items.slice(0, FDMAX), ex, bad};
}
function snapshot() {
  return {app:'fuzzy-delphi', format:1, exported:new Date().toISOString(), topic:fd.topic || '',
    method:fd.m === 'tfn' ? 'Triangular fuzzy numbers: l = min, m = geometric mean, u = max; score = (l + m + u) / 3' : 'Double triangular fuzzy numbers with gray-zone test; values beyond mean ± 2 SD removed',
    m:fd.m, thr:fd.thr, items:fd.items, ex:fd.ex,
    results:results().map(r => r.ok ? Object.assign({candidate:r.it.name, n:r.n, consensus:r.cons, score:r.cons ? +r.S.toFixed(4) : null, keep:r.keep},
      fd.m === 'tfn' ? {l:r.l, m:+r.m.toFixed(4), u:r.u} : {C:[r.CL, +r.CM.toFixed(4), r.CU], O:[r.OL, +r.OM.toFixed(4), r.OU], Z:+r.Z.toFixed(4), M:+r.M.toFixed(4)}) : {candidate:r.it.name, n:0}),
    kept:kept().map(r => r.it.name)};
}
$('ex-json').addEventListener('click', () => {SK.download(JSON.stringify(snapshot(), null, 2), fileBase() + '.json', 'application/json'); msg('Saved. Use “Open JSON or CSV” to continue later.');});
$('ex-csv').addEventListener('click', () => {SK.download(toCSV(), fileBase() + '.csv', 'text/csv;charset=utf-8'); msg('Delphi CSV downloaded: one row per expert. Fill it in and open it here.');});
$('im-btn').addEventListener('click', () => $('im-file').click());
$('im-file').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const text = await f.text();
    if (/\.csv$/i.test(f.name) || !/^\s*[\[{]/.test(text)) {
      const r = fromCSV(parseCSV(text.replace(/^﻿/, '')));
      fd = {topic:fd.topic, items:r.items, ex:r.ex, m:fd.m, thr:fd.thr, ei:0};
      save(); render();
      msg(`Opened ${f.name}: ${r.ex.length} expert${r.ex.length === 1 ? '' : 's'} rating ${r.items.length} candidates.` + (r.bad ? ` ${r.bad} cell${r.bad === 1 ? ' was' : 's were'} outside 1 to 10 and left blank.` : ''));
    } else {
      const d = JSON.parse(text), c = fdClean(d.fuzzy_delphi || d);
      if (!c) throw new Error('not a Fuzzy Delphi file');
      fd = c; save(); render(); msg(`Opened ${f.name}.`);
    }
  } catch (err) {msg('Could not open that file (' + err.message + ').');}
});

/* Excel */
function buildXlsx() {
  const R = results(), tfn = fd.m === 'tfn', B = v => ({v, s:'bold'}), N = x => ({v:+x.toFixed(6), s:'num'});
  const sum = [[{v:'Fuzzy Delphi screening', s:'title'}], ['Topic', topic()], ['Method', tfn ? 'Triangular fuzzy numbers (lowest, most likely, highest)' : 'Double triangular fuzzy numbers, gray-zone test'], ['Threshold', fd.thr], ['Experts', fd.ex.length], ['Exported', stamp()], []];
  if (tfn) {
    sum.push([B('Candidate'), B('n'), B('l = min'), B('m = geometric mean'), B('u = max'), B('Score = (l+m+u)/3'), B('Decision')]);
    R.forEach(r => sum.push(r.ok ? [r.it.name, r.n, r.l, N(r.m), r.u, N(r.S), r.keep ? 'Keep' : 'Drop'] : [r.it.name, 0, '', '', '', '', 'No ratings']));
  } else {
    sum.push([B('Candidate'), B('n'), B('C_L'), B('C_M'), B('C_U'), B('O_L'), B('O_M'), B('O_U'), B('Z = C_U − O_L'), B('M = O_M − C_M'), B('G'), B('Decision')]);
    R.forEach(r => sum.push(r.ok ? [r.it.name, r.n, r.CL, N(r.CM), r.CU, r.OL, N(r.OM), r.OU, N(r.Z), N(r.M), r.cons ? N(r.S) : '', !r.cons ? 'No consensus: another round' : r.keep ? 'Keep' : 'Drop'] : [r.it.name, 0]));
  }
  sum.push([], [B('Kept, by score')]); kept().forEach((r, i) => sum.push([(i + 1) + '. ' + r.it.name, '', '', '', '', N(r.S)]));
  // Ratings sheet with live formulas for the triangular method
  const rat = [[B('Expert'), ...fd.items.flatMap(it => tfn ? [B(it.name + ' (low)'), B('(likely)'), B('(high)')] : [B(it.name + ' (conservative)'), B('(optimistic)')])]];
  fd.ex.forEach(e => rat.push([e.name, ...fd.items.flatMap(it => {const t = e.r[it.id] || [null, null, null], c = x => x === null || x === undefined ? '' : x; return tfn ? [c(t[0]), c(t[1]), c(t[2])] : [c(t[0]), c(t[2])];})]));
  if (tfn && fd.ex.length) {
    const r1 = 2, rN = fd.ex.length + 1;
    rat.push([], [B('l = MIN of lowest'), ...fd.items.flatMap((it, i) => {const c = SK.colL(1 + i * 3); return [{f:`MIN(${c}${r1}:${c}${rN})`, s:'num'}, '', ''];})]);
    rat.push([B('m = GEOMEAN of most likely'), ...fd.items.flatMap((it, i) => {const c = SK.colL(2 + i * 3); return ['', {f:`GEOMEAN(${c}${r1}:${c}${rN})`, s:'num'}, ''];})]);
    rat.push([B('u = MAX of highest'), ...fd.items.flatMap((it, i) => {const c = SK.colL(3 + i * 3); return ['', '', {f:`MAX(${c}${r1}:${c}${rN})`, s:'num'}];})]);
    const lR = rN + 2, mR = rN + 3, uR = rN + 4;
    rat.push([B('Score = (l+m+u)/3'), ...fd.items.flatMap((it, i) => {const a = SK.colL(1 + i * 3), b = SK.colL(2 + i * 3), c = SK.colL(3 + i * 3); return [{f:`(${a}${lR}+${b}${mR}+${c}${uR})/3`, s:'num'}, '', ''];})]);
    rat.push([], ['The four rows above are live formulas: change a rating and the scores update.']);
  }
  return SK.xlsx([
    {name:'Results', rows:sum, widths:[30, 8, 12, 16, 12, 16, 14, 12, 14, 14, 12, 26]},
    {name:'Ratings', rows:rat, widths:[28].concat(fd.items.flatMap(() => tfn ? [16, 10, 10] : [18, 12]))}
  ]);
}
$('ex-xlsx').addEventListener('click', () => {try {SK.download(buildXlsx(), fileBase() + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); msg('Excel workbook downloaded: results, and every rating with live formulas.');} catch (e) {msg('The Excel file could not be made in this browser. Try Delphi CSV.');}});

/* PDF: report and rating form, drawn on A4 canvases */
const C = {ink:'#2B2B2B', muted:'#555555', line:'#DDDBD9', accent:'#E39D2D', ok:'#2E7D32', bad:'#B3261E', tint:'#F4F2F1'};
function page(runHead, big, sub) {
  const P = SK.pager({font:{display:"'Inter'", body:"'Poppins'"}, color:C, runHead});
  P.newPage(); P.y = 110;
  P.txt('Fuzzy Delphi · Speculative Design · Yuan Ze University', P.L, P.y, P.font(400, 20, 'body'), C.muted); P.txt(stamp(), P.R, P.y, P.font(400, 20, 'body'), C.muted, 'right');
  P.y += 62; P.y = P.wrap(big, P.L, P.y, P.font(800, 40), C.ink, P.R - P.L, 48) - 48;
  if (sub) {P.y += 38; P.txt(sub, P.L, P.y, P.font(400, 20, 'body'), C.muted, 'left', P.R - P.L);}
  P.y += 26; P.line(P.L, P.y, P.R, P.y, C.accent, 4);
  P.head = s => {P.ensure(90); P.y += 50; P.txt(s, P.L, P.y, P.font(800, 26), C.ink, 'left', P.R - P.L); P.y += 16; P.line(P.L, P.y, P.R, P.y, C.ink, 1.5); P.y += 10;};
  return P;
}
function drawReport() {
  const R = results(), tfn = fd.m === 'tfn', K = kept(), P = page(topic() + ' · Fuzzy Delphi', topic(), `${fd.ex.length} expert${fd.ex.length === 1 ? '' : 's'} · ${methodName()} · keep if score ≥ ${fd.thr}`), L = P.L, RR = P.R, F = P.font;
  P.y += 46; P.txt(`${K.length} of ${fd.items.length} candidates kept`, L, P.y, F(800, 28), C.ink);
  if (K.length) {P.y += 34; P.y = P.wrap('Kept, by score: ' + K.map(r => `${r.it.name} (${f2(r.S)})`).join(', '), L, P.y, F(400, 19, 'body'), C.ink, RR - L, 28) - 28;}
  P.head('Scores');
  const scored = R.filter(r => r.ok && r.cons).sort((a, b) => b.S - a.S), bx = L + 340, bw = RR - 110 - bx, tx = bx + bw * (fd.thr - 1) / 9;
  scored.forEach(r => {
    P.ensure(44); P.txt(r.it.name, L, P.y + 28, F(600, 20, 'body'), C.ink, 'left', 330);
    P.g.fillStyle = C.tint; P.g.fillRect(bx, P.y + 10, bw, 24); P.g.fillStyle = r.keep ? C.accent : C.ink; P.g.fillRect(bx, P.y + 10, bw * (r.S - 1) / 9, 24);
    P.line(tx, P.y + 4, tx, P.y + 40, C.ink, 2); P.txt(f2(r.S), RR, P.y + 29, F(800, 20), C.ink, 'right'); P.y += 42;
  });
  P.y += 8; P.txt(`Bars run from 1 to 10. Orange = kept. Vertical line = threshold (${fd.thr}).`, L, P.y + 14, F(400, 16, 'body'), C.muted); P.y += 14;
  P.head('Calculation');
  const cx = tfn ? [L, L + 430, L + 520, L + 640, L + 750, L + 850] : [L, L + 400, L + 470, L + 660, L + 850, L + 920];
  P.y += 26; (tfn ? ['Candidate', 'n', 'l', 'm', 'u', 'Score'] : ['Candidate', 'n', 'Conservative', 'Optimistic', 'G', '']).forEach((s, k) => P.txt(s, cx[k] + (k ? 60 : 0), P.y, F(600, 18, 'body'), C.muted, k ? 'right' : 'left'));
  P.txt('Decision', RR, P.y, F(600, 18, 'body'), C.muted, 'right'); P.line(L, P.y + 12, RR, P.y + 12, C.ink, 1);
  R.forEach(r => {
    P.ensure(40); P.y += 34;
    P.txt(r.it.name, L, P.y, F(600, 18, 'body'), C.ink, 'left', tfn ? 440 : 370); P.txt(String(r.n), cx[1] + 60, P.y, F(400, 18, 'body'), C.ink, 'right');
    if (r.ok) {
      if (tfn) {P.txt(f2(r.l), cx[2] + 60, P.y, F(400, 18, 'body'), C.ink, 'right'); P.txt(f2(r.m), cx[3] + 60, P.y, F(400, 18, 'body'), C.ink, 'right'); P.txt(f2(r.u), cx[4] + 60, P.y, F(400, 18, 'body'), C.ink, 'right'); P.txt(f2(r.S), cx[5] + 60, P.y, F(800, 18), C.ink, 'right');}
      else {P.txt(`${f2(r.CL)}/${f2(r.CM)}/${f2(r.CU)}`, cx[2] + 60, P.y, F(400, 16, 'body'), C.ink, 'right'); P.txt(`${f2(r.OL)}/${f2(r.OM)}/${f2(r.OU)}`, cx[3] + 60, P.y, F(400, 16, 'body'), C.ink, 'right'); P.txt(r.cons ? f2(r.S) : '–', cx[4] + 60, P.y, F(800, 18), C.ink, 'right');}
    }
    P.txt(!r.ok ? 'No ratings' : !r.cons ? 'No consensus' : r.keep ? 'Keep' : 'Drop', RR, P.y, F(700, 18, 'body'), !r.ok || !r.cons ? C.bad : r.keep ? C.ok : C.muted, 'right');
    P.line(L, P.y + 11, RR, P.y + 11, C.line, 1);
  });
  P.footer(tfn ? 'Score = (l + m + u) ÷ 3 with l = min of lowest, m = geometric mean of most likely, u = max of highest.' : 'Double triangular fuzzy numbers, gray-zone consensus test; values beyond mean ± 2 SD removed.');
  return P.pages;
}
function drawForm() {
  const tfn = fd.m === 'tfn', P = page(topic() + ' · rating form', topic(), `Fuzzy Delphi rating form · ${fd.items.length} candidate criteria`), L = P.L, RR = P.R, F = P.font;
  P.y += 50; P.txt('Expert name or code: ____________________________        Date: ______________', L, P.y, F(400, 21, 'body'), C.ink);
  P.y += 46;
  (tfn ? ['Rate how important each candidate criterion is for this decision, from 1 (not important at all) to 10 (essential).',
    'Circle three numbers per candidate: the LOWEST importance it could have, the MOST LIKELY, and the HIGHEST.',
    'Keep them in order: lowest ≤ most likely ≤ highest.']
    : ['Rate how important each candidate criterion is for this decision, from 1 (not important at all) to 10 (essential).',
      'Circle two numbers per candidate: a CONSERVATIVE value (the lowest you would accept) and an OPTIMISTIC value (the highest).'])
    .forEach(s => {P.txt(s, L, P.y, F(400, 18, 'body'), C.muted, 'left', RR - L); P.y += 30;});
  const rows = tfn ? ['Lowest', 'Most likely', 'Highest'] : ['Conservative', 'Optimistic'], nx0 = L + 280, step = 64;
  fd.items.forEach((it, i) => {
    P.ensure(70 + rows.length * 52);
    P.y += 58; P.txt(`${i + 1}.  ${it.name}`, L, P.y, F(700, 22), C.ink, 'left', RR - L);
    rows.forEach(rw => {
      P.y += 52; P.txt(rw, L + 34, P.y, F(500, 18, 'body'), C.muted);
      for (let n = 1; n <= 10; n++) {const x = nx0 + (n - 1) * step; P.g.strokeStyle = C.line; P.g.lineWidth = 1.5; P.g.beginPath(); P.g.arc(x, P.y - 7, 19, 0, Math.PI * 2); P.g.stroke(); P.txt(String(n), x, P.y, F(600, 18), C.ink, 'center');}
    });
    P.y += 24; P.line(L, P.y, RR, P.y, C.line, 1);
  });
  P.footer('Enter the ratings on the Fuzzy Delphi page (step 3), or type them into the Delphi CSV.');
  return P.pages;
}
function savePDF(draw, name, done) {
  const go = () => {try {SK.download(SK.pdf(draw()), name, 'application/pdf'); msg(done);} catch (e) {msg('The PDF could not be made in this browser.');}};
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go); else go();
}
$('ex-pdf').addEventListener('click', () => savePDF(drawReport, fileBase() + '.pdf', 'PDF report downloaded.'));
$('ex-form').addEventListener('click', () => savePDF(drawForm, fileBase() + '-rating-form.pdf', `Rating form downloaded: ${fd.items.length} candidates, ready to print.`));

/* Presentation */
const deck = SK.deck({
  btnClass: '',
  title: () => topic(),
  slides: [
    () => `<p class="sk-eyebrow">Fuzzy Delphi screening</p><p class="sk-big">${esc(topic())}</p><p class="sk-sub">${fd.items.length} candidate criteria · ${fd.ex.length} expert${fd.ex.length === 1 ? '' : 's'} · ${methodName()}</p>`,
    () => {
      if (!hasData()) return '<p class="sk-big">No ratings yet</p><p class="sk-sub">Rate the candidates in step 3 first.</p>';
      const R = results(), K = kept(), scored = R.filter(r => r.ok && r.cons).sort((a, b) => b.S - a.S);
      return `<p class="sk-eyebrow">Which candidates passed · keep if score ≥ ${fd.thr}</p><p class="sk-big" style="font-size:clamp(26px,3vw,46px)"><b>${K.length}</b> of ${fd.items.length} candidates kept</p>${chartHTML(scored)}`;
    },
    () => hasData() ? `<p class="sk-eyebrow">How the scores were calculated</p>${resultTable(results())}` : '<p class="sk-sub">No ratings yet.</p>',
    () => {
      const R = results(), K = kept(), nc = R.filter(r => r.ok && !r.cons);
      return `<p class="sk-eyebrow">Next step: weigh them with AHP</p><p class="sk-big" style="font-size:clamp(26px,3vw,46px)">${K.length ? 'The criteria we will compare' : 'No candidate passed yet'}</p>
<ul class="sk-list">${K.slice(0, AHPMAX).map((r, i) => `<li><b>${i + 1}. ${esc(r.it.name)}</b> <span class="muted">score ${f2(r.S)}</span></li>`).join('')}</ul>
${nc.length ? `<p class="todo-note"><b>No consensus yet:</b> ${nc.map(r => esc(r.it.name)).join(', ')}. The panel needs another round.</p>` : ''}`;
    }
  ]
});
$('present').addEventListener('click', () => deck.open());

/* On-page questionnaire (answer on this device, or share a link and paste answer codes) */
SK.survey({
  tool: 'fd', mount: $('sv-live'), btnClass: '', questionnaireUrl: SD_MODE === 'analysis' ? 'questionnaire.html' : null, publish: SD_MODE === 'analysis', inbox: SD_MODE === 'analysis', notify: msg,
  spec: () => {
    const tfn = fd.m === 'tfn', parts = tfn ? [['the LOWEST importance it could have', 0], ['the MOST LIKELY importance', 1], ['the HIGHEST importance it could have', 2]] : [['a CONSERVATIVE value (the lowest you would accept)', 0], ['an OPTIMISTIC value (the highest)', 2]];
    return {
      title: topic(),
      intro: 'Rate how important each candidate criterion is for this decision, from 1 (not important at all) to 10 (essential). ' + (tfn ? 'For each candidate give three values: lowest, most likely and highest.' : 'For each candidate give a conservative and an optimistic value.'),
      fields: [{key:'name', label:'Your name or expert code', type:'text', required:true}],
      sections: fd.items.map((it, i) => ({title: `${i + 1}. ${it.name}`, help: '', questions: parts.map(([lab, k]) => ({key: `${it.id}|${k}`, type:'scale', label: 'Give ' + lab + '.', lo:1, hi:10, loLabel:'not important', hiLabel:'essential'}))}))
    };
  },
  onAnswers: list => {
    if (fd.example || (fd.ex.length === 1 && !rated(fd.ex[0]))) {fd.ex = []; fd.example = false;}
    list.forEach(r => {
      const R = {};
      fd.items.forEach(it => {const t = [0, 1, 2].map(k => r.a[`${it.id}|${k}`] == null ? null : Math.max(1, Math.min(10, Math.round(r.a[`${it.id}|${k}`])))); if (t.some(x => x !== null)) R[it.id] = t;});
      fd.ex.push({id:'e' + (fd.ex.length + 1), name:String(r.fields.name || '').trim().slice(0, 40) || 'Expert ' + (fd.ex.length + 1), r:R});
    });
    fd.ei = fd.ex.length - 1; save(); render();
    const m = `${list.length} expert${list.length === 1 ? '' : 's'} added. ${fd.ex.length} in total: see step 4 for the results.`;
    msg(m); return m;
  }
});
document.addEventListener('click', e => {const b = e.target.closest('[data-click]'); if (b) $(b.dataset.click).click();});
SK.ensureStyle();

render();
}
