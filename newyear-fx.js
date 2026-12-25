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

  /* ---------------- 名字载体通用状态 ---------------- */
  function buildState(o) {
    var W = o.W, H = o.H, narrow = !!o.narrow, mode = String(o.mode);
    var pool = (o.candidates && o.candidates.length ? o.candidates : o.names).slice();
    if (!pool.length) pool = o.names.slice();
    var cnt = narrow ? 9 : 16;
    if (mode === '14') cnt = narrow ? 8 : 12;
    var items = [];
    for (var i = 0; i < cnt; i++) {
      var raw = String(pool[i % pool.length] || '');
      var label = raw.length > 10 ? raw.slice(0, 9) + '…' : raw;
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
    var nearSrc = (o.candidates && o.candidates.length ? o.candidates : o.names);
    var near = [];
    for (var nn = 0; nn < 4; nn++) {
      var rnRaw = String(nearSrc.length ? nearSrc[nn % nearSrc.length] : (o.names[0] || ''));
      near.push(rnRaw.length > 10 ? rnRaw.slice(0, 9) + '…' : rnRaw);
    }
    return {
      W: W, H: H, narrow: narrow, mode: mode,
      names: o.names.slice(), candidates: pool,
      targets: o.targets && o.targets.length ? o.targets : [{ x: W / 2, y: H * 0.55 }],
      nameItems: items, sheep: sheep,
      nearNames: near,
      single: (o.names.length <= 1 && (!o.targets || o.targets.length <= 1)),
      opener: !!o.opener, cx: W / 2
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
    function chord(freqs, d, vol, delay) {
      for (var i = 0; i < freqs.length; i++) tone(freqs[i], d * (1 - i * 0.06), i ? 'sine' : 'triangle', (vol || 0.03) * (i ? 0.62 : 1), (delay || 0) + i * 16);
    }
    function impact(f, vol) {
      sweep((f || 80) * 2.0, (f || 80) * 0.52, 0.30, 'sine', (vol || 0.07) * 0.9);
      noise(0.32, (vol || 0.07) * 0.62, 380, 0.5);
    }
    function ambience(ms, every, freq, vol, q) {
      for (var x = 0; x < ms; x += every * (0.7 + Math.random() * 0.65)) {
        noise(0.45 + Math.random() * 0.55, (vol || 0.02) * (0.6 + Math.random() * 0.7), (freq || 600) * (0.78 + Math.random() * 0.46), q || 0.6, x / 1000 + Math.random() * 0.08);
      }
    }
    function sparkle(delay, count, base, vol) {
      for (var i = 0; i < (count || 6); i++) {
        (function (k) {
          at(delay + k * 55 + Math.random() * 40, function () {
            tone((base || 880) * Math.pow(1.085, k % 7), 0.16 + Math.random() * 0.1, k % 2 ? 'sine' : 'triangle', (vol || 0.018) * (1 - k / (count || 6) * 0.5));
          });
        })(i);
      }
    }
    return { at: at, tone: tone, sweep: sweep, noise: noise, bleat: bleat, burst: burst, chord: chord, impact: impact, ambience: ambience, sparkle: sparkle, stop: function () { for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]); timers = []; } };
  }

  /* ---------------- 时间轴（每套各自节奏，不再共用） ---------------- */
  var SCENE_DUR = { '9': 6200, '10': 6200, '11': 6200, '12': 6200, '13': 6200, '14': 6200, '15': 6200 };
  var HANDOFF_DUR = { '9': 1150, '10': 1150, '11': 1150, '12': 1150, '13': 1150, '14': 1150, '15': 1150 };
  function getTiming(mode, opener, n) {
    var start = opener ? 1000 : 0;
    var sceneDur = SCENE_DUR[mode] || 6200;
    var handoffDur = HANDOFF_DUR[mode] || 1180;
    var preEnd = start + sceneDur;
    return {
      openDur: opener ? 1000 : 0,
      sceneStart: start,
      sceneDur: sceneDur,
      preEnd: preEnd,
      handoffDur: handoffDur,
      end: preEnd + handoffDur + 90
    };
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
  /* 标题节奏：开头 1 秒认题，近失阶段退暗，落定时回来 */
  function titleDim(f) {
    var up = eo(seg(f, 0.025, 0.155));
    var d = 1 - 0.74 * seg(f, 0.17, 0.25) + 0.74 * seg(f, 0.87, 0.97);
    return up * clamp(d, 0, 1);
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
    var titleK = titleDim(f) * (S._main ? 0 : 1);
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

    /* 四字吉语：烟中凝字 */
    var titleK = titleDim(f) * (S._main ? 0 : 1);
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
    /* 手卷上下绫边：横向长卷的装裱边 */
    g.fillStyle = 'rgba(92,64,38,0.88)'; g.fillRect(px0, top, vw, 10); g.fillRect(px0, bot - 10, vw, 10);
    g.fillStyle = 'rgba(214,176,112,0.52)'; g.fillRect(px0, top + 10, vw, 1.4); g.fillRect(px0, bot - 11.4, vw, 1.4);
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
    /* 四字与朱印：开头认题，近失退暗，落定回亮 */
    var titleAppear = eo(seg(f, 0.025, 0.155));
    var titleAmp = S._main ? 0 : (1 - 0.74 * seg(f, 0.17, 0.25) + 0.74 * seg(f, 0.87, 0.97));
    if (titleAppear > 0 && titleAmp > 0) {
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
        var ca = clamp(titleAppear * 4.6 - c2, 0, 1);
        if (ca > 0.01) {
          g.globalAlpha = eo(ca) * titleAmp;
          g.fillText(chs[c2], curX + widths[c2] / 2, ty + (1 - eo(ca)) * 12);
        }
        curX += widths[c2] + fs * 0.15;
      }
      g.restore();
      /* 飞白笔势 */
      var ul = eo(titleAppear);
      g.save(); g.strokeStyle = 'rgba(28,21,15,' + (0.62 * ul * titleAmp).toFixed(3) + ')';
      g.lineWidth = Math.max(2, fs * 0.045); g.lineCap = 'round';
      g.beginPath(); g.moveTo(tx - totalW * 0.46, ty + fs * 0.68);
      g.quadraticCurveTo(tx, ty + fs * 0.78, tx + totalW * 0.46, ty + fs * 0.64); g.stroke();
      g.restore();
      /* 朱印 */
      var sealK = eback(seg(f, 0.12, 0.20)) * titleAmp;
      if (sealK > 0) {
        var ss = Math.max(24, fs * 0.62);
        var sx2 = tx + totalW * 0.38, sy2 = ty + fs * 0.92;
        g.save(); g.translate(sx2, sy2); g.rotate(0.07); g.scale(sealK, sealK);
        g.globalAlpha = 0.92 * titleAmp;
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
    drawSailBoat(g, bx, by, bs, rot, t, wind, sailK, titleDim(f));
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

  function drawSailBoat(g, bx, by, bs, rot, t, wind, alpha, titleA) {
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
    /* 帆上 2027 + 四字：开头亮起，近失时退暗，落定回亮 */
    var keepA = g.globalAlpha;
    var ta = clamp(titleA == null ? 1 : titleA, 0, 1);
    g.globalAlpha = keepA * ta;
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
    g.globalAlpha = keepA;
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
    var beatStitch = 0.36 * eo(seg(f, 0.21, 0.325)) + 0.36 * eo(seg(f, 0.345, 0.45)) + 0.28 * eo(seg(f, 0.465, 0.56));
    var rep = clamp(beatStitch, 0, 1);
    var repE = rep;
    var gapW = (narrow ? 62 : 108) * (1 - repE * 0.90);
    var gapL = gapX - gapW / 2, gapR = gapX + gapW / 2;
    /* 羊圈暖光 */
    var warmK = eo(seg(f, 0.58, 0.80));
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

    /* 四字 */
    var titleK = titleDim(f) * (S._main ? 0 : 1);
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
    if (f < 0.21) sec = 57;
    else if (f < 0.345) sec = 58;
    else if (f < 0.465) sec = 59;
    else if (f < 0.74) sec = 59;
    else if (f < 0.86) sec = 59 + eo(seg(f, 0.74, 0.86));
    else sec = 60;
    /* 石英秒针：到点瞬间跳一格，不拖泥带水 */
    var secMod = mod(Math.floor(sec + 0.0001), 60) + 0.012;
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
    var titleK = titleDim(f) * (S._main ? 0 : 1);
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

    /* 跟拍领头小羊：雪地前景一只小羊带路，取景框与聚光跟着它跑 */
    var followK = seg(f, 0.10, 0.22) * (1 - seg(f, 0.58, 0.66));
    if (followK > 0.01) {
      var fkX = lerp(W * 0.07, W * 0.84, eio(seg(f, 0.12, 0.62)));
      var fkY = H * (narrow ? 0.805 : 0.79) + Math.sin(t * 4.6) * (narrow ? 5 : 8);
      glow(g, fkX, fkY, narrow ? 80 : 128, [255, 224, 164], 0.22 * followK);
      /* 聚光光锥 */
      g.save();
      g.globalCompositeOperation = 'lighter';
      var cone = g.createLinearGradient(0, H * 0.25, 0, fkY + 20);
      cone.addColorStop(0, 'rgba(255,236,188,0)'); cone.addColorStop(0.68, 'rgba(255,226,166,' + (0.10 * followK).toFixed(3) + ')'); cone.addColorStop(1, 'rgba(255,226,166,0)');
      g.fillStyle = cone;
      g.beginPath(); g.moveTo(fkX - 18, H * 0.24); g.lineTo(fkX + 18, H * 0.24); g.lineTo(fkX + (narrow ? 60 : 92), fkY + 16); g.lineTo(fkX - (narrow ? 60 : 92), fkY + 16); g.closePath(); g.fill();
      g.restore();
      /* 雪沫蹄花 */
      for (var pf = 0; pf < 9; pf++) {
        var pfx = fkX - (narrow ? 26 : 42) - pf * (narrow ? 12 : 18);
        var pfy = fkY + (narrow ? 14 : 20) + Math.sin(pf * 1.9 + t * 6) * 5;
        g.fillStyle = 'rgba(236,246,255,' + ((0.30 - pf * 0.026) * followK).toFixed(3) + ')';
        g.beginPath(); g.arc(pfx, pfy, (narrow ? 2 : 3.2) * (1 - pf * 0.06), 0, TAU); g.fill();
      }
      littleSheep(g, fkX, fkY, narrow ? 21 : 31, 1, followK, 1, 0.16, t, 0);
      /* 跟拍取景框 */
      var fbw = narrow ? 38 : 58, fbh = narrow ? 26 : 40;
      g.save();
      g.strokeStyle = 'rgba(255,232,184,' + (0.66 * followK).toFixed(3) + ')'; g.lineWidth = 1.8; g.lineCap = 'round';
      var fc = narrow ? 7 : 11;
      for (var ux = -1; ux <= 1; ux += 2) for (var uy = -1; uy <= 1; uy += 2) {
        g.beginPath(); g.moveTo(fkX + ux * fbw - ux * fc, fkY - 4 + uy * fbh); g.lineTo(fkX + ux * fbw, fkY - 4 + uy * fbh); g.lineTo(fkX + ux * fbw, fkY - 4 + uy * fbh - uy * fc); g.stroke();
      }
      g.fillStyle = 'rgba(255,232,184,' + (0.8 * followK).toFixed(3) + ')';
      g.beginPath(); g.arc(fkX + fbw + 5, fkY - 4 - fbh, 3, 0, TAU); g.fill();
      g.restore();
    }
    /* 群羊剪影收束：百羊化成一线剪影，卷进同心结中心，交给红绸引榜 */
    var morphK = seg(f, 0.64, 0.78);
    if (morphK > 0 && morphK < 1) {
      var mn = narrow ? 12 : 18;
      var mkE = eio(morphK);
      for (var mi = 0; mi < mn; mi++) {
        var ma = mi / mn * TAU + hash(mi * 3.1);
        var mr = lerp(ringR * (1.25 + hash(mi * 2.3) * 0.25), narrow ? 12 : 20, mkE);
        var mx3 = cx + Math.cos(ma) * mr * 1.08;
        var my3 = cy + Math.sin(ma) * mr * 0.46 + (1 - mkE) * Math.sin(t * 5 + mi) * 6;
        var msz = (narrow ? 8 : 12) * (0.7 + hash(mi * 4.1) * 0.7) * (1 - mkE * 0.62);
        var mdir = Math.cos(ma + Math.PI / 2) > 0 ? 1 : -1;
        g.save(); g.globalAlpha = 0.52 * Math.sin(morphK * Math.PI);
        littleSheep(g, mx3, my3, msz, mdir, 1, mi % 3 === 0 ? 1 : 0, 0.05, t, mi * 1.7);
        g.restore();
        g.strokeStyle = 'rgba(255,224,166,' + (0.22 * Math.sin(morphK * Math.PI)).toFixed(3) + ')'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(mx3, my3); g.lineTo(cx + Math.cos(ma) * 12, cy + Math.sin(ma) * 6); g.stroke();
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
    var titleK = titleDim(f) * (S._main ? 0 : 1);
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

/* ---------------- 七套专属引榜过渡（没有通用光条，每套用自己的物件收束） ---------------- */
  function handPaperCut(g, S, ht, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2, cy = H * 0.45;
    var p = clamp(ht / dur, 0, 1);
    var R = Math.min(W * (narrow ? 0.34 : 0.23), H * 0.30);
    g.fillStyle = 'rgba(18,4,3,' + (0.18 * eo(p)).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
    /* 纸屑向中心聚拢 */
    var conv = eo(seg(p, 0, 0.44));
    for (var i = 0; i < 30; i++) {
      var a = hash(i * 3.7 + 1) * TAU, r0 = Math.max(W, H) * (0.36 + hash(i * 5.1) * 0.24);
      var r = r0 * (1 - conv * 0.86);
      var px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.8;
      var aa = (1 - seg(p, 0.42, 0.66)) * (0.55 + 0.35 * hash(i * 2.3));
      if (aa <= 0.01) continue;
      g.save(); g.translate(px, py); g.rotate(p * 7 + i); g.globalAlpha = aa;
      g.fillStyle = i % 3 ? 'rgba(214,54,36,0.9)' : 'rgba(255,212,136,0.9)';
      g.beginPath(); g.moveTo(-5, -3); g.lineTo(5, -2); g.lineTo(2, 5); g.closePath(); g.fill();
      g.restore();
    }
    var lit = eo(seg(p, 0.16, 0.54));
    glow(g, cx, cy, R * 2.5 * (0.55 + lit * 0.6), [255, 196, 112], 0.16 + 0.30 * lit);
    var open = eio(seg(p, 0.14, 0.56));
    var shift = open * R * 0.88;
    var doorA = 1 - seg(p, 0.44, 0.68);
    /* 门后红纸榜：金框、暗纹、空白处等大屏接手 */
    var scrollW = narrow ? W * 0.46 : R * 0.82;
    var scrollH = H * 0.74;
    var stTop = H * 0.08;
    var un = eio(seg(p, 0.18, 0.64));
    g.save();
    g.beginPath(); g.arc(cx, cy, R * 0.94, 0, TAU); g.clip();
    g.fillStyle = 'rgba(255,224,160,' + (0.20 + 0.32 * lit).toFixed(3) + ')';
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (un > 0.01) {
      var visH = scrollH * un;
      var sg = g.createLinearGradient(cx - scrollW / 2, 0, cx + scrollW / 2, 0);
      sg.addColorStop(0, '#8f1a13'); sg.addColorStop(0.48, '#c12a1d'); sg.addColorStop(1, '#8a1710');
      g.fillStyle = sg; g.fillRect(cx - scrollW / 2, stTop, scrollW, visH);
      g.strokeStyle = 'rgba(255,218,148,0.86)'; g.lineWidth = narrow ? 2 : 3;
      g.strokeRect(cx - scrollW / 2 + 5, stTop + 4, scrollW - 10, Math.max(0, visH - 8));
      g.strokeStyle = 'rgba(255,218,148,0.36)'; g.lineWidth = 1;
      g.strokeRect(cx - scrollW / 2 + 11, stTop + 10, scrollW - 22, Math.max(0, visH - 20));
      /* 金色暗纹：如意云头与羊角 */
      if (visH > 40) {
        for (var d = 0; d < 5; d++) {
          var dy = stTop + 34 + d * (scrollH - 60) / 5;
          if (dy > stTop + visH - 14) break;
          g.strokeStyle = 'rgba(255,214,140,0.24)'; g.lineWidth = 1.4;
          g.beginPath(); g.arc(cx - 16, dy, 10, 0.4, Math.PI * 1.7); g.stroke();
          g.beginPath(); g.arc(cx + 16, dy, 10, Math.PI * 1.3, Math.PI * 2.6); g.stroke();
        }
      }
      /* 底轴 */
      if (un > 0.12) {
        g.fillStyle = '#e0b45e';
        rr(g, cx - scrollW / 2 - 9, stTop + visH - 5, scrollW + 18, 10, 5); g.fill();
      }
    }
    g.restore();
    /* 两扇窗花门：各裁半圆，向两边推开，随后散成光屑让出整面红榜 */
    if (doorA > 0.01) for (var side = -1; side <= 1; side += 2) {
      g.save();
      g.globalAlpha = doorA;
      g.beginPath();
      if (side < 0) g.rect(cx - R * 1.4, cy - R * 1.4, R * 1.4, R * 2.8);
      else g.rect(cx, cy - R * 1.4, R * 1.4, R * 2.8);
      g.clip();
      g.translate(cx + side * shift, cy);
      g.rotate(side * open * 0.20);
      var petals = narrow ? 16 : 24;
      g.beginPath();
      for (var pp = 0; pp < petals * 2; pp++) {
        var pa = pp / (petals * 2) * TAU, pr = R * (pp % 2 ? 0.91 : 1.0);
        if (pp === 0) g.moveTo(Math.cos(pa) * pr, Math.sin(pa) * pr); else g.lineTo(Math.cos(pa) * pr, Math.sin(pa) * pr);
      }
      g.closePath();
      var dg = g.createRadialGradient(0, -R * 0.2, R * 0.05, 0, 0, R);
      dg.addColorStop(0, '#c82a1d'); dg.addColorStop(0.65, '#981d15'); dg.addColorStop(1, '#6f120e');
      g.fillStyle = dg; g.fill();
      g.strokeStyle = 'rgba(255,214,140,0.85)'; g.lineWidth = narrow ? 2 : 3; g.stroke();
      g.beginPath(); g.arc(0, 0, R * 0.70, 0, TAU);
      g.strokeStyle = 'rgba(255,214,140,0.5)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#8f1912'; g.beginPath(); g.arc(0, 0, R * 0.64, 0, TAU); g.fill();
      g.fillStyle = '#ffe4ac'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 ' + (R * 0.50).toFixed(1) + 'px ' + FONT;
      g.fillText('福', 0, R * 0.02);
      g.restore();
    }
    /* 开榜飞金 */
    var fl = seg(p, 0.78, 1);
    if (fl > 0) {
      glow(g, cx, cy, R * (1.4 + fl * 1.6), [255, 220, 154], 0.32 * (1 - fl));
      g.fillStyle = 'rgba(255,240,210,' + (0.18 * (1 - fl)).toFixed(3) + ')';
      g.fillRect(0, 0, W, H);
    }
  }

  function handBBQ(g, S, ht, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    var p = clamp(ht / dur, 0, 1);
    g.fillStyle = 'rgba(10,5,2,' + (0.20 * eo(p)).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
    var flare = seg(p, 0, 0.30);
    glow(g, cx, H * 0.64, H * 0.52 * (0.55 + flare * 0.55), [255, 132, 54], 0.30 * flare * (1 - seg(p, 0.86, 1) * 0.35));
    /* 火星上窜 */
    for (var i = 0; i < (narrow ? 24 : 42); i++) {
      var sp = hash(i * 3.1 + 2), age = mod(p * (1.2 + sp) + hash(i * 5.7), 1);
      var ex = cx + (hash(i * 7.3) - 0.5) * W * 0.82;
      var ey = H * 0.70 - age * H * 0.62;
      var ea = Math.sin(age * Math.PI) * 0.85;
      g.fillStyle = i % 3 ? 'rgba(255,166,70,' + ea.toFixed(3) + ')' : 'rgba(255,230,160,' + ea.toFixed(3) + ')';
      g.fillRect(ex + Math.sin(age * 9 + i) * 8, ey, 2 + sp * 2.4, 2 + sp * 2.4);
    }
    /* 铁签抬起、翻面，木牌亮出 */
    var count = narrow ? 4 : 5;
    var lift = eo(seg(p, 0.10, 0.60));
    var spread = eo(seg(p, 0.45, 0.86));
    var tagYBase = H * (narrow ? 0.40 : 0.40);
    for (var k = 0; k < count; k++) {
      var off = k - (count - 1) / 2;
      var sx0 = cx + off * W * 0.075, sy0 = H * 0.88;
      var tagX = cx + off * (narrow ? W * 0.19 : W * 0.145) * spread + (1 - spread) * W * 0.06 * off;
      var tY = lerp(H * 0.88, tagYBase + Math.abs(off) * H * 0.035, lift);
      var tx = lerp(sx0, tagX, lift);
      var ty = tY;
      var dirx = tx - sx0, diry = ty - sy0, dl = Math.sqrt(dirx * dirx + diry * diry) || 1;
      g.save();
      g.strokeStyle = 'rgba(206,204,196,0.9)'; g.lineWidth = narrow ? 2.2 : 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx0, sy0); g.lineTo(tx, ty); g.stroke();
      g.strokeStyle = 'rgba(255,246,220,0.45)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(sx0, sy0); g.lineTo(tx, ty); g.stroke();
      /* 签身留一枚小铜环，抬签时滑向上端 */
      var rgx = lerp(sx0, tx, 0.72), rgy = lerp(sy0, ty, 0.72);
      g.restore();
      g.save();
      g.strokeStyle = 'rgba(255,208,132,0.82)'; g.lineWidth = 2;
      g.beginPath(); g.arc(rgx, rgy, 4, 0, TAU); g.stroke();
      g.restore();
      /* 木牌翻面亮出 */
      var flipIn = eo(seg(p, 0.44 + k * 0.035, 0.80 + k * 0.025));
      var flip = Math.cos((1 - flipIn) * Math.PI * 0.5);
      if (flip < 0.04) continue;
      var tw = narrow ? 66 : 110, th = narrow ? 35 : 50;
      g.save();
      g.translate(tx, ty); g.rotate((k - (count - 1) / 2) * 0.045);
      g.scale(flip, 1);
      glow(g, 0, 0, tw * 0.9, [255, 170, 84], 0.24 * flipIn);
      var wg = g.createLinearGradient(0, -th / 2, 0, th / 2);
      wg.addColorStop(0, '#8e5a2c'); wg.addColorStop(1, '#4a2712');
      g.fillStyle = wg; rr(g, -tw / 2, -th / 2, tw, th, 7); g.fill();
      g.strokeStyle = 'rgba(255,214,150,0.72)'; g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = 'rgba(48,20,8,0.85)'; g.lineWidth = 1.2;
      rr(g, -tw / 2 + 6, -th / 2 + 6, tw - 12, th - 12, 4); g.stroke();
      /* 牌面留白刻纹，等大屏接名 */
      for (var ln = -1; ln <= 1; ln++) {
        g.fillStyle = 'rgba(255,222,160,' + (0.34 + 0.14 * flipIn).toFixed(3) + ')';
        g.fillRect(-tw * 0.26, ln * th * 0.17 - 1.5, tw * 0.52 * (ln === 0 ? 1 : 0.7), 3);
      }
      g.restore();
    }
    /* 青烟绕签 */
    for (var sm = 0; sm < (narrow ? 4 : 6); sm++) {
      var sx = cx + (sm - (narrow ? 1.5 : 2.5)) * W * 0.11;
      g.strokeStyle = 'rgba(230,224,210,' + ((0.10 + 0.06 * Math.sin(p * 6 + sm)) * (1 - p * 0.5)).toFixed(3) + ')';
      g.lineWidth = narrow ? 9 : 14; g.lineCap = 'round';
      g.beginPath();
      for (var q = 0; q <= 10; q++) {
        var yy = H * 0.55 - q * H * 0.035;
        var xx = sx + Math.sin(q * 0.8 + p * 4 + sm) * (10 + q * 2.6);
        if (q === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
      }
      g.stroke();
    }
    var fl = seg(p, 0.82, 1);
    if (fl > 0) {
      glow(g, cx, H * 0.5, W * 0.5 * (0.6 + fl), [255, 168, 84], 0.24 * (1 - fl));
      g.fillStyle = 'rgba(255,232,196,' + (0.14 * (1 - fl)).toFixed(3) + ')';
      g.fillRect(0, 0, W, H);
    }
  }

  function handInk(g, S, ht, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    var p = clamp(ht / dur, 0, 1);
    g.fillStyle = 'rgba(18,13,8,' + (0.16 * eo(p)).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
    var ext = eio(seg(p, 0, 0.52));
    var left = lerp(W * 0.18, W * (narrow ? 0.045 : 0.055), ext);
    var right = lerp(W * 0.82, W * (narrow ? 0.955 : 0.945), ext);
    var top = H * 0.14, bot = H * 0.86;
    /* 宣纸展开 */
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10;
    var pg = g.createLinearGradient(0, top, 0, bot);
    pg.addColorStop(0, '#f4e8cf'); pg.addColorStop(0.5, '#ead9b8'); pg.addColorStop(1, '#d5bd94');
    g.fillStyle = pg; rr(g, left, top, right - left, bot - top, 5); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    /* 纸纤维与淡墨远山 */
    var fib = 34;
    for (var f = 0; f < fib; f++) {
      g.fillStyle = 'rgba(120,84,44,' + (0.04 + hash(f * 2.1) * 0.05).toFixed(3) + ')';
      var fy = top + 16 + hash(f * 4.7) * (bot - top - 32);
      g.fillRect(left + 18 + hash(f * 3.3) * Math.max(1, right - left - 80), fy, 24 + hash(f) * 70, 1);
    }
    g.fillStyle = 'rgba(80,72,58,0.09)';
    g.beginPath(); g.moveTo(left, top + (bot - top) * 0.68);
    for (var m = 0; m <= 10; m++) g.lineTo(lerp(left, right, m / 10), top + (bot - top) * (0.62 + hash(m * 2.3) * 0.10));
    g.lineTo(right, bot); g.lineTo(left, bot); g.closePath(); g.fill();
    /* 左右木轴 */
    var rw = narrow ? 9 : 15;
    var rg = g.createLinearGradient(0, top, 0, bot);
    rg.addColorStop(0, '#3a2110'); rg.addColorStop(0.5, '#8f5d2c'); rg.addColorStop(1, '#3a2110');
    g.fillStyle = rg;
    rr(g, left - rw, top - 8, rw * 2, bot - top + 16, rw); g.fill();
    rr(g, right - rw, top - 8, rw * 2, bot - top + 16, rw); g.fill();
    g.fillStyle = '#dcb062';
    rr(g, left - rw * 1.15, top - 15, rw * 2.3, 10, 4); g.fill();
    rr(g, left - rw * 1.15, bot + 5, rw * 2.3, 10, 4); g.fill();
    rr(g, right - rw * 1.15, top - 15, rw * 2.3, 10, 4); g.fill();
    rr(g, right - rw * 1.15, bot + 5, rw * 2.3, 10, 4); g.fill();
    /* 一笔横扫，底留墨痕 */
    var bk = eio(seg(p, 0.18, 0.58));
    if (bk > 0) {
      var x0 = left + (right - left) * 0.10, x1 = right - (right - left) * 0.10;
      var xh = lerp(x0, x1, bk), yh = H * 0.36 + Math.sin(bk * Math.PI) * H * 0.02;
      g.save();
      g.globalAlpha = 0.86;
      var inkG = g.createLinearGradient(x0, 0, xh, 0);
      inkG.addColorStop(0, 'rgba(28,20,14,0.10)');
      inkG.addColorStop(0.55, 'rgba(28,20,14,0.75)');
      inkG.addColorStop(1, 'rgba(24,17,12,0.96)');
      g.strokeStyle = inkG; g.lineCap = 'round';
      for (var st = 0; st < 4; st++) {
        g.lineWidth = (narrow ? 4 : 7) + st * (narrow ? 2.4 : 4.2);
        g.beginPath();
        g.moveTo(x0, yh + st * 1.5);
        g.bezierCurveTo(lerp(x0, xh, 0.35), yh - 10 + st, lerp(x0, xh, 0.7), yh + 9 - st, xh, yh - st * 0.6);
        g.stroke();
      }
      g.restore();
      /* 飞白破笔 */
      for (var dr = 0; dr < 14; dr++) {
        var dx = xh - dr * (narrow ? 6 : 10) - 4;
        var dh = (0.6 + hash(dr * 3.1) * 2.6);
        g.fillStyle = 'rgba(244,232,208,' + (0.32 + 0.3 * hash(dr * 5.7)).toFixed(3) + ')';
        g.fillRect(dx, yh + (hash(dr * 7.3) - 0.5) * 18, dh * 2.2, dh);
      }
      /* 笔头 */
      var bx = xh + (narrow ? 8 : 18), by = yh - 4;
      g.save(); g.translate(bx, by); g.rotate(-0.48);
      g.fillStyle = '#2a1a10'; rr(g, 0, -4, narrow ? 58 : 86, 8, 4); g.fill();
      g.fillStyle = '#d9ad5a'; rr(g, 4, -5, 12, 10, 3); g.fill();
      g.fillStyle = '#201711';
      g.beginPath(); g.moveTo(-2, -7); g.quadraticCurveTo(-24, -10, -30, 0); g.quadraticCurveTo(-24, 10, -2, 7); g.closePath(); g.fill();
      g.restore();
    }
    /* 竖列墨笔留白，等大屏题名 */
    var colK = seg(p, 0.46, 0.78);
    if (colK > 0) {
      var cols = narrow ? 2 : 3;
      for (var c = 0; c < cols; c++) {
        var cxk = cx + (c - (cols - 1) / 2) * (narrow ? W * 0.17 : W * 0.12);
        var ck = eo(seg(colK, c * 0.12, 0.55 + c * 0.12));
        var colTop = H * 0.48, colH = (H * 0.27) * ck;
        g.strokeStyle = 'rgba(30,21,14,0.74)'; g.lineCap = 'round';
        g.lineWidth = narrow ? 5 : 7;
        g.beginPath(); g.moveTo(cxk, colTop); g.lineTo(cxk + Math.sin(c * 2.1) * 2, colTop + colH); g.stroke();
        g.strokeStyle = 'rgba(30,21,14,0.32)'; g.lineWidth = narrow ? 2 : 3;
        g.beginPath(); g.moveTo(cxk + 6, colTop + 8); g.lineTo(cxk + 6, colTop + colH * 0.86); g.stroke();
      }
    }
    /* 朱印重重落下 */
    var se = eo(seg(p, 0.62, 0.82));
    if (se > 0) {
      var sw = narrow ? 56 : 74;
      var sc = lerp(1.7, 1, se);
      g.save();
      g.translate(cx, H * 0.77); g.rotate(-0.07); g.scale(sc, sc);
      g.globalAlpha = clamp(se * 1.4, 0, 1);
      g.fillStyle = '#a3241a'; rr(g, -sw / 2, -sw / 2, sw, sw, 7); g.fill();
      g.strokeStyle = 'rgba(255,226,196,0.72)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#ffecdc'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 ' + (sw * 0.29).toFixed(1) + 'px ' + FONT;
      g.fillText('中', -sw * 0.15, -sw * 0.17); g.fillText('奖', sw * 0.16, sw * 0.19);
      g.restore();
      /* 印外飞墨 */
      for (var sp = 0; sp < 10; sp++) {
        var sa = hash(sp * 3.7) * TAU, sr = sw * (0.75 + hash(sp * 5.3) * 0.65) * eo(seg(p, 0.64, 0.9));
        g.fillStyle = 'rgba(30,21,14,' + (0.38 * (1 - seg(p, 0.82, 1))).toFixed(3) + ')';
        g.beginPath(); g.arc(cx + Math.cos(sa) * sr, H * 0.77 + Math.sin(sa) * sr * 0.7, 1.5 + hash(sp) * 2.6, 0, TAU); g.fill();
      }
    }
    g.restore();
    var fl = seg(p, 0.86, 1);
    if (fl > 0) {
      glow(g, cx, H * 0.55, W * 0.5 * (0.6 + fl * 0.8), [255, 232, 190], 0.20 * (1 - fl));
    }
  }

  function handSail(g, S, ht, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    var p = clamp(ht / dur, 0, 1);
    /* 浪涌压到画面下方 */
    var wv = eio(seg(p, 0, 0.45));
    g.save();
    var wg = g.createLinearGradient(0, H * 0.62, 0, H);
    wg.addColorStop(0, 'rgba(18,86,118,' + (0.46 * wv).toFixed(3) + ')');
    wg.addColorStop(1, 'rgba(4,22,38,' + (0.86 * wv).toFixed(3) + ')');
    g.fillStyle = wg;
    g.beginPath(); g.moveTo(0, H + 2);
    for (var wx = 0; wx <= W; wx += 16) {
      var wy = H * 0.78 + Math.sin(wx * 0.013 + p * 4) * 18 + Math.sin(wx * 0.031 - p * 2) * 7 - wv * 36;
      g.lineTo(wx, wy);
    }
    g.lineTo(W, H + 2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(218,242,250,' + (0.38 * wv).toFixed(3) + ')'; g.lineWidth = 2;
    for (var fw = 0; fw < 3; fw++) {
      g.beginPath();
      for (var fx = 0; fx <= W; fx += 18) {
        var fy2 = H * (0.79 + fw * 0.055) + Math.sin(fx * 0.013 + p * 4 + fw) * 14 - wv * 36;
        if (fx === 0) g.moveTo(fx, fy2); else g.lineTo(fx, fy2);
      }
      g.stroke();
    }
    for (var sp = 0; sp < (narrow ? 20 : 36); sp++) {
      var sx = cx + Math.sin(p * 5 + sp) * W * 0.22 + (hash(sp * 3.1) - 0.5) * W * 0.26;
      var sy = H * 0.72 - Math.abs(Math.sin(p * 6 + sp * 1.7)) * H * 0.20 * wv;
      g.fillStyle = 'rgba(232,248,255,' + (0.55 * wv * (1 - p * 0.35)).toFixed(3) + ')';
      g.beginPath(); g.arc(sx, sy, 1.5 + hash(sp) * 2.6, 0, TAU); g.fill();
    }
    g.restore();
    /* 主帆三幅展开 */
    var unf = eio(seg(p, 0.10, 0.62));
    var mastTop = H * 0.09, mastBot = H * 0.80;
    g.strokeStyle = '#3c2514'; g.lineWidth = narrow ? 5 : 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, mastTop); g.lineTo(cx, mastBot); g.stroke();
    g.strokeStyle = 'rgba(255,220,160,0.38)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(cx - 2, mastTop + 8); g.lineTo(cx - 2, mastBot - 8); g.stroke();
    var topW = (narrow ? W * 0.34 : W * 0.22) * unf;
    var botW = (narrow ? W * 0.76 : W * 0.58) * unf;
    var sTop = H * 0.16, sBot = H * 0.70;
    var panels = 3;
    for (var k = 0; k < panels; k++) {
      var u0 = k / panels, u1 = (k + 1) / panels;
      var gap = (k > 0 ? 3 : 0);
      var xt0 = cx - topW / 2 + topW * u0 + gap, xt1 = cx - topW / 2 + topW * u1;
      var xb0 = cx - botW / 2 + botW * u0 + gap + (k - 1) * 3 * unf, xb1 = cx - botW / 2 + botW * u1 + (k - 1) * 3 * unf;
      g.beginPath();
      g.moveTo(xt0, sTop);
      g.lineTo(xt1, sTop);
      g.quadraticCurveTo(xt1 + (xb1 - xt1) * 0.50, (sTop + sBot) * 0.52, xb1, sBot + Math.sin(p * 5 + k) * 4);
      g.quadraticCurveTo((xb0 + xb1) / 2, sBot + 22, xb0, sBot + Math.sin(p * 5 + k + 1) * 4);
      g.quadraticCurveTo(xt0 + (xb0 - xt0) * 0.52, (sTop + sBot) * 0.52, xt0, sTop);
      g.closePath();
      var cg = g.createLinearGradient(xt0, sTop, xb1, sBot);
      if (k === 1) { cg.addColorStop(0, '#fff8e4'); cg.addColorStop(0.55, '#f1dfb8'); cg.addColorStop(1, '#d6b886'); }
      else { cg.addColorStop(0, '#f6ecd2'); cg.addColorStop(0.6, '#e4cca0'); cg.addColorStop(1, '#c5a574'); }
      g.globalAlpha = 0.96;
      g.fillStyle = cg; g.fill();
      g.strokeStyle = 'rgba(92,62,32,0.5)'; g.lineWidth = 2; g.stroke();
      g.globalAlpha = 1;
      /* 帆缝与风褶 */
      g.strokeStyle = 'rgba(120,86,46,0.32)'; g.lineWidth = 1.2;
      for (var s = 1; s < 4; s++) {
        var sy0 = lerp(sTop, sBot, s / 4);
        g.beginPath(); g.moveTo(lerp(xt0, xb0, s / 4) + 8, sy0); g.lineTo(lerp(xt1, xb1, s / 4) - 8, sy0); g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,244,0.34)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(xt0 + 10, sTop + 20); g.quadraticCurveTo((xt0 + xb0) / 2, (sTop + sBot) * 0.5, xb0 + 12, sBot - 24); g.stroke();
    }
    /* 帆上金字，随帆鼓起 */
    if (unf > 0.35) {
      g.save();
      g.globalAlpha = (unf - 0.35) / 0.65 * 0.66;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#7c3b1d';
      g.font = '800 ' + (narrow ? 30 : 54) + 'px Georgia,serif';
      g.fillText('2027', cx, H * 0.34);
      g.font = '700 ' + (narrow ? 16 : 26) + 'px ' + FONT;
      g.fillText('扬 帆 起 航', cx, H * 0.44);
      g.restore();
    }
    /* 缆绳 */
    g.strokeStyle = 'rgba(226,190,124,0.8)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx - 4, sTop + 6); g.quadraticCurveTo(cx - botW * 0.30, H * 0.45, cx - botW * 0.48, sBot + 2); g.stroke();
    g.beginPath(); g.moveTo(cx + 4, sTop + 6); g.quadraticCurveTo(cx + botW * 0.30, H * 0.45, cx + botW * 0.48, sBot + 2); g.stroke();
    /* 海鸥 */
    for (var gu = 0; gu < 3; gu++) {
      var gx = cx + (gu - 1) * W * 0.22 + p * W * 0.07 * (gu % 2 ? 1 : -1);
      var gy = H * (0.22 + gu * 0.05);
      var gf = 0.6 + 0.4 * Math.sin(p * 14 + gu);
      g.strokeStyle = 'rgba(240,246,250,0.72)'; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(gx - 12, gy); g.quadraticCurveTo(gx - 5, gy - 8 * gf, gx, gy); g.quadraticCurveTo(gx + 5, gy - 8 * gf, gx + 12, gy); g.stroke();
    }
    var fl = seg(p, 0.84, 1);
    if (fl > 0) {
      glow(g, cx, H * 0.46, W * 0.48 * (0.7 + fl * 0.6), [255, 236, 196], 0.22 * (1 - fl));
      g.fillStyle = 'rgba(246,250,255,' + (0.12 * (1 - fl)).toFixed(3) + ')';
      g.fillRect(0, 0, W, H);
    }
  }

  function handFence(g, S, ht, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    var p = clamp(ht / dur, 0, 1);
    g.fillStyle = 'rgba(4,10,20,' + (0.16 * eo(p)).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
    var bk = eo(seg(p, 0.04, 0.48));
    var boards = 3;
    var bw = narrow ? W * 0.25 : W * 0.235, gap = narrow ? 7 : 12;
    var total = boards * bw + (boards - 1) * gap;
    var bx0 = cx - total / 2;
    var bh = H * (narrow ? 0.25 : 0.22);
    var by0 = H * 0.51 - bh / 2;
    var sep = eio(seg(p, 0.66, 0.92));
    for (var b = 0; b < boards; b++) {
      var bx = bx0 + b * (bw + gap);
      var bxx = bx + (b - 1) * 12 * sep;
      var byy = by0 + (b - 1) * 9 * sep;
      var fl = eo(seg(p, 0.04 + b * 0.035, 0.42 + b * 0.04));
      if (fl <= 0) continue;
      g.save();
      g.translate(bxx + bw / 2, byy + bh / 2); g.scale(1, lerp(0.18, 1, fl)); g.translate(-(bxx + bw / 2), -(byy + bh / 2));
      g.globalAlpha = clamp(fl * 1.3, 0, 1);
      var wk = g.createLinearGradient(0, byy, 0, byy + bh);
      wk.addColorStop(0, '#8a5a34'); wk.addColorStop(0.18, '#603a1f'); wk.addColorStop(0.8, '#3f2413'); wk.addColorStop(1, '#2a170c');
      g.fillStyle = wk; rr(g, bxx, byy, bw, bh, narrow ? 7 : 10); g.fill();
      g.strokeStyle = 'rgba(255,216,156,0.38)'; g.lineWidth = 1.6; g.stroke();
      /* 木纹、霜边与钉眼 */
      g.strokeStyle = 'rgba(24,12,6,0.34)'; g.lineWidth = 1.2;
      for (var gr = 0; gr < 4; gr++) {
        var gy = byy + bh * (0.18 + gr * 0.20);
        g.beginPath(); g.moveTo(bxx + 8, gy);
        g.bezierCurveTo(bxx + bw * 0.32, gy + (hash(gr + b * 3.1) - 0.5) * 8, bxx + bw * 0.68, gy - (hash(gr * 2.3 + b) - 0.5) * 8, bxx + bw - 8, gy); g.stroke();
      }
      g.fillStyle = 'rgba(236,244,255,0.64)';
      g.beginPath(); g.ellipse(bxx + bw / 2, byy + 3, bw * 0.44, 3.4, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(26,14,8,0.8)';
      g.beginPath(); g.arc(bxx + 9, byy + 10, 2.2, 0, TAU); g.fill();
      g.beginPath(); g.arc(bxx + bw - 9, byy + 10, 2.2, 0, TAU); g.fill();
      g.beginPath(); g.arc(bxx + 9, byy + bh - 10, 2.2, 0, TAU); g.fill();
      g.beginPath(); g.arc(bxx + bw - 9, byy + bh - 10, 2.2, 0, TAU); g.fill();
      g.restore();
    }
    /* 金线穿针走之字，逐针把木牌缝住 */
    var stK = eio(seg(p, 0.16, 0.78));
    var sx0 = bx0 - 12, sx1 = bx0 + total + 12;
    var nSt = narrow ? 12 : 18;
    var pts = [];
    for (var s = 0; s <= nSt; s++) {
      var u = s / nSt;
      pts.push({ x: lerp(sx0, sx1, u), y: H * 0.51 + (s % 2 ? -1 : 1) * bh * 0.32 + Math.sin(s * 1.7) * 3 });
    }
    var headIdx = stK * nSt;
    var hi = Math.min(nSt - 1, Math.floor(headIdx));
    var hf = headIdx - hi;
    var hx = lerp(pts[hi].x, pts[hi + 1].x, hf), hy = lerp(pts[hi].y, pts[hi + 1].y, hf);
    g.save();
    g.strokeStyle = 'rgba(255,222,150,0.94)'; g.lineWidth = narrow ? 2.4 : 3.2; g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = 'rgba(255,190,90,0.7)'; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
    for (var q = 1; q <= hi; q++) g.lineTo(pts[q].x, pts[q].y);
    g.lineTo(hx, hy); g.stroke();
    g.restore();
    /* 针眼 */
    for (var q2 = 0; q2 <= hi; q2++) {
      g.fillStyle = 'rgba(30,16,8,0.8)'; g.beginPath(); g.arc(pts[q2].x, pts[q2].y, 2.4, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,226,166,0.8)'; g.beginPath(); g.arc(pts[q2].x - 1, pts[q2].y - 1, 0.9, 0, TAU); g.fill();
    }
    /* 金针走到当前针位 */
    if (stK < 1) {
      var ang = Math.atan2(pts[Math.min(nSt, hi + 1)].y - pts[Math.max(0, hi - 1)].y, pts[Math.min(nSt, hi + 1)].x - pts[Math.max(0, hi - 1)].x);
      g.save(); g.translate(hx, hy); g.rotate(ang);
      glow(g, 0, 0, narrow ? 22 : 34, [255, 224, 150], 0.55);
      g.strokeStyle = '#fff0c8'; g.lineWidth = narrow ? 3 : 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-6, 0); g.lineTo(narrow ? 40 : 60, 0); g.stroke();
      g.strokeStyle = 'rgba(255,236,190,0.9)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-2, -4); g.quadraticCurveTo(-14, -9, -22, 0); g.quadraticCurveTo(-14, 9, -2, 4); g.stroke();
      g.restore();
    }
    /* 收针打结 */
    var kn = eo(seg(p, 0.76, 0.94));
    if (kn > 0) {
      g.save(); g.translate(pts[nSt].x, pts[nSt].y); g.scale(kn, kn); g.rotate(p * 4);
      g.strokeStyle = 'rgba(255,226,160,0.94)'; g.lineWidth = 3.2;
      g.beginPath(); g.arc(0, 0, narrow ? 12 : 16, 0, TAU); g.stroke();
      g.beginPath(); g.arc(-4, -3, narrow ? 8 : 11, 1.4, 5.6); g.stroke();
      glow(g, 0, 0, narrow ? 24 : 36, [255, 214, 130], 0.5 * kn);
      g.restore();
    }
    var fl = seg(p, 0.86, 1);
    if (fl > 0) {
      glow(g, cx, H * 0.5, W * 0.45 * (0.6 + fl * 0.6), [190, 220, 255], 0.16 * (1 - fl));
    }
  }

  function handClock(g, S, ht, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    var p = clamp(ht / dur, 0, 1);
    var cy = H * (narrow ? 0.46 : 0.475);
    var R = Math.min(W * (narrow ? 0.365 : 0.265), H * (narrow ? 0.25 : 0.335));
    g.fillStyle = 'rgba(4,6,16,' + (0.14 * eo(p)).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
    /* 钟声三圈 */
    for (var r = 0; r < 3; r++) {
      var rk = seg(p, 0.02 + r * 0.08, 0.70 + r * 0.08);
      if (rk > 0) ringStroke(g, cx, cy, R * (1.02 + eo(rk) * (0.72 + r * 0.28)), [255, 224, 152], (1 - rk) * 0.42, 2.4 * (1 - rk) + 0.8);
    }
    /* 表盘光圈 */
    ringStroke(g, cx, cy, R * 1.04, [255, 216, 138], 0.62 + 0.16 * Math.sin(p * 20), 3.2);
    for (var tk = 0; tk < 12; tk++) {
      var ta = tk / 12 * TAU, tr1 = R * 1.06, tr2 = R * (tk % 3 === 0 ? 1.16 : 1.11);
      g.strokeStyle = 'rgba(255,232,176,' + (0.58 + 0.22 * Math.sin(p * 18 + tk)).toFixed(3) + ')';
      g.lineWidth = tk % 3 === 0 ? 3.4 : 1.8;
      g.beginPath(); g.moveTo(cx + Math.cos(ta) * tr1, cy + Math.sin(ta) * tr1);
      g.lineTo(cx + Math.cos(ta) * tr2, cy + Math.sin(ta) * tr2); g.stroke();
    }
    /* 钟窗光圈叶片打开 */
    var iris = eio(seg(p, 0.12, 0.58));
    var outerR = R * 0.68;
    g.save();
    g.beginPath(); g.arc(cx, cy, outerR, 0, TAU); g.clip();
    g.fillStyle = '#1c1209'; g.fillRect(cx - outerR, cy - outerR, outerR * 2, outerR * 2);
    if (iris > 0.01) {
      glow(g, cx, cy, outerR * 1.6 * iris, [255, 208, 122], 0.55 * iris);
      var ig = g.createRadialGradient(cx, cy, 2, cx, cy, outerR * iris);
      ig.addColorStop(0, 'rgba(255,250,232,0.98)'); ig.addColorStop(0.45, 'rgba(255,220,150,0.92)'); ig.addColorStop(1, 'rgba(196,128,52,0.74)');
      g.fillStyle = ig; g.beginPath(); g.arc(cx, cy, outerR * iris, 0, TAU); g.fill();
    }
    var blades = 12;
    for (var bl = 0; bl < blades; bl++) {
      g.save();
      g.translate(cx, cy); g.rotate(bl / blades * TAU + iris * 1.15);
      g.beginPath();
      g.moveTo(0, -outerR);
      g.lineTo(outerR * 0.92, -outerR);
      g.lineTo(outerR * 0.44, -outerR * (1 - iris * 0.64));
      g.closePath();
      g.fillStyle = bl % 2 ? 'rgba(78,58,30,0.96)' : 'rgba(44,32,17,0.96)';
      g.fill();
      g.strokeStyle = 'rgba(255,214,140,0.36)'; g.lineWidth = 1.4; g.stroke();
      g.restore();
    }
    g.restore();
    ringStroke(g, cx, cy, outerR, [255, 220, 148], 0.66, 2.6);
    /* 黄铜铭牌沿弧线吐出 */
    var pc = narrow ? 3 : 5;
    for (var i = 0; i < pc; i++) {
      var pk = eo(seg(p, 0.36 + i * 0.045, 0.78 + i * 0.03));
      if (pk <= 0) continue;
      var oa = -Math.PI / 2 + (i - (pc - 1) / 2) * 0.42;
      var dist = lerp(R * 0.25, R * 1.34, pk);
      var px = cx + Math.cos(oa) * dist * 1.16;
      var py = cy + Math.sin(oa) * dist + R * 0.62 * (1 - pk);
      var pw = narrow ? 60 : 84, ph = narrow ? 36 : 48;
      g.save(); g.translate(px, py); g.rotate(oa + Math.PI / 2); g.globalAlpha = clamp(pk * 1.4, 0, 1);
      glow(g, 0, 0, pw * 0.86, [255, 202, 112], 0.28);
      var bg = g.createLinearGradient(0, -ph / 2, 0, ph / 2);
      bg.addColorStop(0, '#f0cf8c'); bg.addColorStop(0.45, '#a97a38'); bg.addColorStop(1, '#5c3d1a');
      g.fillStyle = bg; rr(g, -pw / 2, -ph / 2, pw, ph, 5); g.fill();
      g.strokeStyle = 'rgba(255,242,208,0.8)'; g.lineWidth = 1.4; g.stroke();
      g.strokeStyle = 'rgba(43,28,12,0.82)'; g.lineWidth = 1.2; rr(g, -pw / 2 + 5, -ph / 2 + 5, pw - 10, ph - 10, 3); g.stroke();
      for (var ln = -1; ln <= 1; ln++) {
        g.fillStyle = 'rgba(48,31,14,0.72)';
        g.fillRect(-pw * 0.24, ln * ph * 0.16 - 1.2, pw * 0.48 * (ln === 0 ? 1 : 0.72), 2.4);
      }
      g.restore();
    }
    /* 指针飞转，最后同指十二点 */
    var hk = eio(seg(p, 0.50, 0.88));
    var aMin = -Math.PI / 2 + (1 - hk) * Math.PI * 2.2;
    var aHour = -Math.PI / 2 + (1 - hk) * Math.PI * 1.15;
    g.save(); g.translate(cx, cy); g.lineCap = 'round';
    g.strokeStyle = '#2c1c0c'; g.lineWidth = narrow ? 7 : 9;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(aHour) * R * 0.34, Math.sin(aHour) * R * 0.34); g.stroke();
    g.strokeStyle = '#ffdc94'; g.lineWidth = narrow ? 4 : 5.4;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(aHour) * R * 0.34, Math.sin(aHour) * R * 0.34); g.stroke();
    g.strokeStyle = '#2c1c0c'; g.lineWidth = narrow ? 4.6 : 6;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(aMin) * R * 0.52, Math.sin(aMin) * R * 0.52); g.stroke();
    g.strokeStyle = '#fff0c4'; g.lineWidth = narrow ? 2.4 : 3.2;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(aMin) * R * 0.52, Math.sin(aMin) * R * 0.52); g.stroke();
    g.fillStyle = '#e8bc68'; g.beginPath(); g.arc(0, 0, narrow ? 8 : 11, 0, TAU); g.fill();
    g.fillStyle = '#3a2510'; g.beginPath(); g.arc(0, 0, narrow ? 3.4 : 4.6, 0, TAU); g.fill();
    g.restore();
    var fl = seg(p, 0.86, 1);
    if (fl > 0) {
      glow(g, cx, cy, Math.max(W, H) * 0.45 * (0.6 + fl * 0.5), [255, 218, 154], 0.22 * (1 - fl));
      g.fillStyle = 'rgba(255,244,214,' + (0.12 * (1 - fl)).toFixed(3) + ')';
      g.fillRect(0, 0, W, H);
    }
  }

  function handHundred(g, S, ht, dur) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    var p = clamp(ht / dur, 0, 1);
    g.fillStyle = 'rgba(4,10,22,' + (0.16 * eo(p)).toFixed(3) + ')';
    g.fillRect(0, 0, W, H);
    var cy = H * 0.48;
    var untie = eio(seg(p, 0.06, 0.52));
    /* 解结前中心一团红绳余光 */
    var knotA = 1 - seg(p, 0.10, 0.46);
    if (knotA > 0.01) {
      glow(g, cx, cy, Math.min(W, H) * 0.36 * (0.5 + untie), [255, 110, 74], 0.26 * knotA);
      for (var kr = 3; kr > 0; kr--) {
        g.strokeStyle = 'rgba(222,74,54,' + (0.62 * knotA).toFixed(3) + ')'; g.lineWidth = narrow ? 5 : 7;
        g.beginPath(); g.ellipse(cx, cy, kr * (narrow ? 26 : 42) * (1 - untie * 0.35), kr * (narrow ? 17 : 27) * (1 - untie * 0.35), 0.5 + kr * 0.5, 0, TAU); g.stroke();
      }
    }
    var N = narrow ? 5 : 7;
    var spacing = narrow ? W * 0.175 : W * 0.115;
    var topY = H * 0.215;
    function ropeX(i) { return cx + (i - (N - 1) / 2) * spacing * (0.42 + untie * 0.58); }
    function ropeY(i) { return topY + Math.abs(i - (N - 1) / 2) * H * 0.024; }
    /* 第一遍：先画全部红绳，保证绳子永远压在绸幅后面 */
    for (var ri = 0; ri < N; ri++) {
      var rx = ropeX(ri), ry = ropeY(ri);
      var draw = eio(seg(p, 0.05 + ri * 0.022, 0.42 + ri * 0.025));
      if (draw <= 0.01) continue;
      var curX = lerp(cx, rx, draw), curY = lerp(cy, ry, draw);
      var cpx1 = lerp(cx, rx, 0.20), cpy1 = lerp(cy, ry, 0.72) - H * 0.04;
      g.save();
      g.strokeStyle = 'rgba(190,44,34,0.96)'; g.lineWidth = narrow ? 3.8 : 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cpx1, cpy1, curX, curY); g.stroke();
      g.strokeStyle = 'rgba(255,190,112,0.62)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(cx, cy - 1); g.quadraticCurveTo(cpx1, cpy1 - 1, curX, curY - 1); g.stroke();
      g.restore();
    }
    /* 第二遍：红绸幅从各自绳头垂落展开 */
    for (var i = 0; i < N; i++) {
      var ex = ropeX(i), ey = ropeY(i);
      var bn = eio(seg(p, 0.26 + i * 0.03, 0.72 + i * 0.025));
      if (bn <= 0.01) continue;
      var bw = narrow ? W * 0.135 : 76;
      var bh = H * (narrow ? 0.34 : 0.35) * bn;
      var x0 = ex - bw / 2, y0 = ey + 10;
      g.save();
      /* 绳头金结 */
      g.strokeStyle = '#f0c26c'; g.lineWidth = 2.4;
      g.beginPath(); g.arc(ex, ey + 4, narrow ? 5 : 7, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(ex, ey + 11); g.lineTo(ex, y0 + 2); g.stroke();
      /* 绸面 */
      var sg = g.createLinearGradient(x0, 0, x0 + bw, 0);
      sg.addColorStop(0, '#8e1813'); sg.addColorStop(0.40, '#d23224'); sg.addColorStop(0.72, '#b52219'); sg.addColorStop(1, '#73100c');
      g.shadowColor = 'rgba(0,0,0,0.42)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
      g.fillStyle = sg; rr(g, x0, y0, bw, bh, 3); g.fill();
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
      g.strokeStyle = 'rgba(255,216,146,0.84)'; g.lineWidth = 1.4; g.stroke();
      g.strokeStyle = 'rgba(255,216,146,0.34)'; g.lineWidth = 1;
      rr(g, x0 + 5, y0 + 5, bw - 10, Math.max(0, bh - 10), 2); g.stroke();
      /* 绸面高光 */
      g.strokeStyle = 'rgba(255,236,206,0.20)'; g.lineWidth = narrow ? 4 : 7;
      g.beginPath(); g.moveTo(x0 + bw * 0.28, y0 + 6); g.lineTo(x0 + bw * 0.24, y0 + Math.max(8, bh - 10)); g.stroke();
      /* 绸心金线羊纹 */
      if (bh > 56) {
        var ey2 = y0 + bh * 0.40;
        g.save();
        g.globalAlpha = 0.62;
        g.strokeStyle = 'rgba(255,218,150,0.72)'; g.lineWidth = 1.4;
        g.beginPath(); g.arc(ex, ey2, bw * 0.29, 0, TAU); g.stroke();
        g.font = '700 ' + (bw * 0.42).toFixed(1) + 'px ' + FONT;
        g.fillStyle = 'rgba(255,226,168,0.88)'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('羊', ex, ey2 + 1);
        g.restore();
      }
      /* 底部金纹 + 流苏 */
      if (bh > 28) {
        g.fillStyle = 'rgba(255,216,146,0.58)';
        g.fillRect(x0 + bw * 0.20, y0 + bh - 16, bw * 0.60, 2);
        g.fillRect(x0 + bw * 0.28, y0 + bh - 10, bw * 0.44, 2);
        g.strokeStyle = 'rgba(255,196,112,0.88)'; g.lineWidth = 1.4;
        for (var ts = -2; ts <= 2; ts++) {
          var sway = Math.sin(p * 10 + i + ts) * 3;
          g.beginPath(); g.moveTo(ex + ts * 5, y0 + bh);
          g.quadraticCurveTo(ex + ts * 6 + sway * 0.4, y0 + bh + 10, ex + ts * 6 + sway, y0 + bh + (narrow ? 18 : 24)); g.stroke();
        }
      }
      g.restore();
    }
    var fl = seg(p, 0.84, 1);
    if (fl > 0) {
      glow(g, cx, H * 0.46, Math.max(W, H) * 0.46 * (0.6 + fl * 0.5), [255, 190, 126], 0.24 * (1 - fl));
      g.fillStyle = 'rgba(255,232,206,' + (0.12 * (1 - fl)).toFixed(3) + ')';
      g.fillRect(0, 0, W, H);
    }
  }

  function drawHandoff(g, S, ht, dur) {
    if (ht < 0) return;
    var p = clamp(ht / dur, 0, 1);
    g.save();
    if (S.mode === '9') handPaperCut(g, S, ht, dur);
    else if (S.mode === '10') handBBQ(g, S, ht, dur);
    else if (S.mode === '11') handInk(g, S, ht, dur);
    else if (S.mode === '12') handSail(g, S, ht, dur);
    else if (S.mode === '13') handFence(g, S, ht, dur);
    else if (S.mode === '14') handClock(g, S, ht, dur);
    else if (S.mode === '15') handHundred(g, S, ht, dur);
    g.restore();
  }


  /* ---------------- 摄影后期层：调色 / 胶片颗粒 / 暗角呼吸 / 泛光 / 揭晓色散 ---------------- */
  var NY_POST = {
    '9':  { top: 'rgba(255,150,96,0.11)',  bot: 'rgba(58,8,8,0.24)',   bloom: [255,176,104], bx: 0.50, by: 0.45, c1: [255,92,64],   c2: [104,206,255] },
    '10': { top: 'rgba(255,136,58,0.10)',  bot: 'rgba(22,12,8,0.26)',  bloom: [255,168,86],  bx: 0.50, by: 0.60, c1: [255,110,44],  c2: [84,188,236] },
    '11': { top: 'rgba(164,124,72,0.10)',  bot: 'rgba(30,22,14,0.24)', bloom: [255,226,176], bx: 0.52, by: 0.46, c1: [206,132,78],  c2: [116,172,206] },
    '12': { top: 'rgba(62,160,206,0.10)',  bot: 'rgba(4,26,48,0.26)',  bloom: [164,226,250], bx: 0.50, by: 0.40, c1: [255,150,96],  c2: [92,214,255] },
    '13': { top: 'rgba(116,158,214,0.10)', bot: 'rgba(4,14,30,0.28)',  bloom: [180,216,255], bx: 0.50, by: 0.46, c1: [255,136,100], c2: [116,202,255] },
    '14': { top: 'rgba(104,96,178,0.11)',  bot: 'rgba(6,6,20,0.28)',   bloom: [255,210,144], bx: 0.50, by: 0.475,c1: [255,126,86],  c2: [104,188,255] },
    '15': { top: 'rgba(196,86,66,0.09)',   bot: 'rgba(4,12,28,0.26)',  bloom: [255,204,146], bx: 0.50, by: 0.47, c1: [255,116,82],  c2: [110,196,255] }
  };
  function postGrade(g, S, el, T, grain) {
    /* 撤掉颗粒 / 整屏泛光 / 揭晓色散 / 暗角呼吸，只留极轻的主题色温 */
    var W = S.W, H = S.H, mode = String(S.mode), p = NY_POST[mode] || NY_POST['9'];
    g.save();
    g.globalCompositeOperation = 'soft-light';
    g.globalAlpha = 0.7;
    var gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, p.top); gr.addColorStop(1, p.bot);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.restore();
  }

  /* ---------------- 擦肩近失：三拍递进、一屏一个主角名，由本套物件带出并带走 ---------------- */
  var NEAR_T = {
    '9': [0.21, 0.345, 0.465],
    '10': [0.21, 0.345, 0.465],
    '11': [0.21, 0.345, 0.465],
    '12': [0.21, 0.345, 0.465],
    '13': [0.21, 0.345, 0.465],
    '14': [0.21, 0.345, 0.465],
    '15': [0.21, 0.345, 0.465]
  };
  function nearBeatList(S) { return S.single ? [0.46] : (NEAR_T[String(S.mode)] || [0.21, 0.345, 0.465]); }
  /* 三拍越来越短、越来越近：第一拍远掠，第二拍近停，第三拍几乎贴脸被带走 */
  function nearBeatLen(S, b) { return S.single ? 0.30 : 0.13 * (1 - (b || 0) * 0.10); }
  function nearFocus(mode, W, H, narrow) {
    var cx = W / 2;
    if (mode === '9') {
      var R9 = Math.min(W * (narrow ? 0.37 : 0.24), H * 0.30);
      return { x: cx, y: H * (narrow ? 0.43 : 0.45), R9: R9 };
    }
    if (mode === '10') {
      var gy10 = H * (narrow ? 0.615 : 0.63);
      var gw10 = Math.min(W * (narrow ? 0.92 : 0.64), 790);
      var gh10 = Math.min(H * (narrow ? 0.185 : 0.245), narrow ? 150 : 200);
      return { x: cx, y: H * 0.60, gy: gy10, gw: gw10, gh: gh10, charY: gy10 + gh10 * 0.16 };
    }
    if (mode === '11') {
      var sw11 = Math.min(W * (narrow ? 0.90 : 0.82), 1080);
      var sh11 = Math.min(H * (narrow ? 0.48 : 0.60), 530);
      return { x: cx, y: H * (narrow ? 0.46 : 0.47), sw: sw11, sh: sh11 };
    }
    if (mode === '12') {
      var hor = H * (narrow ? 0.54 : 0.57);
      return { x: cx, y: H * (narrow ? 0.47 : 0.46), bx: W * 0.30, by: hor + H * (narrow ? 0.115 : 0.105), bs: narrow ? 0.80 : Math.min(1.20, W / 1040) };
    }
    if (mode === '13') {
      var gapX = W * (narrow ? 0.56 : 0.58);
      return { x: gapX, y: H * (narrow ? 0.55 : 0.56), gapX: gapX, fenceTop: H * (narrow ? 0.49 : 0.50), gapBase: narrow ? 80 : 124 };
    }
    if (mode === '14') {
      var cy = H * (narrow ? 0.46 : 0.475);
      var R = Math.min(W * (narrow ? 0.365 : 0.265), H * (narrow ? 0.25 : 0.335));
      return { x: cx, y: cy - R * 0.45, focusCx: cx, focusCy: cy, focusR: R };
    }
    if (mode === '15') return { x: cx, y: H * 0.43, cx: cx, cy: H * (narrow ? 0.57 : 0.58), ringR: Math.min(W * (narrow ? 0.30 : 0.27), H * 0.22), ramY: H * (narrow ? 0.525 : 0.53), knotY: H * 0.37 };
    return { x: cx, y: H * 0.46 };
  }
  function nearAnchorFor(mode, S, f, t) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    if (mode === '12') {
      var hor = H * (narrow ? 0.54 : 0.57);
      var bx = lerp(W * (narrow ? 0.10 : 0.16), W * (narrow ? 0.42 : 0.47), eio(seg(f, 0.08, 0.86)));
      var by = hor + H * (narrow ? 0.115 : 0.105) + Math.sin(t * 2.5) * H * 0.010;
      var bs = narrow ? 0.80 : Math.min(1.20, W / 1040);
      return { x: cx, y: H * (narrow ? 0.47 : 0.46), bx: bx, by: by, bs: bs };
    }
    return nearFocus(mode, W, H, narrow);
  }
  /* 场景和近失层共用：当前拍数、进度、靠近度与名字位置 */
  function nearActiveInfo(S, f, t) {
    var mode = String(S.mode), beats = nearBeatList(S);
    var F = nearAnchorFor(mode, S, f, t);
    var best = null;
    for (var b = 0; b < beats.length; b++) {
      var bl = nearBeatLen(S, b);
      var u = (f - beats[b]) / bl;
      if (u < 0 || u > 1) continue;
      var pose = nearPose(mode, S, f, t, u, b, F);
      var tn = eo(seg(u, 0.04, 0.72)) * (1 - seg(u, 0.84, 1));
      if (!best || tn > best.tn) best = { b: b, u: u, tn: tn, pose: pose, F: F };
    }
    return best;
  }
  /* 三拍越逼越近：第三拍放大到贴脸，再被物件带走 */
  function nearDepth(b, single) { return single ? 1 : [0.82, 0.96, 1.14][b] || 0.9; }
  function nearPose(mode, S, f, t, u, b, F) {
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    var ap = eo(seg(u, 0.03, 0.70));
    var lv = ei(seg(u, 0.86, 1));
    var beatK = nearDepth(b, S.single);
    var sc = lerp(0.56, S.single ? 1.42 : 1.15, eo(seg(u, 0, 0.74))) * beatK;
    var x = F.x, y = F.y, rot = 0, hx = F.x, hy = F.y, exitFade = 1;
    var leadX = 0, leadY = 0, extraFlip = 0;
    function bez(x0, y0, cx1, cy1, x1, y1, k) {
      var m = 1 - k;
      return [m * m * x0 + 2 * m * k * cx1 + k * k * x1, m * m * y0 + 2 * m * k * cy1 + k * k * y1];
    }
    if (mode === '9') {
      /* 窗签：沿灯笼线从左上滑入 → 贴窗花外圈绕半圈 → 停窗心 → 被镂空剪进去 */
      var R9 = F.R9 || Math.min(W * (narrow ? 0.37 : 0.24), H * 0.30);
      var rimK = eio(seg(u, 0.06, 0.66));
      var ang9 = lerp(-2.62, 0.72, rimK);
      var rimX = F.x + Math.cos(ang9) * R9 * 1.0;
      var rimY = F.y + Math.sin(ang9) * R9 * 1.0;
      var toRim = eio(seg(u, 0.0, 0.25));
      var sx9 = W * 0.13, sy9 = H * 0.055;
      x = lerp(sx9, rimX, toRim); y = lerp(sy9, rimY, toRim) + Math.sin(toRim * Math.PI) * H * 0.03;
      var toCtr = eio(seg(u, 0.62, 0.84));
      x = lerp(x, F.x, toCtr); y = lerp(y, F.y, toCtr);
      rot = Math.sin(t * 5 + b) * 0.055 + (1 - toCtr) * Math.sin(ang9 * 2) * 0.10;
      if (lv > 0) { x = lerp(x, F.x, lv); y = lerp(y, F.y, lv); sc *= (1 - lv * 0.56); rot += lv * 0.52; exitFade = 1 - lv * 0.96; }
      hx = F.x; hy = F.y;
    } else if (mode === '10') {
      /* 油纸小票：烤架左上被热气卷起，逐排掠过铁签，第三拍焦卷贴镜头再被卷走 */
      var ty10 = F.y + (b - 1) * H * 0.078;
      var p10 = bez(W * 0.19, F.charY - H * 0.20, W * 0.34, ty10 - H * 0.09, F.x + (b === 2 ? W * 0.045 : 0), ty10, ap);
      x = p10[0] + Math.sin(t * 7.4 + b * 1.7) * 4; y = p10[1] + Math.cos(t * 6.2 + b) * 3;
      rot = Math.sin(t * 6 + b) * 0.06 - ap * 0.08;
      if (lv > 0) {
        x = lerp(x, F.x + W * (narrow ? 0.24 : 0.20), lv);
        y = lerp(y, F.y - H * 0.20, lv);
        rot -= lv * 0.72; sc *= (1 - lv * 0.10); exitFade = 1 - seg(u, 0.94, 1) * 0.95;
      }
      hx = F.x; hy = F.y - H * 0.01;
    } else if (mode === '11') {
      /* 墨字：毛笔沿着卷面从淡到浓写出，停在卷心，墨迹沿纸纤维晕开，最后被吸干 */
      var sw11 = F.sw || W * 0.8;
      x = lerp(F.x - sw11 * 0.16, F.x, eo(seg(u, 0.02, 0.68)));
      y = F.y + (b - 1) * H * 0.018 + Math.sin(t * 4 + b) * 1.2;
      rot = Math.sin(t * 2.6 + b) * 0.014;
      if (lv > 0) { x += lv * W * 0.025; y -= lv * H * 0.01; sc *= (1 - lv * 0.16); exitFade = 1 - lv * 0.9; }
      hx = F.x; hy = F.y;
    } else if (mode === '12') {
      /* 登船票：风线从右上云里卷出 → 贴帆滑下 → 撞桅顶旗角 → 第三拍推到船头浪尖 */
      var bs12 = F.bs || 1;
      var tx12, ty12;
      if (b === 0) { tx12 = F.bx + 72 * bs12; ty12 = F.by - 150 * bs12; }
      else if (b === 1) { tx12 = F.bx + 24 * bs12; ty12 = F.by - 224 * bs12; }
      else { tx12 = F.bx + 132 * bs12; ty12 = F.by - 30 * bs12; }
      var p12 = bez(W * 0.87, H * 0.18, W * 0.70, H * (0.22 + b * 0.05), tx12, ty12, ap);
      x = p12[0] + Math.sin(t * 4.2 + b) * 2; y = p12[1] + Math.cos(t * 3.6 + b) * 2;
      rot = Math.sin(t * 3.2 + b) * 0.06 + ap * 0.10;
      if (lv > 0) {
        if (b === 2) { x = lerp(x, F.bx + 172 * bs12, lv); y = lerp(y, F.by + 6 * bs12, lv); rot += lv * 0.52; sc *= (1 - lv * 0.10); }
        else { x = lerp(x, tx12 + 20 * bs12, lv); y = lerp(y, ty12 - 8 * bs12, lv); rot += lv * 0.18; sc *= (1 - lv * 0.14); }
        exitFade = 1 - seg(u, 0.94, 1) * 0.94;
      }
      hx = F.x; hy = F.y;
    } else if (mode === '13') {
      /* 福签：三拍贴近缺口三等分位置；第三拍几乎塞进缺口，随后被风雪卷走、缺口缝严 */
      var gx13 = F.gapX, gy13 = F.y, gapBase = F.gapBase || (narrow ? 80 : 124);
      var peakX = gx13 + (b - 1) * gapBase * 0.38;
      var peakY = gy13 + (b - 1) * H * 0.022;
      var p13 = bez(W * 0.28, H * 0.38, W * 0.42, H * 0.47, peakX, peakY, ap);
      x = p13[0] + Math.sin(t * 15 + b) * 1.6 * (0.35 + u); y = p13[1] + Math.cos(t * 13 + b) * 1.2;
      rot = Math.sin(t * 7 + b) * 0.05;
      if (lv > 0) {
        x = lerp(x, gx13 - W * 0.30, lv); y = lerp(y, gy13 - H * 0.22, lv);
        rot -= lv * 0.78; sc *= (1 - lv * 0.16); exitFade = 1 - seg(u, 0.90, 1) * 0.95;
      }
      hx = gx13; hy = gy13;
    } else if (mode === '14') {
      /* 黄铜翻牌：被分针沿内弧推着走，每拍跨一个整点刻度翻一次面，第三拍被秒针拨走 */
      var a0 = S.single ? 1.10 : (2.42 - b * 1.33);
      var a1 = S.single ? -Math.PI / 2 : (a0 - 1.33);
      if (b === 2 && !S.single) a1 = -Math.PI / 2;
      var a = lerp(a0, a1, ap);
      var rad = F.focusR * (0.44 + b * 0.018) * (0.94 + 0.06 * ap);
      if (u > 0.62) a += Math.sin(t * 4.5 + b) * 0.022;
      if (lv > 0) { a = a1 - lv * 0.58; rad = F.focusR * (0.44 + b * 0.018 + lv * 0.30); }
      x = F.focusCx + Math.cos(a) * rad; y = F.focusCy + Math.sin(a) * rad;
      rot = Math.sin(t * 4 + b) * 0.026 - lv * 0.20;
      extraFlip = u;
      hx = F.x; hy = F.y;
      exitFade = 1 - seg(u, 0.93, 1) * 0.94;
      F._a = a;
    } else if (mode === '15') {
      /* 红绸喜牌：领头羊用红绳牵着，从雪地左下走进羊群正中，第三拍被同心结吸成红花结 */
      var px15 = lerp(W * 0.20, F.x, ap);
      var py15 = lerp(H * 0.76, F.y, ap) + Math.sin(t * 6 + b) * 5 * (1 - lv);
      rot = Math.sin(t * 4.4 + b) * 0.09;
      leadX = px15 - (narrow ? 56 : 88); leadY = py15 + (narrow ? 11 : 20);
      x = px15; y = py15;
      if (lv > 0) {
        x = lerp(x, cx, lv); y = lerp(y, F.knotY, lv);
        sc *= (1 - lv * 0.56); exitFade = 1 - lv * 0.92; rot *= (1 - lv * 0.45);
      }
      hx = cx; hy = F.knotY;
    }
    var appear = seg(u, 0, 0.10);
    var alpha = Math.min(1, appear * 3.2) * exitFade;
    return { x: x, y: y, hx: hx, hy: hy, sc: sc, rot: rot, alpha: alpha, lv: lv, leadX: leadX, leadY: leadY };
  }

  /* 各套名字载体：完全是本套东西，不再共用一张红纸签 */
  function drawNearTag(g, mode, txt, x, y, sc, rot, alpha, t, idx, narrow, ghost, phase, u) {
    if (alpha <= 0.012 || sc <= 0.02) return;
    var fs = narrow ? 15 : 22;
    g.save();
    g.translate(x, y); g.rotate(rot);
    var flipX = 1;
    if (mode === '14' && !ghost) {
      var ph = phase == null ? (u || 0) : phase;
      flipX = 0.16 + 0.84 * Math.abs(Math.cos((ph * 1.05 + idx * 0.37) * Math.PI));
    }
    g.scale(sc * flipX, sc);
    g.globalAlpha = clamp(alpha, 0, 1);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    var rawW = g.measureText(txt).width;
    var tw = Math.min(narrow ? 156 : 232, rawW + fs * 2.0);
    if (rawW > tw - fs * 1.45) { fs = Math.max(10.5, fs * (tw - fs * 1.45) / rawW); }
    var th = fs * 2.16;
    if (mode === '9') {
      /* 剪纸窗签：镂空花边、纸纤维、灯笼挂环 */
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      rawW = g.measureText(txt).width;
      tw = Math.min(narrow ? 152 : 226, rawW + fs * 2.1);
      g.save();
      g.shadowColor = 'rgba(28,2,2,0.55)'; g.shadowBlur = narrow ? 8 : 14; g.shadowOffsetY = 4;
      var g9 = g.createLinearGradient(-tw / 2, 0, tw / 2, 0);
      g9.addColorStop(0, '#a32319'); g9.addColorStop(0.42, '#d13a28'); g9.addColorStop(0.74, '#bb2d20'); g9.addColorStop(1, '#87150f');
      g.fillStyle = g9;
      g.beginPath();
      g.moveTo(-tw / 2 + fs * 0.28, -th / 2);
      g.quadraticCurveTo(-tw / 2, -th / 2, -tw / 2, -th / 2 + fs * 0.28);
      g.lineTo(-tw / 2, th / 2 - fs * 0.28);
      g.quadraticCurveTo(-tw / 2, th / 2, -tw / 2 + fs * 0.28, th / 2);
      g.lineTo(tw / 2 - fs * 0.28, th / 2);
      g.quadraticCurveTo(tw / 2, th / 2, tw / 2, th / 2 - fs * 0.28);
      g.lineTo(tw / 2, -th / 2 + fs * 0.28);
      g.quadraticCurveTo(tw / 2, -th / 2, tw / 2 - fs * 0.28, -th / 2);
      g.closePath(); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(255,218,150,0.92)'; g.lineWidth = 1.5; g.stroke();
      /* 四角镂空小圆窗 */
      g.fillStyle = 'rgba(86,12,9,0.86)';
      var c9 = [[-tw / 2 + fs * 0.42, -th / 2 + fs * 0.42], [tw / 2 - fs * 0.42, -th / 2 + fs * 0.42], [-tw / 2 + fs * 0.42, th / 2 - fs * 0.42], [tw / 2 - fs * 0.42, th / 2 - fs * 0.42]];
      for (var k9 = 0; k9 < 4; k9++) { g.beginPath(); g.arc(c9[k9][0], c9[k9][1], fs * 0.12, 0, TAU); g.fill(); }
      /* 左右剪纸小菱窗 */
      g.strokeStyle = 'rgba(255,216,146,0.55)'; g.lineWidth = 1;
      for (var s9 = -1; s9 <= 1; s9 += 2) {
        var mx9 = s9 * (tw / 2 + fs * 0.22);
        g.beginPath(); g.moveTo(mx9, -fs * 0.36); g.lineTo(mx9 + s9 * fs * 0.24, 0); g.lineTo(mx9, fs * 0.36); g.lineTo(mx9 - s9 * fs * 0.24, 0); g.closePath(); g.stroke();
      }
      /* 挂环与灯笼细线 */
      g.strokeStyle = 'rgba(255,220,154,0.86)'; g.lineWidth = 1.7; g.lineCap = 'round';
      g.beginPath(); g.arc(0, -th / 2 - fs * 0.24, fs * 0.24, 0.25, Math.PI - 0.25); g.stroke();
      g.beginPath(); g.moveTo(-tw * 0.24, -th / 2 - fs * 0.48); g.quadraticCurveTo(-tw * 0.16, -th / 2 - fs * 0.74, 0, -th / 2 - fs * 0.52);
      g.quadraticCurveTo(tw * 0.16, -th / 2 - fs * 0.74, tw * 0.24, -th / 2 - fs * 0.48); g.stroke();
      /* 纸纤维 */
      g.strokeStyle = 'rgba(255,222,170,0.12)'; g.lineWidth = 1;
      for (var fb9 = 0; fb9 < 5; fb9++) {
        var fx9 = -tw / 2 + hash(fb9 + idx * 7) * tw;
        g.beginPath(); g.moveTo(fx9, -th / 2 + 3); g.lineTo(fx9 + 5, th / 2 - 3); g.stroke();
      }
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      g.fillStyle = '#fff0cc';
      g.shadowColor = 'rgba(60,6,4,0.55)'; g.shadowBlur = 2; g.shadowOffsetY = 1;
      g.fillText(txt, 0, 0.5);
      g.restore(); return;
    }
    if (mode === '10') {
      /* 油纸小票：油渍、焦边、撕口、卷角 */
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      rawW = g.measureText(txt).width;
      tw = Math.min(narrow ? 150 : 224, rawW + fs * 1.9);
      th = fs * 1.86;
      var g10 = g.createLinearGradient(0, -th / 2, 0, th / 2);
      g10.addColorStop(0, '#f2dfb6'); g10.addColorStop(0.42, '#e4c88f'); g10.addColorStop(0.82, '#c99d5c'); g10.addColorStop(1, '#8b5724');
      g.fillStyle = g10;
      g.beginPath();
      g.moveTo(-tw / 2, -th / 2 + 3);
      g.lineTo(-tw / 2 + 5, -th / 2);
      g.lineTo(tw / 2 - 4, -th / 2 + 1);
      g.lineTo(tw / 2, -th / 2 + 6);
      g.lineTo(tw / 2 - 2, th / 2 - 3);
      g.lineTo(tw / 2 - 9, th / 2);
      g.lineTo(-tw / 2 + 4, th / 2 - 1);
      g.lineTo(-tw / 2, th / 2 - 7);
      g.closePath(); g.fill();
      /* 油渍透光 */
      g.save(); g.clip();
      g.fillStyle = 'rgba(150,86,28,0.26)';
      g.beginPath(); g.ellipse(-tw * 0.20, th * 0.10, fs * 0.64, fs * 0.36, 0.2, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(tw * 0.28, -th * 0.18, fs * 0.40, fs * 0.24, -0.3, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,246,214,0.28)';
      g.beginPath(); g.ellipse(-tw * 0.30, -th * 0.22, fs * 0.45, fs * 0.16, -0.2, 0, TAU); g.fill();
      /* 焦边 */
      var burn10 = g.createLinearGradient(tw * 0.32, 0, tw / 2, 0);
      burn10.addColorStop(0, 'rgba(62,28,8,0)'); burn10.addColorStop(1, 'rgba(48,20,6,0.86)');
      g.fillStyle = burn10; g.fillRect(tw * 0.32, -th / 2, tw * 0.2, th);
      var burn10b = g.createLinearGradient(0, th * 0.24, 0, th / 2);
      burn10b.addColorStop(0, 'rgba(62,28,8,0)'); burn10b.addColorStop(1, 'rgba(48,20,6,0.72)');
      g.fillStyle = burn10b; g.fillRect(-tw / 2, th * 0.24, tw, th * 0.3);
      g.restore();
      g.strokeStyle = 'rgba(92,52,20,0.72)'; g.lineWidth = 1.3; g.stroke();
      /* 卷角 */
      g.fillStyle = 'rgba(112,62,22,0.72)';
      g.beginPath(); g.moveTo(tw / 2 - 2, th / 2 - 3); g.lineTo(tw / 2 - 12, th / 2); g.lineTo(tw / 2 - 3, th / 2 - 11); g.closePath(); g.fill();
      /* 小票上沿打孔 */
      g.fillStyle = 'rgba(40,20,8,0.58)';
      for (var h10 = 0; h10 < 4; h10++) { g.beginPath(); g.arc(-tw * 0.32 + h10 * tw * 0.21, -th / 2 + 5, 1.6, 0, TAU); g.fill(); }
      g.fillStyle = '#3a1d0c';
      g.fillText(txt, 0, 0.6);
      g.strokeStyle = 'rgba(255,230,180,0.45)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-tw * 0.30, th / 2 - 5); g.lineTo(tw * 0.28, th / 2 - 5); g.stroke();
      g.restore(); return;
    }
    if (mode === '11') {
      /* 纯毛笔字：没有纸签，直接写在手卷上；逐字轻重、墨色由淡到浓 */
      var nu11 = phase == null ? u : phase;
      var brush = '"STKaiti","KaiTi","Kaiti SC","Songti SC","STSong",serif';
      fs = (narrow ? 19 : 29) * (1 + (phase || 0) * 0.0);
      g.font = '700 ' + fs.toFixed(1) + 'px ' + brush;
      var widths = [], total = 0, chs = Array.from ? Array.from(txt) : txt.split('');
      for (var ci = 0; ci < chs.length; ci++) { var cw = g.measureText(chs[ci]).width; widths.push(cw); total += cw + fs * 0.10; }
      if (total > (narrow ? 168 : 250)) { var fk = (narrow ? 168 : 250) / total; fs *= fk; g.font = '700 ' + fs.toFixed(1) + 'px ' + brush; total = 0; widths = []; for (var cj = 0; cj < chs.length; cj++) { var cw2 = g.measureText(chs[cj]).width; widths.push(cw2); total += cw2 + fs * 0.10; } }
      var cur = -total / 2 + fs * 0.05;
      var inkA = 0.34 + 0.66 * clamp(nearKOf(nu11), 0, 1);
      for (var ck = 0; ck < chs.length; ck++) {
        var ch = chs[ck];
        var jit = (hash(ck * 3.7 + idx * 2.1) - 0.5) * fs * 0.12;
        var chA = clamp((nu11 - 0.02) * 7 - ck * 0.45, 0, 1);
        g.save();
        g.globalAlpha = clamp(alpha, 0, 1) * inkA * chA;
        g.translate(cur + widths[ck] / 2, jit + (b0Y(ch) * fs * 0.04));
        g.rotate((hash(ck * 5.1 + idx) - 0.5) * 0.07);
        if (ch === '·') { g.fillStyle = '#2a1c12'; g.beginPath(); g.arc(0, 0, fs * 0.11, 0, TAU); g.fill(); }
        else {
          g.fillStyle = 'rgba(30,21,14,0.93)';
          g.shadowColor = 'rgba(40,26,14,0.42)'; g.shadowBlur = narrow ? 2 : 4;
          g.fillText(ch, 0, 0);
          /* 飞白：笔画中段留一道纸色 */
          if (ck % 2 === 0) {
            g.shadowBlur = 0;
            g.strokeStyle = 'rgba(232,216,184,0.32)'; g.lineWidth = Math.max(1, fs * 0.035); g.lineCap = 'round';
            g.beginPath(); g.moveTo(-widths[ck] * 0.28, -fs * 0.10); g.lineTo(widths[ck] * 0.24, -fs * 0.16); g.stroke();
          }
        }
        g.restore();
        cur += widths[ck] + fs * 0.10;
      }
      /* 朱砂小印：落定后轻点在题名右下 */
      if (nu11 > 0.62) {
        var sk11 = eback(clamp((nu11 - 0.62) / 0.22, 0, 1));
        if (sk11 > 0) {
          g.save(); g.translate(total / 2 + fs * 0.36, fs * 0.36); g.scale(sk11, sk11); g.rotate(0.06);
          g.fillStyle = 'rgba(172,40,28,0.88)'; rr(g, -fs * 0.20, -fs * 0.20, fs * 0.40, fs * 0.40, 2); g.fill();
          g.strokeStyle = 'rgba(255,224,190,0.55)'; g.lineWidth = 1; rr(g, -fs * 0.14, -fs * 0.14, fs * 0.28, fs * 0.28, 1); g.stroke();
          g.restore();
        }
      }
      g.restore(); return;
    }
    if (mode === '12') {
      /* 登船票：票根、齿孔、水印 */
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      rawW = g.measureText(txt).width;
      tw = Math.min(narrow ? 156 : 232, rawW + fs * 1.9);
      th = fs * 2.02;
      g.save(); g.shadowColor = 'rgba(0,18,32,0.55)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
      g.fillStyle = 'rgba(248,238,216,0.98)'; rr(g, -tw / 2, -th / 2, tw, th, 5); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(30,102,136,0.88)'; g.lineWidth = 1.8; g.stroke();
      g.strokeStyle = 'rgba(30,102,136,0.38)'; g.lineWidth = 1; rr(g, -tw / 2 + 4, -th / 2 + 4, tw - 8, th - 8, 3); g.stroke();
      var stubW = fs * 1.15;
      g.strokeStyle = 'rgba(30,102,136,0.56)'; g.lineWidth = 1.2; g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(-tw / 2 + stubW, -th / 2 + 5); g.lineTo(-tw / 2 + stubW, th / 2 - 5); g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(29,98,132,0.16)';
      g.beginPath(); g.arc(-tw / 2 + stubW / 2, 0, fs * 0.22, 0, TAU); g.fill();
      g.fillStyle = '#1d6284'; g.font = '600 ' + (fs * 0.52).toFixed(1) + 'px ' + FONT;
      g.fillText('票', -tw / 2 + stubW / 2, 0.5);
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      g.fillStyle = '#0f3d56'; g.fillText(txt, stubW * 0.5, 0.5);
      /* 浪花水印 */
      g.strokeStyle = 'rgba(29,98,132,0.26)'; g.lineWidth = 1.2;
      for (var w12 = 0; w12 < 2; w12++) {
        g.beginPath(); g.arc(tw / 2 - fs * 0.72, th / 2 - fs * 0.26 + w12 * 3, fs * (0.28 + w12 * 0.14), Math.PI * 1.04, Math.PI * 1.96); g.stroke();
      }
      g.restore(); return;
    }
    if (mode === '13') {
      /* 风雪红福签：金边、福字小圆牌 */
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      rawW = g.measureText(txt).width;
      tw = Math.min(narrow ? 150 : 222, rawW + fs * 2.0);
      th = fs * 2.05;
      var g13 = g.createLinearGradient(-tw / 2, 0, tw / 2, 0);
      g13.addColorStop(0, '#9f241b'); g13.addColorStop(0.5, '#d43b29'); g13.addColorStop(1, '#88160f');
      g.fillStyle = g13; rr(g, -tw / 2, -th / 2, tw, th, 5); g.fill();
      g.strokeStyle = 'rgba(255,224,164,0.92)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = 'rgba(255,220,154,0.58)';
      for (var sn13 = 0; sn13 < 6; sn13++) { g.beginPath(); g.arc(-tw * 0.32 + sn13 * tw * 0.13, th / 2 - 4, 1.1, 0, TAU); g.fill(); }
      g.fillStyle = '#ffd98e'; g.beginPath(); g.arc(0, -th / 2 - fs * 0.12, fs * 0.33, 0, TAU); g.fill();
      g.fillStyle = '#a92a1d'; g.font = '700 ' + (fs * 0.46).toFixed(1) + 'px ' + FONT;
      g.fillText('福', 0, -th / 2 - fs * 0.11);
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      g.fillStyle = '#fff0cc'; g.fillText(txt, 0, 0.5);
      g.strokeStyle = 'rgba(255,206,120,0.75)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, th / 2); g.quadraticCurveTo(Math.sin(t * 8 + idx) * 5, th / 2 + fs * 0.34, Math.sin(t * 8 + idx) * 7, th / 2 + fs * 0.62); g.stroke();
      g.restore(); return;
    }
    if (mode === '14') {
      /* 黄铜翻牌：拉丝铜面、铆钉、中缝、翻面高光 */
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      rawW = g.measureText(txt).width;
      tw = Math.min(narrow ? 154 : 226, rawW + fs * 2.0);
      th = fs * 2.0;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
      var g14 = g.createLinearGradient(-tw / 2, -th / 2, tw / 2, th / 2);
      g14.addColorStop(0, '#f3d490'); g14.addColorStop(0.26, '#a77c3c'); g14.addColorStop(0.52, '#e7c37c'); g14.addColorStop(0.78, '#76531f'); g14.addColorStop(1, '#d8ae60');
      g.fillStyle = g14; rr(g, -tw / 2, -th / 2, tw, th, 5); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(255,240,198,0.72)'; g.lineWidth = 1.4; g.stroke();
      g.fillStyle = 'rgba(18,15,28,0.92)'; rr(g, -tw / 2 + fs * 0.34, -th / 2 + fs * 0.24, tw - fs * 0.68, th - fs * 0.48, 3); g.fill();
      g.strokeStyle = 'rgba(255,224,156,0.42)'; g.lineWidth = 1; g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.68)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-tw / 2 + 5, 0); g.lineTo(tw / 2 - 5, 0); g.stroke();
      g.strokeStyle = 'rgba(255,232,184,0.30)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-tw / 2 + 5, -1.2); g.lineTo(tw / 2 - 5, -1.2); g.stroke();
      /* 四角铆钉 */
      g.fillStyle = 'rgba(78,50,18,0.86)';
      var rv14 = [[-tw / 2 + fs * 0.18, -th / 2 + fs * 0.18], [tw / 2 - fs * 0.18, -th / 2 + fs * 0.18], [-tw / 2 + fs * 0.18, th / 2 - fs * 0.18], [tw / 2 - fs * 0.18, th / 2 - fs * 0.18]];
      for (var k14 = 0; k14 < 4; k14++) { g.beginPath(); g.arc(rv14[k14][0], rv14[k14][1], 1.8, 0, TAU); g.fill(); }
      /* 翻面瞬间的亮边 */
      if (flipX < 0.55) { g.strokeStyle = 'rgba(255,246,214,' + (0.75 * (1 - flipX / 0.55)).toFixed(3) + ')'; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = '#ffe9b8'; g.fillText(txt, 0, 0.6);
      g.restore(); return;
    }
    if (mode === '15') {
      /* 红绸喜牌：布面暗纹、金边、双喜结、流苏 */
      g.font = '700 ' + fs.toFixed(1) + 'px ' + FONT;
      rawW = g.measureText(txt).width;
      tw = Math.min(narrow ? 150 : 222, rawW + fs * 2.2);
      th = fs * 2.08;
      g.save(); g.shadowColor = 'rgba(30,2,2,0.55)'; g.shadowBlur = 12; g.shadowOffsetY = 5;
      var g15 = g.createLinearGradient(-tw / 2, 0, tw / 2, 0);
      g15.addColorStop(0, '#9d2119'); g15.addColorStop(0.36, '#dd4130'); g15.addColorStop(0.68, '#c12f22'); g15.addColorStop(1, '#86150f');
      g.fillStyle = g15; rr(g, -tw / 2, -th / 2, tw, th, 6); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(255,220,150,0.92)'; g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = 'rgba(255,220,150,0.34)'; g.lineWidth = 1; rr(g, -tw / 2 + 4, -th / 2 + 4, tw - 8, th - 8, 4); g.stroke();
      /* 绸面褶皱 */
      g.strokeStyle = 'rgba(255,180,140,0.16)'; g.lineWidth = 1.2;
      for (var f15 = -1; f15 <= 1; f15++) {
        g.beginPath(); g.moveTo(-tw * 0.34, f15 * th * 0.24 + Math.sin(t * 3 + f15) * 1.5);
        g.quadraticCurveTo(0, f15 * th * 0.24 + 3, tw * 0.34, f15 * th * 0.24 - 2); g.stroke();
      }
      /* 顶部金结与两侧流苏 */
      g.fillStyle = '#f2c66e'; g.beginPath(); g.arc(0, -th / 2, fs * 0.24, Math.PI, 0); g.fill();
      g.fillStyle = '#9b2118'; g.beginPath(); g.arc(0, -th / 2, fs * 0.12, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,206,120,0.84)'; g.lineWidth = 1.4; g.lineCap = 'round';
      for (var s15 = -1; s15 <= 1; s15 += 2) {
        var tx15 = s15 * (tw / 2 + fs * 0.20);
        g.beginPath(); g.moveTo(tx15, -th * 0.18);
        g.quadraticCurveTo(tx15 + s15 * 3 + Math.sin(t * 4 + idx + s15) * 5, th * 0.16, tx15 + s15 * 2 + Math.sin(t * 4 + idx + s15) * 8, th * 0.42); g.stroke();
      }
      g.fillStyle = '#fff0c8'; g.fillText(txt, 0, 0.6);
      g.restore(); return;
    }
    g.restore();
  }
  function b0Y(ch) { return (ch.charCodeAt ? ch.charCodeAt(0) : 0) % 3 - 1; }
  function nearKOf(u) { return Math.sin(clamp(u, 0, 1) * Math.PI); }

  function drawCausalReaction(g, S, f, t, tn, mode, F) {
    if (tn <= 0.015) return;
    var W = S.W, H = S.H, narrow = S.narrow, cx = W / 2;
    var NP = F.nearPose || null, NB = F.nearB || 0, NU = F.nearU || 0;
    g.save();
    if (mode === '9') {
      var R9 = F.R9 || Math.min(W * (narrow ? 0.37 : 0.24), H * 0.30), cy9 = F.y;
      var bulge9 = 1 + 0.035 * tn + (NB === 2 ? 0.022 * Math.sin(t * 19) * tn : 0);
      /* 窗纸被气流鼓一下：亮圈与纸面高光 */
      g.save(); g.translate(cx, cy9); g.scale(bulge9, bulge9);
      glow(g, 0, 0, R9 * (0.55 + 0.12 * tn), [255, 206, 128], 0.12 * tn);
      g.strokeStyle = 'rgba(255,226,164,' + (0.42 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 1.2 : 1.8; g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, R9 * 1.015, -0.25, Math.PI * 1.05); g.stroke();
      g.restore();
      /* 被气流顶起的纸瓣（沿外圈飞散） */
      for (var pf9 = 0; pf9 < (narrow ? 7 : 11); pf9++) {
        var pa9 = pf9 / (narrow ? 7 : 11) * TAU + 0.4 + NU * 1.7;
        var pr9 = R9 * (1.0 + 0.16 * tn + 0.08 * hash(pf9 + NB));
        var px9 = cx + Math.cos(pa9) * pr9, py9 = cy9 + Math.sin(pa9) * pr9;
        g.save(); g.translate(px9, py9); g.rotate(pa9 + t * (1.6 + pf9 * 0.2)); g.globalAlpha = 0.32 + 0.55 * tn;
        g.fillStyle = pf9 % 3 ? '#d64a32' : '#ffd68a';
        g.beginPath(); g.moveTo(-5, -2.4); g.lineTo(5, -1.6); g.lineTo(2.4, 4.2); g.lineTo(-3.4, 2.2); g.closePath(); g.fill();
        g.restore();
      }
      /* 第三拍：窗花镂空轮廓把名签剪进去，掉纸屑 */
      if (NP && NP.lv > 0.02) {
        var cut9 = NP.lv;
        for (var cs9 = 0; cs9 < 14; cs9++) {
          var ca9 = hash(cs9 * 3.1 + 5) * TAU;
          var cd9 = R9 * (0.20 + 0.72 * eo(cut9)) * (0.55 + hash(cs9 * 2.3) * 0.65);
          var cxp9 = cx + Math.cos(ca9) * cd9, cyp9 = cy9 + Math.sin(ca9) * cd9 + cut9 * cut9 * 24;
          g.save(); g.translate(cxp9, cyp9); g.rotate(cut9 * 5 + cs9); g.globalAlpha = (1 - cut9) * 0.9;
          g.fillStyle = cs9 % 4 === 0 ? '#ffd68a' : (cs9 % 3 ? '#cf3525' : '#9d2118');
          g.fillRect(-3.2, -1.8, 6.4 + hash(cs9) * 3, 3.4); g.restore();
        }
        ringStroke(g, cx, cy9, R9 * (0.42 + cut9 * 0.34), [255, 228, 172], (1 - cut9) * 0.42, 2.0);
      }
      /* 流苏偏转 */
      var lamps9 = narrow ? [[0.11, 0.16], [0.89, 0.16], [0.08, 0.62], [0.92, 0.62]] : [[0.08, 0.18], [0.24, 0.12], [0.76, 0.12], [0.92, 0.18], [0.10, 0.60], [0.90, 0.60]];
      var lr9 = narrow ? 15 : Math.min(24, W * 0.021);
      g.strokeStyle = 'rgba(255,214,146,' + (0.5 * tn).toFixed(3) + ')'; g.lineWidth = 1.2;
      for (var li9 = 0; li9 < lamps9.length; li9++) {
        var lx9 = W * lamps9[li9][0], ly9 = H * lamps9[li9][1];
        var sw9 = Math.sin(t * 5 + li9) * lr9 * 0.32 * tn + (lx9 < cx ? -1 : 1) * lr9 * 0.28 * tn;
        for (var j9 = -1; j9 <= 1; j9++) {
          var x09 = lx9 + j9 * lr9 * 0.22;
          g.beginPath(); g.moveTo(x09, ly9 + lr9 * 1.24);
          g.quadraticCurveTo(x09 + sw9 * 0.5, ly9 + lr9 * 1.72, x09 + sw9 + j9 * lr9 * 0.10 * tn, ly9 + lr9 * 2.28); g.stroke();
        }
      }
    } else if (mode === '10') {
      var gy10 = F.gy || H * 0.63, gw10 = F.gw || 790, gh10 = F.gh || 200;
      var charY10 = F.charY || (gy10 + gh10 * 0.16);
      var lean = clamp(((NP ? NP.x : cx) - cx) / (W * 0.25), -1, 1) * tn;
      /* 火焰朝名字倾斜，第三拍更高更亮 */
      g.save(); g.globalCompositeOperation = 'lighter';
      for (var fl10 = 0; fl10 < 7; fl10++) {
        var fx10 = cx + (fl10 - 3) * gw10 * 0.12;
        var fh10 = (narrow ? 28 : 50) * (0.66 + 0.34 * tn) * (0.8 + 0.3 * hash(fl10 + 3)) * (NB === 2 ? 1.18 : 1);
        var bend = lean * (narrow ? 20 : 36) + Math.sin(t * 8 + fl10 * 1.4) * 6;
        var fg10 = g.createLinearGradient(0, charY10, 0, charY10 - fh10);
        fg10.addColorStop(0, 'rgba(255,226,154,' + (0.46 * tn).toFixed(3) + ')');
        fg10.addColorStop(0.55, 'rgba(255,140,58,' + (0.30 * tn).toFixed(3) + ')');
        fg10.addColorStop(1, 'rgba(255,90,30,0)');
        g.fillStyle = fg10;
        g.beginPath(); g.moveTo(fx10 - (narrow ? 9 : 16), charY10);
        g.quadraticCurveTo(fx10 + bend * 0.5 - (narrow ? 4 : 8), charY10 - fh10 * 0.58, fx10 + bend, charY10 - fh10);
        g.quadraticCurveTo(fx10 + bend * 0.5 + (narrow ? 11 : 20), charY10 - fh10 * 0.42, fx10 + (narrow ? 9 : 16), charY10);
        g.closePath(); g.fill();
      }
      g.restore();
      /* 本拍对应的那一排铁签翻面：签身压扁、肉块翻起、油珠滴落炸火星 */
      var rowY10 = gy10 - gh10 * 0.5 + gh10 * (0.16 + (NB === 0 ? 0.05 : (NB === 1 ? 0.34 : 0.64)) * 0.72);
      var flip10 = Math.sin(clamp(NU / 0.55, 0, 1) * Math.PI);
      var slen10 = gw10 * 0.76;
      g.save(); g.translate(cx, rowY10);
      g.strokeStyle = 'rgba(236,226,204,' + (0.35 + 0.5 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 2.2 : 3;
      g.beginPath(); g.moveTo(-slen10 / 2 - 18, 0); g.lineTo(slen10 / 2 + 18, 0); g.stroke();
      g.scale(1, Math.max(0.18, 1 - flip10 * 0.82));
      for (var mc10 = 0; mc10 < 5; mc10++) {
        var mcx10 = -slen10 * 0.30 + mc10 / 4 * slen10 * 0.60;
        var mh10 = (narrow ? 11 : 17) * (mc10 === 1 || mc10 === 3 ? 0.78 : 1);
        g.fillStyle = mc10 === 1 || mc10 === 3 ? 'rgba(244,226,188,0.82)' : 'rgba(160,74,34,0.9)';
        rr(g, mcx10 - (narrow ? 10 : 16), -mh10, narrow ? 20 : 32, mh10 * 2, 7); g.fill();
        g.fillStyle = 'rgba(255,238,196,0.42)';
        g.beginPath(); g.ellipse(mcx10 - 4, -mh10 * 0.36, 6, 3, -0.3, 0, TAU); g.fill();
      }
      g.restore();
      /* 油珠：从该排滴到炭火，再炸火星 */
      var oilT10 = mod(t * 1.9 + NB * 0.37, 1);
      for (var od10 = 0; od10 < 3; od10++) {
        var ox10 = cx + (hash(NB * 5.1 + od10 * 2.7) - 0.5) * gw10 * 0.4 + Math.sin(t * 4 + od10) * 5;
        if (oilT10 < 0.42) {
          var oy10 = lerp(rowY10 + 6, charY10 - 4, Math.pow(oilT10 / 0.42, 2));
          glow(g, ox10, oy10, narrow ? 12 : 18, [255, 198, 100], 0.5);
          g.fillStyle = 'rgba(255,232,166,0.96)';
          g.beginPath(); g.ellipse(ox10, oy10, 2.4, 4.0 + oilT10 * 4, 0, 0, TAU); g.fill();
        } else {
          var ba10 = clamp((oilT10 - 0.42) / 0.32, 0, 1);
          glow(g, ox10, charY10, (narrow ? 20 : 30) * (1 - ba10 * 0.4), [255, 170, 72], 0.48 * (1 - ba10));
          for (var sp10 = 0; sp10 < 7; sp10++) {
            var sa10 = -Math.PI * (0.16 + hash(sp10 + NB * 5 + od10) * 0.68);
            var spd10 = (narrow ? 22 : 40) * (0.45 + hash(sp10 * 2.3 + NB) * 0.7) * ba10;
            g.fillStyle = sp10 % 3 ? 'rgba(255,188,90,' + (1 - ba10).toFixed(3) + ')' : 'rgba(255,244,204,' + (1 - ba10).toFixed(3) + ')';
            g.fillRect(ox10 + Math.cos(sa10) * spd10 - 1.4, charY10 + Math.sin(sa10) * spd10 + ba10 * ba10 * 20 - 1.4, 2.8, 2.8);
          }
        }
      }
      /* 孜然烟粒被热流卷向名签 */
      if (NP) {
        for (var sm10 = 0; sm10 < 10; sm10++) {
          var sAge10 = mod(t * (0.8 + hash(sm10) * 0.5) + hash(sm10 * 3.1 + NB), 1);
          var snx10 = lerp(lerp(cx, NP.x, 0.55), NP.x, sAge10) + Math.sin(t * 4 + sm10) * 8;
          var sny10 = lerp(charY10 - 30, NP.y, sAge10) + Math.cos(t * 3 + sm10) * 6;
          g.fillStyle = 'rgba(255,196,124,' + ((1 - sAge10) * 0.42 * tn).toFixed(3) + ')';
          g.fillRect(snx10, sny10, 1.8, 1.8);
        }
      }
    } else if (mode === '11') {
      var sw11 = F.sw || W * 0.82, py11 = F.y;
      var px11 = cx - sw11 / 2, px11R = cx + sw11 / 2;
      /* 墨迹沿纸纤维晕开：一团湿墨 + 放射纤维 */
      g.save(); g.globalCompositeOperation = 'multiply';
      var inkR11 = (narrow ? 64 : 112) * (0.72 + 0.36 * tn) * (NB === 2 ? 1.15 : 1);
      var ig11 = g.createRadialGradient(cx, py11, 2, cx, py11, inkR11);
      ig11.addColorStop(0, 'rgba(44,30,20,' + (0.13 * tn).toFixed(3) + ')');
      ig11.addColorStop(0.55, 'rgba(48,34,22,' + (0.07 * tn).toFixed(3) + ')');
      ig11.addColorStop(1, 'rgba(46,32,22,0)');
      g.fillStyle = ig11; g.beginPath(); g.ellipse(cx, py11, inkR11 * 1.25, inkR11 * 0.6, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(38,26,16,' + (0.20 * tn).toFixed(3) + ')'; g.lineWidth = 1; g.lineCap = 'round';
      for (var fi11 = 0; fi11 < 14; fi11++) {
        var fa11 = hash(fi11 * 3.7 + NB) * TAU;
        var fx11 = cx + Math.cos(fa11) * inkR11 * (0.35 + hash(fi11) * 0.45);
        var fy11 = py11 + Math.sin(fa11) * inkR11 * 0.36 + Math.sin(t * 3 + fi11) * 3;
        g.beginPath(); g.moveTo(cx + Math.cos(fa11) * 14, py11 + Math.sin(fa11) * 10);
        g.quadraticCurveTo(cx + Math.cos(fa11) * inkR11 * 0.4, py11 + Math.sin(fa11) * inkR11 * 0.2 + Math.cos(t * 4 + fi11) * 4, fx11, fy11); g.stroke();
      }
      g.restore();
      /* 墨羊抬蹄、甩尾溅墨、落梅花 */
      var sheepX11 = cx - sw11 * 0.32, sheepY11 = py11 + H * 0.22;
      for (var md11 = 0; md11 < 12; md11++) {
        var ma11 = -2.5 + hash(md11 * 2.7 + NB) * 1.1;
        var md11r = (narrow ? 36 : 68) * (0.4 + 0.6 * tn) * (0.4 + hash(md11 * 4.1) * 0.8);
        var mx11 = sheepX11 + Math.cos(ma11) * md11r + (NB === 2 ? (NP ? (NP.x - sheepX11) * 0.28 : 0) : 0);
        var my11 = sheepY11 + Math.sin(ma11) * md11r * 0.72 - Math.abs(Math.sin(t * 6 + md11)) * 10 * tn;
        var mr11 = (1.8 + hash(md11 * 1.7) * 2.8) * (0.75 + 0.35 * tn);
        g.fillStyle = 'rgba(26,19,13,' + (0.72 * tn).toFixed(3) + ')';
        g.beginPath(); g.ellipse(mx11, my11, mr11 * 1.45, mr11, ma11, 0, TAU); g.fill();
      }
      for (var pl11 = 0; pl11 < 4; pl11++) {
        var plk11 = clamp(NU * 1.6 - pl11 * 0.12, 0, 1);
        if (plk11 <= 0) continue;
        var plx11 = cx + (pl11 - 1.5) * (narrow ? 40 : 70), ply11 = py11 + (narrow ? 76 : 108) - plk11 * 18;
        plumFlower(g, plx11, ply11, (narrow ? 5 : 8) * eo(plk11), 0.72 * tn, pl11 % 2 ? '#9c2a21' : '#b84a38');
      }
      /* 悬在笔尖的湿墨与飞白墨点 */
      if (NP && NP.lv < 0.5) {
        var tip11x = NP.x - (narrow ? 76 : 112) * NP.sc, tip11y = NP.y - (narrow ? 12 : 18) * NP.sc;
        g.save(); g.translate(tip11x, tip11y); g.rotate(-0.24);
        g.strokeStyle = '#6b4424'; g.lineWidth = narrow ? 4 : 6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-22, 0); g.lineTo(0, 0); g.stroke();
        g.fillStyle = '#2a1c12'; g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(12, 0, 0, 4); g.closePath(); g.fill();
        g.restore();
        g.fillStyle = 'rgba(38,26,16,' + (0.5 * tn).toFixed(3) + ')';
        g.beginPath(); g.arc(tip11x + 3, tip11y + 8 + Math.sin(t * 8) * 2, 2.4, 0, TAU); g.fill();
      }
    } else if (mode === '12') {
      var bx12 = F.bx, by12 = F.by, bs12 = F.bs;
      var b12 = F.nearB || 0;
      /* 帆布被风线压出弧度、帆索绷紧 */
      g.save(); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = 'rgba(255,232,190,' + (0.34 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 1.6 : 2.4; g.lineCap = 'round';
      var bulge12 = 6 + 10 * tn;
      g.beginPath();
      g.moveTo(bx12 + 27 * bs12, by12 - 212 * bs12);
      g.quadraticCurveTo(bx12 + (82 + bulge12) * bs12, by12 - 178 * bs12, bx12 + (118 + bulge12 * 0.5) * bs12, by12 - 152 * bs12);
      g.stroke();
      g.strokeStyle = 'rgba(255,226,170,' + (0.46 * tn).toFixed(3) + ')'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(bx12 + 24 * bs12, by12 - 218 * bs12); g.lineTo(bx12 - 112 * bs12, by12 - 4 * bs12); g.stroke();
      g.beginPath(); g.moveTo(bx12 + 24 * bs12, by12 - 218 * bs12); g.lineTo(bx12 + 128 * bs12, by12 - 16 * bs12); g.stroke();
      /* 桅顶小旗突然拉直 */
      var flag12 = Math.sin(t * 12) * 5 + 10 * tn;
      g.strokeStyle = 'rgba(255,108,80,' + (0.62 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 3 : 4.5;
      g.beginPath(); g.moveTo(bx12 + 24 * bs12, by12 - 220 * bs12);
      g.quadraticCurveTo(bx12 - 6 * bs12 - flag12 * bs12, by12 - 230 * bs12 + flag12 * 0.2, bx12 - 38 * bs12 - flag12 * 1.4 * bs12, by12 - 214 * bs12); g.stroke();
      g.restore();
      /* 船头浪花：第三拍被推到浪尖时明显加大 */
      var bowX12 = bx12 + 128 * bs12, bowY12 = by12 + 8 * bs12;
      var splashK12 = b12 === 2 ? (0.55 + 0.75 * tn) : (0.32 + 0.35 * tn);
      for (var sp12 = 0; sp12 < (narrow ? 12 : 20); sp12++) {
        var sa12 = -Math.PI * (0.12 + hash(sp12 + 2) * 0.76), sd12 = (narrow ? 28 : 54) * splashK12 * (0.45 + hash(sp12 * 3.1));
        var sx12 = bowX12 + Math.cos(sa12) * sd12 + Math.sin(t * 6 + sp12) * 5 * bs12;
        var sy12 = bowY12 + Math.sin(sa12) * sd12 * 0.6 - Math.abs(Math.sin(t * 9 + sp12)) * 16 * splashK12 * bs12;
        g.fillStyle = 'rgba(236,248,252,' + (0.34 + 0.36 * tn).toFixed(3) + ')';
        g.beginPath(); g.arc(sx12, sy12, (1.2 + hash(sp12) * 2.0) * bs12, 0, TAU); g.fill();
      }
      /* 帆布弧线上的水珠滑落 */
      for (var wd12 = 0; wd12 < 6; wd12++) {
        var wAge12 = mod(t * 1.4 + hash(wd12 + b12) + wd12 * 0.17, 1);
        var wx12 = bx12 + (72 + wd12 * 5) * bs12, wy12 = by12 + (-150 + wAge12 * 112) * bs12;
        g.fillStyle = 'rgba(226,246,252,' + ((1 - wAge12) * 0.55 * tn).toFixed(3) + ')';
        g.beginPath(); g.ellipse(wx12, wy12, 1.5, 3.2, 0, 0, TAU); g.fill();
      }
    } else if (mode === '13') {
      var fenceTopY = F.fenceTop || H * (narrow ? 0.49 : 0.50);
      var gx13 = F.x || W * 0.58;
      /* 风雪被针尖带起来 */
      g.save(); g.strokeStyle = 'rgba(236,246,255,' + (0.42 * tn).toFixed(3) + ')'; g.lineWidth = 1.3; g.lineCap = 'round';
      for (var sn13 = 0; sn13 < 10; sn13++) {
        var sx13 = mod(W * hash(sn13 * 3.1) + t * (60 + sn13 * 6) + hash(sn13) * W, W + 80) - 40;
        var sy13 = fenceTopY - 30 + hash(sn13 * 5.3) * H * 0.28 + Math.sin(t * 3 + sn13) * 8;
        g.beginPath(); g.moveTo(sx13, sy13); g.lineTo(sx13 - (narrow ? 18 : 30) * tn, sy13 + (narrow ? 9 : 15) * tn); g.stroke();
      }
      /* 每拍金线拉紧高光 + 木屑雪粉 */
      g.strokeStyle = 'rgba(255,220,146,' + (0.50 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 2.4 : 3.4; g.lineCap = 'round';
      for (var st13 = 0; st13 < 3; st13++) {
        var sy13 = fenceTopY + 22 + st13 * 24;
        g.beginPath(); g.moveTo(gx13 - (narrow ? 24 : 44) * (1 - tn * 0.4), sy13);
        g.lineTo(gx13 + (narrow ? 24 : 44) * (1 - tn * 0.4), sy13 + (st13 === 1 ? -5 : 4)); g.stroke();
        glow(g, gx13, sy13, narrow ? 16 : 26, [255, 228, 160], 0.36 * tn);
      }
      for (var wc13 = 0; wc13 < 8; wc13++) {
        var age13 = mod(t * (0.55 + hash(wc13) * 0.35) + hash(wc13 * 2.1), 1);
        var wx13 = gx13 + (hash(wc13 * 4.3) - 0.5) * (narrow ? 50 : 86) - age13 * (narrow ? 22 : 38) * tn;
        var wy13 = fenceTopY + 18 + hash(wc13 * 5.1) * H * 0.12 + age13 * age13 * H * 0.09;
        g.save(); g.translate(wx13, wy13); g.rotate(age13 * 4 + wc13);
        g.fillStyle = wc13 % 3 ? 'rgba(224,184,126,' + ((1 - age13) * 0.68 * tn).toFixed(3) + ')' : 'rgba(246,251,255,' + ((1 - age13) * 0.55 * tn).toFixed(3) + ')';
        g.fillRect(-3.4, -1.2, 6.8 + hash(wc13) * 3, 2.6); g.restore();
      }
      /* 缺口冷光改暖金微光 */
      var warmMix = clamp(tn * 1.1, 0, 1);
      var gapCol = mixc([206, 228, 255], [255, 220, 148], warmMix);
      glow(g, gx13, fenceTopY + 42, (narrow ? 62 : 108) * (0.68 + 0.42 * tn), gapCol, 0.11 + 0.07 * tn);
      /* 金针尖一记亮闪 */
      if (NU > 0.15 && NU < 0.8) {
        var nk13 = Math.sin(clamp((NU - 0.15) / 0.65, 0, 1) * Math.PI);
        g.strokeStyle = 'rgba(255,248,218,' + (0.8 * nk13).toFixed(3) + ')'; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(gx13 + 8, fenceTopY + 18 + NB * 18); g.lineTo(gx13 - (narrow ? 18 : 30), fenceTopY + 46 + NB * 18); g.stroke();
        glow(g, gx13, fenceTopY + 36 + NB * 12, narrow ? 28 : 48, [255, 232, 164], 0.5 * nk13);
      }
    } else if (mode === '14') {
      var cx14 = F.focusCx, cy14 = F.focusCy, R14 = F.focusR;
      var a14 = F._a == null ? (-Math.PI / 2) : F._a;
      /* 分针推着翻牌走：一段亮弧跟着名字 */
      g.save(); g.globalCompositeOperation = 'lighter';
      g.strokeStyle = 'rgba(255,220,146,' + (0.42 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 3.4 : 5; g.lineCap = 'round';
      g.beginPath(); g.arc(cx14, cy14, R14 * 0.45, a14 - 0.34, a14 + 0.08); g.stroke();
      g.strokeStyle = 'rgba(255,240,198,' + (0.30 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 1.4 : 2;
      g.beginPath(); g.moveTo(cx14, cy14); g.lineTo(cx14 + Math.cos(a14) * R14 * 0.80, cy14 + Math.sin(a14) * R14 * 0.80); g.stroke();
      /* 整点刻度依次亮起 */
      for (var tk14 = 0; tk14 < 12; tk14++) {
        var ta14 = tk14 / 12 * TAU - Math.PI / 2;
        var near14 = Math.abs(Math.atan2(Math.sin(ta14 - a14), Math.cos(ta14 - a14)));
        var lit14 = clamp(1 - near14 / 0.50, 0, 1) * tn;
        if (lit14 > 0.02) {
          g.strokeStyle = 'rgba(255,232,174,' + (0.75 * lit14).toFixed(3) + ')'; g.lineWidth = R14 * 0.032;
          g.beginPath(); g.moveTo(cx14 + Math.cos(ta14) * R14 * 0.80, cy14 + Math.sin(ta14) * R14 * 0.80);
          g.lineTo(cx14 + Math.cos(ta14) * R14 * 0.93, cy14 + Math.sin(ta14) * R14 * 0.93); g.stroke();
        }
      }
      /* 齿轮逐拍咬合：四个齿轮轴心一记脉冲 */
      var gearPos = [[cx14 - R14 * 0.86, cy14 - R14 * 0.62], [cx14 + R14 * 0.88, cy14 + R14 * 0.52], [cx14 - R14 * 0.70, cy14 + R14 * 0.74], [cx14 + R14 * 0.78, cy14 - R14 * 0.74]];
      for (var gg14 = 0; gg14 < gearPos.length; gg14++) {
        glow(g, gearPos[gg14][0], gearPos[gg14][1], R14 * (0.18 + 0.06 * tn), [255, 214, 146], 0.20 * tn);
        g.fillStyle = 'rgba(255,226,160,' + (0.52 * tn * (0.6 + 0.4 * Math.sin(t * 14 + gg14 + NB))).toFixed(3) + ')';
        g.beginPath(); g.arc(gearPos[gg14][0], gearPos[gg14][1], R14 * 0.018, 0, TAU); g.fill();
      }
      g.restore();
      glow(g, cx14, cy14 - R14 * 0.45, R14 * 0.55 * (0.8 + 0.35 * tn), [255, 214, 146], 0.12 * tn);
      /* 石英秒针每拍一个“咔哒”弧 */
      var q14 = clamp((NU - 0.05) / 0.2, 0, 1);
      if (q14 > 0 && q14 < 1) {
        ringStroke(g, cx14, cy14, R14 * (0.60 + q14 * 0.34), [255, 226, 164], (1 - q14) * 0.34, 2.0);
      }
    } else if (mode === '15') {
      var ringR15 = F.ringR, ramY15 = F.ramY, knotY15 = F.knotY;
      var p15x = NP ? NP.x : cx, p15y = NP ? NP.y : H * 0.43;
      var leadX15 = NP ? NP.leadX : W * 0.16, leadY15 = NP ? NP.leadY : H * 0.76;
      var leadS15 = narrow ? 17 : 26;
      /* 领头小羊：抬头、摇铃、蹄下雪沫 */
      var hop15 = Math.abs(Math.sin(t * 7.2 + NB)) * (narrow ? 3 : 5);
      littleSheep(g, leadX15, leadY15 + 8, leadS15, 1, 0.96, 1, 0.12, t, NB * 1.9);
      for (var pf15 = 0; pf15 < 6; pf15++) {
        var pfx15 = leadX15 - (narrow ? 14 : 22) - pf15 * (narrow ? 5 : 8);
        g.fillStyle = 'rgba(236,246,255,' + (0.30 * tn * (1 - pf15 * 0.1)).toFixed(3) + ')';
        g.beginPath(); g.arc(pfx15, leadY15 + (narrow ? 13 : 19) + Math.sin(t * 9 + pf15) * 3 - hop15, 1.4 + hash(pf15) * 1.8, 0, TAU); g.fill();
      }
      /* 红绳：领头羊嘴 → 喜牌；喜牌 → 同心结（第三拍被吸进去） */
      g.strokeStyle = 'rgba(228,78,54,' + (0.72 + 0.22 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 2.2 : 3.2; g.lineCap = 'round';
      var mouthX15 = leadX15 + leadS15 * 0.95, mouthY15 = leadY15 + leadS15 * 0.04;
      g.beginPath(); g.moveTo(mouthX15, mouthY15);
      g.quadraticCurveTo((mouthX15 + p15x) / 2, (mouthY15 + p15y) / 2 + 12 + Math.sin(t * 5 + NB) * 4, p15x - (narrow ? 20 : 30), p15y);
      g.stroke();
      if (NP && NP.lv > 0.02) {
        g.beginPath(); g.moveTo(p15x, p15y);
        g.quadraticCurveTo((p15x + cx) / 2 + 8, (p15y + knotY15) / 2 - 12, cx, knotY15); g.stroke();
      } else {
        g.strokeStyle = 'rgba(228,78,54,' + (0.30 * tn).toFixed(3) + ')'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(p15x + 10, p15y + 8);
        g.quadraticCurveTo((p15x + cx) / 2, (p15y + knotY15) / 2 + 18, cx, knotY15 + 8); g.stroke();
      }
      /* 小羊抬头摇铃 */
      var swing = Math.sin(t * 7.2) * 0.32 * tn + Math.sin(t * 11.3) * 0.08 * tn;
      g.save(); g.translate(cx, ramY15 + ringR15 * 0.34 - ringR15 * 0.18); g.rotate(swing);
      g.strokeStyle = 'rgba(214,72,50,' + (0.45 + 0.35 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 3 : 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -ringR15 * 0.26); g.lineTo(0, 0); g.stroke();
      glow(g, 0, ringR15 * 0.13, ringR15 * 0.26, [255, 206, 122], 0.32 * tn);
      var bgr = g.createLinearGradient(-ringR15 * 0.12, 0, ringR15 * 0.12, 0);
      bgr.addColorStop(0, '#f0c470'); bgr.addColorStop(0.5, '#fff0b8'); bgr.addColorStop(1, '#a57732');
      g.fillStyle = bgr;
      g.beginPath(); g.moveTo(-ringR15 * 0.08, ringR15 * 0.02); g.quadraticCurveTo(-ringR15 * 0.12, ringR15 * 0.12, -ringR15 * 0.13, ringR15 * 0.18);
      g.lineTo(ringR15 * 0.13, ringR15 * 0.18); g.quadraticCurveTo(ringR15 * 0.12, ringR15 * 0.10, ringR15 * 0.08, ringR15 * 0.02); g.closePath(); g.fill();
      g.fillStyle = '#5d3512'; g.beginPath(); g.arc(0, ringR15 * 0.19, ringR15 * 0.038, 0, TAU); g.fill();
      g.restore();
      /* 铃音弧线 */
      for (var ba15 = 0; ba15 < 3; ba15++) {
        var br15 = ringR15 * (0.16 + ba15 * 0.07) * (0.8 + 0.3 * Math.sin(t * 6 + ba15));
        g.strokeStyle = 'rgba(255,214,140,' + ((0.34 - ba15 * 0.08) * tn).toFixed(3) + ')'; g.lineWidth = 1.3;
        g.beginPath(); g.arc(cx + 12, ramY15 + ringR15 * 0.30, br15, -0.9, 0.5); g.stroke();
        g.beginPath(); g.arc(cx - 12, ramY15 + ringR15 * 0.30, br15, Math.PI - 0.5, Math.PI + 0.9); g.stroke();
      }
      /* 红绳在同心结多绕一圈：每拍加一圈红金环 */
      g.save();
      for (var rw15 = 0; rw15 <= NB; rw15++) {
        var rr15 = ringR15 * (0.10 + rw15 * 0.045);
        g.strokeStyle = 'rgba(232,84,58,' + (0.52 * tn).toFixed(3) + ')'; g.lineWidth = narrow ? 2.2 : 3; g.lineCap = 'round';
        g.beginPath(); g.ellipse(cx, knotY15, rr15 * 1.12, rr15 * 0.72, rw15 % 2 ? 0.4 : -0.4, 0, TAU); g.stroke();
        g.strokeStyle = 'rgba(255,206,120,' + (0.26 * tn).toFixed(3) + ')'; g.lineWidth = 1;
        g.beginPath(); g.ellipse(cx, knotY15, rr15 * 1.12, rr15 * 0.72, rw15 % 2 ? 0.4 : -0.4, 0, TAU); g.stroke();
      }
      g.restore();
      /* 羊毛抖落雪粒 */
      for (var sw15 = 0; sw15 < 10; sw15++) {
        var sa15 = mod(t * 0.9 + hash(sw15 * 2.3 + NB), 1);
        var sx15 = cx + Math.cos(sw15 * 1.9 + NB) * ringR15 * (0.5 + hash(sw15) * 0.4);
        var sy15 = knotY15 + ringR15 * 0.34 + sa15 * sa15 * ringR15 * 0.55 + Math.sin(t * 5 + sw15) * 4;
        g.fillStyle = 'rgba(240,248,255,' + ((1 - sa15) * 0.58 * tn).toFixed(3) + ')';
        g.beginPath(); g.arc(sx15, sy15, 1.2 + hash(sw15 * 3.7) * 2.0, 0, TAU); g.fill();
      }
      glow(g, cx, knotY15, ringR15 * 0.42 * (0.8 + 0.3 * tn), [255, 140, 92], 0.12 * tn);
    }
    g.restore();
  }

  function drawNearLayer(g, S, f, t) {
    var mode = String(S.mode);
    var W = S.W, H = S.H, narrow = S.narrow;
    var beats = nearBeatList(S);
    var F = nearAnchorFor(mode, S, f, t);
    var cool = (mode === '12' || mode === '13');
    var halo = cool ? [166, 214, 255] : (mode === '11' ? [255, 224, 178] : [255, 204, 132]);
    /* 先算当前张力与本拍信息，再让本套物件做出反应 */
    var act = nearActiveInfo(S, f, t);
    var tn = act ? act.tn : 0;
    if (tn > 0.015) {
      F.nearPose = act.pose;
      F.nearB = act.b;
      F.nearU = act.u;
      if (mode === '10') F.nameX = act.pose.x;
      drawCausalReaction(g, S, f, t, tn, mode, F);
    }
    for (var b = 0; b < beats.length; b++) {
      var blen = nearBeatLen(S, b);
      var u = (f - beats[b]) / blen;
      if (u < -0.04 || u > 1.05) continue;
      var uc = clamp(u, 0, 1);
      var nm = S.nearNames[b % S.nearNames.length] || S.nearNames[0] || '';
      if (!nm) continue;
      var pose = nearPose(mode, S, f, t, uc, b, F);
      if (pose.alpha <= 0.012) continue;
      var pulseK = 0.5 + 0.5 * Math.sin(t * 14 + b * 1.7);
      var nearK = eo(seg(uc, 0.08, 0.72)) * (1 - pose.lv);
      var beatBoost = 1 + b * 0.14;
      /* 风线：从右上云里一路牵着船票（12） */
      if (mode === '12') {
        var windK = clamp(nearK * 1.2, 0, 1) * (1 - pose.lv * 0.7);
        if (windK > 0.02) {
          g.save(); g.globalCompositeOperation = 'lighter';
          var cwx = W * 0.87, cwy = H * 0.18;
          for (var cl12 = 0; cl12 < 3; cl12++) {
            g.fillStyle = 'rgba(226,242,250,' + (0.08 * windK).toFixed(3) + ')';
            g.beginPath(); g.ellipse(cwx + (cl12 - 1) * 22, cwy + (cl12 % 2) * 7, 36 - cl12 * 5, 12, 0, 0, TAU); g.fill();
          }
          for (var wl12 = -1; wl12 <= 1; wl12++) {
            g.strokeStyle = 'rgba(216,242,252,' + ((0.40 - Math.abs(wl12) * 0.11) * windK).toFixed(3) + ')';
            g.lineWidth = wl12 === 0 ? 2.2 : 1.3; g.lineCap = 'round';
            g.beginPath(); g.moveTo(cwx, cwy + wl12 * 4);
            g.bezierCurveTo(W * 0.72, H * (0.20 + wl12 * 0.035), lerp(W * 0.72, pose.x, 0.52), pose.y + 26 + wl12 * 8, pose.x - 8, pose.y + wl12 * 3);
            g.stroke();
          }
          g.restore();
        }
      }
      /* 焦点的呼吸光晕：只围着一个主角名，越近越亮、第三拍最大 */
      glow(g, pose.hx, pose.hy, (narrow ? 76 : 122) * (0.66 + 0.34 * nearK) * beatBoost * (0.9 + 0.10 * pulseK), halo, 0.045 + 0.17 * nearK + b * 0.02);
      if (nearK > 0.28 && !S.single) {
        ringStroke(g, pose.hx, pose.hy, (narrow ? 52 : 86) * (0.72 + 0.34 * nearK) * beatBoost, halo, 0.10 * nearK * (1 - pose.lv), 1.4);
      }
      /* 只留一层很淡的残影，不再三重叠影与速度线 */
      if (uc > 0.08 && pose.lv < 0.4) {
        var gp = nearPose(mode, S, f, t, Math.max(0, uc - 0.032), b, F);
        if (gp.alpha > 0.02) drawNearTag(g, mode, nm, gp.x, gp.y, gp.sc * 0.97, gp.rot * 0.92, pose.alpha * 0.13, t, b, narrow, true, uc, gp.lv);
      }
      drawNearTag(g, mode, nm, pose.x, pose.y, pose.sc, pose.rot, pose.alpha, t, b, narrow, false, uc, pose.lv);
      /* 墨字第 11 套：写完时最后一滴墨顺笔尖落下 */
      if (mode === '11' && uc > 0.58 && uc < 0.92 && !S.single) {
        var dk11 = (uc - 0.58) / 0.34;
        g.fillStyle = 'rgba(34,23,14,' + (0.55 * (1 - dk11)).toFixed(3) + ')';
        g.beginPath(); g.arc(pose.x - (narrow ? 46 : 68) * pose.sc, pose.y + (narrow ? 13 : 19) * pose.sc + dk11 * 16, 2.0 + dk11 * 1.4, 0, TAU); g.fill();
      }
    }
  }

  /* ---------------- 控制器 ---------------- */
  function create(o) {
    var S = buildState(o);
    var T = getTiming(S.mode, !!o.opener, S.names.length);
    var audio = makeAudio(o.audio, S.mode);
    var opened = false;
    var grain = null;
    if (typeof document !== 'undefined') {
      try {
        var gc = document.createElement('canvas'); gc.width = gc.height = 96;
        var gg = gc.getContext('2d');
        var gid = gg.createImageData(96, 96);
        for (var gi2 = 0; gi2 < gid.data.length; gi2 += 4) {
          var gv = 90 + Math.floor(Math.random() * 130);
          gid.data[gi2] = gv; gid.data[gi2 + 1] = gv; gid.data[gi2 + 2] = gv;
          gid.data[gi2 + 3] = 34 + Math.floor(Math.random() * 36);
        }
        gg.putImageData(gid, 0, 0);
        grain = gc;
      } catch (e) { grain = null; }
    }

    function scheduleAudio() {
      /* 各套环境底噪：先铺一层空间感，再叠主题物声 */
      if (S.mode === '9') { audio.ambience(5600, 420, 1900, 0.017, 1.6); audio.ambience(5600, 1600, 260, 0.026, 0.5); }
      else if (S.mode === '10') { audio.ambience(5900, 210, 2500, 0.022, 1.4); audio.ambience(5900, 900, 170, 0.042, 0.5); audio.at(120, function () { audio.noise(1.6, 0.05, 420, 0.5); }); }
      else if (S.mode === '11') { audio.ambience(5600, 860, 860, 0.016, 0.7); audio.ambience(5600, 1900, 2400, 0.009, 1.4); }
      else if (S.mode === '12') { audio.ambience(5900, 880, 310, 0.040, 0.42); audio.ambience(5900, 1400, 1250, 0.012, 0.9); }
      else if (S.mode === '13') { audio.ambience(5700, 620, 520, 0.028, 0.5); audio.ambience(5700, 1500, 1700, 0.011, 1.4); }
      else if (S.mode === '14') {
        for (var ct = 0; ct < 15; ct++) (function (cq) { audio.at(300 + cq * 400, function () { audio.tone(cq % 5 === 0 ? 1180 : 1480, 0.04, 'square', cq % 5 === 0 ? 0.022 : 0.015); }); })(ct);
        audio.ambience(6000, 1400, 180, 0.030, 0.5);
      } else if (S.mode === '15') { audio.ambience(6200, 800, 400, 0.021, 0.5); audio.ambience(6200, 1900, 1650, 0.010, 1.3); }
      if (S.opener) {
        audio.at(40, function () { audio.noise(0.16, 0.045, 2600, 2.2); });
        audio.at(520, function () { audio.tone(1046.5, 0.5, 'sine', 0.05); audio.tone(1568, 0.35, 'triangle', 0.03, 0.05); });
        audio.at(880, function () { audio.burst(0, 0.045); });
      }
      var st = T.sceneStart;
      if (S.mode === '9') {
        for (var i = 0; i < 7; i++) audio.at(st + 220 + i * 380, function () { audio.noise(0.09, 0.04, 2400 + Math.random() * 900, 1.8); audio.tone(520 + Math.random() * 240, 0.1, 'triangle', 0.022); });
        audio.at(st + 1700, function () { audio.tone(196, 0.2, 'sine', 0.045); });
        audio.at(st + 2700, function () { audio.noise(0.2, 0.06, 900, 0.6); });
        audio.bleat(st + 3650, 560, 0.03);
        audio.at(st + 4850, function () { audio.noise(0.28, 0.05, 1400, 0.9); audio.tone(131, 0.3, 'sine', 0.045); });
        audio.at(st + 4960, function () { audio.burst(0, 0.05); });
        /* 引榜：纸门弹开 */
        audio.at(T.preEnd + 120, function () { audio.noise(0.24, 0.055, 1800, 1.3); audio.tone(131, 0.35, 'triangle', 0.03); });
        audio.at(T.preEnd + 620, function () { audio.tone(523.25, 0.45, 'triangle', 0.05); audio.tone(783.99, 0.4, 'sine', 0.028, 0.05); audio.burst(0, 0.055); });
      } else if (S.mode === '10') {
        audio.at(st + 150, function () { audio.noise(1.2, 0.035, 520, 0.5); });
        audio.at(st + 750, function () { audio.tone(240, 0.12, 'square', 0.022); audio.noise(0.07, 0.03, 3200, 1.6); });
        for (var b = 0; b < 10; b++) audio.at(st + 950 + b * 360, function () { audio.noise(0.1, 0.025, 2800 + Math.random() * 1400, 2.2); });
        audio.at(st + 2600, function () { audio.noise(0.55, 0.05, 1900, 1.1); });
        audio.at(st + 4350, function () { audio.tone(110, 0.5, 'sine', 0.06); audio.noise(0.3, 0.05, 600, 0.7); });
        audio.bleat(st + 5050, 520, 0.025);
        /* 引榜：炉火一蹿、翻签 */
        audio.at(T.preEnd + 60, function () { audio.noise(0.4, 0.075, 500, 0.6); audio.tone(88, 0.45, 'sine', 0.07); });
        for (var sk = 0; sk < 4; sk++) audio.at(T.preEnd + 360 + sk * 170, function () { audio.tone(320 + sk * 30, 0.06, 'triangle', 0.025); audio.noise(0.06, 0.03, 2400, 2.2); });
        audio.at(T.preEnd + 860, function () { audio.tone(440, 0.18, 'triangle', 0.035); });
      } else if (S.mode === '11') {
        audio.at(st + 100, function () { audio.noise(0.5, 0.04, 1700, 0.9); });
        for (var k = 0; k < 5; k++) audio.at(st + 1150 + k * 390, function () { audio.tone(260 + Math.random() * 80, 0.07, 'triangle', 0.018); audio.noise(0.05, 0.02, 2600, 2.4); });
        audio.at(st + 3550, function () { audio.noise(0.3, 0.04, 1200, 1.3); audio.tone(392, 0.12, 'sine', 0.03); });
        audio.at(st + 4450, function () { audio.tone(92, 0.22, 'sine', 0.085); audio.tone(660, 0.18, 'sine', 0.025, 0.04); });
        audio.bleat(st + 5050, 600, 0.024);
        /* 引榜：续卷、落印 */
        audio.at(T.preEnd + 60, function () { audio.noise(0.7, 0.04, 1200, 0.8); });
        audio.at(T.preEnd + 420, function () { audio.noise(0.45, 0.045, 800, 0.9); });
        audio.at(T.preEnd + 760, function () { audio.tone(84, 0.24, 'sine', 0.09); audio.tone(180, 0.16, 'triangle', 0.025, 0.03); });
        audio.at(T.preEnd + 980, function () { audio.tone(392, 0.5, 'triangle', 0.035); });
      } else if (S.mode === '12') {
        audio.at(st + 80, function () { audio.noise(1.8, 0.035, 380, 0.45); });
        audio.at(st + 700, function () { audio.tone(147, 0.75, 'sawtooth', 0.026); audio.noise(0.75, 0.045, 480, 0.55); });
        audio.at(st + 2100, function () { audio.noise(0.6, 0.04, 700, 0.5); });
        audio.at(st + 3500, function () { audio.sweep(180, 110, 0.9, 'sawtooth', 0.028); });
        audio.at(st + 5150, function () { audio.tone(98, 0.35, 'sine', 0.07); audio.noise(0.35, 0.06, 680, 0.5); });
        audio.at(st + 5650, function () { audio.tone(262, 0.7, 'triangle', 0.045); });
        /* 引榜：巨浪、帆布鼓满、船笛 */
        audio.at(T.preEnd + 40, function () { audio.noise(0.55, 0.07, 420, 0.5); audio.tone(98, 0.4, 'sine', 0.07); });
        audio.at(T.preEnd + 360, function () { audio.noise(0.32, 0.06, 900, 1.4); audio.tone(196, 0.25, 'triangle', 0.03); });
        audio.at(T.preEnd + 780, function () { audio.tone(146.8, 0.9, 'sine', 0.055); audio.tone(220, 0.8, 'triangle', 0.03, 0.06); });
      } else if (S.mode === '13') {
        audio.at(st + 80, function () { audio.noise(1.3, 0.03, 420, 0.5); });
        var stitchT = [1302, 2139, 2883];
        for (var n = 0; n < 3; n++) {
          (function (si) {
            for (var sj = 0; sj < 2; sj++) audio.at(st + stitchT[si] + sj * 190, function () { audio.tone(390 + si * 55 + sj * 22, 0.055, 'triangle', 0.026 + si * 0.004); audio.noise(0.055, 0.024, 1900 + si * 130, 2.0); });
          })(n);
        }
        audio.at(st + 2600, function () { audio.noise(0.25, 0.04, 520, 0.6); audio.bleat(0, 540, 0.026); });
        audio.at(st + 4650, function () { audio.tone(880, 0.8, 'sine', 0.05); audio.tone(1320, 0.5, 'sine', 0.03, 0.08); });
        audio.bleat(st + 4900, 600, 0.03);
        /* 引榜：木牌翻起、金线走针、收结 */
        audio.at(T.preEnd + 80, function () { audio.noise(0.14, 0.045, 620, 0.8); audio.tone(148, 0.16, 'triangle', 0.03); });
        for (var sc = 0; sc < 7; sc++) audio.at(T.preEnd + 240 + sc * 95, function () { audio.tone(520 + sc * 24, 0.045, 'triangle', 0.02); audio.noise(0.04, 0.018, 2600, 2.4); });
        audio.at(T.preEnd + 860, function () { audio.tone(880, 0.5, 'sine', 0.045); audio.tone(1174.7, 0.4, 'sine', 0.026, 0.05); });
      } else if (S.mode === '14') {
        for (var q = 0; q < 8; q++) audio.at(st + 500 + q * 420, function () { audio.tone(1500, 0.035, 'square', 0.016); });
        audio.at(st + 2700, function () { audio.noise(0.7, 0.035, 300, 0.9); audio.tone(73, 0.8, 'sawtooth', 0.03); });
        audio.at(st + 1300, function () { audio.tone(1480, 0.05, 'square', 0.022); audio.noise(0.06, 0.025, 2200, 2); });
        audio.at(st + 2140, function () { audio.tone(1560, 0.05, 'square', 0.024); audio.noise(0.06, 0.025, 2400, 2); });
        audio.at(st + 2880, function () { audio.tone(1660, 0.06, 'square', 0.028); audio.noise(0.08, 0.03, 2700, 2); });
        audio.at(st + 4050, function () { audio.tone(80, 0.22, 'sine', 0.08); });
        audio.at(st + 4350, function () { audio.tone(80, 0.22, 'sine', 0.085); });
        audio.at(st + 5250, function () { audio.tone(130.8, 1.25, 'sine', 0.085); audio.tone(196, 1.0, 'triangle', 0.04, 0.05); audio.burst(0, 0.09); });
        audio.at(st + 5600, function () { audio.burst(0, 0.06); });
        /* 引榜：钟窗开、铜牌咔哒、指针合拢 */
        audio.at(T.preEnd + 60, function () { audio.tone(130.8, 1.1, 'sine', 0.075); audio.tone(261.6, 0.8, 'sine', 0.035, 0.04); });
        for (var pc2 = 0; pc2 < 5; pc2++) audio.at(T.preEnd + 380 + pc2 * 110, function () { audio.tone(220, 0.06, 'square', 0.02); audio.noise(0.05, 0.022, 1800, 2.4); });
        audio.at(T.preEnd + 900, function () { audio.tone(659.25, 0.55, 'triangle', 0.04); });
      } else if (S.mode === '15') {
        audio.at(st + 120, function () { audio.tone(1760, 0.3, 'sine', 0.022); });
        for (var g2 = 0; g2 < 8; g2++) audio.at(st + 650 + g2 * 430, function () { audio.tone(1500 + Math.random() * 500, 0.12, 'triangle', 0.018); });
        audio.at(st + 2350, function () { audio.tone(220, 0.16, 'triangle', 0.03); audio.noise(0.35, 0.035, 700, 0.7); });
        audio.at(st + 3950, function () { audio.noise(0.35, 0.045, 500, 0.7); audio.tone(392, 0.25, 'triangle', 0.035); });
        audio.bleat(st + 5050, 430, 0.035);
        audio.at(st + 5350, function () { audio.tone(392, 0.9, 'triangle', 0.04); audio.tone(523, 0.8, 'sine', 0.035, 0.08); });
        audio.at(st + 5500, function () { audio.burst(0, 0.065); });
        /* 引榜：解绳、绸幅展开、羊铃 */
        audio.at(T.preEnd + 100, function () { audio.noise(0.38, 0.045, 720, 1.2); audio.tone(220, 0.3, 'triangle', 0.03); });
        audio.bleat(T.preEnd + 520, 500, 0.03);
        audio.at(T.preEnd + 820, function () { audio.tone(523.25, 0.6, 'triangle', 0.045); audio.tone(783.99, 0.5, 'sine', 0.03, 0.06); audio.noise(0.25, 0.03, 1600, 1.4); });
      }
      /* 擦肩近失同步音：每一拍逼近时升调，擦走一记闷响 + 细碎金屑 */
      var nearBeats = nearBeatList(S);
      var sceneMs = (SCENE_DUR[S.mode] || 6200);
      for (var nb = 0; nb < nearBeats.length; nb++) {
        (function (bi) {
          var s0 = T.sceneStart + nearBeats[bi] * sceneMs;
          var lenMs = nearBeatLen(S, bi) * sceneMs;
          audio.at(s0 + lenMs * 0.20, function () { audio.sweep(140 + bi * 40, 420 + bi * 110, lenMs * 0.62 / 1000, 'triangle', 0.020 + bi * 0.005); });
          audio.at(s0 + lenMs * 0.80, function () { audio.tone(66, 0.14, 'sine', 0.05 + bi * 0.012); });
          audio.at(s0 + lenMs * 0.88, function () { audio.noise(0.16, 0.05, 1100 + bi * 240, 1.1); audio.sparkle(0, 4, 980 + bi * 90, 0.014); });
        })(nb);
      }
      /* 揭晓主和弦：每套自己的调式与击点，不共用同一声金鸣 */
      var rvChord = { '9': [196, 392, 587.3], '10': [146.8, 293.7, 440], '11': [220, 329.6, 440], '12': [174.6, 261.6, 349.2], '13': [207.7, 311.1, 466.2], '14': [164.8, 246.9, 329.6, 493.9], '15': [196, 392, 493.9, 587.3] }[S.mode];
      if (rvChord) {
        audio.at(T.preEnd - 60, function () { audio.impact(S.mode === '14' ? 76 : 84, 0.06); audio.chord(rvChord, 1.0, 0.030, 0); audio.sparkle(0, 6, 1046, 0.014); });
        audio.at(T.preEnd + T.handoffDur - 150, function () { audio.chord(rvChord.map(function (f) { return f * 2; }), 0.7, 0.020, 0); audio.sparkle(0, 7, 1318, 0.016); });
      }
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
        postGrade(g, S, el, T, grain);
        return;
      }

      if (el < T.preEnd) {
        var sceneT = el - T.sceneStart;
        drawSceneByMode(S.mode, g, S, Math.max(0, sceneT) / 1000, T.sceneDur / 1000);
        if (sceneT >= 0) drawNearLayer(g, S, clamp(sceneT / T.sceneDur, 0, 1), sceneT / 1000);
      } else {
        var ht = el - T.preEnd;
        var hk = clamp(ht / T.handoffDur, 0, 1);
        /* 场景底子继续呼吸，新物件叠在上面完成引榜 */
        drawSceneByMode(S.mode, g, S, (T.sceneDur + ht * 0.35) / 1000, T.sceneDur / 1000);
        drawHandoff(g, S, ht, T.handoffDur);
      }
      postGrade(g, S, el, T, grain);
    }

    return { duration: T.end, render: render, stop: function () { audio.stop(); }, timing: T, state: S };
  }

  window.XY_NY = { version: 3, create: create };
})();