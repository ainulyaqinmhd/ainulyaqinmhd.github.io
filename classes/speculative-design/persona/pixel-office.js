/*
  Pixel Research Studio ("Pixel Office") — crisp 3/4 top-down RPG pixel studio bar.
  - Logical pixel-art world: 600 × 126 (4.76:1 wide studio bar, never squished)
  - Dynamically matches element width & devicePixelRatio with uniform 1:1 pixel scale
    so every art pixel is an exact square and UI labels are razor-sharp.
  - 2-pass auto-outlined 16×24 RPG character sprites with real 4-frame walking cycles,
    4-direction facing, hallway/doorway pathfinding, and live hooks for every process.
*/
(function () {
  "use strict";
  const PP = window.PP;
  if (!PP) return;
  const { S, $, esc, avLook, reduceMotion, selectTab } = PP;

  const GW = 600;
  const GH = 126;
  const HALL_Y = 104;

  // 6 side-by-side rooms along top (y = 4..84, height 80 art-px), matching tab order!
  const ROOMS = {
    int:  { id: "int",  tab: "t-int",  en: "INTERVIEW",    zh: "訪談室",     x: 4,   y: 4, w: 96, h: 80, doorX: 52,  doorY: 84, floor: "#EFE3CE", floor2: "#E7D9C0", accent: "#C97B2B" },
    grp:  { id: "grp",  tab: "t-grp",  en: "FOCUS GROUP",  zh: "焦點團體",   x: 103, y: 4, w: 96, h: 80, doorX: 151, doorY: 84, floor: "#ECE6D8", floor2: "#E3DCCB", accent: "#2A8C82" },
    kano: { id: "kano", tab: "t-kano", en: "KANO",         zh: "KANO",       x: 202, y: 4, w: 96, h: 80, doorX: 250, doorY: 84, floor: "#E7EFEA", floor2: "#DCE7E0", accent: "#4C5FD5" },
    fd:   { id: "fd",   tab: "t-fd",   en: "FUZZY DELPHI", zh: "模糊德爾菲", x: 301, y: 4, w: 96, h: 80, doorX: 349, doorY: 84, floor: "#E8ECF3", floor2: "#DDE3EE", accent: "#7A5CC2" },
    ahp:  { id: "ahp",  tab: "t-ahp",  en: "AHP",          zh: "AHP",        x: 400, y: 4, w: 96, h: 80, doorX: 448, doorY: 84, floor: "#F2ECE0", floor2: "#E9E1D1", accent: "#D07C1B" },
    qfd:  { id: "qfd",  tab: "t-qfd",  en: "QFD",          zh: "QFD 品質屋", x: 499, y: 4, w: 97, h: 80, doorX: 547, doorY: 84, floor: "#E9F0E6", floor2: "#DFEAD9", accent: "#2E7D32" }
  };

  const HALL_SPOTS = [
    { x: 38,  y: 104, dir: "up" },
    { x: 112, y: 105, dir: "down" },
    { x: 192, y: 104, dir: "up" },
    { x: 278, y: 105, dir: "down" },
    { x: 362, y: 104, dir: "up" },
    { x: 448, y: 105, dir: "down" },
    { x: 528, y: 104, dir: "up" },
    { x: 568, y: 103, dir: "up" }
  ];

  const KANO_COL = { M: "#C94646", P: "#2D7DD2", A: "#2E8540", I: "#8B857B", R: "#C87416", Q: "#7C4D9E" };

  const STATE = {
    mounted: false,
    collapsed: false,
    activeRoom: "int",
    busyRoom: null,
    activityEn: "Studio open · personas strolling",
    activityZh: "工作室開放中 · 人物誌走動中",
    actors: new Map(),
    tourTimer: null,
    tourStep: -1,
    kanoPins: [],
    fdRound: 1,
    fdTotal: 2,
    ahpTilt: 0,
    ahpCrOk: null,
    qfdDots: [],
    reportTyping: false,
    draftSpark: 0,
    hoverRoom: null,
    hoverActor: null,
    raf: 0,
    lastTs: 0,
    clock: 0,
    scale: 2,      // live uniform px per art-unit (recomputed on resize * dpr)
    dpr: 1
  };

  let canvas = null;
  let ctx = null;

  function isZh() {
    return window.StudioI18n && window.StudioI18n.getLang() === "zh-Hant";
  }

  function shadeHex(hex, f) {
    if (!hex || hex[0] !== "#" || hex.length < 7) return "#666666";
    const n = parseInt(hex.slice(1, 7), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map(v =>
      Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)))
    );
    return "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
  }

  function roomAt(x, y) {
    for (const k of Object.keys(ROOMS)) {
      const r = ROOMS[k];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return k;
    }
    return "hall";
  }

  /* ---------- Resize canvas to exact crisp 1:1 HiDPI pixels (NEVER stretched!) ---------- */
  function resizeCanvas() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(600, Math.round(rect.width || 1140));
    const cssH = Math.round(cssW * (GH / GW));
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const bw = Math.round(cssW * dpr);
    const bh = Math.round(cssH * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    STATE.dpr = dpr;
    STATE.scale = bw / GW; // exact same scale for X and Y -> guaranteed 1:1 square pixels!
  }

  /* ---------- Doorway waypoint pathfinding ---------- */
  function buildPath(ax, ay, tx, ty, targetRoomHint) {
    const rFrom = roomAt(ax, ay);
    const rTo = targetRoomHint || roomAt(tx, ty);
    const pts = [];
    if (rFrom === rTo) {
      pts.push({ x: tx, y: ty });
      return pts;
    }
    if (rFrom !== "hall" && ROOMS[rFrom]) {
      const rf = ROOMS[rFrom];
      pts.push({ x: rf.doorX, y: rf.doorY - 8 });
      pts.push({ x: rf.doorX, y: HALL_Y });
    } else if (Math.abs(ay - HALL_Y) > 6) {
      pts.push({ x: ax, y: HALL_Y });
    }
    if (rTo !== "hall" && ROOMS[rTo]) {
      const rt = ROOMS[rTo];
      pts.push({ x: rt.doorX, y: HALL_Y });
      pts.push({ x: rt.doorX, y: rt.doorY - 8 });
      pts.push({ x: tx, y: ty });
    } else {
      pts.push({ x: tx, y: HALL_Y });
      pts.push({ x: tx, y: ty });
    }
    return pts;
  }

  function sendActor(actor, tx, ty, opts) {
    if (!actor) return;
    opts = opts || {};
    actor.path = buildPath(actor.x, actor.y, tx, ty, opts.room);
    actor.arriveDir = opts.dir || "down";
    actor.arrivePose = opts.pose || "stand";
    actor.bubble = opts.bubble || null;
    actor.bubbleUntil = opts.bubbleMs ? STATE.clock + opts.bubbleMs : (opts.bubble ? Infinity : 0);
    actor.carry = opts.carry || null;
    actor.task = opts.task || null;
    actor.fast = !!opts.task; // brisk walking speed when heading to an active room!
    actor.idleWait = opts.idleWait != null ? opts.idleWait : 3.0;
  }

  function queueActorStops(actor, stops, opts) {
    if (!actor || !stops.length) return;
    opts = opts || {};
    let cx = actor.x, cy = actor.y;
    const full = [];
    stops.forEach(st => {
      const seg = buildPath(cx, cy, st.x, st.y, st.room);
      full.push(...seg);
      cx = st.x; cy = st.y;
    });
    actor.path = full;
    actor.arriveDir = opts.dir || "up";
    actor.arrivePose = opts.pose || "type";
    actor.bubble = opts.bubble || null;
    actor.bubbleUntil = opts.bubbleMs ? STATE.clock + opts.bubbleMs : (opts.bubble ? Infinity : 0);
    actor.carry = opts.carry || null;
    actor.task = opts.task || null;
    actor.fast = true;
    actor.idleWait = opts.idleWait != null ? opts.idleWait : 3.0;
  }

  /* ---------- Sync actors with S.personas + Researcher ---------- */
  function researcherLook() {
    return { skin: "#EBB98F", hairC: "#2A211D", hair: "short", outfit: "blazer", glasses: true, beard: false, shirt: "#E39D2D" };
  }

  function syncActors() {
    const keep = new Set(["@you"]);
    if (!STATE.actors.has("@you")) {
      STATE.actors.set("@you", {
        id: "@you", isYou: true,
        name: (PP.scenario && PP.scenario().you) || "Researcher",
        group: "Facilitator", gender: "",
        look: researcherLook(),
        x: 74, y: HALL_Y, dir: "right", pose: "stand", arriveDir: "down", arrivePose: "stand",
        path: [], walkDist: 0, speed: 56, bubble: null, bubbleUntil: 0, carry: null, task: null, idleWait: 1.8, bobSeed: 0.3
      });
    } else {
      STATE.actors.get("@you").name = (PP.scenario && PP.scenario().you) || "Researcher";
    }

    (S.personas || []).forEach((p, idx) => {
      keep.add(p.id);
      const look = avLook(p);
      const ex = STATE.actors.get(p.id);
      if (ex) {
        ex.name = p.spec?.name || "Persona";
        ex.group = p.group || "";
        ex.gender = p.spec?.gender || "";
        ex.look = look;
      } else {
        const spot = HALL_SPOTS[(idx + 1) % HALL_SPOTS.length];
        STATE.actors.set(p.id, {
          id: p.id, isYou: false,
          name: p.spec?.name || "Persona",
          group: p.group || "",
          gender: p.spec?.gender || "",
          look,
          x: spot.x + ((idx % 3) - 1) * 14, y: spot.y,
          dir: spot.dir, pose: "stand", arriveDir: spot.dir, arrivePose: "stand",
          path: [], walkDist: 0, speed: 46 + (idx % 4) * 3,
          bubble: null, bubbleUntil: 0, carry: null, task: null,
          idleWait: 1.2 + (idx % 5) * 0.8, bobSeed: idx * 1.41
        });
      }
    });

    for (const id of [...STATE.actors.keys()]) {
      if (!keep.has(id)) STATE.actors.delete(id);
    }
    syncRoomDecorFromState();
  }

  function syncRoomDecorFromState() {
    STATE.kanoPins = [];
    if (S.kano?.results?.features) {
      let n = 0;
      S.kano.results.features.forEach(fr => {
        (fr.answers || []).forEach(a => {
          const cat = PP.normKanoCat ? PP.normKanoCat(a.cat) : (a.cat || "I");
          const q = { M: [1, 1], P: [1, 0], A: [0, 0], I: [0, 1], R: [0, 1], Q: [0, 0] }[cat] || [0, 1];
          STATE.kanoPins.push({ x: 222 + q[0] * 26 + ((n * 5) % 20), y: 20 + q[1] * 10 + ((n * 3) % 7), cat });
          n++;
        });
      });
    }
    if (S.fd?.results?.rounds?.length) {
      STATE.fdRound = S.fd.results.rounds.length;
      STATE.fdTotal = Math.max(STATE.fdRound, 2);
    }
    if (S.ahp?.results?.people?.length) {
      const agg = PP.ahpAggregate(S.ahp.results.people);
      STATE.ahpCrOk = agg.CR <= 0.10;
      if (agg.w && agg.w.length >= 2) STATE.ahpTilt = Math.max(-1, Math.min(1, (agg.w[0] - agg.w[1]) * 2.2));
    }
    STATE.qfdDots = [];
    if (S.qfd?.needs?.length && S.qfd?.chars?.length) {
      const needs = S.qfd.needs.slice(0, 4);
      const chars = S.qfd.chars.slice(0, 5);
      needs.forEach((nd, r) => {
        chars.forEach((ch, c) => {
          const v = (S.qfd.rel[nd.id] && S.qfd.rel[nd.id][ch.id]) || 0;
          if (v) STATE.qfdDots.push({ r, c, v });
        });
      });
    }
  }

  /* ---------- Crisp 1:1 integer-snapped pixel primitive ---------- */
  function px(x, y, w, h, c) {
    const s = STATE.scale;
    const x0 = Math.round(x * s);
    const y0 = Math.round(y * s);
    const x1 = Math.round((x + w) * s);
    const y1 = Math.round((y + h) * s);
    ctx.fillStyle = c;
    ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
  }

  /* ---------- 2-Pass Auto-Outlined RPG Character Sprite (18×26 art-px buffer!) ---------- */
  function drawCharacter(a) {
    const L = a.look;
    const moving = a.path.length > 0;
    const stride = moving ? Math.floor(a.walkDist / 4.8) % 4 : 0; // 0: L-step, 1: pass, 2: R-step, 3: pass
    const bob = moving ? (stride === 1 || stride === 3 ? -1 : 0) : (a.pose === "sit" ? 0 : (Math.sin(STATE.clock * 2.6 + a.bobSeed) > 0.72 ? -1 : 0));
    const sit = !moving && a.pose === "sit";
    const typing = !moving && a.pose === "type";

    const SW = 18, SH = 26;
    const grid = Array.from({ length: SH }, () => Array(SW).fill(null));
    const dir = a.dir;
    const side = dir === "left" || dir === "right";
    const flip = dir === "left";

    const put = (x, y, w, h, c) => {
      for (let j = y; j < y + h; j++) {
        if (j < 0 || j >= SH) continue;
        for (let i = x; i < x + w; i++) {
          const xi = flip ? (SW - 1 - i) : i;
          if (xi >= 0 && xi < SW) grid[j][xi] = c;
        }
      }
    };

    const hair = L.hairC;
    const hairHi = shadeHex(hair, 0.24);
    const hairDk = shadeHex(hair, -0.25);
    const skin = L.skin;
    const skinDk = shadeHex(skin, -0.15);
    const blush = "#E28B7E";
    const eye = "#231E1B";
    const bodyCol = { blazer: "#38404F", coat: "#F6F5F0", hoodie: L.shirt, badge: L.shirt, shirt: L.shirt }[L.outfit] || L.shirt;
    const bodyHi = shadeHex(bodyCol, 0.16);
    const bodyDk = shadeHex(bodyCol, -0.22);
    const pants = L.outfit === "blazer" ? "#292E3A" : L.outfit === "coat" ? "#3A495C" : "#384A66";
    const pantsDk = shadeHex(pants, -0.25);
    const shoe = "#2C2420";
    const shoeHi = "#4A3E38";

    // ---- 1. LEGS & SHOES (real visible stepping stride!) ----
    if (sit) {
      if (side) {
        put(7, 19, 6, 3, pants);
        put(11, 21, 3, 2, shoe);
      } else {
        put(5, 19, 3, 3, pants); put(10, 19, 3, 3, pants);
        put(5, 21, 3, 2, shoe);  put(10, 21, 3, 2, shoe);
      }
    } else if (side) {
      if (!moving || stride === 1 || stride === 3) {
        // Passing / standing
        put(7, 17, 4, 5, pants);
        put(7, 22, 5, 2, shoe);
        put(8, 22, 2, 1, shoeHi);
      } else if (stride === 0) {
        // Front leg stepping forward, back leg trailing behind
        put(4, 17, 3, 4, pantsDk);
        put(3, 21, 4, 2, shoe);
        put(9, 17, 4, 4, pants);
        put(10, 21, 4, 2, shoe);
        put(11, 21, 2, 1, shoeHi);
      } else {
        // Opposite legs
        put(9, 17, 3, 4, pantsDk);
        put(10, 21, 4, 2, shoe);
        put(4, 17, 4, 4, pants);
        put(3, 21, 4, 2, shoe);
        put(4, 21, 2, 1, shoeHi);
      }
    } else {
      // Front/back walk: alternating stepping legs
      const lUp = moving && stride === 0 ? -2 : 0;
      const rUp = moving && stride === 2 ? -2 : 0;
      put(5, 17, 3, 5 + (lUp ? -1 : 0), rUp ? pantsDk : pants);
      put(5, 22 + lUp, 3, 2, shoe);
      put(10, 17, 3, 5 + (rUp ? -1 : 0), lUp ? pantsDk : pants);
      put(10, 22 + rUp, 3, 2, shoe);
    }

    // ---- 2. BACK ARM (side walk) ----
    if (side && moving) {
      const ab = stride === 0 ? -2 : (stride === 2 ? 2 : 0);
      put(8 + ab, 13, 2, 4, bodyDk);
      put(8 + ab, 17, 2, 1, skinDk);
    }

    // ---- 3. TORSO & OUTFIT ----
    if (side) {
      put(6, 12, 6, 6, bodyCol);
      put(7, 12, 3, 2, bodyHi);
      put(10, 12, 2, 6, L.outfit === "blazer" ? "#FFFFFF" : bodyDk);
      if (L.outfit === "blazer") put(11, 13, 1, 4, L.shirt);
    } else {
      put(5, 12, 8, 6, bodyCol);
      put(6, 12, 6, 1, bodyHi);
      if (dir === "down") {
        if (L.outfit === "blazer") {
          put(8, 12, 2, 2, "#FFFFFF");
          put(8, 14, 2, 4, L.shirt);
        } else if (L.outfit === "coat") {
          put(8, 12, 2, 6, L.shirt);
          put(7, 13, 1, 5, "#DCDAD2");
          put(10, 13, 1, 5, "#DCDAD2");
        } else if (L.outfit === "hoodie") {
          put(6, 12, 6, 1, bodyDk);
          put(7, 13, 1, 3, "#FFFFFF");
          put(10, 13, 1, 3, "#FFFFFF");
          put(7, 16, 4, 2, bodyDk);
        } else if (L.outfit === "badge") {
          put(10, 14, 2, 2, "#FFFFFF");
          put(10, 13, 1, 1, eye);
        } else {
          put(7, 12, 4, 1, "#FFFFFF");
          put(8, 13, 2, 1, bodyDk);
        }
      } else {
        put(6, 12, 6, 2, bodyDk);
      }
    }

    // ---- 4. FRONT ARMS ----
    if (side) {
      const af = moving ? (stride === 0 ? 2 : (stride === 2 ? -2 : 0)) : 0;
      const lift = typing ? (Math.floor(STATE.clock * 10) % 2 ? -1 : 0) : 0;
      put(7 + af, 13 + lift, 2, 4, bodyCol);
      put(7 + af, 17 + lift, 2, 1, skin);
      if (a.carry) {
        put(11, 13, 3, 4, a.carry === "clipboard" ? "#B88A52" : (KANO_COL[a.carry] || "#E39D2D"));
        if (a.carry === "clipboard") put(12, 14, 2, 2, "#FFFFFF");
      }
    } else {
      const lArm = moving ? (stride === 2 ? -1 : (stride === 0 ? 1 : 0)) : (typing ? (Math.floor(STATE.clock * 10) % 2 ? -1 : 0) : 0);
      const rArm = moving ? (stride === 0 ? -1 : (stride === 2 ? 1 : 0)) : (typing ? (Math.floor(STATE.clock * 10) % 2 ? 0 : -1) : 0);
      const wave = a.bubble && a.bubble.kind === "talk" && Math.floor(STATE.clock * 5) % 2 ? -2 : 0;
      put(3, 12 + lArm, 2, 5, bodyDk);
      put(3, 17 + lArm, 2, 1, skin);
      put(13, 12 + rArm + wave, 2, 5, bodyDk);
      put(13, 17 + rArm + wave, 2, 1, skin);
      if (a.carry) put(13, 13, 3, 4, a.carry === "clipboard" ? "#B88A52" : (KANO_COL[a.carry] || "#E39D2D"));
    }

    // ---- 5. CHIBI RPG HEAD (expressive 2px eyes + highlight + hair shading!) ----
    if (L.hair === "long") put(4, 4, 10, 10, hair);
    if (L.hair === "covered") {
      const cov = shadeHex(L.shirt, -0.2);
      put(4, 2, 10, 10, cov);
      put(5, 1, 8, 1, shadeHex(L.shirt, -0.08));
    }

    if (dir === "up") {
      put(5, 3, 8, 9, L.hair === "bald" ? skin : hair);
      if (L.hair === "bald") { put(5, 8, 8, 2, hair); }
      else if (L.hair !== "covered") { put(6, 4, 6, 2, hairHi); }
      if (L.hair === "bun") { put(7, 1, 4, 2, hairDk); put(8, 1, 2, 1, hairHi); }
      if (L.hair === "covered") put(4, 2, 10, 10, shadeHex(L.shirt, -0.2));
    } else if (side) {
      put(6, 4, 7, 8, skin);
      put(6, 10, 7, 2, skinDk);
      if (L.hair === "covered") {
        const cov = shadeHex(L.shirt, -0.2);
        put(5, 2, 8, 3, cov);
        put(4, 5, 4, 7, cov);
      } else if (L.hair === "bald") {
        put(5, 6, 2, 3, hair);
      } else {
        put(5, 2, 8, 3, hair);
        put(6, 3, 5, 1, hairHi);
        put(4, 5, 4, L.hair === "long" ? 8 : 4, hair);
        if (L.hair === "spiky") { put(6, 1, 2, 1, hair); put(9, 1, 2, 1, hair); }
        if (L.hair === "bun") { put(3, 2, 2, 3, hairDk); }
      }
      // Glossy 2px eye
      put(11, 7, 1, 2, eye);
      put(11, 7, 1, 1, "#4A433E");
      put(10, 9, 1, 1, blush);
      if (L.glasses) { put(10, 6, 3, 1, eye); put(10, 7, 1, 2, eye); }
      if (L.beard) put(10, 10, 3, 2, hair);
    } else {
      // Front face
      put(5, 4, 8, 8, skin);
      put(4, 7, 1, 2, skin);
      put(13, 7, 1, 2, skin);
      put(5, 11, 8, 1, skinDk);
      if (L.hair === "covered") {
        const cov = shadeHex(L.shirt, -0.2);
        put(4, 2, 10, 3, cov);
        put(4, 5, 1, 7, cov);
        put(13, 5, 1, 7, cov);
      } else if (L.hair === "bald") {
        put(4, 6, 1, 2, hair);
        put(13, 6, 1, 2, hair);
        put(7, 4, 2, 1, "#FFF5E8");
      } else {
        put(5, 2, 8, 3, hair);
        put(6, 3, 6, 1, hairHi);
        put(4, 3, 1, 4, hair);
        put(13, 3, 1, 4, hair);
        put(5, 5, 3, 1, hair);
        if (L.hair === "spiky") { put(5, 1, 2, 1, hair); put(8, 1, 2, 1, hair); put(11, 1, 2, 1, hair); }
        if (L.hair === "bun") { put(7, 0, 4, 2, hairDk); put(8, 0, 2, 1, hairHi); }
      }
      // Expressive 2px eyes with 1px white sparkle
      put(6, 7, 2, 2, eye); put(6, 7, 1, 1, "#FFFFFF");
      put(10, 7, 2, 2, eye); put(10, 7, 1, 1, "#FFFFFF");
      put(5, 9, 1, 1, blush); put(12, 9, 1, 1, blush);
      // Mouth
      const talkM = a.bubble && a.bubble.kind === "talk" && Math.floor(STATE.clock * 7) % 2;
      put(8, 10, 2, talkM ? 2 : 1, talkM ? "#7B332A" : "#B56154");
      if (L.glasses) {
        put(5, 6, 4, 1, eye); put(9, 6, 4, 1, eye);
        put(5, 7, 1, 2, eye); put(8, 7, 2, 1, eye); put(12, 7, 1, 2, eye);
      }
      if (L.beard) { put(5, 10, 2, 2, hair); put(11, 10, 2, 2, hair); put(7, 11, 4, 1, hair); }
    }

    // ---- 6. PASS 2: GROUND SHADOW + CRISP AUTO-OUTLINE + BLIT ----
    const ax = Math.round(a.x);
    const ay = Math.round(a.y);
    const ox = ax - Math.floor(SW / 2);
    const oy = ay - 24 + bob + (sit ? 2 : 0);

    // Soft oval ground shadow
    const s = STATE.scale;
    ctx.fillStyle = "rgba(35, 28, 22, 0.22)";
    ctx.beginPath();
    ctx.ellipse(ax * s, ay * s, 6.2 * s, 2.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Auto-outline: draw crisp 1 art-px dark outline on empty cells adjacent to any opaque sprite pixel
    const outlineCol = "#2C231E";
    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        if (grid[y][x]) continue;
        if ((y > 0 && grid[y - 1][x]) || (y < SH - 1 && grid[y + 1][x]) || (x > 0 && grid[y][x - 1]) || (x < SW - 1 && grid[y][x + 1])) {
          px(ox + x, oy + y, 1, 1, outlineCol);
        }
      }
    }
    // Blit sprite pixels
    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        const c = grid[y][x];
        if (c) px(ox + x, oy + y, 1, 1, c);
      }
    }

    // Subtle gold pin above Researcher
    if (a.isYou) px(ax - 1, oy - 2, 2, 2, "#E39D2D");

    // ---- 7. CRISP HiDPI NAME TAG ----
    const shortName = a.name.length > 10 ? a.name.slice(0, 9) + "…" : a.name;
    const fsz = Math.max(10, Math.round(10.5 * STATE.dpr));
    ctx.font = `600 ${fsz}px Inter, 'Noto Sans TC', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const padX = Math.round(6 * STATE.dpr);
    const tw = Math.min(Math.round(88 * STATE.dpr), Math.max(Math.round(32 * STATE.dpr), Math.ceil(ctx.measureText(shortName).width) + padX * 2));
    const th = Math.round(15 * STATE.dpr);
    const tx = Math.round(ax * s - tw / 2);
    const ty = Math.round((ay + 2) * s);

    ctx.fillStyle = a.isYou ? "rgba(38, 34, 31, 0.92)" : "rgba(255, 255, 255, 0.94)";
    ctx.fillRect(tx, ty, tw, th);
    ctx.fillStyle = a.isYou ? "#F4C46A" : L.shirt;
    ctx.fillRect(tx, ty, Math.max(2, Math.round(3 * STATE.dpr)), th);
    ctx.strokeStyle = "rgba(44, 35, 30, 0.22)";
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
    ctx.fillStyle = a.isYou ? "#FFFFFF" : "#1F1D1B";
    ctx.fillText(shortName, Math.round(ax * s) + Math.round(1 * STATE.dpr), ty + th / 2 + 0.5);

    // ---- 8. FLOATING PIXEL SPEECH / THOUGHT BUBBLE ----
    if (a.bubble && STATE.clock < a.bubbleUntil) {
      drawBubble(Math.round(ax * s), Math.round((oy - 2) * s), a.bubble);
    }
  }

  function drawBubble(cx, bottomY, b) {
    const fsz = Math.max(10, Math.round(11 * STATE.dpr));
    ctx.font = `700 ${fsz}px Inter, 'Noto Sans TC', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const bw = b.text ? Math.min(Math.round(96 * STATE.dpr), Math.max(Math.round(34 * STATE.dpr), Math.ceil(ctx.measureText(b.text).width) + Math.round(14 * STATE.dpr))) : Math.round(34 * STATE.dpr);
    const bh = Math.round(18 * STATE.dpr);
    const bx = Math.max(6, Math.min(canvas.width - bw - 6, Math.round(cx - bw / 2)));
    const by = Math.max(6, bottomY - bh);
    const border = b.kind === "alert" ? "#C24141" : (b.kind === "ok" ? "#2E7D32" : "#2C231E");
    const bd = Math.max(1, Math.round(1.5 * STATE.dpr));

    ctx.fillStyle = border;
    ctx.fillRect(bx - bd, by, bw + bd * 2, bh);
    ctx.fillRect(bx, by - bd, bw, bh + bd * 2);
    ctx.fillStyle = b.kind === "think" ? "#FAF6EE" : (b.bg || "#FFFFFF");
    ctx.fillRect(bx, by, bw, bh);

    // Pointer tail
    const tw = Math.round(4 * STATE.dpr);
    ctx.fillStyle = border;
    ctx.fillRect(cx - tw / 2, by + bh + bd, tw, bd * 2);
    ctx.fillStyle = b.kind === "think" ? "#FAF6EE" : "#FFFFFF";
    ctx.fillRect(cx - tw / 2 + 1, by + bh, Math.max(2, tw - 2), bd * 2);

    if (b.kind === "think") {
      const step = Math.floor(STATE.clock * 3.5) % 4;
      const dot = Math.max(2, Math.round(3.2 * STATE.dpr));
      const gap = Math.round(7 * STATE.dpr);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < step ? "#E39D2D" : "#BDB6AA";
        ctx.fillRect(Math.round(bx + bw / 2 - gap - dot / 2 + i * gap), Math.round(by + bh / 2 - dot / 2), dot, dot);
      }
    } else {
      ctx.fillStyle = b.fg || "#1F1D1B";
      ctx.fillText(b.text || "…", bx + bw / 2, by + bh / 2 + 0.5);
    }
  }

  /* ---------- Cozy 3/4 Top-Down Pixel Studio Architecture ---------- */
  function drawWindow(x, y, w, h) {
    px(x, y, w, h, "#6E5A46");
    px(x + 1, y + 1, w - 2, h - 2, "#BCE0F5");
    px(x + 1, y + 1, w - 2, 3, "#9FD0EE");
    // Drifting tiny cloud
    const cx = x + 2 + (Math.floor(STATE.clock * 1.2 + x) % Math.max(2, w - 6));
    px(cx, y + 3, 4, 2, "#FFFFFF");
    // Window mullion & sill
    px(x + Math.floor(w / 2), y + 1, 1, h - 2, "#8D755C");
    px(x - 1, y + h, w + 2, 1, "#D8CCB9");
  }

  function drawPlant(x, y) {
    // Ground shadow
    px(x, y + 8, 7, 2, "rgba(35,28,22,0.16)");
    // Terracotta pot with rim highlight
    px(x + 1, y + 5, 5, 4, "#B8633C");
    px(x, y + 4, 7, 2, "#CC764D");
    px(x + 1, y + 6, 1, 3, "#9C4E2C");
    // Lush layered foliage
    px(x, y + 1, 7, 3, "#2E6F38");
    px(x + 1, y - 1, 5, 3, "#428E4B");
    px(x + 2, y, 2, 1, "#6AB56E");
  }

  function drawOfficeBackground() {
    // Warm architectural border frame
    ctx.fillStyle = "#CFC6B6";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // ---- CONTINUOUS WOODEN HALLWAY ALONG BOTTOM (y = 84..123) ----
    px(4, 84, GW - 8, 39, "#E3D5BC");
    // Staggered horizontal oak planks
    for (let y = 86; y < 122; y += 6) {
      px(4, y, GW - 8, 1, "#D4C3A5");
      const off = (y % 12 === 0) ? 14 : 0;
      for (let x = 4 + off; x < GW - 6; x += 28) px(x, y, 1, 6, "#D4C3A5");
    }
    // Hallway top wall shadow
    px(4, 84, GW - 8, 2, "rgba(44, 35, 30, 0.14)");
    // Woven terracotta-and-oatmeal runner carpet
    px(26, 97, GW - 52, 15, "#C7B293");
    px(28, 99, GW - 56, 11, "#E8DEC9");
    px(30, 100, GW - 60, 1, "#D39F5C");
    px(30, 108, GW - 60, 1, "#D39F5C");

    // ---- 6 SIDE-BY-SIDE STUDIO ROOMS ----
    Object.values(ROOMS).forEach(r => {
      const isAct = STATE.activeRoom === r.id;
      const isBusy = STATE.busyRoom === r.id;
      const isHov = STATE.hoverRoom === r.id;

      // Floor with subtle alternating wood/tile pattern
      px(r.x + 2, r.y + 22, r.w - 4, r.h - 24, r.floor);
      for (let y = r.y + 24; y < r.y + r.h - 2; y += 8) {
        for (let x = r.x + 2; x < r.x + r.w - 2; x += 12) {
          if (((x + y) >> 3) % 2 === 0) px(x, y, Math.min(12, r.x + r.w - 2 - x), 8, r.floor2);
        }
      }

      // 3/4 Back Wall (tall plaster wall + wood baseboard + floor ambient occlusion shadow!)
      px(r.x + 2, r.y + 2, r.w - 4, 18, "#FAF6EE");
      px(r.x + 2, r.y + 2, r.w - 4, 2, "#EDE6D8");
      px(r.x + 2, r.y + 19, r.w - 4, 3, "#C6B193");
      px(r.x + 2, r.y + 22, r.w - 4, 2, "rgba(44, 35, 30, 0.12)");

      // Active / Busy warm room highlight
      if (isBusy) {
        px(r.x + 2, r.y + 22, r.w - 4, r.h - 24, "rgba(227, 157, 45, 0.14)");
      } else if (isAct || isHov) {
        px(r.x + 2, r.y + 22, r.w - 4, r.h - 24, "rgba(227, 157, 45, 0.06)");
      }

      // Crisp 3-tone architectural walls with open bottom doorway
      const wallTop = isBusy ? "#C87A19" : (isAct ? "#4E463E" : "#7D7469");
      const wallFace = isBusy ? "#E39D2D" : (isAct ? "#6A6156" : "#988F83");
      px(r.x, r.y, r.w, 2, wallTop);
      px(r.x, r.y, 2, r.h, wallTop);
      px(r.x + r.w - 2, r.y, 2, r.h, wallTop);

      const doorW = 24;
      const dL = r.doorX - doorW / 2;
      const dR = r.doorX + doorW / 2;
      px(r.x, r.y + r.h - 3, dL - r.x, 2, wallTop);
      px(r.x, r.y + r.h - 1, dL - r.x, 2, wallFace);
      px(dR, r.y + r.h - 3, (r.x + r.w) - dR, 2, wallTop);
      px(dR, r.y + r.h - 1, (r.x + r.w) - dR, 2, wallFace);
      // Warm wood door posts + threshold
      px(dL - 1, r.y + r.h - 4, 2, 5, "#8E633A");
      px(dR - 1, r.y + r.h - 4, 2, 5, "#8E633A");
      px(dL + 1, r.y + r.h - 1, doorW - 2, 2, "#D2BE9E");

      // Crisp HiDPI Room Badge on top-left of back wall
      const label = isZh() ? r.zh : r.en;
      const fsz = Math.max(9, Math.round(10 * STATE.dpr));
      ctx.font = `700 ${fsz}px Inter, 'Noto Sans TC', sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const lw = Math.ceil(ctx.measureText(label).width) + Math.round(10 * STATE.dpr);
      const lh = Math.round(15 * STATE.dpr);
      const lx = Math.round((r.x + 4) * STATE.scale);
      const ly = Math.round((r.y + 4) * STATE.scale);
      ctx.fillStyle = isBusy ? r.accent : (isAct ? "#26221E" : "rgba(44, 38, 33, 0.78)");
      ctx.fillRect(lx, ly, lw, lh);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(label, lx + Math.round(5 * STATE.dpr), ly + lh / 2 + 0.5);
    });

    // ---- DETAILED FURNITURE & LIVE PIXEL PROPS ----
    drawInterviewProps();
    drawFocusGroupProps();
    drawKanoProps();
    drawDelphiProps();
    drawAhpProps();
    drawQfdProps();
    drawHallwayProps();
  }

  function drawInterviewProps() {
    // Sunlit window + waveform monitor + REC light
    drawWindow(62, 7, 16, 11);
    px(81, 8, 13, 9, "#242A34");
    for (let i = 0; i < 5; i++) {
      const h = STATE.busyRoom === "int" ? (1 + ((Math.floor(STATE.clock * 8 + i * 2)) % 5)) : (1 + (i % 3));
      px(83 + i * 2, 13 - Math.floor(h / 2), 1, h, "#6DD5BC");
    }
    const recOn = STATE.busyRoom === "int" && Math.floor(STATE.clock * 2.5) % 2 === 0;
    px(92, 9, 2, 2, recOn ? "#E83B3B" : "#7A5B56");

    // Soft cozy rug under interview area
    px(16, 38, 72, 28, "#E4D1B7");
    px(18, 40, 68, 24, "#EDE0CB");

    // Two cushioned armchairs (left & right)
    // Left chair
    px(18, 45, 11, 13, "#B86B27");
    px(18, 45, 3, 13, "#965319");
    px(21, 47, 7, 9, "#D6893F");
    // Right chair
    px(75, 45, 11, 13, "#B86B27");
    px(83, 45, 3, 13, "#965319");
    px(76, 47, 7, 9, "#D6893F");

    // Shaded oak interview desk + mic + laptop + notebook
    px(34, 59, 36, 3, "rgba(35,28,22,0.18)"); // shadow
    px(34, 42, 36, 15, "#B98854");
    px(35, 43, 34, 2, "#CFA06C");            // top bevel highlight
    px(34, 55, 36, 4, "#8E6236");            // front face
    // Boom mic & notebook
    px(51, 45, 2, 5, "#2C2826");
    px(50, 44, 4, 2, "#464240");
    px(38, 47, 8, 5, "#FFFFFF");
    px(39, 48, 5, 1, "#B8B0A4");
    px(58, 46, 9, 6, "#343B47");             // laptop
    px(59, 47, 7, 4, "#7DB6E8");

    // Standing floor lamp
    px(11, 31, 6, 4, "#F5C96B");
    px(13, 35, 2, 11, "#6C5642");
    px(11, 46, 6, 2, "#544232");
  }

  function drawFocusGroupProps() {
    // Wall whiteboard with live For/Against stance bar
    px(164, 8, 28, 11, "#FFFFFF");
    px(163, 7, 30, 1, "#8C8378"); px(163, 19, 30, 1, "#8C8378");
    px(163, 7, 1, 13, "#8C8378"); px(192, 7, 1, 13, "#8C8378");
    px(166, 12, 10, 3, "#2E8540");
    px(176, 12, 4, 3, "#D1CBC1");
    px(180, 12, 9, 3, "#C94646");

    // Soft round rug
    const s = STATE.scale;
    const cx = 151 * s, cy = 51 * s;
    ctx.fillStyle = "rgba(182, 168, 144, 0.35)";
    ctx.beginPath(); ctx.ellipse(cx, cy + 2 * s, 30 * s, 21 * s, 0, 0, Math.PI * 2); ctx.fill();

    // 6 chairs arranged neatly around round table
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const sx = Math.round(151 + Math.cos(ang) * 23) - 4;
      const sy = Math.round(50 + Math.sin(ang) * 15) - 3;
      px(sx, sy + 1, 8, 6, "#4A5463");
      px(sx + 1, sy, 6, 4, "#677386");
    }

    // Round wooden conference table with 3D rim & shadow
    ctx.fillStyle = "rgba(35, 28, 22, 0.22)";
    ctx.beginPath(); ctx.ellipse(cx, cy + 4 * s, 16.5 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8F6338";
    ctx.beginPath(); ctx.ellipse(cx, cy + 2 * s, 16 * s, 11.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#C4945F";
    ctx.beginPath(); ctx.ellipse(cx, cy, 16 * s, 11.5 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#D4A874";
    ctx.beginPath(); ctx.ellipse(cx, cy - 0.5 * s, 13.5 * s, 9.5 * s, 0, 0, Math.PI * 2); ctx.fill();

    // Center table mic puck + tiny notebooks
    px(149, 49, 4, 3, STATE.busyRoom === "grp" ? "#E39D2D" : "#383532");
    px(141, 47, 3, 2, "#FFFFFF");
    px(158, 51, 3, 2, "#FFFFFF");
  }

  function drawKanoProps() {
    // Framed 2x2 Quadrant Kano Wallboard (with real sticky notes!)
    px(217, 15, 66, 26, "#8D8478");
    px(218, 16, 64, 24, "#FFFFFF");
    px(250, 17, 1, 22, "#D8D2C6");
    px(219, 28, 62, 1, "#D8D2C6");
    const pins = STATE.kanoPins.length ? STATE.kanoPins : [
      { x: 226, y: 19, cat: "A" }, { x: 256, y: 19, cat: "P" },
      { x: 264, y: 21, cat: "P" }, { x: 260, y: 32, cat: "M" }, { x: 228, y: 32, cat: "I" }
    ];
    pins.slice(-14).forEach(pin => {
      px(pin.x, pin.y + 1, 4, 4, "rgba(0,0,0,0.12)");
      px(pin.x, pin.y, 4, 4, KANO_COL[pin.cat] || "#E39D2D");
    });

    // Survey clipboard table
    px(226, 61, 46, 3, "rgba(35,28,22,0.16)");
    px(226, 48, 46, 11, "#B08556");
    px(227, 49, 44, 2, "#C79C6D");
    px(226, 58, 46, 3, "#896138");
    px(233, 50, 8, 6, "#FFFFFF");
    px(247, 50, 10, 6, "#E39D2D");
    px(262, 51, 5, 5, "#2E8540");
  }

  function drawDelphiProps() {
    // Wide Glowing Fuzzy-Triangle Monitor mounted on back wall
    px(317, 15, 64, 24, "#2B303B");
    px(319, 17, 60, 20, "#171E28");
    // Grid lines on screen
    px(319, 34, 60, 1, "#2A3647");
    // 3 converging fuzzy triangles
    const s = STATE.scale;
    const spread = Math.max(5, 18 - (STATE.fdRound - 1) * 5.5);
    const cols = ["rgba(98,125,245,0.85)", "rgba(62,190,175,0.85)", "rgba(244,185,72,0.95)"];
    cols.forEach((col, i) => {
      const cx = (349 + (i - 1) * (spread * 0.45)) * s;
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.5, 1.2 * s);
      ctx.beginPath();
      ctx.moveTo(cx - spread * 0.6 * s, 34 * s);
      ctx.lineTo(cx, 20 * s);
      ctx.lineTo(cx + spread * 0.6 * s, 34 * s);
      ctx.stroke();
    });

    // Expert review console desk
    px(318, 61, 62, 3, "rgba(35,28,22,0.16)");
    px(318, 48, 62, 11, "#8A91A2");
    px(319, 49, 60, 2, "#A6ADC0");
    px(318, 58, 62, 3, "#687082");
    px(326, 51, 9, 5, "#FFFFFF");
    px(344, 51, 9, 5, "#FFFFFF");
    px(362, 51, 9, 5, "#FFFFFF");
  }

  function drawAhpProps() {
    // Wall Priority Bars + CR LED
    px(446, 7, 44, 15, "#FFFFFF");
    px(445, 6, 46, 1, "#8D8478"); px(445, 22, 46, 1, "#8D8478");
    px(449, 10, 24, 2, "#26221E");
    px(449, 14, 16, 2, "#E39D2D");
    px(449, 18, 10, 2, "#8C857B");
    px(482, 9, 4, 4, STATE.ahpCrOk === false ? "#C94646" : (STATE.ahpCrOk === true ? "#2E8540" : "#B8B1A6"));

    // Oak Drafting Desk with detailed brass balance scale
    px(416, 61, 64, 3, "rgba(35,28,22,0.16)");
    px(416, 44, 64, 15, "#B98A56");
    px(417, 45, 62, 2, "#CFA06C");
    px(416, 58, 64, 3, "#8D6237");

    // Live tilting brass balance scale
    const s = STATE.scale;
    const scx = 448 * s, scy = 48 * s;
    const tilt = (STATE.busyRoom === "ahp" ? Math.sin(STATE.clock * 4) * 3.5 : STATE.ahpTilt * 3.5) * s;
    px(447, 46, 2, 8, "#2C231E");
    px(443, 54, 10, 2, "#2C231E");
    ctx.strokeStyle = "#2C231E";
    ctx.lineWidth = Math.max(1.5, 1.2 * s);
    ctx.beginPath();
    ctx.moveTo(scx - 14 * s, scy - tilt);
    ctx.lineTo(scx + 14 * s, scy + tilt);
    ctx.stroke();
    ctx.fillStyle = "#E39D2D";
    ctx.fillRect(scx - 17 * s, scy - tilt + s, 7 * s, 3.5 * s);
    ctx.fillStyle = "#4C5FD5";
    ctx.fillRect(scx + 10 * s, scy + tilt + s, 7 * s, 3.5 * s);
  }

  function drawQfdProps() {
    // Architectural House of Quality pinned to wall!
    const s = STATE.scale;
    const hx = 532, hy = 13;
    ctx.fillStyle = "#D5E1D0";
    ctx.beginPath();
    ctx.moveTo(hx * s, (hy + 11) * s);
    ctx.lineTo((hx + 25) * s, hy * s);
    ctx.lineTo((hx + 50) * s, (hy + 11) * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#546B52";
    ctx.lineWidth = Math.max(1, 0.8 * s);
    ctx.stroke();
    px(hx, hy + 11, 50, 21, "#FFFFFF");
    ctx.strokeRect(hx * s, (hy + 11) * s, 50 * s, 21 * s);

    const dots = STATE.qfdDots.length ? STATE.qfdDots : [
      { r: 0, c: 0, v: 9 }, { r: 0, c: 2, v: 3 }, { r: 1, c: 1, v: 9 }, { r: 2, c: 3, v: 9 }, { r: 3, c: 4, v: 3 }
    ];
    dots.forEach(d => px(hx + 5 + d.c * 9, hy + 14 + d.r * 4.5, 4, 2.5, d.v === 9 ? "#2E8540" : (d.v === 3 ? "#E39D2D" : "#9BA39A")));

    // Drafting table + blueprint sheet
    px(506, 61, 40, 3, "rgba(35,28,22,0.16)");
    px(506, 48, 40, 11, "#9E8264");
    px(507, 49, 38, 2, "#B79B7C");
    px(506, 58, 40, 3, "#785F45");
    px(510, 50, 32, 7, "#EEF5FA");
    px(512, 52, 16, 1, "#6C95B8");
    px(512, 54, 22, 1, "#6C95B8");
  }

  function drawHallwayProps() {
    // Left Coffee Corner (espresso bar + rising steam!)
    px(8, 86, 26, 10, "#7D593A");
    px(9, 87, 24, 2, "#9A724F");
    px(11, 88, 9, 6, "#363230");
    px(13, 89, 2, 2, "#D94343");
    px(23, 90, 4, 4, "#FFFFFF");
    const stOff = Math.floor(STATE.clock * 3) % 3;
    px(24, 87 - stOff, 1, 2, "rgba(255,255,255,0.85)");

    // Potted studio plants neatly between doorways
    [98, 197, 296, 395, 494].forEach(x0 => drawPlant(x0, 84));

    // Right Report Computer & Printer Station
    px(560, 86, 32, 11, "#6E665C");
    px(561, 87, 30, 2, "#877E73");
    px(563, 88, 12, 7, "#222731");
    px(564, 89, 10, 5, STATE.reportTyping ? "#7BE0A0" : "#628EC2");
    px(578, 89, 11, 6, "#ECE8DF");
    px(580, 87, 7, 3, "#FFFFFF");
    if (STATE.reportTyping || STATE.draftSpark > STATE.clock) {
      const py = 82 - (Math.floor(STATE.clock * 8) % 5);
      px(581, py, 5, 4, "#FFF8DC");
    }
  }

  /* ---------- Walking update loop ---------- */
  function stepActors(dt) {
    STATE.actors.forEach(a => {
      if (a.path.length > 0) {
        const tgt = a.path[0];
        const dx = tgt.x - a.x;
        const dy = tgt.y - a.y;
        const dist = Math.hypot(dx, dy);
        const curSpeed = a.fast ? 130 : a.speed;
        const move = curSpeed * dt;
        if (dist <= move + 0.4) {
          a.x = tgt.x;
          a.y = tgt.y;
          a.path.shift();
          if (a.path.length === 0) {
            a.dir = a.arriveDir;
            a.pose = a.arrivePose;
          }
        } else {
          a.x += (dx / dist) * move;
          a.y += (dy / dist) * move;
          a.walkDist += move;
          if (Math.abs(dx) > Math.abs(dy)) a.dir = dx < 0 ? "left" : "right";
          else a.dir = dy < 0 ? "up" : "down";
          a.pose = "walk";
        }
      } else if (!a.task && !STATE.busyRoom && STATE.tourStep < 0) {
        a.idleWait -= dt;
        if (a.idleWait <= 0) {
          const pick = HALL_SPOTS[Math.floor(Math.random() * HALL_SPOTS.length)];
          const jx = (Math.random() - 0.5) * 28;
          const jy = (Math.random() - 0.5) * 6;
          sendActor(a, Math.max(26, Math.min(GW - 26, pick.x + jx)), Math.max(98, Math.min(112, pick.y + jy)), {
            room: "hall",
            dir: pick.dir,
            pose: "stand",
            idleWait: 1.8 + Math.random() * 3.2
          });
        }
      }
    });
  }

  function renderFrame(ts) {
    if (!canvas || !ctx || STATE.collapsed || document.hidden) {
      STATE.raf = 0;
      return;
    }
    const dt = STATE.lastTs ? Math.min(0.08, (ts - STATE.lastTs) / 1000) : 0.016;
    STATE.lastTs = ts;
    if (!reduceMotion()) {
      STATE.clock += dt;
      stepActors(dt);
    }
    ctx.imageSmoothingEnabled = false;
    drawOfficeBackground();

    const sorted = [...STATE.actors.values()].sort((a, b) => a.y - b.y);
    sorted.forEach(drawCharacter);

    STATE.raf = requestAnimationFrame(renderFrame);
  }

  function ensureLoop() {
    if (!STATE.raf && canvas && !STATE.collapsed && !document.hidden) {
      STATE.lastTs = 0;
      STATE.raf = requestAnimationFrame(renderFrame);
    }
  }

  /* ---------- Status Bar ---------- */
  function setActivity(en, zh, busyRoom) {
    STATE.activityEn = en;
    STATE.activityZh = zh || en;
    STATE.busyRoom = busyRoom || null;
    updateStatusBar();
  }

  function updateStatusBar() {
    const el = $("poStatus");
    if (!el) return;
    const text = isZh() ? STATE.activityZh : STATE.activityEn;
    el.innerHTML = `<i class="po-dot ${STATE.busyRoom ? "live" : ""}" aria-hidden="true"></i>${esc(text)}`;
  }

  function releaseAllToLounge() {
    STATE.busyRoom = null;
    STATE.reportTyping = false;
    let i = 0;
    STATE.actors.forEach(a => {
      const spot = HALL_SPOTS[i % HALL_SPOTS.length];
      sendActor(a, spot.x + ((i % 3) - 1) * 10, spot.y, {
        room: "hall",
        dir: spot.dir,
        pose: "stand",
        idleWait: 1.2 + (i % 4) * 0.9
      });
      i++;
    });
    const n = S.personas.length;
    setActivity(`Studio open · ${n} persona${n === 1 ? "" : "s"} strolling`, `工作室開放中 · ${n} 位人物誌走動中`, null);
  }

  /* ---------- Process Hooks ---------- */
  function sendToInterview(personaId, phase) {
    syncActors();
    STATE.activeRoom = "int";
    const you = STATE.actors.get("@you");
    const targetId = personaId || ($("ip") && $("ip").value) || (S.personas[0] && S.personas[0].id);
    const p = STATE.actors.get(targetId);

    sendActor(you, 24, 56, { room: "int", dir: "right", pose: "sit", task: "int", bubble: phase === "ask" ? { kind: "talk", text: "?" } : null, bubbleMs: 2.2 });
    if (p) {
      sendActor(p, 80, 56, {
        room: "int",
        dir: "left",
        pose: "sit",
        task: "int",
        bubble: phase === "think" ? { kind: "think" } : (phase === "talk" ? { kind: "talk", text: "💬" } : null),
        bubbleMs: phase === "talk" ? 3.5 : 0
      });
      if (phase === "think") setActivity(`Interview · ${p.name} is thinking…`, `訪談室 · ${p.name} 思考中…`, "int");
      else if (phase === "talk") setActivity(`Interview · ${p.name} answered`, `訪談室 · ${p.name} 已回覆`, "int");
      else setActivity(`Interview · ready with ${p.name}`, `訪談室 · 準備訪談 ${p.name}`, null);
    }
    STATE.actors.forEach(a => {
      if (a.id !== "@you" && a.id !== targetId && a.task) { a.task = null; a.idleWait = 0.6; }
    });
  }

  function sendToFocusGroup(speakerId, stance) {
    syncActors();
    STATE.activeRoom = "grp";
    const memberIds = (S.group?.members?.length ? S.group.members : S.personas.slice(0, 6).map(p => p.id));
    const cx = 151, cy = 53;
    const allIds = ["@you", ...memberIds];
    allIds.forEach((id, i) => {
      const a = STATE.actors.get(id);
      if (!a) return;
      const ang = (i / Math.max(2, allIds.length)) * Math.PI * 2 - Math.PI / 2;
      const sx = Math.round(cx + Math.cos(ang) * 23);
      const sy = Math.round(cy + Math.sin(ang) * 16);
      const dir = Math.abs(Math.cos(ang)) > Math.abs(Math.sin(ang)) ? (Math.cos(ang) > 0 ? "left" : "right") : (Math.sin(ang) > 0 ? "up" : "down");
      const isSpk = speakerId && (id === speakerId || a.name === speakerId);
      sendActor(a, sx, sy, {
        room: "grp",
        dir,
        pose: isSpk ? "stand" : "sit",
        task: "grp",
        bubble: isSpk ? { kind: "talk", text: stance != null ? (stance > 0 ? "+" + stance : String(stance)) : "💬" } : null,
        bubbleMs: isSpk ? 4.0 : 0
      });
    });
    STATE.actors.forEach(a => {
      if (!allIds.includes(a.id) && a.task) { a.task = null; a.idleWait = 0.5; }
    });
    if (speakerId) {
      const sp = STATE.actors.get(speakerId) || [...STATE.actors.values()].find(x => x.name === speakerId);
      setActivity(`Focus Group · ${sp ? sp.name : "Participant"} speaking`, `焦點團體 · ${sp ? sp.name : "成員"} 發言中`, "grp");
    } else {
      setActivity(`Focus Group · ${memberIds.length} at round table`, `焦點團體 · ${memberIds.length} 位角色就座圓桌`, null);
    }
  }

  let releaseTimer = null;
  function scheduleRelease(taskTag, delayMs) {
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => {
      if (STATE.busyRoom) return;
      STATE.actors.forEach(a => {
        if (!taskTag || a.task === taskTag) {
          a.task = null; a.fast = false; a.carry = null; a.idleWait = 0.6 + Math.random() * 1.4;
        }
      });
    }, delayMs || 3200);
  }

  /* ---------- Room gathering helper (walks all participants into the evaluation room!) ---------- */
  const ROOM_LAYOUTS = {
    kano: {
      active: { x: 250, y: 58, dir: "up" },
      you:    { x: 215, y: 72, dir: "right" },
      wait:   [{ x: 224, y: 74, dir: "up" }, { x: 276, y: 74, dir: "up" }, { x: 236, y: 76, dir: "up" }, { x: 266, y: 76, dir: "up" }, { x: 216, y: 58, dir: "right" }, { x: 284, y: 58, dir: "left" }]
    },
    fd: {
      active: { x: 349, y: 62, dir: "up" },
      you:    { x: 314, y: 72, dir: "right" },
      wait:   [{ x: 325, y: 74, dir: "up" }, { x: 373, y: 74, dir: "up" }, { x: 336, y: 76, dir: "up" }, { x: 362, y: 76, dir: "up" }, { x: 314, y: 56, dir: "right" }, { x: 384, y: 56, dir: "left" }]
    },
    ahp: {
      active: { x: 448, y: 64, dir: "up" },
      you:    { x: 413, y: 72, dir: "right" },
      wait:   [{ x: 423, y: 74, dir: "up" }, { x: 473, y: 74, dir: "up" }, { x: 435, y: 76, dir: "up" }, { x: 462, y: 76, dir: "up" }, { x: 413, y: 56, dir: "right" }, { x: 483, y: 56, dir: "left" }]
    },
    qfd: {
      active: { x: 526, y: 66, dir: "up" },
      you:    { x: 566, y: 62, dir: "up" },
      wait:   [{ x: 514, y: 74, dir: "up" }, { x: 544, y: 74, dir: "up" }, { x: 572, y: 74, dir: "up" }, { x: 528, y: 76, dir: "up" }, { x: 558, y: 76, dir: "up" }, { x: 512, y: 56, dir: "right" }]
    }
  };

  function getParticipantsFor(roomKey) {
    if (roomKey === "fd" && Array.isArray(S.fd?.who) && S.fd.who.length) return S.fd.who.slice();
    if (roomKey === "ahp" && Array.isArray(S.ahp?.who) && S.ahp.who.length) return S.ahp.who.slice();
    if (roomKey === "qfd" && Array.isArray(S.qfd?.who) && S.qfd.who.length) return S.qfd.who.slice();
    return (S.personas || []).map(p => p.id);
  }

  function gatherInRoom(roomKey, activeId, opts) {
    clearTimeout(releaseTimer);
    syncActors();
    opts = opts || {};
    STATE.activeRoom = roomKey;
    const lay = ROOM_LAYOUTS[roomKey];
    if (!lay) return;
    const ids = getParticipantsFor(roomKey);
    const you = STATE.actors.get("@you");
    if (you) {
      const isYouActive = activeId === "@you";
      sendActor(you, isYouActive ? opts.youX || lay.you.x : lay.you.x, isYouActive ? opts.youY || lay.you.y : lay.you.y, {
        room: roomKey,
        dir: lay.you.dir,
        pose: isYouActive ? (opts.youPose || "type") : "stand",
        carry: isYouActive ? null : "clipboard",
        task: roomKey,
        bubble: isYouActive ? (opts.bubble || { kind: "think" }) : null,
        bubbleMs: isYouActive ? (opts.bubbleMs || 0) : 0
      });
    }
    let wi = 0;
    ids.forEach(id => {
      const a = STATE.actors.get(id);
      if (!a) return;
      if (activeId && id === activeId) {
        const ax = opts.activeX != null ? opts.activeX : lay.active.x;
        const ay = opts.activeY != null ? opts.activeY : lay.active.y;
        sendActor(a, ax, ay, {
          room: roomKey,
          dir: lay.active.dir,
          pose: opts.pose || "stand",
          carry: opts.carry || null,
          task: roomKey,
          bubble: opts.bubble || null,
          bubbleMs: opts.bubbleMs || 0
        });
      } else {
        const spot = lay.wait[wi % lay.wait.length];
        wi++;
        // Keep waiting participants in the room without interrupting if already seated/waiting there!
        const alreadyIn = a.task === roomKey && roomAt(a.x, a.y) === roomKey && a.path.length === 0 && Math.hypot(a.x - spot.x, a.y - spot.y) < 16;
        if (!alreadyIn) {
          sendActor(a, spot.x, spot.y, { room: roomKey, dir: spot.dir, pose: "stand", task: roomKey });
        } else {
          a.dir = spot.dir;
        }
      }
    });
    // Release anyone not participating in this room
    const inSet = new Set(["@you", ...ids]);
    STATE.actors.forEach(a => {
      if (!inSet.has(a.id) && a.task) { a.task = null; a.fast = false; a.idleWait = 0.5; }
    });
  }

  function onKanoEvent(ev) {
    syncActors();
    STATE.activeRoom = "kano";
    if (!ev || ev.phase === "done") {
      syncRoomDecorFromState();
      setActivity("Kano · pilot complete", "Kano · 試測完成", null);
      scheduleRelease("kano", 3500);
      return;
    }
    const pid = ev.persona?.id || (S.personas[0] && S.personas[0].id);
    const p = STATE.actors.get(pid);
    if (ev.phase === "thinking") {
      gatherInRoom("kano", pid, { carry: "clipboard", bubble: { kind: "think" } });
      setActivity(`Kano · ${p ? p.name : "Persona"} rating (${ev.step}/${ev.total})`, `Kano · ${p ? p.name : "人物誌"} 評估功能 (${ev.step}/${ev.total})`, "kano");
    } else if (ev.phase === "answered") {
      const cat = ev.answer?.cat ? (PP.normKanoCat ? PP.normKanoCat(ev.answer.cat) : ev.answer.cat) : "P";
      syncRoomDecorFromState();
      gatherInRoom("kano", pid, { activeY: 48, carry: cat, bubble: { kind: "ok", text: cat }, bubbleMs: 2.4 });
      setActivity(`Kano · ${p ? p.name : "Persona"} pinned [${cat}]`, `Kano · ${p ? p.name : "人物誌"} 貼上 [${cat}]`, "kano");
    }
  }

  function onFdEvent(ev) {
    syncActors();
    STATE.activeRoom = "fd";
    if (!ev || ev.phase === "done") {
      syncRoomDecorFromState();
      setActivity("Fuzzy Delphi · panel complete", "模糊德爾菲 · 專家評分完成", null);
      scheduleRelease("fd", 3500);
      return;
    }
    STATE.fdRound = ev.round || STATE.fdRound;
    STATE.fdTotal = ev.rounds || STATE.fdTotal;
    const pid = ev.persona?.id || (S.personas[0] && S.personas[0].id);
    const p = STATE.actors.get(pid);
    if (ev.phase === "thinking") {
      gatherInRoom("fd", pid, { carry: "clipboard", bubble: { kind: "think" } });
      setActivity(`Fuzzy Delphi · R${ev.round} ${p ? p.name : "Expert"} (${ev.step}/${ev.total})`, `模糊德爾菲 · 第 ${ev.round} 輪 ${p ? p.name : "專家"} (${ev.step}/${ev.total})`, "fd");
    } else if (ev.phase === "answered") {
      gatherInRoom("fd", pid, { bubble: { kind: "ok", text: "R" + ev.round + " ✓" }, bubbleMs: 2.2 });
    } else if (ev.phase === "roundDone") {
      gatherInRoom("fd", null, {});
      setActivity(`Fuzzy Delphi · Round ${ev.round} consensus updated`, `模糊德爾菲 · 第 ${ev.round} 輪共識已更新`, "fd");
    }
  }

  function onAhpEvent(ev) {
    syncActors();
    STATE.activeRoom = "ahp";
    if (!ev || ev.phase === "done") {
      syncRoomDecorFromState();
      setActivity("AHP · weights ready", "AHP · 權重計算完成", null);
      scheduleRelease("ahp", 3500);
      return;
    }
    const pid = ev.persona?.id || (S.personas[0] && S.personas[0].id);
    const p = STATE.actors.get(pid);
    if (ev.phase === "thinking") {
      gatherInRoom("ahp", pid, { bubble: { kind: "think" } });
      setActivity(`AHP · ${p ? p.name : "Persona"} weighing pairs (${ev.step}/${ev.total})`, `AHP · ${p ? p.name : "人物誌"} 兩兩比較 (${ev.step}/${ev.total})`, "ahp");
    } else if (ev.phase === "answered") {
      const ok = ev.entry ? ev.entry.CR <= 0.10 : true;
      STATE.ahpCrOk = ok;
      STATE.ahpTilt = ev.entry && ev.entry.w && ev.entry.w.length >= 2 ? Math.max(-1, Math.min(1, (ev.entry.w[0] - ev.entry.w[1]) * 2.5)) : 0.4;
      gatherInRoom("ahp", pid, { bubble: { kind: ok ? "ok" : "alert", text: ok ? "CR ✓" : "CR !" }, bubbleMs: 2.5 });
      setActivity(`AHP · ${p ? p.name : "Persona"} ${ok ? "CR ≤ 0.10" : "CR > 0.10"}`, `AHP · ${p ? p.name : "人物誌"} ${ok ? "一致性通過" : "需檢查一致性"}`, "ahp");
    }
  }

  function onQfdEvent(ev) {
    syncActors();
    STATE.activeRoom = "qfd";
    if (!ev || ev.phase === "done" || ev.phase === "draft-done") {
      syncRoomDecorFromState();
      setActivity("QFD · House of Quality updated", "QFD 品質屋 · 矩陣已更新", null);
      scheduleRelease("qfd", 3500);
      return;
    }
    if (ev.phase === "sim-thinking") {
      const pid = ev.persona?.id || (S.personas[0] && S.personas[0].id);
      const p = STATE.actors.get(pid);
      gatherInRoom("qfd", pid, { carry: "clipboard", bubble: { kind: "think" } });
      setActivity(`QFD · ${p ? p.name : "Persona"} rating needs (${ev.step}/${ev.total})`, `QFD · ${p ? p.name : "人物誌"} 評估需求 (${ev.step}/${ev.total})`, "qfd");
    } else if (ev.phase === "sim-answered") {
      const pid = ev.persona?.id || (S.personas[0] && S.personas[0].id);
      syncRoomDecorFromState();
      gatherInRoom("qfd", pid, { bubble: { kind: "ok", text: "★" }, bubbleMs: 2.0 });
    } else if (ev.phase === "draft-thinking") {
      gatherInRoom("qfd", "@you", { youX: 558, youY: 64, youPose: "type", bubble: { kind: "think" } });
      setActivity("QFD · drafting matrix relationships…", "QFD · AI 草擬關聯矩陣中…", "qfd");
    }
  }

  let conclLoopTimer = null;
  function onConclusionEvent(active, roomKey, tabName) {
    clearTimeout(releaseTimer);
    clearInterval(conclLoopTimer);
    conclLoopTimer = null;
    syncActors();
    const you = STATE.actors.get("@you");
    STATE.reportTyping = !!active;

    if (active) {
      // Researcher walks from the relevant room(s) to gather notes -> then to Report Computer Desk!
      if (you) {
        if (roomKey && ROOMS[roomKey]) {
          const rm = ROOMS[roomKey];
          STATE.activeRoom = roomKey;
          queueActorStops(you, [
            { x: rm.doorX, y: 66, room: roomKey },
            { x: 568, y: 102, room: "hall" }
          ], { dir: "up", pose: "type", carry: "clipboard", task: "report", bubble: { kind: "think" } });
        } else {
          // Overall conclusion: synthesis patrol across the studio to the Report Desk!
          STATE.activeRoom = null;
          const runPatrol = () => {
            if (!STATE.reportTyping) return;
            queueActorStops(you, [
              { x: 52, y: 104, room: "hall" },
              { x: 250, y: 104, room: "hall" },
              { x: 448, y: 104, room: "hall" },
              { x: 568, y: 102, room: "hall" }
            ], { dir: "up", pose: "type", carry: "clipboard", task: "report", bubble: { kind: "think" } });
          };
          runPatrol();
          conclLoopTimer = setInterval(runPatrol, 6500);
        }
      }
      // Personas walk over to the debrief / lounge huddle near the Report Desk!
      const huddle = [
        { x: 534, y: 104, dir: "right" },
        { x: 512, y: 106, dir: "right" },
        { x: 486, y: 104, dir: "right" },
        { x: 460, y: 106, dir: "right" },
        { x: 544, y: 112, dir: "up" },
        { x: 498, y: 112, dir: "right" }
      ];
      let hi = 0;
      STATE.actors.forEach(a => {
        if (a.isYou) return;
        const spot = huddle[hi % huddle.length];
        sendActor(a, spot.x, spot.y, {
          room: "hall",
          dir: spot.dir,
          pose: "stand",
          task: "report",
          bubble: hi % 2 === 0 ? { kind: "talk", text: "💡" } : { kind: "think" },
          bubbleMs: 0
        });
        hi++;
      });
      setActivity(
        roomKey === "all" ? "Report Desk · synthesizing overall conclusion…" : `Report Desk · concluding ${tabName || "results"}…`,
        roomKey === "all" ? "報告桌 · 統整整體研究結論中…" : `報告桌 · 歸納「${tabName || "結果"}」結論中…`,
        "hall"
      );
    } else {
      if (you) {
        sendActor(you, 568, 102, { room: "hall", dir: "up", pose: "stand", task: "report", bubble: { kind: "ok", text: "✓" }, bubbleMs: 3.0 });
      }
      STATE.actors.forEach(a => {
        if (!a.isYou && a.task === "report") {
          a.bubble = { kind: "ok", text: "✓" };
          a.bubbleUntil = STATE.clock + 2.4;
        }
      });
      setActivity("Report Desk · conclusion ready", "報告桌 · 結論已撰寫完成", null);
      scheduleRelease("report", 3000);
    }
  }

  function onDraftPersonaEvent(active) {
    clearTimeout(releaseTimer);
    syncActors();
    const you = STATE.actors.get("@you");
    if (active) {
      STATE.draftSpark = STATE.clock + 20;
      if (you) sendActor(you, 578, 102, { room: "hall", dir: "up", pose: "type", task: "draft", bubble: { kind: "think" } });
      setActivity("Studio · drafting new persona…", "工作室 · AI 草擬新人物誌中…", "hall");
    } else {
      STATE.draftSpark = 0;
      if (you) { you.task = null; you.fast = false; you.pose = "stand"; you.bubble = null; you.idleWait = 1.2; }
      setActivity("Studio · new persona arrived!", "工作室 · 新人物誌報到了！", null);
    }
  }

  function onTabChange(tabId) {
    const map = { "t-int": "int", "t-grp": "grp", "t-kano": "kano", "t-fd": "fd", "t-ahp": "ahp", "t-qfd": "qfd" };
    if (map[tabId]) {
      STATE.activeRoom = map[tabId];
      if (!STATE.busyRoom && STATE.tourStep < 0) {
        if (tabId === "t-int") sendToInterview(null, "idle");
        else if (tabId === "t-grp") sendToFocusGroup(null);
        else {
          gatherInRoom(map[tabId], null, {});
          const rm = ROOMS[map[tabId]];
          setActivity(`${rm.en} · team gathered in room`, `${rm.zh} · 成員已進入此研究室`, null);
        }
      }
    } else if (tabId === "t-sum") {
      STATE.activeRoom = null;
      if (!STATE.busyRoom && STATE.tourStep < 0) {
        const you = STATE.actors.get("@you");
        if (you) sendActor(you, 568, 102, { room: "hall", dir: "up", pose: "type", carry: "clipboard", task: "report" });
        setActivity("Report Desk · reviewing studio summary", "報告桌 · 檢視研究總結報告", null);
        scheduleRelease("report", 4000);
      }
    } else {
      STATE.activeRoom = null;
    }
    updateStatusBar();
  }

  /* ---------- Guided Studio Tour ---------- */
  function stopTour() {
    clearTimeout(STATE.tourTimer);
    STATE.tourTimer = null;
    STATE.tourStep = -1;
    const btn = $("poTour");
    if (btn) btn.textContent = isZh() ? "▶ 工作室導覽" : "▶ Studio tour";
    releaseAllToLounge();
  }

  function startTour() {
    if (STATE.tourStep >= 0) { stopTour(); return; }
    syncActors();
    const ps = S.personas || [];
    if (!ps.length) return;
    const p0 = ps[0], p1 = ps[1] || p0, p2 = ps[2] || p0;
    const btn = $("poTour");
    if (btn) btn.textContent = isZh() ? "■ 停止導覽" : "■ Stop tour";

    const steps = [
      () => sendToInterview(p0.id, "think"),
      () => sendToInterview(p0.id, "talk"),
      () => sendToFocusGroup(p1.id, 1),
      () => onKanoEvent({ phase: "thinking", persona: p2, step: 1, total: 3 }),
      () => onKanoEvent({ phase: "answered", persona: p2, step: 1, total: 3, answer: { cat: "A" } }),
      () => onFdEvent({ phase: "thinking", persona: p0, round: 1, rounds: 2, step: 1, total: 2, k: 1 }),
      () => onFdEvent({ phase: "answered", persona: p0, round: 2, rounds: 2, step: 2, total: 2, k: 2 }),
      () => onAhpEvent({ phase: "thinking", persona: p1, step: 1, total: 2 }),
      () => onAhpEvent({ phase: "answered", persona: p1, step: 1, total: 2, entry: { CR: 0.04, w: [0.58, 0.27, 0.15] } }),
      () => onQfdEvent({ phase: "draft-thinking" }),
      () => onConclusionEvent(true, "all", "Overall")
    ];

    STATE.tourStep = 0;
    const runStep = () => {
      if (STATE.tourStep < 0 || STATE.tourStep >= steps.length) { stopTour(); return; }
      steps[STATE.tourStep]();
      STATE.tourStep++;
      STATE.tourTimer = setTimeout(runStep, 2600);
    };
    runStep();
  }

  /* ---------- Canvas hit-testing ---------- */
  function canvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (GW / rect.width),
      y: (e.clientY - rect.top) * (GH / rect.height)
    };
  }

  function hitActor(x, y) {
    let best = null, bestD = 14;
    STATE.actors.forEach(a => {
      const d = Math.hypot(a.x - x, (a.y - 11) - y);
      if (d < bestD) { bestD = d; best = a; }
    });
    return best;
  }

  /* ---------- Mount UI inside #sim ---------- */
  function mount() {
    if (STATE.mounted) return;
    const sim = $("sim");
    if (!sim) return;
    const tabsEl = sim.querySelector(".tabs");
    if (!tabsEl) return;

    const wrap = document.createElement("section");
    wrap.className = "po-card";
    wrap.id = "poCard";
    wrap.setAttribute("aria-label", "Pixel Research Studio");
    wrap.innerHTML = `
      <div class="po-head">
        <div class="po-title">
          <span class="po-tag">PIXEL STUDIO</span>
          <span class="po-status" id="poStatus"></span>
        </div>
        <div class="po-ctrls">
          <button type="button" class="sbtn-sm" id="poTour">▶ Studio tour</button>
          <button type="button" class="sbtn-sm" id="poToggle" aria-expanded="true">Hide studio</button>
        </div>
      </div>
      <div class="po-stage" id="poStage">
        <canvas id="poCanvas" width="1200" height="252" aria-label="Live pixel studio bar showing personas walking between Interview, Focus Group, Kano, Fuzzy Delphi, AHP, and QFD rooms"></canvas>
        <div class="po-tip" id="poTip" hidden></div>
      </div>`;

    sim.insertBefore(wrap, tabsEl);
    canvas = $("poCanvas");
    ctx = canvas.getContext("2d");

    try {
      if (localStorage.getItem("persona-playground-office") === "hidden") {
        STATE.collapsed = true;
        $("poStage").hidden = true;
        $("poToggle").textContent = "Show studio";
        $("poToggle").setAttribute("aria-expanded", "false");
      }
    } catch (e) {}

    $("poToggle").addEventListener("click", () => {
      STATE.collapsed = !STATE.collapsed;
      $("poStage").hidden = STATE.collapsed;
      $("poToggle").textContent = STATE.collapsed
        ? (isZh() ? "展開工作室" : "Show studio")
        : (isZh() ? "收合工作室" : "Hide studio");
      $("poToggle").setAttribute("aria-expanded", String(!STATE.collapsed));
      try { localStorage.setItem("persona-playground-office", STATE.collapsed ? "hidden" : "open"); } catch (e) {}
      if (!STATE.collapsed) { resizeCanvas(); ensureLoop(); }
    });

    $("poTour").addEventListener("click", startTour);

    canvas.addEventListener("mousemove", (e) => {
      const pt = canvasCoords(e);
      const act = hitActor(pt.x, pt.y);
      const rKey = roomAt(pt.x, pt.y);
      STATE.hoverActor = act;
      STATE.hoverRoom = rKey !== "hall" ? rKey : null;
      canvas.style.cursor = (act || STATE.hoverRoom) ? "pointer" : "default";
      const tip = $("poTip");
      if (act) {
        tip.hidden = false;
        tip.innerHTML = `<b>${esc(act.name)}</b>${act.group ? ` · ${esc(act.group)}` : ""}${act.gender ? ` · ${esc(act.gender)}` : ""}`;
      } else if (STATE.hoverRoom) {
        const rm = ROOMS[STATE.hoverRoom];
        tip.hidden = false;
        tip.innerHTML = isZh() ? `點擊前往「${esc(rm.zh)}」分頁` : `Click to open ${esc(rm.en)} tab`;
      } else {
        tip.hidden = true;
      }
    });
    canvas.addEventListener("mouseleave", () => {
      STATE.hoverRoom = null;
      STATE.hoverActor = null;
      if ($("poTip")) $("poTip").hidden = true;
    });
    canvas.addEventListener("click", (e) => {
      const pt = canvasCoords(e);
      const rKey = roomAt(pt.x, pt.y);
      if (rKey !== "hall" && ROOMS[rKey] && selectTab) {
        const tabBtn = $(ROOMS[rKey].tab);
        if (tabBtn) selectTab(tabBtn);
      }
    });

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => { if (!STATE.collapsed) resizeCanvas(); }).observe($("poStage"));
    }
    window.addEventListener("resize", () => { if (!STATE.collapsed) resizeCanvas(); });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && !STATE.collapsed) ensureLoop();
    });

    STATE.mounted = true;
    resizeCanvas();
    syncActors();
    const n = S.personas.length;
    setActivity(`Studio open · ${n} persona${n === 1 ? "" : "s"} strolling`, `工作室開放中 · ${n} 位人物誌走動中`, null);
    ensureLoop();
  }

  window.PIXEL_OFFICE = {
    syncActors,
    onTabChange,
    onInterview: sendToInterview,
    onFocusGroup: sendToFocusGroup,
    onKano: onKanoEvent,
    onFd: onFdEvent,
    onAhp: onAhpEvent,
    onQfd: onQfdEvent,
    onConclusion: onConclusionEvent,
    onDraftPersona: onDraftPersonaEvent,
    startTour,
    stopTour,
    _debug: () => ({ rooms: Object.keys(ROOMS), actors: STATE.actors.size, buildPath, world: [GW, GH], scale: STATE.scale })
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
