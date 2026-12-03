/* AHP Playground: shared by playground.html and analysis.html. The page sets data-mode on <body>. */
var SD_MODE = document.body.getAttribute("data-mode") || "playground";
    {
      const RI = { 1: 0, 2: 0, 3: 0.58, 4: 0.90, 5: 1.12, 6: 1.24, 7: 1.32, 8: 1.41, 9: 1.45, 10: 1.49 };
      const WORDS = { 1: 'equal', 2: 'equal to moderately', 3: 'moderately', 4: 'moderately to strongly', 5: 'strongly', 6: 'strongly to very strongly', 7: 'very strongly', 8: 'very to extremely', 9: 'extremely' };
      const MAXN = 7, MAXR = 200;
      // Slider value per pair "idA|idB": 0 = equal; negative = left item wins with (1 - v); positive = right item wins with (1 + v).
      // A pair counts as answered by a respondent only when its key exists in respondent.ans[group].
      const conv = v => Object.fromEntries(Object.entries(v).map(([k, x]) => { const [i, j] = k.split('-'); return ['c' + (+i + 1) + '|c' + (+j + 1), x]; }));
      const flat = (id, q, label, names, v) => ({ id, q, label, crit: names.map((n, i) => ({ id: 'c' + (i + 1), name: n, subs: [] })), alts: [], ans: { goal: conv(v) } });
      const ROBOT = ['Speed', 'Fairness', 'Privacy', 'Profit'];
      const V_COMPANY = { '0-1': -4, '0-2': -4, '0-3': 2, '1-2': 0, '1-3': 6, '2-3': 6 }, V_DINER = { '0-1': 6, '0-2': 4, '0-3': -2, '1-2': -1, '1-3': -8, '2-3': -6 };
      const PRESETS = [
        flat('canteen', 'Which value should the canteen robot put first?', 'Warm-up · canteen robot', ['Speed', 'Fairness', 'Privacy'], {}),
        flat('fruit', 'Which fruit should I pick?', 'Fruit (lab deck)', ['Apple', 'Banana', 'Cherry'], { '0-1': 2, '0-2': -4, '1-2': -6 }),
        flat('study', 'Where should I study tonight?', 'Checkpoint 2 · study spot', ['Library', 'Café', 'Dorm'], { '0-1': -2, '0-2': -8, '1-2': -2 }),
        flat('company', 'What should the restaurant robot optimize? (company view)', 'Robot · company', ROBOT, V_COMPANY),
        flat('diner', 'What should the restaurant robot optimize? (vulnerable diner view)', 'Robot · vulnerable diner', ROBOT, V_DINER),
        {
          id: 'survey', q: 'What should the restaurant robot optimize? (stakeholder survey)', label: 'Survey · robot stakeholders',
          crit: ROBOT.map((n, i) => ({ id: 'c' + (i + 1), name: n, subs: [] })), alts: [],
          resp: [{ name: 'Company manager', ans: { goal: conv(V_COMPANY) } }, { name: 'Vulnerable diner', ans: { goal: conv(V_DINER) } },
          { name: 'Waiter', ans: { goal: conv({ '0-1': 0, '0-2': 0, '0-3': -2, '1-2': 0, '1-3': -2, '2-3': -2 }) } }]
        },
        {
          id: 'tutor', q: 'Which AI study assistant should the university adopt?', label: 'Hierarchy · AI study assistant',
          crit: [{ id: 'c1', name: 'Learning value', subs: [{ id: 's1', name: 'Explains clearly' }, { id: 's2', name: 'Builds own thinking' }] },
          { id: 'c2', name: 'Trust', subs: [{ id: 's3', name: 'Privacy' }, { id: 's4', name: 'Accuracy' }, { id: 's5', name: 'Transparency' }] },
          { id: 'c3', name: 'Cost', subs: [] }],
          alts: [{ id: 'a1', name: 'Chatbot tutor' }, { id: 'a2', name: 'Adaptive quiz app' }, { id: 'a3', name: 'Peer mentor + AI' }],
          ans: {
            goal: { 'c1|c2': 2, 'c1|c3': -4, 'c2|c3': -6 }, 'c:c1': { 's1|s2': 2 }, 'c:c2': { 's3|s4': 0, 's3|s5': -2, 's4|s5': -2 },
            'l:s1': { 'a1|a2': -4, 'a1|a3': 0, 'a2|a3': 4 }, 'l:s2': { 'a1|a2': 2, 'a1|a3': 4, 'a2|a3': 2 }, 'l:s3': { 'a1|a2': 2, 'a1|a3': 2, 'a2|a3': 0 },
            'l:s4': { 'a1|a2': 2, 'a1|a3': 4, 'a2|a3': 2 }, 'l:s5': { 'a1|a2': 2, 'a1|a3': 4, 'a2|a3': 2 }, 'l:c3': { 'a1|a2': -2, 'a1|a3': -6, 'a2|a3': -4 }
          }
        },
        { id: 'own', q: 'My decision', label: 'My concept', crit: [{ id: 'c1', name: 'Criterion 1', subs: [] }, { id: 'c2', name: 'Criterion 2', subs: [] }, { id: 'c3', name: 'Criterion 3', subs: [] }], alts: [], ans: {} }
      ];
      const $ = id => document.getElementById(id);
      const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const val = v => v <= 0 ? 1 - v : 1 / (1 + v);
      const frac = x => x >= 1 ? String(Math.round(x)) : '1/' + Math.round(1 / x);
      const near = (a, b) => Math.abs(a - b) < 1e-6;
      const fm = x => (near(x, Math.round(x)) || near(1 / x, Math.round(1 / x))) ? frac(x) : x.toFixed(2);   // whole Saaty values as 3 or 1/3, combined values as decimals
      const r3 = x => x.toFixed(3);
      const pct = x => (x * 100).toFixed(1) + '%';
      const clone = o => JSON.parse(JSON.stringify(o));

      function fresh(id) {
        const p = PRESETS.find(x => x.id === id);
        const resp = p.resp ? p.resp.map((r, i) => ({ id: 'r' + (i + 1), name: r.name, ans: clone(r.ans) })) : [{ id: 'r1', name: 'Respondent 1', ans: clone(p.ans) }];
        return { preset: id, title: p.q, crit: clone(p.crit), alts: clone(p.alts), resp, ri: p.resp ? -1 : 0, drop: false };
      }
      function fromFlat(names, v, a) {
        const ans = {}; Object.keys(a || v || {}).forEach(k => { if (!/^\d+-\d+$/.test(k)) return; const [i, j] = k.split('-'); ans['c' + (+i + 1) + '|c' + (+j + 1)] = Number(v && v[k]) || 0; });
        return { crit: names.map((n, i) => ({ id: 'c' + (i + 1), name: String(n).slice(0, 24), subs: [] })), alts: [], resp: [{ id: 'r1', name: 'Respondent 1', ans: { goal: ans } }], ri: 0, drop: false };
      }
      function load() {
        if (SD_MODE === 'analysis') { try { const s = JSON.parse(localStorage.getItem('ahp-study-1')); if (s && Array.isArray(s.crit) && Array.isArray(s.resp) && s.resp.length) return s; } catch (e) { } return null; }
        try { const s = JSON.parse(localStorage.getItem('ahp-play-3')); if (s && Array.isArray(s.crit) && Array.isArray(s.resp) && s.resp.length) return s; } catch (e) { }
        try { const s = JSON.parse(localStorage.getItem('ahp-play-2')); if (s && Array.isArray(s.crit)) return { preset: s.preset || 'own', title: s.title || 'My decision', crit: s.crit, alts: s.alts || [], resp: [{ id: 'r1', name: 'Respondent 1', ans: s.ans || {} }], ri: 0, drop: false }; } catch (e) { }
        try {
          const s = JSON.parse(localStorage.getItem('ahp-play'));
          if (s && Array.isArray(s.names) && s.names.length >= 2) return Object.assign({ preset: 'own', title: typeof s.title === 'string' ? s.title : 'My decision' }, fromFlat(s.names, s.v || {}, s.a || s.v));
        } catch (e) { }
        return null;
      }
      function save() { try { localStorage.setItem(SD_MODE === 'analysis' ? 'ahp-study-1' : 'ahp-play-3', JSON.stringify(st)); } catch (e) { } }

      const HASH = (location.hash || '').replace('#', '');
      let st = SD_MODE === 'analysis' ? (load() || fresh('own')) : (PRESETS.some(p => p.id === HASH) ? fresh(HASH) : (load() || fresh('fruit')));
      let cur = 'goal', broke = false;
      const done = {};
      const titleOr = () => (st.title || '').trim() || 'AHP decision';
      const combined = () => st.ri < 0;
      const RS = () => st.resp[Math.max(0, Math.min(st.ri, st.resp.length - 1))];

      /* ---------- hierarchy structure ---------- */
      function leaves() {
        const out = [];
        st.crit.forEach(c => {
          if (c.subs.length >= 2) c.subs.forEach(s => out.push({ id: s.id, name: s.name, path: c.name + ' › ' + s.name, cid: c.id }));
          else out.push({ id: c.id, name: c.name, path: c.name, cid: c.id });
        });
        return out;
      }
      function groups() {
        const g = [{ key: 'goal', short: 'Criteria', title: 'Compare the criteria', wrt: 'the goal: ' + titleOr(), items: st.crit }];
        st.crit.forEach(c => { if (c.subs.length >= 2) g.push({ key: 'c:' + c.id, short: 'Sub · ' + c.name, title: 'Compare the sub-criteria of ' + c.name, wrt: c.name, items: c.subs }); });
        if (st.alts.length >= 2) leaves().forEach(l => g.push({ key: 'l:' + l.id, short: 'Alt · ' + l.name, title: 'Compare the alternatives on ' + l.path, wrt: l.path, items: st.alts }));
        return g;
      }
      const pk = (a, b) => a.id + '|' + b.id;
      function gpairs(g) { const out = [], n = g.items.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]); return out; }
      const gtotal = g => g.items.length * (g.items.length - 1) / 2;
      const curG = () => groups().find(g => g.key === cur) || groups()[0];
      const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

      /* ---------- sources: one respondent, or everyone combined ---------- */
      function srcResp(r) {
        return {
          kind: 'resp', r,
          a: (g, i, j) => { const x = (r.ans[g.key] || {})[pk(g.items[i], g.items[j])]; return x === undefined ? 1 : val(x); },
          has: (g, i, j) => has(r.ans[g.key], pk(g.items[i], g.items[j]))
        };
      }
      function respOk(r) { const s = srcResp(r); return groups().every(g => compute(g, s).CR <= 0.1); }
      function included() { return st.resp.filter(r => !r.off && (!st.drop || respOk(r))); }
      function srcAgg() {
        const inc = included();
        const xs = (g, i, j) => { const k = pk(g.items[i], g.items[j]); return inc.filter(r => has(r.ans[g.key], k)).map(r => val(r.ans[g.key][k])); };
        return {
          kind: 'agg', inc,
          a: (g, i, j) => { const v = xs(g, i, j); return v.length ? Math.exp(v.reduce((s, x) => s + Math.log(x), 0) / v.length) : 1; },   // geometric mean of judgments (AIJ)
          has: (g, i, j) => xs(g, i, j).length > 0, count: (g, i, j) => xs(g, i, j).length
        };
      }
      const src = () => combined() ? srcAgg() : srcResp(RS());
      const gdone = (g, s = src()) => gpairs(g).filter(([i, j]) => s.has(g, i, j)).length;
      function totals(s = src()) { const gs = groups(); const A = gs.reduce((t, g) => t + gdone(g, s), 0), T = gs.reduce((t, g) => t + gtotal(g), 0); return { A, T, complete: A === T }; }
      const gans = g => { const r = RS(); return r.ans[g.key] || (r.ans[g.key] = {}); };

      function compute(g, s = src()) {
        const n = g.items.length, A = [];
        for (let i = 0; i < n; i++) {
          A.push([]); for (let j = 0; j < n; j++) {
            if (i === j) A[i][j] = 1;
            else if (i < j) A[i][j] = s.a(g, i, j);
            else A[i][j] = 1 / s.a(g, j, i);
          }
        }
        const prod = A.map(r => r.reduce((a, b) => a * b, 1));
        const root = prod.map(p => Math.pow(p, 1 / n));
        const sum = root.reduce((a, b) => a + b, 0);
        const w = root.map(r => r / sum);
        const Aw = A.map(r => r.reduce((a, x, j) => a + x * w[j], 0));
        const ratio = Aw.map((x, i) => x / w[i]);
        const lam = ratio.reduce((a, b) => a + b, 0) / n;
        const CI = n > 2 ? Math.max(0, (lam - n) / (n - 1)) : 0;
        const CR = RI[n] ? CI / RI[n] : 0;
        let worst = null, dev = 0;
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          const d = Math.abs(Math.log(A[i][j] * w[j] / w[i]));
          if (d > dev) { dev = d; worst = [i, j]; }
        }
        return { n, A, prod, root, sum, w, Aw, ratio, lam, CI, CR, worst };
      }
      function hier(s = src()) {
        const gs = groups(), R = {};
        gs.forEach(g => { R[g.key] = compute(g, s); });
        const C = R.goal, local = {}, global = {};
        st.crit.forEach((c, i) => {
          local[c.id] = C.w[i]; global[c.id] = C.w[i];
          if (c.subs.length >= 2) { const S = R['c:' + c.id]; c.subs.forEach((x, j) => { local[x.id] = S.w[j]; global[x.id] = C.w[i] * S.w[j]; }); }
        });
        const L = leaves(); L.forEach(l => { l.g = global[l.id]; });
        let final = null;
        if (st.alts.length >= 2) { final = st.alts.map(() => 0); L.forEach(l => R['l:' + l.id].w.forEach((w, k) => { final[k] += l.g * w; })); }
        let num = C.CI, den = RI[C.n] || 0;
        st.crit.forEach((c, i) => { if (c.subs.length >= 2) { const S = R['c:' + c.id]; num += C.w[i] * S.CI; den += C.w[i] * (RI[S.n] || 0); } });
        if (final) L.forEach(l => { const A = R['l:' + l.id]; num += l.g * A.CI; den += l.g * (RI[A.n] || 0); });
        const worstCR = Math.max(...gs.map(g => R[g.key].CR));
        return { gs, R, local, global, L, final, CRH: den > 0 ? num / den : 0, worstCR, s };
      }
      function topOf(H) {
        const names = H.final ? st.alts.map(a => a.name) : H.L.map(l => l.path), w = H.final || H.L.map(l => l.g);
        const o = w.map((x, i) => i).sort((a, b) => w[b] - w[a]);
        return { names, w, order: o, name: names[o[0]], value: w[o[0]] };
      }
      const viewName = () => combined() ? `All respondents combined (${included().length} of ${st.resp.length})` : RS().name;

      /* ---------- editing the structure ---------- */
      function uid(p) {
        let m = 0;
        [...st.crit.flatMap(c => [c.id, ...c.subs.map(s => s.id)]), ...st.alts.map(a => a.id), ...st.resp.map(r => r.id)].forEach(x => { const n = parseInt(String(x).replace(/\D/g, ''), 10); if (n > m) m = n; });
        return p + (m + 1);
      }
      function cleanAns() {
        const gs = groups();
        st.resp.forEach(r => {
          const keep = {};
          gs.forEach(g => { const valid = new Set(gpairs(g).map(([i, j]) => pk(g.items[i], g.items[j]))), a = r.ans[g.key] || {}; keep[g.key] = Object.fromEntries(Object.entries(a).filter(([k]) => valid.has(k))); });
          r.ans = keep;
        });
        if (!gs.some(g => g.key === cur)) cur = 'goal';
        if (st.ri >= st.resp.length) st.ri = st.resp.length - 1;
      }
      const LET = 'ABCDEFG';
      function act(a, cid) {
        const c = st.crit.find(x => x.id === cid);
        if (a === 'critplus' && st.crit.length < MAXN) st.crit.push({ id: uid('c'), name: 'Criterion ' + (st.crit.length + 1), subs: [] });
        else if (a === 'critminus' && st.crit.length > 2) st.crit.pop();
        else if (a === 'subplus' && c) {
          if (!c.subs.length) { c.subs.push({ id: uid('s'), name: c.name + ' 1' }); c.subs.push({ id: uid('s'), name: c.name + ' 2' }); }
          else if (c.subs.length < MAXN) c.subs.push({ id: uid('s'), name: c.name + ' ' + (c.subs.length + 1) });
        }
        else if (a === 'subminus' && c) { if (c.subs.length <= 2) c.subs = []; else c.subs.pop(); }
        else if (a === 'altplus') {
          if (!st.alts.length) { st.alts.push({ id: uid('a'), name: 'Alternative A' }); st.alts.push({ id: uid('a'), name: 'Alternative B' }); }
          else if (st.alts.length < MAXN) st.alts.push({ id: uid('a'), name: 'Alternative ' + LET[st.alts.length] });
        }
        else if (a === 'altminus') { if (st.alts.length <= 2) st.alts = []; else st.alts.pop(); }
        else return;
        st.preset = 'own'; cleanAns(); all(true);
      }
      function findNode(id) {
        for (const c of st.crit) { if (c.id === id) return c; for (const s of c.subs) if (s.id === id) return s; }
        return st.alts.find(a => a.id === id);
      }

      /* ---------- rendering ---------- */
      const stepper = (label, n, minus, plus, cid, lbl) => `<span class="stepper">${label} <button type="button" data-act="${minus}"${cid ? ` data-c="${cid}"` : ''} aria-label="Remove ${lbl}">−</button><b>${n}</b><button type="button" data-act="${plus}"${cid ? ` data-c="${cid}"` : ''} aria-label="Add ${lbl}">+</button></span>`;
      function renderBuild() {
        $('build').innerHTML = `<div class="blk"><div class="blk-h"><h3>Criteria</h3>${stepper('Criteria', st.crit.length, 'critminus', 'critplus', '', 'a criterion')}</div>
<p class="note">2 to 7 criteria. Use the sub-criteria buttons to split a criterion into 2 to 7 parts, or set them to 0.</p>
${st.crit.map((c, i) => `<div class="crit"><div class="crow"><span class="tag">C${i + 1}</span><input class="fld" data-node="${c.id}" value="${esc(c.name)}" maxlength="24" aria-label="Criterion ${i + 1} name">${stepper('Sub-criteria', c.subs.length, 'subminus', 'subplus', c.id, 'a sub-criterion of ' + esc(c.name))}</div>
${c.subs.length ? `<div class="subs">${c.subs.map((s, j) => `<input class="fld" data-node="${s.id}" value="${esc(s.name)}" maxlength="24" aria-label="Sub-criterion ${j + 1} of ${esc(c.name)}">`).join('')}</div>` : ''}</div>`).join('')}</div>
<div class="blk"><div class="blk-h"><h3>Alternatives</h3>${stepper('Alternatives', st.alts.length, 'altminus', 'altplus', '', 'an alternative')}</div>
<p class="note">${st.alts.length ? `Each alternative is compared on every lowest-level criterion: ${leaves().length} groups.` : 'Optional. Leave at 0 to weigh the criteria only, or add 2 to 7 options to rank.'}</p>
${st.alts.length ? `<div class="altgrid">${st.alts.map((a, k) => `<input class="fld" data-node="${a.id}" value="${esc(a.name)}" maxlength="24" aria-label="Alternative ${k + 1} name">`).join('')}</div>` : ''}</div>`;
      }
      function treeHTML(H) {
        const maxLeaf = Math.max(...H.L.map(l => l.g), 0.001);
        const topC = st.crit.reduce((b, c) => H.global[c.id] > H.global[b.id] ? c : b, st.crit[0]);
        const vert = st.crit.length > 4;
        return `<div class="tree${vert ? ' vert' : ''}" style="--k:${st.crit.length}">
<div class="tgoal"><span>Goal</span><b>${esc(titleOr())}</b></div>
<div class="tlevel">${st.crit.map(c => `<div class="tc"><div class="node${c === topC ? ' top' : ''}"><b>${esc(c.name)}</b><span>${pct(H.global[c.id])}</span></div>
${c.subs.length >= 2 ? `<ul class="tsubs">${c.subs.map(s => `<li><span class="nm">${esc(s.name)}</span><span class="nums">${pct(H.local[s.id])} of ${esc(c.name)} → <b>${pct(H.global[s.id])}</b></span><div class="mini"><i style="width:${(H.global[s.id] / maxLeaf * 100).toFixed(1)}%"></i></div></li>`).join('')}</ul>` : ''}</div>`).join('')}</div>
${st.alts.length >= 2 ? `<div class="talts">Alternatives, compared on each of the ${H.L.length} lowest-level criteria:<br>${st.alts.map(a => `<span class="chip">${esc(a.name)}</span>`).join('')}</div>` : ''}
</div>`;
      }
      function rankBars(names, w) {
        const order = w.map((x, i) => i).sort((a, b) => w[b] - w[a]), max = Math.max(w[order[0]], 0.001);
        return `<div class="bars">${order.map((i, r) => `<div class="bar${r === 0 ? ' lead' : ''}"><span class="n">${esc(names[i])}</span><div class="t"><div class="f" style="width:${(w[i] / max * 100).toFixed(1)}%"></div></div><span class="v">${pct(w[i])}</span></div>`).join('')}</div>`;
      }
      function renderHier(H) {
        const t = totals(H.s);
        $('tree').innerHTML = treeHTML(H);
        $('hline').textContent = viewName();
        const prov = t.complete ? '' : ' <b class="bad">Provisional: some questions are unanswered.</b>';
        const how = combined() ? ' Combined from the geometric mean of each judgment across the included respondents.' : '';
        if (H.final) {
          $('final').innerHTML = `<div class="final"><h3>Final ranking of the alternatives</h3>${rankBars(st.alts.map(a => a.name), H.final)}
<p class="note">Score = sum over the lowest-level criteria of (global weight × the alternative’s local weight on that criterion).${how}${prov}</p></div>`;
        } else {
          $('final').innerHTML = `<div class="final"><h3>Global weights of the lowest-level criteria</h3>${rankBars(H.L.map(l => l.path), H.L.map(l => l.g))}
<p class="note">Global weight = criterion weight × sub-criterion weight. Add alternatives to rank options.${how}${prov}</p></div>`;
        }
        $('crall').innerHTML = `<table class="crtab"><tr><th>Group</th><th style="text-align:right">Answered</th><th style="text-align:right">CR</th></tr>
${H.gs.map(g => { const c = H.R[g.key]; return `<tr class="${g.key === cur ? 'sel' : ''}"><td><button type="button" class="lk" data-g="${esc(g.key)}">${esc(g.short)}</button></td><td class="n">${gdone(g, H.s)}/${gtotal(g)}</td><td class="n ${c.CR <= 0.1 ? 'ok' : 'bad'}">${c.n < 3 ? '0 (n = 2)' : r3(c.CR)}</td></tr>`; }).join('')}
<tr><td><b>Whole hierarchy</b></td><td class="n">${t.A}/${t.T}</td><td class="n ${H.CRH <= 0.1 ? 'ok' : 'bad'}">${r3(H.CRH)}</td></tr></table>
<p class="note">${combined() ? 'Answered = pairs at least one included respondent answered. ' : ''}Whole-hierarchy CR = Σ(weight × CI) ÷ Σ(weight × RI) over all groups. Accept each group and the whole at ≤ 0.10. Click a group to open it.</p>`;
      }
      function renderResp() {
        const gs = groups(), T = gs.reduce((s, g) => s + gtotal(g), 0), inc = new Set(included().map(r => r.id));
        const rows = st.resp.map(r => {
          const s = srcResp(r), H = hier(s), A = gs.reduce((t, g) => t + gdone(g, s), 0), top = topOf(H), ok = H.worstCR <= 0.1;
          const out = !inc.has(r.id);
          return `<tr class="${out ? 'out' : ''}${!combined() && r === RS() ? ' sel' : ''}"><td><input type="checkbox" data-ruse="${r.id}" ${r.off ? '' : 'checked'} aria-label="Include ${esc(r.name)} in the combined result"></td>
<td><input class="fld" data-rname="${r.id}" value="${esc(r.name)}" maxlength="40" aria-label="Respondent name"></td>
<td class="n">${A}/${T}</td><td class="n ${ok ? 'ok' : 'bad'}">${r3(H.worstCR)}</td>
<td>${A ? esc(top.name) + ' <span class="muted">' + pct(top.value) + '</span>' : '<span class="muted">No answers yet</span>'}${out && !r.off ? ' <span class="bad">left out: CR above 0.10</span>' : ''}</td>
<td class="acts"><button type="button" data-rsel="${r.id}">Answer</button><button type="button" data-rdel="${r.id}" aria-label="Remove ${esc(r.name)}" ${st.resp.length < 2 ? 'disabled' : ''}>Remove</button></td></tr>`;
        }).join('');
        const all = combined();
        $('resp').innerHTML = `<div class="rtools"><button type="button" class="yel" data-ract="add">Add respondent</button><button type="button" data-ract="combine" aria-pressed="${all}">Show combined result</button>
<label class="chk"><input type="checkbox" id="drop" ${st.drop ? 'checked' : ''}> Leave out respondents with any group CR above 0.10</label></div>
<div class="scroll"><table class="rtab"><tr><th>Use</th><th>Respondent</th><th style="text-align:right">Answered</th><th style="text-align:right">Worst CR</th><th>Top result</th><th></th></tr>${rows}</table></div>
<p class="note">${st.resp.length} respondent${st.resp.length === 1 ? '' : 's'} · ${inc.size} included in the combined result. Combined = geometric mean of every judgment across included respondents, pair by pair (aggregation of individual judgments, AIJ), then the usual AHP steps.</p>`;
        $('who').innerHTML = st.resp.map((r, i) => `<option value="${i}" ${st.ri === i ? 'selected' : ''}>${esc(r.name)}</option>`).join('') + `<option value="-1" ${all ? 'selected' : ''}>All respondents combined (read only)</option>`;
      }
      function renderTabs() {
        const s = src();
        $('gtabs').innerHTML = groups().map(g => { const d = gdone(g, s), T = gtotal(g); return `<button type="button" data-g="${esc(g.key)}" aria-pressed="${g.key === cur}" class="${d === T ? 'full' : ''}">${esc(g.short)}<small>${d === T ? '✓ ' : ''}${d}/${T}</small></button>`; }).join('');
      }
      function verdict(g, i, j) {
        if (!has(RS().ans[g.key], pk(g.items[i], g.items[j]))) return 'Not answered yet. Move the slider, or choose Equal.';
        const v = gans(g)[pk(g.items[i], g.items[j])] || 0, a = g.items[i].name, b = g.items[j].name;
        if (v === 0) return `<b>Equal</b>: enter 1`;
        const m = 1 + Math.abs(v), win = v < 0 ? a : b;
        return `<b>${esc(win)}</b> matters ${WORDS[m]} more (${m}) → enter <b>${v < 0 ? m : '1/' + m}</b>`;
      }
      const posOf = x => (x >= 1 ? -(x - 1) : (1 / x - 1));                // matrix entry → slider position (-8..8)
      const pctPos = p => ((Math.max(-8, Math.min(8, p)) + 8) / 16 * 100).toFixed(2) + '%';
      function renderPairs() {
        const g = curG(), gs = groups(), idx = gs.findIndex(x => x.key === g.key);
        $('ghead').innerHTML = `<h3>Group ${idx + 1} of ${gs.length}: ${esc(g.title)}</h3><p>With respect to ${esc(g.wrt)} · ${gtotal(g)} question${gtotal(g) === 1 ? '' : 's'} (n(n − 1) ÷ 2 for n = ${g.items.length})</p>`;
        if (combined()) {
          const s = srcAgg();
          $('pairs').innerHTML = gpairs(g).map(([i, j]) => {
            const k = pk(g.items[i], g.items[j]), x = s.a(g, i, j), n = s.count(g, i, j);
            const each = s.inc.filter(r => has(r.ans[g.key], k)).map(r => ({ r, v: r.ans[g.key][k] }));
            const win = near(x, 1) ? 'Equal' : x > 1 ? g.items[i].name : g.items[j].name, mag = x >= 1 ? x : 1 / x;
            return `<div class="pair agg${n ? '' : ' todo'}"><div class="prow"><span class="pname${x > 1.0001 ? ' win' : ''}">${esc(g.items[i].name)}</span>
<div class="dots" aria-hidden="true"><i class="axis"></i>${each.map(e => `<i class="dot" style="left:${pctPos(e.v)}" title="${esc(e.r.name)}"></i>`).join('')}${n ? `<i class="gm" style="left:${pctPos(posOf(x))}"></i>` : ''}</div>
<span class="pname r${x < 0.9999 ? ' win' : ''}">${esc(g.items[j].name)}</span></div>
<div class="prow"><span></span><div class="ticks" aria-hidden="true"><span>9</span><span>7</span><span>5</span><span>3</span><span>1</span><span>3</span><span>5</span><span>7</span><span>9</span></div><span></span></div>
<p class="verdict">${n ? `Geometric mean of ${n} answer${n === 1 ? '' : 's'}: <b>${fm(x)}</b> (${win === 'Equal' ? 'equal' : `<b>${esc(win)}</b> about ${mag.toFixed(1)}× more`}). Answers: ${each.map(e => esc(e.r.name) + ' ' + frac(val(e.v))).join(' · ')}` : 'Nobody included has answered this pair yet.'}</p></div>`;
          }).join('') + `<p class="note" style="margin-top:12px">Dots: each included respondent. Bar: the geometric mean. Pick a respondent above to change answers.</p>`;
        } else {
          const r = RS();
          $('pairs').innerHTML = gpairs(g).map(([i, j]) => {
            const k = pk(g.items[i], g.items[j]), ans = has(r.ans[g.key], k), v = ans ? r.ans[g.key][k] || 0 : 0;
            return `<div class="pair${ans ? '' : ' todo'}" id="p-${i}-${j}"><div class="prow"><span class="pname${v < 0 ? ' win' : ''}" id="l-${i}-${j}">${esc(g.items[i].name)}</span>
<input type="range" min="-8" max="8" step="1" value="${v}" id="s-${i}-${j}" data-k="${esc(k)}" data-i="${i}" data-j="${j}" aria-label="${esc(g.items[i].name)} versus ${esc(g.items[j].name)}">
<span class="pname r${v > 0 ? ' win' : ''}" id="r-${i}-${j}">${esc(g.items[j].name)}</span></div>
<div class="prow"><span></span><div class="ticks" aria-hidden="true"><span>9</span><span>7</span><span>5</span><span>3</span><span>1</span><span>3</span><span>5</span><span>7</span><span>9</span></div><span></span></div>
<div class="vrow"><p class="verdict" id="v-${i}-${j}">${verdict(g, i, j)}</p><button type="button" class="eq" data-eq="${esc(k)}" data-i="${i}" data-j="${j}" aria-pressed="${ans && !v}">Equal (1)</button></div></div>`;
          }).join('');
        }
        const nx = gs[idx + 1];
        $('gnext').innerHTML = nx ? `<button type="button" class="yel" data-g="${esc(nx.key)}">Next group: ${esc(nx.short)} →</button>` : '';
        $('reset').disabled = combined();
      }
      function renderResult() {
        const s = src(), g = curG(), c = compute(g, s), n = c.n, names = g.items.map(x => x.name), H = hier(s), t = totals(s);
        const order = c.w.map((x, i) => i).sort((a, b) => c.w[b] - c.w[a]);
        $('wh').textContent = 'Local weights · ' + g.short;
        $('bars').innerHTML = rankBars(names, c.w).replace(/^<div class="bars">|<\/div>$/g, '');
        const gap = (c.w[order[0]] - c.w[order[1]]) * 100, gd = gdone(g, s), gt = gtotal(g);
        $('topline').textContent = gd < gt ? `${gt - gd} unanswered here` : gap < 0.05 ? 'All tied' : `${names[order[0]]} leads by ${gap.toFixed(1)} points`;
        $('todonote').hidden = gd === gt;
        $('todonote').innerHTML = `<b>Provisional.</b> ${gt - gd} of ${gt} questions in this group are unanswered and count as equal for now.`;
        $('crnum').textContent = c.CR.toFixed(3);
        $('crnum').className = 'crnum ' + (c.CR <= 0.1 ? 'ok' : 'bad');
        $('needle').style.left = `calc(${Math.min(c.CR / 0.3, 1) * 100}% - 2px)`;
        $('crtext').innerHTML = n < 3 ? 'With 2 items there is only one question, so the group is always consistent.' : c.CR <= 0.1 ? '<b class="ok">Consistent enough.</b> The answers in this group agree with each other.' : '<b class="bad">Too inconsistent.</b> Some answers in this group contradict others.';
        if (gd < gt) $('crtext').innerHTML += ' <span class="bad">Provisional until every question here is answered.</span>';
        const hint = $('hint');
        if (c.CR > 0.1 && c.worst && !combined()) {
          const [i, j] = c.worst, implied = c.w[i] / c.w[j], said = c.A[i][j];
          const f = x => x >= 1 ? x.toFixed(1) + '×' : '1/' + (1 / x).toFixed(1);
          hint.hidden = false;
          hint.innerHTML = `<b>Look at ${esc(names[i])} vs ${esc(names[j])}.</b> You said ${frac(said)}, but your other answers imply about ${f(implied)}. Move that slider toward ${implied >= 1 ? esc(names[i]) : esc(names[j])} and watch CR fall.`;
        } else if (c.CR > 0.1 && combined()) {
          hint.hidden = false; hint.innerHTML = '<b>The combined matrix is inconsistent.</b> Check which respondents have a high CR in the table above, follow up with them, or leave them out.';
        } else hint.hidden = true;
        let m = '<tr><th></th>' + names.map(x => `<th>${esc(x)}</th>`).join('') + '</tr>';
        for (let i = 0; i < n; i++) {
          m += `<tr><th class="rh">${esc(names[i])}</th>`;
          for (let j = 0; j < n; j++) {
            const cls = i === j ? 'd' : (i < j ? 'a' : 'm');
            const hot = c.CR > 0.1 && c.worst && ((c.worst[0] === i && c.worst[1] === j) || (c.worst[0] === j && c.worst[1] === i)) ? ' hot' : '';
            m += `<td class="${cls}${hot}">${fm(c.A[i][j])}</td>`;
          }
          m += '</tr>';
        }
        $('mx').innerHTML = m;
        $('math').innerHTML = `<tr><th>Item</th><th>Row product</th><th>${n}-th root</th><th>Weight</th><th>(A·w)ᵢ</th><th>÷ wᵢ</th></tr>` +
          names.map((nm, i) => `<tr><td>${esc(nm)}</td><td>${c.prod[i] < 0.01 ? c.prod[i].toExponential(2) : c.prod[i].toFixed(3)}</td><td>${r3(c.root[i])}</td><td><b>${r3(c.w[i])}</b></td><td>${r3(c.Aw[i])}</td><td>${r3(c.ratio[i])}</td></tr>`).join('') +
          `<tr><td><b>Sum</b></td><td></td><td>${r3(c.sum)}</td><td>1.000</td><td></td><td></td></tr>`;
        $('sums').innerHTML = `<p>λmax = average of the last column = <b>${r3(c.lam)}</b></p><p>CI = (${r3(c.lam)} − ${n}) ÷ ${Math.max(n - 1, 1)} = <b>${r3(c.CI)}</b></p><p>CR = ${r3(c.CI)} ÷ RI ${RI[n].toFixed(2)} = <b>${r3(c.CR)}</b></p>`;
        $('progtext').innerHTML = (combined() ? `<b>Combined view.</b> ` : `<b>${esc(RS().name)}:</b> `) + (t.complete ? `<b class="ok">all ${t.T} questions in ${H.gs.length} group${H.gs.length === 1 ? '' : 's'} answered.</b>` : `${t.A} of ${t.T} questions answered across ${H.gs.length} group${H.gs.length === 1 ? '' : 's'}. ${t.T - t.A} still to go.`);
        $('progbar').style.width = (t.T ? t.A / t.T * 100 : 100) + '%';
        $('progress').classList.toggle('all', t.complete);
        renderHier(H);
        renderResp();
        if (combined()) $('goals').innerHTML = '<p class="note">Challenges are for answering as one respondent. Pick a respondent to play.</p>';
        else checkGoals(g, c, order);
        if (!$('deck').hidden) renderDeck();
      }
      const GOALS = [
        { id: 'last', text: g => `Make ${g.items[g.items.length - 1].name} the top item`, test: (g, c, o) => o[0] === c.n - 1 && c.w[o[0]] - c.w[o[1]] > 0.001 },
        { id: 'break', text: () => 'Break it: push CR above 0.10', test: (g, c) => c.CR > 0.1 },
        { id: 'fix', text: () => 'Fix it: bring CR back to 0.10 or below without clearing', test: (g, c) => broke && c.CR <= 0.1 },
        { id: 'perfect', text: () => 'Perfect logic: CR of 0.000 with no equal answers', test: (g, c) => c.n > 2 && c.CR < 0.0005 && gdone(g) === gtotal(g) && gpairs(g).every(([i, j]) => gans(g)[pk(g.items[i], g.items[j])]) },
        { id: 'tie', text: () => 'Near tie: top two items within 2 points, CR ≤ 0.10', test: (g, c, o) => (c.w[o[0]] - c.w[o[1]]) < 0.02 && c.CR <= 0.1 && gdone(g) === gtotal(g) && Object.values(gans(g)).some(x => x) }
      ];
      function checkGoals(g, c, o) {
        if (c.CR > 0.1) broke = true;
        GOALS.forEach(x => { if (x.test(g, c, o)) done[x.id] = true; });
        $('goals').innerHTML = GOALS.map(x => `<div class="goal${done[x.id] ? ' done' : ''}"><i aria-hidden="true">${done[x.id] ? '✓' : ''}</i><span>${esc(x.text(g))}${done[x.id] ? ' <span class="ok">(done)</span>' : ''}</span></div>`).join('');
      }
      function renderPresets() { $('presets').innerHTML = PRESETS.map(p => `<button type="button" data-p="${p.id}" aria-pressed="${st.preset === p.id}">${esc(p.label)}</button>`).join(''); }
      function all(rebuild) {
        $('decision').value = st.title;
        renderPresets(); if (rebuild !== false) renderBuild(); renderTabs(); renderPairs(); renderResult(); save();
      }
      const resetGoals = () => { broke = false; Object.keys(done).forEach(x => delete done[x]); };
      function selectGroup(k) {
        if (!groups().some(g => g.key === k)) return;
        cur = k; resetGoals();
        renderTabs(); renderPairs(); renderResult();
      }
      function selectResp(i) { st.ri = i; resetGoals(); renderTabs(); renderPairs(); renderResult(); save(); }

      /* ---------- events ---------- */
      $('presets').addEventListener('click', e => {
        const b = e.target.closest('button[data-p]'); if (!b) return;
        st = fresh(b.dataset.p); cur = 'goal'; resetGoals(); all();
      });
      $('decision').addEventListener('input', e => { st.title = e.target.value; renderPairs(); renderResult(); save(); });
      $('build').addEventListener('click', e => { const b = e.target.closest('button[data-act]'); if (b) act(b.dataset.act, b.dataset.c); });
      $('build').addEventListener('input', e => {
        const id = e.target.dataset.node; if (!id) return;
        const node = findNode(id); if (!node) return;
        node.name = e.target.value || 'Unnamed';
        renderTabs(); renderPairs(); renderResult(); save();
      });
      document.addEventListener('click', e => {
        const b = e.target.closest('[data-g]'); if (!b || b.closest('#deck')) return;
        selectGroup(b.dataset.g);
        if (b.closest('#gnext') || b.closest('#crall')) $('ghead').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      $('resp').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.ract === 'add') {
          if (st.resp.length >= MAXR) return;
          st.resp.push({ id: uid('r'), name: 'Respondent ' + (st.resp.length + 1), ans: {} });
          selectResp(st.resp.length - 1); $('ghead').scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (b.dataset.ract === 'combine') selectResp(-1);
        else if (b.dataset.rsel) { selectResp(st.resp.findIndex(r => r.id === b.dataset.rsel)); $('ghead').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        else if (b.dataset.rdel && st.resp.length > 1) {
          const i = st.resp.findIndex(r => r.id === b.dataset.rdel), gone = st.resp[i];
          st.resp.splice(i, 1);
          if (st.ri >= st.resp.length || st.ri === i) st.ri = Math.min(Math.max(st.ri, 0), st.resp.length - 1);
          selectResp(st.ri); msg(`Removed ${gone.name}.`);
        }
      });
      $('resp').addEventListener('change', e => {
        const t = e.target;
        if (t.id === 'drop') { st.drop = t.checked; renderTabs(); renderPairs(); renderResult(); save(); }
        else if (t.dataset.ruse) { const r = st.resp.find(x => x.id === t.dataset.ruse); if (r) { r.off = !t.checked; renderTabs(); renderPairs(); renderResult(); save(); } }
      });
      $('resp').addEventListener('input', e => {
        const id = e.target.dataset.rname; if (!id) return;
        const r = st.resp.find(x => x.id === id); if (!r) return;
        r.name = e.target.value || 'Unnamed';
        $('who').innerHTML = st.resp.map((x, i) => `<option value="${i}" ${st.ri === i ? 'selected' : ''}>${esc(x.name)}</option>`).join('') + `<option value="-1" ${combined() ? 'selected' : ''}>All respondents combined (read only)</option>`;
        $('hline').textContent = viewName(); save();
      });
      $('who').addEventListener('change', e => selectResp(+e.target.value));
      function afterAnswer(i, j, v) {
        const g = curG();
        $('p-' + i + '-' + j).classList.remove('todo');
        $('v-' + i + '-' + j).innerHTML = verdict(g, i, j);
        $('l-' + i + '-' + j).classList.toggle('win', v < 0); $('r-' + i + '-' + j).classList.toggle('win', v > 0);
        $('p-' + i + '-' + j).querySelector('.eq').setAttribute('aria-pressed', String(v === 0));
        renderTabs(); renderResult(); save();
      }
      $('pairs').addEventListener('input', e => {
        const s = e.target; if (!s.dataset.k || combined()) return;
        const v = +s.value; gans(curG())[s.dataset.k] = v;
        afterAnswer(+s.dataset.i, +s.dataset.j, v);
      });
      $('pairs').addEventListener('click', e => {
        const b = e.target.closest('button[data-eq]'); if (!b || combined()) return;
        gans(curG())[b.dataset.eq] = 0;
        $('s-' + b.dataset.i + '-' + b.dataset.j).value = 0;
        afterAnswer(+b.dataset.i, +b.dataset.j, 0);
      });
      $('reset').addEventListener('click', () => { if (combined()) return; RS().ans = {}; resetGoals(); all(false); });
      function plainVerdict(g, i, j, s = src()) {
        if (!s.has(g, i, j)) return { who: 'Not answered', text: 'not answered (counted as 1)', m: 1, todo: true };
        const x = s.a(g, i, j);
        if (near(x, 1)) return { who: 'Equal', text: 'equal (1)', m: 1 };
        const m = x >= 1 ? x : 1 / x, whole = near(m, Math.round(m)), mr = Math.round(m);
        return { who: x > 1 ? g.items[i].name : g.items[j].name, text: whole ? WORDS[mr] + ' more (' + mr + ')' : 'about ' + m.toFixed(2) + '× more (combined)', m: whole ? mr : +m.toFixed(3) };
      }
      $('copy').addEventListener('click', async () => {
        const H = hier(), t = totals();
        const lines = ['AHP result: ' + titleOr(), 'View: ' + viewName(), `Answered: ${t.A} of ${t.T} questions` + (t.complete ? '' : ' (provisional: unanswered pairs count as equal)'), '', 'Hierarchy (global weights):'];
        st.crit.forEach(c => { lines.push(`- ${c.name}: ${pct(H.global[c.id])}`); if (c.subs.length >= 2) c.subs.forEach(s => lines.push(`    - ${s.name}: ${pct(H.local[s.id])} local, ${pct(H.global[s.id])} global`)); });
        if (H.final) { lines.push('', 'Final ranking:'); st.alts.map((a, k) => [a.name, H.final[k]]).sort((a, b) => b[1] - a[1]).forEach(([n, w], r) => lines.push(`${r + 1}. ${n}: ${pct(w)}`)); }
        lines.push('', 'Consistency:'); H.gs.forEach(g => lines.push(`${g.short}: CR ${r3(H.R[g.key].CR)}`)); lines.push(`Whole hierarchy: CR ${r3(H.CRH)}`);
        try { await navigator.clipboard.writeText(lines.join('\n')); $('copied').textContent = 'Copied.'; }
        catch (err) { $('copied').textContent = 'Copy was blocked. Use Save as JSON instead.'; }
        setTimeout(() => { $('copied').textContent = ''; }, 3000);
      });

      /* ---------- saving files ---------- */
      const stamp = () => { const d = new Date(), z = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
      const fileBase = () => 'ahp-' + (titleOr().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'result') + '-' + stamp();
      function msg(t) { $('expmsg').textContent = t; clearTimeout(msg.t); msg.t = setTimeout(() => { $('expmsg').textContent = ''; }, 5000); }
      let DL = null;
      try { if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(d => { DL = d; }).catch(() => { }); } catch (e) { }
      async function saveFile(name, data, mime) {
        if (DL) {
          try { await DL.save({ filename: name, data }); msg('Saved ' + name + '.'); }
          catch (e) { msg(e && e.code === 'declined' ? 'Save cancelled.' : 'This view cannot save files. Open the page in a browser to save.'); }
          return;
        }
        try {
          const url = URL.createObjectURL(new Blob([data], { type: mime }));
          const a = document.createElement('a'); a.href = url; a.download = name;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          msg('Downloaded ' + name + '.');
        } catch (e) { msg('Your browser blocked the download.'); }
      }

      /* ---------- JSON ---------- */
      function groupResult(g, c, s) {
        const nm = g.items.map(x => x.name), obj = ws => Object.fromEntries(ws);
        return {
          group: g.title, with_respect_to: g.wrt, items: nm, answered: gdone(g, s), questions: gtotal(g),
          matrix: c.A.map(r => r.map(x => +x.toFixed(6))), row_product: c.prod.map(x => +x.toPrecision(6)), nth_root: c.root.map(x => +x.toFixed(6)), weights: obj(nm.map((n, i) => [n, +c.w[i].toFixed(4)])),
          Aw: c.Aw.map(x => +x.toFixed(6)), Aw_over_w: c.ratio.map(x => +x.toFixed(6)), lambda_max: +c.lam.toFixed(4), CI: +c.CI.toFixed(4), RI: RI[c.n], CR: +c.CR.toFixed(4), consistent: c.CR <= 0.1
        };
      }
      function resultBlock(H) {
        const t = totals(H.s), obj = ws => Object.fromEntries(ws);
        return {
          provisional: !t.complete, answered: t.A, questions: t.T,
          hierarchy: st.crit.map(c => ({ criterion: c.name, weight: +H.global[c.id].toFixed(4), sub_criteria: c.subs.length >= 2 ? c.subs.map(s => ({ name: s.name, local: +H.local[s.id].toFixed(4), global: +H.global[s.id].toFixed(4) })) : [] })),
          leaf_global_weights: obj(H.L.map(l => [l.path, +l.g.toFixed(4)])),
          final_ranking: H.final ? st.alts.map((a, k) => ({ alternative: a.name, score: +H.final[k].toFixed(4) })).sort((a, b) => b.score - a.score) : null,
          hierarchy_CR: +H.CRH.toFixed(4), worst_group_CR: +H.worstCR.toFixed(4),
          groups: H.gs.map(g => groupResult(g, H.R[g.key], H.s))
        };
      }
      function snapshot() {
        const agg = srcAgg();
        return {
          app: 'ahp-playground', format: 3, exported: new Date().toISOString(),
          decision: st.title, preset: st.preset, criteria: st.crit, alternatives: st.alts,
          respondents: st.resp.map(r => ({ id: r.id, name: r.name, included: !r.off, answers: r.ans })),
          leave_out_inconsistent: st.drop,
          answers_note: 'respondents[].answers[group][idA|idB] is the slider position: 0 = equal; negative = left item wins with 1 - value; positive = right item wins with 1 + value. Groups: goal = criteria, c:<id> = sub-criteria of a criterion, l:<id> = alternatives on a lowest-level criterion. A missing pair is unanswered.',
          combined: { method: 'Geometric mean of individual judgments (AIJ), pair by pair, over included respondents', respondents_included: agg.inc.map(r => r.name), results: resultBlock(hier(agg)) },
          per_respondent: st.resp.map(r => ({ name: r.name, results: resultBlock(hier(srcResp(r))) }))
        };
      }
      $('ex-json').addEventListener('click', () => saveFile(fileBase() + '.json', JSON.stringify(snapshot(), null, 2), 'application/json'));
      $('im-json').addEventListener('click', () => $('im-file').click());
      const okId = x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(x);
      const okName = (x, d) => String(x == null ? '' : x).slice(0, 24) || d;
      const cleanPairs = o => { const a = {}; Object.entries(o && typeof o === 'object' ? o : {}).forEach(([gk, pairs]) => { if (!pairs || typeof pairs !== 'object') return; a[gk] = Object.fromEntries(Object.entries(pairs).map(([k, x]) => [k, Math.max(-8, Math.min(8, Math.round(Number(x) || 0)))])); }); return a; };
      function parseJSON(d) {
        if (Array.isArray(d.criteria)) {
          if (d.criteria.length < 2 || d.criteria.length > MAXN) throw new Error('needs 2 to 7 criteria');
          const ids = new Set(), use = id => { if (!okId(id) || ids.has(id)) throw new Error('bad item id'); ids.add(id); return id; };
          const crit = d.criteria.map((c, i) => {
            const subs = Array.isArray(c.subs) ? c.subs : [];
            if (subs.length === 1 || subs.length > MAXN) throw new Error('sub-criteria must be 0 or 2 to 7');
            return { id: use(c.id), name: okName(c.name, 'Criterion ' + (i + 1)), subs: subs.map((s, j) => ({ id: use(s.id), name: okName(s.name, 'Sub ' + (j + 1)) })) };
          });
          const altsIn = Array.isArray(d.alternatives) ? d.alternatives : [];
          if (altsIn.length === 1 || altsIn.length > MAXN) throw new Error('alternatives must be 0 or 2 to 7');
          const alts = altsIn.map((a, k) => ({ id: use(a.id), name: okName(a.name, 'Alternative ' + LET[k]) }));
          let resp;
          if (Array.isArray(d.respondents) && d.respondents.length) {
            resp = d.respondents.slice(0, MAXR).map((r, i) => ({ id: okId(r.id) && !ids.has(r.id) ? r.id : 'r' + (i + 1), name: String(r.name || 'Respondent ' + (i + 1)).slice(0, 40), ans: cleanPairs(r.answers), off: r.included === false }));
            const seen = new Set(); resp.forEach((r, i) => { if (seen.has(r.id)) r.id = 'rx' + i; seen.add(r.id); });
          } else resp = [{ id: 'r1', name: 'Respondent 1', ans: cleanPairs(d.answers) }];
          return { crit, alts, resp, ri: resp.length > 1 ? -1 : 0, drop: !!d.leave_out_inconsistent };
        }
        const names = d.items || d.names;
        if (!Array.isArray(names) || names.length < 2 || names.length > MAXN) throw new Error('not a Playground file');
        return fromFlat(names, d.answers || d.v || {}, d.answers || d.a || d.v);
      }

      /* ---------- survey CSV: template, export and import ---------- */
      function csvCell(x) { x = String(x == null ? '' : x); return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }
      function surveyCSV() {
        const gs = groups(), cols = [];
        gs.forEach((g, k) => gpairs(g).forEach(([i, j]) => cols.push({ g, i, j, head: `[${g.key} ${pk(g.items[i], g.items[j])}] G${k + 1} ${g.short}: ${g.items[i].name} vs ${g.items[j].name}` })));
        const rows = [['Respondent', ...cols.map(c => c.head)],
        ['# How to fill: one row per respondent. In each question column enter 1 to 9 if the LEFT item matters more, 1/2 to 1/9 if the RIGHT item matters more, 1 if equal. Leave blank if not answered. Rows starting with # are ignored. Do not change the [codes] in the header.', ...cols.map(() => '')]];
        st.resp.forEach(r => rows.push([r.name, ...cols.map(c => { const k = pk(c.g.items[c.i], c.g.items[c.j]); return has(r.ans[c.g.key], k) ? frac(val(r.ans[c.g.key][k])) : ''; })]));
        return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
      }
      function parseCSV(text) {
        const rows = [], n = text.length; let row = [], cell = '', q = false;
        for (let i = 0; i < n; i++) {
          const ch = text[i];
          if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
          else if (ch === '"') q = true;
          else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cell); cell = ''; }
          else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
          else cell += ch;
        }
        if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
        return rows.filter(r => r.some(c => c.trim() !== ''));
      }
      function toSlider(raw) {
        const str = String(raw == null ? '' : raw).trim();
        if (!str) return undefined;
        // Google Forms exports: "◀ 5", "◀ 5 — Speed (strongly more)", "5 ▶", "1 (Equal)", "1 — Equal"
        let m = str.match(/^[◀◄←<]\s*([1-9])(?:\b|[^\d./])/);
        if (m) return (1 - +m[1]) || 0;
        m = str.match(/^([1-9])\s*[▶►→>]/);
        if (m) return +m[1] - 1;
        if (/^(?:1(?:\s*[(\-—–]|\s+equal\b)|equal\b)/i.test(str)) return 0;
        m = str.match(/^(?:left|l)\s*([1-9])\b/i) || str.match(/^([1-9])\s*\(\s*left\s*\)/i);
        if (m) return (1 - +m[1]) || 0;
        m = str.match(/^(?:right|r)\s*([1-9])\b/i) || str.match(/^([1-9])\s*\(\s*right\s*\)/i);
        if (m) return +m[1] - 1;
        const bracket = str.match(/\[(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)\]/);
        const s = (bracket ? bracket[1] : str).replace(/\s/g, '');
        let x;
        m = s.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
        if (m) x = +m[1] / +m[2]; else if (/^\d+(\.\d+)?$/.test(s)) x = +s; else return NaN;
        if (!(x > 0)) return NaN;
        const k = Math.max(1, Math.min(9, Math.round(x >= 1 ? x : 1 / x)));      // snap to the 1–9 scale
        return x >= 1 ? ((1 - k) || 0) : (k - 1);
      }
      function importCSV(text) {
        const rows = parseCSV(text.replace(/^\uFEFF/, ''));
        if (rows.length < 2) throw new Error('no rows');
        const head = rows[0], gs = groups(), byKey = {};
        gs.forEach(g => gpairs(g).forEach(([i, j]) => { byKey[g.key + ' ' + pk(g.items[i], g.items[j])] = g.key; }));
        const map = head.map(h => {
          const tags = [...String(h).matchAll(/\[([^\[\]\s]+)\s+([^\[\]\s]+)\]/g)];
          for (const m of tags) { const k = m[1] + ' ' + m[2]; if (byKey[k]) return { g: m[1], p: m[2] }; }
          return tags.some(m => m[2].includes('|')) ? 'x' : null;
        });
        const unknown = map.filter(x => x === 'x').length, known = map.filter(x => x && x !== 'x').length;
        if (!known) throw new Error('the columns do not match this hierarchy; build the same hierarchy first, or start from the Survey CSV');
        const isTs = h => /^(timestamp|時間戳記|时间戳記|时间戳)$/i.test(String(h || '').trim());
        let nameCol = head.findIndex((h, ci) => !map[ci] && !isTs(h) && /respondent|name|code|participant|judge|姓名|名稱|代號|編號/i.test(String(h || '')));
        if (nameCol < 0) nameCol = head.findIndex((h, ci) => !map[ci] && !isTs(h) && /email|e-mail|信箱/i.test(String(h || '')));
        if (nameCol < 0 && !map[0] && !isTs(head[0])) nameCol = 0;
        let bad = 0;
        const resp = rows.slice(1).filter(r => !String(r[0] || '').trim().startsWith('#')).slice(0, MAXR).map((r, i) => {
          const ans = {};
          map.forEach((c, ci) => { if (!c || c === 'x') return; const v = toSlider(r[ci] || ''); if (v === undefined) return; if (Number.isNaN(v)) { bad++; return; } (ans[c.g] = ans[c.g] || {})[c.p] = v; });
          const rawName = nameCol >= 0 ? String(r[nameCol] || '').trim() : '';
          return { id: 'r' + (i + 1), name: rawName.slice(0, 40) || 'Respondent ' + (i + 1), ans };
        });
        if (!resp.length) throw new Error('no respondent rows');
        return { resp, bad, unknown };
      }
      $('ex-csv').addEventListener('click', () => saveFile(fileBase() + '-survey.csv', surveyCSV(), 'text/csv'));
      $('im-file').addEventListener('change', async e => {
        const f = e.target.files && e.target.files[0]; e.target.value = '';
        if (!f) return;
        try {
          const text = await f.text();
          if (/\.csv$/i.test(f.name) || !/^\s*[\[{]/.test(text)) {
            const r = importCSV(text);
            st.resp = r.resp; st.ri = r.resp.length > 1 ? -1 : 0; st.preset = 'own';
            cleanAns(); resetGoals(); all();
            msg(`Opened ${f.name}: ${r.resp.length} respondent${r.resp.length === 1 ? '' : 's'}.` + (r.bad ? ` ${r.bad} cell${r.bad === 1 ? ' was' : 's were'} unreadable and left blank.` : '') + (r.unknown ? ` ${r.unknown} column${r.unknown === 1 ? ' did' : 's did'} not match and ${r.unknown === 1 ? 'was' : 'were'} skipped.` : ''));
          } else {
            const d = JSON.parse(text), next = parseJSON(d);
            st = Object.assign({ preset: PRESETS.some(p => p.id === d.preset) ? d.preset : 'own', title: String(d.decision || d.title || 'My decision').slice(0, 80) }, next);
            cleanAns(); cur = 'goal'; resetGoals(); all();
            msg(`Opened ${f.name}: ${st.resp.length} respondent${st.resp.length === 1 ? '' : 's'}.`);
          }
        } catch (err) { msg('Could not open that file (' + err.message + ').'); }
      });

      /* ---------- Excel: a real .xlsx built in the page ---------- */
      const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
      function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
      function zip(files) {
        const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
        const u16 = x => [x & 255, (x >>> 8) & 255], u32 = x => [x & 255, (x >>> 8) & 255, (x >>> 16) & 255, (x >>> 24) & 255];
        files.forEach(f => {
          const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
          const common = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)];
          const loc = new Uint8Array([...u32(0x04034b50), ...common]);
          parts.push(loc, name, data);
          cen.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), name);
          off += loc.length + name.length + data.length;
        });
        const cenLen = cen.reduce((a, b) => a + b.length, 0);
        const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cenLen), ...u32(off), ...u16(0)]);
        const list = [...parts, ...cen, end], out = new Uint8Array(list.reduce((a, b) => a + b.length, 0)); let p = 0;
        list.forEach(b => { out.set(b, p); p += b.length; });
        return out;
      }
      const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
      const colL = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
      // cell: string | number | {v, s, f}; styles 1 bold, 2 percent, 3 0.000, 4 big bold title
      function sheet(rows, widths) {
        const body = rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((c, ci) => {
          if (c === null || c === undefined || c === '') return '';
          const ref = colL(ci) + (ri + 1), o = typeof c === 'object' ? c : { v: c };
          const s = o.s ? ` s="${o.s}"` : '';
          if (o.f) return `<c r="${ref}"${s}><f>${xe(o.f)}</f>${typeof o.v === 'number' ? `<v>${o.v}</v>` : ''}</c>`;
          if (typeof o.v === 'number') return `<c r="${ref}"${s}><v>${o.v}</v></c>`;
          return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(o.v)}</t></is></c>`;
        }).join('') + '</row>').join('');
        const cols = widths ? '<cols>' + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>' : '';
        return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${body}</sheetData></worksheet>`;
      }

      function groupSheet(g, c, s) {
        const n = c.n, N = g.items.map(x => x.name), B = x => ({ v: x, s: 1 }), r0 = 5, last = colL(n), gcol = colL(n + 1);
        const rows = [[{ v: g.title, s: 4 }], ['With respect to', g.wrt], ['View', viewName()], ['Answered', `${gdone(g, s)} of ${gtotal(g)}`], [B('Row vs column'), ...N.map(B), B('Geometric mean'), B('Local weight')]];
        for (let i = 0; i < n; i++) {
          const r = r0 + 1 + i, row = [B(N[i])];
          for (let j = 0; j < n; j++) {
            if (i === j) row.push({ v: 1, s: 3 });
            else if (i < j) row.push({ v: +c.A[i][j].toFixed(6), s: 3 });
            else row.push({ f: `1/${colL(i + 1)}${r0 + 1 + j}`, v: +c.A[i][j].toFixed(6), s: 3 });
          }
          row.push({ f: `GEOMEAN(B${r}:${last}${r})`, v: +c.root[i].toFixed(6), s: 3 });
          row.push({ f: `${gcol}${r}/SUM($${gcol}$${r0 + 1}:$${gcol}$${r0 + n})`, v: +c.w[i].toFixed(6), s: 2 });
          rows.push(row);
        }
        rows.push([s.kind === 'agg' ? 'Cells above the diagonal are geometric means of the included respondents’ answers; cells below are 1 ÷ the mirror cell.' : 'Cells above the diagonal are the answers; cells below are 1 ÷ the mirror cell. Edit an answer and the weights update.'], []);
        rows.push([B('Item'), B('Row product'), B(`${n}-th root`), B('Weight'), B('(A·w)ᵢ'), B('(A·w)ᵢ ÷ wᵢ')]);
        N.forEach((nm, i) => rows.push([nm, { v: +c.prod[i].toPrecision(8) }, { v: +c.root[i].toFixed(6), s: 3 }, { v: +c.w[i].toFixed(6), s: 2 }, { v: +c.Aw[i].toFixed(6), s: 3 }, { v: +c.ratio[i].toFixed(6), s: 3 }]));
        rows.push([], ['λmax = average of (A·w)ᵢ ÷ wᵢ', { v: +c.lam.toFixed(6), s: 3 }], ['CI = (λmax − n) ÷ (n − 1)', { v: +c.CI.toFixed(6), s: 3 }], [`RI for n = ${n}`, RI[n]], ['CR = CI ÷ RI', { v: +c.CR.toFixed(6), s: 3 }], ['Verdict', n < 3 ? 'Always consistent (n = 2)' : c.CR <= 0.1 ? 'Consistent (CR ≤ 0.10)' : 'Too inconsistent (CR > 0.10)']);
        return sheet(rows, [30, ...N.map(() => 13), 16, 13]);
      }
      function buildXlsx() {
        const H = hier(), t = totals(H.s), B = x => ({ v: x, s: 1 }), many = st.resp.length > 1;
        const sum = [[{ v: 'AHP result', s: 4 }], ['Goal', titleOr()], ['View', viewName()], ['Exported', stamp()], ['Questions answered', `${t.A} of ${t.T}`], ['Status', t.complete ? 'Complete' : 'Provisional: unanswered pairs count as equal (1)']];
        if (combined()) sum.push(['Method', 'Geometric mean of individual judgments (AIJ), pair by pair'], ['Included respondents', H.s.inc.map(r => r.name).join(', ')]);
        sum.push([], [B('Criterion'), B('Weight'), B('Sub-criterion'), B('Local weight'), B('Global weight')]);
        st.crit.forEach(c => {
          if (c.subs.length >= 2) c.subs.forEach((s, j) => sum.push([j ? '' : c.name, j ? '' : { v: +H.global[c.id].toFixed(6), s: 2 }, s.name, { v: +H.local[s.id].toFixed(6), s: 2 }, { v: +H.global[s.id].toFixed(6), s: 2 }]));
          else sum.push([c.name, { v: +H.global[c.id].toFixed(6), s: 2 }, '(none)', '', { v: +H.global[c.id].toFixed(6), s: 2 }]);
        });
        sum.push(['Global weight = criterion weight × local weight of the sub-criterion.'], []);
        if (H.final) {
          sum.push([B('Rank'), B('Alternative'), B('Score')]);
          st.alts.map((a, k) => [a.name, H.final[k]]).sort((a, b) => b[1] - a[1]).forEach(([n, w], r) => sum.push([r + 1, n, { v: +w.toFixed(6), s: 2 }]));
          sum.push(['Score = Σ over lowest-level criteria of global weight × local weight of the alternative. See the Synthesis sheet.'], []);
        }
        sum.push([B('Group'), B('Answered'), B('CR'), B('Verdict')]);
        H.gs.forEach(g => { const c = H.R[g.key]; sum.push([g.title, `${gdone(g, H.s)} of ${gtotal(g)}`, { v: +c.CR.toFixed(6), s: 3 }, c.n < 3 ? 'n = 2, always consistent' : c.CR <= 0.1 ? 'Consistent' : 'Too inconsistent']); });
        sum.push(['Whole hierarchy', `${t.A} of ${t.T}`, { v: +H.CRH.toFixed(6), s: 3 }, H.CRH <= 0.1 ? 'Consistent' : 'Too inconsistent'], ['Whole-hierarchy CR = Σ(weight × CI) ÷ Σ(weight × RI).']);
        const sheets = [['Summary', sheet(sum, [40, 14, 24, 14, 14])]];
        if (H.final) {
          const L = H.L, lastC = colL(L.length), syn = [[B('Lowest-level criterion'), ...L.map(l => B(l.path)), B('Score')], [B('Global weight'), ...L.map(l => ({ v: +l.g.toFixed(6), s: 2 }))]];
          st.alts.forEach((a, k) => { const r = syn.length + 1; syn.push([B(a.name), ...L.map(l => ({ v: +H.R['l:' + l.id].w[k].toFixed(6), s: 2 })), { f: `SUMPRODUCT($B$2:$${lastC}$2,B${r}:${lastC}${r})`, v: +H.final[k].toFixed(6), s: 2 }]); });
          syn.push([], ['Each cell is the alternative’s local weight on that criterion. Score = SUMPRODUCT of the global-weight row and the alternative’s row.']);
          sheets.push(['Synthesis', sheet(syn, [26, ...L.map(() => 18), 12])]);
        }
        // Respondents: one row each with answered count, worst CR, hierarchy CR, and weights
        const leafCols = H.final ? st.alts.map(a => a.name) : H.L.map(l => l.path);
        const rs = [[B('Respondent'), B('Included'), B('Answered'), B('Worst group CR'), B('Whole-hierarchy CR'), ...leafCols.map(B)]];
        const inc = new Set(included().map(r => r.id));
        st.resp.forEach(r => { const h = hier(srcResp(r)), tt = totals(h.s), w = h.final || h.L.map(l => l.g); rs.push([r.name, inc.has(r.id) ? 'Yes' : 'No', `${tt.A} of ${tt.T}`, { v: +h.worstCR.toFixed(6), s: 3 }, { v: +h.CRH.toFixed(6), s: 3 }, ...w.map(x => ({ v: +x.toFixed(6), s: 2 }))]); });
        const ha = hier(srcAgg()), wa = ha.final || ha.L.map(l => l.g);
        rs.push([], [B('Combined (AIJ)'), `${included().length} of ${st.resp.length}`, '', { v: +ha.worstCR.toFixed(6), s: 3 }, { v: +ha.CRH.toFixed(6), s: 3 }, ...wa.map(x => ({ v: +x.toFixed(6), s: 2 }))]);
        rs.push([], [H.final ? 'Weight columns are final scores of the alternatives.' : 'Weight columns are global weights of the lowest-level criteria.']);
        sheets.push(['Respondents', sheet(rs, [24, 10, 12, 15, 18, ...leafCols.map(() => 16)])]);
        // Answers: every pair, one column per respondent (numeric matrix entry), then the geometric mean as a formula
        const R = st.resp, firstC = colL(4), lastR = colL(3 + R.length);
        const ans = [[B('#'), B('Group'), B('Left item'), B('Right item'), ...R.map(r => B(r.name)), B('Geometric mean'), B('Read as')]];
        let q = 0;
        H.gs.forEach(g => gpairs(g).forEach(([i, j]) => {
          const k = pk(g.items[i], g.items[j]), row = ans.length + 1;
          const vals = R.map(r => has(r.ans[g.key], k) ? { v: +val(r.ans[g.key][k]).toFixed(6), s: 3 } : '');
          const gm = srcAgg().a(g, i, j), any = R.some(r => has(r.ans[g.key], k));
          ans.push([++q, g.short, g.items[i].name, g.items[j].name, ...vals, any ? { f: `GEOMEAN(${firstC}${row}:${lastR}${row})`, v: +gm.toFixed(6), s: 3 } : '', any ? (near(gm, 1) ? 'Equal' : gm >= 1 ? `${g.items[i].name} ${gm.toFixed(2)}×` : `${g.items[j].name} ${(1 / gm).toFixed(2)}×`) : 'Not answered']);
        }));
        ans.push([], ['Each respondent cell is the matrix entry: above 1 = left item matters more; below 1 = right item. Blank = not answered. The geometric mean formula covers all respondents; the Combined view in the Playground can also leave some out.']);
        sheets.push(['Answers', sheet(ans, [5, 24, 18, 18, ...R.map(() => 13), 15, 22])]);
        const used = new Set(sheets.map(s => s[0]));
        H.gs.forEach((g, k) => {
          let nm = (`G${k + 1} ` + g.short).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31);
          while (used.has(nm)) nm = nm.slice(0, 28) + '~' + k;
          used.add(nm); sheets.push([nm, groupSheet(g, H.R[g.key], H.s)]);
        });
        const files = [
          { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
          { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
          { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xe(s[0])}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr fullCalcOnLoad="1"/></workbook>` },
          { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
          { name: 'xl/styles.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.000"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/><xf numFmtId="10" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" xfId="0" applyNumberFormat="1"/><xf fontId="2" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
          ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: s[1] }))
        ];
        return zip(files);
      }
      $('ex-xlsx').addEventListener('click', () => saveFile(fileBase() + '.xlsx', buildXlsx(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));

      /* ---------- PDF: report and blank questionnaire, drawn on A4 canvases ---------- */
      const W = 1240, PH = 1754, L = 96, RR = W - 96, BOT = PH - 120;
      // site palette: ink, secondary text, borders, warm tint, amber accent, warning red, green
      const INK = '#2B2B2B', GREY = '#555555', HAIR = '#DDDBD9', TINT = '#F4F2F1', ACC = '#E39D2D', ACC_INK = '#94600F', ACC_SOFT = '#FBF0DE', BRICK = '#B3261E', OK = '#2E7D32';
      const F = (w, s) => `${w} ${s}px 'Inter', 'Poppins', 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', Arial, sans-serif`;
      function pager(runHead) {
        const P = { pages: [], g: null, y: 0 };
        P.fit = (s, max) => { s = String(s); const g = P.g; if (g.measureText(s).width <= max) return s; while (s.length > 1 && g.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; };
        P.txt = (s, x, yy, font, col, align, max) => { const g = P.g; g.font = font; g.fillStyle = col || INK; g.textAlign = align || 'left'; g.fillText(max ? P.fit(s, max) : s, x, yy); };
        P.line = (x1, y1, x2, y2, col, w) => { const g = P.g; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
        P.newPage = () => {
          const cv = document.createElement('canvas'); cv.width = W; cv.height = PH; P.pages.push(cv); P.g = cv.getContext('2d'); P.g.fillStyle = '#fff'; P.g.fillRect(0, 0, W, PH);
          if (P.pages.length > 1) { P.y = 100; P.txt(runHead, L, P.y, F(700, 24), INK, 'left', RR - L - 200); P.txt(stamp(), RR, P.y, F(400, 18), GREY, 'right'); P.y += 16; P.line(L, P.y, RR, P.y, ACC, 2); P.y += 30; }
        };
        P.ensure = h => { if (P.y + h > BOT) P.newPage(); };
        P.head = s => { P.ensure(90); P.y += 50; P.txt(s, L, P.y, F(800, 28), INK, 'left', RR - L); P.y += 16; P.line(L, P.y, RR, P.y, INK, 1.5); P.y += 10; };
        P.footer = note => P.pages.forEach((cv, i) => { P.g = cv.getContext('2d'); P.txt(note, L, PH - 70, F(400, 16), GREY, 'left', RR - L - 140); P.txt(`Page ${i + 1} of ${P.pages.length}`, RR, PH - 70, F(400, 16), GREY, 'right'); });
        P.title = (big, sub) => {
          P.newPage(); P.y = 110; P.txt('AHP Playground · Speculative Design · Yuan Ze University', L, P.y, F(400, 20), GREY); P.txt(stamp(), RR, P.y, F(400, 20), GREY, 'right');
          P.y += 62; P.g.font = F(800, 44); P.txt(big, L, P.y, F(800, P.g.measureText(big).width > RR - L ? 32 : 44), INK, 'left', RR - L);
          if (sub) { P.y += 36; P.txt(sub, L, P.y, F(400, 21), GREY, 'left', RR - L); }
          P.y += 26; P.line(L, P.y, RR, P.y, ACC, 4);
        };
        return P;
      }
      async function drawReport() {
        try { await document.fonts.ready; } catch (e) { }
        const HR = hier(), t = totals(HR.s), P = pager(titleOr());
        const bars = (names, w) => {
          const order = w.map((x, i) => i).sort((a, b) => w[b] - w[a]), max = Math.max(w[order[0]], 0.001), bx = L + 330, bw = RR - 120 - bx;
          order.forEach((i, r) => {
            P.ensure(48); P.txt(names[i], L, P.y + 30, F(600, 22), INK, 'left', 320);
            P.g.fillStyle = TINT; P.g.fillRect(bx, P.y + 10, bw, 28); P.g.fillStyle = r === 0 ? ACC : INK; P.g.fillRect(bx, P.y + 10, bw * w[i] / max, 28);
            P.txt(pct(w[i]), RR, P.y + 32, F(800, 22), INK, 'right'); P.y += 46;
          });
        };
        P.title(titleOr(), (combined() ? 'Combined: geometric mean of judgments (AIJ) over ' + HR.s.inc.length + ' of ' + st.resp.length + ' respondents' : 'Respondent: ' + RS().name));
        if (!t.complete) { P.y += 22; P.g.fillStyle = ACC_SOFT; P.g.fillRect(L, P.y, RR - L, 52); P.txt(`Provisional: ${t.T - t.A} of ${t.T} questions unanswered (counted as equal). Answer all before using these weights.`, L + 16, P.y + 34, F(700, 20), ACC_INK, 'left', RR - L - 32); P.y += 52; }
        else { P.y += 40; P.txt(`Complete: all ${t.T} pairwise questions in ${HR.gs.length} group${HR.gs.length === 1 ? '' : 's'} answered.`, L, P.y, F(600, 20), OK); }
        if (HR.final) { P.head('Final ranking of the alternatives'); bars(st.alts.map(a => a.name), HR.final); }
        P.head('Hierarchy weights');
        const cx = [L, L + 330, L + 470, L + 800, RR];
        P.y += 30;['Criterion', 'Weight', 'Sub-criterion', 'Local', 'Global'].forEach((s, k) => P.txt(s, cx[k] + (k === 1 || k === 3 ? 100 : 0), P.y, F(600, 18), GREY, k === 4 || k === 1 || k === 3 ? 'right' : 'left'));
        P.line(L, P.y + 12, RR, P.y + 12, INK, 1);
        st.crit.forEach(c => {
          (c.subs.length >= 2 ? c.subs : [null]).forEach((s, j) => {
            P.ensure(40); P.y += 36;
            if (!j) { P.txt(c.name, L, P.y, F(700, 20), INK, 'left', 300); P.txt(pct(HR.global[c.id]), cx[1] + 100, P.y, F(700, 20), INK, 'right'); }
            if (s) { P.txt(s.name, cx[2], P.y, F(400, 20), INK, 'left', 300); P.txt(pct(HR.local[s.id]), cx[3] + 100, P.y, F(400, 20), GREY, 'right'); P.txt(pct(HR.global[s.id]), RR, P.y, F(800, 20), INK, 'right'); }
            else { P.txt('—', cx[2], P.y, F(400, 20), GREY); P.txt(pct(HR.global[c.id]), RR, P.y, F(800, 20), INK, 'right'); }
            P.line(L, P.y + 12, RR, P.y + 12, HAIR, 1);
          });
        });
        P.y += 32; P.txt('Global weight = criterion weight × local weight of the sub-criterion.', L, P.y, F(400, 17), GREY);
        if (!HR.final) { P.head('Global weights of the lowest-level criteria'); bars(HR.L.map(l => l.path), HR.L.map(l => l.g)); }
        P.head('Consistency');
        HR.gs.forEach(gr => { const c = HR.R[gr.key]; P.ensure(40); P.y += 36; P.txt(gr.title, L, P.y, F(400, 20), INK, 'left', 640); P.txt(`${gdone(gr, HR.s)}/${gtotal(gr)} answered`, L + 860, P.y, F(400, 19), GREY, 'right'); P.txt(c.n < 3 ? '0.000 (n = 2)' : r3(c.CR), RR, P.y, F(800, 20), c.CR <= 0.1 ? OK : BRICK, 'right'); P.line(L, P.y + 12, RR, P.y + 12, HAIR, 1); });
        P.ensure(44); P.y += 40; P.txt('Whole hierarchy: Σ(weight × CI) ÷ Σ(weight × RI)', L, P.y, F(700, 20), INK); P.txt(r3(HR.CRH), RR, P.y, F(800, 22), HR.CRH <= 0.1 ? OK : BRICK, 'right');
        if (st.resp.length > 1) {
          P.head(`Respondents (${st.resp.length})`);
          const inc = new Set(included().map(r => r.id));
          P.y += 30;['Respondent', 'Used', 'Answered', 'Worst CR', 'Top result'].forEach((s, k) => P.txt(s, [L, L + 380, L + 520, L + 660, L + 700][k], P.y, F(600, 18), GREY, k === 2 || k === 3 ? 'right' : 'left'));
          P.line(L, P.y + 12, RR, P.y + 12, INK, 1);
          st.resp.forEach(r => {
            const h = hier(srcResp(r)), tt = totals(h.s), top = topOf(h);
            P.ensure(40); P.y += 34;
            P.txt(r.name, L, P.y, F(600, 19), INK, 'left', 360); P.txt(inc.has(r.id) ? 'Yes' : 'No', L + 380, P.y, F(400, 19), inc.has(r.id) ? INK : BRICK);
            P.txt(`${tt.A}/${tt.T}`, L + 520, P.y, F(400, 19), INK, 'right'); P.txt(r3(h.worstCR), L + 660, P.y, F(800, 19), h.worstCR <= 0.1 ? OK : BRICK, 'right');
            P.txt(tt.A ? `${top.name} ${pct(top.value)}` : 'No answers', L + 700, P.y, F(400, 19), INK, 'left', RR - L - 700);
            P.line(L, P.y + 11, RR, P.y + 11, HAIR, 1);
          });
        }
        HR.gs.forEach((gr, k) => {
          const c = HR.R[gr.key], n = c.n, N = gr.items.map(x => x.name), ps = gpairs(gr);
          const need = 150 + (n + 1) * 44 + ps.length * 32 + 120;
          if (P.y + Math.min(need, 900) > BOT) P.newPage();
          P.head(`Group ${k + 1}: ${gr.title}`);
          P.y += 24; P.txt(`With respect to ${gr.wrt} · ${gdone(gr, HR.s)} of ${gtotal(gr)} answered`, L, P.y, F(400, 18), GREY, 'left', RR - L); P.y += 16;
          const cw = Math.min(150, (RR - L - 330) / n), ch = 40, mx0 = L + 190, g = () => P.g;
          N.forEach((nm, j) => P.txt(nm, mx0 + cw * j + cw / 2, P.y + 26, F(700, 16), INK, 'center', cw - 6));
          P.txt('Weight', RR, P.y + 26, F(700, 16), GREY, 'right');
          P.y += 38;
          for (let i = 0; i < n; i++) {
            P.txt(N[i], mx0 - 12, P.y + 26, F(700, 17), INK, 'right', 176);
            for (let j = 0; j < n; j++) {
              const x = mx0 + cw * j, y = P.y;
              g().fillStyle = i === j ? TINT : '#fff'; g().fillRect(x, y, cw, ch);
              if (i > j) { g().save(); g().beginPath(); g().rect(x, y, cw, ch); g().clip(); g().strokeStyle = '#EDEBE8'; g().lineWidth = 6; for (let q = -ch; q < cw; q += 14) { g().beginPath(); g().moveTo(x + q, y + ch); g().lineTo(x + q + ch, y); g().stroke(); } g().restore(); }
              g().strokeStyle = HAIR; g().lineWidth = 1; g().strokeRect(x + .5, y + .5, cw, ch);
              const todo = i !== j && !HR.s.has(gr, Math.min(i, j), Math.max(i, j));
              P.txt(fm(c.A[i][j]) + (todo ? '?' : ''), x + cw / 2, y + 26, F(i < j ? 800 : 400, 18), todo ? BRICK : i < j ? INK : GREY, 'center');
            }
            P.txt(pct(c.w[i]), RR, P.y + 26, F(800, 18), INK, 'right');
            P.y += ch;
          }
          P.y += 20; P.txt('Bold: answers · Hatched: 1 ÷ mirror · Grey: always 1 · ? = unanswered, counted as 1', mx0, P.y, F(400, 15), GREY);
          ps.forEach(([i, j], q) => {
            const p = plainVerdict(gr, i, j, HR.s); P.ensure(34); P.y += 32;
            P.txt(`${q + 1}.  ${N[i]} vs ${N[j]}`, L, P.y, F(400, 18), INK, 'left', 520);
            P.txt(p.todo ? 'Not answered (counted as 1)' : p.who === 'Equal' ? 'Equal (1)' : `${p.who}: ${p.text}`, RR, P.y, F(700, 18), p.todo ? BRICK : INK, 'right', 560);
            P.line(L, P.y + 11, RR, P.y + 11, HAIR, 1);
          });
          P.ensure(40); P.y += 36;
          P.txt(`λmax ${r3(c.lam)} · CI ${r3(c.CI)} · RI ${RI[n].toFixed(2)} · CR ${r3(c.CR)} → ${n < 3 ? 'always consistent (n = 2)' : c.CR <= 0.1 ? 'accept (≤ 0.10)' : 'revise (> 0.10)'}`, L, P.y, F(600, 18), n < 3 || c.CR <= 0.1 ? OK : BRICK, 'left', RR - L);
        });
        P.footer('Local weights: geometric mean of each row, normalized. Global weight = parent weight × local weight. Accept CR ≤ 0.10.');
        return P.pages;
      }
      async function drawQuestionnaire() {
        try { await document.fonts.ready; } catch (e) { }
        const P = pager(titleOr() + ' · questionnaire'), gs = groups();
        P.title(titleOr(), 'AHP questionnaire · ' + gs.reduce((s, g) => s + gtotal(g), 0) + ' questions in ' + gs.length + ' group' + (gs.length === 1 ? '' : 's'));
        P.y += 50; P.txt('Name or code: ______________________________        Date: ______________', L, P.y, F(400, 21), INK);
        P.y += 46;
        ['For each pair, circle one number. Circle on the LEFT side if the left item matters more,', 'on the RIGHT side if the right item matters more, and 1 if they matter equally.',
          '1 = equal · 3 = moderately more · 5 = strongly more · 7 = very strongly more · 9 = extremely more · 2, 4, 6, 8 = in between.',
          'Try to stay consistent: if A beats B and B beats C, A should beat C by at least as much.'].forEach(s => { P.txt(s, L, P.y, F(400, 19), GREY, 'left', RR - L); P.y += 30; });
        const nums = [9, 8, 7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6, 7, 8, 9], nx0 = L + 250, nx1 = RR - 250, step = (nx1 - nx0) / 16;
        let q = 0;
        gs.forEach((g, k) => {
          P.ensure(160); P.head(`Group ${k + 1}: ${g.title}`);
          P.y += 24; P.txt('With respect to ' + g.wrt, L, P.y, F(400, 18), GREY, 'left', RR - L); P.y += 8;
          gpairs(g).forEach(([i, j]) => {
            P.ensure(70); P.y += 58; q++;
            P.txt(`${q}.`, L, P.y, F(400, 17), GREY);
            P.txt(g.items[i].name, nx0 - 22, P.y, F(700, 19), INK, 'right', 200);
            P.txt(g.items[j].name, nx1 + 22, P.y, F(700, 19), INK, 'left', 200);
            nums.forEach((n, t) => { const x = nx0 + step * t; P.g.strokeStyle = t === 8 ? ACC : HAIR; P.g.lineWidth = t === 8 ? 2 : 1.5; P.g.beginPath(); P.g.arc(x, P.y - 7, 17, 0, Math.PI * 2); P.g.stroke(); P.txt(String(n), x, P.y, F(t === 8 ? 800 : 400, 17), INK, 'center'); });
            P.line(L, P.y + 22, RR, P.y + 22, HAIR, 1);
          });
        });
        P.footer('Enter the circled numbers in the Playground (or in the survey CSV: left side = the number, right side = 1/the number).');
        return P.pages;
      }
      function pdfFromJpegs(imgs, pw, ph) {
        const enc = new TextEncoder(), chunks = [], offs = []; let len = 0;
        const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
        const obj = (id, body, stream) => { offs[id] = len; put(`${id} 0 obj\n${body}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
        const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`, k = imgs.length, info = 3 + 3 * k, size = info + 1;
        put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
        obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
        obj(2, `<< /Type /Pages /Kids [${imgs.map((m, i) => (3 + 3 * i) + ' 0 R').join(' ')}] /Count ${k} >>`);
        imgs.forEach((m, i) => {
          const pg = 3 + 3 * i;
          obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${pg + 2} 0 R >> >> /Contents ${pg + 1} 0 R >>`);
          obj(pg + 1, `<< /Length ${content.length} >>`, enc.encode(content));
          obj(pg + 2, `<< /Type /XObject /Subtype /Image /Width ${m.w} /Height ${m.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${m.jpg.length} >>`, m.jpg);
        });
        obj(info, `<< /Title (AHP result) /Producer (AHP Playground) >>`);
        const xref = len;
        put(`xref\n0 ${size}\n0000000000 65535 f \n` + Array.from({ length: size - 1 }, (_, i) => String(offs[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''));
        put(`trailer\n<< /Size ${size} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`);
        const out = new Uint8Array(len); let p = 0; chunks.forEach(b => { out.set(b, p); p += b.length; });
        return out;
      }

      async function savePDF(pagesP, name) {
        try {
          const imgs = (await pagesP).map(cv => {
            const bin = atob(cv.toDataURL('image/jpeg', 0.9).split(',')[1]), jpg = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) jpg[i] = bin.charCodeAt(i);
            return { jpg, w: cv.width, h: cv.height };
          });
          await saveFile(name, pdfFromJpegs(imgs, 595.28, 841.89), 'application/pdf');
        } catch (e) { msg('Could not build the PDF in this browser.'); }
      }
      $('ex-pdf').addEventListener('click', () => savePDF(drawReport(), fileBase() + '.pdf'));
      $('ex-q').addEventListener('click', () => savePDF(drawQuestionnaire(), fileBase() + '-questionnaire.pdf'));

      /* ---------- Presentation view ---------- */
      let slide = 0;
      const SLIDES = [
        H => {
          const t = totals(H.s), note = t.complete ? '' : `<p class="todo-note"><b>Provisional.</b> ${t.T - t.A} of ${t.T} questions are still unanswered and count as equal.</p>`;
          const T = topOf(H), w = T.w, names = T.names, top = T.order[0], gap = (w[top] - (w[T.order[1]] || 0)) * 100;
          return `<p class="sub">${esc(viewName())}</p><p class="big">${gap < 0.05 ? 'No winner yet: <b>all tied</b>' : `<b>${esc(names[top])}</b> ${H.final ? 'ranks first' : 'carries the most weight'} with ${pct(w[top])}`}</p>
<p class="sub">${H.final ? 'Final scores of the alternatives across the whole hierarchy.' : 'Global weights of the lowest-level criteria.'} ${gap < 0.05 ? '' : `It leads ${esc(names[T.order[1]])} by ${gap.toFixed(1)} points. ${gap < 5 ? 'That is close: small changes in the answers could flip it.' : 'That is a clear lead.'}`}</p>${note}${rankBars(names, w)}`;
        },
        H => treeHTML(H),
        H => {
          const t = totals(H.s); return `<div class="two"><div><p class="sub">Whole-hierarchy consistency</p><p class="crnum ${H.CRH <= 0.1 ? 'ok' : 'bad'}">${H.CRH.toFixed(3)}</p><p class="sub"><b class="${H.CRH <= 0.1 ? 'ok' : 'bad'}">${H.CRH <= 0.1 ? 'Consistent enough.' : 'Too inconsistent.'}</b> ${t.A} of ${t.T} questions answered.</p></div>
<table class="crtab"><tr><th>Group</th><th style="text-align:right">CR</th></tr>${H.gs.map(g => { const c = H.R[g.key]; return `<tr><td>${esc(g.short)}</td><td class="n ${c.CR <= 0.1 ? 'ok' : 'bad'}">${r3(c.CR)}</td></tr>`; }).join('')}</table></div>`;
        },
        H => st.resp.length > 1 ? (() => {
          const inc = new Set(included().map(r => r.id)); return `<p class="big" style="font-size:clamp(28px,3.4vw,52px)">${st.resp.length} respondents, ${inc.size} combined</p><p class="sub">Each person’s top result and worst consistency ratio. The combined result uses the geometric mean of their judgments.</p>
<table class="crtab"><tr><th>Respondent</th><th>Top result</th><th style="text-align:right">Worst CR</th></tr>${st.resp.map(r => { const h = hier(srcResp(r)), T = topOf(h), tt = totals(h.s); return `<tr${inc.has(r.id) ? '' : ' style="opacity:.55"'}><td>${esc(r.name)}${inc.has(r.id) ? '' : ' (left out)'}</td><td>${tt.A ? esc(T.name) + ' · ' + pct(T.value) : 'No answers'}</td><td class="n ${h.worstCR <= 0.1 ? 'ok' : 'bad'}">${r3(h.worstCR)}</td></tr>`; }).join('')}</table>`;
        })()
          : `<p class="big" style="font-size:clamp(28px,3.4vw,52px)">One respondent</p><p class="sub">Add respondents to collect a group’s judgments and combine them.</p>`,
        H => `<p class="big" style="font-size:clamp(28px,3.4vw,52px)">The judgments behind it</p>${H.gs.map(g => `<p class="jgroup">${esc(g.title)} · ${gdone(g, H.s)}/${gtotal(g)}</p><div class="judg">${gpairs(g).map(([i, j]) => { const p = plainVerdict(g, i, j, H.s); return `<div><span>${esc(g.items[i].name)} vs ${esc(g.items[j].name)}</span><em${p.todo ? ' style="color:var(--ink2)"' : ''}>${p.todo ? 'Not answered' : p.who === 'Equal' ? 'Equal (1)' : esc(p.who) + ' · ' + esc(p.text)}</em></div>`; }).join('')}</div>`).join('')}`
      ];
      function renderDeck() {
        const H = hier();
        $('deck-title').textContent = titleOr();
        $('deck-step').textContent = `${slide + 1} of ${SLIDES.length}`;
        $('stage').innerHTML = SLIDES[slide](H);
        $('stage').scrollTop = 0;
        $('dots').innerHTML = SLIDES.map((s, i) => `<i class="${i === slide ? 'on' : ''}"></i>`).join('');
        $('d-prev').disabled = slide === 0; $('d-next').disabled = slide === SLIDES.length - 1;
      }
      function openDeck() {
        slide = 0; $('deck').hidden = false; document.body.style.overflow = 'hidden'; renderDeck(); $('d-next').focus();
        try { const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => { }); } catch (e) { }
      }
      function closeDeck() { $('deck').hidden = true; document.body.style.overflow = ''; try { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); } catch (e) { } $('present').focus(); }
      const go = d => { slide = Math.max(0, Math.min(SLIDES.length - 1, slide + d)); renderDeck(); };
      $('present').addEventListener('click', openDeck);
      $('d-close').addEventListener('click', closeDeck);
      $('d-prev').addEventListener('click', () => go(-1));
      $('d-next').addEventListener('click', () => go(1));
      document.addEventListener('keydown', e => {
        if ($('deck').hidden) return;
        if (e.key === 'Escape') closeDeck();
        else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(1); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
      });
      window.addEventListener('hashchange', () => {
        if (SD_MODE === 'analysis') return;
        const k = (location.hash || '').replace('#', '');
        if (PRESETS.some(p => p.id === k)) { st = fresh(k); cur = 'goal'; resetGoals(); all(); }
      });
      document.addEventListener('click', e => { const b = e.target.closest('[data-click]'); if (b) $(b.dataset.click).click(); });
      // On-page questionnaire (answer on this device, or share a link and paste answer codes)
      window.StudioKit.survey({
        tool: 'ahp', mount: $('sv-live'), btnClass: '', questionnaireUrl: SD_MODE === 'analysis' ? 'questionnaire.html' : null, publish: SD_MODE === 'analysis', inbox: SD_MODE === 'analysis', notify: msg,
        spec: () => ({
          title: titleOr(),
          intro: 'Compare the items two at a time. Move each slider toward the item that matters more: further out means stronger. Choose “They matter equally” if neither wins.\n\nTry to stay consistent: if A beats B and B beats C, A should beat C by at least as much.',
          fields: [{ key: 'name', label: 'Your name or code', type: 'text', required: true }],
          sections: groups().map((g, gi) => ({ title: `Part ${gi + 1}: ${g.title}`, help: 'With respect to ' + g.wrt + (/[.?!]$/.test(g.wrt) ? '' : '.'),
            questions: gpairs(g).map(([i, j]) => ({ key: g.key + '#' + pk(g.items[i], g.items[j]), type: 'pair', label: `${g.items[i].name} or ${g.items[j].name}: which matters more?`, a: g.items[i].name, b: g.items[j].name })) }))
        }),
        onAnswers: list => {
          // First real answers replace the example respondents of a preset (the hierarchy stays)
          if (st.preset !== 'own' || (st.resp.length === 1 && !Object.values(st.resp[0].ans || {}).some(o => Object.keys(o).length))) { st.resp = []; st.preset = 'own'; }
          list.forEach(r => {
            const ans = {};
            Object.keys(r.a).forEach(k => { const at = k.indexOf('#'), gk = k.slice(0, at), p = k.slice(at + 1); (ans[gk] = ans[gk] || {})[p] = Math.max(-8, Math.min(8, Math.round(r.a[k]))); });
            st.resp.push({ id: uid('r'), name: String(r.fields.name || '').trim().slice(0, 40) || 'Respondent ' + (st.resp.length + 1), ans });
          });
          st.ri = st.resp.length > 1 ? -1 : 0;
          cleanAns(); resetGoals(); all(false);
          const m = `${list.length} response${list.length === 1 ? '' : 's'} added. ${st.resp.length} respondent${st.resp.length === 1 ? '' : 's'} in total.`;
          msg(m); return m;
        }
      });
      // Criteria sent from the Fuzzy Delphi page (fuzzy-delphi.html → "Send to AHP Playground")
      try {
        const h = JSON.parse(localStorage.getItem('ahp-from-delphi') || 'null');
        if (h && location.hash === '#from-delphi' && Array.isArray(h.names) && h.names.length >= 2) {
          localStorage.removeItem('ahp-from-delphi');
          st = fresh('own');
          if (h.topic) st.title = String(h.topic).slice(0, 80);
          st.crit = h.names.slice(0, MAXN).map((n, i) => ({ id: 'c' + (i + 1), name: String(n).slice(0, 24), subs: [] }));
          history.replaceState(null, '', location.pathname);
          setTimeout(() => msg(`${st.crit.length} criteria arrived from Fuzzy Delphi. Answer the pairwise questions in step 3.`), 400);
        }
      } catch (e) { }
      cleanAns();
      all();
    }

  
