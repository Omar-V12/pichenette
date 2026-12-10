"use strict";
var PE = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // shared/engine.ts
  var engine_exports = {};
  __export(engine_exports, {
    C: () => C,
    POCKETS: () => POCKETS,
    PTS: () => PTS,
    applyRules: () => applyRules,
    baseY: () => baseY,
    blocked: () => blocked,
    cloneMatch: () => cloneMatch,
    fire: () => fire,
    isMoving: () => isMoving,
    left: () => left,
    myType: () => myType,
    newMatch: () => newMatch,
    piece: () => piece,
    placeStriker: () => placeStriker,
    planShot: () => planShot,
    playShot: () => playShot,
    putBack: () => putBack,
    rng: () => rng,
    simulate: () => simulate,
    step: () => step,
    validateShot: () => validateShot
  });
  var C = {
    H: 37,
    F: 5.5,
    T: 42.5,
    PR: 2.25,
    CR: 1.59,
    SR: 2.06,
    GR: 2,
    BASE: 25.26,
    BL: 23.5,
    MAXV: 290,
    ACC: 58,
    LIN: 0.35,
    EW: 0.72,
    EC: 0.92,
    DT: 1 / 600,
    MAX_STEPS: 600 * 30,
    TARGET: 160
  };
  var POCKETS = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ x: a * (C.H - C.PR), y: b * (C.H - C.PR) }));
  var PTS = { w: 20, b: 10, q: 50 };
  function rng(seed) {
    let a = seed | 0;
    return () => {
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function piece(x, y, type, v = 0) {
    const s = type === "s";
    return { x, y, vx: 0, vy: 0, r: s ? C.SR : type === "g" ? C.GR : C.CR, m: s ? 15 : 5.5, type, v, on: true };
  }
  var H3 = Math.sqrt(3) / 2;
  var DIR12 = [[1, 0], [H3, 0.5], [0.5, H3], [0, 1], [-0.5, H3], [-H3, 0.5], [-1, 0], [-H3, -0.5], [-0.5, -H3], [0, -1], [0.5, -H3], [H3, -0.5]];
  function layoutCarrom(P) {
    P.push(piece(0, 0, "q"));
    const d1 = 2 * C.CR * 1.02;
    for (let i = 0; i < 6; i++) {
      const [c, s] = DIR12[i * 2];
      P.push(piece(c * d1, s * d1, i % 2 ? "b" : "w"));
    }
    for (let i = 0; i < 12; i++) {
      const d = (i % 2 ? Math.sqrt(3) * 2 : 4) * C.CR * 1.02, [c, s] = DIR12[i];
      P.push(piece(c * d, s * d, i % 2 ? "b" : "w"));
    }
  }
  function layoutPool(P, seed) {
    const r = rng(seed);
    let n = 0, guard = 0;
    while (n < 16 && guard++ < 2e4) {
      const x = (r() * 2 - 1) * 20, y = (r() * 2 - 1) * 17;
      const e = x * x / 400 + y * y / 289;
      if (e > 1 || x * x + y * y < 9) continue;
      const ok = P.every((p) => {
        const dx = p.x - x, dy = p.y - y, m = p.r + C.CR + 0.6;
        return dx * dx + dy * dy > m * m;
      });
      if (ok) {
        P.push(piece(x, y, n % 2 ? "c" : "a"));
        n++;
      }
    }
  }
  function layoutGold(P) {
    const corner = (d) => C.H - C.PR - d / Math.SQRT2;
    P.push(piece(0, -(C.H - 9), "g", 1e3));
    P.push(piece(-corner(9), -corner(9), "g", 250), piece(corner(9), -corner(9), "g", 250));
    P.push(piece(-corner(15), -corner(15), "g", 500), piece(corner(15), -corner(15), "g", 500));
    P.push(piece(-corner(12), corner(12), "g", 100), piece(corner(12), corner(12), "g", 100));
    P.push(piece(0, -4, "g", 50));
  }
  function newMatch(mode, seats, seed = 1) {
    const P = [piece(0, C.BASE, "s")];
    if (mode === "pool") layoutPool(P, seed);
    else if (mode === "gold") layoutGold(P);
    else layoutCarrom(P);
    return { mode, seats, turn: 0, pieces: P, pts: [0, 0], queen: -1, pending: -1, shots: 0, fouls: 0, winner: -1, seq: 0, goldWin: 0 };
  }
  var baseY = (turn) => turn === 1 ? -C.BASE : C.BASE;
  var myType = (m, seat) => m.mode === "pool" ? seat ? "c" : "a" : seat ? "b" : "w";
  var left = (P, t) => P.reduce((n, p) => n + (p.on && p.type === t ? 1 : 0), 0);
  var isMoving = (P) => P.some((p) => p.on && (p.vx !== 0 || p.vy !== 0));
  function blocked(P) {
    const S = P[0];
    for (let i = 1; i < P.length; i++) {
      const c = P[i];
      if (!c.on) continue;
      const dx = c.x - S.x, dy = c.y - S.y, m = c.r + S.r;
      if (dx * dx + dy * dy < m * m) return true;
    }
    return false;
  }
  function placeStriker(m, x) {
    const S = m.pieces[0];
    S.on = true;
    S.vx = 0;
    S.vy = 0;
    S.y = baseY(m.turn);
    S.x = Math.max(-C.BL, Math.min(C.BL, x));
  }
  function validateShot(m, s) {
    if (m.winner >= 0) return "over";
    if (isMoving(m.pieces)) return "moving";
    for (const v of [s.x, s.dx, s.dy, s.power]) if (typeof v !== "number" || !Number.isFinite(v)) return "not_number";
    if (s.power <= 0 || s.power > 1) return "power";
    const l2 = s.dx * s.dx + s.dy * s.dy;
    if (l2 < 0.98 || l2 > 1.02) return "direction";
    if (m.mode !== "train" && (s.x < -C.BL || s.x > C.BL)) return "position";
    const S = m.pieces[0], keep = { x: S.x, y: S.y };
    if (m.mode !== "train") {
      S.x = s.x;
      S.y = baseY(m.turn);
    }
    const b = blocked(m.pieces);
    S.x = keep.x;
    S.y = keep.y;
    return b ? "blocked" : null;
  }
  function fire(m, s, force = 1) {
    const S = m.pieces[0];
    if (m.mode !== "train") {
      S.x = s.x;
      S.y = baseY(m.turn);
    }
    S.on = true;
    const l = Math.sqrt(s.dx * s.dx + s.dy * s.dy), v = s.power * C.MAXV * force;
    S.vx = s.dx / l * v;
    S.vy = s.dy / l * v;
    m.seq++;
  }
  function step(P, ev, n = 0) {
    const { H, ACC, LIN, EW, EC, DT, PR } = C, PR2 = PR * PR;
    let any = false;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (!p.on) continue;
      const s2 = p.vx * p.vx + p.vy * p.vy;
      if (s2 > 0) {
        const s = Math.sqrt(s2), ns = s - (ACC + LIN * s) * DT;
        if (ns <= 0) {
          p.vx = 0;
          p.vy = 0;
        } else {
          const k = ns / s;
          p.vx *= k;
          p.vy *= k;
        }
      }
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      let pocketed = false;
      for (const k of POCKETS) {
        const dx = p.x - k.x, dy = p.y - k.y;
        if (dx * dx + dy * dy < PR2) {
          p.on = false;
          p.vx = 0;
          p.vy = 0;
          pocketed = true;
          ev?.push({ k: "pocket", i, step: n });
          break;
        }
      }
      if (pocketed) continue;
      const lim = H - p.r;
      if (p.x > lim) {
        p.x = lim;
        if (p.vx > 0) {
          ev?.push({ k: "wall", i, s: p.vx, step: n });
          p.vx = -p.vx * EW;
        }
      }
      if (p.x < -lim) {
        p.x = -lim;
        if (p.vx < 0) {
          ev?.push({ k: "wall", i, s: -p.vx, step: n });
          p.vx = -p.vx * EW;
        }
      }
      if (p.y > lim) {
        p.y = lim;
        if (p.vy > 0) {
          ev?.push({ k: "wall", i, s: p.vy, step: n });
          p.vy = -p.vy * EW;
        }
      }
      if (p.y < -lim) {
        p.y = -lim;
        if (p.vy < 0) {
          ev?.push({ k: "wall", i, s: -p.vy, step: n });
          p.vy = -p.vy * EW;
        }
      }
    }
    for (let i = 0; i < P.length; i++) {
      const a = P[i];
      if (!a.on) continue;
      for (let j = i + 1; j < P.length; j++) {
        const b = P[j];
        if (!b.on) continue;
        const dx = b.x - a.x, dy = b.y - a.y, mn = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= mn * mn || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = mn - d, tm = a.m + b.m;
        a.x -= nx * ov * b.m / tm;
        a.y -= ny * ov * b.m / tm;
        b.x += nx * ov * a.m / tm;
        b.y += ny * ov * a.m / tm;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const J = -(1 + EC) * vn / (1 / a.m + 1 / b.m);
          a.vx -= J / a.m * nx;
          a.vy -= J / a.m * ny;
          b.vx += J / b.m * nx;
          b.vy += J / b.m * ny;
          ev?.push({ k: "hit", i, j, s: -vn, step: n });
        }
      }
    }
    for (const p of P) if (p.on && (p.vx !== 0 || p.vy !== 0)) {
      any = true;
      break;
    }
    return any;
  }
  function simulate(P, ev) {
    let n = 0;
    while (n < C.MAX_STEPS && step(P, ev, n)) n++;
    if (n >= C.MAX_STEPS) for (const p of P) {
      p.vx = 0;
      p.vy = 0;
    }
    return n;
  }
  function freeSpot(P, r) {
    for (let d = 0; d < 20; d += 0.4) for (const [c, s] of DIR12) {
      const x = c * d, y = s * d;
      if (P.every((p) => {
        if (!p.on) return true;
        const dx = p.x - x, dy = p.y - y, m = p.r + r + 0.05;
        return dx * dx + dy * dy >= m * m;
      })) return { x, y };
    }
    return { x: 0, y: 0 };
  }
  function putBack(P, type) {
    const p = P.find((q) => !q.on && q.type === type);
    if (!p) return false;
    const s = freeSpot(P, p.r);
    p.x = s.x;
    p.y = s.y;
    p.vx = 0;
    p.vy = 0;
    p.on = true;
    return true;
  }
  function applyRules(m, pocketedIdx) {
    const P = m.pieces, got = pocketedIdx.map((i) => P[i]), ty = got.map((p) => p.type);
    const foul = ty.includes("s"), q = ty.includes("q"), t = m.turn;
    let again = false, note = "";
    m.shots++;
    if (foul) m.fouls++;
    if (m.mode === "train") {
      note = foul ? "Faute : palet empoch\xE9" : got.length ? `${got.length} pi\xE8ce${got.length > 1 ? "s" : ""} empoch\xE9e${got.length > 1 ? "s" : ""} !` : "Rat\xE9";
      if (!P.some((p, i) => i > 0 && p.on)) m.winner = 0;
    } else if (m.mode === "gold") {
      m.goldWin = got.reduce((a, p) => a + (p.type === "g" ? p.v : 0), 0);
      m.winner = 0;
    } else if (m.mode === "free") {
      const sum = ty.reduce((a, x) => a + (PTS[x] || 0), 0);
      if (foul) {
        m.pts[t] = Math.max(0, m.pts[t] + sum - 10);
        note = "Faute : \u221210 points";
      } else if (sum) {
        m.pts[t] += sum;
        note = `+${sum} points, rejoue !`;
        again = true;
      } else note = "Rat\xE9";
      const rest = P.some((p) => p.on && (p.type === "w" || p.type === "b" || p.type === "q"));
      if (m.pts[t] >= C.TARGET) m.winner = t;
      else if (!rest) m.winner = m.pts[0] >= m.pts[1] ? 0 : 1;
    } else {
      const me = myType(m, t), op = myType(m, 1 - t);
      const own = ty.filter((x) => x === me).length, opp = ty.filter((x) => x === op).length;
      if (foul) {
        note = putBack(P, me) ? "Faute : un de tes pions revient au centre" : "Faute : palet empoch\xE9";
        if (q) putBack(P, "q");
        if (m.pending === t) {
          putBack(P, "q");
          m.pending = -1;
        }
      } else {
        if (q && own) {
          m.queen = t;
          m.pending = -1;
          note = "Reine couverte !";
          again = true;
        } else if (q) {
          m.pending = t;
          note = "Reine empoch\xE9e : couvre-la !";
          again = true;
        } else if (m.pending === t) {
          if (own) {
            m.queen = t;
            m.pending = -1;
            note = "Reine couverte !";
            again = true;
          } else {
            putBack(P, "q");
            m.pending = -1;
            note = "Reine non couverte : retour au centre";
          }
        } else if (own) {
          note = `${own} empoch\xE9${own > 1 ? "s" : ""}, rejoue !`;
          again = true;
        } else note = opp ? "Pion adverse empoch\xE9" : "Rat\xE9";
        if (m.mode === "carrom" && !left(P, me) && m.queen < 0) {
          putBack(P, me);
          again = false;
          note = "Prends la reine avant ton dernier pion !";
        }
      }
      if (!left(P, me)) m.winner = t;
      else if (!left(P, op)) m.winner = 1 - t;
    }
    if (m.winner < 0 && !again && m.seats === 2) m.turn = 1 - t;
    if (m.winner < 0 && m.mode !== "train") placeStriker(m, 0);
    return { again, foul, note, pocketed: ty };
  }
  function playShot(m, s, force = 1) {
    const err = validateShot(m, s);
    if (err) return { error: err };
    fire(m, s, force);
    const events = [];
    const steps = simulate(m.pieces, events);
    const idx = events.filter((e) => e.k === "pocket").map((e) => e.i);
    return { outcome: applyRules(m, idx), steps, events };
  }
  function rayFirst(P, px, py, dx, dy, R) {
    let t = Infinity, hit = -1;
    for (let i = 1; i < P.length; i++) {
      const c = P[i];
      if (!c.on) continue;
      const fx = px - c.x, fy = py - c.y, b = fx * dx + fy * dy, rr = R + c.r, cc = fx * fx + fy * fy - rr * rr, disc = b * b - cc;
      if (disc > 0) {
        const u = -b - Math.sqrt(disc);
        if (u > 0.01 && u < t) {
          t = u;
          hit = i;
        }
      }
    }
    return { hit, t };
  }
  function clearPath(P, ci, k) {
    const c = P[ci], dx = k.x - c.x, dy = k.y - c.y, L = dx * dx + dy * dy;
    for (let i = 1; i < P.length; i++) {
      const o = P[i];
      if (i === ci || !o.on) continue;
      let u = ((o.x - c.x) * dx + (o.y - c.y) * dy) / L;
      u = Math.max(0, Math.min(1, u));
      const ex = c.x + dx * u - o.x, ey = c.y + dy * u - o.y, m = o.r + c.r - 0.1;
      if (ex * ex + ey * ey <= m * m) return false;
    }
    return true;
  }
  function planShot(m, sdDeg, rand, force = 1) {
    const P = m.pieces, S = P[0], y0 = baseY(m.turn), me = myType(m, m.turn), x0 = S.x;
    const tg = m.mode === "free" ? ["w", "b", "q"] : [me];
    if (m.mode === "carrom" && m.pending !== m.turn && left(P, me) < 9) tg.push("q");
    const cands = [];
    let best = null;
    for (let k = 0; k <= 20; k++) {
      const xs = k === 20 ? C.BL : -C.BL + k * C.BL / 10;
      S.x = xs;
      S.y = y0;
      if (blocked(P)) continue;
      for (let ci = 1; ci < P.length; ci++) {
        const c = P[ci];
        if (!c.on || !tg.includes(c.type)) continue;
        for (const k2 of POCKETS) {
          const cx = k2.x - c.x, cy = k2.y - c.y, d2 = Math.sqrt(cx * cx + cy * cy), ux = cx / d2, uy = cy / d2;
          const gx = c.x - ux * (C.SR + c.r), gy = c.y - uy * (C.SR + c.r);
          if (Math.abs(gx) > C.H - C.SR || Math.abs(gy) > C.H - C.SR) continue;
          const vx = gx - xs, vy = gy - y0, d1 = Math.sqrt(vx * vx + vy * vy);
          if (d1 < 1) continue;
          const dx = vx / d1, dy = vy / d1, cos = dx * ux + dy * uy;
          if (cos < 0.3) continue;
          const h = rayFirst(P, xs, y0, dx, dy, C.SR);
          if (h.hit !== ci || Math.abs(h.t - d1) > 0.6 || !clearPath(P, ci, k2)) continue;
          const sc = cos * 2 - d1 / 90 - d2 / 110 + (m.mode === "free" ? (PTS[c.type] || 0) / 40 : 0);
          const vc = Math.sqrt(2 * (C.ACC + 6) * d2) * 1.15 + 14, vs = vc / (1.405 * cos), v0 = Math.sqrt(vs * vs + 2 * C.ACC * d1) * 1.05;
          cands.push({ s: sc, x: xs, dx, dy, power: Math.min(1, v0 / (C.MAXV * force)), ci });
        }
      }
    }
    S.x = x0;
    S.y = y0;
    cands.sort((a2, b) => b.s - a2.s);
    const op = myType(m, 1 - m.turn);
    let bestScore = -Infinity;
    for (const c of cands.slice(0, 8)) {
      for (const mult of [1, 1.3, 1.7, 2.2, 3]) {
        const power = Math.min(1, c.power * mult);
        const sim = cloneMatch(m);
        fire(sim, { x: c.x, dx: c.dx, dy: c.dy, power }, force);
        const ev = [];
        simulate(sim.pieces, ev);
        const got = ev.filter((e) => e.k === "pocket").map((e) => sim.pieces[e.i].type);
        let sc = 0;
        for (const t of got) sc += t === "s" ? -5 : tg.includes(t) ? m.mode === "free" ? (PTS[t] || 0) / 10 : 2 : t === op ? -1 : 0;
        if (sc > bestScore) {
          bestScore = sc;
          best = { ...c, power };
        }
        if (power === 1) break;
      }
      if (bestScore >= 2) break;
    }
    if (!best && cands.length) best = { ...cands[0], power: Math.min(1, cands[0].power * 1.7) };
    if (!best) {
      let tx = 0, ty = 0, bd = Infinity;
      for (let i = 1; i < P.length; i++) {
        const c = P[i];
        if (!c.on) continue;
        const d = c.x * c.x + (c.y - y0) * (c.y - y0);
        if (d < bd) {
          bd = d;
          tx = c.x;
          ty = c.y - y0;
        }
      }
      let fx = 0;
      for (let k = 0; k <= 40; k++) {
        const x = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (C.BL / 20);
        S.x = x;
        S.y = y0;
        if (!blocked(P)) {
          fx = x;
          break;
        }
      }
      S.x = x0;
      S.y = y0;
      const vx = tx - fx, l = Math.sqrt(vx * vx + ty * ty) || 1;
      best = { s: 0, x: fx, dx: vx / l, dy: ty / l, power: 0.85, ci: -1 };
    }
    const g = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(6.283185307 * rand());
    const a = Math.atan2(best.dy, best.dx) + g() * sdDeg * Math.PI / 180;
    return { x: best.x, dx: Math.cos(a), dy: Math.sin(a), power: Math.max(0.05, Math.min(1, best.power * (1 + g() * sdDeg * 0.02))) };
  }
  var cloneMatch = (m) => JSON.parse(JSON.stringify(m));
  return __toCommonJS(engine_exports);
})();
