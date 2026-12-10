/* ============ Interactive Working Learning Stages for Persona Playground ============
   Builds tactile, physics-driven interactive stages for Interview, Kano, Fuzzy Delphi,
   AHP, and QFD. Works BOTH live with AI persona runs AND immediately in hands-on
   interactive demo/sandbox mode so students can experiment without waiting for AI. */
(function () {
  "use strict";

  const PP = window.PP;
  if (!PP) return;
  const {
    S, $, esc, faceHTML, faceByName, groupColor, initials, personaById, scenario, save,
    ahpCalc, ahpAggregate, qfdCalc, pairsOf, ahpCrit, fdCands,
    KANO_ANS, KANO_SCORE, KANO_TABLE, CAT_NAME, KANO_K, kanoStats, kanoContCat, normKanoAns, normKanoCat, mean, fmt, reduceMotion,
    G, YOU, stanceNum, stanceText, gSteps, gCur, seatPos, renderCtl, gPlay, renderGroup, renderGAnalysis
  } = PP;

  const KANO_SHORT = ["Like", "Expect", "Neutral", "Tolerate", "Dislike"];
  const KANO_EMOJI = ["😍", "🙂", "😐", "🤷", "😠"];
  const CAT_DESC = {
    M: "Must-be (Basic): Users take it for granted when present, and are very dissatisfied when missing.",
    P: "Performance: More is better — satisfaction rises linearly with how well it is built.",
    O: "Performance: More is better — satisfaction rises linearly with how well it is built.",
    A: "Attractive (Delighter): Unexpected bonus that sparks delight, without hurting if absent.",
    I: "Indifferent: Users barely care whether this feature exists or not.",
    R: "Reverse: Users actually dislike having this feature — removing it makes them happier!",
    Q: "Questionable: Contradictory answers (e.g., liking both having AND not having it). Check your wording!"
  };
  const CAT_COL = { M: "#B3261E", P: "#4C5FD5", O: "#4C5FD5", A: "#E39D2D", I: "#808080", R: "#C2417A", Q: "#607D8B" };

  function moodColor(text) {
    const t = String(text || "").toLowerCase();
    if (/anxious|worr|nerv|stress|fear|uneas|suspici|skeptic|frustrat|annoy|angry|defens|guard|uncomfort/.test(t)) return "#C2417A";
    if (/excited|happy|delight|hopeful|enthusias|eager|reliev|warm|pleased|optimis|glad/.test(t)) return "#2E7D32";
    if (/curious|thought|focus|careful|cautious|analy|procedur|measured|serious|calm/.test(t)) return "#4C5FD5";
    return "#E39D2D";
  }

  /* Shared live-evaluation progress ribbon rendered inside active pilot stages */
  function liveProcHTML(opts) {
    if (!opts) return "";
    const pct = opts.total > 0 ? Math.max(4, Math.min(100, Math.round((opts.step / opts.total) * 100))) : 50;
    const av = opts.persona ? faceHTML(opts.persona, 34) : `<span style="font-size:17px">⚡</span>`;
    return `<div class="live-proc" role="status" aria-live="polite">
      <div class="lp-av">${av}</div>
      <div class="lp-txt"><b>${esc(opts.title)}</b><small>${esc(opts.sub || "")}</small></div>
      <span class="lp-step">${opts.step && opts.total ? `${opts.step} / ${opts.total}` : "Live"}</span>
      <div class="lp-bar"><i style="width:${pct}%"></i></div>
    </div>`;
  }

  /* ============================================================================
     1. INTERVIEW STUDIO
     ============================================================================ */
  const IV = {
    view: "studio",
    cursor: null,
    playing: false,
    timer: null,
    thinking: false,
    revealThink: true,
    phase: "both", // "think" | "both"
    demo: {}       // personaId -> turns[]
  };

  function makeSampleInterview(p) {
    const you = scenario().you || "Interviewer";
    const nm = p.spec.name || "Persona";
    const low = nm.toLowerCase();
    if (low.includes("yu-ting") || /undergrad|student/i.test(p.group || p.spec.occupation?.title || "")) {
      return [
        { kind: "you", name: you, text: "How do you study for an exam now, the week before it?" },
        { kind: "p", name: nm, group: p.group,
          think: "Ugh, honestly I just cram the night before. If I say that out loud I'll sound lazy, maybe soften it a bit…",
          talk: "Like, usually I rewatch the lecture slides at 2× speed and paste the hard English paragraphs into ChatGPT at 1 a.m. Asking in class is way too scary.",
          emotions: "slightly embarrassed, practical", attention: "late-night cramming habits" },
        { kind: "you", name: you, text: "What if the university's AI study assistant only gave you a hint first, and kept your chat logs for 180 days?" },
        { kind: "p", name: nm, group: p.group,
          think: "180 days?! Wait—does my professor see every dumb question I ask at 2 a.m.? That's terrifying.",
          talk: "A hint is okay if I'm not panicking before a deadline… wait, why keep my chats for six months? Would teachers read them and judge my grades?",
          emotions: "anxious, defensive", attention: "180-day chat retention" },
        { kind: "you", name: you, text: "What would make you actually trust it enough to use every week?" },
        { kind: "p", name: nm, group: p.group,
          think: "If it actually points to the exact slide from our EMI class and deletes my chat after the exam, I'd use it nonstop.",
          talk: "Show me which exact slide the answer comes from, let me ask in Mandarin when I'm stuck, and auto-delete my chats after the semester!",
          emotions: "hopeful, energized", attention: "source citations & privacy" }
      ];
    }
    if (low.includes("chen") || /professor|lecturer|teacher/i.test(p.group || p.spec.occupation?.title || "")) {
      return [
        { kind: "you", name: you, text: "How do you see students preparing for your EMI exams right now?" },
        { kind: "p", name: nm, group: p.group,
          think: "Half of last semester's lab reports read like the exact same machine wrote them. Nobody admits it.",
          talk: "Too many skip the struggle. They copy a fluent English answer without understanding the underlying signal equation—and then freeze on the midterm.",
          emotions: "skeptical, tired", attention: "academic integrity" },
        { kind: "you", name: you, text: "If the assistant gives hints before full answers and cites your lecture slides, would you welcome it?" },
        { kind: "p", name: nm, group: p.group,
          think: "Hints before answers is interesting… provided students can't bypass it in two seconds and I don't have to police another dashboard.",
          talk: "Only if the hint-first rule is locked by default and grounded strictly in my syllabus. And do not give me fifty false-positive plagiarism flags to review every Friday.",
          emotions: "cautious, analytical", attention: "hint-first pedagogy & workload" }
      ];
    }
    const trait = (p.spec.personality?.traits || [])[0] || "practical";
    const belief = (p.spec.beliefs || [])[0] || "technology should respect the people who use it";
    return [
      { kind: "you", name: you, text: "Walk me through how you currently handle this part of your work or study." },
      { kind: "p", name: nm, group: p.group,
        think: `I should be honest about what slows me down. Given my experience, ${belief.toLowerCase()}`,
        talk: `Mostly I rely on routines I already trust. New tools promise to save time, but half the time they create extra steps or hide how decisions are made.`,
        emotions: "thoughtful, cautious", attention: "daily workflow friction" },
      { kind: "you", name: you, text: `If "${scenario().title || "this AI system"}" became required here, what worries you most?` },
      { kind: "p", name: nm, group: p.group,
        think: `Wait—required? That means people like me won't even have an opt-out. (${trait})`,
        talk: `Making it mandatory before earning trust is a red flag. Show me clearly where answers come from, who sees my data, and what happens when the AI gets it wrong.`,
        emotions: "skeptical, direct", attention: "accountability & transparency" }
    ];
  }

  function ivTurns(id) {
    const real = (S.interview[id] || []).filter(m => m.view).map(m => m.view);
    if (real.length) return { turns: real, isDemo: false };
    if (IV.demo[id]) return { turns: IV.demo[id], isDemo: true };
    return { turns: [], isDemo: false };
  }

  function ivEnsureMount() {
    const panel = $("p-int");
    if (!panel || $("istage")) return;
    const div = document.createElement("div");
    div.id = "istage";
    div.className = "istage";
    panel.insertBefore(div, $("iscript"));
  }

  function ivStop() {
    clearTimeout(IV.timer);
    IV.playing = false;
  }

  function renderInterviewStage(opts = {}) {
    ivEnsureMount();
    const box = $("istage");
    if (!box) return;
    const id = $("ip")?.value;
    const p = personaById(id);
    const sc = scenario();
    const scriptEl = $("iscript");
    if (scriptEl) scriptEl.hidden = IV.view !== "script";

    if (!p) {
      box.innerHTML = `<div class="empty"><b>Add a persona in Step 3</b> to open the Interview Studio.</div>`;
      return;
    }

    const { turns, isDemo } = ivTurns(id);
    const n = turns.length;
    const cur = n ? (IV.cursor === null ? n - 1 : Math.max(0, Math.min(IV.cursor, n - 1))) : -1;

    // Pair the active turn with the most recent question before it
    let lastQ = null, lastA = null;
    if (cur >= 0) {
      for (let i = 0; i <= cur; i++) {
        if (turns[i].kind === "you") { lastQ = turns[i]; if (i === cur) lastA = null; }
        else if (turns[i].kind === "p") { lastA = turns[i]; }
      }
    }
    const mood = lastA ? moodColor(lastA.emotions) : groupColor(p.group);
    const activeSpeak = !!lastA && IV.phase === "both" && !IV.thinking;
    const activeThink = IV.thinking || (!!lastA && IV.phase === "think");
    const hostTalking = !lastA && !!lastQ;

    const badge = IV.thinking
      ? `<span class="sbadge live"><i></i>Persona thinking…</span>`
      : (!n ? `<span class="sbadge">Studio Ready</span>`
        : isDemo ? `<span class="sbadge demo"><i></i>Interactive Demo</span>`
        : `<span class="sbadge live"><i></i>Live AI Interview</span>`);

    let bodyHTML = "";
    if (IV.view === "studio") {
      const qHTML = lastQ
        ? `<div class="iv-qbubble"><span class="lbl-sm">${esc(lastQ.name || sc.you)} asks</span>${esc(lastQ.text)}</div>`
        : `<div class="iv-qbubble" style="background:#555"><span class="lbl-sm">Interview desk ready</span>Type a question below and click <b>Ask</b>, or press <b>Try sample interview</b> to watch the THINK → TALK animation live.</div>`;

      let rightBubbles = "";
      if (IV.thinking) {
        rightBubbles = `
          <div class="iv-cloud"><div class="iv-cloud-head"><span>🧠 Private THINK · forming…</span></div>Considering the question in character…</div>
          <div class="iv-cloud-dots"><span></span><span></span><span></span></div>`;
      } else if (lastA) {
        const thinkBlock = IV.revealThink
          ? `<div class="iv-cloud"><div class="iv-cloud-head"><span>🧠 Private THINK (inner voice)</span><span>Focus: ${esc(lastA.attention || "question")}</span></div>“${esc(lastA.think || "…")}”</div>`
          : `<div class="iv-cloud masked" data-iv-unmask="1"><div class="iv-cloud-head"><span>🧠 Private THINK (hidden for class discussion)</span><span>Click to reveal</span></div>Ask the class what <b>${esc(p.spec.name)}</b> might really be thinking, then click to peek!</div>`;
        const talkBlock = IV.phase === "both"
          ? `<div class="iv-tbubble">${lastA.talk ? `“${esc(lastA.talk)}”` : `<span class="silent">(stays silent)</span>`}</div>`
          : "";
        rightBubbles = `${thinkBlock}<div class="iv-cloud-dots"><span></span><span></span><span></span></div>${talkBlock}`;
      }

      bodyHTML = `
        <div class="stage-card">
          <div class="iv-scene" style="--mood:${mood}">
            <div class="iv-left">
              ${qHTML}
              <div class="iv-host">
                <div class="iv-host-av">${esc(initials(sc.you))}</div>
                <div>
                  <b style="display:block;font-size:14px">${esc(sc.you)}</b>
                  <span class="iv-mic${hostTalking ? " active" : ""}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
                </div>
              </div>
            </div>
            <div class="iv-right">
              ${rightBubbles}
              <div class="iv-guest">
                <div class="iv-guest-meta">
                  <b>${esc(p.spec.name)}</b>
                  <small>${esc([p.group, p.spec.occupation?.title].filter(Boolean).join(" · "))}</small>
                  ${lastA ? `<span class="iv-mood-pill">● Feels: ${esc(lastA.emotions || "neutral")}</span>` : ""}
                </div>
                <div class="iv-avatar-wrap${activeThink ? " thinking" : ""}${activeSpeak ? " speaking" : ""}">
                  ${faceHTML(p, 64)}
                </div>
              </div>
            </div>
          </div>
          <div class="gctl" style="margin-top:12px">
            <button type="button" id="ivFirst" ${cur <= 0 ? "disabled" : ""} aria-label="First turn">⏮</button>
            <button type="button" id="ivPrev" ${cur <= 0 ? "disabled" : ""}>‹ Prev</button>
            <button type="button" class="main" id="ivPlay" ${n < 2 ? "disabled" : ""}>${IV.playing ? "❚❚ Pause" : "▶ Replay"}</button>
            <button type="button" id="ivNext" ${cur >= n - 1 ? "disabled" : ""}>Next ›</button>
            <input type="range" id="ivScrub" min="0" max="${Math.max(0, n - 1)}" value="${Math.max(0, cur)}" ${n < 2 ? "disabled" : ""} aria-label="Interview turn">
            <span class="gpos">${n ? `Turn ${cur + 1} of ${n}` : "No turns yet"}</span>
          </div>
        </div>`;
    }

    box.innerHTML = `
      <div class="sbar">
        <div class="sbar-left">
          <div class="seg" role="group" aria-label="Interview view">
            <button type="button" data-ivview="studio" aria-pressed="${IV.view === "studio"}">Studio</button>
            <button type="button" data-ivview="script" aria-pressed="${IV.view === "script"}">Transcript</button>
          </div>
          ${badge}
        </div>
        <div class="sbar-right">
          <button type="button" class="sbtn-sm" id="ivThinkTog" aria-pressed="${IV.revealThink}">${IV.revealThink ? "🧠 THINK visible" : "🙈 THINK hidden"}</button>
          ${(!n || isDemo) ? `<button type="button" class="sbtn-sm main" id="ivDemoBtn">${isDemo ? "↻ Replay sample" : "▶ Try sample interview"}</button>` : ""}
          ${isDemo ? `<button type="button" class="sbtn-sm" id="ivDemoClear">Clear demo</button>` : ""}
        </div>
      </div>
      ${bodyHTML}`;

    // Bind controls
    box.querySelectorAll("[data-ivview]").forEach(b => b.onclick = () => {
      IV.view = b.dataset.ivview;
      renderInterviewStage();
    });
    const tog = $("ivThinkTog");
    if (tog) tog.onclick = () => { IV.revealThink = !IV.revealThink; renderInterviewStage(); };
    const unmask = box.querySelector("[data-iv-unmask]");
    if (unmask) unmask.onclick = () => { IV.revealThink = true; renderInterviewStage(); };

    const demoBtn = $("ivDemoBtn");
    if (demoBtn) demoBtn.onclick = () => {
      ivStop();
      IV.demo[id] = makeSampleInterview(p);
      IV.view = "studio";
      IV.cursor = 0;
      IV.phase = "both";
      ivPlay(true);
    };
    const demoClr = $("ivDemoClear");
    if (demoClr) demoClr.onclick = () => { ivStop(); delete IV.demo[id]; IV.cursor = null; renderInterviewStage(); };

    if ($("ivFirst")) $("ivFirst").onclick = () => { ivStop(); IV.cursor = 0; IV.phase = "both"; renderInterviewStage(); };
    if ($("ivPrev")) $("ivPrev").onclick = () => { ivStop(); IV.cursor = Math.max(0, cur - 1); IV.phase = "both"; renderInterviewStage(); };
    if ($("ivNext")) $("ivNext").onclick = () => { ivStop(); IV.cursor = Math.min(n - 1, cur + 1); IV.phase = "both"; renderInterviewStage(); };
    if ($("ivPlay")) $("ivPlay").onclick = () => ivPlay(!IV.playing);
    if ($("ivScrub")) $("ivScrub").oninput = (e) => { ivStop(); IV.cursor = +e.target.value; IV.phase = "both"; renderInterviewStage(); };

    if (opts.animateTwoStep && lastA && !reduceMotion()) {
      IV.phase = "think";
      renderInterviewStage();
      clearTimeout(IV.timer);
      IV.timer = setTimeout(() => { IV.phase = "both"; renderInterviewStage(); }, 850);
    }
  }

  function ivPlay(on) {
    clearTimeout(IV.timer);
    IV.playing = on;
    const id = $("ip")?.value;
    const { turns } = ivTurns(id);
    if (!on || turns.length < 2) { renderInterviewStage(); return; }
    if (IV.cursor === null || IV.cursor >= turns.length - 1) IV.cursor = 0;
    const step = () => {
      const { turns: ts } = ivTurns($("ip")?.value);
      if (!IV.playing || !ts.length) return;
      const t = ts[IV.cursor];
      if (t.kind === "p" && IV.revealThink && !reduceMotion()) {
        IV.phase = "think";
        renderInterviewStage();
        IV.timer = setTimeout(() => {
          if (!IV.playing) return;
          IV.phase = "both";
          renderInterviewStage();
          advance(ts);
        }, 1250);
      } else {
        IV.phase = "both";
        renderInterviewStage();
        advance(ts);
      }
    };
    const advance = (ts) => {
      if (IV.cursor >= ts.length - 1) { IV.playing = false; IV.cursor = null; renderInterviewStage(); return; }
      const words = String(ts[IV.cursor].talk || ts[IV.cursor].text || "").split(/\s+/).length;
      IV.timer = setTimeout(() => { IV.cursor++; step(); }, Math.min(5500, Math.max(1900, 1100 + words * 95)));
    };
    step();
  }

  /* ============================================================================
     2. KANO INTERACTIVE MATRIX & CURVE LAB
     ============================================================================ */
  const KN = {
    view: "stage",
    rightTab: "cont", // "cont" (Continuous Map) | "bw" (Better-Worse)
    groupFilter: "All",
    featIdx: 0,
    selCell: [1, 4], // default [Expect, Dislike] -> Must-be
    demo: null,
    playing: false,
    playLimit: null,
    timer: null,
    live: null,
    justLanded: ""
  };

  function makeKanoDemo() {
    const ps = S.personas.length ? S.personas : [
      { spec: { name: "Student" }, group: "first-year undergraduates" },
      { spec: { name: "Lecturer" }, group: "EMI lecturers" },
      { spec: { name: "Grad student" }, group: "international graduate students" },
      { spec: { name: "IT Staff" }, group: "university IT and privacy staff" }
    ];
    const feats = S.kano.features.map(f => f.trim()).filter(Boolean);
    const list = feats.length ? feats : [
      "gives a hint before the full answer",
      "shows which course source each answer comes from",
      "flags possible AI-written assignments to the lecturer"
    ];
    // [functional, dysfunctional, cat, importance(1-10), reason]
    const patterns = [
      // Feature 0: hint-first (Attractive / Performance)
      [["I like it", "I can tolerate it", "A", 7, "A hint is cool when I'm learning, though at 2 a.m. I still want the full answer fast."],
       ["I like it", "I dislike it", "P", 9, "Guiding students to think first is the whole point of an educational tool."],
       ["I like it", "I am neutral", "A", 8, "Hints in clear English help me follow EMI terminology without feeling spoon-fed."],
       ["I am neutral", "I am neutral", "I", 3, "Pedagogy is up to faculty; my concern is where the chat text is stored."]],
      // Feature 1: shows course source (Must-be / Performance, high importance)
      [["I like it", "I dislike it", "P", 9, "Knowing the exact slide saves me hours when revising for midterms."],
       ["I expect it", "I dislike it", "M", 9, "Without citations to course material, an AI tutor is just guessing."],
       ["I like it", "I dislike it", "P", 10, "Citing the exact reading makes it fair for international students."],
       ["I expect it", "I dislike it", "M", 8, "Traceability is mandatory if the university puts its name on the answers."]],
      // Feature 2: flags AI-written assignments (Polarizing Reverse vs Must-be, high importance!)
      [["I dislike it", "I like it", "R", 9, "It feels like being spied on — false flags could ruin my GPA!"],
       ["I expect it", "I dislike it", "M", 8, "Otherwise students will just generate every essay in ten seconds."],
       ["I dislike it", "I like it", "R", 10, "Non-native English writers get falsely flagged by AI detectors all the time!"],
       ["I can tolerate it", "I am neutral", "I", 5, "Only acceptable if logs are minimized and audit rules are transparent."]]
    ];
    return {
      isDemo: true,
      model: "Interactive Demo",
      features: list.map((f, fi) => ({
        feature: f,
        answers: ps.map((p, pi) => {
          const pat = patterns[fi % patterns.length][pi % 4];
          return {
            name: p.spec.name, group: p.group,
            functional: pat[0], dysfunctional: pat[1], cat: pat[2], imp: pat[3],
            reason: pat[4], think: `Thinking as ${p.spec.name} (${p.group || "stakeholder"}) about "${f}"…`
          };
        })
      }))
    };
  }

  function kanoSource() {
    if (S.kano.results && S.kano.results.features.some(f => f.answers.length)) return { data: S.kano.results, isDemo: false };
    if (KN.demo) return { data: KN.demo, isDemo: true };
    return { data: null, isDemo: false };
  }

  /* DuMouchel Continuous Kano Map [-2, 4] x [-2, 4] with Importance-sized bubbles & SD crosshairs */
  function kanoContSVG(data, groupFilter) {
    const W = 400, H = 268, L = 44, R = 18, T = 18, B = 36;
    const X = (v) => L + ((v + 2) / 6) * (W - L - R);
    const Y = (v) => H - B - ((v + 2) / 6) * (H - T - B);
    const zone = (x0, x1, y0, y1, fill) => `<rect x="${X(x0).toFixed(1)}" y="${Y(y1).toFixed(1)}" width="${(X(x1) - X(x0)).toFixed(1)}" height="${(Y(y0) - Y(y1)).toFixed(1)}" fill="${fill}"/>`;

    let pins = "";
    if (data && data.features.length) {
      const many = data.features.length > 6;
      // Draw unselected bubbles first, then the active feature on top so it's never occluded!
      const order = data.features.map((fr, i) => ({ fr, i })).sort((a, b) => (a.i === KN.featIdx ? 1 : b.i === KN.featIdx ? -1 : a.i - b.i));
      order.forEach(({ fr, i }) => {
        const st = kanoStats(fr, groupFilter);
        if (st.x == null || st.y == null) return;
        const cx = X(st.x), cy = Y(st.y);
        const rad = st.imp != null ? (many ? 5.5 + ((st.imp - 1) / 9) * 8.5 : 6.5 + ((st.imp - 1) / 9) * 11.5) : (many ? 8.5 : 10);
        const col = CAT_COL[st.cont] || "#666";
        const sel = i === KN.featIdx;
        // Show SD crosshairs for all features when <= 5, or for the active feature when 6+ to avoid clutter
        let errBars = "";
        if (!many || sel) {
          if (st.sdx != null && st.sdx > 0.05) {
            const x1 = X(Math.max(-2, st.x - st.sdx)), x2 = X(Math.min(4, st.x + st.sdx));
            errBars += `<line x1="${x1.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${cy.toFixed(1)}" stroke="${col}" stroke-width="${sel ? 2 : 1.1}" stroke-dasharray="2.5 2.5" opacity="${sel ? 0.9 : 0.4}"/>`;
          }
          if (st.sdy != null && st.sdy > 0.05) {
            const y1 = Y(Math.min(4, st.y + st.sdy)), y2 = Y(Math.max(-2, st.y - st.sdy));
            errBars += `<line x1="${cx.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${sel ? 2 : 1.1}" stroke-dasharray="2.5 2.5" opacity="${sel ? 0.9 : 0.4}"/>`;
          }
        }
        const halo = sel ? `<circle r="${(rad + 4.5).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="3 2" opacity="0.7"/>` : "";
        pins += `${errBars}<g class="kn-pin${sel ? " sel" : ""}" data-kn-pin="${i}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
          ${halo}
          <circle r="${rad.toFixed(1)}" fill="${col}" fill-opacity="${sel ? 0.96 : (many ? 0.62 : 0.76)}" stroke="${sel ? "#2B2B2B" : "#fff"}" stroke-width="${sel ? 2.6 : 1.6}"/>
          <text y="3.4" text-anchor="middle" font-size="${many && !sel ? "8.5" : "9.5"}" font-weight="800" fill="#fff">F${i + 1}</text>
          <title>F${i + 1}: ${esc(fr.feature)} — X ${st.x.toFixed(2)}, Y ${st.y.toFixed(2)}${st.imp != null ? ", Imp. " + st.imp.toFixed(1) + "/10" : ""} (${CAT_NAME[st.cont] || st.cont})</title>
        </g>`;
      });
    }

    const ticks = [-2, -1, 0, 1, 2, 3, 4];
    const gridLines = ticks.map(v => `
      <line x1="${X(v).toFixed(1)}" y1="${T}" x2="${X(v).toFixed(1)}" y2="${H - B}" stroke="${v === 0 || v === 2 || v === -1 ? "#CCC8C0" : "#EAE7E1"}" stroke-dasharray="${v === 2 || v === -1 ? "3 3" : ""}"/>
      <line x1="${L}" y1="${Y(v).toFixed(1)}" x2="${W - R}" y2="${Y(v).toFixed(1)}" stroke="${v === 0 || v === 2 || v === -1 ? "#CCC8C0" : "#EAE7E1"}" stroke-dasharray="${v === 2 || v === -1 ? "3 3" : ""}"/>
      <text x="${X(v).toFixed(1)}" y="${H - B + 13}" text-anchor="middle" font-size="9.5" fill="#777">${v}</text>
      <text x="${L - 6}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#777">${v}</text>
    `).join("");

    return `
      <svg class="kn-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Continuous Kano map with importance-sized bubbles">
        ${zone(-2, 4, -2, 4, "#FFFFFF")}
        ${zone(-2, -1, -2, 2, "#FCEEF4")}
        ${zone(-1, 2, -2, -1, "#FCEEF4")}
        ${zone(-2, -1, 2, 4, "#F1F3F5")}
        ${zone(-1, 2, -1, 2, "#F6F5F3")}
        ${zone(-1, 2, 2, 4, "#FFF7E5")}
        ${zone(2, 4, -1, 2, "#FDEEEB")}
        ${zone(2, 4, 2, 4, "#EEF1FE")}
        ${gridLines}
        <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="none" stroke="#D5D0C8"/>
        <text x="${X(0.5).toFixed(1)}" y="${(Y(3.65)).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#94600F">Attractive (A)</text>
        <text x="${X(3).toFixed(1)}" y="${(Y(3.65)).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#2D3DA8">Performance (P)</text>
        <text x="${X(0.5).toFixed(1)}" y="${(Y(0.5)).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="#777">Indifferent (I)</text>
        <text x="${X(3).toFixed(1)}" y="${(Y(0.5)).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#A6211A">Must-be (M)</text>
        <text x="${X(-1.5).toFixed(1)}" y="${(Y(-1.55)).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#9C235B">Reverse (R)</text>
        <text x="${X(-1.5).toFixed(1)}" y="${(Y(3.65)).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#607D8B">Q</text>
        <text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#666">Dysfunctional score X (−2 … 4) →</text>
        <text x="12" y="${(T + H - B) / 2}" text-anchor="middle" font-size="10" fill="#666" transform="rotate(-90 12 ${(T + H - B) / 2})">Functional score Y (−2 … 4) →</text>
        ${pins || `<text x="${X(1).toFixed(1)}" y="${Y(1.2).toFixed(1)}" text-anchor="middle" font-size="11.5" fill="#808080">Run pilot or click Try sample pilot</text>`}
      </svg>`;
  }

  function kanoMapSVG(data, groupFilter) {
    const W = 400, H = 268, L = 46, R = 24, T = 22, B = 36;
    const xOf = (wAbs) => L + Math.max(0, Math.min(1, wAbs)) * (W - L - R);
    const yOf = (bVal) => H - B - Math.max(0, Math.min(1, bVal)) * (H - T - B);
    const mx = xOf(0.5), my = yOf(0.5);
    let pins = "";
    if (data && data.features.length) {
      const many = data.features.length > 6;
      const order = data.features.map((fr, i) => ({ fr, i })).sort((a, b) => (a.i === KN.featIdx ? 1 : b.i === KN.featIdx ? -1 : a.i - b.i));
      order.forEach(({ fr, i }) => {
        const st = kanoStats(fr, groupFilter);
        if (st.better === null || st.worse === null) return;
        const worseAbs = Math.abs(st.worse);
        const top = ["M", "P", "A", "I", "R"].reduce((best, k) => st.c[k] > st.c[best] ? k : best, "I");
        const px = xOf(worseAbs), py = yOf(st.better), sel = i === KN.featIdx;
        const rad = st.imp != null ? (many ? 6 + ((st.imp - 1) / 9) * 7 : 7 + ((st.imp - 1) / 9) * 9) : (many ? 8.5 : 10);
        const halo = sel ? `<circle r="${(rad + 4).toFixed(1)}" fill="none" stroke="${CAT_COL[top]}" stroke-width="1.6" stroke-dasharray="3 2" opacity="0.7"/>` : "";
        pins += `<g class="kn-pin${sel ? " sel" : ""}" data-kn-pin="${i}" transform="translate(${px.toFixed(1)},${py.toFixed(1)})">
          ${halo}
          <circle r="${rad.toFixed(1)}" fill="${CAT_COL[top]}" fill-opacity="${sel ? 0.96 : (many ? 0.65 : 0.85)}" stroke="${sel ? "#2B2B2B" : "#fff"}" stroke-width="${sel ? 2.6 : 1.6}"/>
          <text y="3.4" text-anchor="middle" font-size="${many && !sel ? "8.5" : "9.5"}" font-weight="800" fill="#fff">F${i + 1}</text>
          <title>F${i + 1}: ${esc(fr.feature)} — Better ${st.better.toFixed(2)}, Worse ${st.worse.toFixed(2)}</title>
        </g>`;
      });
    }
    return `
      <svg class="kn-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Better vs Worse Kano quadrant map">
        <rect x="${L}" y="${T}" width="${(W - L - R) / 2}" height="${(H - T - B) / 2}" fill="#FFF9EC"/>
        <rect x="${mx}" y="${T}" width="${(W - L - R) / 2}" height="${(H - T - B) / 2}" fill="#EEF0FD"/>
        <rect x="${L}" y="${my}" width="${(W - L - R) / 2}" height="${(H - T - B) / 2}" fill="#F6F5F3"/>
        <rect x="${mx}" y="${my}" width="${(W - L - R) / 2}" height="${(H - T - B) / 2}" fill="#FDECEB"/>
        <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="none" stroke="#E8E6E3"/>
        <line x1="${mx}" y1="${T}" x2="${mx}" y2="${H - B}" stroke="#B8B3AC" stroke-dasharray="4 4"/>
        <line x1="${L}" y1="${my}" x2="${W - R}" y2="${my}" stroke="#B8B3AC" stroke-dasharray="4 4"/>
        <text x="${L + 8}" y="${T + 15}" font-size="10.5" font-weight="700" fill="#94600F">Attractive (A)</text>
        <text x="${W - R - 8}" y="${T + 15}" text-anchor="end" font-size="10.5" font-weight="700" fill="#2D3DA8">Performance (P)</text>
        <text x="${L + 8}" y="${H - B - 8}" font-size="10.5" font-weight="700" fill="#666">Indifferent (I)</text>
        <text x="${W - R - 8}" y="${H - B - 8}" text-anchor="end" font-size="10.5" font-weight="700" fill="#A6211A">Must-be (M)</text>
        <text x="${(L + W - R) / 2}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="#666">|Worse| (dissatisfaction if missing) →</text>
        <text x="14" y="${(T + H - B) / 2}" text-anchor="middle" font-size="10.5" fill="#666" transform="rotate(-90 14 ${(T + H - B) / 2})">Better (delight) →</text>
        ${pins || `<text x="${mx}" y="${my + 4}" text-anchor="middle" font-size="12" fill="#808080">Run pilot or click Try sample pilot</text>`}
      </svg>`;
  }

  function kanoEnsureMount() {
    const panel = $("p-kano");
    if (!panel || $("kstage")) return;
    const div = document.createElement("div");
    div.id = "kstage";
    div.className = "istage";
    panel.insertBefore(div, $("kres"));
  }

  function renderKanoStage() {
    kanoEnsureMount();
    const box = $("kstage");
    if (!box) return;
    const kres = $("kres");
    if (kres) kres.hidden = KN.view === "stage-only";

    const { data, isDemo } = kanoSource();
    const feats = data ? data.features : [];
    if (KN.featIdx >= feats.length) KN.featIdx = 0;
    const curFeat = feats[KN.featIdx] || null;

    // Gather available stakeholder groups for filtering
    const groups = data
      ? [...new Set(data.features.flatMap(fr => fr.answers.map(a => a.group || "No group")))]
      : [];
    if (KN.groupFilter !== "All" && !groups.includes(KN.groupFilter)) KN.groupFilter = "All";

    const filteredAnswers = curFeat
      ? curFeat.answers.filter(a => KN.groupFilter === "All" || (a.group || "No group") === KN.groupFilter)
      : [];
    const visibleAnswers = KN.playLimit !== null ? filteredAnswers.slice(0, KN.playLimit) : filteredAnswers;

    // Group visible persona answers by [fIdx, dIdx]
    const cellMap = {};
    visibleAnswers.forEach(a => {
      const fi = KANO_ANS.indexOf(normKanoAns(a.functional)), di = KANO_ANS.indexOf(normKanoAns(a.dysfunctional));
      if (fi >= 0 && di >= 0) (cellMap[fi + "," + di] = cellMap[fi + "," + di] || []).push(a);
    });

    const [sf, sd] = KN.selCell;
    const selCat = KANO_TABLE[KANO_ANS[sf]][sd];
    const selAnswers = cellMap[sf + "," + sd] || [];
    const curSt = curFeat ? kanoStats(curFeat, KN.groupFilter) : null;

    const badge = !data
      ? `<span class="sbadge">Hands-on Explorer</span>`
      : isDemo ? `<span class="sbadge demo"><i></i>Interactive Demo</span>`
      : `<span class="sbadge live"><i></i>Live AI Pilot</span>`;

    // Tidy, scalable feature navigator (clean even with 15–20+ features!)
    const featNav = feats.length ? (() => {
      const options = feats.map((fr, i) => {
        const st = kanoStats(fr, KN.groupFilter);
        const tag = st.cont || (st.disc && st.disc !== "–" ? st.disc[0] : "");
        return `<option value="${i}"${i === KN.featIdx ? " selected" : ""}>F${i + 1} / ${feats.length}${tag ? ` [${tag}]` : ""} · ${esc(fr.feature)}</option>`;
      }).join("");
      const chips = feats.map((fr, i) => {
        const st = kanoStats(fr, KN.groupFilter);
        const cat = st.cont || "I";
        return `<button type="button" class="kn-chip${i === KN.featIdx ? " on" : ""}" data-kn-feat="${i}" title="F${i + 1}: ${esc(fr.feature)} (${CAT_NAME[cat] || cat})"><i style="background:${CAT_COL[cat] || "#888"}"></i>F${i + 1}</button>`;
      }).join("");
      const activeMeta = curSt ? `
        <div class="kn-active-bar">
          <div class="kn-active-title"><span class="kn-code-pill">F${KN.featIdx + 1}</span><b>${esc(curFeat.feature)}</b></div>
          <div class="kn-active-tags">
            <span class="kn-tag" data-c="${curSt.cont || "I"}">Continuous: ${esc(CAT_NAME[curSt.cont] || "–")}</span>
            <span class="kn-tag soft">Discrete: ${esc(curSt.disc || "–")}</span>
            ${curSt.imp != null ? `<span class="kn-tag soft">Imp. ${curSt.imp.toFixed(1)}/10</span>` : ""}
          </div>
        </div>` : "";
      return `
        <div class="kn-fnav">
          <div class="kn-fnav-row">
            <button type="button" class="sbtn-sm" id="knPrev" ${KN.featIdx <= 0 ? "disabled" : ""} aria-label="Previous feature">‹ Prev</button>
            <select id="knFeatSel" aria-label="Choose feature">${options}</select>
            <button type="button" class="sbtn-sm" id="knNext" ${KN.featIdx >= feats.length - 1 ? "disabled" : ""} aria-label="Next feature">Next ›</button>
          </div>
          ${feats.length > 1 ? `<div class="kn-chips" role="group" aria-label="Jump to feature">${chips}</div>` : ""}
          ${activeMeta}
        </div>`;
    })() : "";

    const groupSelHTML = groups.length > 1
      ? `<select id="knGrpSel" aria-label="Filter by stakeholder group" style="width:auto;min-height:34px;padding:4px 10px;font-size:12.5px">
          <option value="All"${KN.groupFilter === "All" ? " selected" : ""}>All stakeholders</option>
          ${groups.map(g => `<option value="${esc(g)}"${KN.groupFilter === g ? " selected" : ""}>${esc(g)}</option>`).join("")}
        </select>` : "";

    // Build 5x5 Discrete matrix
    let grid = `<div class="kn-hdr" style="font-size:10px;color:var(--muted)">Has ↓ / No →</div>` +
      KANO_SHORT.map((s, i) => `<div class="kn-hdr">${KANO_EMOJI[i]}<br>${s}</div>`).join("");
    for (let fi = 0; fi < 5; fi++) {
      grid += `<div class="kn-rhdr">${KANO_EMOJI[fi]} ${KANO_SHORT[fi]}</div>`;
      for (let di = 0; di < 5; di++) {
        const cat = KANO_TABLE[KANO_ANS[fi]][di];
        const toks = (cellMap[fi + "," + di] || []).map((a, idx) =>
          `<span class="kn-tok" style="animation-delay:${idx * 60}ms" title="${esc(a.name)}${a.imp != null ? " (Imp. " + a.imp + "/10)" : ""}: ${esc(a.reason)}">${faceByName(a.name, 22) || `<span class="face" style="--sz:22px;--gc:${groupColor(a.group)};font-size:9px;font-weight:700">${esc(initials(a.name))}</span>`}</span>`
        ).join("");
        const sel = fi === sf && di === sd;
        const landed = KN.justLanded === (fi + "," + di);
        grid += `<button type="button" class="kn-cell${sel ? " sel" : ""}${landed ? " just-landed" : ""}" data-c="${cat}" data-kn-cell="${fi},${di}" title="Has: ${KANO_ANS[fi]} / No: ${KANO_ANS[di]} → ${CAT_NAME[cat]}">
          <span class="code">${cat}</span>${toks ? `<span class="kn-toks">${toks}</span>` : ""}
        </button>`;
      }
    }

    const decoderDetails = selAnswers.length
      ? selAnswers.map(a => `<div style="margin-top:6px;display:flex;gap:8px;align-items:flex-start">${faceByName(a.name, 24) || ""}<div><b>${esc(a.name)}</b> <span class="hint">(${esc(a.group || "")}${a.imp != null ? " · Imp. " + a.imp + "/10" : ""})</span>: “${esc(a.reason)}”</div></div>`).join("")
      : `<div class="hint" style="margin-top:4px">${esc(CAT_DESC[selCat])}</div>`;

    const rightTitle = KN.rightTab === "cont" ? "Continuous Kano Map" : "Better–Worse Map";
    const rightSvg = KN.rightTab === "cont"
      ? kanoContSVG(data, KN.groupFilter)
      : kanoMapSVG(data, KN.groupFilter);

    const rightFooter = KN.rightTab === "cont"
      ? (curSt && curSt.x != null
        ? `<div class="kn-decoder" style="min-height:0;margin-top:8px">
            <b>F${KN.featIdx + 1} Continuous:</b> X = <b>${curSt.x.toFixed(2)}</b>, Y = <b>${curSt.y.toFixed(2)}</b>${curSt.sdx != null ? ` · SD (${curSt.sdx.toFixed(2)}, ${curSt.sdy.toFixed(2)})` : ""}${curSt.imp != null ? ` · Importance <b>${curSt.imp.toFixed(1)}/10</b>` : ""} → <span style="color:${CAT_COL[curSt.cont]};font-weight:800">${CAT_NAME[curSt.cont] || "–"} (${curSt.cont || "–"})</span>
            <div class="hint" style="margin-top:3px">Bubble size = Importance (1–10). Dashed crosshairs = ±SD spread across personas. Click any bubble to inspect on the matrix.</div>
          </div>`
        : `<p class="hint" style="margin-top:8px">DuMouchel Continuous Map (−2…4). Bubble size shows Importance (1–10); dashed crosshairs show SD spread. Click <b>Try sample pilot</b> or run your personas.</p>`)
      : `<p class="hint" style="margin-top:8px">Discrete Better–Worse quadrants (note: Reverse answers are excluded from Better/Worse — switch to <b>Continuous</b> to see Reverse features and SD spread).</p>`;

    box.innerHTML = `
      <div class="sbar">
        <div class="sbar-left">${badge}${groupSelHTML}</div>
        <div class="sbar-right">
          ${curFeat ? `<button type="button" class="sbtn-sm" id="knReplay">${KN.playing ? "❚❚ Stop" : "▶ Replay votes"}</button>` : ""}
          ${(!data || isDemo) ? `<button type="button" class="sbtn-sm main" id="knDemoBtn">${isDemo ? "↻ Reload demo" : "▶ Try sample pilot"}</button>` : ""}
          ${isDemo ? `<button type="button" class="sbtn-sm" id="knDemoClear">Clear</button>` : ""}
        </div>
      </div>
      <div class="stage-card">
        ${KN.live ? liveProcHTML({
          persona: KN.live.persona,
          title: `${KN.live.persona?.spec?.name || "Persona"} is evaluating F${KN.live.fi + 1}: “${KN.live.feature}”`,
          sub: KN.live.q ? `Reading: “${KN.live.q.f}” & “${KN.live.q.d}” + Importance (1–10)` : "Answering Kano pair & importance…",
          step: KN.live.step,
          total: KN.live.total
        }) : ""}
        ${featNav}
        <div class="kn-layout">
          <div class="kn-box">
            <h4><span>Discrete · 5×5 Kano Matrix</span><span class="hint" style="margin:0;font-weight:500">${curSt ? `Majority: ${esc(curSt.disc)}` : "Discrete table"}</span></h4>
            <div class="kn-matrix">${grid}</div>
            <div class="kn-decoder">
              <div><b>Has feature:</b> “${KANO_ANS[sf]}” + <b>Missing:</b> “${KANO_ANS[sd]}” → <span style="color:${CAT_COL[selCat]};font-weight:800">${CAT_NAME[selCat]} (${selCat})</span></div>
              ${decoderDetails}
            </div>
          </div>
          <div class="kn-box">
            <h4>
              <span>${rightTitle}</span>
              <span class="seg" role="group">
                <button type="button" data-kn-rt="cont" aria-pressed="${KN.rightTab === "cont"}" style="min-height:28px;padding:0 10px;font-size:12px">Continuous</button>
                <button type="button" data-kn-rt="bw" aria-pressed="${KN.rightTab === "bw"}" style="min-height:28px;padding:0 10px;font-size:12px">Better–Worse</button>
              </span>
            </h4>
            ${rightSvg}
            ${rightFooter}
          </div>
        </div>
        <details class="more" style="margin-top:10px">
          <summary>How Kano categories work (theory)</summary>
          <p class="hint" style="margin-top:6px">
            <b>M (Must-be):</b> expected baseline — hurts badly if missing, does not delight when present.
            <b>P (Performance):</b> satisfaction rises linearly with execution.
            <b>A (Attractive):</b> unexpected bonus — delights when present, neutral if absent.
            <b>I (Indifferent):</b> little effect either way.
            <b>R (Reverse):</b> disliked when present — removing it increases satisfaction.
            <b>Q (Questionable):</b> contradictory pair (check question wording).
          </p>
        </details>
      </div>`;

    // Bind events
    const gsel = $("knGrpSel");
    if (gsel) gsel.onchange = (e) => { KN.groupFilter = e.target.value; renderKanoStage(); };
    const pickFeat = (idx) => {
      knStop();
      KN.featIdx = Math.max(0, Math.min(feats.length - 1, idx));
      const fr = feats[KN.featIdx];
      if (fr && fr.answers.length) {
        const a0 = fr.answers[0];
        const fi = KANO_ANS.indexOf(normKanoAns(a0.functional)), di = KANO_ANS.indexOf(normKanoAns(a0.dysfunctional));
        if (fi >= 0 && di >= 0) KN.selCell = [fi, di];
      }
      renderKanoStage();
    };
    const fsel = $("knFeatSel");
    if (fsel) fsel.onchange = (e) => pickFeat(+e.target.value);
    const fprev = $("knPrev");
    if (fprev) fprev.onclick = () => pickFeat(KN.featIdx - 1);
    const fnext = $("knNext");
    if (fnext) fnext.onclick = () => pickFeat(KN.featIdx + 1);
    box.querySelectorAll("[data-kn-feat]").forEach(b => b.onclick = () => pickFeat(+b.dataset.knFeat));
    box.querySelectorAll("[data-kn-cell]").forEach(b => b.onclick = () => {
      KN.selCell = b.dataset.knCell.split(",").map(Number);
      renderKanoStage();
    });
    box.querySelectorAll("[data-kn-rt]").forEach(b => b.onclick = () => {
      KN.rightTab = b.dataset.knRt;
      renderKanoStage();
    });
    box.querySelectorAll("[data-kn-pin]").forEach(g => g.onclick = () => {
      KN.featIdx = +g.dataset.knPin;
      renderKanoStage();
    });
    const demoBtn = $("knDemoBtn");
    if (demoBtn) demoBtn.onclick = () => {
      knStop();
      KN.demo = makeKanoDemo();
      KN.featIdx = 0;
      KN.groupFilter = "All";
      knReplay();
      window.PIXEL_OFFICE?.onKano({ phase: "answered", persona: S.personas[0], step: 1, total: 3, answer: { cat: "A" } });
    };
    const demoClr = $("knDemoClear");
    if (demoClr) demoClr.onclick = () => { knStop(); KN.demo = null; KN.groupFilter = "All"; renderKanoStage(); };
    const repBtn = $("knReplay");
    if (repBtn) repBtn.onclick = () => KN.playing ? knStop(true) : knReplay();
  }

  function knStop(rerender) {
    clearTimeout(KN.timer);
    KN.playing = false;
    KN.playLimit = null;
    if (rerender) renderKanoStage();
  }

  function knReplay() {
    knStop();
    const { data } = kanoSource();
    if (!data || !data.features.length) return;
    const fr = data.features[KN.featIdx];
    const list = fr ? fr.answers.filter(a => KN.groupFilter === "All" || (a.group || "No group") === KN.groupFilter) : [];
    if (!list.length) return;
    KN.playing = true;
    KN.playLimit = 0;
    const tick = () => {
      if (!KN.playing) return;
      KN.playLimit++;
      const a = list[KN.playLimit - 1];
      if (a) {
        const fi = KANO_ANS.indexOf(normKanoAns(a.functional)), di = KANO_ANS.indexOf(normKanoAns(a.dysfunctional));
        if (fi >= 0 && di >= 0) KN.selCell = [fi, di];
      }
      renderKanoStage();
      if (KN.playLimit >= list.length) {
        KN.playing = false;
        KN.playLimit = null;
        return;
      }
      KN.timer = setTimeout(tick, 950);
    };
    tick();
  }

  /* ============================================================================
     3. FUZZY DELPHI CONVERGENCE ARENA
     ============================================================================ */
  const FD = {
    candIdx: 0,
    roundPos: 0,       // continuous float 0 .. rounds-1 for smooth morphing!
    cutoff: 6.8,
    animating: false,
    raf: null,
    demo: null,
    sandboxTri: [4, 7, 9],
    live: null
  };

  function makeFdDemo() {
    const ps = S.personas.length ? S.personas : [
      { spec: { name: "Lin Yu-ting" }, group: "first-year undergraduates" },
      { spec: { name: "Dr. Chen Wei-ming" }, group: "EMI lecturers" },
      { spec: { name: "Arif Pratama" }, group: "international graduate students" },
      { spec: { name: "Huang Mei-ling" }, group: "university IT and privacy staff" }
    ];
    const cands = fdCands();
    const list = cands.length ? cands.slice(0, 6) : [
      "Chat data privacy", "Builds students' own thinking", "Shows sources",
      "Works in English and Chinese", "Integrity checks on assignments", "Provider brand"
    ];
    // Generate realistic 3-round converging triangles (with mild persistent disagreement on integrity checks)
    const r1Base = [
      [[6, 8, 9], [5, 7, 9], [8, 9, 10], [9, 10, 10]],
      [[3, 5, 7], [9, 10, 10], [6, 8, 9], [5, 7, 8]],
      [[7, 9, 10], [8, 9, 10], [8, 9, 10], [7, 8, 9]],
      [[6, 8, 9], [4, 6, 8], [9, 10, 10], [5, 6, 8]],
      [[1, 2, 4], [8, 9, 10], [1, 3, 5], [5, 7, 8]],
      [[2, 3, 5], [1, 2, 4], [1, 3, 4], [3, 5, 6]]
    ];
    const rounds = [0, 1, 2].map(rIdx => {
      const answers = ps.map((p, pi) => {
        const t = list.map((c, ci) => {
          const base = r1Base[ci % r1Base.length][pi % 4];
          if (rIdx === 0) return base.slice();
          // Pull toward round-0 average by 42% (r2) and 68% (r3), less on item 4 (stubborn conflict!)
          const pull = ci === 4 ? (rIdx === 1 ? 0.16 : 0.28) : (rIdx === 1 ? 0.44 : 0.72);
          const avg0 = [0, 1, 2].map(j => mean(ps.map((_, k) => r1Base[ci % r1Base.length][k % 4][j])));
          return base.map((v, j) => +(v + (avg0[j] - v) * pull).toFixed(2));
        });
        return { name: p.spec.name, group: p.group, t, fixed: list.map(() => false), reasons: list.map(() => `Round ${rIdx + 1} expert judgment`) };
      });
      const avg = list.map((_, ci) => [0, 1, 2].map(j => mean(answers.map(a => a.t[ci][j]))));
      return { answers, avg };
    });
    return { isDemo: true, model: "Interactive Demo", candidates: list, rounds };
  }

  function fdSource() {
    if (S.fd.results && S.fd.results.rounds.length && S.fd.results.rounds[0].avg) return { data: S.fd.results, isDemo: false };
    if (FD.demo) return { data: FD.demo, isDemo: true };
    return { data: null, isDemo: false };
  }

  function fdInterpRound(data, pos) {
    const valid = data.rounds.filter(r => r.avg && r.answers.length);
    if (!valid.length) return null;
    const clamped = Math.max(0, Math.min(valid.length - 1, pos));
    const i0 = Math.floor(clamped), i1 = Math.min(valid.length - 1, i0 + 1), f = clamped - i0;
    const r0 = valid[i0], r1 = valid[i1];
    const lerp = (a, b) => a + (b - a) * f;
    const answers = r0.answers.map((a0, k) => {
      const a1 = r1.answers[k] || a0;
      return {
        name: a0.name, group: a0.group,
        t: a0.t.map((tri, ci) => tri.map((v, j) => lerp(v, (a1.t[ci] || tri)[j])))
      };
    });
    const avg = r0.avg.map((tri, ci) => tri.map((v, j) => lerp(v, (r1.avg[ci] || tri)[j])));
    return { answers, avg, count: valid.length };
  }

  function fdEnsureMount() {
    const panel = $("p-fd");
    if (!panel || $("fdstage")) return;
    const div = document.createElement("div");
    div.id = "fdstage";
    div.className = "istage";
    panel.insertBefore(div, $("fdres"));
  }

  function fdTrianglesSVG(experts, avg, cutoff) {
    const W = 540, H = 225, L = 28, R = 24, BASE = 186, TOP = 42;
    const X = (v) => L + ((v - 1) / 9) * (W - L - R);
    let g = "";
    // Grid ticks 1..10
    for (let v = 1; v <= 10; v++) {
      const x = X(v);
      g += `<line x1="${x.toFixed(1)}" y1="${TOP - 6}" x2="${x.toFixed(1)}" y2="${BASE}" stroke="#F0EDE8"/>
            <text x="${x.toFixed(1)}" y="${BASE + 18}" text-anchor="middle" font-size="11.5" fill="#777" font-weight="600">${v}</text>`;
    }
    // Cut-off line
    if (cutoff != null) {
      const cx = X(cutoff);
      g += `<line x1="${cx.toFixed(1)}" y1="${TOP - 16}" x2="${cx.toFixed(1)}" y2="${BASE + 4}" stroke="#B3261E" stroke-width="1.8" stroke-dasharray="5 4"/>
            <text x="${cx.toFixed(1)}" y="${TOP - 20}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#B3261E">Cut-off ${cutoff.toFixed(1)}</text>`;
    }
    // Expert triangles + pull arrows to panel mean
    const avgPeakX = X(avg[1]);
    experts.forEach((ex, idx) => {
      const [l, m, u] = ex.tri;
      const col = ex.color || groupColor(ex.group);
      const px = X(m);
      const py = TOP + 24 + (idx % 3) * 14;
      g += `<polygon points="${X(l).toFixed(1)},${BASE} ${px.toFixed(1)},${py} ${X(u).toFixed(1)},${BASE}" fill="${col}" fill-opacity="0.14" stroke="${col}" stroke-width="2"/>`;
      // Pull vector toward panel average peak
      if (Math.abs(px - avgPeakX) > 16) {
        const dir = avgPeakX > px ? 1 : -1;
        g += `<line x1="${(px + dir * 10).toFixed(1)}" y1="${py}" x2="${(avgPeakX - dir * 8).toFixed(1)}" y2="${py}" stroke="${col}" stroke-width="1.3" stroke-dasharray="3 3" opacity="0.65"/>`;
      }
      g += `<circle cx="${px.toFixed(1)}" cy="${py}" r="6" fill="${col}" stroke="#fff" stroke-width="2"><title>${esc(ex.name)}: (${l.toFixed(1)}, ${m.toFixed(1)}, ${u.toFixed(1)})</title></circle>`;
      g += `<text x="${px.toFixed(1)}" y="${py - 10}" text-anchor="middle" font-size="10" font-weight="700" fill="${col}">${esc(ex.short)}</text>`;
    });
    // Panel average bold triangle
    g += `<polygon points="${X(avg[0]).toFixed(1)},${BASE} ${avgPeakX.toFixed(1)},${TOP + 4} ${X(avg[2]).toFixed(1)},${BASE}" fill="#E39D2D" fill-opacity="0.28" stroke="#2B2B2B" stroke-width="3"/>
          <circle cx="${avgPeakX.toFixed(1)}" cy="${TOP + 4}" r="5.5" fill="#2B2B2B"/>
          <text x="${avgPeakX.toFixed(1)}" y="${TOP - 5}" text-anchor="middle" font-size="11" font-weight="800" fill="#2B2B2B">Panel avg (${avg.map(v => v.toFixed(1)).join(", ")})</text>`;
    g += `<line x1="${L}" y1="${BASE}" x2="${W - R}" y2="${BASE}" stroke="#2B2B2B" stroke-width="1.5"/>`;
    return `<svg class="fd-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Fuzzy Delphi triangular convergence chart">${g}</svg>`;
  }

  function renderFdStage() {
    fdEnsureMount();
    const box = $("fdstage");
    if (!box) return;
    const { data, isDemo } = fdSource();
    const badge = !data
      ? `<span class="sbadge">Interactive Triangle Sandbox</span>`
      : isDemo ? `<span class="sbadge demo"><i></i>Interactive 3-Round Demo</span>`
      : `<span class="sbadge live"><i></i>Live AI Panel</span>`;

    if (!data) {
      // Pure hands-on single-triangle explorer before AI or Demo
      const [l, m, u] = FD.sandboxTri;
      const avgScore = mean([l, m, u]);
      const experts = [{ name: "Your estimate", short: "You", tri: [l, m, u], color: "#4C5FD5" }];
      box.innerHTML = `
        <div class="sbar">
          <div class="sbar-left">${badge}</div>
          <div class="sbar-right"><button type="button" class="sbtn-sm main" id="fdDemoBtn">▶ Try 3-round convergence demo</button></div>
        </div>
        <div class="stage-card">
          ${FD.live ? liveProcHTML({
            persona: FD.live.persona,
            title: `Round ${FD.live.round} of ${FD.live.rounds}: ${FD.live.persona?.spec?.name || "Expert"} is rating candidates…`,
            sub: FD.live.round > 1 ? "Reviewing the previous panel average and reconsidering fuzzy triangles (l, m, u)…" : "Estimating lowest, most likely, and highest scores (1–10)…",
            step: FD.live.step,
            total: FD.live.total
          }) : ""}
          <div class="fd-canvas-box">
            ${fdTrianglesSVG(experts, [l, m, u], null)}
            <div class="fd-try">
              <div style="font-size:13px;font-weight:700">Try building a Fuzzy Triangle (l ≤ m ≤ u): <span style="color:var(--acc-ink)">(${l}, ${m}, ${u}) · Defuzzified mean = ${avgScore.toFixed(2)}</span></div>
              <div class="fd-try-grid">
                <label>Lowest acceptable (l = ${l})<input type="range" id="fdSL" min="1" max="10" step="0.5" value="${l}"></label>
                <label>Most likely (m = ${m})<input type="range" id="fdSM" min="1" max="10" step="0.5" value="${m}"></label>
                <label>Highest acceptable (u = ${u})<input type="range" id="fdSU" min="1" max="10" step="0.5" value="${u}"></label>
              </div>
            </div>
          </div>
        </div>`;
      $("fdDemoBtn").onclick = () => {
        FD.demo = makeFdDemo();
        FD.candIdx = 0;
        FD.roundPos = 0;
        renderFdStage();
        fdAnimateTo(FD.demo.rounds.length - 1);
        window.PIXEL_OFFICE?.onFd({ phase: "thinking", round: 1, rounds: FD.demo.rounds.length, persona: S.personas[0], step: 1, total: FD.demo.rounds.length, k: 1 });
      };
      const bindS = (id, idx) => {
        $(id).oninput = (e) => {
          const val = +e.target.value;
          FD.sandboxTri[idx] = val;
          if (idx === 0) { if (FD.sandboxTri[1] < val) FD.sandboxTri[1] = val; if (FD.sandboxTri[2] < val) FD.sandboxTri[2] = val; }
          if (idx === 1) { if (FD.sandboxTri[0] > val) FD.sandboxTri[0] = val; if (FD.sandboxTri[2] < val) FD.sandboxTri[2] = val; }
          if (idx === 2) { if (FD.sandboxTri[1] > val) FD.sandboxTri[1] = val; if (FD.sandboxTri[0] > val) FD.sandboxTri[0] = val; }
          renderFdStage();
        };
      };
      bindS("fdSL", 0); bindS("fdSM", 1); bindS("fdSU", 2);
      return;
    }

    const interp = fdInterpRound(data, FD.roundPos);
    if (!interp) return;
    if (FD.candIdx >= data.candidates.length) FD.candIdx = 0;
    const ci = FD.candIdx;
    const curAvg = interp.avg[ci];
    const experts = interp.answers.map(a => ({
      name: a.name, group: a.group,
      short: a.name.split(/\s+/).pop(),
      tri: a.t[ci]
    }));
    const spread = mean(experts.map(e => mean(e.tri.map((v, j) => Math.abs(curAvg[j] - v)))));
    const score = mean(curAvg);
    const maxSpread = 3.5;
    const spreadPct = Math.min(100, Math.round((spread / maxSpread) * 100));

    // Candidate ranking using current interpolated round
    const ranked = data.candidates.map((c, idx) => ({
      idx, name: c, score: mean(interp.avg[idx]),
      spread: mean(interp.answers.map(a => mean(a.t[idx].map((v, j) => Math.abs(interp.avg[idx][j] - v)))))
    })).sort((a, b) => b.score - a.score);
    const keptCount = ranked.filter(r => r.score >= FD.cutoff).length;

    const roundBtns = Array.from({ length: interp.count }, (_, r) =>
      `<button type="button" class="pill${Math.round(FD.roundPos) === r ? " on" : ""}" data-fd-r="${r}">Round ${r + 1}</button>`
    ).join("");

    box.innerHTML = `
      <div class="sbar">
        <div class="sbar-left">${badge}
          <div style="display:flex;gap:6px;align-items:center">${roundBtns}</div>
          ${interp.count > 1 ? `<button type="button" class="sbtn-sm main" id="fdAnimBtn">${FD.animating ? "❚❚ Animating…" : "▶ Animate convergence"}</button>` : ""}
        </div>
        <div class="sbar-right">
          ${isDemo ? `<button type="button" class="sbtn-sm" id="fdDemoClear">Back to sandbox</button>` : ""}
        </div>
      </div>
      <div class="stage-card">
        ${FD.live ? liveProcHTML({
          persona: FD.live.persona,
          title: `Round ${FD.live.round} of ${FD.live.rounds}: ${FD.live.persona?.spec?.name || "Expert"} is rating (${FD.live.k}/${FD.live.of})…`,
          sub: FD.live.round > 1 ? "Comparing own triangle against panel average and updating…" : "Building triangular fuzzy estimates (l, m, u) for every candidate…",
          step: FD.live.step,
          total: FD.live.total
        }) : ""}
        <div class="fd-arena">
          <div class="fd-canvas-box">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px">
              <b style="font-family:var(--display);font-size:15px">${esc(data.candidates[ci])}</b>
              <span class="hint" style="margin:0">Round ${(FD.roundPos + 1).toFixed(FD.animating ? 1 : 0)} of ${interp.count}</span>
            </div>
            <div id="fdSvgWrap">${fdTrianglesSVG(experts, curAvg, FD.cutoff)}</div>
            <div class="fd-stats">
              <div class="fd-stat"><b>${score.toFixed(2)}</b><span>Defuzzified mean (1–10)</span></div>
              <div class="fd-stat">
                <b>${spread.toFixed(2)}</b>
                <span>Panel spread ${spread < 1.0 ? "· strong consensus" : spread < 1.8 ? "· converging" : "· wide split"}</span>
                <div class="fd-meter"><i style="width:${spreadPct}%"></i></div>
              </div>
              <div class="fd-stat"><b style="color:${score >= FD.cutoff ? "var(--ok)" : "var(--brick)"}">${score >= FD.cutoff ? "Keep ✓" : "Drop ✕"}</b><span>vs cut-off ${FD.cutoff.toFixed(1)}</span></div>
            </div>
          </div>
          <div class="fd-rank-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <b style="font-family:var(--display);font-size:14px">Cut-off Filter</b>
              <span class="fd-tag keep">Kept: ${keptCount} of ${ranked.length}</span>
            </div>
            <div class="kn-slider-row" style="margin-top:6px">
              <span>Threshold:</span>
              <input type="range" id="fdCut" min="1" max="10" step="0.1" value="${FD.cutoff}" aria-label="Keep or drop threshold">
              <b style="min-width:2.5em;text-align:right">${FD.cutoff.toFixed(1)}</b>
            </div>
            <div class="fd-rank-list">
              ${ranked.map(r => {
                const keep = r.score >= FD.cutoff;
                return `<div class="fd-ritem${r.idx === ci ? " sel" : ""}${keep ? "" : " drop"}" data-fd-c="${r.idx}">
                  <span style="font-size:13px;font-weight:600">${esc(r.name)}</span>
                  <span class="fd-tag ${keep ? "keep" : "drop"}">${r.score.toFixed(2)} ${keep ? "✓" : "✕"}</span>
                  <div class="bar-bg">
                    <div class="bar-fill" style="width:${((r.score - 1) / 9 * 100).toFixed(1)}%"></div>
                    <i class="cut-mark" style="left:${((FD.cutoff - 1) / 9 * 100).toFixed(1)}%"></i>
                  </div>
                </div>`;
              }).join("")}
            </div>
          </div>
        </div>
      </div>`;

    box.querySelectorAll("[data-fd-r]").forEach(b => b.onclick = () => fdAnimateTo(+b.dataset.fdR));
    box.querySelectorAll("[data-fd-c]").forEach(el => el.onclick = () => { FD.candIdx = +el.dataset.fdC; renderFdStage(); });
    const animBtn = $("fdAnimBtn");
    if (animBtn) animBtn.onclick = () => {
      if (FD.animating) { cancelAnimationFrame(FD.raf); FD.animating = false; renderFdStage(); return; }
      FD.roundPos = 0;
      fdAnimateTo(interp.count - 1, true);
    };
    const cut = $("fdCut");
    if (cut) cut.oninput = (e) => { FD.cutoff = +e.target.value; renderFdStage(); };
    const clr = $("fdDemoClear");
    if (clr) clr.onclick = () => { cancelAnimationFrame(FD.raf); FD.animating = false; FD.demo = null; renderFdStage(); };
  }

  function fdAnimateTo(targetRound, fullSweep) {
    cancelAnimationFrame(FD.raf);
    if (reduceMotion()) { FD.roundPos = targetRound; FD.animating = false; renderFdStage(); return; }
    const start = FD.roundPos;
    const dist = Math.abs(targetRound - start);
    if (dist < 0.01) { FD.roundPos = targetRound; FD.animating = false; renderFdStage(); return; }
    const dur = (fullSweep ? 1100 : 750) * Math.max(1, dist);
    const t0 = performance.now();
    FD.animating = true;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      FD.roundPos = start + (targetRound - start) * ease;
      renderFdStage();
      if (p < 1) FD.raf = requestAnimationFrame(tick);
      else { FD.roundPos = targetRound; FD.animating = false; renderFdStage(); }
    };
    FD.raf = requestAnimationFrame(tick);
  }

  /* ============================================================================
     4. AHP BALANCE SCALE & CONSISTENCY GAUGE
     ============================================================================ */
  const AHP = {
    mode: "sandbox",   // "sandbox" | "combined" | "group:<g>" | "person:<idx>"
    pairIdx: 0,
    sandboxVals: {},   // "i,j" -> signed int -8..+8 (0 = equal; negative = left wins; positive = right wins)
    demo: null,
    playing: false,
    timer: null,
    live: null
  };

  function signedToSaaty(v) {
    // v in -8..+8: -8 => A is 9x B (val 9); 0 => 1; +8 => B is 9x A (val 1/9)
    if (v === 0) return 1;
    return v < 0 ? (1 - v) : 1 / (1 + v);
  }
  function saatyToSigned(val) {
    if (Math.abs(val - 1) < 0.05) return 0;
    return val > 1 ? -Math.min(8, Math.round(val) - 1) : Math.min(8, Math.round(1 / val) - 1);
  }

  function makeAhpDemo() {
    const crit = ahpCrit().length >= 2 ? ahpCrit() : ["Builds my own thinking", "Privacy of my chats", "Shows where answers come from"];
    const n = crit.length, P = pairsOf(n);
    const ps = S.personas.length ? S.personas : [
      { spec: { name: "Lin Yu-ting" }, group: "first-year undergraduates" },
      { spec: { name: "Dr. Chen Wei-ming" }, group: "EMI lecturers" },
      { spec: { name: "Arif Pratama" }, group: "international graduate students" },
      { spec: { name: "Huang Mei-ling" }, group: "university IT and privacy staff" }
    ];
    // Contrasting stakeholder profiles (first 3 pairs: 0v1, 0v2, 1v2) — person 2 intentionally mildly inconsistent so CR filter shines!
    const profiles = [
      // Undergrad: Privacy & Sources over Thinking
      [1/5, 1/4, 2],
      // Lecturer: Thinking strongly over Privacy & Sources
      [7, 4, 1/3],
      // Grad student: Sources & Privacy strongly, slight inconsistency if n>=3
      [1/3, 4, 6],
      // IT Staff: Privacy overwhelmingly #1
      [1/9, 1/2, 8]
    ];
    const reasons = [
      "As a student, I fear being watched and need exact course sources before exams.",
      "Struggling to think independently is the core mission of a university.",
      "I value both transparency and privacy — wait, comparing all three shows a real tension!",
      "Under Taiwan's PDPA, student data privacy outweighs convenience every time."
    ];
    const people = ps.map((p, pi) => {
      const prof = profiles[pi % profiles.length];
      const M = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? 1 : 1));
      const answers = [];
      P.forEach(([i, j], k) => {
        const v = prof[k % prof.length] || 1;
        M[i][j] = v; M[j][i] = 1 / v;
        const more = v > 1.05 ? crit[i] : v < 0.95 ? crit[j] : "Equal";
        const how = v > 1.05 ? Math.round(v) : v < 0.95 ? Math.round(1 / v) : 1;
        answers.push({ a: crit[i], b: crit[j], more, how, reason: reasons[pi % reasons.length] });
      });
      return Object.assign({ name: p.spec.name, group: p.group, M, answers }, ahpCalc(M));
    });
    return { isDemo: true, model: "Interactive Demo", goal: S.ahp.goal || "Choosing what matters most", criteria: crit, people };
  }

  function ahpSource() {
    if (S.ahp.results && S.ahp.results.people.length) return { data: S.ahp.results, isDemo: false };
    if (AHP.demo) return { data: AHP.demo, isDemo: true };
    return { data: null, isDemo: false };
  }

  function saatyWord(ratio) {
    if (ratio <= 1) return "Equal";
    if (ratio === 2) return "Slightly more";
    if (ratio === 3) return "Moderately more";
    if (ratio === 4) return "Moderate to strong";
    if (ratio === 5) return "Strongly more";
    if (ratio === 6) return "Strong to very strong";
    if (ratio === 7) return "Very strongly more";
    if (ratio === 8) return "Very strong to extreme";
    return "Extremely more";
  }

  function ahpBalanceSVG(nameA, nameB, signedVal) {
    // Minimal precision architectural ratio beam (no cartoonish pans or loud colors)
    const angle = (signedVal / 8) * 14; // subtle refined -14deg .. +14deg
    const ratio = signedVal === 0 ? 1 : Math.abs(signedVal) + 1;
    const winA = signedVal < 0, winB = signedVal > 0;
    const cx = 210, cy = 54, arm = 148;
    const rA = winA ? 7 + (ratio / 9) * 9 : Math.max(5.5, 9 - (ratio / 9) * 3.5);
    const rB = winB ? 7 + (ratio / 9) * 9 : Math.max(5.5, 9 - (ratio / 9) * 3.5);

    return `
      <svg class="ahp-svg" viewBox="0 0 420 108" role="img" aria-label="Pairwise ratio balance beam">
        <!-- horizon hairline -->
        <line x1="28" y1="${cy}" x2="392" y2="${cy}" stroke="#ECE9E3" stroke-width="1" stroke-dasharray="3 4"/>
        <!-- minimal fulcrum stem -->
        <line x1="${cx}" y1="${cy}" x2="${cx}" y2="96" stroke="#D8D4CD" stroke-width="1.5"/>
        <line x1="184" y1="96" x2="236" y2="96" stroke="#2B2B2B" stroke-width="2" stroke-linecap="round"/>
        <!-- pivoting precision beam + proportional weight nodes -->
        <g class="ahp-beam-g" style="transition:transform .5s cubic-bezier(.22,1,.36,1);transform-origin:${cx}px ${cy}px;transform:rotate(${angle.toFixed(1)}deg)">
          <line x1="${cx - arm}" y1="${cy}" x2="${cx + arm}" y2="${cy}" stroke="#2B2B2B" stroke-width="2.2" stroke-linecap="round"/>
          <!-- Left weight disc -->
          <circle cx="${cx - arm}" cy="${cy}" r="${rA.toFixed(1)}" fill="${winA ? "#E39D2D" : "#FFFFFF"}" stroke="${winA ? "#C4871F" : "#B8B3AC"}" stroke-width="2"/>
          <!-- Right weight disc -->
          <circle cx="${cx + arm}" cy="${cy}" r="${rB.toFixed(1)}" fill="${winB ? "#2B2B2B" : "#FFFFFF"}" stroke="${winB ? "#2B2B2B" : "#B8B3AC"}" stroke-width="2"/>
        </g>
        <!-- center pivot jewel -->
        <circle cx="${cx}" cy="${cy}" r="4.5" fill="#FFFFFF" stroke="#2B2B2B" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="1.8" fill="#E39D2D"/>
      </svg>`;
  }

  function ahpConsistencyHTML(res, nCrit) {
    const cr = res.CR || 0;
    const clamped = Math.max(0, Math.min(0.30, cr));
    const pct = (clamped / 0.30) * 100;
    const bad = cr > 0.10;
    const pillTxt = nCrit < 3 ? "Need ≥ 3 criteria" : bad ? "Inconsistent" : "Consistent";
    return `
      <div class="ahp-cr-box">
        <div class="ahp-cr-head">
          <span class="ahp-sec-lbl" style="margin:0">Consistency ratio (CR)</span>
          <span style="display:flex;align-items:center;gap:8px">
            <span class="ahp-cr-val${bad ? " bad" : ""}">${cr.toFixed(3)}</span>
            <span class="ahp-cr-pill ${bad ? "bad" : "ok"}">${pillTxt}</span>
          </span>
        </div>
        <div class="ahp-cr-track" role="img" aria-label="Consistency ratio ${cr.toFixed(3)}, threshold 0.10">
          <span class="ahp-cr-limit" title="Saaty threshold 0.10"></span>
          <span class="ahp-cr-dot ${bad ? "bad" : "ok"}" style="left:${pct.toFixed(1)}%"></span>
        </div>
        <div class="ahp-cr-scale">
          <span>0.00</span>
          <span style="margin-left:-16%">0.10 limit</span>
          <span>0.30+</span>
        </div>
        <div class="ahp-cr-meta">λmax ${fmt(res.lambda, 2)} · CI ${fmt(res.CI, 3)}${bad ? " · circular preference detected (A > B > C > A)" : " · acceptable when CR ≤ 0.10"}</div>
      </div>`;
  }

  function ahpEnsureMount() {
    const panel = $("p-ahp");
    if (!panel || $("ahpstage")) return;
    const div = document.createElement("div");
    div.id = "ahpstage";
    div.className = "istage";
    panel.insertBefore(div, $("ahpres"));
  }

  function renderAhpStage() {
    ahpEnsureMount();
    const box = $("ahpstage");
    if (!box) return;
    const { data, isDemo } = ahpSource();
    const crit = data ? data.criteria : ahpCrit();
    if (crit.length < 2) {
      box.innerHTML = `<div class="empty"><b>Add at least two criteria</b> above to use the AHP pairwise visualizer.</div>`;
      return;
    }
    const n = crit.length, P = pairsOf(n);
    if (AHP.pairIdx >= P.length) AHP.pairIdx = 0;

    // Auto-switch to combined when real data first arrives
    if (data && AHP.mode === "sandbox" && AHP._autoSwitched !== data.at) {
      AHP.mode = "combined";
      AHP._autoSwitched = data.at || "demo";
    }
    if (!data) AHP.mode = "sandbox";

    // Build active matrix M + clean editorial note
    let M, res, quoteHTML = "", editable = false;
    if (AHP.mode === "sandbox" || !data) {
      editable = true;
      M = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? 1 : 1));
      P.forEach(([i, j]) => {
        const s = AHP.sandboxVals[i + "," + j] ?? 0;
        const v = signedToSaaty(s);
        M[i][j] = v; M[j][i] = 1 / v;
      });
      res = ahpCalc(M);
      quoteHTML = `<div class="ahp-quote"><div class="ahp-quote-inner"><div><b>What-if sandbox.</b> Drag the Saaty scale slider to adjust this pair and observe how weights and consistency update immediately.</div></div></div>`;
    } else if (AHP.mode === "combined") {
      const used = S.ahp.onlyConsistent ? data.people.filter(p => p.CR <= 0.10) : data.people;
      const agg = ahpAggregate(used.length ? used : data.people);
      M = agg.M; res = agg;
      quoteHTML = `<div class="ahp-quote"><div class="ahp-quote-inner"><div><b>Combined geometric mean</b> across ${(used.length || data.people.length)} personas. Switch <b>View as</b> above to compare stakeholder groups or individual respondents.</div></div></div>`;
    } else if (AHP.mode.startsWith("group:")) {
      const grp = AHP.mode.slice(6);
      const sub = data.people.filter(p => (p.group || "No group") === grp);
      const agg = ahpAggregate(sub.length ? sub : data.people);
      M = agg.M; res = agg;
      quoteHTML = `<div class="ahp-quote"><div class="ahp-quote-inner"><span class="dot" style="width:10px;height:10px;border-radius:50%;background:${groupColor(grp)};margin-top:5px;flex:none"></span><div><b>${esc(grp)}</b> (${sub.length} persona${sub.length > 1 ? "s" : ""}). Compare this group’s priority ranking against other groups.</div></div></div>`;
    } else if (AHP.mode.startsWith("person:")) {
      const p = data.people[+AHP.mode.slice(7)] || data.people[0];
      M = p.M; res = p;
      const ans = p.answers[AHP.pairIdx];
      quoteHTML = `<div class="ahp-quote"><div class="ahp-quote-inner">${faceByName(p.name, 32) || ""}<div><b>${esc(p.name)}</b> <span class="hint">· ${esc(p.group || "")}</span><br>${ans ? `“${esc(ans.reason)}”` : ""}</div></div></div>`;
    }

    const [ia, ib] = P[AHP.pairIdx];
    const curSigned = editable ? (AHP.sandboxVals[ia + "," + ib] ?? 0) : saatyToSigned(M[ia][ib]);
    const ratio = curSigned === 0 ? 1 : Math.abs(curSigned) + 1;
    const winA = curSigned < 0, winB = curSigned > 0;
    const ratioLabel = curSigned === 0 ? "1 : 1" : winA ? `${ratio} : 1` : `1 : ${ratio}`;

    const badge = editable
      ? `<span class="sbadge">Sandbox</span>`
      : isDemo ? `<span class="sbadge demo"><i></i>Example</span>`
      : `<span class="sbadge live"><i></i>Live AI</span>`;

    // Compact Perspective & Pair dropdowns
    let perspOpts = `<option value="sandbox"${AHP.mode === "sandbox" ? " selected" : ""}>What-if Sandbox</option>`;
    if (data) {
      perspOpts += `<option value="combined"${AHP.mode === "combined" ? " selected" : ""}>Combined group (geometric mean)</option>`;
      const groups = [...new Set(data.people.map(p => p.group || "No group"))];
      if (groups.length > 1) {
        perspOpts += `<optgroup label="Stakeholder groups">` +
          groups.map(g => `<option value="group:${esc(g)}"${AHP.mode === "group:" + g ? " selected" : ""}>${esc(g)}</option>`).join("") +
          `</optgroup>`;
      }
      perspOpts += `<optgroup label="Personas">` +
        data.people.map((p, idx) => `<option value="person:${idx}"${AHP.mode === "person:" + idx ? " selected" : ""}>${esc(p.name)}${p.CR > 0.10 ? " (CR > 0.10)" : ""}</option>`).join("") +
        `</optgroup>`;
    }

    const pairOpts = P.map(([a, b], idx) =>
      `<option value="${idx}"${idx === AHP.pairIdx ? " selected" : ""}>Pair ${idx + 1}: ${esc(crit[a])} vs ${esc(crit[b])}</option>`
    ).join("");

    // Ranked clean monochrome + amber priority weights
    const ranked = crit.map((c, idx) => ({ name: c, w: res.w[idx] })).sort((a, b) => b.w - a.w);
    const maxW = Math.max(0.01, ranked[0]?.w || 1);
    const weightsHTML = ranked.map((item, rankIdx) => {
      const pct = item.w * 100;
      const barOp = rankIdx === 0 ? 1 : Math.max(0.32, 0.88 - rankIdx * 0.16);
      return `<div class="ahp-wrow${rankIdx === 0 ? " top" : ""}">
        <div class="ahp-whead">
          <span><span class="rk">${String(rankIdx + 1).padStart(2, "0")}</span><span class="nm">${esc(item.name)}</span></span>
          <span class="pct">${pct.toFixed(1)}%</span>
        </div>
        <div class="ahp-wbar"><i style="width:${(item.w / maxW * 100).toFixed(1)}%;${rankIdx === 0 ? "" : `opacity:${barOp.toFixed(2)}`}"></i></div>
      </div>`;
    }).join("");

    box.innerHTML = `
      <div class="sbar">
        <div class="sbar-left">${badge}</div>
        <div class="sbar-right">
          ${editable && n >= 3 ? `<button type="button" class="sbtn-sm warn" id="ahpBreakCR">Test inconsistency</button>` : ""}
          ${P.length > 1 ? `<button type="button" class="sbtn-sm" id="ahpReplay">${AHP.playing ? "Stop" : "Replay pairs"}</button>` : ""}
          ${(!data || isDemo) ? `<button type="button" class="sbtn-sm main" id="ahpDemoBtn">${isDemo ? "Reload example" : "Load example"}</button>` : ""}
          ${isDemo ? `<button type="button" class="sbtn-sm" id="ahpDemoClear">Clear</button>` : ""}
        </div>
      </div>
      <div class="stage-card">
        ${AHP.live ? liveProcHTML({
          persona: AHP.live.persona,
          title: `${AHP.live.persona?.spec?.name || "Persona"} is weighing pairwise comparisons…`,
          sub: `Comparing ${P.length} criteria pairs on Saaty’s 1–9 scale and checking consistency (CR)…`,
          step: AHP.live.step,
          total: AHP.live.total
        }) : ""}
        <div class="ahp-ctrl-bar">
          <div class="ahp-ctrl-grp">
            <label for="ahpPerspSel">View as</label>
            <select id="ahpPerspSel">${perspOpts}</select>
          </div>
          <div class="ahp-ctrl-grp">
            <label for="ahpPairSel">Pair</label>
            <select id="ahpPairSel">${pairOpts}</select>
          </div>
        </div>
        <div class="ahp-arena">
          <div class="ahp-scale-box${AHP.live ? " weighing" : ""}">
            <div class="ahp-pair-head">
              <span class="ahp-crit${winA ? " win" : ""}">${esc(crit[ia])}</span>
              <div class="ahp-ratio-readout">
                <b>${ratioLabel}</b>
                <span>${saatyWord(ratio)}</span>
              </div>
              <span class="ahp-crit right${winB ? " win" : ""}">${esc(crit[ib])}</span>
            </div>
            ${ahpBalanceSVG(crit[ia], crit[ib], curSigned)}
            <div class="ahp-slider-wrap">
              <input type="range" id="ahpSlide" min="-8" max="8" step="1" value="${curSigned}" ${editable ? "" : "disabled"} aria-label="Saaty pairwise scale">
              <div class="ahp-ticks"><span>9</span><span>7</span><span>5</span><span>3</span><span class="mid">1</span><span>3</span><span>5</span><span>7</span><span>9</span></div>
            </div>
            ${quoteHTML}
          </div>
          <div class="ahp-side-box">
            <div class="ahp-sec-lbl"><span>Priority weights</span><span>Σ = 100%</span></div>
            <div class="ahp-wlist">${weightsHTML}</div>
            ${ahpConsistencyHTML(res, n)}
          </div>
        </div>
      </div>`;

    const psel = $("ahpPerspSel");
    if (psel) psel.onchange = (e) => { ahpStop(); AHP.mode = e.target.value; renderAhpStage(); };
    const pairSel = $("ahpPairSel");
    if (pairSel) pairSel.onchange = (e) => { ahpStop(); AHP.pairIdx = +e.target.value; renderAhpStage(); };
    const sl = $("ahpSlide");
    if (sl && editable) sl.oninput = (e) => { AHP.sandboxVals[ia + "," + ib] = +e.target.value; renderAhpStage(); };
    const brk = $("ahpBreakCR");
    if (brk) brk.onclick = () => {
      // Create classic A > B (5x), B > C (5x), C > A (5x) circular contradiction!
      AHP.sandboxVals["0,1"] = -5;
      AHP.sandboxVals["1,2"] = -5;
      AHP.sandboxVals["0,2"] = 5;
      AHP.pairIdx = 2;
      renderAhpStage();
    };
    const demoBtn = $("ahpDemoBtn");
    if (demoBtn) demoBtn.onclick = () => {
      ahpStop(); AHP.demo = makeAhpDemo(); AHP.mode = "combined"; AHP._autoSwitched = "demo"; renderAhpStage();
      window.PIXEL_OFFICE?.onAhp({ phase: "answered", persona: S.personas[0], step: 1, total: 1, entry: { CR: 0.04, w: [0.52, 0.31, 0.17] } });
    };
    const clr = $("ahpDemoClear");
    if (clr) clr.onclick = () => { ahpStop(); AHP.demo = null; AHP.mode = "sandbox"; renderAhpStage(); };
    const rep = $("ahpReplay");
    if (rep) rep.onclick = () => AHP.playing ? ahpStop(true) : ahpReplay(P.length);
  }

  function ahpStop(rerender) {
    clearTimeout(AHP.timer);
    AHP.playing = false;
    if (rerender) renderAhpStage();
  }
  function ahpReplay(total) {
    ahpStop();
    AHP.playing = true;
    AHP.pairIdx = 0;
    const step = () => {
      if (!AHP.playing) return;
      renderAhpStage();
      if (AHP.pairIdx >= total - 1) { AHP.playing = false; return; }
      AHP.timer = setTimeout(() => { AHP.pairIdx++; step(); }, 1500);
    };
    step();
  }

  /* ============================================================================
     5. QFD INTERACTIVE HOUSE OF QUALITY
     ============================================================================ */
  const QFD = {
    useKano: true,
    hoverCol: -1,
    hoverRow: -1,
    pulseKey: "",
    tracing: false,
    traceCol: -1,
    timer: null,
    live: null
  };

  const REL_CYCLE = ["", "1", "3", "9"];
  const REL_SYM = { "": "·", "1": "△", "3": "○", "9": "●" };
  const ROOF_CYCLE = ["", "+", "++", "-", "--"];
  const KANO_CYCLE = ["", "M", "P", "A", "I"];

  function roofKey(idA, idB) { return idA < idB ? idA + "|" + idB : idB + "|" + idA; }

  function qfdRoofSVG(chars, roof, hoverCol) {
    const m = chars.length;
    if (m < 2) return `<div class="hint" style="padding:8px 0">Add at least 2 design characteristics to unlock the Correlation Roof.</div>`;
    const colW = 100;
    const W = m * colW;
    const stepH = 32;
    const H = (m - 1) * stepH + 18;
    let cells = "";
    for (let i = 0; i < m; i++) {
      for (let j = i + 1; j < m; j++) {
        const d = j - i;
        const cx = ((i + j + 1) / 2) * colW;
        const cy = H - d * stepH;
        const hw = colW / 2 - 4, hh = stepH - 3;
        const rk = roofKey(chars[i].id, chars[j].id);
        const val = roof[rk] || "";
        const lit = hoverCol === i || hoverCol === j;
        const txtCol = val.includes("+") ? "#1B5E20" : val.includes("-") ? "#B3261E" : "#B0AAA2";
        cells += `<g class="qfd-roof-cell${lit ? " lit" : ""}" data-rk="${esc(rk)}" data-v="${esc(val)}">
          <polygon points="${cx},${cy - hh} ${cx + hw},${cy} ${cx},${cy + hh} ${cx - hw},${cy}"/>
          <text x="${cx}" y="${cy}" fill="${txtCol}">${esc(val || "·")}</text>
          <title>${esc(chars[i].name)} ↔ ${esc(chars[j].name)}: ${val || "none"} (click to cycle)</title>
        </g>`;
      }
    }
    return `<svg class="qfd-roof-svg" viewBox="0 0 ${W} ${H}" style="height:${Math.min(180, Math.max(66, H))}px" role="img" aria-label="House of Quality correlation roof">${cells}</svg>`;
  }

  function qfdEnsureMount() {
    const panel = $("p-qfd");
    if (!panel || $("qfdstage")) return;
    const div = document.createElement("div");
    div.id = "qfdstage";
    div.className = "istage";
    panel.insertBefore(div, $("qres"));
  }

  function fillSampleHouse() {
    const Q = S.qfd;
    Q.roof = Q.roof || {};
    const needs = Q.needs.filter(n => n.need.trim());
    const chars = Q.chars.filter(c => c.name.trim());
    if (!needs.length || !chars.length) return;
    const kanoSeq = ["A", "M", "P", "P", "M"];
    const curSeq = [2.4, 2.0, 2.8, 3.0, 2.5];
    const tarSeq = [4.5, 4.8, 4.6, 4.2, 4.5];
    const wtSeq = [0.36, 0.39, 0.25, 0.20, 0.18];
    needs.forEach((n, i) => {
      n.kano = n.kano || kanoSeq[i % kanoSeq.length];
      n.current = curSeq[i % curSeq.length];
      n.target = tarSeq[i % tarSeq.length];
      n.weight = wtSeq[i % wtSeq.length];
    });
    const relPat = [
      ["9", "3", "1"],
      ["1", "3", "9"],
      ["3", "9", "1"]
    ];
    needs.forEach((n, i) => {
      Q.rel[n.id] = Q.rel[n.id] || {};
      chars.forEach((c, j) => {
        Q.rel[n.id][c.id] = relPat[i % relPat.length][j % 3];
      });
    });
    if (chars.length >= 2) Q.roof[roofKey(chars[0].id, chars[1].id)] = "+";
    if (chars.length >= 3) {
      Q.roof[roofKey(chars[0].id, chars[2].id)] = "-";
      Q.roof[roofKey(chars[1].id, chars[2].id)] = "+";
    }
    PP.renderQfd();
    save();
  }

  function renderQfdStage() {
    qfdEnsureMount();
    const box = $("qfdstage");
    if (!box) return;
    const Q = S.qfd;
    Q.roof = Q.roof || {};
    const C = qfdCalc();
    if (!C.rows.length || !C.chars.length) {
      box.innerHTML = `<div class="empty"><b>Add at least one customer need and one design characteristic</b> above to build the interactive House of Quality.</div>`;
      return;
    }

    const m = C.chars.length;
    const colStyle = `grid-template-columns:repeat(${m}, minmax(105px, 1fr))`;
    const activeScores = QFD.useKano ? C.shA : C.shW;
    const maxShare = Math.max(1, ...C.shW, ...C.shA);
    const hasAnyRel = C.pW.some(x => x > 0);
    const activeCol = QFD.tracing ? QFD.traceCol : QFD.hoverCol;

    // Ranking order
    const ranks = activeScores.map((s, j) => ({ j, s })).sort((a, b) => b.s - a.s);
    const rankOf = {};
    ranks.forEach((o, r) => { rankOf[o.j] = r + 1; });

    const maxW = Math.max(0.01, ...C.rows.map(r => QFD.useKano ? r.adj : r.w));

    // Build rows
    let rowsHTML = "";
    C.rows.forEach((r, ri) => {
      const wt = QFD.useKano ? r.adj : r.w;
      const litR = QFD.hoverRow === ri;
      rowsHTML += `
        <div class="qfd-need-cell${litR ? " lit" : ""}">
          <div class="qfd-need-top">
            <span>${esc(r.n.need)}</span>
            <button type="button" class="qfd-kbadge" data-qfd-k="${esc(r.n.id)}" data-k="${esc(normKanoCat(r.n.kano || ""))}" title="Click to cycle Kano category (affects Tan & Shen boost)">${esc(normKanoCat(r.n.kano || "") || "+Kano")}</button>
          </div>
          <div class="qfd-need-bar">
            <span class="trk"><i style="width:${(wt / maxW * 100).toFixed(1)}%"></i></span>
            <span>${(wt * 100).toFixed(0)}%</span>
          </div>
        </div>
        <div class="qfd-row-cells" style="${colStyle}">
          ${C.chars.map((c, ci) => {
            const v = String((Q.rel[r.n.id] || {})[c.id] || "");
            const draft = !!(Q.relDraft[r.n.id] || {})[c.id];
            const lit = activeCol === ci || litR;
            const key = r.n.id + ":" + c.id;
            const pulse = QFD.pulseKey === key || (QFD.tracing && QFD.traceCol === ci && v !== "");
            const contrib = v ? (wt * (+v)).toFixed(2) : "";
            return `<button type="button" class="qfd-mcell${lit ? " lit" : ""}${draft ? " draft" : ""}${pulse ? " pulse" : ""}" data-qfd-c="${esc(r.n.id)}|${esc(c.id)}" data-ci="${ci}" data-ri="${ri}" data-v="${esc(v)}" title="Click to cycle: · → △(1) → ○(3) → ●(9)">
              <span class="qfd-sym">${REL_SYM[v] || "·"}</span>
              <small>${v ? `${v}${contrib ? " · +" + contrib : ""}` : "click"}</small>
            </button>`;
          }).join("")}
        </div>`;
    });

    // Priority foundation towers
    const towersHTML = C.chars.map((c, ci) => {
      const pct = activeScores[ci];
      const delta = C.shA[ci] - C.shW[ci];
      const rk = rankOf[ci];
      const h = hasAnyRel ? Math.max(8, (pct / maxShare) * 100) : 4;
      const lit = activeCol === ci;
      return `<div class="qfd-tower${QFD.useKano ? " kano-on" : ""}${rk === 1 && hasAnyRel ? " top" : ""}${lit ? " lit" : ""}" data-qfd-col="${ci}">
        <span class="qfd-tower-rank">${hasAnyRel ? "#" + rk : "–"}</span>
        <div class="qfd-tower-track"><div class="qfd-tower-fill" style="height:${h.toFixed(1)}%"></div></div>
        <span class="qfd-tower-pct">${hasAnyRel ? pct.toFixed(1) + "%" : "0%"}</span>
        ${QFD.useKano && hasAnyRel && Math.abs(delta) >= 0.2 ? `<span class="qfd-tower-delta ${delta > 0 ? "up" : "dn"}">${delta > 0 ? "▲ +" : "▼ "}${delta.toFixed(1)}%</span>` : `<span class="qfd-tower-delta" style="color:var(--muted)">&nbsp;</span>`}
      </div>`;
    }).join("");

    // Trace formula footer
    let traceMsg = "Click any matrix cell to cycle ●(9) / ○(3) / △(1), click roof diamonds for +/− trade-offs, or flip Kano boost.";
    if (QFD.tracing && QFD.traceCol >= 0 && C.chars[QFD.traceCol]) {
      const c = C.chars[QFD.traceCol];
      const terms = C.rows.map(r => {
        const v = +(Q.rel[r.n.id]?.[c.id] || 0);
        if (!v) return null;
        const w = QFD.useKano ? r.adj : r.w;
        return `(${w.toFixed(2)}×${v})`;
      }).filter(Boolean);
      traceMsg = `⚡ Tracing <b>${esc(c.name)}</b>: ${terms.length ? terms.join(" + ") : "0"} = <b>${(QFD.useKano ? C.pA[QFD.traceCol] : C.pW[QFD.traceCol]).toFixed(2)}</b> → <b>${activeScores[QFD.traceCol].toFixed(1)}%</b> priority share`;
    }

    box.innerHTML = `
      <div class="sbar">
        <div class="sbar-left">
          <span class="sbadge live"><i></i>Live Interactive House</span>
          <div class="seg" role="group" aria-label="QFD weighting mode">
            <button type="button" data-qfd-kmode="0" aria-pressed="${!QFD.useKano}">Weights only</button>
            <button type="button" data-qfd-kmode="1" aria-pressed="${QFD.useKano}">With Kano boost</button>
          </div>
        </div>
        <div class="sbar-right">
          ${!hasAnyRel ? `<button type="button" class="sbtn-sm main" id="qfdSampleBtn">▶ Fill sample House</button>` : ""}
          <button type="button" class="sbtn-sm${hasAnyRel ? " main" : ""}" id="qfdTraceBtn" ${!hasAnyRel ? "disabled" : ""}>${QFD.tracing ? "❚❚ Stop trace" : "▶ Trace priority flow"}</button>
        </div>
      </div>
      <div class="stage-card">
        ${QFD.live ? liveProcHTML({
          persona: QFD.live.persona || null,
          title: QFD.live.phase === "draft-thinking"
            ? "AI design team is drafting House of Quality relationships…"
            : `${QFD.live.persona?.spec?.name || "Persona"} is rating customer needs…`,
          sub: QFD.live.phase === "draft-thinking"
            ? `Evaluating ${QFD.live.cells || ""} need ↔ characteristic cells (9 strong, 3 medium, 1 weak, 0 none)…`
            : "Updating importance weights & current satisfaction bars live on the left wall…",
          step: QFD.live.step || 1,
          total: QFD.live.total || 1
        }) : ""}
        <div class="qfd-house-wrap">
          <div class="qfd-house">
            <div class="qfd-roof-row">
              <div class="qfd-roof-note"><b>Roof:</b> Click diamonds for<br><span style="color:#1B5E20;font-weight:700">+ synergy</span> or <span style="color:#B3261E;font-weight:700">− conflict</span></div>
              <div>${qfdRoofSVG(C.chars, Q.roof, activeCol)}</div>
            </div>
            <div class="qfd-body-grid${QFD.live?.phase === "sim-thinking" ? " sim-live" : ""}${QFD.live?.phase === "draft-thinking" ? " draft-live" : ""}">
              <div class="qfd-head-left"><span>Customer Needs</span><span style="font-weight:500;opacity:.8">Kano</span></div>
              <div class="qfd-head-cols" style="${colStyle}">
                ${C.chars.map((c, ci) => `<div class="qfd-chdr${activeCol === ci ? " lit" : ""}" data-qfd-col="${ci}">${esc(c.name)}${c.unit ? `<small>${esc(c.unit)}</small>` : ""}</div>`).join("")}
              </div>
              ${rowsHTML}
              <div class="qfd-foot-left">
                <b style="font-family:var(--display);font-size:13.5px">Design Priority</b>
                <span class="hint" style="margin:0;font-size:11.5px">${QFD.useKano ? "Includes Kano boost (IR<sup>1/k</sup>)" : "Raw customer weights only"}</span>
              </div>
              <div class="qfd-foot-cols" style="${colStyle}">${towersHTML}</div>
            </div>
          </div>
        </div>
        <div class="stage-foot">
          <span>${traceMsg}</span>
          <span>Legend: <b>●</b> 9 Strong · <b style="color:#2D3DA8">○</b> 3 Medium · <b style="color:#2A8C82">△</b> 1 Weak</span>
        </div>
      </div>`;

    // Bind interactive controls
    box.querySelectorAll("[data-qfd-kmode]").forEach(b => b.onclick = () => {
      QFD.useKano = b.dataset.qfdKmode === "1";
      renderQfdStage();
    });
    const smp = $("qfdSampleBtn");
    if (smp) smp.onclick = fillSampleHouse;
    const trc = $("qfdTraceBtn");
    if (trc) trc.onclick = () => QFD.tracing ? qfdStopTrace(true) : qfdStartTrace(m);

    // Roof diamonds
    box.querySelectorAll("[data-rk]").forEach(g => g.onclick = () => {
      const rk = g.dataset.rk;
      const cur = Q.roof[rk] || "";
      const next = ROOF_CYCLE[(ROOF_CYCLE.indexOf(cur) + 1) % ROOF_CYCLE.length];
      if (next) Q.roof[rk] = next; else delete Q.roof[rk];
      renderQfdStage();
      save();
    });
    // Kano badge cycle
    box.querySelectorAll("[data-qfd-k]").forEach(b => b.onclick = () => {
      const need = Q.needs.find(x => x.id === b.dataset.qfdK);
      if (!need) return;
      need.kano = KANO_CYCLE[(KANO_CYCLE.indexOf(normKanoCat(need.kano || "")) + 1) % KANO_CYCLE.length];
      PP.renderQfd();
      save();
    });
    // Matrix cell cycle
    box.querySelectorAll("[data-qfd-c]").forEach(b => {
      b.onclick = () => {
        const [nid, cid] = b.dataset.qfdC.split("|");
        Q.rel[nid] = Q.rel[nid] || {};
        const cur = String(Q.rel[nid][cid] || "");
        const next = REL_CYCLE[(REL_CYCLE.indexOf(cur) + 1) % REL_CYCLE.length];
        Q.rel[nid][cid] = next;
        if (Q.relDraft[nid]) delete Q.relDraft[nid][cid];
        QFD.pulseKey = nid + ":" + cid;
        PP.renderQfd();
        save();
        setTimeout(() => { if (QFD.pulseKey === nid + ":" + cid) QFD.pulseKey = ""; }, 560);
      };
      b.onmouseenter = () => {
        if (QFD.tracing) return;
        const ci = +b.dataset.ci, ri = +b.dataset.ri;
        if (QFD.hoverCol !== ci || QFD.hoverRow !== ri) {
          QFD.hoverCol = ci; QFD.hoverRow = ri;
          qfdHighlight(box, ci, ri);
        }
      };
    });
    const house = box.querySelector(".qfd-house");
    if (house) house.onmouseleave = () => {
      if (QFD.tracing) return;
      QFD.hoverCol = -1; QFD.hoverRow = -1;
      qfdHighlight(box, -1, -1);
    };
  }

  function qfdHighlight(box, ci, ri) {
    box.querySelectorAll(".qfd-chdr,.qfd-tower").forEach(el => el.classList.toggle("lit", +el.dataset.qfdCol === ci));
    box.querySelectorAll(".qfd-mcell").forEach(el => el.classList.toggle("lit", +el.dataset.ci === ci || +el.dataset.ri === ri));
    const needCells = box.querySelectorAll(".qfd-need-cell");
    needCells.forEach((el, idx) => el.classList.toggle("lit", idx === ri));
  }

  function qfdStopTrace(rerender) {
    clearTimeout(QFD.timer);
    QFD.tracing = false;
    QFD.traceCol = -1;
    if (rerender) renderQfdStage();
  }

  function qfdStartTrace(m) {
    qfdStopTrace();
    window.PIXEL_OFFICE?.onQfd({ phase: "draft-thinking" });
    QFD.tracing = true;
    QFD.traceCol = 0;
    const step = () => {
      if (!QFD.tracing) return;
      renderQfdStage();
      if (QFD.traceCol >= m - 1) {
        QFD.timer = setTimeout(() => { QFD.tracing = false; QFD.traceCol = -1; renderQfdStage(); }, 1600);
        return;
      }
      QFD.timer = setTimeout(() => { QFD.traceCol++; step(); }, 1400);
    };
    step();
  }

  /* ============================================================================
     6. FOCUS GROUP ANIMATED DEBATE STUDIO
     ============================================================================ */
  const FG = {
    revealThink: true,
    demo: null,           // { seats, steps, you }
    lastStepIdx: -1
  };

  function makeGroupDemo() {
    const sc = scenario(), you = sc.you || "Interviewer";
    const ps = S.personas.length >= 2 ? S.personas.slice(0, 6) : [
      { id: "d1", group: "first-year undergraduates", spec: { name: "Lin Yu-ting" } },
      { id: "d2", group: "EMI lecturers", spec: { name: "Dr. Chen Wei-ming" } },
      { id: "d3", group: "international graduate students", spec: { name: "Arif Pratama" } },
      { id: "d4", group: "university IT and privacy staff", spec: { name: "Huang Mei-ling" } }
    ];
    const seats = ps.map(p => ({ key: p.id, name: p.spec.name, group: p.group || "" }));
    const s = (i) => seats[i % seats.length];
    const s0 = s(0), s1 = s(1), s2 = s(2), s3 = s(3);

    const raw = [
      { kind: "you", key: YOU, round: 1, to: [],
        text: "The university plans to require this AI study assistant in every course—with hint-first replies, course citations, AI-writing flags, and 180-day chat logs. What stands out to you?" },
      { kind: "p", key: s0.key, name: s0.name, group: s0.group, round: 1, stance: -1, to: [],
        think: "Wait, 180 days of my midnight questions AND flagging homework? That sounds more like surveillance than help.",
        talk: "Honestly, I like hints and slide citations when I'm stuck on English lectures—but 180-day logs and AI flags feel like we're being policed at 2 a.m.",
        emotions: "anxious, outspoken", attention: "surveillance & AI flags" },
      { kind: "p", key: s1.key, name: s1.name, group: s1.group, round: 1, stance: 1, to: [s0.key],
        think: "Yu-ting is worried about flags, yet she hasn't graded sixty copy-pasted essays in one weekend.",
        talk: `${s0.name}, I hear your anxiety, but without guardrails and hint-first mode, students skip the struggle entirely. If it cites my actual slides, I can support it.`,
        emotions: "firm, measured", attention: "academic rigor & hint-first" },
      { kind: "p", key: s2.key, name: s2.name, group: s2.group, round: 1, stance: -2, to: [s1.key, s0.key],
        think: "AI detectors notoriously misflag non-native English speakers. Dr. Chen might not realize how unfair that hits international students.",
        talk: `${s1.name}, automated AI flags disproportionately accuse international students writing careful English! I agree with ${s0.name}—this puts vulnerable students at risk.`,
        emotions: "passionate, direct", attention: "fairness for international students" },
      { kind: "p", key: s3.key, name: s3.name, group: s3.group, round: 1, stance: -1, to: [s0.key],
        think: "Nobody even mentioned PDPA compliance yet. Keeping raw chat logs 180 days is a breach waiting to happen.",
        talk: `From an information security standpoint, ${s0.name} is right to question 180-day storage. Under Taiwan's PDPA, retention should be 14–30 days max, anonymized, with zero hidden grading hooks.`,
        emotions: "procedural, firm", attention: "PDPA data minimization" },
      // Round 2: Stances visibly shift as they respond to each other!
      { kind: "you", key: YOU, round: 2, to: [],
        text: "What if we drop automated AI-writing flags completely, cut chat storage to 14 days with a delete button, and keep hint-first + exact slide citations?" },
      { kind: "p", key: s2.key, name: s2.name, group: s2.group, round: 2, stance: 1, to: [s3.key],
        think: "No biased detector AND 14-day deletion backed by IT policy? That actually solves the fairness risk—I'd genuinely use this!",
        talk: `If we remove the detector and adopt ${s3.name}'s 14-day auto-delete rule, I'm crossing over to support it! Bilingual citations would make EMI courses much fairer.`,
        emotions: "relieved, hopeful", attention: "fairness + privacy balance" },
      { kind: "p", key: s0.key, name: s0.name, group: s0.group, round: 2, stance: 2, to: [s2.key, s3.key],
        think: "Whoa—no spy flags, instant delete, and exact lecture slides? That's actually amazing for finals week.",
        talk: `Yes! Thank you ${s3.name} and ${s2.name}—with a delete button and no snitching to lecturers, I'd use it every single night before exams!`,
        emotions: "excited, delighted", attention: "student trust & citations" },
      { kind: "p", key: s1.key, name: s1.name, group: s1.group, round: 2, stance: 0, to: [s2.key],
        think: "Arif's point about false positives on non-native writers actually worries me. Maybe the AI shouldn't police essays—we should redesign the exams instead.",
        talk: `${s2.name} made a point I cannot ignore: false positives would be deeply unfair. I'm undecided now—maybe hint-first tutoring belongs in the tool, and assessment integrity belongs in oral demos.`,
        emotions: "thoughtful, reconsidering", attention: "redesigning assessment" },
      { kind: "p", key: s3.key, name: s3.name, group: s3.group, round: 2, stance: 1, to: [s1.key],
        think: "14-day deletion, no profiling flags, clear syllabus scope—this is actually auditable.",
        talk: `If we lock retention to 14 days and separate tutoring from grading as ${s1.name} suggests, our office can sign off on a pilot.`,
        emotions: "cautiously pleased", attention: "auditable privacy policy" }
    ];
    const steps = raw.map(t => ({ t, key: t.key, round: t.round, to: t.to }));
    return { seats, steps, you };
  }

  function inferPolarity(t) {
    if (!t) return 0;
    if (t.stance != null) return t.stance > 0 ? 1 : t.stance < 0 ? -1 : 0;
    const txt = `${t.emotions || ""} ${t.talk || ""}`.toLowerCase();
    if (/excited|hopeful|pleased|delight|support|agree|love|great|yes!/.test(txt)) return 1;
    if (/anxious|skeptic|against|worri|unfair|risk|disagree|fear|refuse|polic/.test(txt)) return -1;
    return 0;
  }

  function speakerCue(t) {
    if (!t) return { icon: "", label: "" };
    if (t.kind === "p" && !t.talk) return { icon: "💭", label: "Staying quiet" };
    const txt = `${t.emotions || ""} ${t.talk || ""}`.toLowerCase();
    if (/\?/.test(t.talk || "") && (t.talk || "").length < 150) return { icon: "❓", label: "Questioning" };
    if (/passionate|angry|frustrat|unfair|risk|polic|!/.test(txt)) return { icon: "🔥", label: "Pushing back" };
    if (/idea|what if|suggest|propose|maybe|redesign|could/.test(txt)) return { icon: "💡", label: "Proposing" };
    if (/policy|pdpa|rule|audit|security|rigor|integrity|standpoint/.test(txt)) return { icon: "☝️", label: "Policy point" };
    if (/excited|delight|hopeful|yes|thank/.test(txt)) return { icon: "✨", label: "Supporting" };
    return { icon: "🗣️", label: "Speaking" };
  }

  function fgEnsureControls() {
    const bar = document.querySelector("#p-grp .gbar");
    if (!bar || $("fgTools")) return;
    const tools = document.createElement("div");
    tools.id = "fgTools";
    tools.className = "gbar-tools";
    const pres = $("gPresent");
    bar.insertBefore(tools, pres);
  }

  function fgRenderToolbar(isDemo, hasReal) {
    fgEnsureControls();
    const tools = $("fgTools");
    if (!tools) return;
    tools.innerHTML = `
      <button type="button" class="sbtn-sm" id="fgThinkTog" aria-pressed="${FG.revealThink}">${FG.revealThink ? "🧠 THINK" : "🙈 THINK"}</button>
      ${!hasReal ? `<button type="button" class="sbtn-sm main" id="fgDemoBtn">${isDemo ? "↻ Replay debate" : "▶ Try debate demo"}</button>` : ""}
      ${isDemo ? `<button type="button" class="sbtn-sm" id="fgDemoClr">Clear demo</button>` : ""}`;

    const tog = $("fgThinkTog");
    if (tog) tog.onclick = () => { FG.revealThink = !FG.revealThink; renderDebateRoom(); };
    const dbtn = $("fgDemoBtn");
    if (dbtn) dbtn.onclick = () => {
      FG.demo = makeGroupDemo();
      G.cursor = 0;
      renderDebateRoom();
      gPlay(true);
    };
    const clr = $("fgDemoClr");
    if (clr) clr.onclick = () => {
      gPlay(false);
      FG.demo = null;
      G.cursor = null;
      G.person = null;
      renderGroup();
    };
  }

  function renderDebateRoom() {
    const box = $("groom");
    if (!box) return;
    const hasReal = S.group.transcript.length > 0;
    const isDemo = !hasReal && !!FG.demo;
    fgRenderToolbar(isDemo, hasReal);

    const { seats, steps, you } = gSteps();
    const n = seats.length, k = gCur(steps), st = k >= 0 ? steps[k] : null;
    box.classList.add("fg-pro");
    if (reduceMotion()) box.classList.add("still");

    if (!n) {
      box.innerHTML = `<div class="empty room-empty"><b>The room is empty.</b> Pick at least two people above, press <b>Fill the room</b>, or click <b>▶ Try debate demo</b>.</div>`;
      renderCtl(steps);
      return;
    }

    // Build latest turn + stance history up to step k
    const last = {}, curStance = {}, prevStance = {};
    for (let i = 0; i <= k; i++) {
      const x = steps[i];
      if (x.t.kind === "p") {
        last[x.key] = x;
        if (x.t.stance != null) {
          if (curStance[x.key] !== undefined && curStance[x.key] !== x.t.stance) prevStance[x.key] = curStance[x.key];
          curStance[x.key] = x.t.stance;
        }
      }
    }
    const stanceOf = (key) => curStance[key] !== undefined ? curStance[key] : null;

    // Fixed seats evenly arranged around the true round table (characters stay put!)
    const pos = {};
    const roundSeatPos = (i, total) => {
      const a0 = 132, a1 = 408, ang = total === 1 ? 270 : a0 + (a1 - a0) * i / (total - 1), rad = ang * Math.PI / 180;
      return { x: 50 + 29 * Math.cos(rad), y: 52 + 35 * Math.sin(rad) };
    };
    seats.forEach((s, i) => pos[s.key] = roundSeatPos(i, n));
    pos[YOU] = { x: 50, y: 90 };

    const live = G.cursor === null ? G.live : null;
    const speaker = st ? st.key : null;
    const to = st ? st.to : [];
    const speakerPol = st && st.t.kind === "p" ? inferPolarity(st.t) : 0;

    // Count stance split for HUD meter
    let cFor = 0, cMid = 0, cAgn = 0;
    seats.forEach(s => {
      const sv = stanceOf(s.key);
      const pol = sv != null ? (sv > 0 ? 1 : sv < 0 ? -1 : 0) : inferPolarity(last[s.key]?.t);
      if (pol > 0) cFor++; else if (pol < 0) cAgn++; else cMid++;
    });
    const pFor = (cFor / n) * 100, pMid = (cMid / n) * 100, pAgn = (cAgn / n) * 100;

    // Persistent scaffold inside #groom so character sprites never flicker
    if (!box.querySelector(".fg-seats")) {
      box.innerHTML = `
        <div class="fg-bg"></div>
        <div class="fg-hud"></div>
        <div class="fg-seats"></div>
        <div class="capwrap"></div>
        <svg class="rsvg arrows" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true"></svg>`;
    }

    // 1. Clean Round Table Backdrop + Sweeping Spotlight onto Speaker
    const bgEl = box.querySelector(".fg-bg");
    const spPos = speaker && pos[speaker] ? pos[speaker] : null;
    const spotSVG = spPos ? (() => {
      const tx = spPos.x * 1.6, ty = spPos.y;
      return `<g class="fg-spot">
        <polygon points="80,0 ${(tx - 20).toFixed(1)},${(ty + 6).toFixed(1)} ${(tx + 20).toFixed(1)},${(ty + 6).toFixed(1)}" fill="url(#fgSpotG)"/>
        <circle cx="${tx.toFixed(1)}" cy="${(ty + 2).toFixed(1)}" r="12" fill="rgba(227,157,45,0.16)"/>
      </g>`;
    })() : "";
    // Subtle desk mics around the rim of the round table
    const tableMics = seats.map(s => {
      const p = pos[s.key];
      const vx = p.x * 1.6 - 80, vy = p.y - 52, L = Math.hypot(vx, vy) || 1;
      const mx = 80 + (vx / L) * 29.5, my = 52 + (vy / L) * 29.5;
      const on = s.key === speaker;
      return `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${on ? 2.1 : 1.2}" fill="${on ? "#E39D2D" : "#B8AEA0"}"/>`;
    }).join("");
    bgEl.innerHTML = `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <marker id="gah" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L6,3 L0,6 z"/></marker>
        <radialGradient id="fgWood" cx="45%" cy="38%" r="65%"><stop offset="0%" stop-color="#FFFDF9"/><stop offset="100%" stop-color="#EFE7DC"/></radialGradient>
        <linearGradient id="fgSpotG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(227,157,45,0.24)"/><stop offset="100%" stop-color="rgba(227,157,45,0.02)"/></linearGradient>
      </defs>
      <!-- True circular round table -->
      <circle cx="80" cy="55.5" r="34" fill="rgba(43,43,43,0.06)"/>
      <circle cx="80" cy="52" r="34" fill="url(#fgWood)" stroke="#D7CEBF" stroke-width="1"/>
      <circle cx="80" cy="52" r="29" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="0.6"/>
      ${tableMics}${spotSVG}
    </svg>`;

    // 2. Top Atmosphere HUD
    const livePerson = live ? seats.find(x => x.key === live) : null;
    const hudEl = box.querySelector(".fg-hud");
    hudEl.innerHTML = `
      <span class="sbadge ${isDemo ? "demo" : hasReal ? "live" : ""}"><i></i>${isDemo ? "Debate Demo" : hasReal ? "Live Focus Group" : "Studio Ready"}${st ? ` · Round ${st.round}` : ""}</span>
      ${livePerson ? `<span class="rlive" style="position:static"><i></i>${esc(livePerson.name)} is thinking…</span>` : ""}
      <div class="fg-meter-wrap" title="Live stance balance: For ${cFor}, Undecided ${cMid}, Against ${cAgn}">
        <span>For ${cFor}</span>
        <span class="fg-split"><i class="sp-for" style="width:${pFor.toFixed(1)}%"></i><i class="sp-mid" style="width:${pMid.toFixed(1)}%"></i><i class="sp-agn" style="width:${pAgn.toFixed(1)}%"></i></span>
        <span>Against ${cAgn}</span>
      </div>`;

    // 3. Persistent Fixed Seats (flicker-free character sprites + rich in-place reactions!)
    const seatsLayer = box.querySelector(".fg-seats");
    const validKeys = new Set(seats.map(s => s.key));
    [...seatsLayer.children].forEach(el => { if (!el.dataset.mod && !validKeys.has(el.dataset.key)) el.remove(); });

    seats.forEach((s, idx) => {
      const p = pos[s.key], l = last[s.key], sv = stanceOf(s.key);
      const isSpeaker = s.key === speaker;
      const isQuiet = isSpeaker && st.t.kind === "p" && !st.t.talk;
      const isAddressed = to.includes(s.key);
      const isThinking = s.key === live;
      const myPol = sv != null ? (sv > 0 ? 1 : sv < 0 ? -1 : 0) : inferPolarity(l?.t);
      const isAgree = !isSpeaker && !isAddressed && speakerPol !== 0 && myPol === speakerPol;
      const isClash = !isSpeaker && !isAddressed && speakerPol !== 0 && myPol !== 0 && myPol === -speakerPol;
      const shiftedNow = isSpeaker && st.t.kind === "p" && st.t.stance != null && prevStance[s.key] !== undefined && prevStance[s.key] !== st.t.stance;

      const cue = isSpeaker ? speakerCue(st.t) : { icon: "", label: "" };
      let react = "";
      if (isThinking) react = "💭";
      else if (isSpeaker) react = cue.icon;
      else if (isAddressed) react = "👀";
      else if (isAgree) react = "👍";
      else if (isClash) react = "⚡";

      let calloutHTML = "";
      if (shiftedNow) {
        calloutHTML = `<span class="fg-callout shift">${st.t.stance > prevStance[s.key] ? "↗ Changed mind " : "↘ Changed mind "}${esc(stanceNum(st.t.stance))}</span>`;
      } else if (isThinking) {
        calloutHTML = `<span class="fg-callout">💭 Thinking…</span>`;
      } else if (isSpeaker && cue.label) {
        calloutHTML = `<span class="fg-callout">${cue.icon} ${esc(cue.label)}</span>`;
      }

      const safeKey = (typeof CSS !== "undefined" && CSS.escape) ? CSS.escape(s.key) : s.key.replace(/"/g, "");
      let el = seatsLayer.querySelector(`.seat[data-key="${safeKey}"]`);
      if (!el) {
        el = document.createElement("button");
        el.type = "button";
        el.dataset.key = s.key;
        el.innerHTML = `
          <span class="fg-call-slot"></span>
          <span class="av">
            <span class="fg-rings" aria-hidden="true"></span>
            <span class="fg-face-slot"></span>
            <span class="fg-react-slot"></span>
            <span class="fg-sv-slot"></span>
          </span>
          <span class="fg-mic-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span class="nm"></span>
          <span class="em"></span>`;
        seatsLayer.appendChild(el);
      }

      // Only refresh character portrait when persona or avatar actually changed (prevents sprite flicker!)
      const pObj = personaById(s.key);
      const faceSig = `${s.name}|${s.group}|${JSON.stringify(pObj?.avatar || "")}`;
      if (el.dataset.faceSig !== faceSig) {
        el.dataset.faceSig = faceSig;
        const fSlot = el.querySelector(".fg-face-slot");
        if (fSlot) fSlot.innerHTML = faceByName(s.name, 50) || esc(initials(s.name));
      }

      el.className = [
        "seat",
        isSpeaker ? (isQuiet ? "quiet" : "speaking") : "",
        isAddressed ? "addressed" : "",
        isThinking ? "thinking" : "",
        isAgree ? "fg-agree" : "",
        isClash ? "fg-clash" : "",
        myPol > 0 ? "st-for" : myPol < 0 ? "st-agn" : "",
        G.person === s.key ? "picked" : ""
      ].filter(Boolean).join(" ");
      el.style.left = p.x.toFixed(2) + "%";
      el.style.top = p.y.toFixed(2) + "%";
      el.style.setProperty("--c", groupColor(s.group));
      el.style.animationDelay = (idx * 0.25) + "s";
      el.setAttribute("aria-label", `${s.name}${s.group ? ", " + s.group : ""}${l ? ", feels " + l.t.emotions : ""}. Open their turns.`);

      const callSlot = el.querySelector(".fg-call-slot");
      if (callSlot) callSlot.innerHTML = calloutHTML;
      const reactSlot = el.querySelector(".fg-react-slot");
      if (reactSlot) reactSlot.innerHTML = react ? `<span class="fg-react" aria-hidden="true">${react}</span>` : "";
      const svSlot = el.querySelector(".fg-sv-slot");
      if (svSlot) svSlot.innerHTML = sv != null ? `<i class="sv s${sv + 2}" title="Stance ${esc(stanceText(sv))}">${esc(stanceNum(sv))}</i>` : "";
      const nmEl = el.querySelector(".nm");
      if (nmEl) nmEl.textContent = s.name;
      const emEl = el.querySelector(".em");
      if (emEl) emEl.textContent = l ? l.t.emotions : (s.group || "");
    });

    // Moderator seat (fixed at bottom center)
    let modEl = seatsLayer.querySelector(`.seat[data-mod="1"]`);
    if (!modEl) {
      modEl = document.createElement("div");
      modEl.dataset.mod = "1";
      seatsLayer.appendChild(modEl);
    }
    modEl.className = "seat mod" + (speaker === YOU ? " speaking" : "");
    modEl.style.left = pos[YOU].x + "%";
    modEl.style.top = pos[YOU].y + "%";
    modEl.innerHTML = `<span class="av"><span class="fg-rings" aria-hidden="true"></span>${esc(initials(you))}${speaker === YOU ? `<span class="fg-react" aria-hidden="true">🎙️</span>` : ""}</span><span class="fg-mic-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="nm">${esc(you)}</span>`;

    // 4. Curved Reply Arrows with Animated Traveling Spark (matching 160x100 viewBox)
    const Pxy = (key) => ({ x: pos[key].x * 1.6, y: pos[key].y });
    const arrowsSVG = speaker && pos[speaker] ? to.filter(t => pos[t]).map((t, ai) => {
      const a = Pxy(speaker), b = Pxy(t), dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, cut = 9;
      const s1 = { x: a.x + dx / L * cut, y: a.y + dy / L * cut }, e1 = { x: b.x - dx / L * cut, y: b.y - dy / L * cut };
      const mx = (s1.x + e1.x) / 2, my = (s1.y + e1.y) / 2;
      let nx = -dy / L, ny = dx / L;
      if (nx * (mx - 80) + ny * (my - 52) < 0) { nx = -nx; ny = -ny; }
      const bow = 0.42 * L, cx = mx + nx * bow, cy = my + ny * bow;
      const d = `M${s1.x.toFixed(1)},${s1.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${e1.x.toFixed(1)},${e1.y.toFixed(1)}`;
      return `<path id="fgArc${ai}" class="arr" d="${d}" marker-end="url(#gah)"/>
        ${!reduceMotion() ? `<circle r="1.8" fill="#E39D2D"><animateMotion dur="1.15s" repeatCount="indefinite" path="${d}"/></circle>` : ""}`;
    }).join("") : "";
    box.querySelector(".rsvg.arrows").innerHTML = arrowsSVG;

    // 5. Speech & THINK Caption Card
    let cap;
    if (!st) {
      cap = `<div class="cap idle"><b>The studio is ready.</b><p>Press <b>Run the rounds</b> above, or click <b>▶ Try debate demo</b> to watch the characters debate live.</p></div>`;
    } else if (st.t.kind === "you") {
      cap = `<div class="cap you"><span class="who">${esc(you)} <small>moderator</small></span><p class="talk">${esc(st.t.text)}</p></div>`;
    } else if (st.t.kind === "sys") {
      cap = `<div class="cap you"><span class="who">${esc(you)} <small>moderator</small></span><p class="talk">${esc(st.t.text)}.</p></div>`;
    } else {
      const names = to.map(t => t === YOU ? you : (seats.find(x => x.key === t) || {}).name).filter(Boolean);
      const thBlock = FG.revealThink
        ? `<p class="th"><span>thinks · generated</span>${esc(st.t.think || "…")}</p>`
        : `<p class="th masked" data-fg-unmask="1"><span>🧠 hidden think · click to reveal</span>Ask the class what <b>${esc(st.t.name)}</b> is secretly thinking!</p>`;
      cap = `<div class="cap" style="--c:${groupColor(st.t.group)}"><span class="who">${esc(st.t.name)} <small>${esc(st.t.group || "")}${st.t.group ? " · " : ""}round ${st.round}</small></span>
        ${st.t.talk ? `<p class="talk">“${esc(st.t.talk)}”</p>` : `<p class="talk silent">says nothing</p>`}
        ${thBlock}
        <p class="meta">Feels ${esc(st.t.emotions || "?")}${st.t.stance != null ? " · stance " + esc(stanceText(st.t.stance)) : ""}${names.length ? " · replies to " + esc(names.join(", ")) : ""}</p></div>`;
    }
    const capWrap = box.querySelector(".capwrap");
    capWrap.setAttribute("aria-live", G.playing ? "off" : "polite");
    capWrap.innerHTML = cap;
    const unmask = capWrap.querySelector("[data-fg-unmask]");
    if (unmask) unmask.onclick = () => { FG.revealThink = true; renderDebateRoom(); };

    FG.lastStepIdx = k;
    renderCtl(steps);
  }

  /* ============================================================================
     PUBLIC HOOKS CALLED BY playground.html
     ============================================================================ */
  window.STAGES = {
    renderInterview: () => renderInterviewStage(),
    onInterviewThinking: (on) => {
      if (!on && !IV.thinking) return;
      IV.thinking = !!on;
      IV.cursor = null;
      renderInterviewStage();
    },
    onInterviewAnswer: () => {
      IV.thinking = false;
      IV.cursor = null;
      renderInterviewStage({ animateTwoStep: true });
    },
    groupDemoSteps: () => FG.demo,
    clearGroupDemo: () => { FG.demo = null; },
    renderGroupRoom: () => {
      renderDebateRoom();
      const { steps } = gSteps(), cur = gCur(steps), st = cur >= 0 ? steps[cur] : null;
      const spk = G.live || (st && st.t.kind === "p" ? (st.key || st.t.name) : null);
      if (spk || G.playing) window.PIXEL_OFFICE?.onFocusGroup(spk, st?.t?.stance);
    },
    renderKano: () => {
      if (S.kano.results && S.kano.results.features.some(f => f.answers.length)) KN.demo = null;
      renderKanoStage();
    },
    onKanoProgress: (ev) => {
      window.PIXEL_OFFICE?.onKano(ev);
      if (!ev || ev.phase === "done") {
        KN.live = null; KN.justLanded = ""; renderKanoStage(); return;
      }
      if (ev.phase === "thinking") {
        knStop();
        KN.demo = null;
        KN.featIdx = ev.fi;
        KN.live = ev;
        KN.justLanded = "";
        renderKanoStage();
      } else if (ev.phase === "answered") {
        KN.featIdx = ev.fi;
        const fi = KANO_ANS.indexOf(normKanoAns(ev.answer?.functional)), di = KANO_ANS.indexOf(normKanoAns(ev.answer?.dysfunctional));
        if (fi >= 0 && di >= 0) {
          KN.selCell = [fi, di];
          KN.justLanded = fi + "," + di;
        }
        renderKanoStage();
      }
    },
    renderFd: () => {
      if (S.fd.results && S.fd.results.rounds.length && S.fd.results.rounds[0].avg) {
        FD.demo = null;
        const valid = S.fd.results.rounds.filter(r => r.avg && r.answers.length);
        if (!FD.animating) FD.roundPos = Math.max(0, valid.length - 1);
      }
      renderFdStage();
    },
    onFdProgress: (ev) => {
      window.PIXEL_OFFICE?.onFd(ev);
      if (!ev || ev.phase === "done") {
        FD.live = null; renderFdStage(); return;
      }
      if (ev.phase === "thinking") {
        FD.demo = null;
        FD.live = ev;
        renderFdStage();
      } else if (ev.phase === "answered") {
        FD.roundPos = Math.max(0, ev.round - 1);
        renderFdStage();
      } else if (ev.phase === "roundDone" && ev.round > 1) {
        FD.roundPos = Math.max(0, ev.round - 2);
        fdAnimateTo(ev.round - 1, false);
      }
    },
    renderAhp: () => {
      if (S.ahp.results && S.ahp.results.people.length) AHP.demo = null;
      renderAhpStage();
    },
    onAhpProgress: (ev) => {
      window.PIXEL_OFFICE?.onAhp(ev);
      if (!ev || ev.phase === "done") {
        AHP.live = null;
        if (S.ahp.results && S.ahp.results.people.length > 1) AHP.mode = "combined";
        renderAhpStage();
        return;
      }
      if (ev.phase === "thinking") {
        ahpStop();
        AHP.demo = null;
        AHP.live = ev;
        renderAhpStage();
      } else if (ev.phase === "answered") {
        AHP.mode = "person:" + ev.personIdx;
        // Highlight this persona's most decisive comparison pair so the balance scale tilts clearly!
        const ans = ev.entry?.answers || [];
        let bestIdx = 0, bestHow = 0;
        ans.forEach((a, i) => { if ((a.how || 1) > bestHow) { bestHow = a.how || 1; bestIdx = i; } });
        AHP.pairIdx = bestIdx;
        renderAhpStage();
      }
    },
    renderQfd: () => renderQfdStage(),
    onQfdProgress: (ev) => {
      window.PIXEL_OFFICE?.onQfd(ev);
      if (!ev || ev.phase === "done") {
        QFD.live = null; renderQfdStage(); return;
      }
      if (ev.phase === "sim-thinking" || ev.phase === "draft-thinking") {
        qfdStopTrace();
        QFD.live = ev;
        renderQfdStage();
      } else if (ev.phase === "draft-done") {
        QFD.live = null;
        const m = qfdCalc().chars.length;
        if (m > 0) qfdStartTrace(m);
        else renderQfdStage();
      }
    },
    selectKanoFeat: (idx) => {
      KN.featIdx = idx;
      renderKanoStage();
      $("kstage")?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "nearest" });
    },
    renderAll: () => {
      renderInterviewStage();
      renderDebateRoom();
      renderKanoStage();
      renderFdStage();
      renderAhpStage();
      renderQfdStage();
    }
  };

  // Initial mount
  window.STAGES.renderAll();
})();
