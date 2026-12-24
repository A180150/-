/* =========================================================
   2027 元旦 · 羊年七景 —— 抽奖揭晓特效引擎
   8 一镜到底主秀 / 9 喜气洋洋 / 10 羊肉串香 / 11 洋洋得意
   12 扬帆起航 / 13 亡羊补牢 / 14 为时羊晚 / 15 百羊好合
   每支特效独立材质、构图、细节与落榜方式
   ========================================================= */
(function () {
  'use strict';
  if (window.XY_NY) return;

  var TAU = Math.PI * 2;
  var FONT = '"Songti SC","STSong","Source Han Serif SC","Noto Serif SC","SimSun",Georgia,serif';
  var SANS = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';

  /* ---------------- 基础数学 ---------------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(t, a, b) { return clamp((t - a) / ((b - a) || 1e-6), 0, 1); }
  function eo(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function ei(t) { t = clamp(t, 0, 1); return t * t * t; }
  function eio(t) { t = clamp(t, 0, 1); return 0.5 - 0.5 * Math.cos(Math.PI * t); }
  function eback(t) { t = clamp(t, 0, 1); var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function pulse(t, a, b) { if (t < a || t > b) return 0; return Math.sin((t - a) / (b - a) * Math.PI); }
  function mod(a, n) { return ((a % n) + n) % n; }
  function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }
  function mixc(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }

  /* ---------------- 画布基础 ---------------- */
  function glow(g, x, y, r, c, a) {
    if (r <= 0.5 || a <= 0.004) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(c, a));
    gr.addColorStop(0.42, rgba(c, a * 0.42));
    gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.restore();
  }
  function ringStroke(g, x, y, r, c, a, lw) {
    if (r <= 0 || a <= 0.004) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = rgba(c, a);
    g.lineWidth = lw || 2;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.restore();
  }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function bgGrad(g, W, H, top, bottom, glowC, gx, gy, gr, ga) {
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, top); bg.addColorStop(1, bottom);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (glowC) glow(g, gx, gy, gr, glowC, ga == null ? 0.3 : ga);
  }
  function vignette(g, W, H, strength) {
    var vg = g.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.28, W / 2, H * 0.5, Math.max(W, H) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.7, 'rgba(0,0,0,' + ((strength || 0.4) * 0.55).toFixed(3) + ')');
    vg.addColorStop(1, 'rgba(0,0,0,' + (strength || 0.4).toFixed(3) + ')');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  function textSpaced(g, str, cx, cy, size, color, alpha, spacing, weight, font) {
    if (alpha <= 0.004) return;
    g.save();
    g.font = (weight || 700) + ' ' + size.toFixed(1) + 'px ' + (font || FONT);
    g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillStyle = color;
    g.globalAlpha = clamp(alpha, 0, 1);
    var gap = spacing == null ? size * 0.12 : spacing;
    var arr = Array.from ? Array.from(str) : str.split('');
    var total = 0, i, wds = [];
    for (i = 0; i < arr.length; i++) { var w = g.measureText(arr[i]).width; wds.push(w); total += w + (i ? gap : 0); }
    var x = cx - total / 2;
    for (i = 0; i < arr.length; i++) {
      g.fillText(arr[i], x + wds[i] / 2, cy);
      x += wds[i] + gap;
    }
    g.restore();
  }
  function drawSpacedGrad(g, str, cx, cy, size, cTop, cBot, alpha, spacing, weight) {
    if (alpha <= 0.004) return;
    g.save();
    g.font = (weight || 800) + ' ' + size.toFixed(1) + 'px ' + FONT;
    g.textBaseline = 'middle'; g.textAlign = 'center';
    var gr = g.createLinearGradient(0, cy - size * 0.6, 0, cy + size * 0.6);
    gr.addColorStop(0, cTop); gr.addColorStop(1, cBot);
    g.fillStyle = gr;
    g.globalAlpha = clamp(alpha, 0, 1);
    g.shadowColor = 'rgba(255,198,110,0.45)';
    g.shadowBlur = size * 0.24;
    var gap = spacing == null ? size * 0.12 : spacing;
    var arr = Array.from ? Array.from(str) : str.split('');
    var total = 0, i, wds = [];
    for (i = 0; i < arr.length; i++) { var w = g.measureText(arr[i]).width; wds.push(w); total += w + (i ? gap : 0); }
    var x = cx - total / 2;
    for (i = 0; i < arr.length; i++) { g.fillText(arr[i], x + wds[i] / 2, cy); x += wds[i] + gap; }
    g.restore();
  }
  function nameLabel(g, txt, x, y, size, color, alpha, rot, bg, pad) {
    if (alpha <= 0.01) return;
    g.save();
    g.translate(x, y); g.rotate(rot || 0); g.globalAlpha = clamp(alpha, 0, 1);
    g.font = '600 ' + size.toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (bg) {
      var w = Math.min(size * 8.2, g.measureText(txt).width + (pad || size * 1.1));
      var h = size * 1.72;
      g.fillStyle = bg; rr(g, -w / 2, -h / 2, w, h, Math.min(8, h * 0.28)); g.fill();
      g.strokeStyle = 'rgba(255,224,168,0.34)'; g.lineWidth = 1; g.stroke();
    }
    g.fillStyle = color || '#ffe9bd';
    g.fillText(txt, 0, 0.5);
    g.restore();
  }
  function snowField(g, W, H, t, count, alpha, seed) {
    g.save();
    for (var i = 0; i < count; i++) {
      var sp = 20 + hash(i * 3.1 + seed) * 46;
      var x = mod(hash(i * 7.3 + seed) * W + Math.sin(t * 0.7 + i) * 26, W);
      var y = mod(hash(i * 5.7 + seed) * H + t * sp, H + 20) - 10;
      var r = 1.1 + hash(i * 2.3 + seed) * 2.9;
      g.fillStyle = 'rgba(236,244,255,' + ((0.25 + hash(i) * 0.5) * alpha).toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    g.restore();
  }
  function stars(g, W, H, t, count, alpha, seed) {
    g.save();
    for (var i = 0; i < count; i++) {
      var x = hash(i * 2.7 + seed) * W;
      var y = hash(i * 6.1 + seed) * H * 0.62;
      var tw = 0.45 + 0.55 * Math.sin(t * (1 + hash(i) * 2.2) + i * 1.7);
      var r = 0.7 + hash(i * 4.3) * 1.6;
      g.fillStyle = 'rgba(236,242,255,' + (tw * alpha).toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    g.restore();
  }

  /* ================= 百名过眼 · 一瞬凝名（开奖前段通用姓名流） ================= */
  var RUSH_DUR = 4400;
  var RUSH_EVENTS = [700, 1640, 2580];
  var RUSH_CONV_START = 3600;
  var RUSH_CONV_END = 4240;

  function rushTrunc(s, n) {
    s = String(s == null ? '' : s).trim();
    if (!s) return '—';
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function rushShuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function rushPalette(mode) {
    if (mode === '9') return { c: [255, 220, 150], c2: [255, 132, 92] };
    if (mode === '10') return { c: [255, 228, 170], c2: [255, 156, 76] };
    if (mode === '11') return { c: [246, 238, 218], c2: [202, 76, 52] };
    if (mode === '12') return { c: [224, 246, 255], c2: [255, 222, 156] };
    if (mode === '13') return { c: [232, 244, 255], c2: [255, 210, 132] };
    if (mode === '14') return { c: [255, 226, 154], c2: [255, 112, 66] };
    if (mode === '15') return { c: [255, 240, 208], c2: [255, 184, 96] };
    return { c: [255, 226, 166], c2: [255, 154, 78] };
  }
  function rushSlow(R, t) {
    var s = 0;
    for (var i = 0; i < R.events.length; i++) {
      var dt = t - R.events[i];
      if (dt < -120 || dt > 1000) continue;
      var v;
      if (dt < 360) v = eio(seg(dt, -120, 360));
      else if (dt < 650) v = 1;
      else v = 1 - eio(seg(dt, 650, 1000));
      if (v > s) s = v;
    }
    return s;
  }
  function rushConv(R, t) { return eio(seg(t, RUSH_CONV_START, RUSH_CONV_END)); }
  function rushSpeed(R, t) {
    var slow = rushSlow(R, t), conv = rushConv(R, t);
    return clamp(1 - 0.80 * slow + 1.38 * conv, 0.16, 2.6);
  }
  function rushWarpAt(R, t) {
    if (t <= 0) return 0;
    var f = t / 10;
    var i = Math.floor(f);
    if (i >= R.warp.length - 1) return R.warp[R.warp.length - 1];
    return lerp(R.warp[i], R.warp[i + 1], f - i);
  }
  function createNameRush(o) {
    var W = o.W, H = o.H, narrow = !!o.narrow, mode = String(o.mode == null ? '0' : o.mode);
    var raw = [], i;
    var src = o.names && o.names.length ? o.names : (o.winners || []);
    for (i = 0; i < src.length; i++) {
      var s = String(src[i] == null ? '' : src[i]).trim();
      if (s) raw.push(s);
    }
    if (!raw.length) raw = ['—'];
    var seen = {}, uniq = [];
    for (i = 0; i < raw.length; i++) if (!seen[raw[i]]) { seen[raw[i]] = 1; uniq.push(raw[i]); }
    raw = uniq;
    var labels = raw.map(function (v) { return rushTrunc(v, 10); });
    var winSet = {};
    var wins = o.winners || [];
    for (i = 0; i < wins.length; i++) winSet[String(wins[i]).trim()] = 1;
    var non = [];
    for (i = 0; i < raw.length; i++) if (!winSet[raw[i]]) non.push(raw[i]);
    if (non.length < 3) non = raw.slice();
    var nearOrder = rushShuffle(non);
    var near = [];
    for (i = 0; i < 3; i++) {
      var rawNear = nearOrder[i % nearOrder.length] || raw[0];
      near.push({ text: rushTrunc(rawNear, 10), dir: i % 2 === 0 ? 1 : -1 });
    }
    var maxLen = 1;
    for (i = 0; i < near.length; i++) maxLen = Math.max(maxLen, near[i].text.length);
    var heroFs = clamp(W * (narrow ? 0.78 : 0.62) / maxLen, narrow ? 21 : 28, narrow ? 44 : 72);
    var seq = [];
    var want = Math.max(28, labels.length * 4);
    while (seq.length < want) {
      var sh = rushShuffle(labels);
      for (i = 0; i < sh.length; i++) seq.push(sh[i]);
    }
    var laneCount = narrow ? 5 : 7;
    var slotW = narrow ? 140 : 212;
    var yFracs = narrow ? [0.20, 0.35, 0.50, 0.65, 0.80] : [0.155, 0.27, 0.385, 0.50, 0.615, 0.73, 0.845];
    var pal = rushPalette(mode);
    var cols = [pal.c, pal.c2, mixc(pal.c, [255, 255, 255], 0.20)];
    var lanes = [];
    for (i = 0; i < laneCount; i++) {
      var dir = i % 2 ? -1 : 1;
      lanes.push({
        y: H * (yFracs[i] + (hash(i * 3.3 + 1) - 0.5) * 0.022),
        tilt: dir * (0.046 + hash(i * 2.7 + 4) * 0.032),
        dir: dir,
        speed: (narrow ? 350 : 470) + hash(i * 5.1 + 2) * (narrow ? 150 : 252),
        phase: hash(i * 7.3 + 6) * slotW * 4,
        alpha: (i === Math.floor(laneCount / 2) ? 0.98 : 0.74 + hash(i * 4.9 + 3) * 0.20),
        scale: (narrow ? 0.84 : 0.82) + hash(i * 8.1 + 5) * (narrow ? 0.14 : 0.25),
        ci: i % 3,
        seqOff: Math.floor(hash(i * 9.3 + 2) * seq.length),
        order: i
      });
    }
    var R = {
      W: W, H: H, cx: W / 2, cy: H * 0.5, narrow: narrow, mode: mode,
      dur: RUSH_DUR, events: RUSH_EVENTS, near: near, heroFs: heroFs,
      lanes: lanes, seq: seq, slotW: slotW, span: seq.length * slotW,
      colors: cols, accent: pal.c, accent2: pal.c2,
      warp: []
    };
    var acc = 0;
    for (var ms = 0; ms <= RUSH_DUR + 40; ms += 10) {
      R.warp.push(acc);
      acc += rushSpeed(R, ms) * 0.01;
    }
    return R;
  }
  function drawNameRush(g, R, t) {
    if (!R) return;
    var W = R.W, H = R.H, cx = R.cx, cy = R.cy, narrow = R.narrow;
    if (t < 0 || t > R.dur) return;
    var envIn = eo(seg(t, 0, 420));
    var envOut = 1 - eio(seg(t, R.dur - 240, R.dur));
    var master = envIn * envOut;
    if (master <= 0.005) return;
    var slow = rushSlow(R, t);
    var conv = rushConv(R, t);
    var tWarp = rushWarpAt(R, t);
    var accent = R.accent, accent2 = R.accent2;

    g.save();
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;

    /* 压暗底景，让姓名在复杂场景上也清晰可读 */
    var dim = master * (0.62 - 0.16 * conv);
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(3,1,0,' + clamp(dim * 1.06, 0, 1).toFixed(3) + ')');
    bg.addColorStop(0.5, 'rgba(3,1,0,' + clamp(dim * 0.86, 0, 1).toFixed(3) + ')');
    bg.addColorStop(1, 'rgba(3,1,0,' + clamp(dim * 1.10, 0, 1).toFixed(3) + ')');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    if (slow > 0.01) {
      var rg = g.createRadialGradient(cx, cy, 18, cx, cy, Math.max(W, H) * 0.72);
      rg.addColorStop(0, rgba(accent, 0.07 * slow * master));
      rg.addColorStop(0.40, 'rgba(4,2,1,' + (0.30 * slow * master).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(2,1,0,' + (0.70 * slow * master).toFixed(3) + ')');
      g.fillStyle = rg;
      g.fillRect(0, 0, W, H);
    }

    var slotW = R.slotW, seqN = R.seq.length;
    var laneDim = 1 - 0.35 * slow;

    /* 姓名轨道 */
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (var li = 0; li < R.lanes.length; li++) {
      var lane = R.lanes[li];
      var col = R.colors[lane.ci];
      var lineOff = (narrow ? 12 : 17) * (1 - conv);
      var yL = lerp(lane.y + lineOff + (-40 - cx) * lane.tilt, cy, conv);
      var yR = lerp(lane.y + lineOff + (W + 40 - cx) * lane.tilt, cy, conv);
      var lineA = master * lane.alpha * (1 - 0.48 * slow) * (1 - 0.35 * conv);
      g.strokeStyle = rgba(col, 0.18 * lineA);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-40, yL);
      g.lineTo(W + 40, yR);
      g.stroke();
      g.save();
      g.setLineDash(narrow ? [12, 22] : [20, 36]);
      g.lineDashOffset = -lane.dir * tWarp * lane.speed * 0.9;
      g.strokeStyle = rgba(col, 0.30 * lineA);
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(-40, yL);
      g.lineTo(W + 40, yR);
      g.stroke();
      g.restore();

      var fs = (narrow ? 14.2 : 19.4) * lane.scale * (1 - 0.32 * conv);
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      var totalShift = lane.dir * tWarp * lane.speed * lane.scale + lane.phase;
      var kmin = Math.floor((-slotW - totalShift) / slotW) - 1;
      var kmax = Math.ceil((W + slotW - totalShift) / slotW) + 1;
      for (var k = kmin; k <= kmax; k++) {
        var rawX = k * slotW + totalShift;
        if (rawX < -slotW * 0.55 || rawX > W + slotW * 0.55) continue;
        var label = R.seq[mod(k + lane.seqOff, seqN)];
        if (!label) continue;
        var edge = Math.min(clamp((rawX + slotW * 0.48) / (W * 0.11), 0, 1), clamp((W + slotW * 0.48 - rawX) / (W * 0.11), 0, 1));
        if (edge <= 0.01) continue;
        var x = lerp(rawX, cx + (rawX - cx) * (1 - 0.94 * conv), conv);
        var baseY = lane.y + (rawX - cx) * lane.tilt;
        var y = lerp(baseY, cy + Math.sin(k * 2.1 + lane.order) * 7 * (1 - conv), conv);
        var a = master * lane.alpha * edge * laneDim * (1 - 0.86 * conv);
        if (a <= 0.012) continue;
        g.globalAlpha = 1;
        g.fillStyle = rgba(col, a);
        g.fillText(label, x, y);
      }
    }
    g.globalAlpha = 1;

    /* 近失主角：减速停住 → 聚光凝名 → 被下一股光流抽走 */
    var hi = -1, hdt = 0;
    for (var evi = 0; evi < R.events.length; evi++) {
      var dt = t - R.events[evi];
      if (dt >= 0 && dt <= 1000) { hi = evi; hdt = dt; break; }
    }
    if (hi >= 0) {
      var hero = R.near[hi];
      var dirH = hero.dir;
      var fsH = R.heroFs;
      var sharp = seg(hdt, 170, 380);
      var still = hdt < 650 ? sharp : 1 - seg(hdt, 650, 900);
      var ghostK = hdt < 650 ? (1 - sharp) : eo(seg(hdt, 650, 900));
      var appr = eo(seg(hdt, 0, 380));
      var outK = ei(seg(hdt, 650, 1000));
      var xH = hdt < 380 ? lerp(cx - dirH * W * 0.64, cx, appr)
        : (hdt < 650 ? cx + Math.sin(hdt * 0.024) * 2.2 : lerp(cx, cx + dirH * W * 0.74, outK));
      var holdPulse = hdt < 380 ? 0 : (hdt < 650 ? Math.sin(seg(hdt, 380, 650) * Math.PI) : 0);
      var sc = hdt < 380 ? lerp(0.72, 1, appr) : (hdt < 650 ? 1 + 0.055 * holdPulse : lerp(1, 0.86, eo(seg(hdt, 650, 1000))));
      var swipeFade = eo(seg(hdt, 660, 940));
      var ha = master * (hdt < 380 ? eo(seg(hdt, 0, 380)) : 1 - swipeFade);
      if (ha > 0.01) {
        g.save();
        g.font = '700 ' + fsH.toFixed(1) + 'px ' + FONT;
        var textW = g.measureText(hero.text).width;
        var cardW = Math.min(W * 0.90, textW + (narrow ? 34 : 58));
        var cardH = fsH * 1.66;
        /* 中央锁槽速度线 */
        if (sharp > 0.02) {
          g.save();
          g.strokeStyle = rgba(accent, 0.34 * sharp * ha);
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(0, cy); g.lineTo(cx - cardW * sc * 0.5 - 24, cy);
          g.moveTo(cx + cardW * sc * 0.5 + 24, cy); g.lineTo(W, cy);
          g.stroke();
          g.beginPath();
          g.moveTo(cx - cardW * sc * 0.5 - 24, cy - 9); g.lineTo(cx - cardW * sc * 0.5 - 24, cy + 9);
          g.moveTo(cx + cardW * sc * 0.5 + 24, cy - 9); g.lineTo(cx + cardW * sc * 0.5 + 24, cy + 9);
          g.stroke();
          g.restore();
        }
        /* 凝名冲击环 */
        if (hdt >= 380 && hdt < 640) {
          var rp = seg(hdt, 380, 640);
          ringStroke(g, xH, cy, (cardW * 0.58 + rp * (narrow ? 66 : 126)) * sc, accent, (1 - rp) * 0.50 * ha, 1.6);
          ringStroke(g, xH, cy, (cardW * 0.46 + rp * (narrow ? 38 : 78)) * sc, [255, 248, 228], (1 - rp) * 0.34 * ha, 1);
        }
        /* 背后聚光 */
        glow(g, xH, cy, Math.max(cardW * 0.92, cardH * 2.7) * sc, accent, 0.26 * ha * (0.55 + 0.45 * sharp));
        if (slow > 0.05) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          for (var sl = 0; sl < 10; sl++) {
            var side = sl % 2 ? 1 : -1;
            var sy = cy + (sl - 4.5) * (narrow ? 5 : 7.5);
            var len = (narrow ? 26 : 54) + hash(sl * 2.7 + hi * 5.1) * (narrow ? 46 : 96);
            g.strokeStyle = rgba(accent, 0.16 * slow * ha * (0.5 + 0.5 * sharp));
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(cx + side * (cardW * 0.52 + 12), sy);
            g.lineTo(cx + side * (cardW * 0.52 + 12 + len * (0.6 + 0.4 * sharp)), sy);
            g.stroke();
          }
          g.restore();
        }
        g.save();
        g.translate(xH, cy);
        g.scale(sc, sc);
        /* 玻璃暗牌 */
        g.fillStyle = 'rgba(8,4,1,' + (0.78 * ha).toFixed(3) + ')';
        rr(g, -cardW / 2, -cardH / 2, cardW, cardH, Math.min(16, cardH * 0.24)); g.fill();
        g.strokeStyle = rgba(accent, 0.62 * ha); g.lineWidth = 1.5; g.stroke();
        g.strokeStyle = rgba([255, 244, 214], 0.20 * ha); g.lineWidth = 0.8;
        rr(g, -cardW / 2 + 4, -cardH / 2 + 4, cardW - 8, cardH - 8, Math.min(12, cardH * 0.18)); g.stroke();
        /* 四角金线 */
        var ck = Math.min(16, cardW * 0.09);
        g.strokeStyle = rgba(accent, 0.85 * ha * (0.7 + 0.3 * holdPulse));
        g.lineWidth = 1.6;
        for (var cc = 0; cc < 4; cc++) {
          var sx = cc % 2 ? 1 : -1, sy = cc < 2 ? -1 : 1;
          var px = sx * (cardW / 2 + 2), py = sy * (cardH / 2 + 2);
          g.beginPath();
          g.moveTo(px - sx * ck, py); g.lineTo(px, py); g.lineTo(px, py - sy * ck);
          g.stroke();
        }
        /* 停住时牌面扫过一道高光 */
        if (hdt >= 390 && hdt < 650) {
          var sp = seg(hdt, 410, 640);
          var bandX = lerp(-cardW / 2, cardW / 2, sp);
          g.save();
          rr(g, -cardW / 2 + 3, -cardH / 2 + 3, cardW - 6, cardH - 6, Math.min(13, cardH * 0.2));
          g.clip();
          g.globalCompositeOperation = 'lighter';
          var sg = g.createLinearGradient(bandX - 42, 0, bandX + 42, 0);
          sg.addColorStop(0, 'rgba(255,226,178,0)');
          sg.addColorStop(0.32, 'rgba(255,226,178,' + (0.07 * ha).toFixed(3) + ')');
          sg.addColorStop(0.5, 'rgba(255,236,200,' + (0.22 * ha).toFixed(3) + ')');
          sg.addColorStop(0.68, 'rgba(255,226,178,' + (0.07 * ha).toFixed(3) + ')');
          sg.addColorStop(1, 'rgba(255,226,178,0)');
          g.fillStyle = sg;
          g.fillRect(bandX - 44, -cardH / 2, 88, cardH);
          g.restore();
        }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 ' + fsH.toFixed(1) + 'px ' + FONT;
        /* 动态残影 */
        if (ghostK > 0.02) {
          for (var gi = 1; gi <= 4; gi++) {
            var gx = -dirH * ghostK * (narrow ? 17 : 32) * gi;
            g.fillStyle = rgba(accent, 0.26 * ghostK * ha / gi);
            g.fillText(hero.text, gx, 1);
          }
        }
        /* 主字 */
        var tg = g.createLinearGradient(0, -fsH * 0.56, 0, fsH * 0.56);
        tg.addColorStop(0, '#fff9e6');
        tg.addColorStop(0.52, '#ffe4ac');
        tg.addColorStop(1, '#ffc26c');
        g.lineWidth = Math.max(1.5, fsH * 0.045);
        g.strokeStyle = 'rgba(54,22,6,' + (0.62 * ha).toFixed(3) + ')';
        g.shadowColor = rgba(accent, 0.62 * still * ha);
        g.shadowBlur = (3 + 11 * still) * Math.max(0.5, master);
        g.strokeText(hero.text, 0, 1);
        g.shadowBlur = 0;
        g.globalAlpha = clamp(ha, 0, 1);
        g.fillStyle = tg;
        g.fillText(hero.text, 0, 1);
        g.globalAlpha = 1;
        g.restore();
        g.restore();
      }
    }

    /* 万名归一：光带与流光汇向中心，最后收成一粒光核 */
    if (conv > 0.28) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      var streakN = narrow ? 12 : 20;
      var maxR = Math.max(W, H) * 0.58;
      for (var sk = 0; sk < streakN; sk++) {
        var ang = sk * 2.39996 + tWarp * 0.35;
        var rr0 = maxR * (1 - 0.78 * conv) * (0.62 + 0.38 * hash(sk * 3.7 + 1));
        var rr1 = rr0 * (0.34 + 0.12 * hash(sk * 5.1));
        var ux = Math.cos(ang), uy = Math.sin(ang) * 0.52;
        g.strokeStyle = rgba(sk % 3 ? accent : [255, 246, 224], 0.34 * conv * master);
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(cx + ux * rr0, cy + uy * rr0);
        g.lineTo(cx + ux * rr1, cy + uy * rr1);
        g.stroke();
      }
      g.restore();
    }
    if (conv > 0.42) {
      var core = eo(seg(t, RUSH_CONV_END - 320, RUSH_CONV_END + 20));
      var coreFade = 1 - eio(seg(t, RUSH_CONV_END + 40, R.dur));
      var cA = master * core * coreFade;
      if (cA > 0.01) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        glow(g, cx, cy, Math.max(W, H) * (0.16 + 0.24 * core), accent, 0.36 * cA);
        ringStroke(g, cx, cy, (narrow ? 32 : 48) + core * (narrow ? 68 : 112), accent, 0.46 * cA, 1.8);
        ringStroke(g, cx, cy, (narrow ? 20 : 30) + core * (narrow ? 44 : 74), [255, 248, 228], 0.30 * cA, 1);
        var sw = Math.max(W, H) * 0.60 * core;
        var cg = g.createLinearGradient(cx - sw, 0, cx + sw, 0);
        cg.addColorStop(0, 'rgba(255,240,210,0)');
        cg.addColorStop(0.5, rgba([255, 250, 232], 0.68 * cA));
        cg.addColorStop(1, 'rgba(255,240,210,0)');
        g.fillStyle = cg;
        g.fillRect(cx - sw, cy - 1.4, sw * 2, 2.8);
        var cvg = g.createLinearGradient(0, cy - sw * 0.5, 0, cy + sw * 0.5);
        cvg.addColorStop(0, 'rgba(255,240,210,0)');
        cvg.addColorStop(0.5, rgba([255, 244, 220], 0.48 * cA));
        cvg.addColorStop(1, 'rgba(255,240,210,0)');
        g.fillStyle = cvg;
        g.fillRect(cx - 1.0, cy - sw * 0.5, 2.0, sw);
        g.fillStyle = rgba([255, 252, 240], 0.88 * cA);
        g.beginPath();
        g.arc(cx, cy, (narrow ? 3.0 : 4.2) + 5 * core, 0, TAU);
        g.fill();
        g.restore();
      }
    }
    g.restore();
  }

  /* ---------------- 名字载体通用状态 ---------------- */
  function buildState(o) {
    var W = o.W, H = o.H, narrow = !!o.narrow, mode = String(o.mode);
    var pool = (o.candidates && o.candidates.length ? o.candidates : o.names).slice();
    if (!pool.length) pool = o.names.slice();
    var compact = mode === '8';
    var cnt = compact ? (narrow ? 7 : 10) : (narrow ? 9 : 16);
    if (mode === '14') cnt = narrow ? 8 : 12;
    var items = [];
    for (var i = 0; i < cnt; i++) {
      var raw = String(pool[i % pool.length] || '');
      var label = raw.length > 7 ? raw.slice(0, 6) + '…' : raw;
      items.push({
        text: label, idx: i,
        x: 0.08 + hash(i * 3.7 + 1.3) * 0.84,
        y: 0.16 + hash(i * 5.3 + 2.1) * 0.66,
        size: (narrow ? 10 : 13) + hash(i * 2.9 + 4) * (narrow ? 4 : 6),
        phase: hash(i * 4.1 + 5) * TAU,
        spd: 0.6 + hash(i * 7.7 + 2) * 1.6,
        life: 0.35 + hash(i * 9.1 + 3) * 0.5,
        off: hash(i * 1.7 + 8)
      });
    }
    var sheep = [];
    if (mode === '15') {
      var real = narrow ? 62 : 100;
      for (var s = 0; s < real; s++) {
        sheep.push({
          a0: hash(s * 2.3 + 1) * TAU,
          r0: 0.82 + hash(s * 4.7 + 2) * 0.75,
          spd: 0.7 + hash(s * 6.1 + 4) * 0.55,
          delay: hash(s * 8.3 + 5) * 0.34,
          size: 0.55 + hash(s * 3.9 + 6) * 0.95,
          wob: hash(s * 5.1 + 7) * TAU,
          horn: hash(s * 7.7 + 9) > 0.4 ? 1 : 0,
          shade: hash(s * 9.7 + 2)
        });
      }
    }
    return {
      W: W, H: H, narrow: narrow, mode: mode, compact: compact,
      names: o.names.slice(), candidates: pool,
      targets: o.targets && o.targets.length ? o.targets : [{ x: W / 2, y: H * 0.55 }],
      nameItems: items, sheep: sheep,
      opener: !!o.opener, cx: W / 2,
      beamCol: mode === '10' ? [255, 174, 96] : (mode === '12' ? [176, 226, 246] : (mode === '15' ? [255, 204, 130] : [255, 222, 158])),
      rush: createNameRush({ W: W, H: H, narrow: narrow, mode: mode, names: pool, winners: o.names, dpr: o.dpr || 1 })
    };
  }

  /* ---------------- 音效桥 ---------------- */
  function makeAudio(a, mode) {
    var timers = [];
    function on() { return !!(a && a.isOn && a.isOn()); }
    function at(ms, fn) {
      timers.push(setTimeout(function () { if (on()) { try { fn(); } catch (e) { /* 静默 */ } } }, Math.max(0, ms)));
    }
    function tone(f, d, type, v, delay) { if (on() && a && a.tone) a.tone(f, d, type, v, delay || 0); }
    function sweep(f0, f1, d, type, v) { if (on() && a && a.sweep) a.sweep(f0, f1, d, type, v); }
    function noise(dur, vol, freq, q, delay) {
      if (!on() || !a || !a.ctx) return;
      var c = a.ctx(); if (!c) return;
      try {
        var t0 = c.currentTime + (delay || 0) / 1000;
        var len = Math.max(1, Math.floor(c.sampleRate * dur));
        var buf = c.createBuffer(1, len, c.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = c.createBufferSource(); src.buffer = buf;
        var flt = c.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = freq || 800; flt.Q.value = q || 0.8;
        var gn = c.createGain(); gn.gain.setValueAtTime(vol || 0.05, t0);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(flt); flt.connect(gn); gn.connect(c.destination);
        src.start(t0); src.stop(t0 + dur + 0.03);
      } catch (e) { /* 静默 */ }
    }
    function bleat(delay, pitch, vol) {
      at(delay, function () {
        var f = pitch || 560;
        tone(f * 0.92, 0.13, 'sawtooth', vol || 0.028);
        setTimeout(function () { if (on()) tone(f * 1.18, 0.09, 'sawtooth', (vol || 0.028) * 0.7); }, 90);
      });
    }
    function burst(delay, vol) {
      at(delay, function () {
        noise(0.24, vol || 0.08, 520, 0.5);
        tone(70, 0.3, 'sine', (vol || 0.08) * 0.9);
      });
    }
    return { at: at, tone: tone, sweep: sweep, noise: noise, bleat: bleat, burst: burst, stop: function () { for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]); timers = []; } };
  }

  /* ---------------- 时间轴 ---------------- */
  function getTiming(mode, opener, n) {
    var single = n === 1;
    var beamCount = single ? 6 : Math.min(6, n);
    var gap = single ? 40 : (beamCount > 1 ? Math.min(72, 330 / (beamCount - 1)) : 0);
    var dur = single ? 420 : 300;
    var start, preEnd;
    if (mode === '8') {
      start = opener ? 1000 : 0;
      preEnd = start + 6300;
    } else {
      start = opener ? 1000 : 0;
      preEnd = opener ? 6600 : 6000;
    }
    var beam = preEnd + 140;
    var hit = beam + (beamCount - 1) * gap + dur + 20;
    return { openDur: opener ? 1000 : 0, sceneStart: start, preEnd: preEnd, beam: beam, beamCount: beamCount, beamGap: gap, beamDur: dur, hit: hit, end: hit + 210 };
  }

  /* ---------------- 元旦 00:00 总开场 ---------------- */
  function drawOpener(g, S, p) {
    var W = S.W, H = S.H, cx = W / 2, cy = H * 0.46;
    var narrow = S.narrow;
    bgGrad(g, W, H, '#130b08', '#050302', [255, 170, 90], cx, cy, Math.max(W, H) * 0.55, 0.16);
    /* 暗纹年份 */
    g.save();
    var bigS = narrow ? W * 0.34 : 210;
    g.font = '800 ' + bigS + 'px Georgia,serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,214,150,0.055)';
    g.fillText(p < 0.5 ? '2026' : '2027', cx, H * 0.78);
    g.restore();
    /* 日历页 */
    var pw = narrow ? W * 0.62 : Math.min(W * 0.25, 330);
    var ph = narrow ? H * 0.25 : Math.min(H * 0.42, 340);
    var top = cy - ph / 2;
    /* 新页 */
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.035);
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 28; g.shadowOffsetY = 14;
    var pg = g.createLinearGradient(0, -ph / 2, 0, ph / 2);
    pg.addColorStop(0, p < 0.42 ? '#221512' : '#f1e2c4');
    pg.addColorStop(1, p < 0.42 ? '#130b09' : '#d7bd92');
    g.fillStyle = pg;
    rr(g, -pw / 2, -ph / 2, pw, ph, 8); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0;
    g.strokeStyle = 'rgba(164,108,50,0.55)'; g.lineWidth = 1.4;
    rr(g, -pw / 2 + 9, -ph / 2 + 9, pw - 18, ph - 18, 4); g.stroke();
    /* 新页年份，翻页过半后亮出 */
    var reveal = seg(p, 0.36, 0.66);
    if (reveal > 0) {
      g.globalAlpha = reveal;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#8f1f16';
      g.font = '700 ' + (narrow ? 13 : 15) + 'px ' + FONT;
      g.fillText('元 旦 · 丁 未 羊 年', 0, -ph * 0.30);
      g.fillStyle = '#2a160c';
      g.font = '800 ' + (narrow ? pw * 0.30 : 62) + 'px Georgia,serif';
      g.fillText('2027', 0, -ph * 0.04);
      g.fillStyle = '#9f2c1c';
      g.font = '700 ' + (narrow ? pw * 0.16 : 34) + 'px ' + FONT;
      g.fillText('01 . 01', 0, ph * 0.20);
      g.fillStyle = 'rgba(130,74,34,0.75)';
      g.font = '600 ' + (narrow ? 10 : 12) + 'px ' + SANS;
      g.fillText('新 年 第 一 天  ·  0 0 : 0 0', 0, ph * 0.34);
      g.globalAlpha = 1;
    }
    /* 顶部红头 */
    g.fillStyle = '#8f1f16';
    g.beginPath(); g.moveTo(-pw / 2 + 8, -ph / 2 + 8); g.lineTo(pw / 2 - 8, -ph / 2 + 8); g.lineTo(pw / 2 - 8, -ph / 2 + (narrow ? 24 : 34)); g.lineTo(-pw / 2 + 8, -ph / 2 + (narrow ? 24 : 34)); g.closePath(); g.fill();
    g.restore();
    /* 旧页：被羊角顶起翻过 */
    var lift = eio(seg(p, 0.04, 0.48));
    if (lift < 1) {
      g.save();
      g.translate(cx, top);
      g.rotate(-0.035);
      var ang = -lift * 2.55;
      g.translate(0, -lift * (narrow ? 40 : 74));
      g.rotate(ang);
      g.scale(1, 1 - lift * 0.55);
      g.globalAlpha = (1 - lift) * 0.96;
      var og = g.createLinearGradient(0, 0, 0, ph);
      og.addColorStop(0, '#f4e6ca'); og.addColorStop(1, '#d2b78c');
      g.fillStyle = og;
      rr(g, -pw / 2, 0, pw, ph, 8); g.fill();
      g.strokeStyle = 'rgba(150,98,46,0.5)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#8f1f16'; g.fillRect(-pw / 2 + 8, 8, pw - 16, narrow ? 16 : 24);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#442414';
      g.font = '800 ' + (narrow ? pw * 0.30 : 56) + 'px Georgia,serif';
      g.fillText('2026', 0, ph * 0.40);
      g.fillStyle = 'rgba(110,62,28,0.75)';
      g.font = '700 ' + (narrow ? 12 : 15) + 'px ' + FONT;
      g.fillText('12 . 31  ·  最 后 一 页', 0, ph * 0.66);
      g.restore();
    }
    /* 金羊角从底部顶纸 */
    var hornK = eio(seg(p, 0, 0.34));
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (var hd = -1; hd <= 1; hd += 2) {
      var hx = cx + hd * pw * 0.34, hy = cy + ph * 0.46 - hornK * ph * 0.16;
      g.strokeStyle = 'rgba(255,208,128,' + (0.62 * hornK * (1 - seg(p, 0.62, 0.82))).toFixed(3) + ')';
      g.lineWidth = narrow ? 5 : 8; g.lineCap = 'round';
      g.beginPath();
      g.arc(hx, hy, narrow ? 18 : 26, hd > 0 ? -0.4 : Math.PI + 0.4, hd > 0 ? 2.2 : Math.PI - 2.2, hd < 0);
      g.stroke();
    }
    g.restore();
    /* 00:00 数字与烟花 */
    var zk = eo(seg(p, 0.5, 0.72));
    if (zk > 0) {
      glow(g, cx, H * 0.80, Math.max(W, H) * 0.28, [255, 190, 110], 0.16 * zk);
      g.save();
      g.globalAlpha = zk;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,238,200,0.92)';
      g.font = '600 ' + (narrow ? 22 : 30) + 'px Georgia,"Times New Roman",serif';
      g.fillText('2 0 2 7  ·  0 0 : 0 0 : 0 0', cx, H * 0.80);
      g.restore();
    }
    /* 烟花 */
    var fk = seg(p, 0.55, 1);
    if (fk > 0) {
      var bursts = [[0.18, 0.28, 1.0, [255, 200, 128]], [0.82, 0.30, 0.85, [255, 120, 86]], [0.5, 0.16, 0.7, [255, 232, 180]]];
      for (var b = 0; b < bursts.length; b++) {
        var bx = W * bursts[b][0], by = H * bursts[b][1], bk = seg(fk, b * 0.08, 0.65 + b * 0.08);
        if (bk <= 0) continue;
        var rad = (narrow ? 36 : 62) * eo(bk) * bursts[b][2];
        glow(g, bx, by, rad * 1.3, bursts[b][3], 0.38 * (1 - bk * 0.55));
        g.save(); g.globalCompositeOperation = 'lighter';
        for (var j = 0; j < 18; j++) {
          var aa = j / 18 * TAU + b * 0.4, rd = rad * (0.55 + hash(j + b * 7) * 0.48);
          g.strokeStyle = rgba(bursts[b][3], 0.6 * (1 - bk));
          g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(bx + Math.cos(aa) * rd * 0.42, by + Math.sin(aa) * rd * 0.42);
          g.lineTo(bx + Math.cos(aa) * rd, by + Math.sin(aa) * rd); g.stroke();
        }
        g.restore();
      }
      snowField(g, W, H, p * 1.4, narrow ? 26 : 40, 0.75 * fk, 71);
    }
    /* 顶部金线收边 */
    var fadeOut = seg(p, 0.88, 1);
    if (fadeOut > 0) { g.fillStyle = 'rgba(5,3,2,' + (fadeOut * 0.35).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
    vignette(g, W, H, 0.35);
  }

  /* ---------------- 落榜光束 ---------------- */
  function beamTargetsFor(S) {
    var n = S.names.length;
    var out = [];
    if (n === 1) {
      for (var i = 0; i < 6; i++) out.push(S.targets[0]);
    } else {
      for (var j = 0; j < Math.min(6, n); j++) out.push(S.targets[j % S.targets.length]);
    }
    return out;
  }
  function focalFor(S) {
    var W = S.W, H = S.H, mode = S.mode, narrow = S.narrow;
    if (mode === '9') return { x: W / 2, y: H * 0.44 };
    if (mode === '10') return { x: W / 2, y: H * 0.58 };
    if (mode === '11') return { x: W / 2, y: H * 0.46 };
    if (mode === '12') return { x: W * 0.50, y: H * 0.52 };
    if (mode === '13') return { x: W * 0.56, y: H * 0.55 };
    if (mode === '14') return { x: W / 2, y: H * 0.47 };
    if (mode === '15') return { x: W / 2, y: H * 0.46 };
    return { x: W / 2, y: H * 0.44 };
  }
  function beamOrigin(S, f, i, bc) {
    if (S.names.length > 1) {
      var ang = i * 2.1;
      return { x: f.x + Math.cos(ang) * S.W * 0.03, y: f.y + Math.sin(ang) * S.H * 0.025 };
    }
    var a = -Math.PI / 2 + i / bc * TAU + 0.35;
    var rx = Math.min(S.W * 0.22, S.H * 0.20), ry = Math.min(S.H * 0.28, S.W * 0.34);
    return { x: f.x + Math.cos(a) * rx, y: f.y + Math.sin(a) * ry };
  }
  function drawBeams(g, S, el, T) {
    if (el < T.beam) return;
    var f = focalFor(S), col = S.beamCol, bc = T.beamCount, targets = beamTargetsFor(S);
    var W = S.W, H = S.H, narrow = S.narrow;
    var flash = 0;
    g.save();
    for (var i = 0; i < bc; i++) {
      var st = T.beam + i * T.beamGap;
      var k = clamp((el - st) / T.beamDur, 0, 1);
      if (k <= 0) continue;
      var tg = targets[i], or = beamOrigin(S, f, i, bc);
      var kk = eo(k);
      var px = lerp(or.x, tg.x, kk), py = lerp(or.y, tg.y, kk);
      var tailK = clamp(kk - 0.58, 0, 1.2);
      var tx = lerp(or.x, tg.x, tailK), ty = lerp(or.y, tg.y, tailK);
      var ang = Math.atan2(tg.y - or.y, tg.x - or.x);
      var dx = px - tx, dy = py - ty, len = Math.sqrt(dx * dx + dy * dy);
      var lw = (narrow ? 0.64 : 1);
      if (len > 1) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        g.strokeStyle = rgba(col, 0.14);
        g.lineWidth = (narrow ? 24 : 38) * lw;
        g.beginPath(); g.moveTo(tx, ty); g.lineTo(px, py); g.stroke();
        g.strokeStyle = rgba(col, 0.34);
        g.lineWidth = (narrow ? 10 : 15) * lw;
        g.beginPath(); g.moveTo(tx, ty); g.lineTo(px, py); g.stroke();
        g.strokeStyle = 'rgba(255,252,236,' + (0.9 * (0.45 + 0.55 * k)).toFixed(3) + ')';
        g.lineWidth = (narrow ? 3.2 : 4.6) * lw;
        g.beginPath(); g.moveTo(tx, ty); g.lineTo(px, py); g.stroke();
        g.restore();
      }
      glow(g, or.x, or.y, (narrow ? 28 : 54) * (0.6 + 0.4 * k), col, 0.34 * k);
      glow(g, px, py, (narrow ? 24 : 46) * (0.7 + 0.5 * k), col, 0.72);
      glow(g, px, py, (narrow ? 9 : 15), [255, 252, 236], 0.85);
      if (k >= 1) {
        var age = el - (st + T.beamDur);
        if (age < 600) {
          var ag = age / 600;
          var maxR = narrow ? 70 : 138;
          var rose = eo(ag / 0.3);
          var ry = maxR * rose;
          ringStroke(g, tg.x, tg.y, ry, col, (1 - ag) * 0.85, 3.2 * (1 - ag) + 0.8);
          if (rose < 1) glow(g, tg.x, tg.y, maxR * 0.9, [255, 246, 220], (1 - rose * 0.6) * 0.65);
          /* 放射刺 */
          g.save();
          g.globalCompositeOperation = 'lighter';
          for (var sp = 0; sp < 14; sp++) {
            if (sp % 2) continue;
            var sa = sp / 14 * TAU + 0.2, r1 = ry * 1.04, r2 = ry * 1.42;
            g.strokeStyle = rgba(col, (1 - ag) * 0.55); g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(tg.x + Math.cos(sa) * r1, tg.y + Math.sin(sa) * r1);
            g.lineTo(tg.x + Math.cos(sa) * r2, tg.y + Math.sin(sa) * r2); g.stroke();
          }
          g.restore();
        }
        if (el >= st + T.beamDur) {
          var lockR = narrow ? 46 : 88;
          ringStroke(g, tg.x, tg.y, lockR, [255, 240, 205], 0.42 + 0.16 * Math.sin(el / 110), 1.6);
          ringStroke(g, tg.x, tg.y, lockR * 0.72, col, 0.28, 1.1);
        }
      }
    }
    if (el >= T.hit) {
      var ft = el - T.hit;
      flash = Math.max(0, 1 - ft / 260);
      if (flash > 0) {
        glow(g, W / 2, H * 0.48, Math.max(W, H) * 0.6, col, flash * 0.22);
        g.fillStyle = 'rgba(255,248,228,' + (flash * 0.16).toFixed(3) + ')';
        g.fillRect(0, 0, W, H);
      }
    }
    g.restore();
  }

  /* ---------------- 场景函数（在下方分段实现） ---------------- */
  function drawSceneByMode(mode, g, S, t, dur) {
    if (mode === '9') drawRedPaper(g, S, t, dur);
    else if (mode === '10') drawBBQ(g, S, t, dur);
    else if (mode === '11') drawInkScroll(g, S, t, dur);
    else if (mode === '12') drawSail(g, S, t, dur);
    else if (mode === '13') drawFence(g, S, t, dur);
    else if (mode === '14') drawClock(g, S, t, dur);
    else if (mode === '15') drawHundred(g, S, t, dur);
  }
  function drawAfterglow(g, S, el, T, over) {
    /* 场景主视觉在结束后保留 140ms 余韵，随后光束接管 */
    var a = clamp(1 - over / 0.16, 0, 1);
    var f = focalFor(S), W = S.W, H = S.H;
    g.save();
    g.fillStyle = 'rgba(6,3,2,' + (0.55 * eo(clamp(over / 0.14, 0, 1))).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
    glow(g, f.x, f.y, Math.min(W, H) * 0.42 * (0.7 + 0.5 * eo(clamp(over / 0.14, 0, 1))), S.beamCol, 0.42 * a + 0.12);
    g.restore();
  }

  /* ================= 9. 喜气洋洋 · 朱红剪纸 ================= */
  function paperSheep(g, x, y, s, flip, alpha, main) {
    if (s <= 0.5) return;
    g.save();
    g.translate(x, y); g.scale(flip ? -s : s, s);
    g.globalAlpha = clamp(alpha, 0, 1);
    /* 腿 */
    var legCol = main ? '#7e1712' : '#9a2119';
    g.fillStyle = legCol;
    var lw = main ? 7 : 3.2, lh = main ? 26 : 12;
    g.fillRect(-22, 12, lw, lh); g.fillRect(10, 12, lw, lh);
    g.fillRect(-10, 15, lw, lh * 0.92); g.fillRect(22, 15, lw, lh * 0.92);
    /* 身体 */
    g.fillStyle = main ? '#b1241c' : '#c42a20';
    g.strokeStyle = main ? '#ffd78e' : '#ffdca0';
    g.lineWidth = main ? 2.4 : 1.2;
    rr(g, -34, -22, 70, 42, 20); g.fill(); g.stroke();
    /* 卷角 */
    g.strokeStyle = '#ffd98e'; g.lineWidth = main ? 5 : 2.2; g.lineCap = 'round';
    g.beginPath(); g.arc(28, -34, main ? 15 : 7, -0.4, 4.6); g.stroke();
    g.beginPath(); g.arc(32, -30, main ? 8 : 4, 0.4, 4.9); g.stroke();
    /* 头 */
    g.fillStyle = main ? '#8f1b15' : '#a52119';
    rr(g, 20, -28, 30, 25, 10); g.fill(); g.stroke();
    /* 耳 */
    g.beginPath(); g.ellipse(12, -22, 9, 4, -0.5, 0, TAU); g.fill(); g.stroke();
    /* 眼 */
    g.fillStyle = '#ffe8b8';
    g.beginPath(); g.arc(38, -18, main ? 2.5 : 1.4, 0, TAU); g.fill();
    /* 尾 */
    g.fillStyle = main ? '#8f1b15' : '#a52119';
    g.beginPath(); g.arc(-35, -12, main ? 7 : 3.5, 0, TAU); g.fill();
    /* 镂空纹 */
    g.strokeStyle = 'rgba(255,222,164,0.5)'; g.lineWidth = main ? 1.5 : 0.8;
    g.beginPath(); g.arc(-4, 0, main ? 11 : 5, 0.3, 4.9); g.stroke();
    g.restore();
  }

  function plumFlower(g, x, y, r, alpha, col) {
    if (alpha <= 0.01 || r <= 0.3) return;
    g.save(); g.globalAlpha = clamp(alpha, 0, 1);
    g.fillStyle = col || '#e9a3a0';
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + i / 5 * TAU;
      g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52, r * 0.46, r * 0.34, a, 0, TAU); g.fill();
    }
    g.fillStyle = '#ffd98e'; g.beginPath(); g.arc(x, y, r * 0.22, 0, TAU); g.fill();
    g.restore();
  }

  function drawRedPaper(g, S, t, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, f = t / dur, cx = W / 2;
    bgGrad(g, W, H, '#2a0907', '#0d0303', [255, 176, 96], cx, H * 0.42, Math.max(W, H) * 0.56, 0.2);
    /* 暗纹纸层远山 */
    g.save();
    for (var l = 0; l < 3; l++) {
      g.fillStyle = ['rgba(92,16,13,0.55)', 'rgba(120,24,18,0.38)', 'rgba(150,34,24,0.22)'][l];
      g.beginPath();
      var baseY = H * (0.76 + l * 0.07);
      g.moveTo(0, H);
      for (var x = 0; x <= W; x += W / 12) {
        g.lineTo(x, baseY - Math.abs(Math.sin(x * 0.008 + l * 1.7)) * H * (0.055 + l * 0.02));
      }
      g.lineTo(W, H); g.closePath(); g.fill();
    }
    g.restore();

    var winY = H * (narrow ? 0.43 : 0.45);
    var R = Math.min(W * (narrow ? 0.37 : 0.24), H * 0.30);
    var openK = eback(seg(f, 0.06, 0.32));
    var finish = eio(seg(f, 0.86, 1));

    /* 灯笼 6 只 */
    var lamps = narrow ? [[0.11, 0.16], [0.89, 0.16], [0.08, 0.62], [0.92, 0.62]] : [[0.08, 0.18], [0.24, 0.12], [0.76, 0.12], [0.92, 0.18], [0.10, 0.60], [0.90, 0.60]];
    for (var li = 0; li < lamps.length; li++) {
      var lk = eo(seg(f, 0.10 + li * 0.045, 0.28 + li * 0.045));
      if (lk <= 0) continue;
      var lx = W * lamps[li][0], ly = H * lamps[li][1] - (1 - lk) * H * 0.12 + Math.sin(t * 1.3 + li) * 3;
      var lr = narrow ? 15 : Math.min(24, W * 0.021);
      g.save(); g.globalAlpha = lk;
      g.strokeStyle = 'rgba(255,214,140,0.5)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(lx, ly - lr * 2.1); g.lineTo(lx, ly - lr); g.stroke();
      glow(g, lx, ly, lr * 3.2, [255, 110, 62], 0.22);
      var lg = g.createLinearGradient(lx - lr, ly, lx + lr, ly);
      lg.addColorStop(0, '#a81e16'); lg.addColorStop(0.5, '#e8492b'); lg.addColorStop(1, '#8f1711');
      g.fillStyle = lg; g.beginPath(); g.ellipse(lx, ly, lr, lr * 1.18, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,218,152,0.55)'; g.lineWidth = 1.2;
      for (var rib = -1; rib <= 1; rib++) { g.beginPath(); g.ellipse(lx, ly, Math.abs(lr * (0.36 + rib * 0.28)), lr * 1.16, 0, 0, TAU); g.stroke(); }
      g.fillStyle = '#e6b25c';
      g.fillRect(lx - lr * 0.42, ly - lr * 1.25, lr * 0.84, lr * 0.22);
      g.fillRect(lx - lr * 0.42, ly + lr * 1.03, lr * 0.84, lr * 0.22);
      /* 流苏逐根摆动 */
      g.strokeStyle = 'rgba(244,196,112,0.78)'; g.lineWidth = 1.1;
      for (var ts2 = 0; ts2 < 5; ts2++) {
        var tx0 = lx + (ts2 - 2) * lr * 0.16;
        var sway = Math.sin(t * 2.2 + li + ts2 * 0.45) * lr * 0.16;
        g.beginPath(); g.moveTo(tx0, ly + lr * 1.24);
        g.quadraticCurveTo(tx0 + sway * 0.4, ly + lr * 1.75, tx0 + sway, ly + lr * 2.25); g.stroke();
      }
      g.restore();
    }

    /* 梅花枝 */
    for (var mb = 0; mb < 3; mb++) {
      var bk = eo(seg(f, 0.16 + mb * 0.08, 0.5 + mb * 0.08));
      if (bk <= 0) continue;
      g.save(); g.globalAlpha = bk * 0.85; g.strokeStyle = '#3b1a10'; g.lineWidth = narrow ? 2 : 3; g.lineCap = 'round';
      var sx0 = mb === 0 ? 0 : (mb === 1 ? W : W * 0.86), sy0 = mb === 0 ? H * 0.40 : (mb === 1 ? H * 0.30 : H * 0.73);
      var dirx = mb === 0 ? 1 : -1;
      g.beginPath(); g.moveTo(sx0, sy0);
      g.quadraticCurveTo(sx0 + dirx * W * 0.10 * bk, sy0 - H * 0.05 * bk, sx0 + dirx * W * 0.17 * bk, sy0 - H * 0.12 * bk);
      g.stroke();
      for (var pf = 0; pf < 4; pf++) {
        var px = sx0 + dirx * W * (0.04 + pf * 0.04) * bk;
        var py = sy0 - H * (0.01 + pf * 0.025) * bk;
        plumFlower(g, px, py, (narrow ? 5 : 8) * bk, bk, pf % 2 ? '#e79b98' : '#d45b55');
      }
      g.restore();
    }

    /* 窗花主体（由内向外弹开） */
    var winK = clamp(openK, 0, 1.06);
    g.save();
    g.translate(cx, winY);
    g.scale(winK, winK);
    g.rotate((1 - openK) * -0.25 + finish * 0.5);
    /* 外层镂空花边 */
    var petals = narrow ? 16 : 24;
    g.beginPath();
    for (var p = 0; p < petals * 2; p++) {
      var a = p / (petals * 2) * TAU;
      var rad = R * (p % 2 ? 0.90 : 1.0);
      if (p === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    g.closePath();
    var wg = g.createRadialGradient(0, -R * 0.2, R * 0.05, 0, 0, R * 1.05);
    wg.addColorStop(0, '#c0281c'); wg.addColorStop(0.62, '#982017'); wg.addColorStop(1, '#70130f');
    g.fillStyle = wg; g.fill();
    g.strokeStyle = 'rgba(255,214,140,0.82)'; g.lineWidth = narrow ? 2 : 3; g.stroke();
    /* 纸纤维 */
    g.save(); g.globalCompositeOperation = 'source-atop';
    for (var fb = 0; fb < 46; fb++) {
      g.fillStyle = 'rgba(255,214,160,' + (0.04 + hash(fb) * 0.05).toFixed(3) + ')';
      var fx0 = (hash(fb * 3.1) - 0.5) * R * 1.7, fy0 = (hash(fb * 5.7) - 0.5) * R * 1.7;
      g.fillRect(fx0, fy0, 2 + hash(fb * 2.2) * 8, 1); 
    }
    g.restore();
    /* 内圈镂空 */
    g.fillStyle = '#3a0b08';
    for (var cut = 0; cut < 12; cut++) {
      var ca = cut / 12 * TAU + 0.26;
      var cr = R * 0.68;
      g.beginPath(); g.arc(Math.cos(ca) * cr, Math.sin(ca) * cr, R * (cut % 2 ? 0.075 : 0.05), 0, TAU); g.fill();
    }
    /* 内圆 */
    var ig = g.createRadialGradient(0, -R * 0.25, 2, 0, 0, R * 0.6);
    ig.addColorStop(0, '#fff0cf'); ig.addColorStop(0.58, '#efd5a0'); ig.addColorStop(1, '#c89654');
    g.fillStyle = ig; g.beginPath(); g.arc(0, 0, R * 0.58, 0, TAU); g.fill();
    g.strokeStyle = '#8f1c15'; g.lineWidth = narrow ? 3 : 5; g.stroke();
    g.strokeStyle = 'rgba(255,224,164,0.7)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, R * 0.64, 0, TAU); g.stroke();
    /* 中心 2027 */
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#8c1a13';
    g.font = '800 ' + (R * 0.36).toFixed(1) + 'px Georgia,serif';
    g.fillText('2027', 0, -R * 0.06);
    g.fillStyle = '#a02a1c';
    g.font = '700 ' + (R * 0.135).toFixed(1) + 'px ' + FONT;
    g.fillText('丁 未 羊 年', 0, R * 0.22);
    g.fillStyle = 'rgba(128,62,28,0.85)';
    g.font = '600 ' + (R * 0.085).toFixed(1) + 'px ' + SANS;
    g.fillText('元 旦 · 0 1 · 0 1', 0, R * 0.38);
    /* 候选名字：窗格红纸签，翻面洗牌 */
    var nfade = 1 - seg(f, 0.80, 0.90);
    if (nfade > 0.01) {
      g.save();
      g.beginPath(); g.arc(0, 0, R * 0.54, 0, TAU); g.clip();
      for (var ni = 0; ni < S.nameItems.length; ni++) {
        var it = S.nameItems[ni];
        var na = it.phase + t * it.spd * 2.1;
        var nr = R * (0.10 + (it.idx % 5) * 0.095);
        var nx = Math.cos(na) * nr, ny = Math.sin(na * 1.13 + 0.5) * nr * 0.82;
        var flip = Math.cos(t * it.spd * 5 + it.phase);
        if (Math.abs(flip) < 0.12) continue;
        g.save(); g.translate(nx, ny); g.scale(flip, 1); g.rotate(Math.sin(na) * 0.22);
        g.globalAlpha = nfade * (0.62 + 0.28 * Math.abs(flip));
        g.font = '700 ' + (narrow ? 10 : 13).toFixed(1) + 'px ' + FONT;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        var tw = Math.min(R * 0.42, g.measureText(it.text).width + 12);
        g.fillStyle = 'rgba(158,35,24,0.92)';
        rr(g, -tw / 2, -9, tw, 18, 4); g.fill();
        g.strokeStyle = 'rgba(255,220,156,0.65)'; g.lineWidth = 0.9; g.stroke();
        g.fillStyle = '#ffe5b4'; g.fillText(it.text, 0, 0.5);
        g.restore();
      }
      g.restore();
    }
    g.restore();

    /* 双金羊剪纸对跃 */
    var sheepK = eo(seg(f, 0.20, 0.42));
    if (sheepK > 0) {
      var sy = winY + R * 0.48 + Math.sin(t * 3.3) * R * 0.03;
      var sxOff = R * (1.16 + (1 - sheepK) * 0.35);
      var ss = Math.max(R * 0.50, narrow ? 54 : 92) / 100;
      paperSheep(g, cx - sxOff, sy - Math.abs(Math.sin(t * 3.1)) * R * 0.12, ss, 1, sheepK, true);
      paperSheep(g, cx + sxOff, sy - Math.abs(Math.sin(t * 3.1 + 0.9)) * R * 0.12, ss, -1, sheepK, true);
    }

    /* 鞭炮两串 */
    for (var fc = 0; fc < 2; fc++) {
      var fkx = fc === 0 ? W * 0.06 : W * 0.94;
      var fky = H * 0.36;
      var fka = eo(seg(f, 0.26 + fc * 0.08, 0.42 + fc * 0.08));
      if (fka <= 0) continue;
      g.save(); g.globalAlpha = fka;
      g.strokeStyle = '#d8aa5e'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(fkx, fky - 26); g.quadraticCurveTo(fkx + (fc ? -12 : 12), fky, fkx + (fc ? -4 : 4), fky + 16 * fka); g.stroke();
      var lit = seg(f, 0.46 + fc * 0.06, 0.62 + fc * 0.06);
      for (var cp = 0; cp < 7; cp++) {
        var cy2 = fky + 12 * fka + cp * (narrow ? 10 : 14);
        var cpx = fkx + (fc ? -1 : 1) * (8 + Math.sin(cp * 1.7 + fc) * 6);
        var on = lit > cp / 7;
        g.fillStyle = on ? '#ff7a3a' : '#c3271c';
        rr(g, cpx - 4, cy2 - 5, 8, 10, 2); g.fill();
        if (on) glow(g, cpx, cy2, 15, [255, 180, 90], 0.5);
      }
      if (lit >= 0.99) {
        var bAge = clamp((seg(f, 0.62 + fc * 0.06, 0.76 + fc * 0.06)) * 1.0, 0, 1);
        for (var sp = 0; sp < 12; sp++) {
          var sa = hash(sp + fc * 31) * TAU, sd = (0.2 + hash(sp * 3.1 + fc) * 0.8) * (narrow ? 26 : 46) * bAge;
          g.fillStyle = sp % 3 ? 'rgba(255,176,96,' + (1 - bAge).toFixed(3) + ')' : 'rgba(255,226,170,' + (1 - bAge).toFixed(3) + ')';
          g.fillRect(fkx + Math.cos(sa) * sd, fky + 70 + Math.sin(sa) * sd, 3, 3);
        }
      }
      g.restore();
    }

    /* 百羊剪纸队列跳过门槛 */
    var qCount = narrow ? 9 : 16;
    var qBase = H * (narrow ? 0.80 : 0.84);
    var queueK = seg(f, 0.36, 0.58);
    if (queueK > 0) {
      for (var qi = 0; qi < qCount; qi++) {
        var qx = mod(qi / qCount + f * 1.5 + hash(qi + 3) * 0.2, 1.16) * W - W * 0.08;
        var hop = Math.abs(Math.sin(t * 8 + qi * 1.2)) * (narrow ? 5 : 9);
        paperSheep(g, qx, qBase - hop, narrow ? 0.26 : 0.36, qx < cx ? -1 : 1, queueK * (0.55 + 0.3 * hash(qi)), false);
      }
      g.strokeStyle = 'rgba(255,214,140,0.28)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(W * 0.06, qBase + 18); g.lineTo(W * 0.94, qBase + 18); g.stroke();
    }

    /* 四字吉语 */
    var titleK = eo(seg(f, 0.44, 0.64));
    if (titleK > 0) {
      var fs = Math.min(W * (narrow ? 0.115 : 0.075), narrow ? 44 : 76);
      glow(g, cx, H * 0.16, fs * 3.4, [255, 120, 70], 0.16 * titleK);
      drawSpacedGrad(g, '喜气洋洋', cx, H * (narrow ? 0.145 : 0.155), fs, '#fff0c8', '#f4b25e', titleK, fs * 0.22, 800);
    }

    /* 收拢闪光 */
    if (finish > 0.01) {
      glow(g, cx, winY, R * (0.9 + finish * 3.2), [255, 224, 166], 0.3 * finish);
    }
    vignette(g, W, H, 0.34);
  }

  /* ================= 10. 羊肉串香 · 炭火微距 ================= */
  function drawBBQ(g, S, t, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, f = t / dur, cx = W / 2;
    bgGrad(g, W, H, '#121a26', '#07090c', [255, 128, 54], cx, H * 0.64, Math.max(W, H) * 0.55, 0.18);
    /* 夜市远景剪影与 2027 灯牌 */
    g.save();
    g.fillStyle = 'rgba(7,10,15,0.82)';
    g.beginPath(); g.moveTo(0, H * 0.52);
    for (var bx = 0; bx <= W; bx += W / 14) g.lineTo(bx, H * (0.46 + hash(bx * 0.01) * 0.07));
    g.lineTo(W, H * 0.75); g.lineTo(0, H * 0.75); g.closePath(); g.fill();
    var glows2 = [0.09, 0.19, 0.82, 0.91];
    for (var bg2 = 0; bg2 < glows2.length; bg2++) glow(g, W * glows2[bg2], H * (0.47 + (bg2 % 2) * 0.04), narrow ? 46 : 74, [255, 142, 70], 0.26);
    g.fillStyle = 'rgba(255,214,150,0.34)';
    g.font = '700 ' + (narrow ? 16 : 22) + 'px Georgia,serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('2 0 2 7 · 元 旦', W * 0.5, H * 0.34);
    g.restore();

    /* 夜市檐下灯笼：左右高挂，中间留给吉语 */
    var lanterns = narrow ? [[0.12, 0.11, 13], [0.88, 0.10, 12]] : [[0.085, 0.15, 19], [0.19, 0.095, 13], [0.915, 0.14, 18], [0.81, 0.09, 13]];
    for (var ln = 0; ln < lanterns.length; ln++) {
      var llx = W * lanterns[ln][0], lly = H * lanterns[ln][1], llr = lanterns[ln][2];
      var swL = Math.sin(t * 1.5 + ln * 1.7) * 2.2;
      g.save();
      g.strokeStyle = 'rgba(206,164,110,0.34)'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(llx, 0); g.lineTo(llx + swL * 0.5, lly - llr * 1.05); g.stroke();
      g.translate(llx + swL, lly);
      glow(g, 0, 0, llr * 3.4, [255, 104, 48], 0.30);
      var lg = g.createLinearGradient(-llr, 0, llr, 0);
      lg.addColorStop(0, '#9e2816'); lg.addColorStop(0.45, '#f06e3c'); lg.addColorStop(1, '#a42917');
      g.fillStyle = lg;
      g.beginPath(); g.ellipse(0, 0, llr * 0.86, llr, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,214,156,0.48)'; g.lineWidth = 1.1;
      for (var lr = -1; lr <= 1; lr++) {
        g.beginPath(); g.ellipse(0, 0, llr * (0.30 + Math.abs(lr) * 0.26), llr * 0.96, 0, lr < 0 ? 0.9 : (lr > 0 ? -0.9 : 0), lr < 0 ? 2.25 : (lr > 0 ? 0.9 : TAU)); g.stroke();
      }
      g.fillStyle = '#d9a44e';
      rr(g, -llr * 0.46, -llr * 1.12, llr * 0.92, llr * 0.24, 2); g.fill();
      rr(g, -llr * 0.42, llr * 0.88, llr * 0.84, llr * 0.22, 2); g.fill();
      g.strokeStyle = 'rgba(240,176,92,0.82)'; g.lineWidth = 1.4;
      for (var lt = -1; lt <= 1; lt++) {
        var lsw = Math.sin(t * 2.2 + ln + lt) * 2;
        g.beginPath(); g.moveTo(lt * llr * 0.22, llr * 1.1);
        g.quadraticCurveTo(lt * llr * 0.26 + lsw, llr * 1.55, lt * llr * 0.24 + lsw * 1.4, llr * 1.95); g.stroke();
      }
      g.restore();
    }

    var gy = H * (narrow ? 0.615 : 0.63);
    var gw = Math.min(W * (narrow ? 0.92 : 0.64), 790);
    var gh = Math.min(H * (narrow ? 0.185 : 0.245), narrow ? 150 : 200);
    var gx = cx - gw / 2, gtop = gy - gh / 2;
    var rows = narrow ? 4 : 6;
    var chunks = 5;
    var cookBase = eo(seg(f, 0.10, 0.74));

    /* 后方烟雾（曲线烟带） */
    var smokeA = seg(f, 0.08, 0.26) * (1 - seg(f, 0.90, 1) * 0.6);
    if (smokeA > 0.01) {
      g.save();
      for (var sm = 0; sm < (narrow ? 5 : 7); sm++) {
        var sx0 = gx + gw * (0.15 + sm / (narrow ? 5 : 7) * 0.7);
        var topY = H * (0.19 + (sm % 3) * 0.03);
        var pts = 14;
        g.beginPath();
        for (var p = 0; p <= pts; p++) {
          var py = lerp(gtop + gh * 0.18, topY, p / pts);
          var env = Math.sin(p / pts * Math.PI);
          var px = sx0 + Math.sin(p * 0.9 + t * (1.1 + sm * 0.12) + sm * 1.9) * (narrow ? 18 : 34) * (0.3 + env) * (p / pts) + Math.sin(t * 0.6 + sm) * 12;
          if (p === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.strokeStyle = 'rgba(214,210,198,' + (0.105 * smokeA).toFixed(3) + ')';
        g.lineWidth = narrow ? 16 : 26; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
        g.strokeStyle = 'rgba(238,232,220,' + (0.065 * smokeA).toFixed(3) + ')';
        g.lineWidth = narrow ? 6 : 10; g.stroke();
      }
      g.restore();
    }

    /* 木质案台：让炭炉落在桌面上，不再悬空 */
    var ctY = gtop + gh - 18;
    var cg = g.createLinearGradient(0, ctY, 0, H * 0.86);
    cg.addColorStop(0, '#3a2214'); cg.addColorStop(0.12, '#2a170d'); cg.addColorStop(0.72, '#160d08'); cg.addColorStop(1, '#0a0604');
    g.fillStyle = cg;
    rr(g, gx - gw * 0.06, ctY, gw * 1.12, H * 0.86 - ctY, 14); g.fill();
    g.strokeStyle = 'rgba(232,170,104,0.22)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(gx - gw * 0.04, ctY + 3); g.lineTo(gx + gw * 1.04, ctY + 3); g.stroke();
    glow(g, cx, ctY + 14, gw * 0.48, [255, 116, 44], 0.16 * cookBase);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.2;
    for (var wg = 0; wg < 4; wg++) {
      var wgy = ctY + (H * 0.86 - ctY) * (0.32 + wg * 0.17);
      g.beginPath(); g.moveTo(gx - gw * 0.03, wgy);
      g.bezierCurveTo(gx + gw * 0.25, wgy + (hash(wg * 3.1) - 0.5) * 8, gx + gw * 0.75, wgy - (hash(wg * 5.3) - 0.5) * 8, gx + gw * 1.03, wgy);
      g.stroke();
    }

    /* 炉槽 */
    var metal = g.createLinearGradient(0, gtop, 0, gtop + gh);
    metal.addColorStop(0, '#3b3d42'); metal.addColorStop(0.18, '#1c1c1f'); metal.addColorStop(0.65, '#0d0c0c'); metal.addColorStop(1, '#2a1b14');
    g.fillStyle = metal;
    rr(g, gx, gtop, gw, gh, narrow ? 14 : 20); g.fill();
    g.strokeStyle = 'rgba(214,170,112,0.28)'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = 'rgba(255,196,120,0.22)'; g.lineWidth = 1;
    rr(g, gx + 6, gtop + 6, gw - 12, gh - 12, narrow ? 11 : 16); g.stroke();
    /* 铆钉 */
    for (var rv = 0; rv < 8; rv++) {
      var rx2 = gx + 18 + rv * (gw - 36) / 7;
      g.fillStyle = 'rgba(255,210,150,0.28)';
      g.beginPath(); g.arc(rx2, gtop + 8, 2.2, 0, TAU); g.fill();
      g.beginPath(); g.arc(rx2, gtop + gh - 8, 2.2, 0, TAU); g.fill();
    }
    /* 炭块 */
    var charY = gy + gh * 0.16;
    for (var cb = 0; cb < (narrow ? 9 : 14); cb++) {
      var cxp = gx + gw * (0.08 + cb / (narrow ? 8 : 13) * 0.84) + (hash(cb * 3.1) - 0.5) * 14;
      var cyp = charY + (hash(cb * 5.3) - 0.5) * gh * 0.30;
      var breathe = 0.62 + 0.38 * Math.sin(t * (2.2 + hash(cb) * 2.4) + cb * 1.7);
      var heat = cookBase * (0.55 + 0.45 * breathe);
      glow(g, cxp, cyp, narrow ? 26 : 40, [255, 108, 34], 0.30 * heat);
      g.save(); g.translate(cxp, cyp); g.rotate((hash(cb * 2.2) - 0.5) * 0.9);
      g.fillStyle = 'rgba(26,18,14,0.96)';
      rr(g, -12, -7, 24, 14, 4); g.fill();
      g.fillStyle = 'rgba(255,128,42,' + (0.62 * heat).toFixed(3) + ')';
      rr(g, -8, -4, 16, 8, 3); g.fill();
      g.fillStyle = 'rgba(255,228,170,' + (0.45 * heat).toFixed(3) + ')';
      rr(g, -4, -2, 8, 4, 2); g.fill();
      g.restore();
    }

    /* 肉串行 */
    var nfc = 1 - seg(f, 0.80, 0.92);
    var rowData = [];
    for (var r = 0; r < rows; r++) {
      var ry = gtop + gh * (0.16 + r / Math.max(1, rows - 1) * 0.62);
      var flipT = dur * (0.28 + hash(r * 4.3 + 1) * 0.34);
      var flipPulse = 0;
      if (t > flipT && t < flipT + 0.17) flipPulse = pulse(t, flipT, flipT + 0.17);
      var dir = r % 2 ? 1 : -1;
      var slen = gw * 0.76;
      var sxLeft = cx - slen / 2, sxRight = cx + slen / 2;
      rowData.push({ y: ry, flipT: flipT, dir: dir });
      g.save();
      g.translate(cx, ry);
      g.scale(1, 1 - flipPulse * 0.86);
      var ang = Math.sin(t * 1.1 + r) * 0.012;
      g.rotate(ang);
      /* 铁签 */
      g.strokeStyle = '#b7b0a2'; g.lineWidth = narrow ? 2.4 : 3.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-slen / 2 + (dir < 0 ? -18 : 0), 0); g.lineTo(slen / 2 + (dir > 0 ? 18 : 0), 0); g.stroke();
      g.strokeStyle = 'rgba(255,246,224,0.55)'; g.lineWidth = 1; g.stroke();
      /* 签头环 */
      g.strokeStyle = '#d7c8a2'; g.lineWidth = 2;
      var hx = dir > 0 ? slen / 2 + 22 : -slen / 2 - 22;
      g.beginPath(); g.arc(hx, 0, 5.5, 0, TAU); g.stroke();
      /* 肉块 */
      var chunkR = Math.min(gh / (rows * 1.82), narrow ? 13 : 20);
      for (var c = 0; c < chunks; c++) {
        var cxp2 = -slen * 0.30 + c / (chunks - 1) * slen * 0.60;
        var isFat = (c === 1 || c === 3);
        var cv = clamp(cookBase * 1.16 - (r * 0.035) + (hash(c + r * 9) - 0.5) * 0.10, 0, 1);
        var meatCol;
        if (cv < 0.34) meatCol = mixc([196, 78, 68], [176, 104, 62], cv / 0.34);
        else if (cv < 0.72) meatCol = mixc([176, 104, 62], [124, 62, 32], (cv - 0.34) / 0.38);
        else meatCol = mixc([124, 62, 32], [172, 92, 38], (cv - 0.72) / 0.28);
        if (isFat) meatCol = mixc([242, 224, 190], [224, 170, 86], cv);
        g.save();
        g.translate(cxp2, 0); g.rotate((hash(c * 3.3 + r * 7) - 0.5) * 0.3);
        var mw = chunkR * (isFat ? 1.55 : 1.8), mh = chunkR * (isFat ? 1.30 : 1.62);
        var mg = g.createLinearGradient(0, -mh, 0, mh);
        mg.addColorStop(0, rgba(mixc(meatCol, [255, 230, 186], 0.35), 1));
        mg.addColorStop(0.48, rgba(meatCol, 1));
        mg.addColorStop(1, rgba(mixc(meatCol, [38, 16, 8], 0.42), 1));
        g.fillStyle = mg;
        rr(g, -mw / 2, -mh / 2, mw, mh, chunkR * 0.52); g.fill();
        g.strokeStyle = rgba(mixc(meatCol, [40, 18, 8], 0.6), 0.75); g.lineWidth = 1; g.stroke();
        /* 焦纹 */
        if (cv > 0.38 && !isFat) {
          g.strokeStyle = 'rgba(52,22,10,' + (0.45 * seg(cv, 0.38, 0.85)).toFixed(3) + ')';
          g.lineWidth = 1.3;
          for (var st2 = 0; st2 < 2; st2++) {
            g.beginPath();
            g.moveTo(-mw * 0.30, -mh * 0.18 + st2 * mh * 0.33);
            g.lineTo(-mw * 0.05, -mh * 0.04 + st2 * mh * 0.33);
            g.lineTo(mw * 0.26, -mh * 0.22 + st2 * mh * 0.33);
            g.stroke();
          }
        }
        /* 油光 */
        var sheen = 0.18 + 0.34 * cv + 0.24 * Math.sin(t * 6 + c + r * 2);
        g.fillStyle = 'rgba(255,240,200,' + clamp(sheen, 0.05, 0.8).toFixed(3) + ')';
        g.beginPath(); g.ellipse(-mw * 0.16, -mh * 0.24, mw * 0.22, mh * 0.10, -0.3, 0, TAU); g.fill();
        g.restore();
      }
      g.restore();
    }

    /* 油滴 + 落炭火星 */
    for (var dr = 0; dr < rows; dr++) {
      for (var ev = 0; ev < 2; ev++) {
        var evT = dur * (0.20 + hash(dr * 2.3 + ev * 5.1) * 0.50);
        var dt2 = t - evT;
        if (dt2 < 0 || dt2 > 0.52) continue;
        var dx0 = cx + (hash(dr * 3.7 + ev) - 0.5) * gw * 0.42;
        var startY = rowData[dr].y + 8;
        var endY = charY - 4;
        var fallDur = 0.24;
        if (dt2 < fallDur) {
          var fk2 = dt2 / fallDur;
          var ddy = lerp(startY, endY, fk2 * fk2);
          glow(g, dx0, ddy, narrow ? 12 : 18, [255, 198, 100], 0.5);
          g.fillStyle = 'rgba(255,228,156,0.95)';
          g.beginPath(); g.ellipse(dx0, ddy, 2.6, 4.4 + fk2 * 2, 0, 0, TAU); g.fill();
        } else {
          var ba = (dt2 - fallDur) / 0.28;
          if (ba > 1) continue;
          glow(g, dx0, endY, (narrow ? 18 : 28) * (1 - ba * 0.5), [255, 170, 72], 0.42 * (1 - ba));
          for (var sp2 = 0; sp2 < 8; sp2++) {
            var sa2 = -Math.PI * (0.15 + hash(sp2 + dr * 7 + ev * 3) * 0.7);
            var spd2 = (narrow ? 24 : 42) * (0.45 + hash(sp2 * 2.7 + dr) * 0.7) * ba;
            var px2 = dx0 + Math.cos(sa2) * spd2;
            var py2 = endY + Math.sin(sa2) * spd2 + ba * ba * 26;
            g.fillStyle = sp2 % 3 ? 'rgba(255,186,88,' + (1 - ba).toFixed(3) + ')' : 'rgba(255,242,200,' + (1 - ba).toFixed(3) + ')';
            g.fillRect(px2 - 1.4, py2 - 1.4, 2.8 + (sp2 % 2), 2.8 + (sp2 % 2));
          }
        }
      }
    }
    /* 上升余烬/火星 */
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var em = 0; em < (narrow ? 18 : 32); em++) {
      var eAge = mod(t * (0.55 + hash(em * 2.3) * 0.45) + hash(em * 4.1), 1);
      var ex = gx + gw * (0.1 + hash(em * 3.7) * 0.8) + Math.sin(t * 1.7 + em) * 22;
      var ey = charY - eAge * H * (0.48 + hash(em) * 0.2);
      g.fillStyle = 'rgba(255,' + (150 + (hash(em * 5.1) * 80) | 0) + ',74,' + ((1 - eAge) * 0.8).toFixed(3) + ')';
      var es = 1.4 + hash(em * 7.7) * 2.2;
      g.beginPath(); g.arc(ex, ey, es, 0, TAU); g.fill();
    }
    g.restore();

    /* 孜然 / 辣椒面 */
    for (var cu = 0; cu < (narrow ? 26 : 46); cu++) {
      var cuF = mod(t * (0.1 + hash(cu * 3.1) * 0.08) + hash(cu * 5.3), 1);
      var cuX = gx + gw * (0.12 + hash(cu * 7.1) * 0.76) + Math.sin(t * 2 + cu) * 14 * cuF;
      var cuY = gtop - 24 + cuF * gh * 0.9 - cuF * cuF * (narrow ? 28 : 44);
      var cuA = Math.sin(cuF * Math.PI) * 0.85;
      g.fillStyle = cu % 4 === 0 ? 'rgba(220,66,36,' + cuA.toFixed(3) + ')' : 'rgba(226,182,112,' + cuA.toFixed(3) + ')';
      g.fillRect(cuX, cuY, cu % 3 ? 1.6 : 2.4, cu % 3 ? 1.6 : 2.4);
    }

    /* 候选名字：炉边木签牌 */
    var nA = (1 - seg(f, 0.78, 0.90));
    if (nA > 0.01) {
      var vis = Math.min(S.nameItems.length, narrow ? 6 : 9);
      for (var ui = 0; ui < vis; ui++) {
        var it2 = S.nameItems[ui];
        var ux = cx + (ui / Math.max(1, vis - 1) - 0.5) * gw * 0.78;
        var uy = gtop - 26 - (ui % 3) * (narrow ? 20 : 26) + Math.sin(t * 1.5 + it2.phase) * 3;
        var fl2 = Math.cos(t * it2.spd * 3.4 + it2.phase);
        if (Math.abs(fl2) < 0.15) continue;
        g.save(); g.translate(ux, uy); g.scale(fl2, 1); g.rotate((hash(ui * 3.1) - 0.5) * 0.14);
        nameLabel(g, it2.text, 0, 0, narrow ? 9.5 : it2.size * 0.86, '#ffe3b4', nA * 0.9, 0, 'rgba(64,32,14,0.88)', 8);
        g.restore();
      }
    }

    /* 四字吉语：烟中凝字 */
    var titleK = eo(seg(f, 0.56, 0.73));
    if (titleK > 0) {
      var fs2 = Math.min(W * (narrow ? 0.12 : 0.082), narrow ? 46 : 84);
      glow(g, cx, H * 0.245, fs2 * 3.8, [255, 148, 66], 0.20 * titleK);
      drawSpacedGrad(g, '羊肉串香', cx, H * (narrow ? 0.215 : 0.235), fs2, '#fff0cc', '#ffb460', titleK, fs2 * 0.24, 800);
      /* 字边余烬火星 */
      for (var ti = 0; ti < 14; ti++) {
        var ta = t * 1.4 + ti * 2.3;
        var tx2 = cx + (hash(ti * 4.3 + 1) - 0.5) * fs2 * 4.6;
        var ty2 = H * 0.235 + Math.sin(ta) * fs2 * 0.45;
        g.fillStyle = 'rgba(255,170,80,' + (0.3 + 0.4 * Math.abs(Math.sin(ta))) * titleK + ')';
        g.fillRect(tx2, ty2, 2.2, 2.2);
      }
    }
    /* 收尾火光大亮 */
    var endK = seg(f, 0.88, 1);
    if (endK > 0) glow(g, cx, gy, Math.max(W, H) * 0.42 * (0.5 + endK), [255, 160, 72], 0.28 * endK);
    vignette(g, W, H, 0.38);
  }

  /* ================= 11. 洋洋得意 · 水墨手卷 ================= */
  function inkSheep(g, x, y, s, t, walking, tilt, tailFlick) {
    g.save();
    g.translate(x, y); g.scale(s, s);
    /* 腿：四拍步态 */
    var ph = t * 9.4;
    var legs = [
      [-23, 20, 0], [-10, 22, Math.PI], [10, 22, 0.2], [23, 20, Math.PI + 0.2]
    ];
    g.strokeStyle = '#241d17'; g.lineCap = 'round';
    for (var i = 0; i < 4; i++) {
      var sw = walking ? Math.sin(ph + legs[i][2]) * 0.58 : 0;
      g.lineWidth = 5.2;
      g.beginPath();
      g.moveTo(legs[i][0], legs[i][1]);
      var lx2 = legs[i][0] + Math.sin(sw) * 13;
      var ly2 = legs[i][1] + Math.cos(sw) * 17;
      g.lineTo(lx2, ly2);
      g.lineTo(lx2 + (sw > 0 ? 4 : -3), ly2 + 3);
      g.stroke();
    }
    var bob = walking ? Math.abs(Math.sin(ph)) * 4 : 0;
    var bodyY = 0 - bob;
    /* 身体墨团 */
    var bgr = g.createRadialGradient(-4, bodyY - 8, 3, 0, bodyY, 44);
    bgr.addColorStop(0, 'rgba(52,42,34,0.96)');
    bgr.addColorStop(0.62, 'rgba(30,24,19,0.95)');
    bgr.addColorStop(1, 'rgba(18,14,11,0.9)');
    g.fillStyle = bgr;
    g.beginPath(); g.ellipse(0, bodyY - 2, 42, 27, -0.06, 0, TAU); g.fill();
    /* 背部淡墨飞白 */
    g.strokeStyle = 'rgba(255,246,226,0.12)'; g.lineWidth = 2;
    g.beginPath(); g.arc(-6, bodyY - 2, 31, 3.5, 5.2); g.stroke();
    /* 尾巴 */
    var tf = tailFlick ? Math.sin(t * 22) * 0.65 : Math.sin(t * 2.2) * 0.15;
    g.strokeStyle = '#1f1813'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-40, bodyY - 6);
    g.quadraticCurveTo(-52, bodyY - 18 - tf * 16, -48, bodyY - 28 - tf * 20); g.stroke();
    g.fillStyle = '#1f1813'; g.beginPath(); g.arc(-48, bodyY - 29 - tf * 20, 4.5, 0, TAU); g.fill();
    /* 前腿收起 / 脖子 / 头 */
    g.save();
    g.translate(28, bodyY - 6);
    g.rotate(-tilt);
    g.strokeStyle = '#1f1813'; g.lineWidth = 16; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 4); g.lineTo(14, -22); g.stroke();
    /* 头 */
    var hgr = g.createLinearGradient(10, -38, 40, -8);
    hgr.addColorStop(0, '#3b3027'); hgr.addColorStop(1, '#1a1410');
    g.fillStyle = hgr;
    g.beginPath(); g.ellipse(23, -29, 20, 15, -0.22, 0, TAU); g.fill();
    /* 耳 */
    g.fillStyle = '#2a211a';
    g.beginPath(); g.ellipse(15, -41, 12, 5.5, -0.65, 0, TAU); g.fill();
    /* 卷角 */
    g.strokeStyle = '#2a2018'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.arc(16, -47, 15, 1.4, 5.4); g.stroke();
    g.strokeStyle = 'rgba(255,236,200,0.18)'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(16, -47, 15, 1.4, 5.4); g.stroke();
    g.beginPath(); g.arc(20, -52, 7, 1.1, 5.2); g.stroke();
    /* 羊角红绸 */
    var rb = Math.sin(t * 6.5) * 4;
    g.strokeStyle = '#c3281f'; g.lineWidth = 4.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(3, -46); g.quadraticCurveTo(-8, -49 + rb, -18, -41 + rb * 1.8); g.stroke();
    g.strokeStyle = 'rgba(255,120,96,0.6)'; g.lineWidth = 1.2; g.stroke();
    /* 胡须 */
    g.strokeStyle = '#2a2018'; g.lineWidth = 2; g.lineCap = 'round';
    for (var w = 0; w < 3; w++) {
      g.beginPath(); g.moveTo(34, -21 + w * 3);
      g.quadraticCurveTo(44, -16 + w * 4 + Math.sin(t * 4 + w) * 2, 48, -8 + w * 5); g.stroke();
    }
    /* 眼睛：眯眼 */
    g.strokeStyle = '#fff2d6'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(26, -32); g.quadraticCurveTo(31, -35, 35, -32); g.stroke();
    g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(31.5, -32.2, 1.8, 0, TAU); g.fill();
    g.restore();
    g.restore();
  }

  function drawInkScroll(g, S, t, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, f = t / dur, cx = W / 2;
    bgGrad(g, W, H, '#17120e', '#080605', [180, 140, 86], cx, H * 0.46, Math.max(W, H) * 0.55, 0.13);
    /* 案几暗影 */
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath(); g.ellipse(cx, H * 0.82, W * 0.46, H * 0.06, 0, 0, TAU); g.fill();

    var sw = Math.min(W * (narrow ? 0.90 : 0.82), 1080);
    var sh = Math.min(H * (narrow ? 0.48 : 0.60), 530);
    var py = H * (narrow ? 0.46 : 0.47);
    var open = eo(seg(f, 0.03, 0.28));
    var vw = Math.max(20, sw * open);
    var px0 = cx - vw / 2, px1 = cx + vw / 2;
    var top = py - sh / 2, bot = py + sh / 2;

    /* 卷轴纸面 */
    g.save();
    g.beginPath(); g.rect(px0, top, vw, sh); g.clip();
    var pg = g.createLinearGradient(0, top, 0, bot);
    pg.addColorStop(0, '#f0e2c4'); pg.addColorStop(0.5, '#e9d8b7'); pg.addColorStop(1, '#d8c19a');
    g.fillStyle = pg; g.fillRect(px0, top, vw, sh);
    /* 宣纸纤维斑 */
    for (var fb = 0; fb < (narrow ? 40 : 90); fb++) {
      var fx = cx - sw / 2 + hash(fb * 2.7 + 1) * sw;
      var fy = top + hash(fb * 4.3 + 2) * sh;
      g.fillStyle = 'rgba(150,112,66,' + (0.035 + hash(fb) * 0.05).toFixed(3) + ')';
      g.beginPath(); g.arc(fx, fy, 1 + hash(fb * 3.9) * 3.5, 0, TAU); g.fill();
    }
    /* 纸上远山淡墨：两重山影 + 横云雾带 */
    var mBase = bot - sh * 0.02;
    g.fillStyle = 'rgba(58,46,34,0.085)';
    g.beginPath(); g.moveTo(cx - sw * 0.46, mBase);
    for (var mx2 = -0.44; mx2 <= 0.46; mx2 += 0.055) g.lineTo(cx + sw * mx2, mBase - sh * (0.12 + Math.abs(Math.sin(mx2 * 9.5 + 1.2)) * 0.12));
    g.lineTo(cx + sw * 0.46, mBase); g.closePath(); g.fill();
    g.fillStyle = 'rgba(42,34,26,0.11)';
    g.beginPath(); g.moveTo(cx - sw * 0.46, mBase);
    for (var mx = -0.4; mx <= 0.46; mx += 0.06) g.lineTo(cx + sw * mx, mBase - sh * (0.09 + Math.abs(Math.sin(mx * 12)) * 0.10));
    g.lineTo(cx + sw * 0.46, mBase); g.closePath(); g.fill();
    g.save();
    for (var mst = 0; mst < 3; mst++) {
      var mg2 = g.createRadialGradient(px0 + vw * (0.25 + mst * 0.26), top + sh * (0.62 + mst * 0.045), 1, px0 + vw * (0.25 + mst * 0.26), top + sh * (0.62 + mst * 0.045), sw * 0.28);
      mg2.addColorStop(0, 'rgba(246,237,216,0.42)');
      mg2.addColorStop(1, 'rgba(246,237,216,0)');
      g.fillStyle = mg2;
      g.beginPath(); g.ellipse(px0 + vw * (0.25 + mst * 0.26), top + sh * (0.62 + mst * 0.045), sw * 0.28, sh * 0.045, 0, 0, TAU); g.fill();
    }
    g.restore();

    /* 左上墨梅老枝（压在名字墨流之后） */
    g.save();
    g.strokeStyle = 'rgba(38,29,22,0.58)'; g.lineCap = 'round';
    var bx0 = px0 + vw * 0.02, by0 = top + sh * 0.34;
    g.lineWidth = 5.2;
    g.beginPath(); g.moveTo(bx0 - 8, by0 + sh * 0.10);
    g.bezierCurveTo(bx0 + vw * 0.08, by0 + sh * 0.04, bx0 + vw * 0.14, by0 - sh * 0.10, bx0 + vw * 0.24, by0 - sh * 0.15);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(bx0 + vw * 0.10, by0 + sh * 0.01);
    g.quadraticCurveTo(bx0 + vw * 0.13, by0 - sh * 0.10, bx0 + vw * 0.11, by0 - sh * 0.18); g.stroke();
    g.beginPath(); g.moveTo(bx0 + vw * 0.17, by0 - sh * 0.06);
    g.quadraticCurveTo(bx0 + vw * 0.22, by0 - sh * 0.05, bx0 + vw * 0.27, by0 - sh * 0.09); g.stroke();
    var brs = [[0.10, 0.01, 1], [0.13, -0.10, 0.9], [0.11, -0.18, 0.8], [0.21, -0.13, 0.85], [0.24, -0.15, 0.75], [0.27, -0.09, 0.7], [0.17, -0.06, 0.8], [0.06, 0.03, 0.75]];
    for (var pb = 0; pb < brs.length; pb++) {
      plumFlower(g, bx0 + vw * brs[pb][0], by0 + sh * brs[pb][1], (narrow ? 5.2 : 8.2) * brs[pb][2] * (0.85 + 0.15 * Math.sin(t * 1.6 + pb)), 0.72, pb % 2 ? '#9c2a21' : '#b23d2e');
    }
    g.restore();
    /* 纸边卷气阴影 */
    var peL = g.createLinearGradient(px0, 0, px0 + 46, 0);
    peL.addColorStop(0, 'rgba(54,32,12,0.28)'); peL.addColorStop(1, 'rgba(54,32,12,0)');
    g.fillStyle = peL; g.fillRect(px0, top, 46, sh);
    var peR = g.createLinearGradient(px1, 0, px1 - 46, 0);
    peR.addColorStop(0, 'rgba(54,32,12,0.28)'); peR.addColorStop(1, 'rgba(54,32,12,0)');
    g.fillStyle = peR; g.fillRect(px1 - 46, top, 46, sh);
    /* 候选名字：卷面墨字流 */
    var nA = 1 - seg(f, 0.72, 0.88);
    if (nA > 0.01) {
      for (var ni = 0; ni < S.nameItems.length; ni++) {
        var it = S.nameItems[ni];
        var flowX = px0 + mod(it.off * vw + (it.idx % 2 ? -1 : 1) * t * (narrow ? 42 : 70) + ni * 67, Math.max(1, vw));
        var ny = top + sh * (0.16 + (ni % 5) * 0.135) + Math.sin(t * 1.4 + it.phase) * 3;
        var fl = Math.cos(t * it.spd * 2.3 + it.phase);
        if (Math.abs(fl) < 0.14) continue;
        g.save(); g.translate(flowX, ny); g.scale(fl, 1);
        g.globalAlpha = nA * (0.24 + 0.26 * Math.abs(fl));
        g.font = '600 ' + (narrow ? 11 : it.size * 0.92).toFixed(1) + 'px ' + FONT;
        g.fillStyle = '#231b15'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(it.text, 0, 0);
        g.restore();
      }
    }
    /* 墨梅与蹄印 */
    var walkStart = 0.20, walkEnd = 0.60;
    var wp = seg(f, walkStart, walkEnd);
    var steps = 9;
    for (var st = 1; st <= steps; st++) {
      var sq = st / steps;
      if (sq > wp) break;
      var sx = px0 + vw * (0.08 + sq * 0.33);
      var sy = bot - sh * (0.10 + (st % 2) * 0.035);
      var recent = clamp((wp - sq) * steps, 0, 1);
      glow(g, sx, sy, narrow ? 13 : 20, [168, 46, 34], 0.12 * recent);
      plumFlower(g, sx, sy - 4, (narrow ? 6 : 10) * (0.55 + 0.45 * eo(clamp(recent * 1.5, 0, 1))), 0.78 * clamp(recent * 1.4, 0, 1), st % 2 ? '#a52f25' : '#b54b3a');
      /* 蹄印两瓣 */
      g.fillStyle = 'rgba(34,26,19,' + (0.45 * recent).toFixed(3) + ')';
      g.beginPath(); g.ellipse(sx - 4, sy + 13, 4.2, 2.4, -0.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(sx + 4, sy + 13, 4.2, 2.4, 0.5, 0, TAU); g.fill();
    }
    /* 小羊 */
    var sheepK = eo(seg(f, 0.14, 0.25));
    if (sheepK > 0) {
      var wx = px0 + vw * (0.08 + wp * 0.33);
      var wy = bot - sh * 0.17;
      var szPx = Math.min(sh * 0.42, narrow ? 104 : 148) * sheepK;
      var scale = szPx / 100;
      var walking = f > 0.20 && f < 0.60;
      var stopK = seg(f, 0.60, 0.69);
      var tilt = stopK * 0.26;
      inkSheep(g, wx, wy - (walking ? 0 : stopK * 4), scale, t, walking, tilt, f > 0.66);
      /* 停步哼气 */
      if (f > 0.68 && f < 0.78) {
        var pk = (f - 0.68) / 0.10;
        g.strokeStyle = 'rgba(35,27,20,' + (0.5 * (1 - pk)).toFixed(3) + ')'; g.lineWidth = 2; g.lineCap = 'round';
        var puffX = wx + szPx * 0.52 + pk * 22;
        g.beginPath(); g.arc(puffX, wy - szPx * 0.25, 4 + pk * 7, 0.2, 2.6); g.stroke();
        g.beginPath(); g.arc(puffX + 7, wy - szPx * 0.27, 3 + pk * 5, 0.4, 2.5); g.stroke();
      }
      /* 甩尾墨点 */
      if (f > 0.67 && f < 0.82) {
        var sk = (f - 0.67) / 0.15;
        for (var md = 0; md < 10; md++) {
          var ma = -2.55 + hash(md * 3.1) * 1.2;
          var mdist = (narrow ? 68 : 105) * eo(sk) * (0.35 + hash(md * 2.3) * 0.7);
          var mx2 = wx - szPx * 0.42 + Math.cos(ma) * mdist;
          var my2 = wy - szPx * 0.22 + Math.sin(ma) * mdist * 0.72 + sk * sk * 20;
          var mr = (2.2 + hash(md) * 3.6) * (1 - sk * 0.35);
          g.fillStyle = 'rgba(26,20,15,' + (0.78 * (1 - sk * 0.55)).toFixed(3) + ')';
          g.beginPath(); g.ellipse(mx2, my2, mr * 1.5, mr, ma, 0, TAU); g.fill();
        }
      }
    }
    /* 四字与朱印 */
    var titleK = seg(f, 0.60, 0.80);
    if (titleK > 0) {
      var fs = Math.min(sw * (narrow ? 0.105 : 0.088), narrow ? 42 : 84);
      var tx = px0 + vw * 0.72, ty = top + sh * 0.30;
      var txt = '洋洋得意';
      g.save();
      g.font = '800 ' + fs.toFixed(1) + 'px ' + FONT;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#1b1410';
      g.shadowColor = 'rgba(30,20,12,0.25)'; g.shadowBlur = 2;
      var totalW = 0, widths = [], chs = Array.from ? Array.from(txt) : txt.split('');
      for (var ci = 0; ci < chs.length; ci++) { var cw = g.measureText(chs[ci]).width; widths.push(cw); totalW += cw + fs * 0.15; }
      var curX = tx - totalW / 2 + fs * 0.05;
      for (var c2 = 0; c2 < chs.length; c2++) {
        var ca = clamp(titleK * 4.6 - c2, 0, 1);
        if (ca > 0.01) {
          g.globalAlpha = eo(ca);
          g.fillText(chs[c2], curX + widths[c2] / 2, ty + (1 - eo(ca)) * 12);
        }
        curX += widths[c2] + fs * 0.15;
      }
      g.restore();
      /* 飞白笔势 */
      var ul = eo(titleK);
      g.save(); g.strokeStyle = 'rgba(28,21,15,' + (0.62 * ul).toFixed(3) + ')';
      g.lineWidth = Math.max(2, fs * 0.045); g.lineCap = 'round';
      g.beginPath(); g.moveTo(tx - totalW * 0.46, ty + fs * 0.68);
      g.quadraticCurveTo(tx, ty + fs * 0.78, tx + totalW * 0.46, ty + fs * 0.64); g.stroke();
      g.restore();
      /* 朱印 */
      var sealK = eback(seg(f, 0.76, 0.83));
      if (sealK > 0) {
        var ss = Math.max(24, fs * 0.62);
        var sx2 = tx + totalW * 0.38, sy2 = ty + fs * 0.92;
        g.save(); g.translate(sx2, sy2); g.rotate(0.07); g.scale(sealK, sealK);
        g.globalAlpha = 0.92;
        g.fillStyle = '#b22a20'; rr(g, -ss / 2, -ss / 2, ss, ss, 4); g.fill();
        g.strokeStyle = 'rgba(255,224,186,0.55)'; g.lineWidth = 1.4; rr(g, -ss / 2 + 3, -ss / 2 + 3, ss - 6, ss - 6, 2); g.stroke();
        g.fillStyle = '#ffe8c8'; g.font = '700 ' + (ss * 0.34).toFixed(1) + 'px ' + FONT;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('羊', 0, -ss * 0.16); g.fillText('年', 0, ss * 0.22);
        g.restore();
      }
    }
    g.restore(); /* clip end */

    /* 左右木轴 */
    var rollerW = narrow ? 10 : 16, rollerH = sh * 1.07;
    for (var side = 0; side < 2; side++) {
      var rx3 = side === 0 ? px0 : px1;
      var rg2 = g.createLinearGradient(rx3 - rollerW, 0, rx3 + rollerW, 0);
      rg2.addColorStop(0, '#3c2411'); rg2.addColorStop(0.45, '#8a5a2c'); rg2.addColorStop(1, '#2c190b');
      g.fillStyle = rg2;
      rr(g, rx3 - rollerW / 2, py - rollerH / 2, rollerW, rollerH, rollerW / 2); g.fill();
      g.fillStyle = '#c99a4c';
      rr(g, rx3 - rollerW * 0.8, py - rollerH / 2 - (narrow ? 5 : 8), rollerW * 1.6, narrow ? 10 : 16, 4); g.fill();
      rr(g, rx3 - rollerW * 0.8, py + rollerH / 2 - (narrow ? 5 : 8), rollerW * 1.6, narrow ? 10 : 16, 4); g.fill();
      g.fillStyle = 'rgba(255,232,180,0.35)';
      g.fillRect(rx3 - 2, py - rollerH / 2 + 8, 2, rollerH - 16);
    }
    /* 收卷闪光 */
    var endK = seg(f, 0.88, 1);
    if (endK > 0) glow(g, cx, py, Math.max(W, H) * 0.34 * (0.6 + endK), [255, 226, 170], 0.24 * endK);
    vignette(g, W, H, 0.35);
  }

  /* ================= 12. 扬帆起航 · 青蓝海浪 ================= */
  function drawSail(g, S, t, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, f = t / dur, cx = W / 2;
    var hor = H * (narrow ? 0.54 : 0.57);
    /* 天空 */
    var sky = g.createLinearGradient(0, 0, 0, hor);
    sky.addColorStop(0, '#06192c'); sky.addColorStop(0.55, '#175175'); sky.addColorStop(0.86, '#3f8298'); sky.addColorStop(1, '#e0b07c');
    g.fillStyle = sky; g.fillRect(0, 0, W, hor + 2);
    stars(g, W, hor * 0.8, t, 26, 0.4 * (1 - seg(f, 0.25, 0.55)), 41);
    /* 红日 */
    var rise = eio(seg(f, 0.04, 0.46));
    var sunX = W * (narrow ? 0.67 : 0.73);
    var sunR = narrow ? 30 : 46;
    var sunY = hor - rise * H * (narrow ? 0.085 : 0.115) + H * 0.03;
    glow(g, sunX, hor, Math.max(W, H) * (0.34 + 0.1 * rise), [255, 196, 120], 0.28 + 0.14 * rise);
    glow(g, sunX, sunY, sunR * 3.6, [255, 206, 130], 0.42);
    var sg = g.createRadialGradient(sunX, sunY - sunR * 0.2, 1, sunX, sunY, sunR);
    sg.addColorStop(0, '#fff6d6'); sg.addColorStop(0.55, '#ffd184'); sg.addColorStop(1, '#f08a44');
    g.fillStyle = sg; g.beginPath(); g.arc(sunX, sunY, sunR, 0, TAU); g.fill();
    /* 淡云 */
    g.save();
    for (var cl = 0; cl < 5; cl++) {
      var clx = mod(W * hash(cl * 3.1 + 1) + t * (5 + cl * 2), W + 260) - 130;
      var cly = hor * (0.26 + cl * 0.11);
      g.fillStyle = 'rgba(244,214,178,' + (0.07 + cl * 0.012).toFixed(3) + ')';
      g.beginPath(); g.ellipse(clx, cly, 100 + cl * 28, 12 + cl * 2, 0, 0, TAU); g.fill();
    }
    g.restore();
    /* 海 */
    var sea = g.createLinearGradient(0, hor, 0, H);
    sea.addColorStop(0, '#1a6484'); sea.addColorStop(0.42, '#0d4262'); sea.addColorStop(1, '#051a2c');
    g.fillStyle = sea; g.fillRect(0, hor, W, H - hor);
    /* 日光金鳞 */
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var gl = 0; gl < 30; gl++) {
      var gy2 = hor + 4 + gl / 30 * (H - hor) * 0.72;
      var spread = (narrow ? 44 : 76) + gl * (narrow ? 2.6 : 4.2);
      var glx = sunX + Math.sin(t * 1.2 + gl * 1.7) * spread;
      var glw = (narrow ? 16 : 28) + (gl % 5) * (narrow ? 5 : 8) + Math.sin(t * 2.2 + gl) * 8;
      g.fillStyle = 'rgba(255,220,150,' + (0.22 + 0.25 * Math.abs(Math.sin(t * 1.6 + gl * 0.7))).toFixed(3) + ')';
      g.fillRect(glx - glw / 2, gy2, glw, 2.2);
    }
    g.restore();
    /* 远山 */
    g.fillStyle = 'rgba(10,34,52,0.72)';
    g.beginPath(); g.moveTo(0, hor);
    for (var m = 0; m <= 12; m++) g.lineTo(W * m / 12, hor - (m < 4 ? 10 + Math.sin(m * 1.7) * 12 : Math.max(0, 12 - (m - 4) * 3)));
    g.lineTo(W, hor); g.closePath(); g.fill();

    /* 中景海浪 */
    function waveLayer(yBase, amp, speed, freq, fill, foamA, lw) {
      g.beginPath(); g.moveTo(0, H);
      for (var wx = 0; wx <= W; wx += 14) {
        var wy = yBase + Math.sin(wx * freq + t * speed) * amp + Math.sin(wx * freq * 0.47 - t * speed * 0.6) * amp * 0.5;
        g.lineTo(wx, wy);
      }
      g.lineTo(W, H); g.closePath(); g.fillStyle = fill; g.fill();
      g.save(); g.strokeStyle = 'rgba(218,242,250,' + foamA.toFixed(3) + ')'; g.lineWidth = lw || 1.5;
      g.beginPath();
      for (var fx = 0; fx <= W; fx += 14) {
        var fy = yBase + Math.sin(fx * freq + t * speed) * amp + Math.sin(fx * freq * 0.47 - t * speed * 0.6) * amp * 0.5;
        if (fx === 0) g.moveTo(fx, fy); else g.lineTo(fx, fy);
      }
      g.stroke(); g.restore();
    }
    waveLayer(hor + H * 0.035, narrow ? 4 : 6, 1.9, 0.013, '#0f4c6b', 0.24, 1.2);
    waveLayer(hor + H * 0.09, narrow ? 7 : 10, 1.5, 0.009, '#0b3c57', 0.30, 1.6);

    /* 帆船 */
    var sailK = eo(seg(f, 0.08, 0.38));
    var bx = lerp(W * (narrow ? 0.10 : 0.16), W * (narrow ? 0.42 : 0.47), eio(seg(f, 0.08, 0.86)));
    var by = hor + H * (narrow ? 0.115 : 0.105) + Math.sin(t * 2.5) * H * 0.010;
    var bs = narrow ? 0.80 : Math.min(1.20, W / 1040);
    var rot = Math.sin(t * 1.6) * 0.035 + eio(seg(f, 0.62, 0.82)) * 0.055;
    var wind = 0.62 + 0.38 * eio(seg(f, 0.12, 0.35)) + 0.10 * Math.sin(t * 3.1);
    drawSailBoat(g, bx, by, bs, rot, t, wind, sailK);
    /* 船首浪花与尾迹 */
    var bowX = bx + Math.cos(rot) * 128 * bs, bowY = by + Math.sin(rot) * 128 * bs + 8;
    for (var wf = 0; wf < 14; wf++) {
      var wa = hash(wf * 3.1 + 2) * TAU;
      var wr = (narrow ? 20 : 38) * (0.5 + hash(wf) * 0.8) * (0.7 + 0.3 * Math.sin(t * 4 + wf));
      var wpx = bowX + Math.cos(wa) * wr + Math.sin(t * 3 + wf) * 6;
      var wpy = bowY + Math.sin(wa) * wr * 0.42 - Math.abs(Math.sin(t * 4.6 + wf)) * (narrow ? 12 : 22);
      g.fillStyle = 'rgba(230,247,252,' + (0.35 + hash(wf) * 0.45).toFixed(3) + ')';
      g.beginPath(); g.arc(wpx, wpy, 1.4 + hash(wf * 2.2) * 2.8, 0, TAU); g.fill();
    }
    /* 尾迹 V 形 */
    g.save(); g.strokeStyle = 'rgba(220,244,252,0.28)'; g.lineWidth = narrow ? 2 : 3; g.lineCap = 'round';
    for (var wk = 0; wk < 2; wk++) {
      g.beginPath();
      g.moveTo(bx - 110 * bs, by + 12);
      g.quadraticCurveTo(bx - 190 * bs, by + 18 + wk * 14, bx - 300 * bs, by + 12 + wk * 30);
      g.stroke();
    }
    g.restore();

    /* 前景大浪 */
    waveLayer(H * (narrow ? 0.80 : 0.82), narrow ? 13 : 19, -1.25, 0.0065, 'rgba(5,30,48,0.96)', 0.34, 2.4);
    waveLayer(H * (narrow ? 0.885 : 0.89), narrow ? 10 : 15, 0.95, 0.005, 'rgba(4,21,35,0.98)', 0.22, 2);
    /* 海鸥 */
    g.save(); g.strokeStyle = 'rgba(238,246,250,0.68)'; g.lineWidth = 1.7; g.lineCap = 'round';
    for (var bd = 0; bd < 5; bd++) {
      var bdx = mod(W * (0.18 + hash(bd * 3.7) * 0.6) + t * (14 + bd * 5), W + 60) - 30;
      var bdy = hor * (0.20 + hash(bd * 5.1) * 0.34) + Math.sin(t * 1.1 + bd) * 8;
      var wing = 6 + Math.sin(t * 7 + bd * 1.7) * 4;
      g.beginPath(); g.moveTo(bdx - 9, bdy - wing); g.quadraticCurveTo(bdx - 3, bdy - 1, bdx, bdy);
      g.quadraticCurveTo(bdx + 3, bdy - 1, bdx + 9, bdy - wing); g.stroke();
    }
    g.restore();
    /* 风线 */
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var wl = 0; wl < 4; wl++) {
      var wly = hor * (0.14 + wl * 0.1);
      var wlx = mod(W * hash(wl * 3.9) + t * (90 + wl * 25), W + 320) - 160;
      g.strokeStyle = 'rgba(214,240,250,0.12)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(wlx, wly);
      g.quadraticCurveTo(wlx + 80, wly - 12, wlx + 170, wly + 3); g.stroke();
    }
    g.restore();

    /* 候选名字：海面浮灯名签 */
    var nA = (1 - seg(f, 0.78, 0.90));
    if (nA > 0.01) {
      var vis = Math.min(S.nameItems.length, narrow ? 5 : 8);
      for (var ni = 0; ni < vis; ni++) {
        var it = S.nameItems[ni];
        var lx = W * (0.08 + (ni + 0.5) / vis * 0.84) + Math.sin(t * 0.9 + it.phase) * 8;
        var ly = hor + (ni % 2 ? 22 : 34) + Math.sin(t * 2.2 + it.phase) * 4;
        var fl = Math.cos(t * it.spd * 2 + it.phase);
        if (Math.abs(fl) < 0.2) continue;
        glow(g, lx, ly, narrow ? 20 : 28, [255, 196, 112], 0.24 * nA);
        nameLabel(g, it.text, lx, ly, narrow ? 9 : 11.5, '#ffe6b8', nA * 0.82, Math.sin(t * 1.3 + it.phase) * 0.06, 'rgba(74,34,12,0.82)', 7);
        g.strokeStyle = 'rgba(255,210,130,0.4)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(lx - 8, ly + 9); g.lineTo(lx, ly + 15); g.lineTo(lx + 8, ly + 9); g.stroke();
      }
    }

    /* 落锚 */
    var anchorK = seg(f, 0.78, 0.96);
    if (anchorK > 0) {
      var ax = bowX + 4, ay = by + 6 + eo(anchorK) * H * 0.16;
      g.save(); g.globalAlpha = 0.9;
      g.strokeStyle = '#d8b064'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ax, ay - 22); g.lineTo(ax, ay + 8); g.stroke();
      g.beginPath(); g.arc(ax, ay - 25, 4.2, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(ax - 12, ay - 2); g.lineTo(ax + 12, ay - 2); g.stroke();
      g.beginPath(); g.moveTo(ax - 13, ay + 4); g.quadraticCurveTo(ax, ay + 20, ax + 13, ay + 4); g.stroke();
      if (anchorK > 0.7) {
        var spk = (anchorK - 0.7) / 0.3;
        glow(g, ax, by + H * 0.12, (narrow ? 46 : 76) * spk, [196, 232, 242], 0.34 * (1 - spk * 0.5));
        ringStroke(g, ax, by + H * 0.12, (narrow ? 30 : 54) * eo(spk), [210, 240, 250], (1 - spk) * 0.7, 2.2);
      }
      g.restore();
    }
    var endK = seg(f, 0.9, 1);
    if (endK > 0) glow(g, bx, by - 30, Math.max(W, H) * 0.4, [255, 222, 160], 0.22 * endK);
    vignette(g, W, H, 0.32);
  }

  function drawSailBoat(g, bx, by, bs, rot, t, wind, alpha) {
    g.save();
    g.translate(bx, by); g.rotate(rot); g.scale(bs, bs);
    g.globalAlpha = clamp(alpha, 0, 1);
    /* 桅杆与横桁 */
    g.strokeStyle = '#5d3d22'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(24, -12); g.lineTo(24, -222); g.stroke();
    g.strokeStyle = 'rgba(255,216,160,0.34)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(25, -16); g.lineTo(25, -218); g.stroke();
    /* 前帆（先画，避免盖住主帆文字） */
    var bulge = 12 + 10 * wind + Math.sin(t * 5.2) * 4;
    g.fillStyle = 'rgba(246,231,204,0.92)';
    g.beginPath(); g.moveTo(20, -196);
    g.quadraticCurveTo(74 + bulge * 0.5, -140, 116 + bulge * 0.3, -24);
    g.quadraticCurveTo(72, -28, 20, -34);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(76,48,24,0.68)'; g.lineWidth = 1.6; g.stroke();
    /* 主帆 */
    var sailG = g.createLinearGradient(20, -200, 120, -30);
    sailG.addColorStop(0, '#fff6df'); sailG.addColorStop(0.55, '#eedcbc'); sailG.addColorStop(1, '#c9ad82');
    g.fillStyle = sailG;
    g.beginPath();
    g.moveTo(27, -212);
    g.quadraticCurveTo(82 + bulge, -178, 118 + bulge * 0.55, -152);
    g.quadraticCurveTo(108 + bulge * 0.35, -88, 117 + bulge * 0.30, -30);
    g.quadraticCurveTo(70, -24, 27, -28);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(76,48,24,0.76)'; g.lineWidth = 2; g.stroke();
    /* 帆布褶皱 */
    g.strokeStyle = 'rgba(96,66,38,0.22)'; g.lineWidth = 1.3;
    for (var sf = 1; sf <= 3; sf++) {
      g.beginPath(); g.moveTo(27, -28 - sf * 44);
      g.quadraticCurveTo(70 + bulge * 0.4, -26 - sf * 44 + 4 * Math.sin(t * 4 + sf), 113 + bulge * 0.35, -30 - sf * 42);
      g.stroke();
    }
    /* 帆上 2027 + 四字 */
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(116,42,26,0.84)';
    g.font = '800 22px Georgia,serif';
    g.fillText('2027', 73, -186);
    g.fillStyle = '#3c2616';
    g.font = '800 28px ' + FONT;
    g.fillText('扬', 54, -142); g.fillText('帆', 94, -142);
    g.fillText('起', 52, -108); g.fillText('航', 90, -108);
    g.strokeStyle = 'rgba(160,44,30,0.68)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(42, -124); g.lineTo(105, -124); g.stroke();
    /* 缆绳 */
    g.strokeStyle = 'rgba(56,36,20,0.7)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(24, -218); g.lineTo(-112, -4); g.stroke();
    g.beginPath(); g.moveTo(24, -218); g.lineTo(118, -16); g.stroke();
    g.beginPath(); g.moveTo(24, -206); g.lineTo(-68, -6); g.stroke();
    /* 顶旗 */
    var flut = Math.sin(t * 8) * 9;
    g.fillStyle = '#bf3224';
    g.beginPath(); g.moveTo(24, -220);
    g.quadraticCurveTo(-12, -228 + flut, -36, -214 + flut * 0.8);
    g.quadraticCurveTo(-4, -206 - flut * 0.4, 24, -206);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,220,168,0.6)'; g.lineWidth = 1.2; g.stroke();
    /* 船身 */
    var hg = g.createLinearGradient(0, -24, 0, 36);
    hg.addColorStop(0, '#a66b39'); hg.addColorStop(0.45, '#6f4221'); hg.addColorStop(1, '#39200f');
    g.fillStyle = hg;
    g.beginPath();
    g.moveTo(-128, 2);
    g.quadraticCurveTo(-116, 24, -84, 30);
    g.lineTo(86, 30);
    g.quadraticCurveTo(122, 24, 140, -16);
    g.quadraticCurveTo(90, -2, 20, -2);
    g.lineTo(-128, 2);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,220,166,0.55)'; g.lineWidth = 2; g.stroke();
    /* 木板缝与铆钉 */
    g.strokeStyle = 'rgba(32,16,7,0.5)'; g.lineWidth = 1.3;
    for (var pl = 1; pl <= 3; pl++) {
      g.beginPath(); g.moveTo(-110 + pl * 8, 4 + pl * 7);
      g.quadraticCurveTo(10, 3 + pl * 8, 118 - pl * 16, -6 + pl * 6); g.stroke();
    }
    for (var rv = 0; rv < 6; rv++) {
      g.fillStyle = 'rgba(232,196,136,0.55)';
      g.beginPath(); g.arc(-100 + rv * 36, 10 + (rv === 2 || rv === 3 ? 5 : 0), 2, 0, TAU); g.fill();
    }
    /* 羊角船首 */
    g.strokeStyle = '#e2b25e'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.arc(128, -18, 18, 2.1, 6.4); g.stroke();
    g.strokeStyle = 'rgba(255,244,206,0.72)'; g.lineWidth = 1.8;
    g.beginPath(); g.arc(128, -18, 18, 2.4, 5.8); g.stroke();
    g.beginPath(); g.arc(128, -18, 9, 1.1, 5.4); g.stroke();
    g.restore();
  }

  /* ================= 13. 亡羊补牢 · 雪夜金线 ================= */
  function snowSheep(g, x, y, s, flip, alpha, t, walking, hop) {
    if (s <= 0.5 || alpha <= 0.01) return;
    g.save();
    g.translate(x, y - (hop || 0)); g.scale(flip ? -s : s, s); g.globalAlpha = clamp(alpha, 0, 1);
    var ph = t * 8.5;
    /* 腿 */
    g.strokeStyle = '#222c38'; g.lineWidth = 4.2; g.lineCap = 'round';
    var lw = walking ? Math.sin(ph) * 5 : 0;
    g.beginPath(); g.moveTo(-16, 14); g.lineTo(-18 + lw, 30); g.stroke();
    g.beginPath(); g.moveTo(-6, 15); g.lineTo(-6 - lw, 30); g.stroke();
    g.beginPath(); g.moveTo(11, 15); g.lineTo(11 + lw, 30); g.stroke();
    g.beginPath(); g.moveTo(20, 13); g.lineTo(22 - lw, 29); g.stroke();
    /* 羊毛团 */
    g.fillStyle = '#edf3f8';
    var wools = [[-20, -4, 15], [-6, -10, 17], [10, -8, 16], [21, -1, 13], [-10, 6, 14], [8, 7, 14], [-24, 6, 10]];
    for (var i = 0; i < wools.length; i++) {
      g.beginPath(); g.arc(wools[i][0] + Math.sin(t * 2 + i) * 0.8, wools[i][1], wools[i][2], 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(180,206,228,0.32)';
    g.beginPath(); g.arc(-12, 8, 16, 0.3, 2.5); g.fill();
    /* 头 */
    g.fillStyle = '#26313e';
    g.beginPath(); g.ellipse(30, -6, 13, 10, -0.18, 0, TAU); g.fill();
    /* 耳与卷角 */
    g.fillStyle = '#26313e'; g.beginPath(); g.ellipse(23, -15, 8, 3.6, -0.6, 0, TAU); g.fill();
    g.strokeStyle = '#d8b46a'; g.lineWidth = 3.2; g.lineCap = 'round';
    g.beginPath(); g.arc(29, -19, 9, 0.9, 5.8); g.stroke();
    /* 眼 */
    g.fillStyle = '#ffe9bd'; g.beginPath(); g.arc(35, -8, 1.8, 0, TAU); g.fill();
    /* 铃铛 */
    g.fillStyle = '#e8b85c'; g.beginPath(); g.arc(23, 3, 3, 0, TAU); g.fill();
    g.restore();
  }

  function drawFence(g, S, t, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, f = t / dur, cx = W / 2;
    var groundY = H * (narrow ? 0.70 : 0.70);
    /* 夜空与雪原 */
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#07111f'); bg.addColorStop(0.5, '#162b44'); bg.addColorStop(1, '#294461');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    stars(g, W, H * 0.55, t, 34, 0.55, 53);
    /* 月 */
    var moonX = W * 0.18, moonY = H * 0.19, moonR = narrow ? 22 : 32;
    glow(g, moonX, moonY, moonR * 4.2, [188, 214, 246], 0.26);
    g.fillStyle = '#e8f1fb'; g.beginPath(); g.arc(moonX, moonY, moonR, 0, TAU); g.fill();
    g.fillStyle = 'rgba(180,204,232,0.35)'; g.beginPath(); g.arc(moonX - 8, moonY - 5, 6, 0, TAU); g.fill();
    g.beginPath(); g.arc(moonX + 9, moonY + 7, 4, 0, TAU); g.fill();
    /* 远山松林 */
    g.fillStyle = 'rgba(9,21,36,0.78)';
    g.beginPath(); g.moveTo(0, groundY);
    for (var m = 0; m <= 14; m++) g.lineTo(W * m / 14, groundY - H * (0.06 + hash(m * 2.7) * 0.08));
    g.lineTo(W, groundY); g.closePath(); g.fill();
    for (var tr = 0; tr < 12; tr++) {
      var tx = W * (0.03 + tr / 11 * 0.94);
      var th = H * (0.04 + hash(tr * 4.3) * 0.05);
      g.fillStyle = 'rgba(7,15,26,0.9)';
      g.beginPath(); g.moveTo(tx, groundY - th); g.lineTo(tx + th * 0.30, groundY); g.lineTo(tx - th * 0.30, groundY); g.closePath(); g.fill();
    }
    /* 雪地 */
    var sg = g.createLinearGradient(0, groundY, 0, H);
    sg.addColorStop(0, '#dae8f5'); sg.addColorStop(0.35, '#9db7d0'); sg.addColorStop(1, '#42617f');
    g.fillStyle = sg;
    g.beginPath(); g.moveTo(0, groundY + 14);
    for (var sx = 0; sx <= W; sx += 30) g.lineTo(sx, groundY + Math.sin(sx * 0.006) * 8);
    g.lineTo(W, groundY + 8);
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    /* 雪地纹理 */
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.3;
    for (var sr = 0; sr < 9; sr++) {
      var sry = groundY + 50 + sr * (H - groundY) * 0.085;
      g.beginPath(); g.moveTo(W * (0.04 + (sr % 3) * 0.06), sry);
      g.quadraticCurveTo(W * 0.4, sry - 8, W * 0.92, sry + 4); g.stroke();
    }

    /* 栅栏参数 */
    var fenceTop = H * (narrow ? 0.49 : 0.50);
    var fenceBase = groundY + 6;
    var fx0 = W * (narrow ? 0.10 : 0.14), fx1 = W * (narrow ? 0.90 : 0.86);
    var gapX = W * (narrow ? 0.56 : 0.58);
    var rep = seg(f, 0.28, 0.80);
    var repE = eio(rep);
    var gapW = (narrow ? 62 : 108) * (1 - repE * 0.78);
    var gapL = gapX - gapW / 2, gapR = gapX + gapW / 2;
    /* 羊圈暖光 */
    var warmK = eo(seg(f, 0.70, 0.86));
    if (warmK > 0) {
      glow(g, W * 0.20, fenceBase - 30, narrow ? 130 : 240, [255, 196, 120], 0.34 * warmK);
      g.save(); g.globalAlpha = warmK;
      g.fillStyle = 'rgba(255,204,134,0.18)';
      g.beginPath(); g.moveTo(W * 0.08, fenceBase); g.lineTo(W * 0.10, H * 0.44); g.lineTo(W * 0.20, H * 0.40); g.lineTo(W * 0.22, fenceBase); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,220,164,0.45)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = 'rgba(255,204,120,0.72)'; rr(g, W * 0.125, H * 0.49, narrow ? 18 : 28, narrow ? 22 : 30, 3); g.fill();
      g.restore();
    }

    /* 横梁（左右两段） */
    function drawRail(y, xa, xb) {
      g.strokeStyle = '#4d3220'; g.lineWidth = narrow ? 9 : 12; g.lineCap = 'round';
      g.beginPath(); g.moveTo(xa, y); g.lineTo(xb, y); g.stroke();
      g.strokeStyle = 'rgba(214,170,114,0.35)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(xa, y - 3); g.lineTo(xb, y - 3); g.stroke();
      g.strokeStyle = 'rgba(24,14,8,0.45)'; g.lineWidth = 1.2;
      for (var s = 0; s < 4; s++) {
        var lx = lerp(xa, xb, hash(s * 3.1 + y) * 0.8 + 0.1);
        g.beginPath(); g.moveTo(lx, y - 4); g.lineTo(lx + 24, y + 3); g.stroke();
      }
    }
    drawRail(fenceTop + 20, fx0, gapL - 6);
    drawRail(fenceTop + 68, fx0, gapL - 4);
    drawRail(fenceTop + 20, gapR + 6, fx1);
    drawRail(fenceTop + 68, gapR + 4, fx1);

    /* 木桩（跳过缺口位置） */
    var postCount = narrow ? 6 : 9;
    for (var pi = 0; pi < postCount; pi++) {
      var px = lerp(fx0, fx1, pi / (postCount - 1));
      if (px > gapL - 14 && px < gapR + 14) continue;
      var ptop = fenceTop - (narrow ? 6 : 12) + (hash(pi * 3.1) - 0.5) * 14;
      var pw = narrow ? 12 : 17;
      var tilt = (hash(pi * 5.3) - 0.5) * 0.05;
      g.save(); g.translate(px, fenceBase); g.rotate(tilt);
      var wg = g.createLinearGradient(-pw / 2, 0, pw / 2, 0);
      wg.addColorStop(0, '#3b2414'); wg.addColorStop(0.45, '#76502c'); wg.addColorStop(1, '#35200f');
      g.fillStyle = wg;
      rr(g, -pw / 2, ptop - fenceBase, pw, fenceBase - ptop + 4, 4); g.fill();
      g.strokeStyle = 'rgba(226,190,130,0.28)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-pw / 2 + 2, ptop - fenceBase + 8); g.lineTo(-pw / 2 + 2, 0); g.stroke();
      g.strokeStyle = 'rgba(20,12,7,0.42)'; g.lineWidth = 1;
      for (var gr = 0; gr < 3; gr++) {
        g.beginPath(); g.moveTo(-pw * 0.3, ptop - fenceBase + 26 + gr * 36);
        g.quadraticCurveTo(0, ptop - fenceBase + 31 + gr * 36, pw * 0.3, ptop - fenceBase + 25 + gr * 36); g.stroke();
      }
      /* 节疤 */
      g.fillStyle = 'rgba(38,22,11,0.7)';
      g.beginPath(); g.ellipse(0, (ptop - fenceBase) * 0.42, 3, 5, 0.3, 0, TAU); g.fill();
      /* 雪帽 */
      g.fillStyle = '#edf5fd';
      g.beginPath(); g.ellipse(0, ptop - fenceBase, pw * 0.62, 5.5, 0, 0, TAU); g.fill();
      /* 钉头 */
      g.fillStyle = 'rgba(210,182,132,0.65)';
      g.beginPath(); g.arc(0, fenceTop + 20 - fenceBase, 2.4, 0, TAU); g.fill();
      g.beginPath(); g.arc(0, fenceTop + 68 - fenceBase, 2.4, 0, TAU); g.fill();
      g.restore();
    }
    /* 缺口两端断桩与木刺 */
    for (var side = 0; side < 2; side++) {
      var edgeX = side ? gapR + 8 : gapL - 8;
      var shd = side ? -1 : 1;
      g.save();
      g.strokeStyle = '#5a3b22'; g.lineWidth = narrow ? 8 : 12; g.lineCap = 'round';
      g.beginPath(); g.moveTo(edgeX, fenceBase); g.lineTo(edgeX + shd * 2, fenceTop + 10); g.stroke();
      g.strokeStyle = 'rgba(230,194,134,0.32)'; g.lineWidth = 1.5; g.stroke();
      var splK = 1 - repE * 0.85;
      if (splK > 0.08) {
        g.strokeStyle = 'rgba(164,116,64,' + splK.toFixed(3) + ')'; g.lineWidth = narrow ? 2.4 : 3.2;
        for (var sp = 0; sp < 4; sp++) {
          var sy2 = fenceTop + 18 + sp * 18;
          g.beginPath(); g.moveTo(edgeX, sy2);
          g.lineTo(edgeX + shd * (narrow ? 11 : 17) * (1 + hash(sp + side * 7) * 0.6), sy2 + (hash(sp * 3.1) - 0.5) * 16);
          g.stroke();
        }
      }
      /* 断梁端 */
      g.fillStyle = '#5b3b20';
      g.fillRect(edgeX - (side ? 0 : 8), fenceTop + 18, 8, narrow ? 12 : 15);
      g.restore();
    }
    /* 散落木屑 */
    for (var chp = 0; chp < 12; chp++) {
      var chx = gapX + (hash(chp * 3.1) - 0.5) * (narrow ? 120 : 200);
      var chy = fenceBase + 12 + hash(chp * 4.7) * (narrow ? 24 : 42);
      g.save(); g.translate(chx, chy); g.rotate(hash(chp * 5.3) * 3);
      g.fillStyle = 'rgba(52,32,17,' + (0.55 + 0.3 * hash(chp)).toFixed(3) + ')';
      g.fillRect(-4, -1.5, 8 + hash(chp) * 7, 3); g.restore();
    }

    /* 金线缝合 */
    var stitchCount = narrow ? 5 : 7;
    var stitchDone = rep * stitchCount;
    var stitchSpanL = gapL + 4, stitchSpanR = gapR - 4;
    function stitchPoint(j, top) {
      var ratio = (j + 0.5) / stitchCount;
      var x = lerp(stitchSpanL, stitchSpanR, ratio);
      var y = lerp(fenceTop + 12, fenceTop + 78, top ? 0.08 : 0.92);
      return { x: x, y: y };
    }
    /* 已缝好的金线（上下交替的交叉针脚） */
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (var sj = 0; sj < stitchCount; sj++) {
      if (sj >= stitchDone) break;
      var pr = clamp((stitchDone - sj), 0, 1);
      var top0 = sj % 2 === 0;
      var a0 = stitchPoint(sj, top0), b0 = stitchPoint(sj, !top0);
      var endX = lerp(a0.x, b0.x, pr), endY = lerp(a0.y, b0.y, pr);
      g.strokeStyle = 'rgba(255,212,128,0.86)'; g.lineWidth = narrow ? 2.2 : 2.8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(endX, endY); g.stroke();
      g.strokeStyle = 'rgba(255,248,218,0.9)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(a0.x, a0.y); g.lineTo(endX, endY); g.stroke();
      /* 针脚亮点 */
      glow(g, a0.x, a0.y, narrow ? 8 : 12, [255, 224, 150], 0.34);
      if (pr >= 1) glow(g, b0.x, b0.y, narrow ? 12 : 18, [255, 228, 158], 0.44);
    }
    /* 金针与线尾 */
    if (rep > 0 && rep < 1) {
      var curSlot = Math.floor(stitchDone) % stitchCount;
      var curFrac = stitchDone - Math.floor(stitchDone);
      var fromTop = curSlot % 2 === 0;
      var nFrom = stitchPoint(curSlot, fromTop), nTo = stitchPoint(curSlot, !fromTop);
      var nx = lerp(nFrom.x, nTo.x, eo(curFrac)), ny = lerp(nFrom.y, nTo.y, eo(curFrac));
      var nang = Math.atan2(nTo.y - nFrom.y, nTo.x - nFrom.x);
      /* 线尾从上一针连到针眼 */
      var prev = curSlot > 0 ? stitchPoint(curSlot - 1, curSlot % 2 === 0) : { x: gapL - 18, y: fenceTop + 12 };
      g.strokeStyle = 'rgba(255,214,132,0.75)'; g.lineWidth = narrow ? 1.8 : 2.2;
      g.beginPath(); g.moveTo(prev.x, prev.y);
      g.quadraticCurveTo((prev.x + nx) / 2, (prev.y + ny) / 2 - 26, nx, ny); g.stroke();
      /* 针体 */
      g.save(); g.translate(nx, ny); g.rotate(nang);
      glow(g, 0, 0, narrow ? 16 : 24, [255, 232, 170], 0.5);
      g.strokeStyle = '#fff1c2'; g.lineWidth = narrow ? 2.6 : 3.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-18, 0); g.lineTo(15, 0); g.stroke();
      g.strokeStyle = 'rgba(170,126,58,0.9)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-18, 0); g.lineTo(15, 0); g.stroke();
      g.strokeStyle = '#fff5d6'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(-18, 0, 5, 0, TAU); g.stroke();
      g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(16, 0, 2.2, 0, TAU); g.fill();
      g.restore();
    }
    g.restore();
    /* 最后一针结扣 */
    if (rep >= 0.98) {
      var kb = eback(seg(rep, 0.98, 1));
      var kx = gapX, ky = fenceTop + 44;
      glow(g, kx, ky, narrow ? 34 : 58, [255, 216, 140], 0.42 * warmK);
      g.save(); g.translate(kx, ky); g.scale(kb, kb);
      g.strokeStyle = '#ffd98e'; g.lineWidth = 2.6; g.lineCap = 'round';
      g.beginPath(); g.ellipse(-7, 0, 7, 5, -0.5, 0, TAU); g.stroke();
      g.beginPath(); g.ellipse(7, 0, 7, 5, 0.5, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(-14, 3); g.quadraticCurveTo(-18, 16, -12, 24); g.stroke();
      g.beginPath(); g.moveTo(14, 3); g.quadraticCurveTo(18, 16, 12, 24); g.stroke();
      g.restore();
    }

    /* 小羊：先溜出，缝补时回头，缝好跑回栏 */
    var sheepN = narrow ? 2 : 3;
    for (var sh = 0; sh < sheepN; sh++) {
      var outK = eio(seg(f, 0.07 + sh * 0.035, 0.24 + sh * 0.035));
      var backK = eio(seg(f, 0.65 + sh * 0.03, 0.87 + sh * 0.03));
      var startX = gapX - 46 - sh * (narrow ? 34 : 42);
      var outsideX = gapX + gapW * 0.52 + 34 + sh * (narrow ? 42 : 68);
      var backX = gapX - 110 - sh * (narrow ? 46 : 60);
      var sx2 = lerp(startX, outsideX, outK);
      sx2 = lerp(sx2, backX, backK);
      /* 回程经过缺口时跳一下 */
      var hop = 0;
      if (backK > 0.12 && backK < 0.86) hop = Math.sin((backK - 0.12) / 0.74 * Math.PI) * (sh === 0 ? (narrow ? 20 : 30) : 12);
      var sy2 = fenceBase + (narrow ? 12 : 18) + sh * 5;
      var facingLeft = backK > 0.4;
      var moving = (outK > 0 && outK < 1) || (backK > 0 && backK < 1);
      snowSheep(g, sx2, sy2, narrow ? 0.78 : 1.06, facingLeft, 1, t, moving, hop);
      /* 雪地蹄印 */
      if (outK > 0.1) {
        for (var ft = 0; ft < 4; ft++) {
          var ftx = lerp(startX, outsideX, (ft + 1) / 5);
          g.fillStyle = 'rgba(104,136,168,0.38)';
          g.beginPath(); g.ellipse(ftx, sy2 + 26 + (ft % 2) * 4, 4.5, 2.2, 0, 0, TAU); g.fill();
        }
      }
    }

    /* 候选名字：风雪红福签 */
    var nA = 1 - seg(rep, 0.55, 0.80);
    if (nA > 0.01) {
      var vis = Math.min(S.nameItems.length, narrow ? 6 : 9);
      for (var ni = 0; ni < vis; ni++) {
        var it = S.nameItems[ni];
        var baseX = gapX + (it.x - 0.5) * (narrow ? W * 0.72 : W * 0.42);
        var drift = Math.sin(t * (1.1 + it.spd * 0.4) + it.phase) * 14;
        var pullX = lerp(baseX + drift, gapX, eo(seg(rep, 0.3, 0.85)));
        var ty2 = fenceTop - 18 - (ni % 3) * 20 + Math.sin(t * 2 + it.phase) * 5;
        var ty3 = lerp(ty2, fenceTop + 42, eo(seg(rep, 0.4, 0.88)));
        g.save(); g.translate(pullX, ty3);
        g.rotate(Math.sin(t * 2.2 + it.phase) * 0.16 * (1 - rep));
        g.scale(Math.cos(t * it.spd * 2.2 + it.phase) >= 0 ? 1 : -1, 1);
        g.globalAlpha = nA * 0.92;
        nameLabel(g, it.text, 0, 0, narrow ? 9 : it.size * 0.86, '#ffe0ae', 1, 0, 'rgba(152,38,28,0.9)', 8);
        g.restore();
      }
    }

    /* 四字 */
    var titleK = eo(seg(f, 0.68, 0.84));
    if (titleK > 0) {
      var fs = Math.min(W * (narrow ? 0.115 : 0.075), narrow ? 42 : 74);
      glow(g, cx, H * 0.16, fs * 3.6, [184, 216, 250], 0.14 * titleK);
      drawSpacedGrad(g, '亡羊补牢', cx, H * (narrow ? 0.15 : 0.155), fs, '#f6fbff', '#ffd893', titleK, fs * 0.22, 800);
    }
    var endK = seg(f, 0.9, 1);
    if (endK > 0) glow(g, gapX, fenceTop + 40, Math.max(W, H) * 0.34, [255, 220, 150], 0.25 * endK);
    snowField(g, W, H, t, narrow ? 42 : 74, 0.9, 23);
    vignette(g, W, H, 0.36);
  }

  /* ================= 14. 为时羊晚 · 黄铜钟楼 ================= */
  function gearShape(g, x, y, r, teeth, ang, alpha) {
    g.save();
    g.translate(x, y); g.rotate(ang);
    g.globalAlpha = alpha;
    var grd = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grd.addColorStop(0, '#9a7a42'); grd.addColorStop(0.68, '#4a381e'); grd.addColorStop(1, '#241a0d');
    g.fillStyle = grd;
    g.beginPath();
    for (var i = 0; i < teeth * 2; i++) {
      var a = i / (teeth * 2) * TAU;
      var rad = r * (i % 2 ? 0.80 : 1.0);
      if (i === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,214,140,0.32)'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = '#171008'; g.beginPath(); g.arc(0, 0, r * 0.46, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(230,190,120,0.42)'; g.lineWidth = r * 0.14;
    for (var sp = 0; sp < 4; sp++) {
      var sa = sp / 4 * TAU;
      g.beginPath(); g.moveTo(Math.cos(sa) * r * 0.16, Math.sin(sa) * r * 0.16);
      g.lineTo(Math.cos(sa) * r * 0.70, Math.sin(sa) * r * 0.70); g.stroke();
    }
    g.fillStyle = '#e0b45e'; g.beginPath(); g.arc(0, 0, r * 0.12, 0, TAU); g.fill();
    g.restore();
  }
  function fireworkBurst(g, x, y, r, age, col) {
    if (age <= 0 || age >= 1) return;
    var k = eo(age), fade = 1 - age;
    glow(g, x, y, r * (0.9 + k * 0.5), col, 0.42 * fade);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 26; i++) {
      var a = i / 26 * TAU + hash(i + x * 0.01) * 0.25;
      var d = r * k * (0.55 + hash(i * 3.1) * 0.55);
      var px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + age * age * 18;
      g.strokeStyle = rgba(col, 0.78 * fade); g.lineWidth = 1.7;
      g.beginPath(); g.moveTo(x + Math.cos(a) * d * 0.62, y + Math.sin(a) * d * 0.62 + age * age * 12);
      g.lineTo(px, py); g.stroke();
      g.fillStyle = 'rgba(255,246,220,' + (0.85 * fade).toFixed(3) + ')';
      g.beginPath(); g.arc(px, py, 1.8, 0, TAU); g.fill();
    }
    g.restore();
  }
  function brassRam(g, x, y, s, alpha, leap) {
    if (alpha <= 0.01) return;
    g.save(); g.translate(x, y - leap); g.scale(s, s); g.globalAlpha = alpha;
    g.fillStyle = '#e2b35e'; g.strokeStyle = '#ffecb8'; g.lineWidth = 1.6;
    /* 身 */
    g.beginPath(); g.ellipse(0, -2, 22, 12, 0, 0, TAU); g.fill(); g.stroke();
    /* 腿 */
    g.lineWidth = 3.4; g.strokeStyle = '#c89644';
    g.beginPath(); g.moveTo(-12, 8); g.lineTo(-14, 20); g.stroke();
    g.beginPath(); g.moveTo(-4, 9); g.lineTo(-4, 21); g.stroke();
    g.beginPath(); g.moveTo(8, 8); g.lineTo(9, 20); g.stroke();
    g.beginPath(); g.moveTo(15, 6); g.lineTo(18, 18); g.stroke();
    /* 头 */
    g.fillStyle = '#e8bc68';
    g.beginPath(); g.ellipse(18, -13, 10, 8, -0.25, 0, TAU); g.fill(); g.stroke();
    /* 角 */
    g.strokeStyle = '#ffd88e'; g.lineWidth = 3.6; g.lineCap = 'round';
    g.beginPath(); g.arc(18, -22, 10, 0.9, 5.5); g.stroke();
    g.beginPath(); g.arc(22, -26, 5, 0.8, 5.1); g.stroke();
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(23, -14, 1.7, 0, TAU); g.fill();
    g.restore();
  }

  function drawClock(g, S, t, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, f = t / dur, cx = W / 2;
    var cy = H * (narrow ? 0.46 : 0.475);
    var R = Math.min(W * (narrow ? 0.365 : 0.265), H * (narrow ? 0.25 : 0.335));
    var zeroK = seg(f, 0.845, 0.9);
    /* 午夜背景 */
    var zbg = zeroK > 0 ? 0.25 * zeroK : 0;
    bgGrad(g, W, H, '#080d1c', '#03050b', [84, 86, 148], cx, cy, Math.max(W, H) * 0.56, 0.18 + zbg);
    stars(g, W, H * 0.65, t, 46, 0.58, 37);
    /* 远处钟楼窗/烟花 */
    var burstList = [[0.15, 0.24, 0.9, [255, 190, 118]], [0.84, 0.22, 0.8, [255, 118, 90]], [0.5, 0.12, 0.65, [255, 228, 170]], [0.27, 0.42, 0.55, [188, 214, 255]]];
    if (zeroK > 0) {
      for (var fb = 0; fb < burstList.length; fb++) {
        var ba = seg(f, 0.845 + fb * 0.022, 1.0);
        fireworkBurst(g, W * burstList[fb][0], H * burstList[fb][1], (narrow ? 46 : 86) * burstList[fb][2], ba, burstList[fb][3]);
      }
    }
    /* 加速 */
    var accel = seg(f, 0.28, 0.80);
    var gearSpeed = 0.35 + accel * 6.5 + zeroK * Math.max(0, 1 - (f - 0.845) * 9) * 3;
    /* 齿轮组 */
    var gears = [
      [cx - R * 0.86, cy - R * 0.62, R * 0.38, 14, 0.4, 1],
      [cx + R * 0.88, cy + R * 0.52, R * 0.30, 11, 1.2, -1.35],
      [cx - R * 0.70, cy + R * 0.74, R * 0.26, 10, 2.1, 1.7],
      [cx + R * 0.78, cy - R * 0.74, R * 0.24, 9, 0.9, -1.9]
    ];
    for (var gi = 0; gi < gears.length; gi++) {
      var gg = gears[gi];
      gearShape(g, gg[0], gg[1], gg[2], gg[3], gg[4] + t * gearSpeed * gg[5] * 1.4, 0.85);
    }
    /* 外圈表壳 */
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
    var rimG = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rimG.addColorStop(0, '#f0cf8e'); rimG.addColorStop(0.22, '#8e6a32'); rimG.addColorStop(0.5, '#e7c580'); rimG.addColorStop(0.78, '#75531f'); rimG.addColorStop(1, '#d5ad62');
    g.fillStyle = rimG; g.beginPath(); g.arc(cx, cy, R * 1.07, 0, TAU); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,238,196,0.55)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R * 1.04, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(40,26,10,0.65)'; g.lineWidth = R * 0.025; g.beginPath(); g.arc(cx, cy, R * 0.96, 0, TAU); g.stroke();
    /* 表盘 */
    var faceG = g.createRadialGradient(cx - R * 0.24, cy - R * 0.28, R * 0.06, cx, cy, R * 0.95);
    faceG.addColorStop(0, '#efe2c6'); faceG.addColorStop(0.55, '#d9c8a3'); faceG.addColorStop(1, '#a68c62');
    g.fillStyle = faceG; g.beginPath(); g.arc(cx, cy, R * 0.95, 0, TAU); g.fill();
    /* 表盘做旧斑点 */
    g.save(); g.beginPath(); g.arc(cx, cy, R * 0.94, 0, TAU); g.clip();
    for (var pt = 0; pt < 24; pt++) {
      var pa = hash(pt * 3.1) * TAU, pr = hash(pt * 5.7) * R * 0.9;
      g.fillStyle = 'rgba(94,68,34,' + (0.03 + hash(pt) * 0.04).toFixed(3) + ')';
      g.beginPath(); g.arc(cx + Math.cos(pa) * pr, cy + Math.sin(pa) * pr, 3 + hash(pt * 2.2) * 12, 0, TAU); g.fill();
    }
    g.restore();
    /* 刻度 */
    for (var tk = 0; tk < 60; tk++) {
      var ta = tk / 60 * TAU - Math.PI / 2;
      var major = tk % 5 === 0;
      var r1 = R * (major ? 0.80 : 0.85), r2 = R * 0.90;
      var lit = seg(f, 0.30 + tk / 60 * 0.38, 0.36 + tk / 60 * 0.38);
      g.strokeStyle = major ? '#3a2912' : 'rgba(60,44,22,0.62)';
      g.lineWidth = major ? R * 0.026 : R * 0.008;
      g.beginPath(); g.moveTo(cx + Math.cos(ta) * r1, cy + Math.sin(ta) * r1);
      g.lineTo(cx + Math.cos(ta) * r2, cy + Math.sin(ta) * r2); g.stroke();
      if (lit > 0.02) {
        g.save(); g.globalCompositeOperation = 'lighter';
        g.strokeStyle = 'rgba(255,204,112,' + (0.35 * lit).toFixed(3) + ')';
        g.lineWidth = major ? R * 0.018 : R * 0.006;
        g.beginPath(); g.moveTo(cx + Math.cos(ta) * r1, cy + Math.sin(ta) * r1);
        g.lineTo(cx + Math.cos(ta) * r2, cy + Math.sin(ta) * r2); g.stroke();
        g.restore();
      }
    }
    /* 罗马数字 */
    var roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#3a2711';
    g.font = '700 ' + (R * 0.115).toFixed(1) + 'px Georgia,serif';
    for (var rn = 0; rn < 12; rn++) {
      var ra = rn / 12 * TAU - Math.PI / 2;
      g.fillText(roman[rn], cx + Math.cos(ra) * R * 0.68, cy + Math.sin(ra) * R * 0.68 + R * 0.01);
    }
    g.restore();
    /* 时间计算：23:59:55 → 59 → 00:00:00 */
    var sec;
    if (f < 0.18) sec = 55 + Math.floor(t * 1.8) * 0.0 + 0.0;
    else if (f < 0.80) sec = 55 + eio(seg(f, 0.18, 0.80)) * 4.2;
    else if (f < 0.86) sec = 59.2 + eio(seg(f, 0.80, 0.86)) * 0.85;
    else sec = 60;
    if (sec > 59.99 && f < 0.86) sec = 59.7;
    var secMod = mod(sec, 60);
    var secAng = secMod / 60 * TAU;
    var minVal = 59 + sec / 60;
    var minAng = (mod(minVal, 60)) / 60 * TAU;
    var hourVal = 11 + minVal / 60;
    var hourAng = (mod(hourVal, 12)) / 12 * TAU;
    /* 指针 */
    function hand(ang, len, w, col, tail, glowA) {
      g.save(); g.translate(cx, cy); g.rotate(ang);
      g.shadowColor = 'rgba(0,0,0,0.42)'; g.shadowBlur = 6; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(-w * 0.55, tail || R * 0.08);
      g.lineTo(-w * 0.32, -len * 0.62);
      g.lineTo(0, -len);
      g.lineTo(w * 0.32, -len * 0.62);
      g.lineTo(w * 0.55, tail || R * 0.08);
      g.closePath(); g.fill();
      g.restore();
      if (glowA) {
        g.save(); g.translate(cx, cy); g.rotate(ang); g.globalCompositeOperation = 'lighter';
        g.strokeStyle = 'rgba(255,214,140,' + glowA.toFixed(3) + ')'; g.lineWidth = w * 0.4;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.94); g.stroke(); g.restore();
      }
    }
    hand(hourAng, R * 0.48, R * 0.070, '#2f2111', R * 0.10, 0);
    hand(minAng, R * 0.68, R * 0.052, '#3b2a16', R * 0.12, 0);
    hand(secAng, R * 0.80, R * 0.018, '#b73324', R * 0.20, 0.25);
    /* 中心轴 */
    g.fillStyle = '#d4a650'; g.beginPath(); g.arc(cx, cy, R * 0.055, 0, TAU); g.fill();
    g.fillStyle = '#3a2711'; g.beginPath(); g.arc(cx, cy, R * 0.026, 0, TAU); g.fill();
    /* 玻璃反光与细划痕 */
    g.save(); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = R * 0.045; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, R * 0.86, -2.55, -1.82); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = R * 0.024;
    g.beginPath(); g.arc(cx, cy, R * 0.78, -2.45, -2.02); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx - R * 0.5, cy - R * 0.45); g.lineTo(cx - R * 0.18, cy - R * 0.68); g.stroke();
    g.restore();
    /* 金羊雕像站在表盘外圈 */
    var ramAng = -2.12;
    var rx2 = cx + Math.cos(ramAng) * R * 1.06, ry2 = cy + Math.sin(ramAng) * R * 1.06;
    var crouch = seg(f, 0.70, 0.84);
    var leap = f >= 0.845 ? Math.sin(seg(f, 0.845, 0.92) * Math.PI) * (narrow ? 34 : 56) : 0;
    brassRam(g, rx2, ry2 + crouch * 5, narrow ? 0.92 : 1.32, 0.96, leap + crouch * 3);

    /* 数字翻页牌 */
    var disp = sec >= 59.99 ? '00:00:00' : ('23:59:' + String(Math.min(59, Math.floor(sec + 0.001))).padStart(2, '0'));
    var dy = H * (narrow ? 0.085 : 0.078);
    var fw = narrow ? 142 : 200, fh = narrow ? 30 : 42;
    g.save();
    g.fillStyle = 'rgba(10,9,8,0.82)';
    rr(g, cx - fw / 2, dy - fh / 2, fw, fh, 7); g.fill();
    g.strokeStyle = sec >= 59.99 ? 'rgba(255,224,150,0.85)' : 'rgba(214,172,98,0.4)'; g.lineWidth = 1.5; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = sec >= 59.99 ? '#ffe8b2' : '#f1dcae';
    g.font = '700 ' + (narrow ? 19 : 27).toFixed(1) + 'px Georgia,"Times New Roman",serif';
    g.fillText(disp, cx, dy + 1);
    /* 翻页中缝 */
    g.strokeStyle = 'rgba(0,0,0,0.36)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx - fw / 2 + 7, dy); g.lineTo(cx + fw / 2 - 7, dy); g.stroke();
    g.restore();
    if (sec >= 59.99) glow(g, cx, dy, fw * 0.8, [255, 214, 140], 0.3);

    /* 候选名字：表盘外圈小翻牌 */
    var nA = 1 - seg(f, 0.78, 0.84);
    if (nA > 0.01) {
      var slots = Math.min(S.nameItems.length, narrow ? 6 : 8);
      for (var ni = 0; ni < slots; ni++) {
        var it = S.nameItems[ni];
        var na = -Math.PI * 0.72 + (ni / Math.max(1, slots - 1)) * (Math.PI * 1.44);
        var nrad = R * (narrow ? 1.20 : 1.18);
        var npx = cx + Math.cos(na) * nrad, npy = cy + Math.sin(na) * nrad * 0.98;
        var fl = Math.cos(t * it.spd * 3.4 + it.phase);
        if (Math.abs(fl) < 0.16) continue;
        g.save(); g.translate(npx, npy); g.scale(fl, 1);
        nameLabel(g, it.text, 0, 0, narrow ? 8.4 : 10.5, '#ffe2b2', nA * 0.92, 0, 'rgba(12,14,24,0.84)', 6);
        g.restore();
      }
    }

    /* 00:00 零点爆发 */
    if (zeroK > 0) {
      var age = seg(f, 0.845, 1);
      /* 日出红金 */
      var riseY = lerp(H + 60, H * 0.72, eo(seg(f, 0.86, 1)));
      glow(g, cx, riseY, Math.max(W, H) * (0.25 + age * 0.3), [255, 164, 86], 0.28 * zeroK);
      /* 声波环 */
      for (var sw = 0; sw < 3; sw++) {
        var swk = seg(age, sw * 0.18, 0.9 + sw * 0.1);
        if (swk <= 0) continue;
        ringStroke(g, cx, cy, R * (1.04 + eo(swk) * (1.0 + sw * 0.35)), [255, 226, 158], (1 - swk) * 0.55, 3.2 * (1 - swk) + 0.8);
      }
      /* 玻璃裂纹 */
      var crackK = eo(seg(f, 0.845, 0.90));
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = 'rgba(255,248,228,' + (0.46 * (1 - age * 0.55)).toFixed(3) + ')';
      g.lineWidth = 1.2;
      for (var cr = 0; cr < 12; cr++) {
        var ca2 = cr / 12 * TAU + 0.3;
        var l1 = R * 0.80 * crackK * (0.55 + hash(cr * 3.1) * 0.45);
        var mx3 = cx + Math.cos(ca2 + 0.18) * R * 0.34 * crackK;
        var my3 = cy + Math.sin(ca2 + 0.18) * R * 0.34 * crackK;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(mx3, my3);
        g.lineTo(cx + Math.cos(ca2 - 0.1) * l1, cy + Math.sin(ca2 - 0.1) * l1); g.stroke();
      }
      g.restore();
      /* 12 道刻度金光 */
      var rayK = eo(seg(f, 0.865, 0.94));
      if (rayK > 0) {
        g.save(); g.globalCompositeOperation = 'lighter';
        for (var ry3 = 0; ry3 < 12; ry3++) {
          var rAng = ry3 / 12 * TAU - Math.PI / 2;
          var ir = R * 0.96, or2 = R * (0.96 + 0.26 * rayK);
          g.strokeStyle = 'rgba(255,222,150,' + (0.44 * rayK * (1 - age * 0.3)).toFixed(3) + ')';
          g.lineWidth = R * 0.022;
          g.beginPath(); g.moveTo(cx + Math.cos(rAng) * ir, cy + Math.sin(rAng) * ir);
          g.lineTo(cx + Math.cos(rAng) * or2, cy + Math.sin(rAng) * or2); g.stroke();
        }
        g.restore();
      }
      glow(g, cx, cy, R * (1.5 + age * 1.4), [255, 218, 146], 0.22 * (1 - age * 0.5));
    }
    /* 四字 */
    var titleK = eo(seg(f, 0.42, 0.62));
    if (titleK > 0) {
      var fs2 = Math.min(W * (narrow ? 0.115 : 0.075), narrow ? 44 : 76);
      drawSpacedGrad(g, '为时羊晚', cx, H * (narrow ? 0.895 : 0.90), fs2, '#fff2cc', '#e0ac5e', titleK, fs2 * 0.22, 800);
    }
    vignette(g, W, H, 0.38);
  }

  /* ================= 15. 百羊好合 · 雪原同心结 ================= */
  function littleSheep(g, x, y, sz, dir, alpha, horn, shade, t, ph) {
    if (alpha <= 0.02 || sz < 0.8) return;
    g.save(); g.translate(x, y); g.scale(dir, 1); g.globalAlpha = clamp(alpha, 0, 1);
    var col = shade > 0.5 ? '#f2f7fd' : '#e6eff8';
    g.fillStyle = col;
    g.beginPath(); g.ellipse(0, -sz * 0.2, sz * 0.95, sz * 0.56, 0, 0, TAU); g.fill();
    g.strokeStyle = '#31465c'; g.lineWidth = Math.max(0.8, sz * 0.10); g.lineCap = 'round';
    var run = Math.sin(t * 10 + ph) * 0.28;
    g.beginPath(); g.moveTo(-sz * 0.5, 0); g.lineTo(-sz * 0.5 + Math.sin(run) * sz * 0.5, sz * 0.55 + Math.cos(run) * sz * 0.1); g.stroke();
    g.beginPath(); g.moveTo(-sz * 0.22, sz * 0.04); g.lineTo(-sz * 0.22 - Math.sin(run) * sz * 0.5, sz * 0.56 - Math.cos(run) * sz * 0.08); g.stroke();
    g.beginPath(); g.moveTo(sz * 0.30, sz * 0.04); g.lineTo(sz * 0.30 + Math.sin(run) * sz * 0.5, sz * 0.55 + Math.cos(run) * sz * 0.1); g.stroke();
    g.beginPath(); g.moveTo(sz * 0.58, 0); g.lineTo(sz * 0.58 - Math.sin(run) * sz * 0.5, sz * 0.55); g.stroke();
    /* 头 */
    g.fillStyle = '#2c3d50';
    g.beginPath(); g.ellipse(sz * 0.85, -sz * 0.38, sz * 0.34, sz * 0.25, -0.15, 0, TAU); g.fill();
    /* 耳 */
    g.beginPath(); g.ellipse(sz * 0.68, -sz * 0.54, sz * 0.20, sz * 0.09, -0.55, 0, TAU); g.fill();
    /* 角 */
    g.strokeStyle = '#e8be70'; g.lineWidth = Math.max(1, sz * 0.10);
    if (horn) {
      g.beginPath(); g.arc(sz * 0.86, -sz * 0.66, sz * 0.22, 0.3, 4.9); g.stroke();
    } else {
      g.beginPath(); g.arc(sz * 0.80, -sz * 0.66, sz * 0.18, 2.3, 5.4); g.stroke();
      g.beginPath(); g.arc(sz * 0.96, -sz * 0.66, sz * 0.18, 3.9, 0.8); g.stroke();
    }
    /* 铃铛 */
    g.fillStyle = '#f0c268'; g.beginPath(); g.arc(sz * 0.72, -sz * 0.10, Math.max(1.1, sz * 0.11), 0, TAU); g.fill();
    g.restore();
  }
  function giantRam(g, cx, cy, s, alpha, t) {
    if (alpha <= 0.01) return;
    g.save(); g.translate(cx, cy); g.scale(s, s); g.globalAlpha = clamp(alpha, 0, 1);
    /* 外光 */
    glow(g, 0, 0, 178, [255, 198, 110], 0.34);

    function tuft(x, y, r, tone) {
      var tg = g.createRadialGradient(x - r * 0.32, y - r * 0.38, r * 0.12, x, y, r);
      tg.addColorStop(0, '#fff9e8');
      tg.addColorStop(0.55, tone || '#f4dba6');
      tg.addColorStop(1, '#d8ad68');
      g.fillStyle = tg;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(150,98,38,0.18)'; g.lineWidth = 1.2; g.stroke();
    }

    /* 卷角：深褐描边 + 琥珀金渐变 + 螺旋棱 + 角根红绳金环 */
    function horn(dir) {
      g.save(); g.scale(dir, 1);
      var hcx = 60, hcy = -22;
      var pts = [];
      for (var i = 0; i <= 36; i++) {
        var u = i / 36, ang = -2.05 + u * 5.35, rad = 68 * (1 - 0.80 * u);
        pts.push({ x: hcx + Math.cos(ang) * rad, y: hcy + Math.sin(ang) * rad, u: u });
      }
      for (var k = 1; k < pts.length; k++) {
        var p0 = pts[k - 1], p1 = pts[k], uu = p1.u;
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(72,40,12,0.55)'; g.lineWidth = lerp(27, 9, uu);
        g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
        var c1 = mixc([255, 240, 196], [201, 142, 62], uu);
        var c2 = mixc(c1, [122, 72, 26], uu * uu * 0.75);
        g.strokeStyle = rgba(c2, 1); g.lineWidth = lerp(21.5, 5.8, uu);
        g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
        if (k % 4 === 0) {
          var vx = p1.x - hcx, vy = p1.y - hcy, vl = Math.sqrt(vx * vx + vy * vy) || 1;
          var nx = vx / vl, ny = vy / vl;
          var wv = lerp(21.5, 5.8, uu) * 0.42;
          g.strokeStyle = 'rgba(92,52,18,0.5)'; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(p1.x - nx * wv, p1.y - ny * wv); g.lineTo(p1.x + nx * wv, p1.y + ny * wv); g.stroke();
          g.strokeStyle = 'rgba(255,244,208,0.35)'; g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(p1.x - nx * wv * 0.6 - 1, p1.y - ny * wv * 0.6 - 1); g.lineTo(p1.x + nx * wv * 0.6 - 1, p1.y + ny * wv * 0.6 - 1); g.stroke();
        }
      }
      /* 角根红绳金环 */
      var bx = pts[3].x, by = pts[3].y, tx = pts[4].x - pts[2].x, ty = pts[4].y - pts[2].y;
      var tl = Math.sqrt(tx * tx + ty * ty) || 1; tx /= tl; ty /= tl;
      g.strokeStyle = '#a62d22'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx - ty * 13, by + tx * 13); g.lineTo(bx + ty * 13, by - tx * 13); g.stroke();
      g.strokeStyle = '#f0cb7c'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(bx - ty * 13 - 1.5 * tx, by + tx * 13 - 1.5 * ty); g.lineTo(bx + ty * 13 - 1.5 * tx, by - tx * 13 - 1.5 * ty); g.stroke();
      g.restore();
    }
    horn(-1); horn(1);

    /* 后层羊毛：围绕额顶与两颊的云朵状绒团 */
    var backWool = [[-70, -12, 20], [-58, -36, 22], [-36, -53, 23], [-11, -61, 24], [13, -61, 24], [38, -53, 23], [60, -36, 22], [72, -12, 20], [-80, 14, 16], [80, 14, 16], [-70, 36, 15], [70, 36, 15], [-54, -22, 14], [-28, -43, 15], [-2, -51, 16], [26, -43, 15], [54, -22, 14]];
    for (var bw = 0; bw < backWool.length; bw++) {
      var q = backWool[bw];
      tuft(q[0], q[1], q[2], bw % 2 ? '#f1d7a6' : '#f7e4bd');
    }

    /* 耳朵：自角下向外垂落 */
    function ear(dir) {
      g.save(); g.scale(dir, 1);
      var eg = g.createLinearGradient(0, 6, 0, 40);
      eg.addColorStop(0, '#f8d996'); eg.addColorStop(1, '#c98a3f');
      g.fillStyle = eg;
      g.beginPath();
      g.moveTo(56, 8);
      g.quadraticCurveTo(78, 10, 92, 32);
      g.quadraticCurveTo(76, 41, 54, 24);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(112,66,24,0.55)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = 'rgba(164,78,50,0.32)';
      g.beginPath(); g.ellipse(73, 22, 10, 3.4, 0.48, 0, TAU); g.fill();
      g.restore();
    }
    ear(-1); ear(1);

    /* 面部：修长盾形金面 */
    var fg = g.createLinearGradient(0, -52, 0, 92);
    fg.addColorStop(0, '#ffe8b0'); fg.addColorStop(0.36, '#f5cb7c'); fg.addColorStop(0.74, '#e1a653'); fg.addColorStop(1, '#c38238');
    g.fillStyle = fg;
    g.beginPath();
    g.moveTo(0, -50);
    g.bezierCurveTo(22, -50, 38, -36, 42, -6);
    g.bezierCurveTo(45, 22, 35, 50, 22, 68);
    g.bezierCurveTo(15, 79, 8, 88, 0, 90);
    g.bezierCurveTo(-8, 88, -15, 79, -22, 68);
    g.bezierCurveTo(-35, 50, -45, 22, -42, -6);
    g.bezierCurveTo(-38, -36, -22, -50, 0, -50);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(108,64,22,0.52)'; g.lineWidth = 2.2; g.stroke();
    g.strokeStyle = 'rgba(255,246,214,0.55)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-34, -12); g.bezierCurveTo(-34, 16, -27, 42, -15, 61); g.stroke();

    /* 额头祥云纹 + 朱砂 */
    g.strokeStyle = 'rgba(128,76,24,0.62)'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -20); g.bezierCurveTo(-2, -30, -13, -30, -14, -22); g.quadraticCurveTo(-15, -15, -6, -15); g.stroke();
    g.beginPath(); g.moveTo(0, -20); g.bezierCurveTo(2, -30, 13, -30, 14, -22); g.quadraticCurveTo(15, -15, 6, -15); g.stroke();
    g.beginPath(); g.moveTo(-6, -15); g.quadraticCurveTo(0, -8, 6, -15); g.stroke();
    var cj = 0.75 + 0.25 * Math.sin(t * 2.2);
    glow(g, 0, -36, 13, [220, 64, 44], 0.36 * cj);
    g.fillStyle = 'rgba(178,44,30,0.95)'; g.beginPath(); g.ellipse(0, -36, 4.2, 6.4, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,224,190,0.65)'; g.beginPath(); g.arc(-1.4, -38.4, 1.5, 0, TAU); g.fill();

    /* 双目微阖：含笑意与瑞气 */
    g.strokeStyle = '#4e2c10'; g.lineWidth = 3.3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-30, -5); g.quadraticCurveTo(-20, 4, -10, -5); g.stroke();
    g.beginPath(); g.moveTo(30, -5); g.quadraticCurveTo(20, 4, 10, -5); g.stroke();
    g.strokeStyle = 'rgba(255,234,180,0.5)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-27, -7); g.quadraticCurveTo(-20, -1, -13, -7); g.stroke();
    g.beginPath(); g.moveTo(27, -7); g.quadraticCurveTo(20, -1, 13, -7); g.stroke();
    g.strokeStyle = 'rgba(108,62,20,0.5)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(-30, -16); g.quadraticCurveTo(-20, -21, -11, -15); g.stroke();
    g.beginPath(); g.moveTo(30, -16); g.quadraticCurveTo(20, -21, 11, -15); g.stroke();

    /* 两颊云卷纹 */
    g.strokeStyle = 'rgba(140,82,28,0.42)'; g.lineWidth = 1.8;
    for (var sd = -1; sd <= 1; sd += 2) {
      g.beginPath(); g.arc(sd * 27, 27, 6, 0.3, 4.4); g.stroke();
      g.beginPath(); g.arc(sd * 27 + sd * 8, 35, 4, -0.6, 3.2); g.stroke();
    }

    /* 鼻梁柔光 */
    var nb = g.createLinearGradient(0, 4, 0, 46);
    nb.addColorStop(0, 'rgba(255,244,214,0.0)'); nb.addColorStop(0.55, 'rgba(255,244,214,0.42)'); nb.addColorStop(1, 'rgba(255,244,214,0)');
    g.fillStyle = nb; g.beginPath(); g.ellipse(0, 25, 7.5, 21, 0, 0, TAU); g.fill();

    /* 鼻与嘴 */
    g.fillStyle = 'rgba(116,62,22,0.14)'; g.beginPath(); g.ellipse(0, 52, 15, 8, 0, 0, TAU); g.fill();
    g.strokeStyle = '#5d3412'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-10, 49); g.quadraticCurveTo(-4, 44, 0, 50); g.quadraticCurveTo(4, 44, 10, 49); g.stroke();
    g.beginPath(); g.moveTo(0, 50); g.lineTo(0, 62); g.stroke();
    g.beginPath(); g.moveTo(0, 62); g.quadraticCurveTo(-10, 70, -21, 62); g.stroke();
    g.beginPath(); g.moveTo(0, 62); g.quadraticCurveTo(10, 70, 21, 62); g.stroke();

    /* 颔下金须，随风轻摆 */
    var sway = Math.sin(t * 2.1) * 3.2;
    for (var bd = 0; bd < 3; bd++) {
      var off = (bd - 1) * 7, len = (bd === 1 ? 34 : 26), sw = sway * (bd === 1 ? 1.3 : 0.8) + (bd - 1) * 3;
      var bgr = g.createLinearGradient(0, 82, 0, 82 + len);
      bgr.addColorStop(0, 'rgba(255,236,190,0.95)'); bgr.addColorStop(1, 'rgba(214,160,86,0.25)');
      g.strokeStyle = bgr; g.lineWidth = bd === 1 ? 4.6 : 3.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(off, 82); g.quadraticCurveTo(off + sw * 0.4, 82 + len * 0.55, off + sw, 82 + len); g.stroke();
    }
    g.restore();
  }

  function drawHundred(g, S, t, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, f = t / dur, cx = W / 2;
    /* 雪原夜空 */
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071224'); bg.addColorStop(0.46, '#17324f'); bg.addColorStop(0.62, '#345a7c'); bg.addColorStop(1, '#142a42');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    stars(g, W, H * 0.56, t, 54, 0.62, 61);
    var cy = H * (narrow ? 0.57 : 0.58);
    var ramY = H * (narrow ? 0.525 : 0.53);
    var moonX = cx - W * (narrow ? 0.36 : 0.34);
    var gy = H * (narrow ? 0.235 : 0.21);
    var moonR = Math.min(W, H) * (narrow ? 0.074 : 0.082);
    glow(g, moonX, gy, moonR * 5.4, [214, 230, 250], 0.22);
    g.fillStyle = '#eef5ff'; g.beginPath(); g.arc(moonX, gy, moonR, 0, TAU); g.fill();
    g.fillStyle = 'rgba(196,218,242,0.35)'; g.beginPath(); g.arc(moonX - moonR * 0.3, gy - moonR * 0.16, moonR * 0.22, 0, TAU); g.fill();
    g.beginPath(); g.arc(moonX + moonR * 0.3, gy + moonR * 0.26, moonR * 0.14, 0, TAU); g.fill();
    /* 远山 */
    g.fillStyle = 'rgba(10,24,42,0.82)';
    g.beginPath(); g.moveTo(0, H * 0.58);
    for (var m = 0; m <= 16; m++) g.lineTo(W * m / 16, H * (0.50 + hash(m * 3.1) * 0.055));
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    /* 雪地 */
    var sg = g.createLinearGradient(0, H * 0.56, 0, H);
    sg.addColorStop(0, '#c8dcee'); sg.addColorStop(0.35, '#86a9c8'); sg.addColorStop(1, '#30506f');
    g.fillStyle = sg; g.fillRect(0, H * 0.57, W, H * 0.43);
    g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1.4;
    for (var sr = 0; sr < 6; sr++) {
      var sy = H * (0.66 + sr * 0.055);
      g.beginPath(); g.moveTo(W * 0.04, sy); g.quadraticCurveTo(W * 0.5, sy - 10, W * 0.96, sy + 4); g.stroke();
    }

    /* 群羊 */
    var ringR = Math.min(W * (narrow ? 0.30 : 0.27), H * 0.22);
    var sheepFade = 1 - seg(f, 0.64, 0.76);
    var goldK = seg(f, 0.68, 0.84);
    var real = S.sheep.length;
    if (f < 0.78) {
      for (var i = 0; i < real; i++) {
        var sh = S.sheep[i];
        var sp = eio(seg(f, 0.04 + sh.delay * 0.26, 0.58 + sh.delay * 0.14));
        if (sp <= 0) continue;
        var ang = sh.a0 + (1 - sp) * 1.4 + sp * 0.15;
        var startRad = Math.max(W, H) * (0.55 + sh.r0 * 0.34);
        var endRad = ringR * (0.80 + sh.size * 0.26);
        var rad = lerp(startRad, endRad, sp) + Math.sin(t * 2 + sh.wob) * 8 * sp;
        var sx = cx + Math.cos(ang) * rad * (narrow ? 0.82 : 0.95);
        var sy = cy + Math.sin(ang) * rad * 0.46;
        var sz = (narrow ? 7 : 11) * sh.size * (0.55 + 0.65 * sp);
        var dir = Math.cos(ang + Math.PI / 2) > 0 ? 1 : -1;
        var al = Math.min(1, sp * 3.2) * sheepFade;
        if (sp < 0.9) {
          /* 蹄下雪沫 */
          g.fillStyle = 'rgba(236,246,255,' + (0.36 * al).toFixed(3) + ')';
          g.beginPath(); g.arc(sx - dir * sz * 0.6, sy + sz * 0.55 + Math.sin(t * 9 + i) * 2, 1.5 + hash(i) * 2.2, 0, TAU); g.fill();
        }
        littleSheep(g, sx, sy, sz, dir, al, sh.horn, sh.shade, t, sh.wob);
      }
    }
    /* 百羊变金光 */
    if (goldK > 0 && goldK < 1) {
      g.save(); g.globalCompositeOperation = 'lighter';
      var nGold = narrow ? 56 : 100;
      for (var gd = 0; gd < nGold; gd++) {
        var ga = gd / nGold * TAU + hash(gd * 3.1) * 0.3;
        var gr0 = ringR * (0.82 + hash(gd * 5.3) * 0.4);
        var gk = eo(clamp(goldK * 1.15 - hash(gd * 2.7) * 0.15, 0, 1));
        var dotX = lerp(cx + Math.cos(ga) * gr0, cx + Math.cos(ga + gk * 2.2) * ringR * 0.16, gk);
        var dotY = lerp(cy + Math.sin(ga) * gr0 * 0.48, ramY + Math.sin(ga + gk * 2.2) * ringR * 0.10, gk);
        g.fillStyle = 'rgba(255,224,156,' + (0.72 * Math.sin(goldK * Math.PI)).toFixed(3) + ')';
        g.beginPath(); g.arc(dotX, dotY, 1.6 + hash(gd) * 2.4, 0, TAU); g.fill();
      }
      g.restore();
    }

    /* 红绳编织 */
    var ropeK = seg(f, 0.32, 0.66);
    var knotX = cx, knotY = H * 0.37;
    if (ropeK > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      var ropeN = narrow ? 10 : 16;
      for (var rp = 0; rp < ropeN; rp++) {
        var rpa = rp / ropeN * TAU + 0.34;
        var rpr = ringR * (0.76 + hash(rp * 3.1) * 0.3);
        var rx0 = cx + Math.cos(rpa) * rpr * 0.92;
        var ry0 = cy + Math.sin(rpa) * rpr * 0.44;
        var rpk = eo(clamp(ropeK * 1.5 - hash(rp * 5.7) * 0.45, 0, 1));
        var ex = lerp(rx0, knotX, rpk), ey = lerp(ry0, knotY, rpk);
        g.strokeStyle = 'rgba(214,62,46,' + (0.52 * rpk * (1 - seg(f, 0.68, 0.80) * 0.3)).toFixed(3) + ')';
        g.lineWidth = narrow ? 1.6 : 2.4;
        g.beginPath(); g.moveTo(rx0, ry0);
        g.quadraticCurveTo((rx0 + ex) / 2 + Math.sin(rp * 5 + t) * 20, (ry0 + ey) / 2 + Math.cos(rp * 3.1) * 14, ex, ey);
        g.stroke();
      }
      /* 同心结 */
      var kk = eback(seg(f, 0.58, 0.76));
      if (kk > 0) {
        g.save(); g.translate(knotX, knotY); g.scale(kk, kk);
        glow(g, 0, 0, 68, [232, 80, 54], 0.25);
        g.strokeStyle = 'rgba(236,84,60,0.95)'; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.ellipse(-17, 0, 17, 12, 0.6, 0, TAU); g.stroke();
        g.beginPath(); g.ellipse(17, 0, 17, 12, -0.6, 0, TAU); g.stroke();
        g.strokeStyle = 'rgba(255,156,106,0.7)'; g.lineWidth = 1.6;
        g.beginPath(); g.ellipse(-17, 0, 17, 12, 0.6, 0, TAU); g.stroke();
        g.strokeStyle = '#e2b45c'; g.lineWidth = 3.2;
        g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.stroke();
        g.strokeStyle = 'rgba(228,76,54,0.9)'; g.lineWidth = 2.4;
        for (var ts3 = -2; ts3 <= 2; ts3++) {
          var sw2 = Math.sin(t * 2.6 + ts3) * 5;
          g.beginPath(); g.moveTo(ts3 * 5, 13);
          g.quadraticCurveTo(ts3 * 6 + sw2, 34, ts3 * 6 + sw2 * 1.5, 52); g.stroke();
        }
        g.restore();
      }
      g.restore();
    }

    /* 巨金羊 */
    var ramK = eback(seg(f, 0.68, 0.86));
    if (ramK > 0) {
      var ramS = Math.min(W * (narrow ? 0.36 : 0.215), H * 0.27) / 100;
      var breathe = 1 + Math.sin(t * 2.2) * 0.012;
      giantRam(g, cx, ramY, ramS * ramK * breathe, clamp(ramK, 0, 1), t);
      /* 绕羊金屑 */
      if (ramK > 0.45) {
        g.save(); g.globalCompositeOperation = 'lighter';
        var dustA = seg(ramK, 0.45, 0.9) * (0.55 + 0.45 * Math.sin(t * 2.6));
        for (var dg = 0; dg < 26; dg++) {
          var da = dg / 26 * TAU + t * 0.22;
          var dr = (narrow ? 92 : 150) * (0.82 + hash(dg * 3.7) * 0.42);
          var dx = cx + Math.cos(da) * dr * 1.18;
          var dy = ramY + Math.sin(da) * dr * 0.86 + Math.sin(t * 1.8 + dg) * 10;
          var dsz = 1.4 + hash(dg * 5.3) * 2.4;
          g.fillStyle = 'rgba(255,232,168,' + (0.3 + 0.5 * Math.abs(Math.sin(t * 2.2 + dg * 1.4))).toFixed(3) + ')';
          g.beginPath(); g.arc(dx, dy, dsz * dustA, 0, TAU); g.fill();
        }
        g.restore();
      }
      if (f > 0.85) {
        var roar = pulse(f, 0.85, 1);
        ringStroke(g, cx, ramY, ringR * (1.25 + seg(f, 0.85, 1) * 1.0), [255, 212, 142], roar * 0.42, 2.2);
      }
    }
    /* 烟花 */
    if (f > 0.82) {
      var fk = seg(f, 0.82, 1);
      fireworkBurst(g, W * 0.15, H * 0.23, narrow ? 40 : 78, seg(fk, 0, 0.7), [255, 204, 130]);
      fireworkBurst(g, W * 0.85, H * 0.20, narrow ? 34 : 68, seg(fk, 0.12, 0.85), [255, 118, 88]);
      fireworkBurst(g, W * 0.5, H * 0.12, narrow ? 30 : 56, seg(fk, 0.24, 0.95), [255, 238, 190]);
    }

    /* 候选名字：羊铃红绳名签挂在同心圆上 */
    var nA = 1 - seg(f, 0.62, 0.76);
    if (nA > 0.01) {
      var vis = Math.min(S.nameItems.length, narrow ? 6 : 9);
      for (var ni = 0; ni < vis; ni++) {
        var it = S.nameItems[ni];
        var na2 = -Math.PI * 0.9 + (ni + 0.5) / vis * (Math.PI * 1.8) + Math.sin(t * 0.5 + it.phase) * 0.04;
        var nrd = ringR * 1.28 + Math.sin(t * 1.6 + it.phase) * 8;
        var nx2 = cx + Math.cos(na2) * nrd * 1.12;
        var ny2 = cy + Math.sin(na2) * nrd * 0.46 - 6;
        var fl3 = Math.cos(t * it.spd * 2.2 + it.phase);
        if (Math.abs(fl3) < 0.16) continue;
        g.save(); g.translate(nx2, ny2); g.rotate(Math.sin(na2) * 0.2);
        nameLabel(g, it.text, 0, 0, narrow ? 8.6 : 11.5, '#ffe2b4', nA * 0.88, 0, 'rgba(150,38,30,0.86)', 7);
        g.restore();
      }
    }

    /* 计数 */
    var countN = Math.floor(100 * clamp(eio(seg(f, 0.06, 0.64)), 0, 1));
    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 ' + (narrow ? 11 : 14) + 'px ' + FONT;
    g.fillStyle = 'rgba(255,232,188,0.78)';
    g.fillText('百 羊 归 队  ·  ' + String(countN).padStart(3, '0') + ' / 100', cx, H * (narrow ? 0.875 : 0.885));
    g.restore();

    /* 四字 */
    var titleK = eo(seg(f, 0.44, 0.64));
    if (titleK > 0) {
      var fs2 = Math.min(W * (narrow ? 0.115 : 0.075), narrow ? 44 : 76);
      glow(g, cx, H * 0.15, fs2 * 3.6, [255, 196, 120], 0.16 * titleK);
      drawSpacedGrad(g, '百羊好合', cx, H * (narrow ? 0.145 : 0.145), fs2, '#fff2d0', '#f2b866', titleK, fs2 * 0.22, 800);
    }
    snowField(g, W, H, t, narrow ? 32 : 54, 0.8, 91);
    var endK = seg(f, 0.9, 1);
    if (endK > 0) glow(g, cx, H * 0.44, Math.max(W, H) * 0.42, [255, 212, 144], 0.24 * endK);
    vignette(g, W, H, 0.35);
  }

  /* ================= 8. 主秀《羊年七景》一镜到底 ================= */
  var MAIN_OFFS = [0, 850, 1700, 2550, 3400, 4250, 5200];
  var MAIN_DURS = [850, 850, 850, 850, 850, 950, 1100];
  var MAIN_MODES = ['9', '10', '11', '12', '13', '14', '15'];
  function drawMainShow(g, S, el, T) {
    var W = S.W, H = S.H, cx = W / 2;
    var tt = el - T.sceneStart;
    if (tt < 0) return;
    var idx = -1, local = 0, ld = 1;
    for (var i = 0; i < MAIN_OFFS.length; i++) {
      if (tt >= MAIN_OFFS[i] && tt < MAIN_OFFS[i] + MAIN_DURS[i]) { idx = i; local = (tt - MAIN_OFFS[i]) / 1000; ld = MAIN_DURS[i] / 1000; break; }
    }
    if (idx < 0) { drawAfterglow(g, S, el, T, Math.max(0, (tt - 6300) / 1000)); return; }
    drawSceneByMode(MAIN_MODES[idx], g, S, local, ld);
    /* 匹配转场：在场景交界处加一层短促的光幕/纸雾，让切景像一次闪光，不像播放幻灯片 */
    var left = local, right = ld - local;
    var edge = Math.max(0, 1 - Math.min(left, right) / 0.085);
    if (edge > 0.01) {
      var cols = [[255, 218, 150], [255, 170, 90], [236, 214, 176], [176, 226, 246], [255, 220, 150], [255, 218, 146], [255, 206, 130]];
      var cc = cols[idx];
      glow(g, cx, H * 0.48, Math.max(W, H) * 0.5, cc, 0.26 * edge);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = rgba(cc, 0.10 * edge);
      g.fillRect(0, 0, W, H);
      /* 横扫光带 */
      var swx = left < right ? (left / 0.085) : (right / 0.085);
      var sweepX = cx + (left < right ? 1 : -1) * Math.max(W, H) * (0.5 - swx * 0.15);
      g.strokeStyle = rgba(cc, 0.34 * edge); g.lineWidth = narrowW(S) ? 40 : 90;
      g.beginPath(); g.moveTo(sweepX, -40); g.lineTo(sweepX - W * 0.22, H + 40); g.stroke();
      g.restore();
    }
  }
  function narrowW(S) { return S.narrow; }

  /*__SCENES_MORE__*/

  /* ---------------- 控制器 ---------------- */
  function create(o) {
    var S = buildState(o);
    var T = getTiming(S.mode, !!o.opener, S.names.length);
    var audio = makeAudio(o.audio, S.mode);
    var opened = false;
    var cueKey = String(S.mode) + '|' + (o.opener ? '1' : '0') + '|' + S.names.length;

    function scheduleAudio() {
      if (S.opener) {
        audio.at(40, function () { audio.noise(0.16, 0.045, 2600, 2.2); });
        audio.at(520, function () { audio.tone(1046.5, 0.5, 'sine', 0.05); audio.tone(1568, 0.35, 'triangle', 0.03, 0.05); });
        audio.at(880, function () { audio.burst(0, 0.045); });
      }
      var st = T.sceneStart;
      if (S.mode === '8') {
        audio.at(st + 50, function () { audio.noise(0.18, 0.05, 1800, 1.5); });
        audio.at(st + 930, function () { audio.noise(0.5, 0.04, 900, 0.7); audio.tone(196, 1.1, 'triangle', 0.025); });
        audio.at(st + 1790, function () { audio.noise(0.2, 0.035, 3200, 1.2); });
        audio.at(st + 2640, function () { audio.noise(0.65, 0.05, 420, 0.6); });
        audio.at(st + 3480, function () { audio.tone(660, 0.2, 'triangle', 0.04); audio.noise(0.15, 0.04, 2200, 2); });
        audio.at(st + 4380, function () { audio.tone(880, 0.8, 'sine', 0.055); audio.tone(1320, 0.5, 'sine', 0.035, 0.08); });
        audio.at(st + 5300, function () { audio.noise(0.3, 0.06, 700, 0.5); });
        audio.bleat(st + 6030, 520, 0.035);
        audio.at(T.beam, function () { audio.tone(174, 0.7, 'sine', 0.075); audio.tone(349, 0.5, 'triangle', 0.04, 0.04); });
      } else if (S.mode === '9') {
        for (var i = 0; i < 7; i++) audio.at(st + 220 + i * 380, function () { audio.noise(0.09, 0.04, 2400 + Math.random() * 900, 1.8); audio.tone(520 + Math.random() * 240, 0.1, 'triangle', 0.022); });
        audio.at(st + 1700, function () { audio.tone(196, 0.2, 'sine', 0.045); });
        audio.at(st + 2700, function () { audio.noise(0.2, 0.06, 900, 0.6); });
        audio.bleat(st + 3650, 560, 0.03);
        audio.at(st + 4850, function () { audio.noise(0.28, 0.05, 1400, 0.9); audio.tone(131, 0.3, 'sine', 0.045); });
        audio.at(st + 4850 + 110, function () { audio.burst(0, 0.05); });
      } else if (S.mode === '10') {
        audio.at(st + 150, function () { audio.noise(1.2, 0.035, 520, 0.5); });
        audio.at(st + 750, function () { audio.tone(240, 0.12, 'square', 0.022); audio.noise(0.07, 0.03, 3200, 1.6); });
        for (var b = 0; b < 10; b++) audio.at(st + 950 + b * 360, function () { audio.noise(0.1, 0.025, 2800 + Math.random() * 1400, 2.2); });
        audio.at(st + 2600, function () { audio.noise(0.55, 0.05, 1900, 1.1); });
        audio.at(st + 4350, function () { audio.tone(110, 0.5, 'sine', 0.06); audio.noise(0.3, 0.05, 600, 0.7); });
        audio.bleat(st + 5050, 520, 0.025);
      } else if (S.mode === '11') {
        audio.at(st + 100, function () { audio.noise(0.5, 0.04, 1700, 0.9); });
        for (var k = 0; k < 5; k++) audio.at(st + 1150 + k * 390, function () { audio.tone(260 + Math.random() * 80, 0.07, 'triangle', 0.018); audio.noise(0.05, 0.02, 2600, 2.4); });
        audio.at(st + 3550, function () { audio.noise(0.3, 0.04, 1200, 1.3); audio.tone(392, 0.12, 'sine', 0.03); });
        audio.at(st + 4450, function () { audio.tone(92, 0.22, 'sine', 0.085); audio.tone(660, 0.18, 'sine', 0.025, 0.04); });
        audio.bleat(st + 5050, 600, 0.024);
      } else if (S.mode === '12') {
        audio.at(st + 80, function () { audio.noise(1.8, 0.035, 380, 0.45); });
        audio.at(st + 700, function () { audio.tone(147, 0.75, 'sawtooth', 0.026); audio.noise(0.75, 0.045, 480, 0.55); });
        audio.at(st + 2100, function () { audio.noise(0.6, 0.04, 700, 0.5); });
        audio.at(st + 3500, function () { audio.sweep(180, 110, 0.9, 'sawtooth', 0.028); });
        audio.at(st + 5150, function () { audio.tone(98, 0.35, 'sine', 0.07); audio.noise(0.35, 0.06, 680, 0.5); });
        audio.at(st + 5650, function () { audio.tone(262, 0.7, 'triangle', 0.045); });
      } else if (S.mode === '13') {
        audio.at(st + 80, function () { audio.noise(1.3, 0.03, 420, 0.5); });
        for (var n = 0; n < 7; n++) audio.at(st + 1750 + n * 470, function () { audio.tone(380 + Math.random() * 60, 0.06, 'triangle', 0.025); audio.noise(0.06, 0.025, 1900, 2.0); });
        audio.at(st + 2600, function () { audio.noise(0.25, 0.04, 520, 0.6); audio.bleat(0, 540, 0.026); });
        audio.at(st + 4650, function () { audio.tone(880, 0.8, 'sine', 0.05); audio.tone(1320, 0.5, 'sine', 0.03, 0.08); });
        audio.bleat(st + 4900, 600, 0.03);
      } else if (S.mode === '14') {
        for (var q = 0; q < 8; q++) audio.at(st + 500 + q * 420, function () { audio.tone(1500, 0.035, 'square', 0.016); });
        audio.at(st + 2700, function () { audio.noise(0.7, 0.035, 300, 0.9); audio.tone(73, 0.8, 'sawtooth', 0.03); });
        audio.at(st + 4050, function () { audio.tone(80, 0.22, 'sine', 0.08); });
        audio.at(st + 4350, function () { audio.tone(80, 0.22, 'sine', 0.085); });
        audio.at(st + 5200, function () { audio.tone(130.8, 1.25, 'sine', 0.085); audio.tone(196, 1.0, 'triangle', 0.04, 0.05); audio.burst(0, 0.09); });
        audio.at(st + 5550, function () { audio.burst(0, 0.06); });
      } else if (S.mode === '15') {
        audio.at(st + 120, function () { audio.tone(1760, 0.3, 'sine', 0.022); });
        for (var g2 = 0; g2 < 8; g2++) audio.at(st + 650 + g2 * 430, function () { audio.tone(1500 + Math.random() * 500, 0.12, 'triangle', 0.018); });
        audio.at(st + 2350, function () { audio.tone(220, 0.16, 'triangle', 0.03); audio.noise(0.35, 0.035, 700, 0.7); });
        audio.at(st + 3950, function () { audio.noise(0.35, 0.045, 500, 0.7); audio.tone(392, 0.25, 'triangle', 0.035); });
        if (S.names.length > 1 || true) audio.bleat(st + 5050, 430, 0.035);
        audio.at(st + 5350, function () { audio.tone(392, 0.9, 'triangle', 0.04); audio.tone(523, 0.8, 'sine', 0.035, 0.08); });
        audio.at(st + 5500, function () { audio.burst(0, 0.065); });
      }
      /* 百名过眼 · 一瞬凝名：三次近失心跳 + 收束蓄力 + 静半拍 */
      var rs = T.preEnd - 80 - RUSH_DUR;
      for (var ri = 0; ri < RUSH_EVENTS.length; ri++) (function (idx) {
        var et = rs + RUSH_EVENTS[idx];
        audio.at(et + 370, function () {
          audio.tone(66 - idx * 3, 0.18, 'sine', 0.060);
          audio.tone(1305 + idx * 110, 0.07, 'triangle', 0.016);
          audio.noise(0.16, 0.026, 1400 + idx * 320, 1.1);
        });
        audio.at(et + 650, function () { audio.sweep(1450 + idx * 200, 260, 0.30, 'sawtooth', 0.022); });
      })(ri);
      audio.at(rs + 3560, function () { audio.sweep(170, 980, 0.78, 'sine', 0.024); audio.noise(0.78, 0.022, 900, 0.5); });
      audio.at(rs + 4210, function () { audio.tone(48, 0.55, 'sine', 0.075); audio.tone(523, 0.25, 'triangle', 0.018, 0.02); });

      audio.at(T.beam, function () { audio.tone(220, 0.35, 'triangle', 0.05); });
      audio.at(T.hit, function () { audio.tone(523.25, 0.55, 'triangle', 0.055); audio.tone(783.99, 0.45, 'sine', 0.03, 0.05); });
    }

    function render(el) {
      var g = o.ctx, W = S.W, H = S.H;
      g.setTransform(o.dpr || 1, 0, 0, o.dpr || 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, W, H);
      if (!opened) { opened = true; scheduleAudio(); }

      if (S.opener && el < T.openDur) {
        drawOpener(g, S, clamp(el / T.openDur, 0, 1));
        return;
      }

      if (S.mode === '8') {
        drawMainShow(g, S, el, T);
      } else {
        var sceneT = el - T.sceneStart;
        var sceneDur = T.preEnd - T.sceneStart;
        if (sceneT < sceneDur) {
          drawSceneByMode(S.mode, g, S, sceneT / 1000, sceneDur / 1000);
        } else {
          /* 场景落定后的余韵 */
          drawAfterglow(g, S, el, T, sceneT / 1000 - sceneDur / 1000);
        }
      }

      var rushStart = T.preEnd - 80 - RUSH_DUR;
      if (S.rush && el >= rushStart && el <= T.preEnd - 80) {
        drawNameRush(g, S.rush, el - rushStart);
      }

      if (el >= T.preEnd - 80 && el < T.beam) {
        /* 锁榜瞬间轻微压暗 */
        var lk = seg(el, T.preEnd - 80, T.beam);
        g.fillStyle = 'rgba(4,2,1,' + (0.26 * lk).toFixed(3) + ')';
        g.fillRect(0, 0, W, H);
      }
      drawBeams(g, S, el, T);
      if (el >= T.hit) {
        var fl = Math.max(0, 1 - (el - T.hit) / 220);
        if (fl > 0) { g.fillStyle = 'rgba(255,246,224,' + (fl * 0.14).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
      }
      vignette(g, W, H, 0.34);
    }

    return { duration: T.end, render: render, stop: function () { audio.stop(); }, timing: T, state: S };
  }

  window.XY_NY = { version: 2, create: create, createNameRush: createNameRush, drawNameRush: drawNameRush, RUSH_DUR: RUSH_DUR };
})();