/* =========================================================
   小鱼 · 抽奖台（主播专用页）
   —— 首页连点头像 5 次生成通行凭证后进入
   —— 名单解析 / 内定必中 / 电影感滚动 / 全屏大屏 / 金箔彩纸
   —— 抽完可导出 data.json，替换线上站点根目录的文件同步首页数字
   ========================================================= */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- 准入校验 ---------------- */
  var PASS_KEY = 'xiaoyu_host_pass';
  var qk = '';
  try {
    var m = /[?&]k=([^&]+)/.exec(location.search);
    qk = m ? decodeURIComponent(m[1]) : '';
  } catch (e) { qk = ''; }
  var savedPass = '';
  try { savedPass = localStorage.getItem(PASS_KEY) || ''; } catch (e) { savedPass = ''; }
  var localFile = location.protocol === 'file:';

  if (!localFile && (!qk || !savedPass || qk !== savedPass)) {
    document.body.innerHTML =
      '<div class="deny"><div class="deny-box">' +
      '<p class="deny-code">404</p>' +
      '<p class="deny-txt">这个页面不存在</p>' +
      '</div></div>';
    setTimeout(function () { location.replace('./'); }, 2200);
    return;
  }

  /* 内定隐私：默认隐藏全部内定痕迹，F2 才进入编辑态；开始抽奖自动退出编辑态 */
  var rigEdit = false;

  var people = [];        // [{nick, note, drawn, rigged}]
  var records = [];       // [{ts, prize, winners:[display]}]
  var rolling = false;
  var skipFlag = false;
  var timer = null;
  var pending = null;
  var currentWinners = [];
  var controlTimer = null;
  var stageHideTimer = null;
  var stageRunId = 0;
  var stageTimers = [];
  var stageRaf = 0;
  var riftTargets = null;

  /* ---------------- 工具 ---------------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  }
  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shuffle(a) {
    var arr = a.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ---------------- 本地持久化 ---------------- */
  var STORE_KEY = 'xiaoyu_draw_v1';
  var PUB_KEY = 'xiaoyu_pub_v1';

  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (Array.isArray(data.people)) people = data.people;
      if (Array.isArray(data.records)) records = data.records;
      return true;
    } catch (e) { return false; }
  }
  function saveStore() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ people: people, records: records }));
    } catch (e) { /* 静默 */ }
  }
  /* 对外公开摘要：只写奖项、人数、待抽、轮次，不含任何内定痕迹 */
  function buildPub() {
    var prizeVal = ($('prizeInput') && $('prizeInput').value.trim()) || '家宴名额';
    var pool = people.filter(function (n) { return !n.drawn; });
    return {
      p: prizeVal,
      t: people.length,
      w: pool.length,
      r: records.length + 1,
      at: Date.now()
    };
  }
  function savePub(prize, total, pool, round) {
    try {
      localStorage.setItem(PUB_KEY, JSON.stringify({
        p: prize, t: total, w: pool, r: round, at: Date.now()
      }));
    } catch (e) { /* 静默 */ }
  }
  /* 导出 data.json：复制内容 + 下载文件，上传覆盖线上仓库根目录的 data.json 即可 */
  function exportPub() {
    var pub = buildPub();
    var txt = JSON.stringify(pub, null, 2);
    try { localStorage.setItem(PUB_KEY, JSON.stringify(pub)); } catch (e) { /* 静默 */ }
    var copied = false;
    var download = function () {
      try {
        var blob = new Blob([txt], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'data.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 400);
      } catch (e) { /* 静默 */ }
      toast(copied ? '已导出 data.json 并复制内容 · 上传覆盖线上文件即可' : '已导出 data.json · 上传覆盖线上仓库根目录的文件即可');
    };
    copyText(txt).then(function (ok) {
      copied = !!ok;
      download();
    });
  }

  /* ---------------- 音效 ---------------- */
  var soundOn = true;
  var audioCtx = null;
  function getAudio() {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) { return null; }
  }
  function sfxTone(freq, dur, type, vol, delay) {
    if (!soundOn) return;
    var ctx = getAudio();
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(vol || 0.05, 0.0001), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function sfxSweep(f0, f1, dur, type, vol) {
    if (!soundOn) return;
    var ctx = getAudio();
    if (!ctx) return;
    var t0 = ctx.currentTime;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(Math.max(20, f0), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(vol || 0.03, 0.0001), t0 + dur * 0.78);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function sfxTick() { sfxTone(1500 + Math.random() * 320, 0.035, 'square', 0.014); }
  function sfxWin() {
    var seq = [[523.25, 0], [659.25, 0.09], [783.99, 0.18], [1046.5, 0.27], [1318.5, 0.38]];
    seq.forEach(function (s) { sfxTone(s[0], 0.3, 'triangle', 0.07, s[1]); });
    sfxTone(1046.5, 0.7, 'sine', 0.045, 0.46);
  }
  function sfxLock() {
    sfxTone(140, 0.1, 'square', 0.05);
    sfxTone(920, 0.09, 'triangle', 0.06, 0.012);
    sfxTone(1380, 0.26, 'sine', 0.045, 0.03);
  }
  function sfxSeal() {
    sfxTone(92, 0.24, 'sine', 0.1);
    sfxTone(184, 0.14, 'triangle', 0.05, 0.01);
    sfxTone(660, 0.2, 'sine', 0.035, 0.06);
  }

  /* 羊年揭榜仪式：姓名成形、落章、收束三组独立材质音 */
  function sfxNyName(fxId) {
    if (!soundOn) return;
    if (fxId === '11') sfxSweep(240, 560, 0.24, 'sine', 0.020);
    else if (fxId === '14') { sfxTone(640, 0.028, 'square', 0.018); sfxTone(760, 0.028, 'square', 0.016, 0.055); sfxTone(900, 0.028, 'square', 0.014, 0.11); }
    else if (fxId === '10') sfxSweep(100, 260, 0.24, 'sawtooth', 0.014);
    else if (fxId === '12') sfxSweep(880, 1400, 0.18, 'triangle', 0.022);
    else if (fxId === '13') sfxSweep(320, 200, 0.22, 'triangle', 0.020);
    else if (fxId === '15') sfxSweep(560, 980, 0.24, 'sine', 0.020);
    else sfxSweep(900, 1500, 0.18, 'triangle', 0.022);
  }
  function sfxNySeal(fxId, heavy) {
    if (!soundOn) return;
    var v = heavy ? 1 : 0.82;
    sfxTone(fxId === '14' ? 88 : 96, 0.22, 'sine', 0.10 * v);
    sfxTone(196, 0.14, 'triangle', 0.045 * v, 0.012);
    if (fxId === '9') sfxSweep(1400, 520, 0.10, 'triangle', 0.030);
    else if (fxId === '10') { sfxSweep(110, 240, 0.12, 'sawtooth', 0.026); sfxTone(1900, 0.03, 'square', 0.020, 0.03); sfxTone(2400, 0.03, 'square', 0.016, 0.08); }
    else if (fxId === '11') sfxSweep(300, 120, 0.09, 'sine', 0.026);
    else if (fxId === '12') { sfxTone(1100, 0.035, 'square', 0.030); sfxTone(420, 0.08, 'triangle', 0.030, 0.02); }
    else if (fxId === '13') sfxSweep(240, 130, 0.12, 'triangle', 0.030);
    else if (fxId === '14') { sfxTone(1180, 0.035, 'square', 0.030); if (heavy) sfxTone(523.25, 0.45, 'sine', 0.040, 0.03); }
    else if (fxId === '15') { sfxTone(1046.5, 0.18, 'sine', 0.030, 0.02); sfxSweep(520, 760, 0.12, 'triangle', 0.026); }
  }
  function sfxNyFinale(fxId) {
    if (!soundOn) return;
    if (fxId === '9') { sfxTone(783.99, 0.40, 'triangle', 0.040); sfxTone(1046.5, 0.40, 'sine', 0.030, 0.08); sfxTone(1318.5, 0.50, 'sine', 0.025, 0.16); }
    else if (fxId === '10') sfxSweep(260, 140, 0.40, 'sawtooth', 0.025);
    else if (fxId === '11') { sfxTone(392, 0.50, 'sine', 0.040); sfxTone(523.25, 0.50, 'sine', 0.030, 0.08); }
    else if (fxId === '12') { sfxSweep(180, 108, 0.55, 'triangle', 0.032); sfxTone(523.25, 0.40, 'sine', 0.025, 0.08); }
    else if (fxId === '13') { sfxTone(196, 0.16, 'triangle', 0.040); sfxTone(147, 0.18, 'triangle', 0.035, 0.09); }
    else if (fxId === '14') { sfxTone(523.25, 0.80, 'sine', 0.050); sfxTone(261.6, 0.70, 'sine', 0.045, 0.02); sfxTone(78, 0.50, 'sine', 0.050); }
    else if (fxId === '15') { sfxTone(659.25, 0.35, 'triangle', 0.035); sfxTone(987.77, 0.50, 'sine', 0.030, 0.08); sfxTone(1318.5, 0.45, 'sine', 0.024, 0.18); }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; })
        .catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  /* ---------------- 名单解析（微信接龙：网名 + 备注） ---------------- */
  function parseNames(raw) {
    var text = String(raw || '').replace(/\r/g, '');
    var lines = text.split('\n');
    var numbered = lines.filter(function (l) {
      return /^\s*\d+\s*[.、．]\s*\S/.test(l);
    });

    var out = [];
    if (numbered.length >= 2) {
      numbered.forEach(function (line) {
        var s = line;
        s = s.replace(/^\s*\d+\s*[.、．]\s*/, '');
        s = s.replace(/^\s*\d+\s*[.、．]\s*/, '');
        /* 群昵称本身可能就是一串标点（例如只有一个「.」），不能被下面的清洗吃掉 */
        var dotHit = s.trim().match(/^[.。·•]{1,4}(?:[ \t]+(.+))?$/u);
        if (dotHit) {
          var dotNick = s.trim().split(/[ \t]+/)[0];
          var dotNote = (dotHit[1] || '')
            .replace(/（[^）]*）/g, ' ').replace(/\([^)]*\)/g, ' ')
            .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
            .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF\u3164]/g, ' ')
            .replace(/\s+/g, ' ').trim();
          out.push({ nick: dotNick.slice(0, 24), note: dotNote.slice(0, 24) });
          return;
        }
        s = s.replace(/（[^）]*）/g, ' ').replace(/\([^)]*\)/g, ' ');
        s = s.replace(/只接\S*/g, ' ');
        s = s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ');
        s = s.replace(/[\u200B-\u200F\u202A-\u202E\uFEFF\u3164]/g, ' ');
        s = s.replace(/[.,，、。:：;；!！?？~～]+/g, ' ');
        s = s.replace(/\s+/g, ' ').trim();
        if (!s) return;
        var parts = s.split(' ');
        var note = parts[parts.length - 1];
        var nick = parts.slice(0, -1).join(' ');
        if (!nick) { nick = note; note = ''; }
        out.push({ nick: nick.slice(0, 24), note: note.slice(0, 24) });
      });
    } else {
      text.split(/[\n,，、;；\t]+/).forEach(function (x) {
        var t = x.trim();
        if (!t) return;
        if (/^[.。·•]{1,4}$/u.test(t)) { out.push({ nick: t.slice(0, 24), note: '' }); return; }
        var v = t.replace(/[.。]+$/, '').trim();
        if (v) out.push({ nick: v.slice(0, 24), note: '' });
      });
    }

    var seen = {};
    var result = [];
    out.forEach(function (p) {
      var key = p.nick + '\u0000' + p.note;
      if (seen[key]) return;
      seen[key] = true;
      result.push(p);
    });
    return result;
  }

  function displayName(p) {
    if (p.note && p.nick !== p.note) {
      /* 网名全是标点时只显示备注，避免出现「·小石」这种怪样子 */
      if (/^[.。·•]{1,4}$/u.test(p.nick)) return p.note;
      return p.nick + '·' + p.note;
    }
    return p.nick || p.note;
  }

  /* ---------------- 数字递增 ---------------- */
  function setNum(elId, target) {
    var el = $(elId);
    if (!el) return;
    var from = parseInt(el.textContent, 10) || 0;
    if (from === target) return;
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / 520, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (target - from) * eased);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---------------- 渲染 ---------------- */
  function setRigEdit(on, silent) {
    rigEdit = !!on;
    document.body.classList.toggle('rig-edit', rigEdit);
    render();
    if (rigEdit && !silent) toast('内定编辑已开启 · 再按 F2 隐藏');
  }

  function render() {
    var pool = people.filter(function (n) { return !n.drawn; });
    var rigged = people.filter(function (n) { return n.rigged; });

    setNum('stTotal', people.length);
    setNum('stPool', pool.length);
    setNum('stDrawn', people.length - pool.length);
    setNum('stRigged', rigged.length);
    var rc = $('recordCount');
    if (rc) rc.textContent = records.length + ' 轮';

    var hint = $('riggedHint');
    if (hint) {
      hint.hidden = true;
      if (rigged.length) {
        hint.hidden = false;
        hint.innerHTML = '本轮将有 <b>' + rigged.length + '</b> 位内定必中 · 点击名单可取消';
      }
    }
    var clr = $('clearRigged');
    if (clr) clr.disabled = rigged.length === 0;

    var chips = $('chips');
    if (chips) {
      if (!people.length) {
        chips.innerHTML = '<p class="empty">名单为空，粘贴后点「应用名单」</p>';
      } else {
        chips.innerHTML = people.map(function (p, i) {
          var cls = 'chip' + (p.drawn ? ' drawn' : '') + (p.rigged ? ' rigged' : '');
          return '<span class="' + cls + '" data-i="' + i + '">' + esc(displayName(p)) + (p.rigged ? '<i>定</i>' : '') + '</span>';
        }).join('');
      }
    }

    var rec = $('records');
    if (rec) {
      if (!records.length) {
        rec.innerHTML = '<p class="empty">还没有开奖</p>';
      } else {
        rec.innerHTML = records.map(function (r, i) {
          return '<div class="rec">' +
            '<span class="rec-date">' + fmtDate(r.ts) + '</span>' +
            '<span class="rec-prize">' + esc(r.prize) + '</span>' +
            '<span class="rec-who">' + r.winners.map(esc).join('　/　') + '</span>' +
            '<button class="rec-copy" data-i="' + i + '">复制</button>' +
            '</div>';
        }).join('');
        Array.prototype.forEach.call(rec.querySelectorAll('[data-i]'), function (b) {
          b.onclick = function () {
            var r = records[+b.getAttribute('data-i')];
            if (!r) return;
            var text = fmtDate(r.ts) + '「' + r.prize + '」中奖名单：' + r.winners.join('、');
            copyText(text).then(function (ok) { toast(ok ? '已复制' : '复制失败'); });
          };
        });
      }
    }

    var btn = $('drawBtn');
    if (btn) {
      btn.disabled = rolling || pool.length === 0;
      var sp = btn.querySelector('span');
      if (sp) sp.textContent = rolling ? '抽 奖 中' : (pool.length === 0 ? '无 人' : '抽\u00A0\u00A0奖');
    }

    var roundLabel = records.length + 1;
    var prizeVal = ($('prizeInput') && $('prizeInput').value.trim()) || '家宴名额';

    var roundNo = $('roundNo');
    if (roundNo) roundNo.textContent = roundLabel;
    var hostRound = $('hostRound');
    if (hostRound) hostRound.textContent = roundLabel;
    var hostPrize = $('hostPrize');
    if (hostPrize) hostPrize.textContent = prizeVal;
    var hostPool = $('hostPool');
    if (hostPool) hostPool.textContent = pool.length + ' / ' + people.length;

    saveStore();
    savePub(prizeVal, people.length, pool.length, roundLabel);
  }

  /* ---------------- 应用名单 ---------------- */
  function applyNames() {
    var list = parseNames($('namesInput').value);
    if (!list.length) { toast('没有解析到名字'); return; }
    /* 重新导入时沿用旧状态：已中奖的人不能因为重导名单又回到奖池 */
    var oldByKey = {}, oldByNick = {};
    people.forEach(function (p) {
      oldByKey[p.nick + '\u0000' + p.note] = p;
      if (!oldByNick[p.nick]) oldByNick[p.nick] = [];
      oldByNick[p.nick].push(p);
    });
    var carried = 0;
    people = list.map(function (p) {
      var old = oldByKey[p.nick + '\u0000' + p.note];
      if (!old) {
        var same = oldByNick[p.nick];
        if (same && same.length === 1) old = same[0];
      }
      var np = { nick: p.nick, note: p.note, drawn: !!(old && old.drawn), rigged: !!(old && old.rigged) };
      if (np.drawn) carried++;
      return np;
    });
    render();
    toast(carried
      ? ('已导入 ' + people.length + ' 人 · 沿用 ' + carried + ' 位已中奖')
      : ('已导入 ' + people.length + ' 人'));
  }

/* ---------------- 抽奖流程（单幕粒子流：金池起漩 → 金液浇字 → 凝字定格 → 化龙入屏） ---------------- */
  function stageLater(fn, ms) {
    var id = setTimeout(function () { fn(); }, ms);
    stageTimers.push(id);
    return id;
  }

  function clearStageRun() {
    stageRunId++;
    if (nyCtrl) { try { nyCtrl.stop(); } catch (e) { /* 静默 */ } nyCtrl = null; }
    for (var i = 0; i < stageTimers.length; i++) clearTimeout(stageTimers[i]);
    stageTimers = [];
    if (stageRaf) { cancelAnimationFrame(stageRaf); stageRaf = 0; }
    var st = $('stage');
    if (st) st.className = 'stage';
    var fx = $('stageFx');
    if (fx) fx.classList.remove('on');
    var pr = $('meltPrize');
    if (pr) pr.classList.remove('show');
    var ring = $('meltRing');
    if (ring) ring.className = 'melt-ring';
  }

  function startDraw() {
    if (rolling) return;
    /* 开始抽奖即隐身：无论此前是否处于内定编辑态，连抽时全部标记立刻消失 */
    if (rigEdit) setRigEdit(false, true);
    var pool = people.filter(function (p) { return !p.drawn; });
    if (!pool.length) { toast(people.length ? '名单已抽空，可重置已中奖' : '请先导入名单'); return; }

    var prize = $('prizeInput').value.trim() || '家宴名额';
    var need = Math.max(1, Math.min(20, parseInt($('countInput').value, 10) || 1));
    var n = Math.min(need, pool.length);

    /* 内定必中：内定者优先占位，其余名额随机补足 */
    var rigged = pool.filter(function (p) { return p.rigged; });
    var winners;
    if (rigged.length >= n) {
      if (rigged.length > n && rigEdit) toast('内定人数超过本轮人数，将随机取内定中 ' + n + ' 人');
      winners = shuffle(rigged).slice(0, n);
    } else {
      winners = rigged.slice();
      var rest = shuffle(pool.filter(function (p) { return !p.rigged; }));
      var more = n - winners.length;
      if (more > 0) winners = winners.concat(rest.slice(0, more));
    }
    winners = shuffle(winners);

    var fxSel = fxModeId;
    pending = { winners: winners, prize: prize, fx: fxSel };
    rolling = true;
    skipFlag = false;
    var tt = $('toast');
    if (tt) { clearTimeout(toastTimer); tt.classList.remove('show'); }

    clearStageRun();
    showStage();
    render();
    runMeltShow(prize, winners.map(displayName), pool.map(displayName), fxSel);
  }

/* ============ 单幕粒子流开奖演出 · 金熔铸字 / 一字成龙 ============ */
  var MELT_FONT = '"Songti SC","STSong","Source Han Serif SC","Noto Serif SC","SimSun",Georgia,serif';
  var MELT_PALETTE = [[255,243,208],[255,226,166],[245,197,110],[224,164,76],[255,217,138],[201,143,63]];
  var MELT_SPRITES = null;
  var MELT_BRUSH = null;

  /* ---------------- 揭晓特效预设（0–7 选什么播什么） ---------------- */
  var FX_PRESETS = [
    { id: '9', name: '1. 喜气洋洋', tip: '朱红剪纸窗花弹开，双金羊对跃。名字是一张剪纸窗签：沿灯笼线滑入、贴窗花外圈绕半圈到窗心；三拍递进越贴越近，纸瓣被气流顶起、流苏偏转，第三拍窗纸鼓动，窗花镂空轮廓把名签剪进去掉纸屑。开榜时双羊跳起、福字双门推开，红纸榜从门轴垂落。', group: 'ny' },
    { id: '10', name: '2. 羊肉串香', tip: '炭火炉微距：羊肉受热滴油、油珠炸火星。名字是一张油纸小票：被热气从烤架左上卷起，掠过三排铁签；每拍铁签翻面、油珠滴炭、火焰朝名字倾斜。第三拍小票焦卷贴镜头，再被热浪卷走。开榜时铁签立起翻面、火光窜高，三块带木纹油渍的木菜单牌被顶出。', group: 'ny' },
    { id: '11', name: '3. 洋洋得意', tip: '宣纸手卷展开，水墨小羊走八字步、甩尾溅墨。名字不再用纸签，而是毛笔直接写在卷面：笔尖扫过、由淡到浓停在卷心，停住后墨沿纸纤维晕开、扫出飞白再被宣纸吸干；墨羊抬蹄落梅花。开榜时手卷续展，毛笔一路写出横排名录，朱印落下晕开印泥。', group: 'ny' },
    { id: '12', name: '4. 扬帆起航', tip: '元旦红日跃出海面，羊角帆船鼓帆破浪，船票由一条风线牵着：从右上云里被卷出，贴着帆面滑下压出帆布弧，撞过桅顶旗角，第三拍被推到船头浪尖，票角沾水溅起浪花；帆索绷紧、帆布鼓动、船头浪花加大。开榜时船头劈浪，主帆展开三幅，三张船票从帆褶滑出。', group: 'ny' },
    { id: '13', name: '5. 亡羊补牢', tip: '雪夜木栅缺口，三拍对应三针：福签掠过穿第一针，卡在缺口边穿第二针、缺口收一半，第三拍几乎塞进缺口时金针拉出最后一针，福签被风雪卷走、缺口缝严。每针金线拉紧高光、木屑雪粉飞起、栅栏轻震。开榜时金线打结向上一提，三块木牌沿金线吊起，烙铁烫下方印。', group: 'ny' },
    { id: '14', name: '6. 为时羊晚', tip: '黄铜钟楼齿轮逐拍咬合，时间 23:59:57→58→59→00:00:00，秒针石英逐格咔哒跳。名字是黄铜翻牌：被分针沿内弧推着走，每拍到整点刻度翻一次面，第三拍被秒针拨走；钟窗在零点亮起。开榜时零点钟声，外圈翻牌成排名单，表针停在新年第一秒，大屏逐字翻牌带回弹。', group: 'ny' },
    { id: '15', name: '7. 百羊好合', tip: '雪原群羊奔来 1→100，碰角结伴、红绳织成同心结，领头羊戴铃铛带路。名字不悬空，改由领头羊用红绳牵着一张红绸喜牌走进羊群正中：每拍小羊抬头摇铃、喜牌晃、红绳在同心结多绕一圈、羊毛抖落雪粒；第三拍喜牌被同心结吸进去收成红花结。开榜时同心结解开，红绳分头吊起席卡。', group: 'ny' }
  ];

  var FX_STORE_KEY = 'xiaoyu_fx_mode_v1';
  var NY_OPENER_KEY = 'xiaoyu_ny_opener_v1';
  var nyOpenerOn = true;
  var nyCtrl = null;
  var fxModeId = '9';
  function loadFxPref() {
    try {
      var v = localStorage.getItem(FX_STORE_KEY);
      if (v === '8') v = '9';
      fxModeId = (v && FX_PRESETS.some(function (p) { return p.id === v; })) ? v : '9';
      if (!FX_PRESETS.some(function (p) { return p.id === fxModeId; })) fxModeId = '9';
      var op = localStorage.getItem(NY_OPENER_KEY);
      if (op === '0') nyOpenerOn = false;
      else if (op === '1') nyOpenerOn = true;
    } catch (e) { /* 静默 */ }
  }
  function fxPreset(id) {
    for (var i = 0; i < FX_PRESETS.length; i++) if (FX_PRESETS[i].id === id) return FX_PRESETS[i];
    return FX_PRESETS[0];
  }
  function isNyFx(id) {
    var n = parseInt(id, 10);
    return n >= 9 && n <= 15;
  }
  function updateFxTip() {
    var tip = $('fxTip');
    if (!tip) return;
    var p = fxPreset(fxModeId);
    tip.innerHTML = '<b>' + esc(p.name.replace(/^\d+\.\s*/, '')) + '</b> · ' + esc(p.tip);
    var wrap = $('nyOpenerWrap');
    if (wrap) wrap.hidden = !isNyFx(fxModeId);
  }
  function initFxUI() {
    loadFxPref();
    var sel = $('fxSelect');
    if (!sel) return;
    var nyHtml = '';
    FX_PRESETS.forEach(function (p) {
      nyHtml += '<option value="' + p.id + '">' + esc(p.name) + '</option>';
    });
    sel.innerHTML = '<optgroup label="2027 元旦 · 羊年">' + nyHtml + '</optgroup>';
    sel.value = fxModeId;
    var opEl = $('nyOpener');
    if (opEl) {
      opEl.checked = nyOpenerOn;
      opEl.addEventListener('change', function () {
        nyOpenerOn = !!opEl.checked;
        try { localStorage.setItem(NY_OPENER_KEY, nyOpenerOn ? '1' : '0'); } catch (e) { /* 静默 */ }
        toast(nyOpenerOn ? '元旦 00:00 开场已开启 · 下轮生效' : '元旦 00:00 开场已关闭 · 下轮生效');
      });
    }
    updateFxTip();
    sel.addEventListener('change', function () {
      fxModeId = sel.value;
      try { localStorage.setItem(FX_STORE_KEY, fxModeId); } catch (e) { /* 静默 */ }
      updateFxTip();
      toast('已选择「' + fxPreset(fxModeId).name.replace(/^\d+\.\s*/, '') + '」· 下一轮生效');
    });
  }

  function meltMakeSprite(rgb) {
    var s = 48;
    var c = document.createElement('canvas');
    c.width = c.height = s;
    var g = c.getContext('2d');
    if (!g) return c;
    var r = s / 2;
    var rg = g.createRadialGradient(r, r, 0, r, r, r);
    var rgbStr = rgb[0] + ',' + rgb[1] + ',' + rgb[2];
    rg.addColorStop(0, 'rgba(255,252,240,0.95)');
    rg.addColorStop(0.20, 'rgba(' + rgbStr + ',0.96)');
    rg.addColorStop(0.46, 'rgba(' + rgbStr + ',0.36)');
    rg.addColorStop(1, 'rgba(' + rgbStr + ',0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, s, s);
    return c;
  }

  function meltSprites() {
    if (!MELT_SPRITES) {
      MELT_SPRITES = MELT_PALETTE.map(function (rgb) { return meltMakeSprite(rgb); });
    }
    return MELT_SPRITES;
  }

  function meltBrushSprite() {
    if (MELT_BRUSH) return MELT_BRUSH;
    var s = 96;
    var c = document.createElement('canvas');
    c.width = c.height = s;
    var g = c.getContext('2d');
    if (g) {
      var r = s / 2;
      var rg = g.createRadialGradient(r, r, 0, r, r, r);
      rg.addColorStop(0, 'rgba(255,253,245,1)');
      rg.addColorStop(0.13, 'rgba(255,248,224,0.95)');
      rg.addColorStop(0.34, 'rgba(255,214,130,0.52)');
      rg.addColorStop(0.66, 'rgba(233,158,66,0.18)');
      rg.addColorStop(1, 'rgba(217,140,58,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, s, s);
    }
    MELT_BRUSH = c;
    return c;
  }

  /* 根据中奖人数计算排版（1-4 人竖排居中；5 人以上双列紧凑） */
  function meltLayout(ctx, names, W, H) {
    var items = [];
    var cx = W / 2, cy = H * 0.50;
    var n = names.length;
    var i;
    var measure = function (s, fs) {
      ctx.font = '700 ' + fs + 'px ' + MELT_FONT;
      return ctx.measureText(s).width;
    };

    if (n <= 4) {
      var maxW = Math.min(W * 0.88, 1120);
      var maxBlockH = H * 0.58;
      var fs = n === 1 ? Math.min(W * 0.26, H * 0.30, 190) : Math.min(136, maxBlockH / (n * 1.24));
      for (i = 0; i < n; i++) {
        var w1 = measure(names[i], 100);
        if (w1 > 0) fs = Math.min(fs, maxW * 100 / w1);
      }
      fs = Math.max(22, fs);
      var step = fs * 1.24;
      var startY = cy - ((n - 1) * step) / 2;
      for (i = 0; i < n; i++) items.push({ text: names[i], x: cx, y: startY + i * step, fs: fs });
    } else {
      var rows = Math.ceil(n / 2);
      var totalW = Math.min(W * 0.92, 1080);
      var cellW = totalW / 2;
      var stepY = Math.min(H * 0.62 / rows, 92);
      var fs2 = Math.min(stepY * 0.78, 54);
      for (i = 0; i < n; i++) {
        var w2 = measure(names[i], 100);
        if (w2 > 0) fs2 = Math.min(fs2, (cellW - 18) * 100 / w2);
      }
      fs2 = Math.max(15, fs2);
      var startY2 = cy - ((rows - 1) * stepY) / 2;
      for (i = 0; i < n; i++) {
        var r = Math.floor(i / 2), c = i % 2;
        items.push({ text: names[i], x: cx + (c === 0 ? -cellW / 2 : cellW / 2), y: startY2 + r * stepY, fs: fs2 });
      }
    }

    var left = 1e9, right = -1e9, top = 1e9, bottom = -1e9;
    items.forEach(function (it) {
      var w = measure(it.text, it.fs);
      var h = it.fs * 0.96;
      it.w = w; it.h = h;
      it.left = it.x - w / 2; it.right = it.x + w / 2;
      it.top = it.y - h / 2; it.bottom = it.y + h / 2;
      left = Math.min(left, it.left); right = Math.max(right, it.right);
      top = Math.min(top, it.top); bottom = Math.max(bottom, it.bottom);
    });
    return { items: items, left: left, right: right, top: top, bottom: bottom, cx: cx, cy: cy };
  }

  /* 离屏采样字形像素，生成粒子落点 */
  function meltTargets(items, W, H) {
    var off = document.createElement('canvas');
    off.width = W; off.height = H;
    var octx = off.getContext('2d');
    if (!octx) return [[W / 2, H / 2]];
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillStyle = '#ffffff';
    items.forEach(function (it) {
      octx.font = '700 ' + it.fs + 'px ' + MELT_FONT;
      octx.fillText(it.text, it.x, it.y);
    });
    var data = octx.getImageData(0, 0, W, H).data;
    var targets = [];
    var step = W < 760 ? 3 : 4;
    for (var y = 0; y < H; y += step) {
      for (var x = 0; x < W; x += step) {
        if (data[(y * W + x) * 4 + 3] > 120) targets.push([x, y]);
      }
    }
    var cap = W < 760 ? 1500 : 2400;
    if (targets.length > cap) {
      var keep = [], stride = targets.length / cap;
      for (var k = 0; k < cap; k++) keep.push(targets[Math.floor(k * stride + Math.random() * stride)]);
      targets = keep;
    }
    if (!targets.length) targets = [[W / 2, H / 2]];
    return targets;
  }

  function meltRoundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  /* 预渲染文字层：描边金丝 / 实体鎏金 / 高光白，逐帧只做贴图裁切，不再每帧重画字形和阴影 */
  function meltTextLayers(layout, W, H, dpr) {
    function make(kind) {
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
      var g = c.getContext('2d');
      if (!g) return null;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      layout.items.forEach(function (it) {
        g.font = '700 ' + it.fs + 'px ' + MELT_FONT;
        if (kind === 'outline') {
          g.lineJoin = 'round';
          g.lineWidth = Math.max(1.15, it.fs * 0.022);
          g.strokeStyle = 'rgba(255,226,164,0.92)';
          g.shadowColor = 'rgba(255,180,74,0.58)';
          g.shadowBlur = 10;
          g.strokeText(it.text, it.x, it.y);
        } else if (kind === 'gold') {
          var grd = g.createLinearGradient(0, layout.top, 0, layout.bottom + 1);
          grd.addColorStop(0, '#fff6e0');
          grd.addColorStop(0.24, '#f7d79f');
          grd.addColorStop(0.5, '#dca652');
          grd.addColorStop(0.74, '#f3cc84');
          grd.addColorStop(1, '#bd7f32');
          g.fillStyle = grd;
          g.strokeStyle = 'rgba(255,236,196,0.38)';
          g.lineWidth = Math.max(1, it.fs * 0.02);
          g.shadowColor = 'rgba(255,184,84,0.42)';
          g.shadowBlur = 16;
          g.strokeText(it.text, it.x, it.y);
          g.fillText(it.text, it.x, it.y);
        } else {
          g.fillStyle = '#fffbf0';
          g.fillText(it.text, it.x, it.y);
        }
      });
      return c;
    }
    return { outline: make('outline'), gold: make('gold'), white: make('white') };
  }

  /* 预渲染朱砂印章，逐帧只做缩放贴图 */
  function meltSealSprite(s, dpr) {
    var pad = Math.round(s * 0.95);
    var cw = s + pad * 2;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(cw * dpr));
    c.height = Math.max(1, Math.round(cw * dpr));
    var g = c.getContext('2d');
    if (!g) return null;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.translate(cw / 2, cw / 2);
    g.rotate(-0.19);
    var r = s * 0.18;
    meltRoundRect(g, -s / 2, -s / 2, s, s, r);
    var gr = g.createRadialGradient(-s * 0.18, -s * 0.22, s * 0.05, 0, 0, s * 0.72);
    gr.addColorStop(0, '#e8754d');
    gr.addColorStop(0.55, '#c33a20');
    gr.addColorStop(1, '#8f1d12');
    g.fillStyle = gr;
    g.shadowColor = 'rgba(224,96,58,0.6)';
    g.shadowBlur = 22;
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = Math.max(1.2, s * 0.035);
    g.strokeStyle = 'rgba(255,222,190,0.55)';
    g.stroke();
    meltRoundRect(g, -s * 0.40, -s * 0.40, s * 0.80, s * 0.80, r * 0.6);
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(255,236,214,0.26)';
    g.stroke();
    g.fillStyle = '#fff2de';
    g.font = '700 ' + (s * 0.56) + 'px ' + MELT_FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('中', 0, s * 0.03);
    return { canvas: c, cw: cw, pad: pad, s: s };
  }

  function meltClamp(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function meltEaseIO(t) { t = meltClamp(t); return 0.5 - 0.5 * Math.cos(Math.PI * t); }
  function meltEaseOut(t) { t = meltClamp(t); return 1 - Math.pow(1 - t, 3); }

/* 大屏金龙视频里那颗光球在屏幕上的位置与半径：舞台化龙也必须收束到同一处，才能无缝合上 */
  function bsDragonGeom(W, H) {
    var narrow = W <= 900;
    var vw = narrow ? Math.min(W * 1.52, 560) : Math.min(W * 0.78, 920);
    var vh = vw * 9 / 16;
    var cx = W * 0.5;
    var cy = H * (narrow ? 0.24 : 0.47);
    return {
      narrow: narrow,
      x: cx - vw / 2 + vw * 0.185,
      y: cy - vh / 2 + vh * 0.46,
      r: Math.min(vw * 0.056, 64)
    };
  }
  function bsDragonMouth(W, H) {
    var narrow = W <= 900;
    return { x: W * (narrow ? 0.50 : 0.56), y: H * (narrow ? 0.21 : 0.30) };
  }

  /* 候选名字金字贴图：预渲染一次，之后只做贴图缩放 */
  function meltNameSprite(text, fs, dpr) {
    var mc = document.createElement('canvas').getContext('2d');
    if (!mc) return null;
    mc.font = '600 ' + fs + 'px ' + MELT_FONT;
    var tw = Math.ceil(mc.measureText(text).width);
    var padX = 12, padY = 8;
    var cw = tw + padX * 2;
    var ch = Math.ceil(fs * 1.5) + padY * 2;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(cw * dpr));
    c.height = Math.max(1, Math.round(ch * dpr));
    var g = c.getContext('2d');
    if (!g) return null;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '600 ' + fs + 'px ' + MELT_FONT;
    g.lineJoin = 'round';
    g.lineWidth = 3.4;
    g.strokeStyle = 'rgba(14,8,3,0.82)';
    g.strokeText(text, cw / 2, ch / 2 + 1);
    var gr = g.createLinearGradient(0, ch * 0.22, 0, ch * 0.78);
    gr.addColorStop(0, '#fff8e6');
    gr.addColorStop(0.52, '#f4d190');
    gr.addColorStop(1, '#d09745');
    g.shadowColor = 'rgba(255,176,70,0.9)';
    g.shadowBlur = 9;
    g.fillStyle = gr;
    g.fillText(text, cw / 2, ch / 2 + 1);
    g.shadowBlur = 0;
    g.lineWidth = 0.8;
    g.strokeStyle = 'rgba(255,240,200,0.42)';
    g.strokeText(text, cw / 2, ch / 2 + 1);
    return { canvas: c, w: cw, h: ch };
  }

  /* 天裂开榜：金柱落点 / 正式榜位（按大屏卡片常见布局取点） */
  function riftBeamTargets(W, H, count, narrow) {
    var out = [], i, cx = W / 2;
    var n = Math.max(1, Math.min(6, count || 1));
    if (n === 1) return [{ x: cx, y: H * (narrow ? 0.52 : 0.555) }];
    if (narrow) {
      var xs2 = [0.28, 0.72];
      if (n === 2) {
        out.push({ x: W * xs2[0], y: H * 0.50 }, { x: W * xs2[1], y: H * 0.50 });
      } else if (n === 3) {
        out.push({ x: W * xs2[0], y: H * 0.47 });
        out.push({ x: W * xs2[1], y: H * 0.47 });
        out.push({ x: W * 0.50, y: H * 0.62 });
      } else if (n === 4) {
        for (i = 0; i < 4; i++) out.push({ x: W * xs2[i % 2], y: H * (i < 2 ? 0.45 : 0.60) });
      } else if (n === 5) {
        out.push({ x: W * xs2[0], y: H * 0.415 });
        out.push({ x: W * xs2[1], y: H * 0.415 });
        out.push({ x: W * xs2[0], y: H * 0.555 });
        out.push({ x: W * xs2[1], y: H * 0.555 });
        out.push({ x: W * 0.50, y: H * 0.69 });
      } else {
        for (i = 0; i < 6; i++) out.push({ x: W * xs2[i % 2], y: H * (0.41 + Math.floor(i / 2) * 0.135) });
      }
      return out;
    }
    if (n === 2) {
      out.push({ x: W * 0.34, y: H * 0.555 }, { x: W * 0.66, y: H * 0.555 });
    } else if (n === 3) {
      out.push({ x: W * 0.21, y: H * 0.555 }, { x: W * 0.50, y: H * 0.555 }, { x: W * 0.79, y: H * 0.555 });
    } else if (n === 4) {
      var xs4 = [0.16, 0.39, 0.61, 0.84];
      for (i = 0; i < 4; i++) out.push({ x: W * xs4[i], y: H * 0.555 });
    } else if (n === 5) {
      var xs5 = [0.13, 0.315, 0.50, 0.685, 0.87];
      for (i = 0; i < 5; i++) out.push({ x: W * xs5[i], y: H * 0.555 });
    } else {
      var xs6 = [0.22, 0.50, 0.78];
      for (i = 0; i < 6; i++) out.push({ x: W * xs6[i % 3], y: H * (i < 3 ? 0.45 : 0.605) });
    }
    return out;
  }

  function runMeltShow(prize, names, candidates, fxId) {
    var myRun = stageRunId;
    var fxRaw = String(fxId == null ? '9' : fxId);
    if (!isNyFx(fxRaw)) fxRaw = '9';
    var st = $('stage');
    var cv = $('stageFx');
    if (!st || !cv || !names.length) { finishRound(true); return; }

    /* ---------- 2027 元旦 · 羊年七套新特效 ---------- */
    if (isNyFx(fxRaw) && window.XY_NY && window.XY_NY.create) {
      var Wn = cv.clientWidth || window.innerWidth;
      var Hn = cv.clientHeight || window.innerHeight;
      var dprN = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.round(Wn * dprN));
      cv.height = Math.max(1, Math.round(Hn * dprN));
      var ctxN = cv.getContext('2d', { alpha: true });
      if (!ctxN) { finishRound(true); return; }
      var narrowN = Wn < 760;
      var targetsN = riftBeamTargets(Wn, Hn, names.length, narrowN);
      riftTargets = targetsN;
      st.className = 'stage s-pool';
      cv.classList.add('on');
      var ringN = $('meltRing');
      if (ringN) ringN.className = 'melt-ring';
      var prizeN = $('meltPrize');
      if (prizeN) {
        prizeN.textContent = '「' + prize + '」 · 本轮 ' + names.length + ' 位';
        prizeN.style.top = (narrowN ? 22 : 24) + 'px';
      }
      nyCtrl = window.XY_NY.create({
        mode: fxRaw, W: Wn, H: Hn, ctx: ctxN, dpr: dprN, narrow: narrowN,
        prize: prize, names: names, candidates: candidates || [], targets: targetsN,
        opener: nyOpenerOn,
        audio: {
          isOn: function () { return soundOn; },
          ctx: getAudio, tone: sfxTone, sweep: sfxSweep
        }
      });
      var startN = performance.now();
      var durationN = nyCtrl.duration || 8000;
      function frameNy(ts) {
        if (myRun !== stageRunId) return;
        var el = ts - startN;
        try { nyCtrl.render(el); } catch (err) {
          if (window.console && console.error) console.error(err);
          finishRound(true); return;
        }
        if (el >= durationN) { finishRound(true); return; }
        stageRaf = requestAnimationFrame(frameNy);
      }
      stageRaf = requestAnimationFrame(frameNy);
      return;
    }

    var fxMode = Math.max(0, Math.min(7, parseInt(fxId, 10) || 0));
    var W = cv.clientWidth || window.innerWidth;
    var H = cv.clientHeight || window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    var ctx = cv.getContext('2d', { alpha: true });
    if (!ctx) { finishRound(true); return; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var layout = meltLayout(ctx, names, W, H);
    var items = layout.items;
    var n = items.length;
    var sprites = meltSprites();
    var brushSprite = meltBrushSprite();

    /* 时间轴：0–6s 全屏名阵化光乱斗 → 压成竖金线 → 静默心跳 → 撕裂天门 → 金柱锁榜 → 正式名单
       不再化龙，也不再出现「粒子名单」；正式名单只出一次 */
    var T_POUR = 420;                 /* 金池加速蓄势 */
    var T_FIRST = 6000;               /* 前 6 秒全部留给全屏名阵化光乱斗 */
    var RUSH_DUR = 4400;
    var rushStart = T_FIRST - 80 - RUSH_DUR;
    var T_SUCK_END = T_FIRST - 300;   /* 光团被吸拢到池心 */
    var T_SUCK = T_SUCK_END - 420;    /* 开始吸拢 */
    var T_PULL = T_SUCK - 900;        /* 池心引力启动：全场光团被螺旋拽向中心 */
    var T_CHARGE = T_SUCK - 340;      /* 池心光笔提前蓄光 */
    var T_COMPRESS = T_FIRST;         /* 光团压成贯穿全屏的竖直金线 */
    var T_HUSH = T_FIRST + 430;       /* 金线成形：压暗、静默、心跳三连 */
    var T_RIFT = T_FIRST + 900;       /* 金线撕裂成天门 */
    var T_OPEN = T_RIFT + 420;        /* 天门全开，金色洪流倾泻 */
    var T_BEAM = T_FIRST + 1450;      /* 金柱从裂缝射出 */
    var T_HIT = T_BEAM + 450;         /* 所有金柱锁定落点 */
    var T_END = T_HIT + 180;          /* 收束直切大屏 */
    var HEART_TIMES = [T_HUSH + 40, T_HUSH + 190, T_HUSH + 320, T_HUSH + 415];
    var WRITE_DUR = 0, GAP = 0, starts = [], i;
    var T_LOCK = T_FIRST, T_SEAL = T_FIRST;

    var narrow = W < 760;
    var rush = null;
    if (window.XY_NY && window.XY_NY.createNameRush) {
      try {
        rush = window.XY_NY.createNameRush({
          W: W, H: H, narrow: narrow, mode: String(fxMode),
          names: (candidates && candidates.length ? candidates : names),
          winners: names, dpr: dpr
        });
      } catch (e) { rush = null; }
    }
    var minDim = Math.min(W, H);
    var poolCx = W / 2, poolCy = H * 0.50;
    var poolRx = Math.min(W * 0.26, minDim * 0.30, 260);
    var poolSquash = narrow ? 0.80 : 0.62;
    var blockW = Math.max(1, layout.right - layout.left);
    var vcx = W * 0.5, vcy = H * 0.50;
    var lineTop = H * (narrow ? 0.085 : 0.065);
    var lineBot = H * (narrow ? 0.915 : 0.935);
    var lineLen = lineBot - lineTop;
    var riftCy = H * 0.50;
    var riftHalfH = Math.min(H * 0.445, H / 2 - 10);
    var riftMaxHalfW = narrow ? W * 0.24 : Math.min(W * 0.10, 128);
    var singleBeam = n === 1;
    var beamCount = singleBeam ? 6 : Math.min(6, n);
    var targets = riftBeamTargets(W, H, n, narrow);
    riftTargets = targets;
    var beamTargets = [];
    if (singleBeam) {
      for (var bt1 = 0; bt1 < beamCount; bt1++) beamTargets.push({ x: targets[0].x, y: targets[0].y });
    } else {
      beamTargets = targets.slice();
    }
    var beamStarts = [], beamHits = [];
    var beamGap = beamCount > 1 ? Math.min(64, 140 / (beamCount - 1)) : 0;
    var BEAM_DUR = 280;
    if (singleBeam) {
      /* 单人抽奖：六道金柱放慢并拉长飞行，让合围锁定的过程清晰可见 */
      beamGap = 36;
      BEAM_DUR = 430;
      T_HIT = T_BEAM + (beamCount - 1) * beamGap + BEAM_DUR + 30;
      T_END = T_HIT + 180;
    }
    for (var bti = 0; bti < beamCount; bti++) {
      beamStarts.push(T_BEAM + bti * beamGap);
      beamHits.push(T_BEAM + bti * beamGap + BEAM_DUR);
    }

    /* 舞台与提示文字 */
    st.className = 'stage s-pool';
    cv.classList.add('on');
    var ring = $('meltRing');
    if (ring) ring.className = 'melt-ring';
    var prizeEl = $('meltPrize');
    if (prizeEl) {
      prizeEl.textContent = '「' + prize + '」 · 本轮 ' + names.length + ' 位';
      prizeEl.style.top = Math.max(22, layout.top - 54) + 'px';
    }

    /* 金池光粒：0–6s 绕池心旋转，6s 后全部压进竖直金线，不再织龙 */
    var partCount = narrow ? 1050 : 1900;
    var parts = [];
    for (var pi = 0; pi < partCount; pi++) {
      parts.push({
        ord: (pi + Math.random() * 0.9) / partCount,
        ci: (Math.random() * MELT_PALETTE.length) | 0,
        ang: Math.random() * Math.PI * 2,
        r: 0.16 + Math.random() * 0.92,
        sp: 2.7 + Math.random() * 2.3,
        size: 1.35 + Math.random() * 1.75,
        ph: Math.random() * Math.PI * 2,
        rel: Math.random(),
        seed: Math.random()
      });
    }

    /* ---------- 一.1 百名化光 · 全屏光团乱斗 ---------- */
    var winSet = {};
    names.forEach(function (s) { winSet[s] = true; });
    var poolNames = (candidates && candidates.length ? candidates.slice() : names.slice());
    var others = shuffle(poolNames.filter(function (s) { return !winSet[s]; }));
    var winPool = shuffle(poolNames.filter(function (s) { return winSet[s]; }));
    var ordered = others.concat(winPool);
    if (!ordered.length) ordered = names.slice();
    var wantNames = narrow ? 24 : 40;
    var candNames = [];
    for (i = 0; i < wantNames; i++) candNames.push(ordered[i % ordered.length]);

    var nameFs = Math.max(12, Math.min(narrow ? 14 : 18, minDim * 0.043));
    var nameSprites = candNames.map(function (s) {
      var maxCh = narrow ? 6 : 10;
      var label = s.length > maxCh ? s.slice(0, maxCh - 1) + '…' : s;
      return meltNameSprite(label, nameFs, dpr);
    });

    var ballR = Math.max(10, Math.min(16.5, minDim * 0.022));
    var speedBase = Math.max(250, Math.min(560, minDim * (narrow ? 0.68 : 0.66)));
    var orbTop = narrow ? 66 : 58, orbBot = H - (narrow ? 62 : 54);
    var orbPadX = narrow ? 20 : 34;

    /* 名字铺满全屏：网格洗牌 + 抖动，保证不扎堆也不排排站 */
    var nameTop = narrow ? 86 : Math.max(64, Math.min(126, layout.top - 104));
    var nameBot = H - (narrow ? 72 : 70);
    var gridCols = narrow ? 3 : 5;
    var gridRows = Math.ceil(wantNames / gridCols);
    var cells = [];
    for (var gr = 0; gr < gridRows; gr++) for (var gc = 0; gc < gridCols; gc++) cells.push([gr, gc]);
    shuffle(cells);
    var gx0 = narrow ? 34 : Math.max(54, W * 0.052);
    var gx1 = W - gx0;
    var cellW = (gx1 - gx0) / gridCols;
    var cellH = (nameBot - nameTop) / gridRows;

    var balls = [];
    candNames.forEach(function (s, idx) {
      var cell = cells[idx % cells.length];
      var hx = gx0 + (cell[1] + 0.5 + (Math.random() - 0.5) * 0.42) * cellW;
      var hy = nameTop + (cell[0] + 0.5 + (Math.random() - 0.5) * 0.34) * cellH;
      var bornAt = 50 + idx * 18;
      /* 满屏名字先悬压震颤；再按从上到下的斜向波次逐个原地炸成光团 */
      var collapseAt = 1290 + cell[0] * (narrow ? 86 : 96) + cell[1] * 24 + (Math.random() - 0.5) * 110;
      if (collapseAt < bornAt + 360) collapseAt = bornAt + 360;
      var towardMid = Math.atan2(poolCy - hy, poolCx - hx);
      var va = towardMid + (Math.random() - 0.5) * 1.9;
      var vsp = speedBase * (0.92 + Math.random() * 0.55);
      balls.push({
        label: s, sprite: nameSprites[idx], idx: idx,
        ci: idx % MELT_PALETTE.length,
        r: ballR * (0.86 + Math.random() * 0.3),
        hx: hx, hy: hy,
        nvx: (Math.random() - 0.5) * 26, nvy: (Math.random() - 0.5) * 20,
        rot: (Math.random() - 0.5) * 0.18,
        flick: Math.random() * 6.28,
        spin: (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6),
        curve: (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.55),
        x: hx, y: hy,
        vx: Math.cos(va) * vsp, vy: Math.sin(va) * vsp,
        bornAt: bornAt,
        collapseAt: collapseAt,
        active: false,
        ph: Math.random() * Math.PI * 2,
        lx: null, ly: null
      });
    });
    var sparks = [];
    var hitRings = [];
    var flashes = [];
    var arcs = [];
    var lastCollSfx = -1000;
    var collSfxCount = 0;
    var shockRings = [];
    var nextBeatAt = 900;
    var shakeAmt = 0;
    var beatPulse = 0;
    var pullGlow = 0;
    var pullBlasted = false;
    var riserFired = false;

    function spawnSparks(x, y, count, ciA, ciB) {
      for (var q = 0; q < count; q++) {
        var a = Math.random() * Math.PI * 2;
        var v = 110 + Math.random() * 380;
        sparks.push({
          x: x, y: y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 0,
          max: 0.34 + Math.random() * 0.42,
          ci: (q % 2 ? ciA : ciB) % MELT_PALETTE.length,
          size: 1.7 + Math.random() * 3.0
        });
      }
      if (sparks.length > 420) sparks.splice(0, sparks.length - 420);
    }

    function updateBallBounds(b, gentle) {
      var r = b.r * 1.15;
      var loX = orbPadX + r, hiX = W - orbPadX - r;
      var loY = orbTop + r, hiY = orbBot - r;
      var boost = gentle ? 0.32 : 1.03;
      var kick = gentle ? 0 : 34;
      if (b.x < loX) { b.x = loX; b.vx = Math.abs(b.vx) * boost + kick; }
      else if (b.x > hiX) { b.x = hiX; b.vx = -Math.abs(b.vx) * boost - kick; }
      if (b.y < loY) { b.y = loY; b.vy = Math.abs(b.vy) * boost + kick; }
      else if (b.y > hiY) { b.y = hiY; b.vy = -Math.abs(b.vy) * boost - kick; }
    }

/* 前 6 秒的命盘光阵与冲刺光线数据 */
    var sigilStreaks = [];
    (function initSigilStreaks() {
      var ns = narrow ? 18 : 30, si;
      for (si = 0; si < ns; si++) {
        sigilStreaks.push({
          ang: Math.random() * Math.PI * 2,
          ph: Math.random(),
          sp: 0.55 + Math.random() * 0.75,
          len: 0.10 + Math.random() * 0.16,
          w: 0.8 + Math.random() * 1.2
        });
      }
    })();

    /* 四周渐暗的聚焦暗角：越接近开奖越压暗边缘 */
    function drawFocusVignette(el) {
      if (el >= T_FIRST) return;
      var k = meltClamp((el - 850) / Math.max(1, T_SUCK - 850));
      var a = 0.08 + 0.36 * Math.pow(k, 1.2);
      if (a <= 0.01) return;
      ctx.save();
      var vg = ctx.createRadialGradient(W / 2, H / 2, minDim * 0.24, W / 2, H / 2, Math.max(W, H) * 0.74);
      vg.addColorStop(0, 'rgba(4,2,1,0)');
      vg.addColorStop(0.52, 'rgba(4,2,1,' + (a * 0.48).toFixed(3) + ')');
      vg.addColorStop(1, 'rgba(4,2,1,' + a.toFixed(3) + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    function ellipseArcPath(cx, cy, rx, ry, rot, a0, a1, segs) {
      ctx.beginPath();
      var cr = Math.cos(rot), sr = Math.sin(rot), i;
      for (i = 0; i <= segs; i++) {
        var a = a0 + (a1 - a0) * i / segs;
        var ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
        var px = cx + ex * cr - ey * sr;
        var py = cy + ex * sr + ey * cr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    }
    function ellipsePoint(cx, cy, rx, ry, rot, a) {
      var cr = Math.cos(rot), sr = Math.sin(rot);
      var ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
      return [cx + ex * cr - ey * sr, cy + ex * sr + ey * cr];
    }

    /* 命盘光阵：旋转的刻度环、蓄力进度弧、引力漩涡与内收光线 */
    function drawSigil(el, pullK) {
      if (el >= T_FIRST) return;
      var inn = meltEaseOut(meltClamp(el / 850));
      if (inn <= 0.01) return;
      var urgency = meltClamp((el - 1050) / Math.max(1, T_SUCK - 1050));
      var spin = (el / 1000) * (0.32 + 0.9 * urgency + 2.4 * pullK);
      var contract = 1 - 0.10 * urgency - 0.24 * pullK;
      var cx = poolCx, cy = poolCy;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      var rings = [
        [1.46, 0.56, 0.36, 0.15],
        [1.20, 0.46, -0.66, 0.12],
        [1.80, 0.69, 0.16, 0.10]
      ];
      for (var ri = 0; ri < rings.length; ri++) {
        var rx = poolRx * rings[ri][0] * contract;
        var ry = poolRx * rings[ri][1] * contract;
        var rot = rings[ri][2] * spin + ri * 0.8;
        ctx.strokeStyle = 'rgba(255,214,140,1)';
        ctx.globalAlpha = (rings[ri][3] + 0.12 * urgency + 0.18 * pullK) * inn * 0.62;
        ctx.lineWidth = ri === 1 ? 1.2 : 1;
        ctx.setLineDash(ri === 1 ? [4, 14] : [22, 26]);
        ctx.lineDashOffset = -spin * (ri % 2 ? -32 : 48);
        ellipseArcPath(cx, cy, rx, ry, rot, 0, Math.PI * 2, 64);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;

      /* 外环刻度 */
      var rx0 = poolRx * 1.80 * contract, ry0 = poolRx * 0.69 * contract;
      var rot0 = 0.16 * spin;
      var cr0 = Math.cos(rot0), sr0 = Math.sin(rot0);
      ctx.strokeStyle = 'rgba(255,226,168,1)';
      ctx.globalAlpha = (0.11 + 0.16 * urgency + 0.20 * pullK) * inn;
      ctx.lineWidth = 1;
      for (var ti = 0; ti < 48; ti++) {
        var ta = ti / 48 * Math.PI * 2 + spin * 0.12;
        var ca = Math.cos(ta), sa = Math.sin(ta);
        var inK = ti % 4 === 0 ? 0.86 : 0.935;
        ctx.beginPath();
        ctx.moveTo(cx + ca * rx0 * cr0 - sa * ry0 * sr0, cy + ca * rx0 * sr0 + sa * ry0 * cr0);
        ctx.lineTo(cx + ca * rx0 * inK * cr0 - sa * ry0 * inK * sr0, cy + ca * rx0 * inK * sr0 + sa * ry0 * inK * cr0);
        ctx.stroke();
      }

      /* 6 秒蓄力进度弧：从 12 点方向顺时针填满 */
      var prog = meltClamp(el / T_FIRST);
      var rotArc = 0.10 + spin * 0.05;
      var arcRx = poolRx * 1.62 * contract;
      var arcRy = poolRx * 0.62 * contract;
      var aStart = -Math.PI / 2;
      var aEnd = aStart + prog * Math.PI * 2;
      ctx.strokeStyle = 'rgba(255,216,140,1)';
      ctx.globalAlpha = (0.30 + 0.42 * urgency + 0.20 * pullK) * inn;
      ctx.lineWidth = 2.0 + urgency * 0.9 + pullK * 0.6;
      ellipseArcPath(cx, cy, arcRx, arcRy, rotArc, aStart, aEnd, 64);
      ctx.stroke();
      var hp = ellipsePoint(cx, cy, arcRx, arcRy, rotArc, aEnd);
      var hd = (narrow ? 44 : 64) * (0.82 + 0.5 * urgency);
      ctx.globalAlpha = (0.48 + 0.38 * urgency) * inn;
      ctx.drawImage(brushSprite, hp[0] - hd / 2, hp[1] - hd / 2, hd, hd);

      /* 外圈游走的刻度光点 */
      for (var spk = 0; spk < 12; spk++) {
        var sk2 = spk / 12 * Math.PI * 2 - spin * 0.3;
        var sx2 = cx + Math.cos(sk2) * poolRx * 1.46 * contract;
        var sy2 = cy + Math.sin(sk2) * poolRx * 0.56 * contract;
        var ssz = (narrow ? 5 : 7) * (0.65 + 0.6 * Math.abs(Math.sin(el / 220 + spk)));
        ctx.globalAlpha = (0.20 + 0.24 * urgency) * inn;
        ctx.drawImage(sprites[spk % sprites.length], sx2 - ssz / 2, sy2 - ssz / 2, ssz, ssz);
      }

      /* 引力阶段：向内收束的金色螺旋 + 冲进池心的光线 */
      if (pullK > 0.01) {
        var arms = narrow ? 4 : 6;
        var pts = 18;
        for (var arm = 0; arm < arms; arm++) {
          var a0 = el * 0.0044 + arm * (Math.PI * 2 / arms);
          for (var s = 0; s < pts - 1; s++) {
            var t0 = s / (pts - 1), t1 = (s + 1) / (pts - 1);
            var rr0 = poolRx * (1.58 - 1.22 * t0);
            var rr1 = poolRx * (1.58 - 1.22 * t1);
            var aa0 = a0 + t0 * 2.35, aa1 = a0 + t1 * 2.35;
            var segA = Math.pow(Math.sin(Math.PI * t0), 0.7) * pullK * 0.40 * inn;
            if (segA <= 0.012) continue;
            ctx.strokeStyle = 'rgba(255,220,150,1)';
            ctx.globalAlpha = segA;
            ctx.lineWidth = 1.0 + (1 - t0) * 1.5;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(aa0) * rr0, cy + Math.sin(aa0) * rr0 * poolSquash);
            ctx.lineTo(cx + Math.cos(aa1) * rr1, cy + Math.sin(aa1) * rr1 * poolSquash);
            ctx.stroke();
          }
        }
        var maxR = Math.max(W, H) * 0.68;
        for (var st = 0; st < sigilStreaks.length; st++) {
          var sk = sigilStreaks[st];
          var prog2 = ((el / 1000) * sk.sp + sk.ph) % 1;
          var r0 = maxR * (1 - prog2 * 0.86);
          var r1 = r0 + maxR * sk.len * (0.6 + 0.6 * prog2);
          var ca2 = Math.cos(sk.ang), sa2 = Math.sin(sk.ang);
          var saA = Math.pow(Math.sin(Math.PI * prog2), 1.2) * pullK * 0.46;
          if (saA <= 0.015) continue;
          ctx.strokeStyle = 'rgba(255,228,170,1)';
          ctx.globalAlpha = saA;
          ctx.lineWidth = (narrow ? 1.0 : 1.2) * sk.w;
          ctx.beginPath();
          ctx.moveTo(cx + ca2 * r1, cy + sa2 * r1 * poolSquash);
          ctx.lineTo(cx + ca2 * r0, cy + sa2 * r0 * poolSquash);
          ctx.stroke();
        }
        /* 池心周期性吸收光环 */
        var ringP = ((el - T_PULL) / 1000 * 1.9) % 1;
        var rr = poolRx * (1.65 * (1 - ringP) + 0.16);
        ctx.strokeStyle = 'rgba(255,238,196,1)';
        ctx.globalAlpha = Math.pow(1 - ringP, 1.4) * pullK * 0.26;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(cx, cy, rr, rr * poolSquash, 0, 0, 6.2832); ctx.stroke();
      }
      ctx.restore();
    }

    function drawCandidates(el, dt) {
      if (el > T_FIRST + 20 || !balls.length) return;
      var q, b;

      /* 物理推进：名字化光后在整屏范围高速弹射互撞，越撞越快；
         后半段池心引力启动，把光团一边互撞一边螺旋拽向中心 */
      var pullK = el > T_PULL ? meltClamp((el - T_PULL) / Math.max(1, T_SUCK - T_PULL)) : 0;
      beatPulse *= Math.pow(0.0018, dt);
      pullGlow *= Math.pow(0.055, dt);

      /* 蓄势上升音：引力启动前 0.75 秒开始爬升，把整场乱斗推向收网 */
      if (!riserFired && el >= T_PULL - 760) {
        riserFired = true;
        sfxSweep(110, 560, 1.55, 'triangle', 0.030);
        sfxSweep(55, 280, 1.55, 'sine', 0.050);
        sfxSweep(760, 1560, 1.2, 'sine', 0.014);
      }

      /* 池心引力启动的一记重鼓：双冲击波 + 低音轰鸣 + 重震 + 中心爆闪 */
      if (el >= T_PULL && !pullBlasted) {
        pullBlasted = true;
        shockRings.push({ t: el, r0: poolRx * 0.34, r1: poolRx * 3.15, dur: 760 });
        shockRings.push({ t: el, r0: poolRx * 0.52, r1: poolRx * 3.95, dur: 920 });
        shakeAmt = Math.max(shakeAmt, 9.5);
        beatPulse = 1.4;
        pullGlow = 1;
        sfxTone(44, 0.55, 'sine', 0.095);
        sfxTone(88, 0.30, 'triangle', 0.038, 0.02);
        sfxSweep(210, 62, 0.7, 'triangle', 0.040);
      }

      /* 战鼓与冲击波：鼓点越来越密，整屏脉动越来越急 */
      if (el > 900 && el < T_SUCK + 140 && el >= nextBeatAt) {
        var urg = meltClamp((el - 900) / Math.max(1, T_SUCK - 900));
        nextBeatAt = el + (520 - 360 * Math.pow(urg, 0.80));
        shockRings.push({ t: el, r0: poolRx * 0.34, r1: poolRx * (1.12 + 1.25 * urg), dur: 520 - 200 * urg });
        if (shockRings.length > 8) shockRings.shift();
        beatPulse = Math.max(beatPulse, 0.5 + 0.8 * urg);
        sfxTone(58 + urg * 44, 0.16 + urg * 0.05, 'sine', 0.050 + 0.060 * urg);
        if (urg > 0.34) sfxTone(128 + urg * 58, 0.085, 'triangle', 0.022, 0.018);
        if (urg > 0.55) shakeAmt = Math.max(shakeAmt, (urg - 0.45) * 4.4);
      }

      if (el >= 1250) {
        var tense = 1 + 0.95 * Math.pow(meltClamp((el - 1300) / Math.max(1, T_SUCK - 1300)), 1.2);
        var sub = dt > 0.024 ? 2 : 1;
        var sdt = (dt * tense) / sub;
        var pullAcc = Math.min(3200, Math.max(1600, minDim * 3.2));
        for (q = 0; q < balls.length; q++) {
          b = balls[q];
          if (!b.active && el >= b.collapseAt) {
            b.active = true;
            var dtb = (b.collapseAt - b.bornAt) / 1000;
            b.x = b.hx + b.nvx * dtb;
            b.y = b.hy + b.nvy * dtb;
            b.lx = null; b.ly = null;
            spawnSparks(b.x, b.y, narrow ? 14 : 20, b.ci, (b.ci + 2) % MELT_PALETTE.length);
            hitRings.push({ x: b.x, y: b.y, t: el, ci: b.ci, big: false });
            if (hitRings.length > 24) hitRings.shift();
            flashes.push({ x: b.x, y: b.y, t: el, ci: b.ci, big: b.idx % 3 === 0 });
            if (flashes.length > 18) flashes.shift();
          }
          if (b.active && el < T_SUCK) {
            for (var ss = 0; ss < sub; ss++) {
              if (pullK > 0) {
                var pdx = poolCx - b.x, pdy = poolCy - b.y;
                var pd = Math.hypot(pdx, pdy) || 1;
                var pa = pullAcc * Math.pow(pullK, 1.15) * sdt;
                b.vx += (pdx / pd - (pdy / pd) * 0.82) * pa;
                b.vy += (pdy / pd + (pdx / pd) * 0.82) * pa;
              } else if (b.curve) {
                var cang = b.curve * sdt;
                var ccs = Math.cos(cang), csn = Math.sin(cang);
                var cvx = b.vx * ccs - b.vy * csn;
                b.vy = b.vx * csn + b.vy * ccs;
                b.vx = cvx;
              }
              b.x += b.vx * sdt;
              b.y += b.vy * sdt;
              updateBallBounds(b, pullK > 0);
            }
          }
        }
        if (el < T_SUCK) {
          var capS = speedBase * (2.10 + pullK * 0.60);
          for (var a = 0; a < balls.length; a++) {
            var A = balls[a];
            if (!A.active) continue;
            for (var c = a + 1; c < balls.length; c++) {
              var B = balls[c];
              if (!B.active) continue;
              var dx = B.x - A.x, dy = B.y - A.y;
              var dist = Math.hypot(dx, dy);
              var minD = A.r + B.r + 3;
              if (dist > 0.001 && dist < minD) {
                var nx = dx / dist, ny = dy / dist;
                var overlap = minD - dist;
                A.x -= nx * overlap * 0.5;
                A.y -= ny * overlap * 0.5;
                B.x += nx * overlap * 0.5;
                B.y += ny * overlap * 0.5;
                var rel = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
                if (rel < 0) {
                  var imp = rel * 0.66;
                  A.vx += imp * nx; A.vy += imp * ny;
                  B.vx -= imp * nx; B.vy -= imp * ny;
                  var bump = 1.06;
                  A.vx *= bump; A.vy *= bump; B.vx *= bump; B.vy *= bump;
                  var sA = Math.hypot(A.vx, A.vy), sB = Math.hypot(B.vx, B.vy);
                  if (sA > capS) { A.vx *= capS / sA; A.vy *= capS / sA; }
                  if (sB > capS) { B.vx *= capS / sB; B.vy *= capS / sB; }
                  var cxp = (A.x + B.x) * 0.5, cyp = (A.y + B.y) * 0.5;
                  var force = Math.abs(rel);
                  spawnSparks(cxp, cyp, narrow ? 14 : 18 + Math.min(16, force / 30), A.ci, B.ci);
                  if (force > speedBase * 0.26) {
                    hitRings.push({ x: cxp, y: cyp, t: el, ci: A.ci, big: force > speedBase * 0.58 });
                    if (hitRings.length > 24) hitRings.shift();
                  }
                  if (force > speedBase * 0.34) {
                    flashes.push({ x: cxp, y: cyp, t: el, ci: A.ci, big: force > speedBase * 0.58 });
                    if (flashes.length > 18) flashes.shift();
                  }
                  if (force > speedBase * 0.40) {
                    arcs.push({
                      x1: A.x, y1: A.y, x2: B.x, y2: B.y, t: el, seed: Math.random() * 10
                    });
                    if (arcs.length > 8) arcs.shift();
                  }
                  if (force > speedBase * 0.40) shakeAmt = Math.min(10.5, shakeAmt + (force / speedBase) * 1.9);
                  if (soundOn && el - lastCollSfx > 48 && collSfxCount < 36) {
                    lastCollSfx = el;
                    sfxTone(380 + collSfxCount * 42, 0.10, 'triangle', 0.022);
                    collSfxCount++;
                  }
                }
              }
            }
          }
          for (q = 0; q < balls.length; q++) {
            b = balls[q];
            if (!b.active) continue;
            var spd = Math.hypot(b.vx, b.vy);
            if (spd > capS) { b.vx *= capS / spd; b.vy *= capS / spd; }
          }
        }
      }

      /* 冲击波、火花、爆闪、碰撞金环与电弧 */
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (q = shockRings.length - 1; q >= 0; q--) {
        var sr = shockRings[q];
        var sAge = (el - sr.t) / sr.dur;
        if (sAge >= 1) { shockRings.splice(q, 1); continue; }
        var srad = sr.r0 + (sr.r1 - sr.r0) * (1 - Math.pow(1 - sAge, 2.2));
        ctx.strokeStyle = 'rgba(255,214,138,1)';
        ctx.globalAlpha = (1 - sAge) * 0.60;
        ctx.lineWidth = 3.2 * (1 - sAge) + 0.6;
        ctx.beginPath();
        ctx.ellipse(poolCx, poolCy, srad, srad * poolSquash, 0, 0, 6.2832);
        ctx.stroke();
        ctx.globalAlpha = (1 - sAge) * 0.26;
        ctx.lineWidth = 1.5 * (1 - sAge) + 0.4;
        ctx.setLineDash([3, 17]);
        ctx.lineDashOffset = -el * 0.04;
        ctx.beginPath();
        ctx.ellipse(poolCx, poolCy, srad * 0.94, srad * poolSquash * 0.94, 0, 0, 6.2832);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }
      for (q = sparks.length - 1; q >= 0; q--) {
        var sp = sparks[q];
        sp.life += dt;
        if (sp.life >= sp.max) { sparks.splice(q, 1); continue; }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        var fr = Math.pow(0.16, dt);
        sp.vx *= fr;
        sp.vy = sp.vy * fr + 46 * dt;
        var sl = 1 - sp.life / sp.max;
        var sd = sp.size * 5.4 * (0.6 + 0.4 * sl);
        ctx.globalAlpha = sl * 0.92;
        ctx.drawImage(sprites[sp.ci], sp.x - sd / 2, sp.y - sd / 2, sd, sd);
      }
      for (q = flashes.length - 1; q >= 0; q--) {
        var fl = flashes[q];
        var fAge = (el - fl.t) / (fl.big ? 220 : 160);
        if (fAge >= 1) { flashes.splice(q, 1); continue; }
        var fsz = (fl.big ? 230 : 140) * (0.42 + 0.82 * Math.sqrt(fAge));
        ctx.globalAlpha = (1 - fAge) * (1 - fAge) * (fl.big ? 0.92 : 0.7);
        ctx.drawImage(sprites[fl.ci], fl.x - fsz / 2, fl.y - fsz / 2, fsz, fsz);
      }
      for (q = hitRings.length - 1; q >= 0; q--) {
        var hr = hitRings[q];
        var age = (el - hr.t) / (hr.big ? 360 : 300);
        if (age >= 1) { hitRings.splice(q, 1); continue; }
        ctx.globalAlpha = (1 - age) * (hr.big ? 0.90 : 0.70);
        ctx.strokeStyle = 'rgba(255,232,180,1)';
        ctx.lineWidth = hr.big ? 2.8 : 1.7;
        var hrR = (hr.big ? 12 : 9) + age * (hr.big ? 68 : 42);
        ctx.beginPath();
        ctx.arc(hr.x, hr.y, hrR, 0, 6.2832);
        ctx.stroke();
        if (hr.big) {
          ctx.globalAlpha = (1 - age) * 0.55;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(hr.x, hr.y, hrR * 0.62, 0, 6.2832); ctx.stroke();
          for (var hri = 0; hri < 8; hri++) {
            var hra = hri * Math.PI / 4;
            ctx.beginPath();
            ctx.moveTo(hr.x + Math.cos(hra) * hrR * 0.72, hr.y + Math.sin(hra) * hrR * 0.72);
            ctx.lineTo(hr.x + Math.cos(hra) * hrR * 1.28, hr.y + Math.sin(hra) * hrR * 1.28);
            ctx.stroke();
          }
        }
      }
      for (q = arcs.length - 1; q >= 0; q--) {
        var ar = arcs[q];
        var aAge = (el - ar.t) / 140;
        if (aAge >= 1) { arcs.splice(q, 1); continue; }
        var adx = ar.x2 - ar.x1, ady = ar.y2 - ar.y1;
        var alen = Math.hypot(adx, ady) || 1;
        var anx = -ady / alen, any = adx / alen;
        var aAl = (1 - aAge);
        ctx.strokeStyle = 'rgba(255,238,198,1)';
        ctx.globalAlpha = aAl * 0.32;
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (var ai = 0; ai <= 4; ai++) {
          var at = ai / 4;
          var aj = Math.sin(ar.seed + ai * 2.7) * 10 * Math.sin(Math.PI * at);
          var axp = ar.x1 + adx * at + anx * aj;
          var ayp = ar.y1 + ady * at + any * aj;
          if (ai === 0) ctx.moveTo(axp, ayp); else ctx.lineTo(axp, ayp);
        }
        ctx.stroke();
        ctx.globalAlpha = aAl * 0.9;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      /* 光团之间的金色星网：越靠近池心越亮 */
      if (el > 1650 && el < T_SUCK + 180) {
        var webIn = meltClamp((el - 1650) / 800);
        var webR = narrow ? 132 : 195;
        var webMax = narrow ? 42 : 74;
        var webCount = 0;
        var webBoost = 0.62 + 0.58 * Math.min(1, pullK * 1.6);
        ctx.strokeStyle = 'rgba(255,206,128,1)';
        ctx.lineWidth = 0.9;
        for (var wi = 0; wi < balls.length && webCount < webMax; wi++) {
          var wa = balls[wi];
          if (!wa.active) continue;
          for (var wj = wi + 1; wj < balls.length && webCount < webMax; wj++) {
            var wb = balls[wj];
            if (!wb.active) continue;
            var wdx = wb.x - wa.x, wdy = wb.y - wa.y;
            var wd = Math.hypot(wdx, wdy);
            if (wd > 4 && wd < webR) {
              ctx.globalAlpha = Math.pow(1 - wd / webR, 1.6) * webIn * webBoost * 0.24;
              ctx.beginPath(); ctx.moveTo(wa.x, wa.y); ctx.lineTo(wb.x, wb.y); ctx.stroke();
              webCount++;
            }
          }
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      /* 名字先铺满全屏（带电般震颤、扫描波充电）→ 原地炸成光团 → 全屏互撞 → 被光笔卷进池心 */
      var suckK = el > T_SUCK ? meltClamp((el - T_SUCK) / (T_SUCK_END - T_SUCK)) : 0;
      var suckE = suckK * suckK;
      var suckAlpha = 1 - suckE * 0.96;
      var scanPos = nameTop + ((el / 1150) % 1) * (nameBot - nameTop);
      ctx.save();
      for (q = 0; q < balls.length; q++) {
        b = balls[q];
        if (el < b.bornAt) continue;
        var appear = meltEaseOut(meltClamp((el - b.bornAt) / 220));
        var comp = meltClamp((el - b.collapseAt) / 240);
        var alphaVis = appear * suckAlpha;
        if (alphaVis <= 0.012) { b.lx = null; b.ly = null; continue; }

        var bx, by;
        if (b.active) {
          bx = b.x; by = b.y;
        } else {
          var ageN = (Math.min(el, b.collapseAt) - b.bornAt) / 1000;
          bx = b.hx + b.nvx * ageN;
          by = b.hy + b.nvy * ageN;
        }
        if (suckK > 0) {
          var sw = suckE * 1.45;
          var shrink = Math.pow(1 - suckE, 1.15);
          var dx0 = bx - poolCx, dy0 = by - poolCy;
          var cs = Math.cos(sw), sn = Math.sin(sw);
          bx = poolCx + (dx0 * cs - dy0 * sn) * shrink;
          by = poolCy + (dx0 * sn + dy0 * cs) * shrink;
        }

        if (comp > 0.01) {
          var rs = b.r * (0.28 + 0.72 * comp) * (1 + 0.10 * Math.sin(el / 85 + b.ph)) * (1 - suckE * 0.58);
          var spdOrb = Math.hypot(b.vx, b.vy);
          var spdNorm = meltClamp(spdOrb / (speedBase * 2.2));
          if (fxMode !== 0) {
            drawAltOrb(b, bx, by, rs, comp, alphaVis, spdNorm, suckE, el);
            b.lx = bx; b.ly = by;
          } else {
            var pc = MELT_PALETTE[b.ci];
            ctx.globalCompositeOperation = 'lighter';
            if (b.lx != null && comp > 0.25) {
              var tdx = bx - b.lx, tdy = by - b.ly;
              var tdist = Math.hypot(tdx, tdy);
              if (tdist > 1 && tdist < (suckK > 0 ? 460 : 245)) {
                var trailA = alphaVis * comp * (1 - suckE * 0.55);
                ctx.lineCap = 'round';
                ctx.strokeStyle = 'rgb(' + pc[0] + ',' + pc[1] + ',' + pc[2] + ')';
                ctx.globalAlpha = 0.15 * trailA;
                ctx.lineWidth = Math.max(2.8, b.r * (narrow ? 1.0 : 1.45));
                ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
                ctx.globalAlpha = 0.46 * trailA;
                ctx.lineWidth = Math.max(1.1, b.r * (narrow ? 0.34 : 0.44));
                ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
                ctx.strokeStyle = 'rgba(255,250,236,1)';
                ctx.globalAlpha = 0.34 * trailA;
                ctx.lineWidth = Math.max(0.8, b.r * 0.13);
                ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
              }
            }
            b.lx = bx; b.ly = by;
            var gs = (b.r * (narrow ? 3.2 : 4.4) + comp * (narrow ? 5 : 10) + Math.sin(el / 120 + b.ph) * 2) * (1 - suckE * 0.35);
            ctx.globalAlpha = alphaVis * comp * (narrow ? 0.66 : 0.94);
            ctx.drawImage(sprites[b.ci], bx - gs / 2, by - gs / 2, gs, gs);
            ctx.globalAlpha = alphaVis * comp * (narrow ? 0.74 : 1);
            ctx.drawImage(brushSprite, bx - rs * 1.25, by - rs * 1.25, rs * 2.5, rs * 2.5);
            /* 光团核心的高亮星芒：沿速度方向拉长，速度越快越亮 */
            if (comp > 0.30) {
              var angV = Math.atan2(b.vy, b.vx);
              var fl = b.r * (1.05 + 1.30 * spdNorm) * (0.86 + 0.14 * Math.sin(el / 70 + b.ph));
              ctx.save();
              ctx.translate(bx, by);
              ctx.rotate(angV);
              ctx.fillStyle = 'rgba(255,248,222,1)';
              ctx.globalAlpha = alphaVis * comp * (0.48 + 0.4 * spdNorm);
              ctx.beginPath(); ctx.ellipse(0, 0, fl, Math.max(1.1, b.r * 0.17), 0, 0, 6.2832); ctx.fill();
              ctx.beginPath(); ctx.ellipse(0, 0, Math.max(1.1, b.r * 0.14), fl * 0.42, 0, 0, 6.2832); ctx.fill();
              ctx.fillStyle = 'rgba(255,255,250,0.98)';
              ctx.beginPath(); ctx.arc(0, 0, Math.max(1.8, b.r * 0.30), 0, 6.2832); ctx.fill();
              ctx.restore();
            }
          }
        } else {
          b.lx = null; b.ly = null;
        }

        var nameHold = el > 1040 ? 0.86 + 0.14 * Math.sin(el / 68 + b.flick) : 1;
        var nameA = appear * (1 - comp) * 0.96 * nameHold;
        if (b.sprite && nameA > 0.012) {
          var nx = bx, ny = by;
          var chargeN = 0;
          if (!b.active) {
            chargeN = meltClamp(1 - (b.collapseAt - el) / 430);
            var jitAmp = (0.55 + chargeN * (narrow ? 5.4 : 8.0));
            nx += (Math.random() - 0.5) * jitAmp * 2 + Math.sin(el / 190 + b.ph) * 1.2 * chargeN;
            ny += (Math.random() - 0.5) * jitAmp * 1.5 + Math.cos(el / 155 + b.ph) * 1.0 * chargeN;
            /* 扫描波掠过时整排名字被点亮 */
            var sdx = ny - scanPos;
            var prox = Math.exp(-(sdx * sdx) / (2 * 58 * 58));
            var chgP = meltClamp((el - b.bornAt) / Math.max(1, b.collapseAt - b.bornAt));
            if (fxMode === 5 || fxMode === 6 || fxMode === 4) drawAltNamePlate(b, nx, ny, nameA, chgP);
            /* 名字下方的蓄力细线 */
            if (chgP > 0.06) {
              var lw = Math.min(b.sprite.w * 0.52, narrow ? 58 : 96);
              var lx0 = nx - lw / 2, ly0 = ny + b.sprite.h * 0.5 + 5;
              ctx.globalCompositeOperation = 'source-over';
              ctx.globalAlpha = nameA * 0.12;
              ctx.fillStyle = 'rgb(255,222,156)';
              ctx.fillRect(lx0, ly0, lw, 1);
              ctx.globalAlpha = nameA * (0.28 + 0.36 * chargeN + 0.3 * prox);
              ctx.fillStyle = 'rgb(255,235,186)';
              ctx.fillRect(lx0, ly0, lw * chgP, 1);
            }
            /* 高压时的重影与白热抖动 */
            if (chargeN > 0.12 || prox > 0.12) {
              var off = 1.0 + chargeN * 4.6 + prox * 1.8;
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = Math.min(0.5, nameA * (0.10 + 0.26 * chargeN + 0.22 * prox));
              ctx.drawImage(b.sprite.canvas, nx - b.sprite.w / 2 - off, ny - b.sprite.h / 2, b.sprite.w, b.sprite.h);
              ctx.drawImage(b.sprite.canvas, nx - b.sprite.w / 2 + off, ny - b.sprite.h / 2, b.sprite.w, b.sprite.h);
            }
            var scl0 = (1 + (1 - appear) * 0.18) * (1 + 0.028 * Math.sin(el / 95 + b.flick) + 0.048 * chargeN + 0.055 * prox);
            ctx.save();
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = nameA * (1 - 0.18 * chargeN * (Math.sin(el / 27 + b.flick * 3) > 0.72 ? 1 : 0));
            ctx.translate(nx, ny);
            ctx.rotate(b.rot + (Math.random() - 0.5) * 0.045 * chargeN);
            var sw0 = b.sprite.w * scl0, sh0 = b.sprite.h * scl0;
            ctx.drawImage(b.sprite.canvas, -sw0 / 2, -sh0 / 2, sw0, sh0);
            if (prox > 0.25) {
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = nameA * prox * 0.4;
              ctx.drawImage(b.sprite.canvas, -sw0 / 2, -sh0 / 2, sw0, sh0);
            }
            ctx.restore();
          } else {
            /* 炸成光团的一瞬：名字向外胀开再碎散 */
            var sclB = (1 + comp * 0.62) * (1 + 0.06 * Math.sin(el / 60 + b.flick));
            var swB = b.sprite.w * sclB, shB = b.sprite.h * sclB;
            ctx.save();
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = nameA * Math.pow(1 - comp, 0.6);
            ctx.translate(bx, by);
            ctx.rotate(b.spin * comp * 1.8);
            ctx.drawImage(b.sprite.canvas, -swB / 2, -shB / 2, swB, shB);
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }

    /* 分段调度：舞台状态与音效（6s 后：压线 → 静默心跳 → 裂天 → 金柱锁榜） */
    stageLater(function () {
      if (myRun !== stageRunId) return;
      if (prizeEl) prizeEl.classList.add('show');
    }, 260);
    stageLater(function () {
      if (myRun !== stageRunId) return;
      st.classList.add('s-charge');
    }, T_POUR);
    if (rush) {
      rush.events.forEach(function (ev, idx) {
        stageLater(function () {
          if (myRun !== stageRunId) return;
          sfxTone(64 - idx * 3, 0.18, 'sine', 0.070);
          sfxTone(1305 + idx * 110, 0.07, 'triangle', 0.018);
          sfxSweep(360, 1220, 0.28, 'triangle', 0.018);
        }, rushStart + ev + 370);
        stageLater(function () {
          if (myRun !== stageRunId) return;
          sfxSweep(1460 + idx * 180, 250, 0.30, 'sawtooth', 0.024);
        }, rushStart + ev + 650);
      });
      stageLater(function () {
        if (myRun !== stageRunId) return;
        sfxSweep(165, 1120, 0.78, 'triangle', 0.030);
        sfxTone(52, 0.5, 'sine', 0.060);
      }, rushStart + 3560);
      stageLater(function () {
        if (myRun !== stageRunId) return;
        sfxTone(48, 0.55, 'sine', 0.075);
      }, rushStart + 4210);
    }
    stageLater(function () {
      if (myRun !== stageRunId) return;
      st.classList.remove('s-charge');
      st.classList.add('s-rift');
      sfxTone(58, 0.55, 'sine', 0.095);
      sfxSweep(640, 88, 0.48, 'triangle', 0.042);
      sfxTone(1320, 0.2, 'sine', 0.022, 0.05);
    }, T_FIRST - 60);
    HEART_TIMES.forEach(function (ht, hi2) {
      stageLater(function () {
        if (myRun !== stageRunId) return;
        sfxTone(46, 0.22, 'sine', 0.115);
        sfxTone(92, 0.12, 'sine', 0.038);
        if (hi2 === HEART_TIMES.length - 1) sfxTone(38, 0.2, 'triangle', 0.045);
      }, ht);
    });
    if (fxMode === 0) {
      stageLater(function () {
        if (myRun !== stageRunId) return;
        sfxTone(40, 0.9, 'sine', 0.155);
        sfxTone(78, 0.5, 'triangle', 0.065, 0.015);
        sfxSweep(150, 1380, 0.5, 'sawtooth', 0.030);
        sfxSweep(920, 160, 0.44, 'triangle', 0.046);
        sfxTone(1560, 0.18, 'sine', 0.032, 0.03);
      }, T_RIFT);
      stageLater(function () {
        if (myRun !== stageRunId) return;
        sfxTone(54, 0.65, 'sine', 0.075);
      }, T_RIFT + 110);
    } else {
      /* 其他特效：T_RIFT 起势，T_OPEN 落定；战鼓方案在 6.9–7.3s 连擂四鼓 */
      stageLater(function () {
        if (myRun !== stageRunId) return;
        var riser = fxMode === 3 ? 'sawtooth' : (fxMode === 1 ? 'sawtooth' : 'triangle');
        sfxSweep(150, 980, (T_OPEN - T_RIFT) / 1000, riser, 0.026);
      }, T_RIFT);
      if (fxMode === 5) {
        [30, 140, 235, 330].forEach(function (off, di) {
          stageLater(function () {
            if (myRun !== stageRunId) return;
            sfxTone(56 + di * 6, 0.28, 'sine', 0.115);
            sfxTone(112 + di * 12, 0.16, 'triangle', 0.052, 0.012);
          }, T_RIFT + off);
        });
      }
      stageLater(function () {
        if (myRun !== stageRunId) return;
        sfxTone(42, 0.9, 'sine', 0.155);
        sfxTone(82, 0.48, 'triangle', 0.060, 0.012);
        if (fxMode === 1) { sfxSweep(1500, 170, 0.52, 'sawtooth', 0.032); sfxTone(1320, 0.3, 'sine', 0.03, 0.04); }
        else if (fxMode === 2) { sfxSweep(120, 1600, 0.46, 'sine', 0.030); sfxTone(1800, 0.36, 'sine', 0.026, 0.03); }
        else if (fxMode === 3) { sfxSweep(200, 68, 0.85, 'sawtooth', 0.044); }
        else if (fxMode === 4) { sfxSweep(720, 160, 0.42, 'triangle', 0.040); }
        else if (fxMode === 5) { sfxTone(60, 0.5, 'sine', 0.115); sfxTone(126, 0.26, 'triangle', 0.052, 0.012); }
        else if (fxMode === 6) { sfxSweep(150, 280, 0.7, 'sawtooth', 0.030); }
        else if (fxMode === 7) { sfxTone(1900, 0.3, 'sine', 0.030, 0.03); sfxTone(2560, 0.22, 'sine', 0.022, 0.09); }
      }, T_OPEN);
    }
    for (var bsi = 0; bsi < beamCount; bsi++) {
      (function (idx) {
        stageLater(function () {
          if (myRun !== stageRunId) return;
          sfxSweep(430 + idx * 85, 1320 + idx * 90, 0.26, 'triangle', 0.036);
        }, Math.max(0, beamStarts[idx] - 20));
        stageLater(function () {
          if (myRun !== stageRunId) return;
          sfxTone(122, 0.28, 'sine', 0.085);
          sfxTone(860, 0.13, 'triangle', 0.042, 0.01);
          sfxTone(1290, 0.2, 'sine', 0.025, 0.035);
        }, Math.max(0, beamHits[idx]));
      })(bsi);
    }
    stageLater(function () {
      if (myRun !== stageRunId) return;
      sfxLock();
    }, T_HIT);

    /* ---------- 绘制工具 ---------- */
    function blit(layer, x0, x1, y0, y1, alpha) {
      if (!layer || alpha <= 0.005 || x1 <= x0 || y1 <= y0) return;
      var sx = Math.max(0, x0), sy = Math.max(0, y0);
      var ex = Math.min(W, x1), ey = Math.min(H, y1);
      if (ex <= sx || ey <= sy) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(layer, sx * dpr, sy * dpr, (ex - sx) * dpr, (ey - sy) * dpr, sx, sy, ex - sx, ey - sy);
    }

/* ---------- 天裂开榜：时间脉冲、金线、裂天、金柱 ---------- */
    function heartPulseAt(el) {
      var sum = 0;
      for (var hi = 0; hi < HEART_TIMES.length; hi++) {
        var hd = el - HEART_TIMES[hi];
        if (hd >= 0 && hd < 380) sum += Math.exp(-hd / 78);
      }
      return sum;
    }
    function pulseDecay(el, at, dur) {
      if (el < at) return 0;
      var k = el - at;
      if (k > dur) return 0;
      return Math.exp(-k / (dur * 0.24));
    }

    /* 环境暖光：金池蓄势 → 压线时沉入暗场 → 天门打开后整屏金光 */
    function drawAmbient(el) {
      if (el < 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var gx = poolCx, gy = poolCy, gr, ga, sq = 1, hot = 0;
      if (el < T_FIRST) {
        var inn = meltClamp(el / 700);
        var charge = el > T_POUR ? meltClamp((el - T_POUR) / (T_FIRST - T_POUR)) : 0;
        gr = poolRx * (1.32 + 0.08 * Math.sin(el / 300) + 0.16 * charge + 0.12 * beatPulse + 0.24 * pullGlow);
        ga = (0.08 + 0.07 * charge + 0.055 * beatPulse + 0.16 * pullGlow) * inn;
        hot = (0.03 + 0.07 * charge + 0.07 * beatPulse + 0.22 * pullGlow) * inn;
        sq = poolSquash;
      } else if (el < T_RIFT) {
        var hush = meltClamp((el - T_HUSH) / (T_RIFT - T_HUSH));
        gr = minDim * (0.26 + 0.10 * (1 - hush));
        ga = (0.032 + 0.042 * heartPulseAt(el)) * (1 - 0.42 * hush) + 0.016;
        sq = 1;
      } else {
        var openK = meltEaseOut(meltClamp((el - T_RIFT) / 420));
        gr = Math.max(W, H) * 0.52;
        ga = 0.05 + 0.11 * openK;
        sq = 0.86;
      }
      if (ga > 0.008) {
        ctx.translate(gx, gy);
        ctx.scale(1, sq);
        var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, gr);
        rg.addColorStop(0, 'rgba(255,196,104,' + ga.toFixed(3) + ')');
        rg.addColorStop(0.45, 'rgba(217,140,58,' + (ga * 0.42).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(217,140,58,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(0, 0, gr, 0, 6.2832); ctx.fill();
        if (hot > 0.008) {
          var hgR = gr * 0.56;
          var hg = ctx.createRadialGradient(0, 0, 0, 0, 0, hgR);
          hg.addColorStop(0, 'rgba(255,246,214,' + hot.toFixed(3) + ')');
          hg.addColorStop(0.42, 'rgba(255,210,130,' + (hot * 0.42).toFixed(3) + ')');
          hg.addColorStop(1, 'rgba(255,190,96,0)');
          ctx.fillStyle = hg;
          ctx.beginPath(); ctx.arc(0, 0, hgR, 0, 6.2832); ctx.fill();
        }
      }
      ctx.restore();
    }

    /* 天门轮廓：细长竖直裂痕，两端尖收，两侧带内凹裂口的撕裂边缘 */
    function riftShape(y) {
      var u = (y - riftCy) / riftHalfH;
      if (u <= -1 || u >= 1) return 0;
      return Math.pow(Math.max(0, 1 - u * u), 1.35);
    }
    function riftEdgeX(y, side, openK, el) {
      var shape = riftShape(y);
      var jag = Math.sin(y * 0.037 + side * 1.9) * 0.34
        + Math.sin(y * 0.097 + side * 0.4) * 0.22
        - Math.abs(Math.sin(y * 0.061 + side * 2.2)) * 0.38
        + Math.sin(y * 0.233 + side * 1.7) * 0.15
        + Math.sin(y * 0.023 + el * 0.0018 + side * 1.3) * 0.10;
      return W / 2 + side * (riftMaxHalfW * meltEaseOut(openK) * shape + jag * (narrow ? 14 : 20) * openK * Math.pow(shape, 0.6));
    }
    function traceEdge(side, openK, el) {
      var segs = 44, s, y, x;
      for (s = 0; s <= segs; s++) {
        y = riftCy - riftHalfH + (s / segs) * riftHalfH * 2;
        x = riftEdgeX(y, side, openK, el);
        if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    }
    function traceRift(openK, el) {
      ctx.beginPath();
      var segs = 44, s, y, x;
      for (s = 0; s <= segs; s++) {
        y = riftCy - riftHalfH + (s / segs) * riftHalfH * 2;
        x = riftEdgeX(y, 1, openK, el);
        if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (s = segs; s >= 0; s--) {
        y = riftCy - riftHalfH + (s / segs) * riftHalfH * 2;
        x = riftEdgeX(y, -1, openK, el);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
    }

/* 金色洪流：从裂口喷涌并受重力下坠的金屑 + 从裂口垂落的金丝光雨 */
    var embers = [];
    var pours = [];
    (function initRiftParticles() {
      var sti, emberN = narrow ? 100 : 190;
      for (sti = 0; sti < emberN; sti++) {
        var eang = (Math.random() - 0.5) * 2.4 + (Math.random() < 0.5 ? Math.PI : 0);
        var esp = (narrow ? 110 : 170) + Math.random() * (narrow ? 240 : 380);
        embers.push({
          sy: Math.random() * 2 - 1,
          sx: Math.random() * 2 - 1,
          vx: Math.cos(eang) * esp * 1.05,
          vy: Math.sin(eang) * esp * 0.45 + (narrow ? 55 : 95) + Math.random() * 120,
          life: 0.55 + Math.random() * 0.9,
          ph: Math.random() * 1.5,
          size: 1.1 + Math.random() * 2.1,
          ci: (Math.random() * MELT_PALETTE.length) | 0
        });
      }
      var pourN = narrow ? 16 : 30;
      for (sti = 0; sti < pourN; sti++) {
        pours.push({
          off: Math.random() * 2 - 1,
          ph: Math.random() * 3.2,
          speed: 0.55 + Math.random() * 0.65,
          len: (narrow ? 120 : 190) + Math.random() * (narrow ? 110 : 190),
          w: 0.9 + Math.random() * 1.4,
          drift: (Math.random() - 0.5) * 70
        });
      }
    })();

    /* 压线 / 静默心跳：光团压成一条贯穿全屏的竖直金线，心跳时线身震颤、裂纹试探 */
    function drawLinePhase(el) {
      if (el < T_FIRST || el >= T_RIFT) return;
      var comp = meltEaseOut(meltClamp((el - T_FIRST) / 420));
      var heart = heartPulseAt(el);
      var hushK = meltClamp((el - T_HUSH) / (T_RIFT - T_HUSH));
      var ext = 0.14 + 0.86 * comp;
      var top = riftCy - (lineLen * 0.5) * ext;
      var bot = riftCy + (lineLen * 0.5) * ext;
      var jitter = (Math.random() - 0.5) * (0.5 + heart * 2.2 + hushK * 0.7);
      var cx = W / 2 + jitter;
      var auraW = (narrow ? 88 : 120) * (1 - comp * 0.68) + 24 + heart * 28;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, 0.34 + 0.34 * comp + 0.32 * heart);
      ctx.drawImage(brushSprite, cx - auraW / 2, top - auraW * 0.65, auraW, (bot - top) + auraW * 1.3);
      var cw = (1 - comp) * 14 + 2.2 + heart * 1.8;
      var cg = ctx.createLinearGradient(cx - cw, 0, cx + cw, 0);
      var ca = Math.min(1, 0.75 + 0.2 * heart).toFixed(3);
      var cb = Math.min(1, 0.92 + 0.08 * heart).toFixed(3);
      cg.addColorStop(0, 'rgba(255,206,120,0)');
      cg.addColorStop(0.28, 'rgba(255,216,142,' + ca + ')');
      cg.addColorStop(0.5, 'rgba(255,253,240,' + cb + ')');
      cg.addColorStop(0.72, 'rgba(255,216,142,' + ca + ')');
      cg.addColorStop(1, 'rgba(255,206,120,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = cg;
      ctx.fillRect(cx - cw / 2, top, cw, bot - top);
      if (comp > 0.35) {
        var hg = (narrow ? 120 : 170) * (0.82 + 0.35 * heart);
        ctx.globalAlpha = 0.24 * comp + 0.42 * heart;
        ctx.drawImage(brushSprite, W / 2 - hg / 2, riftCy - hg / 2, hg, hg);
      }
      if (hushK > 0.05) {
        var cracks = [
          [-0.05, -1, 0.16], [0.035, 1, 0.19], [-0.02, 1, 0.11],
          [0.06, -1, 0.13], [0.0, -1, 0.24], [0.01, 1, 0.07]
        ];
        for (var ck = 0; ck < cracks.length; ck++) {
          var cr = cracks[ck];
          var grow = meltEaseOut(meltClamp((hushK - 0.12 - ck * 0.05) / 0.5));
          if (grow <= 0.01) continue;
          var cyy = riftCy + cr[0] * H;
          var lenC = (narrow ? 34 : 56) * cr[2] * grow * (0.9 + 0.1 * Math.sin(el * 0.03 + ck));
          ctx.strokeStyle = 'rgba(255,248,225,' + (0.72 * grow).toFixed(3) + ')';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(cx + (Math.random() - 0.5) * 1.5, cyy);
          ctx.lineTo(cx + cr[1] * lenC * 0.55, cyy + (ck % 2 ? 5 : -4));
          ctx.lineTo(cx + cr[1] * lenC, cyy + (ck % 2 ? -2 : 6));
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function beamCurve(i, k) {
      if (fxMode !== 0) return altBeamCurve(i, k);
      var tx = beamTargets[i].x, ty = beamTargets[i].y;
      var sxp, syp, mx, my, u;
      if (singleBeam) {
        /* 单人抽奖：左右各三道金柱从裂口两侧起势，向外弓弧再合围到同一个落点 */
        var launch = [
          [-0.92, -0.27], [0.92, -0.27],
          [-1.10, 0.00], [1.10, 0.00],
          [-0.88, 0.27], [0.88, 0.27]
        ];
        var li = launch[i % launch.length];
        sxp = W / 2 + li[0] * riftMaxHalfW;
        syp = riftCy + li[1] * H;
        var side = li[0] < 0 ? -1 : 1;
        mx = sxp + side * W * (narrow ? 0.26 : 0.265);
        my = syp + (ty - syp) * 0.12 - H * 0.10;
        u = 1 - k;
        return {
          x: u * u * sxp + 2 * u * k * mx + k * k * tx,
          y: u * u * syp + 2 * u * k * my + k * k * ty
        };
      }
      sxp = W / 2 + ((i - (beamCount - 1) / 2) * (narrow ? 20 : 34));
      syp = riftCy - 6 + (i - (beamCount - 1) / 2) * (narrow ? 14 : 18);
      mx = W / 2 + (tx - W / 2) * 0.44;
      my = Math.min(syp, ty) - (narrow ? H * 0.12 : H * 0.16);
      u = 1 - k;
      return {
        x: u * u * sxp + 2 * u * k * mx + k * k * tx,
        y: u * u * syp + 2 * u * k * my + k * k * ty
      };
    }

/* 金柱：从裂口弧线射向榜单落点，落点炸开金环、放射光刺与星屑 */
    function drawBeams(el, openK) {
      var cx = W / 2;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (var i = 0; i < beamCount; i++) {
        var startAt = beamStarts[i], hitAt = beamHits[i];
        var raw = (el - startAt) / BEAM_DUR;
        if (raw < 0) continue;
        var k = Math.pow(meltClamp(raw), 1.24);
        var target = beamTargets[i];
        var fadeOut = raw >= 1 ? 1 - meltClamp((el - hitAt) / 300) : 1;
        if (fadeOut > 0.01 && k > 0.006) {
          var k0 = Math.max(0, k - (raw < 1 ? 0.56 : 0.42));
          var p0 = beamCurve(i, k0), p1 = beamCurve(i, k);
          var grad = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
          grad.addColorStop(0, 'rgba(255,190,80,0)');
          grad.addColorStop(0.42, 'rgba(255,212,128,' + (0.72 * fadeOut).toFixed(3) + ')');
          grad.addColorStop(1, 'rgba(255,253,242,' + (1 * fadeOut).toFixed(3) + ')');
          var passes = [
            [narrow ? 36 : 50, 'rgba(255,158,52,' + (0.08 * fadeOut).toFixed(3) + ')'],
            [narrow ? 22 : 30, 'rgba(255,180,78,' + (0.20 * fadeOut).toFixed(3) + ')'],
            [narrow ? 11 : 15, 'rgba(255,214,130,' + (0.62 * fadeOut).toFixed(3) + ')'],
            [narrow ? 2.8 : 3.6, grad]
          ];
          for (var pi = 0; pi < passes.length; pi++) {
            ctx.strokeStyle = passes[pi][1];
            ctx.globalAlpha = 1;
            ctx.lineWidth = passes[pi][0];
            ctx.beginPath();
            for (var s = 0; s <= 14; s++) {
              var pp = beamCurve(i, k0 + (k - k0) * s / 14);
              if (s === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
            }
            ctx.stroke();
          }
          if (raw < 1) {
            var hd = (narrow ? 150 : 196) * (0.86 + 0.14 * Math.sin(el * 0.035 + i));
            ctx.globalAlpha = 0.94;
            ctx.drawImage(brushSprite, p1.x - hd / 2, p1.y - hd / 2, hd, hd);
            ctx.globalAlpha = 1;
            var hc = narrow ? 46 : 62;
            ctx.drawImage(brushSprite, p1.x - hc / 2, p1.y - hc / 2, hc, hc);
            for (var sp = 0; sp < 6; sp++) {
              var sa = el * 0.005 + sp * 1.047 + i;
              var sr = (narrow ? 14 : 18) + 13 * Math.sin(el * 0.02 + sp);
              var ss = narrow ? 12 : 15;
              ctx.globalAlpha = 0.58;
              ctx.drawImage(sprites[(i + sp) % sprites.length], p1.x + Math.cos(sa) * sr - ss / 2, p1.y + Math.sin(sa) * sr - ss / 2, ss, ss);
            }
            /* 起点喷溅 */
            var sk = 1 - meltClamp(raw / 0.35);
            if (sk > 0.02) {
              var sp0 = beamCurve(i, 0);
              var sd = (narrow ? 100 : 130) * sk;
              ctx.globalAlpha = 0.6 * sk;
              ctx.drawImage(brushSprite, sp0.x - sd / 2, sp0.y - sd / 2, sd, sd);
            }
          }
        }
        if (el >= hitAt) {
          var age = (el - hitAt) / 560;
          if (age < 1) {
            var ta = Math.pow(1 - age, 1.6);
            var tx = target.x, ty = target.y;
            ctx.globalAlpha = ta;
            var bd = (narrow ? 150 : 210) * (0.55 + 0.78 * Math.sqrt(age));
            ctx.drawImage(brushSprite, tx - bd / 2, ty - bd / 2, bd, bd);
            var bd2 = bd * 0.4;
            ctx.drawImage(brushSprite, tx - bd2 / 2, ty - bd2 / 2, bd2, bd2);
            var rr1 = 10 + meltEaseOut(age) * (narrow ? 110 : 150);
            ctx.globalAlpha = ta * 0.92;
            ctx.strokeStyle = 'rgba(255,218,138,1)';
            ctx.lineWidth = 2.4 * (1 - age) + 0.5;
            ctx.beginPath(); ctx.ellipse(tx, ty, rr1, rr1 * 0.66, 0, 0, 6.2832); ctx.stroke();
            ctx.globalAlpha = ta * 0.5;
            ctx.strokeStyle = 'rgba(255,248,226,1)';
            ctx.lineWidth = 1.3 * (1 - age) + 0.4;
            ctx.beginPath(); ctx.ellipse(tx, ty, rr1 * 0.58, rr1 * 0.58 * 0.64, 0, 0, 6.2832); ctx.stroke();
            for (var rr = 0; rr < 12; rr++) {
              var ra = rr * Math.PI / 6 + i * 0.46;
              var r0 = (narrow ? 24 : 34) + age * (narrow ? 74 : 104);
              var r1 = r0 + (1 - age) * (narrow ? 52 : 78);
              ctx.strokeStyle = 'rgba(255,224,156,' + (ta * 0.64).toFixed(3) + ')';
              ctx.lineWidth = 1.7;
              ctx.beginPath();
              ctx.moveTo(tx + Math.cos(ra) * r0, ty + Math.sin(ra) * r0 * 0.82);
              ctx.lineTo(tx + Math.cos(ra) * r1, ty + Math.sin(ra) * r1 * 0.82);
              ctx.stroke();
            }
          }
        }
      }
      var fin = (el - T_HIT) / 300;
      if (fin >= 0 && fin < 1) {
        var fa = (1 - fin) * 0.65;
        ctx.globalAlpha = fa;
        var fd = (narrow ? 140 : 205) * (0.7 + 0.5 * fin);
        ctx.drawImage(brushSprite, cx - fd / 2, riftCy - fd / 2, fd, fd);
        ctx.globalAlpha = fa * 0.4;
        ctx.strokeStyle = 'rgba(255,236,184,1)';
        ctx.lineWidth = 1.6;
        var fr = 40 + fin * Math.max(W, H) * 0.46;
        ctx.beginPath(); ctx.ellipse(cx, riftCy, fr, fr * 0.82, 0, 0, 6.2832); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    /* 天门开启：金线向两侧撕裂，金色洪流、冲击波、震屏与金柱 */
    function drawRiftPhase(el) {
      if (el < T_RIFT) return;
      var openK = meltEaseOut(meltClamp((el - T_RIFT) / 420));
      var pulse = 0.88 + 0.12 * Math.sin(el * 0.006);
      var cx = W / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      /* 1. 裂口溢出的柔光 */
      var br = Math.max(W * 0.44, H * 0.44);
      var bg = ctx.createRadialGradient(cx, riftCy, 6, cx, riftCy, br);
      bg.addColorStop(0, 'rgba(255,202,116,' + (0.22 * openK).toFixed(3) + ')');
      bg.addColorStop(0.34, 'rgba(224,132,46,' + (0.11 * openK).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(120,52,12,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      /* 2. 从裂缝向外斜射的细光束 */
      var rayN = narrow ? 16 : 26;
      for (var ri = 0; ri < rayN; ri++) {
        var ang = (ri / rayN) * Math.PI * 2 + 0.17 + Math.sin(el * 0.0005 + ri) * 0.05;
        var lenR = Math.max(W, H) * (0.30 + 0.34 * (((ri * 7) % 5) / 4)) * (0.88 + 0.12 * Math.sin(el * 0.004 + ri));
        var ra2 = (0.13 + 0.10 * Math.sin(el * 0.005 + ri * 1.9)) * openK * pulse;
        if (ra2 <= 0.01) continue;
        var inR = (narrow ? 24 : 36) * openK;
        var x0 = cx + Math.cos(ang) * inR, y0 = riftCy + Math.sin(ang) * inR * 0.8;
        var x1 = cx + Math.cos(ang) * lenR, y1 = riftCy + Math.sin(ang) * lenR * 0.8;
        var rg2 = ctx.createLinearGradient(x0, y0, x1, y1);
        rg2.addColorStop(0, 'rgba(255,228,168,' + ra2.toFixed(3) + ')');
        rg2.addColorStop(0.55, 'rgba(255,196,104,' + (ra2 * 0.34).toFixed(3) + ')');
        rg2.addColorStop(1, 'rgba(255,180,80,0)');
        ctx.strokeStyle = rg2;
        ctx.lineWidth = 0.9 + (ri % 3) * 0.65;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }

      /* 3. 天门内部：没有硬边的白热光刃，光像从撕开的虚空里漫出来 */
      ctx.save();
      ctx.translate(cx, riftCy);
      ctx.scale(1, 3.0);
      var haloR = riftMaxHalfW * (2.0 + 1.7 * openK);
      var halo = ctx.createRadialGradient(0, 0, 0, 0, 0, haloR);
      halo.addColorStop(0, 'rgba(255,206,120,' + (0.20 * openK).toFixed(3) + ')');
      halo.addColorStop(0.42, 'rgba(236,150,62,' + (0.10 * openK).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(180,90,30,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(0, 0, haloR, 0, 6.2832); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, riftCy);
      ctx.scale(1, 2.8);
      var bodyR = riftMaxHalfW * (0.9 + 0.65 * openK);
      var body = ctx.createRadialGradient(0, 0, 0, 0, 0, bodyR);
      body.addColorStop(0, 'rgba(255,251,234,' + (0.62 * openK).toFixed(3) + ')');
      body.addColorStop(0.34, 'rgba(255,234,178,' + (0.48 * openK).toFixed(3) + ')');
      body.addColorStop(0.62, 'rgba(255,198,102,' + (0.30 * openK).toFixed(3) + ')');
      body.addColorStop(0.84, 'rgba(232,140,50,' + (0.13 * openK).toFixed(3) + ')');
      body.addColorStop(1, 'rgba(190,92,26,0)');
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(0, 0, bodyR, 0, 6.2832); ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, riftCy);
      ctx.scale(1, 4.2);
      var spineR = riftMaxHalfW * (0.32 + 0.24 * openK);
      var spine = ctx.createRadialGradient(0, 0, 0, 0, 0, spineR);
      spine.addColorStop(0, 'rgba(255,255,253,' + (0.86 * openK).toFixed(3) + ')');
      spine.addColorStop(0.5, 'rgba(255,250,230,' + (0.55 * openK).toFixed(3) + ')');
      spine.addColorStop(1, 'rgba(255,238,196,0)');
      ctx.fillStyle = spine;
      ctx.beginPath(); ctx.arc(0, 0, spineR, 0, 6.2832); ctx.fill();
      ctx.restore();

      /* 裂口内飞溅的熔金碎光 */
      for (var bi = 0; bi < (narrow ? 10 : 16); bi++) {
        var bph = el * 0.0015 + bi * 1.93;
        var bx = cx + Math.sin(bph * 0.9 + bi) * riftMaxHalfW * 0.55 * openK;
        var by = riftCy + Math.sin(bph * 1.3 + bi * 2.1) * riftHalfH * 0.34;
        var bs = (narrow ? 9 : 13) + 5 * Math.sin(bph * 2.2);
        ctx.globalAlpha = 0.26 * openK;
        ctx.drawImage(sprites[bi % sprites.length], bx - bs / 2, by - bs / 2, bs, bs);
      }
      ctx.globalAlpha = 1;

      /* 4. 裂口边缘：暖色辉光 + 断续闪烁的白热刃口，不做整圈硬描边 */
      function edgeGrad(a) {
        var eg = ctx.createLinearGradient(0, riftCy - riftHalfH * 0.96, 0, riftCy + riftHalfH * 0.96);
        eg.addColorStop(0, 'rgba(255,196,100,0)');
        eg.addColorStop(0.1, 'rgba(255,204,116,' + (a * 0.34).toFixed(3) + ')');
        eg.addColorStop(0.28, 'rgba(255,222,152,' + (a * 0.82).toFixed(3) + ')');
        eg.addColorStop(0.5, 'rgba(255,244,210,' + a.toFixed(3) + ')');
        eg.addColorStop(0.72, 'rgba(255,222,152,' + (a * 0.82).toFixed(3) + ')');
        eg.addColorStop(0.9, 'rgba(255,204,116,' + (a * 0.34).toFixed(3) + ')');
        eg.addColorStop(1, 'rgba(255,196,100,0)');
        return eg;
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      var glowPasses = [[narrow ? 16 : 22, 0.09], [narrow ? 6 : 8, 0.20]];
      for (var side = -1; side <= 1; side += 2) {
        for (var pi = 0; pi < glowPasses.length; pi++) {
          ctx.strokeStyle = edgeGrad(glowPasses[pi][1] * openK);
          ctx.lineWidth = glowPasses[pi][0] * (0.74 + 0.26 * openK);
          ctx.beginPath(); traceEdge(side, openK, el); ctx.stroke();
        }
      }
      /* 白热刃口：逐段亮度起伏、上下渐隐，让边缘有细碎的电光感 */
      var segsE = 48;
      for (var side2 = -1; side2 <= 1; side2 += 2) {
        for (var se = 0; se < segsE; se++) {
          var ya = riftCy - riftHalfH + (se / segsE) * riftHalfH * 2;
          var yb = riftCy - riftHalfH + ((se + 1) / segsE) * riftHalfH * 2;
          var tt = (se + 0.5) / segsE;
          var env = Math.pow(Math.sin(Math.PI * tt), 0.62);
          var flickA = 0.52 + 0.48 * Math.sin(se * 2.37 + side2 * 1.9 + el * 0.011);
          var aa = 0.84 * openK * env * flickA;
          if (aa < 0.035) continue;
          ctx.strokeStyle = 'rgba(255,250,236,' + aa.toFixed(3) + ')';
          ctx.lineWidth = (narrow ? 1.5 : 1.8) * env + 0.35;
          ctx.beginPath();
          ctx.moveTo(riftEdgeX(ya, side2, openK, el), ya);
          ctx.lineTo(riftEdgeX(yb, side2, openK, el), yb);
          ctx.stroke();
        }
      }
      /* 边缘分叉的细裂纹 */
      for (var ck = 0; ck < 12; ck++) {
        var cside = ck % 2 ? 1 : -1;
        var cy2 = riftCy + ((ck / 11) - 0.5) * riftHalfH * 1.55 + Math.sin(ck * 7.3) * 14;
        if (riftShape(cy2) < 0.12) continue;
        var ex0 = riftEdgeX(cy2, cside, openK, el) + cside * 2;
        var cl = (narrow ? 10 : 16) + ((ck * 37) % 26);
        var cang = cside * (0.35 + ((ck * 13) % 7) * 0.08);
        ctx.strokeStyle = 'rgba(255,236,196,' + (0.30 * openK).toFixed(3) + ')';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(ex0, cy2);
        ctx.lineTo(ex0 + cside * Math.cos(cang) * cl * 0.55, cy2 + Math.sin(cang) * cl * 0.3 + ((ck % 3) - 1) * 4);
        ctx.lineTo(ex0 + cside * Math.cos(cang) * cl, cy2 + Math.sin(cang) * cl * 0.4 + ((ck % 2) ? 6 : -5));
        ctx.stroke();
      }

      /* 5. 冲击波：一道细金环扫屏，克制不抢裂口 */
      var rk = (el - T_RIFT) / 720;
      if (rk > 0 && rk < 1) {
        var rr = Math.max(W, H) * 0.62 * meltEaseOut(rk);
        var ra = Math.pow(1 - rk, 1.8) * 0.24;
        ctx.strokeStyle = 'rgba(255,222,158,' + ra.toFixed(3) + ')';
        ctx.lineWidth = 1.5 * (1 - rk) + 0.4;
        ctx.beginPath(); ctx.ellipse(cx, riftCy, rr, rr * 0.86, 0, 0, 6.2832); ctx.stroke();
      }

      /* 6. 金色洪流：柔和垂落光雨 + 喷涌下坠的金屑 */
      for (var pi2 = 0; pi2 < pours.length; pi2++) {
        var pr = pours[pi2];
        var prog = (((el - T_RIFT) / 1000) * pr.speed + pr.ph) % 1;
        if (prog < 0) prog += 1;
        var py0 = riftCy - H * 0.26 + prog * (H * 1.12 + pr.len);
        var px0 = cx + pr.off * riftMaxHalfW * 0.72 * openK + pr.drift * prog;
        var pa = Math.sin(Math.PI * prog);
        if (pa > 0.02) {
          var plen = pr.len * (0.55 + 0.45 * prog);
          var pw = pr.w * 7 * (narrow ? 0.8 : 1);
          ctx.globalAlpha = pa * pa * 0.42 * openK;
          ctx.drawImage(brushSprite, px0 - pw / 2, py0, pw, plen);
        }
      }
      for (var ei = 0; ei < embers.length; ei++) {
        var em = embers[ei];
        var age = ((el - T_RIFT) / 1000 + em.ph) % em.life;
        var ek = age / em.life;
        var ox = cx + em.sx * riftMaxHalfW * 0.38 * openK;
        var oy = riftCy + em.sy * riftHalfH * 0.42;
        var ex = ox + em.vx * age;
        var ey = oy + em.vy * age + 300 * age * age;
        if (ey > H + 30 || ex < -40 || ex > W + 40) continue;
        var ed = (5.5 + em.size * 3.4) * (0.72 + 0.42 * (1 - ek)) * (narrow ? 0.86 : 1);
        ctx.globalAlpha = Math.pow(1 - ek, 1.25) * openK * 0.9;
        ctx.drawImage(sprites[em.ci], ex - ed / 2, ey - ed / 2, ed, ed);
      }
      ctx.globalAlpha = 1;

      drawBeams(el, openK);
      ctx.restore();
    }

    /* 文字层：逐行 金丝勾形 → 鎏金填实 → 行落闪 */
    function drawText(el) {
      if (el < T_FIRST) return;
      var vFade = el > T_VORTEX + 70 ? Math.max(0, 1 - (el - (T_VORTEX + 70)) / 380) : 1;
      if (vFade <= 0.004) return;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (var k = 0; k < n; k++) {
        var it = items[k];
        var tl = el - starts[k];
        if (tl < 0) continue;
        var y0 = Math.max(0, it.top - 24), y1 = Math.min(H, it.bottom + 24);
        var x0 = Math.max(0, it.left - 28), x1 = Math.min(W, it.right + 28);

        var po = meltEaseIO(tl / (WRITE_DUR * 0.42));
        if (po > 0) blit(layers.outline, x0, x0 + (x1 - x0) * po, y0, y1, 0.88 * vFade);

        var pf = meltEaseIO((tl - WRITE_DUR * 0.24) / (WRITE_DUR * 0.68));
        var fx = x0 + (x1 - x0) * pf;
        if (pf > 0) blit(layers.gold, x0, fx, y0, y1, 0.96 * vFade);
        if (pf > 0 && pf < 1) {
          var bx0 = Math.max(x0, fx - 18), bx1 = Math.min(x1, fx + 4);
          blit(layers.white, bx0, bx1, y0, y1, 0.55 * vFade);
        }

        var stl = tl - WRITE_DUR * 0.86;
        if (stl > 0 && stl < 320) {
          var sk = stl / 320;
          blit(layers.white, x0, x1, y0, y1, 0.52 * (1 - sk) * (1 - sk) * vFade);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(it.x, it.y + it.h * 0.12);
          var er = it.w * 0.5 + 40 + sk * Math.min(W * 0.18, 160);
          ctx.strokeStyle = 'rgba(255,224,160,' + (0.42 * (1 - sk)).toFixed(3) + ')';
          ctx.lineWidth = 1.6 * (1 - sk) + 0.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, er, Math.max(6, it.h * 0.52 + sk * 22), 0, 0, 6.2832);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (el >= T_LOCK) {
        var flash = Math.max(0, 1 - (el - T_LOCK) / 200);
        if (flash > 0) blit(layers.white, layout.left - 30, layout.right + 30, layout.top - 30, layout.bottom + 30, 0.62 * flash * vFade);
        var sw0 = T_LOCK + 140, sw1 = T_LOCK + 780;
        if (el > sw0 && el < sw1) {
          var sp = meltEaseIO((el - sw0) / (sw1 - sw0));
          var sx = layout.left - 130 + (blockW + 260) * sp;
          var bx = Math.max(layout.left - 30, sx - 95), ex2 = Math.min(layout.right + 30, sx + 95);
          if (ex2 > bx) blit(layers.white, bx, ex2, layout.top - 30, layout.bottom + 30, 0.82 * vFade);
        }
      }
      ctx.restore();
    }

    /* 朱砂印 */
    function drawSeal(el) {
      if (!seal || el < T_SEAL) return;
      var p = Math.min(1, (el - T_SEAL) / 300);
      var e = 1 - Math.pow(1 - p, 3);
      var a = Math.min(1, p * 1.6);
      if (el > T_VORTEX - 20) a *= Math.max(0, 1 - (el - T_VORTEX + 20) / 300);
      if (a <= 0.004) return;
      var sx = Math.min(W - seal.s * 0.62, layout.right - seal.s * 0.05);
      var sy = Math.min(H - seal.s * 0.62, layout.bottom + seal.s * 0.58);
      var scale = 2.4 + (1 - 2.4) * e;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);
      ctx.globalAlpha = a * 0.96;
      ctx.drawImage(seal.canvas, -seal.cw / 2, -seal.cw / 2, seal.cw, seal.cw);
      ctx.restore();
    }

    /* 三行名字 → 金龙脊柱：row0 化龙头（含双角）、中段化龙身、末行化龙尾 */
    var bodyLen = minDim * (narrow ? 0.58 : 0.62);
    var dragonCy = H * 0.50;
    function dragonSpine(t, el) {
      var amp = minDim * (narrow ? 0.112 : 0.105);
      var env = 0.28 + 0.72 * Math.sin(Math.PI * meltClamp(t));
      var ph = el * 0.0050;
      var wave = Math.sin(t * 7.4 - ph) * 0.72 + Math.sin(t * 14.0 + ph * 1.35) * 0.15;
      return [
        W * 0.5 + wave * amp * env,
        dragonCy + (t - 0.5) * bodyLen
      ];
    }
    function dragonTube(t) {
      var base = 0.008 + 0.032 * Math.sin(Math.min(1, t * 1.04 + 0.03) * Math.PI * 0.94 + 0.08);
      var headB = Math.exp(-Math.pow((t - 0.10) / 0.10, 2));
      return minDim * (base + headB * 0.020);
    }
    function rushPoint(px, py, t, el) {
      if (el <= T_RUSH) return [px, py];
      var rd = t * 240;
      var rk = meltEaseIO(meltClamp((el - (T_RUSH + rd)) / Math.max(1, (T_HIT - T_RUSH - 240))));
      if (rk <= 0) return [px, py];
      var dxT = orbX - px, dyT = orbY - py;
      var arcK = Math.sin(rk * Math.PI);
      return [
        px + dxT * rk - dyT * 0.20 * arcK * (1 - t * 0.5),
        py + dyT * rk + dxT * 0.12 * arcK * (1 - t * 0.5)
      ];
    }
    function dragonParticlePoint(p, el) {
      if (p.horn) {
        var hp = dragonSpine(0.105, el);
        var u = p.hornU;
        return [
          hp[0] + p.horn * (minDim * 0.018 + u * minDim * 0.092),
          hp[1] - u * minDim * 0.082 + Math.sin(u * Math.PI) * minDim * 0.024
        ];
      }
      var sp = dragonSpine(p.dt, el);
      var tube = dragonTube(p.dt);
      var rad = (0.16 + 0.84 * Math.sqrt(p.vH)) * tube;
      return [sp[0] + Math.cos(p.vAng) * rad * 1.12, sp[1] + Math.sin(p.vAng) * rad * 0.60];
    }
    function dragonHeadPos(el) {
      var hs = dragonSpine(0.075, el);
      return rushPoint(hs[0], hs[1], 0.03, el);
    }
    /* 金池光粒轨道：起龙前在池心旋转，起龙时从当前位置无缝被拉进龙身 */
    function poolOrbit(p, el) {
      var grow = 0.5 - 0.5 * Math.cos(Math.PI * meltClamp(el / 900));
      var a = p.ang + p.sp * (el / 1000) * (1 + 0.6 * meltClamp(el / T_FIRST));
      var breathe = 0.84 + 0.16 * Math.sin(el / 240 + p.ph);
      var rad = p.r * poolRx * breathe * (0.55 + 0.45 * grow);
      return [
        poolCx + Math.cos(a) * rad,
        poolCy + Math.sin(a) * rad * poolSquash + Math.sin(a * 2 + p.ph) * 4
      ];
    }

    /* 光笔：只在池心蓄光收束光团；不再飞向字形，光团收拢后直接起龙 */
    function getBrush(el) {
      if (el < T_CHARGE || el >= T_FIRST) return null;
      if (el < T_SUCK_END) {
        var q = (el - T_CHARGE) / (T_SUCK_END - T_CHARGE);
        return {
          x: poolCx, y: poolCy,
          alpha: Math.min(1, 0.18 + q * 0.82),
          power: 0.55 + 0.55 * q + 0.05 * Math.sin(el / 90),
          mode: 'charge'
        };
      }
      var q2 = meltEaseIO((el - T_SUCK_END) / Math.max(1, T_FIRST - T_SUCK_END));
      var fadeOut = 1 - meltClamp((el - (T_FIRST - 140)) / 140);
      return {
        x: poolCx, y: poolCy,
        alpha: (0.92 - 0.10 * q2) * fadeOut,
        power: 0.85 + 0.35 * q2,
        mode: 'charge'
      };
    }

    function drawBrush(el) {
      var b = getBrush(el);
      if (!b || b.alpha <= 0.01) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var k = 3; k >= 1; k--) {
        var tb = getBrush(el - k * 24);
        if (!tb) continue;
        var td = (b.mode === 'write' ? 44 : 34) * (1 - k * 0.08);
        ctx.globalAlpha = Math.max(0, b.alpha * (0.26 - k * 0.06));
        ctx.drawImage(brushSprite, tb.x - td / 2, tb.y - td / 2, td, td);
      }
      if (b.mode === 'write' && b.it) {
        var it = b.it;
        var yy0 = Math.max(0, it.top - 26), yy1 = Math.min(H, it.bottom + 26);
        ctx.globalAlpha = 0.50 * b.alpha;
        ctx.drawImage(brushSprite, b.x - 38, yy0 - 26, 76, (yy1 - yy0) + 52);
        ctx.globalAlpha = 0.62 * b.alpha;
        ctx.drawImage(brushSprite, b.x - 11, yy0 - 10, 22, (yy1 - yy0) + 20);
      }
      var dd = 78 * (b.power || 1);
      ctx.globalAlpha = b.alpha;
      ctx.drawImage(brushSprite, b.x - dd / 2, b.y - dd / 2, dd, dd);
      ctx.globalAlpha = Math.min(1, b.alpha * 1.15);
      ctx.fillStyle = 'rgba(255,252,240,0.95)';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2.2, 0, 6.2832); ctx.fill();
      ctx.restore();
    }

/* =====================================================================
   多特效舞台（1–7）：通用工具、主题背景、光团形态、前 6 秒场景与落点光束
   ===================================================================== */
    function hashF(n) {
      var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    }
    function altRgb(rgb, a) {
      if (a < 0) a = 0; else if (a > 1) a = 1;
      return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a.toFixed(3) + ')';
    }
    function altGlow(cx, cy, r, rgb, a) {
      if (r <= 0.5 || a <= 0.005) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, altRgb(rgb, a));
      g.addColorStop(0.42, altRgb(rgb, a * 0.36));
      g.addColorStop(1, altRgb(rgb, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
    function altRing(cx, cy, rx, ry, rgb, alpha, lw) {
      if (rx <= 0.2 || alpha <= 0.005) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = altRgb(rgb, alpha);
      ctx.lineWidth = Math.max(0.7, lw || 1.5);
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, Math.max(0.2, ry), 0, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
    function altExtraShake(el) {
      var s = 0;
      if (fxMode === 5) {
        var beats = [T_RIFT + 30, T_RIFT + 140, T_RIFT + 235, T_RIFT + 330];
        for (var i = 0; i < beats.length; i++) s += 5.2 * pulseDecay(el, beats[i], 260);
      }
      return s;
    }

    var fxParts = [];
    (function initAltParts() {
      var pn = narrow ? 280 : 620, ii;
      for (ii = 0; ii < pn; ii++) {
        fxParts.push({
          ang: Math.random() * Math.PI * 2,
          r: 0.16 + Math.random() * 0.98,
          sp: (0.32 + Math.random() * 0.55) * (Math.random() < 0.5 ? -1 : 1),
          ph: Math.random() * 6.28,
          sz: 1.0 + Math.random() * 2.1,
          tint: ii % 3
        });
      }
    })();
    var altStars = [];
    (function initAltStars() {
      var sn = narrow ? 90 : 180, ii;
      for (ii = 0; ii < sn; ii++) {
        altStars.push({
          x: hashF(ii * 1.37 + 2.1) * W,
          y: hashF(ii * 2.11 + 7.3) * H,
          s: 0.55 + hashF(ii * 3.71 + 1.2) * 1.5,
          ph: hashF(ii * 5.13 + 4.4) * 6.28,
          ci: ii % 3
        });
      }
    })();

    var FX_RGB = {
      0: [255, 226, 160],
      1: [212, 232, 255],
      2: [120, 168, 255],
      3: [140, 236, 176],
      4: [255, 212, 140],
      5: [255, 132, 88],
      6: [255, 158, 66],
      7: [255, 220, 152]
    };

    /* ---------- 全屏底色（destination-over，不冲掉已有拖尾） ---------- */
    function drawAltBackground(el) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      var g = ctx.createLinearGradient(0, 0, W * 0.28, H);
      if (fxMode === 1) {
        g.addColorStop(0, '#080c13'); g.addColorStop(0.48, '#0d131c'); g.addColorStop(1, '#05070b');
      } else if (fxMode === 2) {
        g.addColorStop(0, '#040714'); g.addColorStop(0.46, '#081228'); g.addColorStop(1, '#03050d');
      } else if (fxMode === 3) {
        g.addColorStop(0, '#06100c'); g.addColorStop(0.48, '#0a1811'); g.addColorStop(1, '#040906');
      } else if (fxMode === 4) {
        g.addColorStop(0, '#120d07'); g.addColorStop(0.48, '#1a130a'); g.addColorStop(1, '#0b0805');
      } else if (fxMode === 5) {
        g.addColorStop(0, '#150606'); g.addColorStop(0.48, '#200d09'); g.addColorStop(1, '#090303');
      } else if (fxMode === 6) {
        g.addColorStop(0, '#120a05'); g.addColorStop(0.48, '#1f0f08'); g.addColorStop(1, '#0a0503');
      } else {
        g.addColorStop(0, '#110d08'); g.addColorStop(0.48, '#1a140b'); g.addColorStop(1, '#080604');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* 轻微暗角 */
      var vg = ctx.createRadialGradient(W / 2, H / 2, minDim * 0.25, W / 2, H / 2, Math.max(W, H) * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.34)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      if (fxMode === 2) drawStarfield(el);
      else if (fxMode === 4) drawInkMountains(el);
      else if (fxMode === 5) drawWarBanners(el);
    }

    /* 星陨：星空、星云、星座连线与流星 */
    function drawStarfield(el) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      /* 星云 */
      var neb = ctx.createRadialGradient(W * 0.24, H * 0.26, 0, W * 0.24, H * 0.26, Math.max(W, H) * 0.42);
      neb.addColorStop(0, 'rgba(46,84,190,0.20)');
      neb.addColorStop(0.5, 'rgba(28,48,128,0.08)');
      neb.addColorStop(1, 'rgba(20,30,90,0)');
      ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
      var neb2 = ctx.createRadialGradient(W * 0.82, H * 0.74, 0, W * 0.82, H * 0.74, Math.max(W, H) * 0.36);
      neb2.addColorStop(0, 'rgba(96,66,160,0.12)');
      neb2.addColorStop(1, 'rgba(40,30,90,0)');
      ctx.fillStyle = neb2; ctx.fillRect(0, 0, W, H);

      /* 星星 */
      for (var i = 0; i < altStars.length; i++) {
        var st = altStars[i];
        var tw = 0.55 + 0.45 * Math.sin(el / 420 + st.ph);
        var a = (0.34 + 0.56 * tw);
        var col = st.ci === 0 ? '230,240,255' : (st.ci === 1 ? '160,196,255' : '255,230,180');
        ctx.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
        var sz = st.s * (st.s > 1.6 ? 1.4 : 1);
        ctx.fillRect(st.x - sz / 2, st.y - sz / 2, sz, sz);
        if (st.s > 1.85) {
          ctx.globalAlpha = a * 0.32;
          ctx.fillRect(st.x - sz * 2.4, st.y - 0.5, sz * 4.8, 1);
          ctx.fillRect(st.x - 0.5, st.y - sz * 2.4, 1, sz * 4.8);
          ctx.globalAlpha = 1;
        }
      }
      /* 星座连线 */
      ctx.strokeStyle = 'rgba(150,190,255,1)';
      ctx.lineWidth = 0.8;
      var conns = [[4, 19], [19, 33], [33, 58], [58, 72], [72, 4], [88, 104], [104, 121], [121, 143], [143, 88]];
      for (var c = 0; c < conns.length; c++) {
        var a1 = altStars[conns[c][0] % altStars.length], a2 = altStars[conns[c][1] % altStars.length];
        if (!a1 || !a2) continue;
        var cdx = a2.x - a1.x, cdy = a2.y - a1.y;
        if (Math.abs(cdx) + Math.abs(cdy) > Math.max(W, H) * 0.48) continue;
        ctx.globalAlpha = 0.11 + 0.07 * Math.sin(el / 900 + c);
        ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      /* 流星：前 6 秒偶发划过 */
      for (var m = 0; m < 3; m++) {
        var mph = ((el / 2600) + m * 0.37) % 1;
        if (el > 6000 && mph > 0.35) continue;
        var mx = W * (0.12 + hashF(m * 4.7 + Math.floor(el / 2600)) * 0.72);
        var my = H * (0.06 + hashF(m * 6.1 + Math.floor(el / 2600)) * 0.30);
        var tail = minDim * 0.16;
        var grad = ctx.createLinearGradient(mx, my, mx + tail, my + tail * 0.42);
        grad.addColorStop(0, 'rgba(220,236,255,0.9)');
        grad.addColorStop(1, 'rgba(120,170,255,0)');
        ctx.strokeStyle = grad; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, mph / 0.35));
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + tail, my + tail * 0.42); ctx.stroke();
      }
      ctx.restore();
    }

    /* 墨染：宣纸纹、远山墨影与金边薄雾 */
    function drawInkMountains(el) {
      ctx.save();
      /* 纸纤维 */
      ctx.strokeStyle = 'rgba(226,196,146,0.045)';
      ctx.lineWidth = 0.8;
      for (var i = 0; i < 26; i++) {
        var fy = hashF(i * 3.1 + 1) * H;
        var fx = hashF(i * 5.3 + 2) * W;
        var fl = 30 + hashF(i * 7.7) * 120;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + fl, fy + (hashF(i) - 0.5) * 5); ctx.stroke();
      }
      /* 三层远山 */
      for (var l = 0; l < 3; l++) {
        var baseY = H * (0.70 + l * 0.085);
        var amp = H * (0.085 - l * 0.018);
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (var x = 0; x <= W; x += W / 28) {
          var u = x / W;
          var y = baseY
            - Math.sin(u * (5.2 + l * 1.8) + l * 1.7) * amp * 0.55
            - Math.sin(u * (11.5 + l * 2.4) + l * 2.3 + 0.6) * amp * 0.22
            - Math.sin(u * 2.1 + l) * amp * 0.25;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H); ctx.closePath();
        ctx.fillStyle = 'rgba(' + (8 + l * 2) + ',' + (6 + l * 2) + ',' + (4 + l) + ',' + (0.55 - l * 0.10).toFixed(2) + ')';
        ctx.fill();
        /* 山脊金线 */
        ctx.strokeStyle = 'rgba(228,188,112,' + (0.10 + 0.03 * l).toFixed(2) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var x2 = 0; x2 <= W; x2 += W / 28) {
          var u2 = x2 / W;
          var y2 = baseY
            - Math.sin(u2 * (5.2 + l * 1.8) + l * 1.7) * amp * 0.55
            - Math.sin(u2 * (11.5 + l * 2.4) + l * 2.3 + 0.6) * amp * 0.22
            - Math.sin(u2 * 2.1 + l) * amp * 0.25;
          if (x2 === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 战鼓：两侧战旗与飘带 */
    function drawWarBanners(el) {
      if (narrow) return;
      ctx.save();
      var xs = [W * 0.018, W * 0.982];
      for (var b = 0; b < 2; b++) {
        var left = b === 0;
        var dir = left ? 1 : -1;
        var px = xs[b];
        var topY = H * 0.16, botY = H * 0.86;
        var flagW = W * 0.052, flagH = H * 0.17;
        ctx.globalAlpha = 0.72;
        /* 旗杆 */
        ctx.strokeStyle = 'rgba(206,160,96,0.55)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(px, topY); ctx.lineTo(px, botY); ctx.stroke();
        ctx.fillStyle = 'rgba(228,188,118,0.75)';
        ctx.beginPath(); ctx.moveTo(px, topY - 8); ctx.lineTo(px - 5, topY + 4); ctx.lineTo(px + 5, topY + 4); ctx.closePath(); ctx.fill();
        /* 旗面：三条飘动折线构成 */
        var grad = ctx.createLinearGradient(px, topY, px + dir * flagW, topY + flagH);
        grad.addColorStop(0, 'rgba(96,20,14,0.78)');
        grad.addColorStop(0.55, 'rgba(64,12,10,0.62)');
        grad.addColorStop(1, 'rgba(36,8,6,0.40)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(px, topY + 10);
        for (var i = 0; i <= 12; i++) {
          var t = i / 12;
          var yy = topY + 10 + t * flagH;
          var wave = Math.sin(t * 5.4 - el / 230 + b * 1.3) * 7 * t;
          ctx.lineTo(px + dir * (flagW * t + wave), yy);
        }
        for (var j = 12; j >= 0; j--) {
          var t2 = j / 12;
          var yy2 = topY + 10 + t2 * flagH * 0.34 + Math.sin(t2 * 5.4 - el / 230 + b * 1.3) * 7 * t2;
          ctx.lineTo(px + dir * (flagW * t2 * 0.42 + Math.sin(t2 * 5.4 - el / 230 + b * 1.3) * 7 * t2), yy2);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(228,182,104,0.34)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(px, topY + 10);
        for (var i2 = 0; i2 <= 12; i2++) {
          var t3 = i2 / 12;
          ctx.lineTo(px + dir * (flagW * t3 + Math.sin(t3 * 5.4 - el / 230 + b * 1.3) * 7 * t3), topY + 10 + t3 * flagH);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    /* ---------- 主题环境光 ---------- */
    function drawAltAmbient(el) {
      var col = FX_RGB[fxMode] || FX_RGB[0];
      var r, a, sq = 1;
      if (el < T_FIRST) {
        var inn = meltClamp(el / 700);
        var charge = el > T_POUR ? meltClamp((el - T_POUR) / (T_FIRST - T_POUR)) : 0;
        r = poolRx * (1.42 + 0.10 * Math.sin(el / 300) + 0.16 * charge + 0.12 * beatPulse + 0.26 * pullGlow);
        a = (0.075 + 0.065 * charge + 0.05 * beatPulse + 0.15 * pullGlow) * inn;
        sq = poolSquash;
      } else {

        var openK = meltEaseOut(meltClamp((el - T_RIFT) / 520));
        r = Math.max(W, H) * 0.5;
        a = 0.045 + 0.09 * openK * (1 - 0.45 * meltClamp((el - T_OPEN) / 900));
        sq = 0.84;
      }
      if (fxMode === 2 && el >= T_FIRST) a *= 0.55;
      if (a <= 0.006) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(poolCx, poolCy);
      ctx.scale(1, sq);
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, altRgb(col, a));
      g.addColorStop(0.46, altRgb(col, a * 0.42));
      g.addColorStop(1, altRgb(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
      ctx.restore();
    }

    /* ---------- 池心主题光粒 ---------- */
    function drawAltPoolMotes(el) {
      if (el >= T_FIRST) return;
      var cols = fxMode === 2 ? [[190, 216, 255], [110, 156, 255], [255, 236, 190]]
        : fxMode === 3 ? [[190, 255, 214], [255, 226, 150], [255, 248, 220]]
          : fxMode === 4 ? [[255, 224, 166], [228, 176, 96], [255, 244, 214]]
            : fxMode === 5 ? [[255, 190, 130], [255, 120, 86], [255, 236, 200]]
              : fxMode === 6 ? [[255, 206, 130], [255, 144, 58], [255, 246, 226]]
                : fxMode === 7 ? [[255, 228, 170], [232, 196, 128], [255, 250, 228]]
                  : [[226, 240, 255], [255, 232, 184], [255, 250, 238]];
      var charge = el > T_POUR ? meltClamp((el - T_POUR) / (T_FIRST - T_POUR)) : 0;
      var pullK = el > T_PULL ? meltClamp((el - T_PULL) / Math.max(1, T_SUCK - T_PULL)) : 0;
      var suckK = el > T_SUCK ? meltClamp((el - T_SUCK) / (T_SUCK_END - T_SUCK)) : 0;
      var baseA = (0.30 + 0.18 * charge + 0.18 * pullK) * meltClamp(el / 450);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < fxParts.length; i++) {
        var p = fxParts[i];
        var spd = p.sp * (1 + 1.8 * pullK + 1.4 * charge);
        var a = p.ang + (el / 1000) * spd + pullK * 2.2;
        var rad = p.r * poolRx * (0.86 + 0.12 * Math.sin(el / 240 + p.ph)) * (1 - 0.78 * suckK);
        var x = poolCx + Math.cos(a) * rad;
        var y = poolCy + Math.sin(a) * rad * poolSquash + Math.sin(a * 2 + p.ph) * 4;
        var c = cols[p.tint];
        ctx.fillStyle = altRgb(c, baseA * (0.55 + 0.45 * Math.sin(el / 360 + p.ph)));
        var sz = p.sz * (narrow ? 1.3 : 1.65) * (1 + 0.45 * pullK);
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }
      ctx.restore();
    }

    /* ---------- 各特效名字化光后的形态 ---------- */
    function drawAltOrb(b, bx, by, rs, comp, alphaVis, spdNorm, suckE, el) {
      var trailA = alphaVis * comp * (1 - suckE * 0.55);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      var angV = Math.atan2(b.vy, b.vx);
      var hasPrev = b.lx != null && comp > 0.22;
      var tdx = bx - (b.lx || bx), tdy = by - (b.ly || by);
      var tdist = Math.hypot(tdx, tdy);

      if (fxMode === 1) {
        /* 剑光：细长冰金剑芒 + 笔直拖尾 */
        if (hasPrev && tdist > 1 && tdist < (suckE > 0 ? 520 : 330)) {
          ctx.strokeStyle = 'rgba(190,220,255,1)'; ctx.globalAlpha = 0.16 * trailA; ctx.lineWidth = Math.max(2.4, b.r * 1.0);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(244,250,255,1)'; ctx.globalAlpha = 0.58 * trailA; ctx.lineWidth = Math.max(1.0, b.r * 0.3);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,240,204,1)'; ctx.globalAlpha = 0.36 * trailA; ctx.lineWidth = Math.max(0.7, b.r * 0.12);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
        }
        var L = rs * (2.6 + 2.2 * spdNorm), w = rs * 0.72;
        altGlow(bx, by, rs * 2.8, [210, 232, 255], 0.26 * alphaVis * comp);
        ctx.save();
        ctx.translate(bx, by); ctx.rotate(angV);
        ctx.globalAlpha = alphaVis * comp;
        /* 剑身菱形 */
        var bg = ctx.createLinearGradient(-L, 0, L, 0);
        bg.addColorStop(0, 'rgba(150,196,255,0.1)');
        bg.addColorStop(0.5, 'rgba(244,250,255,0.95)');
        bg.addColorStop(0.86, 'rgba(255,246,220,1)');
        bg.addColorStop(1, 'rgba(255,255,250,0.6)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(L * 0.12, -w); ctx.lineTo(-L * 0.82, -w * 0.42); ctx.lineTo(-L * 1.15, 0); ctx.lineTo(-L * 0.82, w * 0.42); ctx.lineTo(L * 0.12, w); ctx.closePath(); ctx.fill();
        /* 剑格 */
        ctx.strokeStyle = 'rgba(255,232,180,0.95)'; ctx.lineWidth = Math.max(1.4, rs * 0.18);
        ctx.beginPath(); ctx.moveTo(L * 0.08, -w * 1.3); ctx.lineTo(L * 0.08, w * 1.3); ctx.stroke();
        /* 剑脊 */
        ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = Math.max(0.8, rs * 0.08);
        ctx.beginPath(); ctx.moveTo(-L * 0.8, 0); ctx.lineTo(L * 0.95, 0); ctx.stroke();
        ctx.restore();
      } else if (fxMode === 2) {
        /* 星陨：蓝白彗星 */
        if (hasPrev && tdist > 1 && tdist < (suckE > 0 ? 560 : 380)) {
          ctx.strokeStyle = 'rgba(86,140,255,1)'; ctx.globalAlpha = 0.20 * trailA; ctx.lineWidth = Math.max(3.0, b.r * 1.35);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(190,222,255,1)'; ctx.globalAlpha = 0.56 * trailA; ctx.lineWidth = Math.max(1.0, b.r * 0.34);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(250,252,255,1)'; ctx.globalAlpha = 0.50 * trailA; ctx.lineWidth = Math.max(0.7, b.r * 0.12);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
        }
        var th = el / 160 + b.ph;
        altGlow(bx, by, rs * 3.0, [110, 160, 255], 0.30 * alphaVis * comp);
        ctx.globalAlpha = alphaVis * comp * 0.75;
        ctx.fillStyle = 'rgba(120,174,255,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 1.18, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = alphaVis * comp;
        ctx.fillStyle = 'rgba(224,240,255,0.95)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.62, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,252,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.30, 0, 6.2832); ctx.fill();
        /* 沿速度的细星芒 */
        ctx.save(); ctx.translate(bx, by); ctx.rotate(angV);
        var sf = rs * (1.6 + 1.4 * spdNorm);
        ctx.fillStyle = 'rgba(214,234,255,0.85)';
        ctx.beginPath(); ctx.ellipse(0, 0, sf, Math.max(0.9, rs * 0.11), 0, 0, 6.2832); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 0, Math.max(0.9, rs * 0.10), sf * 0.45, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
        /* 环绕的细小星尘 */
        for (var sd = 0; sd < 3; sd++) {
          var sa = th + sd * 2.094, sr = rs * (1.7 + 0.35 * Math.sin(th * 2 + sd));
          ctx.globalAlpha = alphaVis * comp * 0.6;
          ctx.fillStyle = 'rgba(210,232,255,0.9)';
          ctx.fillRect(bx + Math.cos(sa) * sr - 1.2, by + Math.sin(sa) * sr - 1.2, 2.2, 2.2);
        }
      } else if (fxMode === 3) {
        /* 金龙：苍金珠 + 环绕水波 */
        if (hasPrev && tdist > 1 && tdist < (suckE > 0 ? 480 : 300)) {
          ctx.strokeStyle = 'rgba(96,228,166,1)'; ctx.globalAlpha = 0.16 * trailA; ctx.lineWidth = Math.max(2.8, b.r * 1.2);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,220,140,1)'; ctx.globalAlpha = 0.50 * trailA; ctx.lineWidth = Math.max(1.0, b.r * 0.32);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,250,236,1)'; ctx.globalAlpha = 0.34 * trailA; ctx.lineWidth = Math.max(0.7, b.r * 0.12);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
        }
        altGlow(bx, by, rs * 3.0, [120, 238, 180], 0.26 * alphaVis * comp);
        ctx.globalAlpha = alphaVis * comp * 0.74;
        ctx.fillStyle = 'rgba(120,230,176,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 1.10, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = alphaVis * comp;
        ctx.fillStyle = 'rgba(255,222,144,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.64, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,252,236,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.28, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = 'rgba(255,236,180,0.75)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(bx, by, rs * (1.45 + 0.12 * Math.sin(el / 110 + b.ph)), el * 0.004 + b.ph, el * 0.004 + b.ph + 2.2); ctx.stroke();
      } else if (fxMode === 4) {
        /* 墨染：浓墨团包着熔金墨心 */
        if (hasPrev && tdist > 1 && tdist < (suckE > 0 ? 520 : 330)) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = 'rgba(10,7,4,0.55)'; ctx.globalAlpha = trailA; ctx.lineWidth = Math.max(4.0, b.r * 1.7);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(242,196,116,1)'; ctx.globalAlpha = 0.44 * trailA; ctx.lineWidth = Math.max(1.0, b.r * 0.3);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,244,216,1)'; ctx.globalAlpha = 0.34 * trailA; ctx.lineWidth = Math.max(0.7, b.r * 0.11);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alphaVis * comp * 0.72;
        ctx.fillStyle = 'rgba(12,8,5,0.85)';
        ctx.beginPath();
        ctx.arc(bx, by, rs * 1.65, 0, 6.2832);
        ctx.arc(bx - rs * 0.9, by + rs * 0.5, rs * 0.95, 0, 6.2832);
        ctx.arc(bx + rs * 0.85, by - rs * 0.45, rs * 0.85, 0, 6.2832);
        ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        altGlow(bx, by, rs * 2.8, [255, 206, 124], 0.28 * alphaVis * comp);
        ctx.globalAlpha = alphaVis * comp;
        ctx.fillStyle = 'rgba(244,190,104,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.92, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,246,222,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.42, 0, 6.2832); ctx.fill();
      } else if (fxMode === 5) {
        /* 战鼓：赤金火团 */
        if (hasPrev && tdist > 1 && tdist < (suckE > 0 ? 480 : 310)) {
          ctx.strokeStyle = 'rgba(255,96,64,1)'; ctx.globalAlpha = 0.20 * trailA; ctx.lineWidth = Math.max(3.0, b.r * 1.35);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,186,116,1)'; ctx.globalAlpha = 0.52 * trailA; ctx.lineWidth = Math.max(1.0, b.r * 0.32);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,246,226,1)'; ctx.globalAlpha = 0.32 * trailA; ctx.lineWidth = Math.max(0.7, b.r * 0.12);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
        }
        altGlow(bx, by, rs * 3.0, [255, 110, 70], 0.28 * alphaVis * comp);
        ctx.globalAlpha = alphaVis * comp * 0.78;
        ctx.fillStyle = 'rgba(255,118,76,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 1.15, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = alphaVis * comp;
        ctx.fillStyle = 'rgba(255,206,134,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.65, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,252,240,1)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.28, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,190,120,0.9)';
        ctx.fillRect(bx - Math.cos(el / 90 + b.ph) * rs * 2.0, by - Math.sin(el / 120 + b.ph) * rs * 1.7, 2.2, 2.2);
      } else if (fxMode === 6) {
        /* 洪炉：白热熔金滴 */
        if (hasPrev && tdist > 1 && tdist < (suckE > 0 ? 460 : 300)) {
          ctx.strokeStyle = 'rgba(255,128,42,1)'; ctx.globalAlpha = 0.22 * trailA; ctx.lineWidth = Math.max(3.2, b.r * 1.5);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,198,104,1)'; ctx.globalAlpha = 0.54 * trailA; ctx.lineWidth = Math.max(1.1, b.r * 0.34);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,250,232,1)'; ctx.globalAlpha = 0.42 * trailA; ctx.lineWidth = Math.max(0.8, b.r * 0.13);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
        }
        altGlow(bx, by, rs * 3.1, [255, 140, 50], 0.30 * alphaVis * comp);
        ctx.save(); ctx.translate(bx, by); ctx.rotate(angV);
        var dl = rs * (1.25 + 0.85 * spdNorm), dw = rs * 0.86;
        var dg = ctx.createRadialGradient(-dl * 0.25, -dw * 0.15, 0, 0, 0, dl);
        dg.addColorStop(0, 'rgba(255,254,246,1)');
        dg.addColorStop(0.42, 'rgba(255,210,124,0.96)');
        dg.addColorStop(0.78, 'rgba(255,128,42,0.9)');
        dg.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.globalAlpha = alphaVis * comp;
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.ellipse(0, 0, dl, dw, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,246,220,0.95)';
        ctx.beginPath(); ctx.arc(bx, by, rs * 0.32, 0, 6.2832); ctx.fill();
      } else {
        /* 天机沙漏：金沙团 */
        if (hasPrev && tdist > 1 && tdist < (suckE > 0 ? 460 : 300)) {
          ctx.strokeStyle = 'rgba(255,220,150,1)'; ctx.globalAlpha = 0.20 * trailA; ctx.lineWidth = Math.max(2.6, b.r * 1.1);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.setLineDash([2, 7]);
          ctx.strokeStyle = 'rgba(255,238,196,1)'; ctx.globalAlpha = 0.62 * trailA; ctx.lineWidth = Math.max(1.2, b.r * 0.34);
          ctx.beginPath(); ctx.moveTo(b.lx, b.ly); ctx.lineTo(bx, by); ctx.stroke();
          ctx.setLineDash([]);
        }
        altGlow(bx, by, rs * 2.6, [255, 214, 140], 0.22 * alphaVis * comp);
        for (var gr = 0; gr < 5; gr++) {
          var ga = el / 130 + gr * 1.256 + b.ph;
          var gd = rs * (0.45 + 0.32 * (gr % 2));
          var gx = bx + Math.cos(ga) * gd, gy = by + Math.sin(ga) * gd * 0.8;
          ctx.globalAlpha = alphaVis * comp * (0.72 + 0.24 * Math.sin(ga * 2));
          ctx.fillStyle = gr === 0 ? 'rgba(255,252,236,1)' : 'rgba(255,222,156,0.95)';
          var grs = rs * (gr === 0 ? 0.42 : 0.30);
          ctx.beginPath(); ctx.arc(gx, gy, grs, 0, 6.2832); ctx.fill();
        }
      }
      ctx.restore();
    }

    /* ---------- 名字底牌（墨染 / 战鼓 / 洪炉） ---------- */
    function drawAltNamePlate(b, nx, ny, alpha, chgP) {
      if (alpha <= 0.02) return;
      var sw = b.sprite.w, sh = b.sprite.h;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      if (fxMode === 4) {
        ctx.globalAlpha = alpha * 0.72;
        var g = ctx.createRadialGradient(nx, ny, 2, nx, ny, sw * 0.58);
        g.addColorStop(0, 'rgba(9,6,3,0.55)');
        g.addColorStop(0.62, 'rgba(12,8,4,0.34)');
        g.addColorStop(1, 'rgba(12,8,4,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(nx, ny + 2, sw * 0.60, sh * 0.52, 0, 0, 6.2832); ctx.fill();
      } else if (fxMode === 5) {
        ctx.globalAlpha = alpha * 0.76;
        var pw = sw * 0.98, ph = sh * 1.02, pr = 5;
        ctx.fillStyle = 'rgba(44,11,9,0.72)';
        this_roundRect(nx - pw / 2, ny - ph / 2, pw, ph, pr);
        ctx.fill();
        ctx.strokeStyle = 'rgba(226,172,96,' + (0.34 + 0.26 * chgP).toFixed(3) + ')';
        ctx.lineWidth = 1.1;
        this_roundRect(nx - pw / 2, ny - ph / 2, pw, ph, pr);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,214,146,0.72)';
        ctx.fillRect(nx - pw / 2 + 4, ny - ph / 2 + 4, 2, 2);
        ctx.fillRect(nx + pw / 2 - 6, ny - ph / 2 + 4, 2, 2);
        ctx.fillRect(nx - pw / 2 + 4, ny + ph / 2 - 6, 2, 2);
        ctx.fillRect(nx + pw / 2 - 6, ny + ph / 2 - 6, 2, 2);
      } else if (fxMode === 6) {
        ctx.globalAlpha = alpha * 0.82;
        var pw2 = sw * 1.0, ph2 = sh * 1.04, pr2 = 4;
        var pg = ctx.createLinearGradient(0, ny - ph2 / 2, 0, ny + ph2 / 2);
        pg.addColorStop(0, 'rgba(72,40,18,0.78)');
        pg.addColorStop(0.5, 'rgba(38,22,12,0.82)');
        pg.addColorStop(1, 'rgba(22,12,7,0.84)');
        ctx.fillStyle = pg;
        this_roundRect(nx - pw2 / 2, ny - ph2 / 2, pw2, ph2, pr2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,150,64,' + (0.24 + 0.55 * chgP).toFixed(3) + ')';
        ctx.lineWidth = 1.2;
        this_roundRect(nx - pw2 / 2, ny - ph2 / 2, pw2, ph2, pr2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,196,120,0.8)';
        ctx.fillRect(nx - pw2 / 2 + 4, ny - ph2 / 2 + 3, 2, 2);
        ctx.fillRect(nx + pw2 / 2 - 6, ny - ph2 / 2 + 3, 2, 2);
        ctx.fillRect(nx - pw2 / 2 + 4, ny + ph2 / 2 - 5, 2, 2);
        ctx.fillRect(nx + pw2 / 2 - 6, ny + ph2 / 2 - 5, 2, 2);
      }
      ctx.restore();
    }
    function this_roundRect(x, y, w, h, r) {
      var rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    /* ---------- 前 6 秒各特效场景（名字与光团下层） ---------- */
    function drawAltPrelude(el) {
      if (el >= T_FIRST) return;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      var urg = meltClamp((el - 900) / Math.max(1, T_SUCK - 900));
      var pullK = el > T_PULL ? meltClamp((el - T_PULL) / Math.max(1, T_SUCK - T_PULL)) : 0;
      var app = meltEaseOut(meltClamp(el / 750));
      if (fxMode === 1) {
        /* 万剑：三重旋转剑轮 + 中心淡影巨剑 */
        var spin = (el / 1000) * (0.30 + 0.85 * urg + 2.2 * pullK);
        drawGreatSword(W / 2, poolCy - H * 0.01, Math.min(H * 0.70, W * 0.54), (0.05 + 0.12 * urg + 0.18 * pullK) * app, 0.15 + 0.25 * urg, el);
        var rings = [
          [18, 1.52, 1, 24],
          [28, 1.94, -1, 17],
          [12, 1.16, 1, 20]
        ];
        for (var ri = 0; ri < rings.length; ri++) {
          var cnt = rings[ri][0], rad = poolRx * rings[ri][1] * (1 - 0.20 * pullK) * (0.86 + 0.14 * app);
          var dir = rings[ri][2], glen = rings[ri][3];
          var base = spin * dir * (ri === 1 ? 0.65 : 0.45) + ri * 0.7;
          for (var i = 0; i < cnt; i++) {
            var a = base + i * Math.PI * 2 / cnt;
            var sx = poolCx + Math.cos(a) * rad;
            var sy = poolCy + Math.sin(a) * rad * poolSquash;
            drawSwordGlyph(sx, sy, a + Math.PI / 2 + (ri === 2 ? Math.PI : 0), glen, (0.12 + 0.20 * urg + 0.22 * pullK) * app, ri === 1 ? [238, 246, 255] : [255, 232, 186]);
          }
          /* 剑轮细环 */
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(214,234,255,1)';
          ctx.globalAlpha = (0.05 + 0.07 * urg + 0.08 * pullK) * app;
          ctx.lineWidth = 1;
          ctx.setLineDash(ri === 1 ? [3, 14] : [18, 22]);
          ctx.lineDashOffset = -spin * dir * 34;
          ellipseArcPath(poolCx, poolCy, rad, rad * poolSquash, 0, 0, Math.PI * 2, 56);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fxMode === 2) {
        /* 星陨：日食黑洞金环 + 内吸星光 */
        var R = poolRx * (0.40 + 0.15 * urg + 0.12 * pullK) * (0.82 + 0.18 * app);
        drawStarInflow(el, 0.16 + 0.42 * pullK, poolCx, poolCy, poolRx * 1.95);
        drawEclipse(poolCx, poolCy, R, (0.32 + 0.58 * app) * 1, 0.25 + 0.75 * urg, el, pullK, 0);
      } else if (fxMode === 3) {
        /* 金龙盘珠：粒子金龙绕池盘游 + 中心金珠 */
        drawDragonCoil(poolCx, poolCy, poolRx * (0.98 - 0.06 * pullK), el, (0.30 + 0.45 * app) * 1, pullK, true);
      } else if (fxMode === 4) {
        /* 墨染：墨云、金墨涟漪、悬空巨笔 */
        drawInkClouds(el, urg, pullK, 0.35 + 0.45 * app);
        var brLen = Math.min(H * 0.54, 470) * (narrow ? 0.82 : 1);
        var tipY = H * 0.205 + Math.sin(el / 520) * 7 + 10 * pullK;
        drawCalligraphyBrush(W / 2, tipY, brLen, -0.035 + Math.sin(el / 760) * 0.03, (0.34 + 0.32 * urg + 0.16 * pullK) * app, 0.18 + 0.42 * urg, el);
      } else if (fxMode === 5) {
        /* 战鼓：鼓面作为背景主视觉，鼓点/引力时脉动 */
        var dr = poolRx * (0.84 + 0.07 * Math.sin(el / 380) + 0.08 * urg) * (1 + 0.028 * beatPulse + 0.045 * pullGlow) * (0.86 + 0.14 * app);
        drawWarDrum(poolCx, poolCy, dr, (0.34 + 0.28 * urg + 0.20 * pullK) * app, beatPulse + pullGlow * 1.2, 0.08 + 0.48 * urg + 0.30 * pullK, el);
        drawAltEmbers(el, 0.25 + 0.4 * urg);
      } else if (fxMode === 6) {
        /* 洪炉：铜炉居中，炉口熔金翻涌 */
        var fr = poolRx * (0.86 + 0.04 * Math.sin(el / 420)) * (0.86 + 0.14 * app);
        drawFurnace(poolCx, poolCy - poolRx * 0.02, fr, (0.44 + 0.26 * urg) * app, 0.26 + 0.50 * urg + 0.18 * pullK, 0, el, 0);
        drawAltEmbers(el, 0.18 + 0.3 * urg);
      } else if (fxMode === 7) {
        /* 天机沙漏：巨大沙漏框景，金沙不断流下 */
        var hh = Math.min(H * 0.78, 700) * (0.86 + 0.14 * app), ww = poolRx * (0.86 + 0.05 * Math.sin(el / 600));
        var dr7 = 0.8 * Math.pow(meltClamp(el / T_SUCK), 1.35) + 0.05;
        drawHourglass(W / 2, poolCy, hh, ww, (0.30 + 0.32 * urg + 0.14 * pullK) * app, dr7, 0, 0, el, true);
      }
      ctx.restore();
    }

    /* ---------- 光束轨迹（1–7 模式各自从主视觉射出） ---------- */
    function altBeamOrigin() {
      switch (fxMode) {
        case 1: return [W / 2, H * 0.55];
        case 2: return [W / 2, H * 0.48];
        case 3: return [W / 2, H * 0.42];
        case 4: return [W / 2, H * 0.50];
        case 5: return [W / 2, H * 0.49];
        case 6: return [W / 2, H * 0.55];
        case 7: return [W / 2, H * 0.50];
      }
      return [W / 2, H / 2];
    }
    function altBeamCurve(i, k) {
      var tx = beamTargets[i].x, ty = beamTargets[i].y;
      var org = altBeamOrigin(), ox = org[0], oy = org[1];
      var sxp, syp, mx, my, u = 1 - k;
      if (singleBeam) {
        var launch = [[-1, -0.27], [1, -0.27], [-1.12, 0], [1.12, 0], [-0.9, 0.27], [0.9, 0.27]];
        var li = launch[i % launch.length];
        var spX = Math.min(W * 0.10, poolRx * 0.95);
        var spY = H * 0.22;
        sxp = ox + li[0] * spX;
        syp = oy + li[1] * spY;
        var side = li[0] < 0 ? -1 : 1;
        mx = ox + side * W * (narrow ? 0.27 : 0.045 + 0.20) ;
        my = oy + (ty - oy) * 0.16 - H * 0.075;
      } else {
        var offX = (i - (beamCount - 1) / 2) * (narrow ? 18 : 28);
        sxp = ox + offX; syp = oy;
        mx = ox + (tx - ox) * 0.34 + offX * 0.7;
        my = Math.min(oy, ty) - H * 0.14;
      }
      return {
        x: u * u * sxp + 2 * u * k * mx + k * k * tx,
        y: u * u * syp + 2 * u * k * my + k * k * ty
      };
    }

    function altBeamStyle() {
      switch (fxMode) {
        case 1: return { outer: [180, 214, 255], mid: [240, 248, 255], core: [255, 252, 240], w: [30, 12, 4.2], a: 0.28, hit: [224, 240, 255] };
        case 2: return { outer: [86, 140, 255], mid: [190, 222, 255], core: [255, 255, 252], w: [34, 13, 4.6], a: 0.30, hit: [170, 206, 255] };
        case 3: return { outer: [90, 220, 156], mid: [255, 224, 150], core: [255, 252, 236], w: [36, 14, 4.8], a: 0.30, hit: [255, 230, 160] };
        case 4: return { outer: [24, 16, 8], mid: [244, 198, 116], core: [255, 248, 226], w: [42, 17, 4.4], a: 0.30, hit: [255, 226, 166], ink: true };
        case 5: return { outer: [255, 100, 64], mid: [255, 192, 120], core: [255, 248, 232], w: [36, 13, 4.6], a: 0.30, hit: [255, 186, 124] };
        case 6: return { outer: [255, 126, 42], mid: [255, 206, 112], core: [255, 252, 240], w: [38, 14, 5.0], a: 0.30, hit: [255, 206, 128] };
        default: return { outer: [240, 206, 120], mid: [255, 232, 168], core: [255, 253, 240], w: [28, 10, 3.8], a: 0.26, hit: [255, 230, 168], sand: true };
      }
    }

    function traceBeamCurve(i, k0, k1, steps) {
      ctx.beginPath();
      for (var s = 0; s <= steps; s++) {
        var kk = k0 + (k1 - k0) * s / steps;
        var pt = beamCurve(i, kk);
        if (s === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      }
    }

    /* 落点光束：按特效换材质（剑芒/星辉/龙息/墨迹/赤焰/熔金/金砂） */
    function drawAltBeams(el) {
      if (el < T_BEAM) return;
      var st = altBeamStyle();
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';

      var wSc = narrow ? 0.62 : 1;

      /* 落点冲击环与爆闪；命中后留下锁榜光环 */
      for (var h = 0; h < beamCount; h++) {
        var hitAt = beamHits[h];
        if (el < hitAt) continue;
        var tg = beamTargets[h];
        var hc = st.hit;
        var ha = (el - hitAt) / 560;
        if (ha < 1) {
          var easeH = 1 - Math.pow(1 - ha, 2.4);
          var rr = (narrow ? 14 : 26) + easeH * (narrow ? 74 : 146);
          var coreFade = ha < 0.32 ? 1 : Math.max(0, 1 - (ha - 0.32) / 0.42);
          ctx.globalCompositeOperation = 'lighter';
          /* 粗主环 + 细内环 */
          altRing(tg.x, tg.y, rr, rr * 0.72, hc, (1 - ha) * 0.95, (narrow ? 4.2 : 6.5) * (1 - ha) + 1.2);
          ctx.save();
          ctx.strokeStyle = altRgb(st.core, (1 - ha) * 0.75);
          ctx.lineWidth = (narrow ? 1.4 : 2.0);
          ctx.beginPath(); ctx.ellipse(tg.x, tg.y, rr * 0.92, rr * 0.66, 0, 0, 6.2832); ctx.stroke();
          ctx.restore();
          altRing(tg.x, tg.y, rr * 0.52, rr * 0.38, st.mid, (1 - ha) * 0.62, 2.2);
          altGlow(tg.x, tg.y, (narrow ? 115 : 190) * (0.55 + 0.6 * easeH), hc, coreFade * coreFade * 0.82);
          /* 16 道放射刺，长短相间 */
          ctx.strokeStyle = altRgb(st.core, (1 - ha) * 0.82);
          ctx.lineCap = 'round';
          for (var ri = 0; ri < 16; ri++) {
            var ra = ri * Math.PI / 8 + h * 0.4;
            var longRay = ri % 2 === 0;
            var r0 = rr * (longRay ? 0.52 : 0.78);
            var r1 = rr * (longRay ? 1.32 : 1.08) + (longRay ? 12 : 4);
            ctx.lineWidth = (longRay ? 2.6 : 1.5) * (1 - ha * 0.4);
            ctx.beginPath();
            ctx.moveTo(tg.x + Math.cos(ra) * r0, tg.y + Math.sin(ra) * r0 * 0.8);
            ctx.lineTo(tg.x + Math.cos(ra) * r1, tg.y + Math.sin(ra) * r1 * 0.8);
            ctx.stroke();
          }
          /* 飞散火花 */
          for (var sp2 = 0; sp2 < 10; sp2++) {
            var sa2 = sp2 / 10 * 6.2832 + h * 0.7 + 0.3;
            var sd2 = rr * (0.75 + 0.45 * hashF(sp2 * 3.7 + h * 2.1)) * easeH;
            var ss2 = (2.0 + hashF(sp2 * 5.1 + h) * 2.6) * (1 - ha * 0.5);
            ctx.fillStyle = altRgb(sp2 % 2 ? hc : st.core, (1 - ha) * 0.9);
            ctx.fillRect(tg.x + Math.cos(sa2) * sd2 - ss2 / 2, tg.y + Math.sin(sa2) * sd2 * 0.82 - ss2 / 2, ss2, ss2);
          }
        }
        /* 锁榜光环：命中后在名字落点周围常亮到结束 */
        var lockIn = meltClamp((el - hitAt - 120) / 220);
        if (lockIn > 0.01) {
          var lockR = narrow ? 58 : 96;
          var lp = 0.72 + 0.28 * Math.sin(el / 85 + h);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = altRgb(hc, 0.46 * lockIn * lp);
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.ellipse(tg.x, tg.y, lockR, lockR * 0.66, 0, 0, 6.2832); ctx.stroke();
          ctx.strokeStyle = altRgb(st.mid, 0.28 * lockIn * lp);
          ctx.lineWidth = 3.6;
          ctx.beginPath(); ctx.ellipse(tg.x, tg.y, lockR * 1.06, lockR * 0.70, 0, 0, 6.2832); ctx.stroke();
          /* 左右小星点 */
          ctx.fillStyle = altRgb(st.core, 0.75 * lockIn);
          ctx.fillRect(tg.x - lockR - 4, tg.y - 1.5, 3.4, 3.4);
          ctx.fillRect(tg.x + lockR + 1, tg.y - 1.5, 3.4, 3.4);
          ctx.restore();
        }
      }

      for (var i = 0; i < beamCount; i++) {
        var startAt = beamStarts[i], hitAt2 = beamHits[i];
        var raw = (el - startAt) / BEAM_DUR;
        if (raw < 0) continue;
        var k = Math.pow(meltClamp(raw), 1.24);
        var fadeOut = raw >= 1 ? 1 - meltClamp((el - hitAt2) / 240) : 1;
        if (fadeOut <= 0.01) continue;
        var head = beamCurve(i, k);
        var tailK = Math.max(0, k - 0.56);
        ctx.globalCompositeOperation = 'lighter';
        if (st.ink) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = 'rgba(9,6,3,' + (0.72 * fadeOut).toFixed(3) + ')';
          ctx.lineWidth = st.w[0] * wSc;
          traceBeamCurve(i, tailK, k, 22); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter';
        }
        ctx.strokeStyle = altRgb(st.outer, 0.11 * fadeOut);
        ctx.lineWidth = st.w[0] * 1.85 * wSc;
        traceBeamCurve(i, tailK, k, 22); ctx.stroke();
        ctx.strokeStyle = altRgb(st.outer, st.a * fadeOut);
        ctx.lineWidth = st.w[0] * wSc;
        traceBeamCurve(i, tailK, k, 22); ctx.stroke();
        ctx.strokeStyle = altRgb(st.mid, (st.ink ? 0.88 : 0.84) * fadeOut);
        ctx.lineWidth = st.w[1] * wSc;
        traceBeamCurve(i, tailK, Math.min(1, k + 0.012), 22); ctx.stroke();
        ctx.strokeStyle = altRgb(st.core, 0.98 * fadeOut);
        ctx.lineWidth = st.w[2] * wSc;
        traceBeamCurve(i, tailK + (k - tailK) * 0.12, Math.min(1, k + 0.012), 20); ctx.stroke();

        /* 1 剑：两条细剑刃伴随 */
        if (fxMode === 1) {
          ctx.strokeStyle = altRgb(st.core, 0.55 * fadeOut);
          ctx.lineWidth = 1.1;
          for (var side = -1; side <= 1; side += 2) {
            ctx.beginPath();
            for (var s = 0; s <= 18; s++) {
              var kk = tailK + (k - tailK) * s / 18;
              var pt = beamCurve(i, kk);
              var npt = beamCurve(i, Math.min(1, kk + 0.01));
              var ang = Math.atan2(npt.y - pt.y, npt.x - pt.x) + Math.PI / 2;
              var off = side * (1 - s / 18) * 7;
              var xx = pt.x + Math.cos(ang) * off, yy = pt.y + Math.sin(ang) * off;
              if (s === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
            }
            ctx.stroke();
          }
        }
        /* 7 沙：虚线金沙流 */
        if (st.sand) {
          ctx.strokeStyle = altRgb(st.core, 0.58 * fadeOut);
          ctx.lineWidth = 2.2;
          ctx.setLineDash([2, 11]);
          ctx.lineDashOffset = -el * 0.09;
          traceBeamCurve(i, tailK, k, 20); ctx.stroke();
          ctx.setLineDash([]);
        }
        /* 4 墨：笔锋飞白 */
        if (fxMode === 4) {
          ctx.strokeStyle = altRgb(st.core, 0.30 * fadeOut);
          ctx.lineWidth = 1.4;
          ctx.setLineDash([14, 10, 4, 14]);
          ctx.lineDashOffset = -el * 0.12;
          traceBeamCurve(i, tailK + 0.08, k, 18); ctx.stroke();
          ctx.setLineDash([]);
        }

        /* 发射点闪光 */
        if (raw < 0.45) {
          var sp = beamCurve(i, 0.015);
          altGlow(sp.x, sp.y, 34 * (1 - raw / 0.45) + 10, st.mid, 0.55 * (1 - raw / 0.45) * fadeOut);
        }
        if (raw <= 1) {
          /* 飞行光点与头部光晕 */
          var hs = (fxMode === 1 ? 66 : 80) * (narrow ? 0.72 : 1);
          altGlow(head.x, head.y, hs * 1.7, st.mid, 0.85 * fadeOut);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.96 * fadeOut;
          ctx.drawImage(fxMode === 1 ? brushSprite : (fxMode === 2 ? sprites[0] : sprites[2]), head.x - hs / 2, head.y - hs / 2, hs, hs);
          ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(255,253,244,0.98)';
          ctx.beginPath(); ctx.arc(head.x, head.y, narrow ? 3.2 : 4.6, 0, 6.2832); ctx.fill();
          /* 拖尾粒子：按模式散落不同颗粒 */
          if (fxMode === 6) {
            for (var d = 0; d < 3; d++) {
              var dp = beamCurve(i, Math.max(tailK, k - 0.12 - d * 0.07));
              ctx.fillStyle = 'rgba(255,190,90,0.85)';
              ctx.beginPath(); ctx.arc(dp.x + (d - 1) * 5, dp.y + 8 + d * 7, 2.2, 0, 6.2832); ctx.fill();
            }
          } else if (fxMode === 2) {
            for (var d2 = 0; d2 < 4; d2++) {
              var dp2 = beamCurve(i, Math.max(tailK, k - 0.1 - d2 * 0.09));
              ctx.fillStyle = 'rgba(210,232,255,0.85)';
              ctx.fillRect(dp2.x + Math.sin(el / 120 + d2) * 6, dp2.y + Math.cos(el / 140 + d2) * 6, 2.2, 2.2);
            }
          }
        }
      }
      ctx.restore();
    }

/* 高潮段全屏飘尘：让画面不再只有单一主体 */
    function drawAltAirDust(el) {
      if (fxMode === 2 || fxMode === 5) return;
      var cols = FX_RGB[fxMode] || FX_RGB[1];
      var rise = el / 1000;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 38; i++) {
        var sd = hashF(i * 4.3 + 1.7), sp = hashF(i * 7.1 + 2.3);
        var x = (hashF(i * 2.9 + 5.1) * W + Math.sin(el / 1400 + i * 1.3) * 32 + W) % W;
        var y = H + 24 - ((rise * (16 + sp * 44) + sd * (H + 80)) % (H + 70));
        var a = (0.16 + 0.34 * sp) * (0.55 + 0.45 * Math.sin(el / 520 + i * 1.7));
        var sz = 1.2 + sp * 2.4;
        if (fxMode === 1) {
          ctx.strokeStyle = altRgb(i % 3 === 0 ? [255, 236, 190] : cols[i % 3], a * 0.9);
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (hashF(i * 3.3) - 0.5) * 9, y + 12 + sp * 16); ctx.stroke();
        } else if (fxMode === 7) {
          ctx.fillStyle = altRgb(cols[i % 3], a);
          ctx.fillRect(x, y, sz * 1.5, sz * 0.95);
        } else if (fxMode === 4) {
          ctx.fillStyle = altRgb(i % 5 === 0 ? [255, 244, 214] : cols[i % 3], a);
          ctx.beginPath(); ctx.arc(x, y, sz * 0.9, 0, 6.2832); ctx.fill();
        } else {
          ctx.fillStyle = altRgb(cols[i % 3], a);
          ctx.beginPath(); ctx.arc(x, y, sz * 0.95, 0, 6.2832); ctx.fill();
        }
      }
      ctx.restore();
    }

/* =====================================================================
   多特效舞台（1–7）：6 秒后的收束、高潮主视觉与落点光束
   ===================================================================== */
    function drawAltClimax(el) {
      if (el < T_FIRST) return;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      drawAltAirDust(el);
      var form = meltEaseOut(meltClamp((el - T_FIRST) / Math.max(1, T_HUSH - T_FIRST)));
      var act = meltEaseIO(meltClamp((el - T_RIFT) / Math.max(1, T_OPEN - T_RIFT)));
      var jx = W / 2, jy = H * 0.49;

      if (fxMode === 1) {
        /* ---------------- 1. 万剑归宗 ---------------- */
        var swLen = Math.min(H * 0.62, W * (narrow ? 0.66 : 0.46), 560);
        var hoverY = H * 0.265;
        var slamY = H * 0.80 - swLen * 0.5;
        /* 巨剑悬空时，外圈剑阵仍在缓缓旋转 */
        if (el < T_RIFT) {
          var gr1 = meltClamp((el - T_FIRST) / 420);
          var gspin = el * 0.00085;
          var grad = Math.min(W * 0.28, poolRx * 1.22);
          for (var gi = 0; gi < 12; gi++) {
            var ga1 = gspin + gi * Math.PI / 6;
            var gx1 = jx + Math.cos(ga1) * grad;
            var gy1 = poolCy + Math.sin(ga1) * grad * poolSquash;
            drawSwordGlyph(gx1, gy1, ga1 + Math.PI / 2, 26 + (gi % 2) * 8, (0.12 + 0.16 * gr1) * (gi % 2 ? 0.75 : 1), gi % 3 === 0 ? [255, 234, 190] : [214, 234, 255]);
          }
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(214,234,255,1)';
          ctx.globalAlpha = 0.10 + 0.14 * gr1;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 16]);
          ctx.lineDashOffset = -el * 0.03;
          ctx.beginPath(); ctx.ellipse(jx, poolCy, grad, grad * poolSquash, 0, 0, 6.2832); ctx.stroke();
          ctx.restore();
        }
        if (el < T_HUSH + 180) {
          /* 万剑归流：从四周收向中央 */
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          var flowA = 1 - meltClamp((el - T_HUSH) / 180);
          for (var fi = 0; fi < 34; fi++) {
            var fs = hashF(fi * 3.17 + 1.2);
            var fa = fs * 6.2832 + el * 0.0008 * (fi % 2 ? 1 : -1);
            var fp = ((el / 520) + fs * 1.4) % 1;
            var fr0 = Math.max(W, H) * 0.56 * (1 - fp * 0.83);
            var fr1 = fr0 + minDim * 0.16 * (0.5 + fp);
            var fca = Math.cos(fa), fsa = Math.sin(fa) * poolSquash;
            var faa = 0.34 * flowA * Math.sin(Math.PI * fp);
            ctx.strokeStyle = fi % 3 === 0 ? 'rgba(255,232,180,1)' : 'rgba(214,234,255,1)';
            ctx.globalAlpha = faa;
            ctx.lineWidth = 1.2 + (fi % 3) * 0.5;
            ctx.beginPath();
            ctx.moveTo(poolCx + fca * fr1, poolCy + fsa * fr1);
            ctx.lineTo(poolCx + fca * fr0, poolCy + fsa * fr0);
            ctx.stroke();
          }
          ctx.restore();
        }
        if (el < T_BEAM + 320) {
          var plunge = meltEaseIO(meltClamp((el - T_RIFT) / Math.max(1, T_OPEN - T_RIFT)));
          var swCy = hoverY + (slamY - hoverY) * Math.pow(plunge, 2.25);
          if (el > T_HUSH && el < T_RIFT) swCy += Math.sin(el / 28) * 1.6 * form;
          var swFade = el > T_OPEN ? 1 - meltClamp((el - T_OPEN - 60) / 360) : 1;
          var runes = meltClamp((el - T_HUSH) / Math.max(1, T_RIFT - T_HUSH)) * 0.82 + form * 0.18;
          /* 下落残影 */
          if (el >= T_RIFT && el < T_OPEN) {
            for (var gh = 2; gh >= 1; gh--) {
              var gp = meltEaseIO(meltClamp((el - gh * 26 - T_RIFT) / Math.max(1, T_OPEN - T_RIFT)));
              var gcy = hoverY + (slamY - hoverY) * Math.pow(Math.max(0, gp), 2.25);
              drawGreatSword(jx, gcy, swLen, 0.13 * swFade, runes * 0.5, el);
            }
          }
          drawGreatSword(jx, swCy, swLen, Math.min(1, form * 1.35) * swFade, runes, el);
          /* 6.43–6.9 剑身蓄势：环绕的小剑阵向内压 */
          if (el >= T_HUSH && el < T_RIFT) {
            var chg = meltClamp((el - T_HUSH) / Math.max(1, T_RIFT - T_HUSH));
            for (var qi = 0; qi < 8; qi++) {
              var qa = qi / 8 * 6.2832 + el * 0.002;
              var qr = swLen * (0.42 - 0.18 * chg);
              drawSwordGlyph(jx + Math.cos(qa) * qr * 0.55, swCy + Math.sin(qa) * qr * 0.34, qa + Math.PI / 2, 22 + 8 * chg, 0.35 + 0.4 * chg, [226, 240, 255]);
            }
          }
          /* 斩落冲击 */
          if (el >= T_OPEN) {
            var ia = (el - T_OPEN) / 620;
            if (ia < 1) {
              var ik = 1 - Math.pow(1 - ia, 2.4);
              var icx = jx, icy = H * 0.55;
              var rr1 = (narrow ? 40 : 64) + ik * Math.min(W, H) * (narrow ? 0.42 : 0.52);
              altRing(icx, icy, rr1, rr1 * 0.44, [226, 242, 255], (1 - ia) * 0.85, 3.2 * (1 - ia) + 0.7);
              altRing(icx, icy, rr1 * 0.72, rr1 * 0.32, [255, 228, 176], (1 - ia) * 0.6, 1.6);
              altGlow(icx, icy, minDim * (0.24 + 0.34 * ik), [238, 246, 255], (1 - ia) * (1 - ia) * 0.65);
              /* 一道横向剑斩光刃 */
              ctx.save(); ctx.globalCompositeOperation = 'lighter';
              var sy = icy + (Math.random() - 0.5) * 2;
              var slw = (narrow ? W * 0.44 : W * 0.40) * (0.35 + 0.65 * ik);
              var slg = ctx.createLinearGradient(icx - slw, sy, icx + slw, sy);
              slg.addColorStop(0, 'rgba(220,238,255,0)');
              slg.addColorStop(0.5, 'rgba(255,253,244,' + ((1 - ia) * 0.85).toFixed(3) + ')');
              slg.addColorStop(1, 'rgba(220,238,255,0)');
              ctx.fillStyle = slg;
              ctx.beginPath(); ctx.ellipse(icx, sy, slw, (1 - ia) * (narrow ? 6 : 10) + 1.5, 0, 0, 6.2832); ctx.fill();
              ctx.restore();
            }
          }
        }
        drawAltBeams(el);

      } else if (fxMode === 2) {
        /* ---------------- 2. 星陨归墟 ---------------- */
        var scx = W / 2, scy = H * 0.48;
        if (el < T_OPEN) {
          var comp2 = meltClamp((el - T_HUSH) / Math.max(1, T_RIFT - T_HUSH));
          var colK = meltClamp((el - (T_OPEN - 300)) / 300);
          var R2 = poolRx * (0.56 + 0.12 * form + 0.11 * comp2) * (1 - 0.94 * Math.pow(colK, 1.55));
          drawStarInflow(el, 0.26 + 0.55 * comp2 + 0.25 * colK, scx, scy, poolRx * (2.25 - 0.55 * comp2));
          drawEclipse(scx, scy, Math.max(2, R2), 1, 0.55 + 0.45 * comp2, el, comp2, colK);
          /* 坍缩内吸的金蓝丝线与水平透镜光 */
          if (comp2 > 0.15) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            for (var sj = 0; sj < 16; sj++) {
              var sjs = hashF(sj * 2.7 + 4.1);
              var sja = sjs * 6.2832 + el * 0.0012;
              var sjp = ((el / 620) + sjs * 2) % 1;
              var sjr = poolRx * 1.75 * (1 - sjp * 0.86);
              ctx.strokeStyle = sj % 2 ? 'rgba(130,176,255,1)' : 'rgba(255,226,176,1)';
              ctx.globalAlpha = (1 - sjp) * 0.36 * (0.4 + comp2);
              ctx.lineWidth = 1.3;
              ctx.beginPath();
              ctx.moveTo(scx + Math.cos(sja) * sjr * 1.1, scy + Math.sin(sja) * sjr * 0.8);
              ctx.lineTo(scx + Math.cos(sja + 0.16) * sjr * 0.85, scy + Math.sin(sja + 0.16) * sjr * 0.62);
              ctx.stroke();
            }
            ctx.restore();
          }
          if (colK > 0.5) {
            var lk = (colK - 0.5) / 0.5;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            var lw2 = W * 0.46 * lk;
            var lg = ctx.createLinearGradient(scx - lw2, scy, scx + lw2, scy);
            lg.addColorStop(0, 'rgba(120,170,255,0)');
            lg.addColorStop(0.48, 'rgba(210,232,255,' + (0.65 * lk).toFixed(3) + ')');
            lg.addColorStop(0.5, 'rgba(255,255,252,' + (0.95 * lk).toFixed(3) + ')');
            lg.addColorStop(0.52, 'rgba(210,232,255,' + (0.65 * lk).toFixed(3) + ')');
            lg.addColorStop(1, 'rgba(120,170,255,0)');
            ctx.fillStyle = lg;
            ctx.beginPath(); ctx.ellipse(scx, scy, lw2, (2 + 7 * lk) * (narrow ? 0.8 : 1), 0, 0, 6.2832); ctx.fill();
            ctx.restore();
          }
        } else {
          drawSupernova(scx, scy, (el - T_OPEN) / 1000, el);
        }
        drawAltBeams(el);

      } else if (fxMode === 3) {
        /* ---------------- 3. 金龙盘珠 ---------------- */
        var dcx = W / 2, dcy = poolCy;
        if (el < T_HUSH + 50) {
          var tightA = meltClamp((el - T_FIRST) / Math.max(1, T_HUSH - T_FIRST));
          drawDragonCoil(dcx, dcy, poolRx * (1 - 0.15 * tightA), el, 1, 1, true);
          drawPearl(dcx, dcy, poolRx * (0.25 + 0.11 * tightA), 1, el);
        } else {
          var rise3 = meltEaseOut(meltClamp((el - T_HUSH) / Math.max(1, T_RIFT - T_HUSH)));
          var lunge3 = meltEaseIO(meltClamp((el - T_RIFT) / Math.max(1, T_OPEN - T_RIFT)));
          var fade3 = el > T_OPEN + 100 ? 1 - meltClamp((el - T_OPEN - 100) / 440) : 1;
          if (fade3 > 0.01) {
            var headSize = Math.min(minDim * 0.27, 200) * (0.76 + 0.24 * rise3) * (1 + 0.04 * lunge3);
            var hx = dcx + Math.sin(el / 320) * 6;
            var hy = H * 0.285 - (1 - rise3) * H * 0.16 + lunge3 * H * 0.075;
            drawDragonUpright(el, hx, hy, headSize, rise3, lunge3, fade3);
            /* 龙首蓄珠：光珠在口前膨胀，怒吼声波环扩散 */
            var mouthY = hy + headSize * 0.64;
            if (el >= T_RIFT) {
              for (var rr3 = 0; rr3 < 3; rr3++) {
                var rage = (el - (T_RIFT + rr3 * 125)) / 680;
                if (rage > 0 && rage < 1) {
                  var rrr = headSize * 0.55 + rage * W * (narrow ? 0.30 : 0.34);
                  altRing(hx, mouthY, rrr, rrr * 0.64, [255, 228, 162], (1 - rage) * 0.58, 2.8 * (1 - rage) + 0.6);
                  altRing(hx, mouthY, rrr * 0.72, rrr * 0.46, [120, 234, 176], (1 - rage) * 0.34, 1.4);
                }
              }
            }
            var pearlR = headSize * (0.10 + 0.24 * meltClamp((el - T_RIFT) / Math.max(1, T_OPEN - T_RIFT)));
            drawPearl(hx, mouthY, pearlR, fade3, el);
            if (el >= T_OPEN) {
              var bage = meltClamp((el - T_OPEN) / 520);
              altGlow(hx, mouthY, headSize * (1.1 + bage * 1.5), [255, 232, 170], (1 - bage) * (1 - bage) * 0.8);
              var brr = headSize * 0.7 + bage * W * 0.36;
              altRing(hx, mouthY, brr, brr * 0.75, [255, 236, 186], (1 - bage) * 0.7, 2.2 * (1 - bage) + 0.6);
            }
          }
        }
        drawAltBeams(el);

      } else if (fxMode === 4) {
        /* ---------------- 4. 墨染金榜 ---------------- */
        var brLen = Math.min(H * 0.58, 510) * (narrow ? 0.82 : 1);
        if (el < T_RIFT) {
          var startY = -H * 0.28, midY = H * 0.46;
          var tipY4 = startY + (midY - startY) * form;
          var chg4 = meltClamp((el - T_HUSH) / Math.max(1, T_RIFT - T_HUSH));
          drawInkVortex(jx, tipY4, 0.25 + 0.75 * chg4, el);
          drawCalligraphyBrush(jx + Math.sin(el / 520) * 2 * chg4, tipY4 + Math.sin(el / 95) * 1.6 * chg4, brLen, -0.02 * Math.sin(el / 400), 1, 0.5 + 0.5 * chg4, el);
          /* 笔尖悬墨 */
          var dropY = tipY4 + 14 + chg4 * 14;
          altGlow(jx + 2, dropY, 22 + chg4 * 20, [255, 218, 146], 0.55 + 0.35 * chg4);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255,236,190,0.9)';
          ctx.beginPath(); ctx.arc(jx + 2, dropY, 3 + chg4 * 3.5, 0, 6.2832); ctx.fill();
          ctx.restore();
        } else {
          var act4 = meltEaseIO(meltClamp((el - T_RIFT) / Math.max(1, T_OPEN - T_RIFT)));
          var fade4 = el > T_BEAM ? 1 - meltClamp((el - T_BEAM - 40) / 400) : 1;
          if (fade4 > 0.01) {
            drawInkStroke(act4, fade4, el);
            var tip4 = inkStrokeTip(act4);
            var lift4 = el > T_OPEN ? meltEaseOut(meltClamp((el - T_OPEN) / 260)) : 0;
            var bA = el > T_OPEN ? 1 - meltClamp((el - T_OPEN - 60) / 300) : 1;
            if (bA > 0.01) drawCalligraphyBrush(tip4.x, tip4.y - lift4 * H * 0.15, brLen, tip4.ang, bA, 0.85, el);
          }
          if (el >= T_OPEN && el < T_OPEN + 760) drawInkSplash((el - T_OPEN) / 760);
        }
        drawAltBeams(el);

      } else if (fxMode === 5) {
        /* ---------------- 5. 战鼓催榜 ---------------- */
        var R5 = Math.min(minDim * 0.30, W * 0.33, 250) * 0.90;
        var rise5 = meltEaseOut(meltClamp((el - T_FIRST) / Math.max(1, T_HUSH - T_FIRST)));
        var beats5 = [T_RIFT + 30, T_RIFT + 140, T_RIFT + 235, T_RIFT + 330];
        var localPulse = 0;
        for (var b5 = 0; b5 < beats5.length; b5++) {
          var kk5 = el - beats5[b5];
          if (kk5 >= 0) localPulse += Math.exp(-kk5 / 95);
          if (kk5 >= 0 && kk5 < 640) {
            var age5 = kk5 / 640;
            var rr5 = R5 * (1.02 + age5 * 2.8);
            altRing(jx, jy, rr5, rr5 * 0.90, [255, 178, 112], (1 - age5) * 0.55, 3.0 * (1 - age5) + 0.6);
            altRing(jx, jy, rr5 * 0.76, rr5 * 0.70, [255, 214, 160], (1 - age5) * 0.28, 1.3);
          }
        }
        if (el < T_OPEN) {
          var drift5 = Math.sin(el / 22) * (el > T_HUSH ? 2.2 : 0.6);
          drawWarDrum(jx + drift5, jy, R5 * (0.86 + 0.14 * rise5), meltClamp((el - T_FIRST) / 260), localPulse + pullGlow * 0.7, meltClamp((el - T_FIRST) / Math.max(1, T_OPEN - T_FIRST)), el);
          drawAltEmbers(el, 0.45);
        } else {
          var age5b = (el - T_OPEN) / 1000;
          drawWarDrumBroken(el, jx, jy, R5, age5b);
          var bf5 = 1 - meltClamp(age5b / 0.75);
          if (bf5 > 0) {
            altGlow(jx, jy, R5 * (1.35 + age5b * 1.8), [255, 222, 164], bf5 * 0.8);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = 'rgba(255,234,196,' + (bf5 * 0.7).toFixed(3) + ')';
            ctx.lineWidth = 2.2;
            for (var br5 = 0; br5 < 18; br5++) {
              var ba5 = br5 / 18 * 6.2832 + 0.2;
              var r0 = R5 * (0.55 + age5b * 0.7), r1 = R5 * (1.15 + age5b * 2.3) * (0.8 + 0.25 * (br5 % 3));
              ctx.beginPath(); ctx.moveTo(jx + Math.cos(ba5) * r0, jy + Math.sin(ba5) * r0 * 0.9);
              ctx.lineTo(jx + Math.cos(ba5) * r1, jy + Math.sin(ba5) * r1 * 0.9); ctx.stroke();
            }
            ctx.restore();
          }
        }
        drawAltBeams(el);

      } else if (fxMode === 6) {
        /* ---------------- 6. 洪炉铸榜 ---------------- */
        var R6 = Math.min(poolRx * 0.96, minDim * 0.25, 200);
        var tiltK6 = meltEaseIO(meltClamp((el - T_RIFT) / Math.max(1, T_OPEN - T_RIFT)));
        var tilt6 = -0.58 * tiltK6;
        var heat6 = 0.34 + 0.42 * form + 0.22 * meltClamp((el - T_HUSH) / Math.max(1, T_RIFT - T_HUSH));
        if (el >= T_HUSH) heat6 += 0.08 * Math.sin(el / 52) + 0.10 * Math.max(0, Math.sin(el / 120));
        if (heat6 > 1.22) heat6 = 1.22;
        var cx6 = W / 2 + R6 * 0.42 * tiltK6;
        var mouthY6 = H * 0.435;
        var pour6 = meltClamp((el - T_RIFT - 120) / Math.max(1, T_OPEN - T_RIFT - 120));
        var fade6 = el > T_BEAM ? 1 - meltClamp((el - T_BEAM - 80) / 460) : 1;
        if (fade6 > 0.01) {
          drawFurnace(cx6, mouthY6, R6, fade6, heat6, tilt6, el, 0);
          if (pour6 > 0.01) {
            var lx6 = -R6 * 0.72, ly6 = R6 * 0.02;
            var cs6 = Math.cos(tilt6), sn6 = Math.sin(tilt6);
            var sx6 = cx6 + lx6 * cs6 - ly6 * sn6;
            var sy6 = mouthY6 + lx6 * sn6 + ly6 * cs6;
            var py6 = H * (narrow ? 0.67 : 0.715);
            drawMoltenStream(sx6, sy6, W / 2, py6, R6 * (narrow ? 0.17 : 0.21), pour6, fade6, el);
            var poolR6 = R6 * (0.34 + 0.58 * pour6);
            altGlow(W / 2, py6, poolR6 * 2.3, [255, 168, 66], 0.50 * pour6 * fade6);
            ctx.save(); ctx.globalAlpha = pour6 * fade6;
            ctx.fillStyle = 'rgba(255,192,92,0.82)';
            ctx.beginPath(); ctx.ellipse(W / 2, py6, poolR6, poolR6 * 0.24, 0, 0, 6.2832); ctx.fill();
            ctx.fillStyle = 'rgba(255,248,226,0.85)';
            ctx.beginPath(); ctx.ellipse(W / 2, py6, poolR6 * 0.46, poolR6 * 0.10, 0, 0, 6.2832); ctx.fill();
            ctx.restore();
          }
        }
        if (el >= T_OPEN && el < T_OPEN + 720) {
          var age6 = (el - T_OPEN) / 720;
          var py6b = H * (narrow ? 0.67 : 0.715);
          altRing(W / 2, py6b, R6 * (0.5 + age6 * 2.1), R6 * (0.16 + age6 * 0.72), [255, 206, 128], (1 - age6) * 0.75, 2.6 * (1 - age6) + 0.6);
          altGlow(W / 2, py6b, R6 * (0.8 + age6 * 1.6), [255, 236, 190], (1 - age6) * (1 - age6) * 0.8);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (var dd6 = 0; dd6 < 14; dd6++) {
            var da6 = -Math.PI + dd6 / 13 * Math.PI + (hashF(dd6 + 2) - 0.5) * 0.3;
            var dv6 = R6 * (1.4 + hashF(dd6 * 3.1) * 1.2) * meltEaseOut(age6);
            var ddx6 = Math.cos(da6) * dv6, ddy6 = Math.sin(da6) * dv6 * 0.72;
            ctx.fillStyle = 'rgba(255,220,150,' + ((1 - age6) * 0.85).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(W / 2 + ddx6, py6b + ddy6 - age6 * 40, 2.4 + hashF(dd6) * 2.4, 0, 6.2832); ctx.fill();
          }
          ctx.restore();
        }
        drawAltBeams(el);

      } else if (fxMode === 7) {
        /* ---------------- 7. 天机沙漏 ---------------- */
        var hh7 = Math.min(H * 0.80, 720) * (0.90 + 0.10 * meltEaseOut(meltClamp((el - T_FIRST) / 300)));
        var ww7 = poolRx * (0.86 + 0.05 * Math.sin(el / 600));
        var drain7, rot7;
        if (el < T_HUSH) {
          drain7 = 0.55 + 0.35 * meltEaseOut(meltClamp((el - T_FIRST) / Math.max(1, T_HUSH - T_FIRST)));
          rot7 = 0;
        } else if (el < T_RIFT) {
          drain7 = 0.90;
          rot7 = Math.PI * meltEaseIO(meltClamp((el - T_HUSH) / Math.max(1, T_RIFT - T_HUSH)));
        } else if (el < T_OPEN) {
          drain7 = 0.90 - 0.87 * meltEaseIO(meltClamp((el - T_RIFT - 40) / Math.max(1, T_OPEN - T_RIFT - 40)));
          rot7 = Math.PI;
        } else {
          drain7 = 0.03; rot7 = Math.PI;
        }
        if (el < T_OPEN) {
          var shake7 = 0;
          if (el >= T_RIFT) {
            var tailK7 = meltClamp((el - T_RIFT - 40) / Math.max(1, T_OPEN - T_RIFT - 40));
            shake7 = Math.sin(el / 20) * 2.4 * (1 - tailK7);
          }
          drawHourglass(jx + shake7, poolCy, hh7, ww7, 1, drain7, rot7, 0, el, false);
          if (el >= T_RIFT + 30) drawLastGrains(el, jx, poolCy, hh7, ww7, 1 - meltClamp((el - (T_OPEN - 80)) / 200));
          if (el > T_OPEN - 220) drawHourglassCracks(jx, poolCy, hh7, ww7, (el - (T_OPEN - 220)) / 220);
        } else {
          drawHourglassShatter(el, jx, poolCy, hh7, ww7, (el - T_OPEN) / 1000);
        }
        drawAltBeams(el);
      }
      ctx.restore();
    }

    /* ================= 1. 万剑归宗：小剑、巨剑 ================= */
    function drawSwordGlyph(x, y, ang, len, alpha, col) {
      if (alpha <= 0.008 || len < 2) return;
      var c = col || [238, 246, 255];
      ctx.save();
      ctx.translate(x, y); ctx.rotate(ang);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = altRgb(c, alpha);
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(len * 0.115, -len * 0.68);
      ctx.lineTo(len * 0.10, len * 0.36);
      ctx.lineTo(-len * 0.10, len * 0.36);
      ctx.lineTo(-len * 0.115, -len * 0.68);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-len * 0.32, len * 0.36, len * 0.64, len * 0.065);
      ctx.fillRect(-len * 0.045, len * 0.42, len * 0.09, len * 0.27);
      ctx.beginPath(); ctx.arc(0, len * 0.77, len * 0.07, 0, 6.2832); ctx.fill();
      ctx.restore();
    }

    function drawGreatSword(cx, cy, len, alpha, runes, el) {
      if (alpha <= 0.008 || len <= 10) return;
      ctx.save();
      ctx.translate(cx, cy);
      var bw = len * 0.078;
      var pomY = -len * 0.46;
      var gripTop = -len * 0.41, gripBot = -len * 0.15;
      var guardY = -len * 0.145;
      var tipY = len * 0.50;
      /* 外发光：沿剑形描边 + 柔和光晕，不再用矩形光块 */
      ctx.globalCompositeOperation = 'lighter';
      var ga = alpha * (0.30 + 0.48 * runes);
      var auraR = len * 0.52;
      var ag = ctx.createRadialGradient(0, len * 0.08, 0, 0, len * 0.08, auraR);
      ag.addColorStop(0, altRgb([220, 236, 255], ga * 0.52));
      ag.addColorStop(0.42, altRgb([176, 206, 255], ga * 0.24));
      ag.addColorStop(0.75, altRgb([110, 150, 230], ga * 0.08));
      ag.addColorStop(1, 'rgba(80,120,200,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.ellipse(0, len * 0.08, auraR, auraR * 1.15, 0, 0, 6.2832); ctx.fill();
      /* 剑刃 */
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = alpha;
      var bl = ctx.createLinearGradient(-bw, 0, bw, 0);
      bl.addColorStop(0, '#9fb6d2');
      bl.addColorStop(0.18, '#eef5ff');
      bl.addColorStop(0.42, '#fff8e8');
      bl.addColorStop(0.62, '#f0cf92');
      bl.addColorStop(0.84, '#fff8e6');
      bl.addColorStop(1, '#aebdd2');
      ctx.fillStyle = bl;
      ctx.beginPath();
      ctx.moveTo(-bw, guardY);
      ctx.lineTo(-bw * 0.90, tipY - len * 0.20);
      ctx.lineTo(0, tipY);
      ctx.lineTo(bw * 0.90, tipY - len * 0.20);
      ctx.lineTo(bw, guardY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = Math.max(1, len * 0.0035);
      ctx.beginPath();
      ctx.moveTo(-bw, guardY); ctx.lineTo(-bw * 0.90, tipY - len * 0.20); ctx.lineTo(0, tipY);
      ctx.lineTo(bw * 0.90, tipY - len * 0.20); ctx.lineTo(bw, guardY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,214,0.72)';
      ctx.lineWidth = Math.max(1.2, len * 0.007);
      ctx.beginPath(); ctx.moveTo(0, guardY + len * 0.015); ctx.lineTo(0, tipY - len * 0.055); ctx.stroke();
      /* 剑身金纹 */
      for (var r = 0; r < 4; r++) {
        var ry = guardY + (r + 0.5) * (tipY - guardY) * 0.20;
        var lit = meltClamp(runes * 4.2 - r);
        if (lit <= 0.02) continue;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,232,180,' + (alpha * (0.28 + 0.55 * lit)).toFixed(3) + ')';
        ctx.lineWidth = Math.max(1, len * 0.004);
        ctx.beginPath(); ctx.moveTo(-bw * 0.62, ry); ctx.lineTo(bw * 0.62, ry); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bw * 0.40, ry); ctx.lineTo(0, ry + len * 0.022); ctx.lineTo(-bw * 0.40, ry); ctx.stroke();
        ctx.restore();
      }
      /* 扫光 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var glintPos = guardY + ((el * 0.00055) % 1) * (tipY - guardY);
      var sg = ctx.createLinearGradient(0, glintPos - len * 0.06, 0, glintPos + len * 0.06);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,252,240,' + (0.5 * alpha).toFixed(3) + ')');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-bw, guardY);
      ctx.lineTo(-bw * 0.90, tipY - len * 0.20);
      ctx.lineTo(0, tipY);
      ctx.lineTo(bw * 0.90, tipY - len * 0.20);
      ctx.lineTo(bw, guardY);
      ctx.closePath();
      ctx.clip();
      ctx.fillRect(-bw * 0.9, glintPos - len * 0.06, bw * 1.8, len * 0.12);
      ctx.restore();
      /* 剑格 */
      ctx.globalAlpha = alpha;
      var gg = ctx.createLinearGradient(-len * 0.17, 0, len * 0.17, 0);
      gg.addColorStop(0, '#8f6a2f'); gg.addColorStop(0.3, '#f0cf8e'); gg.addColorStop(0.55, '#fff0c0'); gg.addColorStop(0.8, '#d6a95c'); gg.addColorStop(1, '#7c5a26');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.moveTo(-bw * 3.1, guardY + len * 0.022);
      ctx.quadraticCurveTo(-bw * 2.0, guardY - len * 0.028, -bw * 0.45, guardY - len * 0.012);
      ctx.lineTo(bw * 0.45, guardY - len * 0.012);
      ctx.quadraticCurveTo(bw * 2.0, guardY - len * 0.028, bw * 3.1, guardY + len * 0.022);
      ctx.quadraticCurveTo(bw * 1.6, guardY + len * 0.045, 0, guardY + len * 0.032);
      ctx.quadraticCurveTo(-bw * 1.6, guardY + len * 0.045, -bw * 3.1, guardY + len * 0.022);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,206,0.65)'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.fillStyle = '#ffd88a'; ctx.beginPath(); ctx.arc(0, guardY + len * 0.012, len * 0.017, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(-len * 0.004, guardY + len * 0.006, len * 0.006, 0, 6.2832); ctx.fill();
      /* 剑柄、剑首、剑穗 */
      ctx.fillStyle = '#24150b';
      ctx.fillRect(-bw * 0.34, gripTop, bw * 0.68, gripBot - gripTop);
      ctx.strokeStyle = 'rgba(214,168,92,0.62)'; ctx.lineWidth = Math.max(1.2, len * 0.005);
      for (var gb = 0; gb < 5; gb++) {
        var gy = gripTop + (gb + 0.5) * (gripBot - gripTop) / 5;
        ctx.beginPath(); ctx.moveTo(-bw * 0.34, gy - 2); ctx.lineTo(bw * 0.34, gy + 2); ctx.stroke();
      }
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(0, pomY, len * 0.028, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(214,160,84,0.8)'; ctx.lineWidth = Math.max(1.2, len * 0.005); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, pomY + len * 0.02);
      ctx.quadraticCurveTo(len * 0.035 + Math.sin(el / 260) * 8, pomY + len * 0.08, len * 0.018 + Math.sin(el / 200) * 10, pomY + len * 0.15);
      ctx.stroke();
      ctx.restore();
    }

    /* ================= 2. 星陨归墟：日食、星流、超新星 ================= */
    function drawEclipse(cx, cy, R, alpha, charge, el, pullK, shrink) {
      if (R < 0.5 || alpha <= 0.008) return;
      ctx.save();
      /* 外围引力光晕 */
      ctx.globalCompositeOperation = 'lighter';
      var gl = ctx.createRadialGradient(cx, cy, R * 0.82, cx, cy, R * 3.0);
      gl.addColorStop(0, altRgb([255, 222, 150], 0.50 * alpha));
      gl.addColorStop(0.28, altRgb([255, 168, 80], 0.20 * alpha));
      gl.addColorStop(0.6, altRgb([92, 134, 255], 0.09 * alpha));
      gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(cx, cy, R * 3.0, 0, 6.2832); ctx.fill();
      /* 吸积盘弧光 */
      for (var i = 0; i < 6; i++) {
        var rot = el * 0.00065 * (i % 2 ? -1 : 1) * (1 + i * 0.22) + i * 1.08;
        var rx = R * (1.32 + 0.13 * i);
        var ry = rx * (0.40 + 0.05 * (i % 3));
        ctx.strokeStyle = i % 2 ? 'rgba(255,220,150,1)' : 'rgba(168,204,255,1)';
        ctx.globalAlpha = alpha * (0.22 + 0.22 * charge) * (1 - 0.52 * shrink);
        ctx.lineWidth = (1.3 + i * 0.24) * (1 - 0.3 * shrink);
        ctx.lineCap = 'round';
        ellipseArcPath(cx, cy, rx, ry, rot, 0.2, 0.2 + (1.05 + 0.4 * Math.sin(el / 320 + i)) * Math.PI, 26);
        ctx.stroke();
      }
      /* 黑洞本体 */
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = alpha;
      var sg = ctx.createRadialGradient(cx - R * 0.15, cy - R * 0.15, R * 0.08, cx, cy, R);
      sg.addColorStop(0, 'rgba(4,5,13,0.99)');
      sg.addColorStop(0.80, 'rgba(2,3,9,0.995)');
      sg.addColorStop(1, 'rgba(14,16,30,0.98)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.fill();
      /* 炽亮金环与冷蓝月牙 */
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,228,170,1)';
      ctx.lineWidth = Math.max(1.5, R * 0.055) * (1 - 0.2 * shrink);
      ctx.globalAlpha = alpha * (0.62 + 0.32 * charge);
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.012, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,248,1)';
      ctx.lineWidth = Math.max(1, R * 0.026);
      ctx.globalAlpha = alpha * 0.86;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.012, -2.28, -0.52); ctx.stroke();
      ctx.strokeStyle = 'rgba(170,206,255,1)';
      ctx.lineWidth = Math.max(1, R * 0.022);
      ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.03, 0.55, 2.05); ctx.stroke();
      ctx.restore();
    }

    function drawStarInflow(el, strength, cx, cy, radius) {
      if (strength <= 0.02) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (var i = 0; i < 24; i++) {
        var seed = hashF(i * 7.31 + 1.7);
        var ang = seed * 6.2832 + el * 0.00055 * (i % 2 ? 1 : 0.7);
        var prog = ((el / 1150) * (0.55 + (i % 5) * 0.10) + seed) % 1;
        var r0 = radius * (1 - prog * 0.82);
        var r1 = r0 + radius * (0.15 + 0.08 * (i % 3));
        var a0 = ang, a1 = ang + 0.35 + (1 - r0 / radius) * 0.9;
        var x0 = cx + Math.cos(a0) * r1, y0 = cy + Math.sin(a0) * r1;
        var x1 = cx + Math.cos(a1) * r0, y1 = cy + Math.sin(a1) * r0 * 0.92;
        var mx = (x0 + x1) / 2 + Math.cos(a0 + 1.2) * r1 * 0.10;
        var my = (y0 + y1) / 2 + Math.sin(a0 + 1.2) * r1 * 0.08;
        ctx.strokeStyle = i % 2 ? 'rgba(150,194,255,1)' : 'rgba(255,226,170,1)';
        ctx.globalAlpha = strength * Math.sin(Math.PI * prog) * 0.48;
        ctx.lineWidth = 1.1 + (i % 3) * 0.45;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
        /* 沿流线飞行的光点 */
        if (i % 3 === 0) {
          ctx.fillStyle = 'rgba(230,242,255,0.9)';
          ctx.globalAlpha = strength * Math.sin(Math.PI * prog) * 0.9;
          ctx.beginPath(); ctx.arc(x1, y1, 1.6 + (i % 2), 0, 6.2832); ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawSupernova(cx, cy, age, el) {
      if (age < 0) return;
      var k = meltEaseOut(meltClamp(age / 0.38));
      var fade = 1 - meltClamp((age - 0.22) / 0.68);
      if (fade <= 0.01) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      /* 白蓝爆核 */
      var coreR = Math.max(4, Math.min(W, H) * 0.40 * k);
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
      g.addColorStop(0, 'rgba(255,255,252,' + (0.95 * fade).toFixed(3) + ')');
      g.addColorStop(0.16, 'rgba(206,228,255,' + (0.78 * fade).toFixed(3) + ')');
      g.addColorStop(0.48, 'rgba(84,132,255,' + (0.27 * fade * fade).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(20,40,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, 6.2832); ctx.fill();
      /* 冲击环 */
      var rings = [[0.0, 0.50, 3.4, [255, 236, 190]], [0.10, 0.44, 2.2, [180, 214, 255]], [0.22, 0.38, 1.4, [255, 222, 160]]];
      for (var r = 0; r < rings.length; r++) {
        var rAge = age - rings[r][0];
        if (rAge <= 0) continue;
        var rk = 1 - Math.pow(1 - meltClamp(rAge / 0.55), 2.6);
        var rr = Math.min(W, H) * 0.045 + rk * Math.max(W, H) * rings[r][1];
        var ra = (1 - meltClamp(rAge / 0.72)) * fade;
        altRing(cx, cy, rr, rr * 0.86, rings[r][3], ra * 0.72, rings[r][2] * (1 - rk * 0.5));
      }
      /* 放射星芒 */
      ctx.strokeStyle = 'rgba(226,240,255,1)';
      ctx.lineCap = 'round';
      for (var i = 0; i < 26; i++) {
        var a = i / 26 * 6.2832 + 0.11 + el * 0.0002;
        var len = Math.max(W, H) * (0.16 + 0.34 * hashF(i * 3.1)) * k;
        var w = i % 4 === 0 ? 2.6 : 1.25;
        ctx.globalAlpha = (0.34 + 0.5 * fade) * fade;
        ctx.lineWidth = w * (0.6 + 0.6 * fade);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * coreR * 0.45, cy + Math.sin(a) * coreR * 0.45);
        ctx.lineTo(cx + Math.cos(a) * (coreR * 0.45 + len), cy + Math.sin(a) * (coreR * 0.45 + len));
        ctx.stroke();
      }
      /* 飞散星屑 */
      for (var s = 0; s < 30; s++) {
        var sa = hashF(s * 4.3 + 2) * 6.2832;
        var sd = Math.min(W, H) * (0.08 + 0.55 * hashF(s * 2.9 + 5)) * k;
        var sx = cx + Math.cos(sa) * sd, sy = cy + Math.sin(sa) * sd * 0.86;
        ctx.globalAlpha = fade * 0.82;
        ctx.fillStyle = s % 3 === 0 ? 'rgba(255,230,180,1)' : 'rgba(210,232,255,1)';
        var ss = 1.6 + hashF(s) * 2.2;
        ctx.fillRect(sx - ss / 2, sy - ss / 2, ss, ss);
      }
      ctx.restore();
    }

    /* ================= 3. 金龙盘珠 ================= */
    function drawDragonHead(x, y, ang, size, openK, alpha, el) {
      if (alpha <= 0.01 || size <= 4) return;
      var sc = size / 100;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.scale(sc, sc);
      ctx.globalAlpha = alpha;
      /* 头后灵光 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var hg = ctx.createRadialGradient(18, 0, 4, 18, 0, 130);
      hg.addColorStop(0, 'rgba(255,226,150,0.34)');
      hg.addColorStop(0.42, 'rgba(120,232,170,0.16)');
      hg.addColorStop(1, 'rgba(80,180,120,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(18, 0, 130, 0, 6.2832); ctx.fill();
      ctx.restore();
      /* 鬃毛 */
      ctx.fillStyle = '#a86a24';
      for (var m = 0; m < 5; m++) {
        var my = -26 + m * 11;
        ctx.beginPath();
        ctx.moveTo(-22, my);
        ctx.lineTo(-54 - m * 4 + Math.sin(el / 180 + m) * 4, my - 12 - m * 2);
        ctx.lineTo(-26, my + 7);
        ctx.closePath(); ctx.fill();
      }
      /* 龙角 */
      ctx.strokeStyle = '#f0c070';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-10, -30); ctx.quadraticCurveTo(-34, -58, -58, -70); ctx.stroke();
      ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(-36, -57); ctx.quadraticCurveTo(-46, -78, -66, -84); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-28, -48); ctx.quadraticCurveTo(-14, -70, -20, -88); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-20, -24); ctx.quadraticCurveTo(-46, -42, -72, -48); ctx.stroke();
      /* 上颚与头颅 */
      var hgr = ctx.createLinearGradient(-30, -30, 70, 20);
      hgr.addColorStop(0, '#fff0c2');
      hgr.addColorStop(0.36, '#f2c874');
      hgr.addColorStop(0.72, '#d0953e');
      hgr.addColorStop(1, '#a56522');
      ctx.fillStyle = hgr;
      ctx.beginPath();
      ctx.moveTo(-28, -26);
      ctx.quadraticCurveTo(8, -42, 46, -28);
      ctx.quadraticCurveTo(76, -22, 94, -6);
      ctx.quadraticCurveTo(98, 4, 86, 10);
      ctx.quadraticCurveTo(62, 14, 36, 18);
      ctx.quadraticCurveTo(4, 24, -26, 12);
      ctx.quadraticCurveTo(-38, -6, -28, -26);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,210,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      /* 口腔 */
      ctx.fillStyle = 'rgba(92,22,16,0.95)';
      ctx.beginPath();
      ctx.moveTo(22, 14); ctx.lineTo(84, 8); ctx.lineTo(70, 26 + openK * 12); ctx.lineTo(26, 26); ctx.closePath(); ctx.fill();
      /* 下颚（开口） */
      ctx.save();
      ctx.translate(-6, 12);
      ctx.rotate(openK * 0.52);
      var jgr = ctx.createLinearGradient(0, 0, 80, 20);
      jgr.addColorStop(0, '#c78a36'); jgr.addColorStop(1, '#7c4a18');
      ctx.fillStyle = jgr;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(28, 10, 72, 10);
      ctx.quadraticCurveTo(82, 14, 76, 22);
      ctx.quadraticCurveTo(36, 32, 0, 20);
      ctx.quadraticCurveTo(-12, 8, 0, -2);
      ctx.closePath(); ctx.fill();
      /* 下排牙 */
      ctx.fillStyle = '#fff6dc';
      for (var t = 0; t < 4; t++) {
        var tx = 18 + t * 14;
        ctx.beginPath(); ctx.moveTo(tx, 9); ctx.lineTo(tx + 5, -4); ctx.lineTo(tx + 10, 10); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      /* 上排牙 */
      ctx.fillStyle = '#fff6dc';
      for (var t2 = 0; t2 < 4; t2++) {
        var tx2 = 38 + t2 * 14;
        ctx.beginPath(); ctx.moveTo(tx2, 10); ctx.lineTo(tx2 + 5, 22); ctx.lineTo(tx2 + 10, 10); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffe8b0';
      ctx.beginPath(); ctx.moveTo(84, 4); ctx.lineTo(94, 18); ctx.lineTo(79, 11); ctx.closePath(); ctx.fill();
      /* 龙眼 */
      ctx.fillStyle = '#3c1c08';
      ctx.beginPath(); ctx.ellipse(22, -14, 14, 10, -0.18, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath(); ctx.ellipse(22, -14, 10, 6.6, -0.18, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffb43c';
      ctx.beginPath(); ctx.ellipse(22, -14, 6, 5.4, -0.18, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#1a0a04';
      ctx.beginPath(); ctx.ellipse(22, -14, 2.2, 5.0, -0.18, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,246,0.96)';
      ctx.beginPath(); ctx.arc(19, -17, 1.8, 0, 6.2832); ctx.fill();
      /* 眉骨与鼻孔 */
      ctx.strokeStyle = '#8a521d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(4, -30); ctx.quadraticCurveTo(26, -36, 42, -24); ctx.stroke();
      ctx.fillStyle = '#5a3010';
      ctx.beginPath(); ctx.ellipse(80, -2, 4, 2.6, 0.3, 0, 6.2832); ctx.fill();
      /* 龙须 */
      var wobble = Math.sin(el / 210) * 8;
      ctx.strokeStyle = 'rgba(255,236,186,0.9)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(78, 8); ctx.quadraticCurveTo(122, 28 + wobble, 166, 38 + wobble * 1.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(74, 14); ctx.quadraticCurveTo(112, 44 - wobble, 150, 62 - wobble); ctx.stroke();
      ctx.restore();
    }

    function strokeDragonBody(pts, tube, alpha, el) {
      if (alpha <= 0.01 || pts.length < 2) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(70,204,140,1)';
      ctx.globalAlpha = 0.16 * alpha;
      ctx.lineWidth = tube * 3.6;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,188,92,1)';
      ctx.globalAlpha = 0.54 * alpha;
      ctx.lineWidth = tube * 1.55;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i2 = 1; i2 < pts.length; i2++) ctx.lineTo(pts[i2][0], pts[i2][1]);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,206,1)';
      ctx.globalAlpha = 0.58 * alpha;
      ctx.lineWidth = Math.max(1.2, tube * 0.42);
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i3 = 1; i3 < pts.length; i3++) ctx.lineTo(pts[i3][0], pts[i3][1]);
      ctx.stroke();
      /* 背鳍与鳞片光 */
      for (var j = 2; j < pts.length - 1; j += 2) {
        var p0 = pts[j - 1], p1 = pts[j], p2 = pts[j + 1];
        var tx = p2[0] - p0[0], ty = p2[1] - p0[1];
        var tl = Math.hypot(tx, ty) || 1;
        var nx = ty / tl, ny = -tx / tl;
        var t = j / (pts.length - 1);
        var spk = tube * (1.25 - 0.55 * t);
        ctx.fillStyle = 'rgba(255,220,140,' + (0.52 * alpha).toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(p1[0] - tx / tl * tube * 0.55, p1[1] - ty / tl * tube * 0.55);
        ctx.lineTo(p1[0] + nx * spk, p1[1] + ny * spk);
        ctx.lineTo(p1[0] + tx / tl * tube * 0.55, p1[1] + ty / tl * tube * 0.55);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,244,214,' + (0.42 * alpha).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p1[0] - nx * tube * 0.30, p1[1] - ny * tube * 0.30, Math.max(1.2, tube * 0.14), 0, 6.2832); ctx.fill();
      }
      /* 沿身体的亮鳞 */
      for (var k = 0; k < pts.length; k += 2) {
        var pk = pts[k];
        var sz = tube * (1.9 - 0.7 * k / pts.length);
        ctx.globalAlpha = 0.22 * alpha;
        ctx.drawImage(sprites[(k + 2) % sprites.length], pk[0] - sz / 2, pk[1] - sz / 2, sz, sz);
      }
      ctx.restore();
    }

    function drawPearl(x, y, R, alpha, el) {
      if (R < 0.5 || alpha <= 0.01) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var g = ctx.createRadialGradient(x, y, 0, x, y, R * 2.6);
      g.addColorStop(0, 'rgba(255,252,232,' + (0.9 * alpha).toFixed(3) + ')');
      g.addColorStop(0.24, 'rgba(255,224,150,' + (0.62 * alpha).toFixed(3) + ')');
      g.addColorStop(0.56, 'rgba(120,232,170,' + (0.20 * alpha).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(60,180,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, R * 2.6, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,246,214,' + (0.95 * alpha).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, R * 0.72, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,250,' + alpha.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x - R * 0.16, y - R * 0.16, R * 0.34, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(255,236,186,' + (0.55 * alpha).toFixed(3) + ')';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(x, y, R * (1.2 + 0.12 * Math.sin(el / 160)), R * 0.48, el * 0.0016, 0, 4.6); ctx.stroke();
      ctx.restore();
    }

    function drawDragonCoil(cx, cy, R, el, alpha, pullK, withPearl) {
      var pts = [], N = 32, i, t;
      for (i = 0; i <= N; i++) {
        t = i / N;
        var spin = el * 0.00055 * (1 + 1.25 * pullK);
        var ang = -0.78 + spin + t * 4.95;
        var rad = R * (1.70 - 1.17 * t) * (1 - 0.24 * pullK);
        var wob = Math.sin(t * 9.5 - el / 230) * R * 0.085 * (0.35 + t);
        pts.push([
          cx + Math.cos(ang) * (rad + wob),
          cy + Math.sin(ang) * rad * poolSquash * 0.94 + Math.cos(t * 7.8 + el / 280) * R * 0.035
        ]);
      }
      var tube = R * 0.11;
      strokeDragonBody(pts, tube, alpha, el);
      var angHead = Math.atan2(pts[0][1] - pts[1][1], pts[0][0] - pts[1][0]);
      var hsize = R * (0.64 + 0.07 * Math.sin(el / 300));
      drawDragonHead(pts[0][0], pts[0][1], angHead, hsize, 0.2 + 0.4 * pullK, alpha, el);
      if (withPearl) drawPearl(cx, cy, R * (0.23 + 0.04 * Math.sin(el / 280)), alpha, el);
    }

    function drawDragonUpright(el, hx, hy, headSize, rise, lunge, fade) {
      var pts = [], N = 28, i, t;
      for (i = 0; i <= N; i++) {
        t = i / N;
        var yy = hy + headSize * 0.18 + t * H * (narrow ? 0.62 : 0.66);
        var amp = W * (narrow ? 0.20 : 0.155) * (0.25 + 0.75 * t);
        var xx = W / 2 + Math.sin(t * 5.3 + el * 0.0015 + 0.25) * amp * Math.pow(t, 0.62)
          + Math.cos(t * 2.1 + 0.4) * W * 0.032 * t;
        pts.push([xx, yy]);
      }
      var tube = headSize * 0.30;
      strokeDragonBody(pts, tube, fade, el);
      var mouthOpen = 0.22 + 0.55 * meltClamp(lunge + Math.max(0, (el - T_RIFT) / 250) * 0.35);
      drawDragonHead(hx, hy, Math.PI / 2 + 0.05 * Math.sin(el / 520) + lunge * 0.08, headSize, mouthOpen, fade, el);
    }

    /* ================= 4. 墨染金榜 ================= */
    function wobblyRing(cx, cy, r, el, color, alpha, lw, wob) {
      if (r <= 1 || alpha <= 0.006) return;
      var w = wob == null ? 0.045 : wob;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (var i = 0; i <= 52; i++) {
        var a = i / 52 * 6.2832;
        var rr = r * (1 + Math.sin(a * 3 + el / 720) * w + Math.cos(a * 5 - el / 940) * w * 0.62);
        var px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * poolSquash;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      ctx.restore();
    }

    function drawInkClouds(el, urg, pullK, alpha) {
      ctx.save();
      for (var i = 0; i < 6; i++) {
        var sd = hashF(i * 3.7 + 1.3);
        var a = sd * 6.2832 + el * 0.00012 * (i % 2 ? 1 : -1);
        var rad = poolRx * (1.25 + 0.35 * hashF(i * 5.1)) * (1 - 0.18 * pullK);
        var x = poolCx + Math.cos(a) * rad;
        var y = poolCy + Math.sin(a) * rad * poolSquash;
        var sz = poolRx * (0.62 + 0.24 * sd);
        var g = ctx.createRadialGradient(x, y, sz * 0.08, x, y, sz);
        g.addColorStop(0, 'rgba(8,5,3,' + (0.44 * alpha).toFixed(3) + ')');
        g.addColorStop(0.55, 'rgba(10,7,4,' + (0.24 * alpha).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(10,7,4,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, sz, 0, 6.2832); ctx.fill();
        /* 墨云金边 */
        ctx.globalCompositeOperation = 'lighter';
        wobblyRing(x, y, sz * 0.72, el + i * 400, 'rgba(214,168,96,1)', 0.055 * alpha, 1.1, 0.09);
        ctx.globalCompositeOperation = 'source-over';
      }
      drawGoldInkRings(poolCx, poolCy, poolRx, el, 0.13 + 0.22 * urg + 0.2 * pullK, 1);
      ctx.restore();
    }
    function drawGoldInkRings(cx, cy, baseR, el, alpha, n) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 3; i++) {
        var rr = baseR * (0.92 + i * 0.34) * (1 - 0.22 * (alpha > 0.4 ? 1 : 0) * 0.4);
        wobblyRing(cx, cy, rr, el + i * 500, 'rgba(246,200,118,1)', alpha * (0.62 - i * 0.14), 1.3, 0.065);
      }
      ctx.restore();
    }

    function drawCalligraphyBrush(x, tipY, len, angle, alpha, glow, el) {
      if (alpha <= 0.008 || len < 20) return;
      ctx.save();
      ctx.translate(x, tipY);
      ctx.rotate(angle);
      /* 笔尖墨光 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var gg = ctx.createRadialGradient(0, 0, 0, 0, 0, len * 0.22);
      gg.addColorStop(0, 'rgba(255,232,176,' + (0.52 * glow * alpha).toFixed(3) + ')');
      gg.addColorStop(0.4, 'rgba(236,180,90,' + (0.22 * glow * alpha).toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(200,140,60,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(0, 0, len * 0.22, 0, 6.2832); ctx.fill();
      ctx.restore();
      /* 笔锋（上半墨色、笔尖熔金） */
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = alpha;
      var bw = len * 0.082;
      var bgr = ctx.createLinearGradient(0, 0, 0, -len * 0.27);
      bgr.addColorStop(0, 'rgba(255,216,136,0.96)');
      bgr.addColorStop(0.22, 'rgba(198,144,64,0.96)');
      bgr.addColorStop(0.58, 'rgba(34,22,12,0.98)');
      bgr.addColorStop(1, 'rgba(14,9,5,0.98)');
      ctx.fillStyle = bgr;
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.bezierCurveTo(-bw * 0.42, -len * 0.06, -bw * 1.05, -len * 0.16, -bw * 0.96, -len * 0.25);
      ctx.quadraticCurveTo(0, -len * 0.285, bw * 0.96, -len * 0.25);
      ctx.bezierCurveTo(bw * 1.05, -len * 0.16, bw * 0.42, -len * 0.06, 0, 3);
      ctx.closePath(); ctx.fill();
      /* 笔毛丝 */
      ctx.strokeStyle = 'rgba(255,230,176,0.26)'; ctx.lineWidth = 1;
      for (var h = -2; h <= 2; h++) {
        if (!h) continue;
        ctx.beginPath(); ctx.moveTo(h * bw * 0.16, -len * 0.03); ctx.lineTo(h * bw * 0.56, -len * 0.235); ctx.stroke();
      }
      /* 笔斗金箍 */
      var fg = ctx.createLinearGradient(-bw * 0.9, 0, bw * 0.9, 0);
      fg.addColorStop(0, '#7e5a24'); fg.addColorStop(0.4, '#f0cc88'); fg.addColorStop(0.62, '#fff0c2'); fg.addColorStop(1, '#8a642c');
      ctx.fillStyle = fg;
      ctx.fillRect(-bw * 0.92, -len * 0.305, bw * 1.84, len * 0.045);
      /* 笔杆 */
      var hg = ctx.createLinearGradient(-bw * 0.52, 0, bw * 0.52, 0);
      hg.addColorStop(0, '#17100a'); hg.addColorStop(0.35, '#5a3e20'); hg.addColorStop(0.55, '#3a2714'); hg.addColorStop(1, '#120b06');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(-bw * 0.50, -len * 0.305);
      ctx.lineTo(-bw * 0.46, -len * 0.94);
      ctx.lineTo(bw * 0.46, -len * 0.94);
      ctx.lineTo(bw * 0.50, -len * 0.305);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(226,180,104,0.5)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-bw * 0.48, -len * 0.305); ctx.lineTo(-bw * 0.45, -len * 0.94); ctx.stroke();
      /* 杆上金环与挂绳 */
      ctx.fillStyle = '#d6a85c';
      ctx.fillRect(-bw * 0.54, -len * 0.38, bw * 1.08, len * 0.022);
      ctx.fillRect(-bw * 0.50, -len * 0.82, bw * 1.0, len * 0.018);
      ctx.beginPath(); ctx.arc(0, -len * 0.96, bw * 0.62, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(214,160,84,0.8)'; ctx.lineWidth = Math.max(1.3, len * 0.006); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -len * 0.97);
      ctx.quadraticCurveTo(len * 0.045 + Math.sin(el / 300) * 9, -len * 0.90, len * 0.03 + Math.sin(el / 230) * 12, -len * 0.81);
      ctx.stroke();
      ctx.restore();
    }

    function inkStrokeGeom() {
      if (singleBeam) {
        var tg = beamTargets[0];
        return {
          single: true,
          cx: tg.x, cy: tg.y,
          rx: Math.min(minDim * 0.245, narrow ? 108 : 190),
          ry: Math.min(minDim * 0.225, narrow ? 128 : 178)
        };
      }
      return { single: false, x0: W * 0.07, x1: W * 0.93, y: H * 0.50 };
    }
    function inkStrokePoint(p, geom) {
      p = meltClamp(p);
      if (geom.single) {
        var a = -Math.PI / 2 + p * Math.PI * 2;
        var wob = 1 + 0.035 * Math.sin(a * 3 + 0.8) + 0.018 * Math.sin(a * 5);
        return {
          x: geom.cx + Math.cos(a) * geom.rx * wob,
          y: geom.cy + Math.sin(a) * geom.ry * wob,
          a: a
        };
      }
      var x = geom.x0 + (geom.x1 - geom.x0) * p;
      var y = geom.y + Math.sin(p * Math.PI) * H * 0.018 + Math.sin(p * 13 + 0.5) * 2.2;
      return { x: x, y: y, a: p * Math.PI * 2 };
    }
    function inkStrokeTip(act) {
      var geom = inkStrokeGeom();
      var pt = inkStrokePoint(act, geom);
      var pt2 = inkStrokePoint(Math.min(1, act + 0.01), geom);
      var tA = Math.atan2(pt2.y - pt.y, pt2.x - pt.x);
      return { x: pt.x, y: pt.y, ang: tA - 0.85 };
    }
    function drawInkStroke(act, fade, el) {
      var geom = inkStrokeGeom();
      var N = 46, pts = [], i;
      for (i = 0; i <= N; i++) {
        var pp = i / N * act;
        var pt = inkStrokePoint(pp, geom);
        pts.push(pt);
      }
      if (pts.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      /* 浓墨底与墨晕 */
      function inkPath() {
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (var ii = 1; ii < pts.length; ii++) ctx.lineTo(pts[ii].x, pts[ii].y);
      }
      ctx.globalCompositeOperation = 'source-over';
      inkPath(); ctx.strokeStyle = 'rgba(8,5,3,' + (0.30 * fade).toFixed(3) + ')'; ctx.lineWidth = narrow ? 36 : 62; ctx.stroke();
      inkPath(); ctx.strokeStyle = 'rgba(9,6,3,' + (0.72 * fade).toFixed(3) + ')'; ctx.lineWidth = narrow ? 21 : 38; ctx.stroke();
      /* 熔金外层：三段金光 + 白热笔芯 */
      ctx.globalCompositeOperation = 'lighter';
      inkPath(); ctx.strokeStyle = 'rgba(230,160,62,' + (0.22 * fade).toFixed(3) + ')'; ctx.lineWidth = narrow ? 30 : 52; ctx.stroke();
      inkPath(); ctx.strokeStyle = 'rgba(244,190,98,' + (0.72 * fade).toFixed(3) + ')'; ctx.lineWidth = narrow ? 11 : 19; ctx.stroke();
      inkPath(); ctx.strokeStyle = 'rgba(255,232,176,' + (0.92 * fade).toFixed(3) + ')'; ctx.lineWidth = narrow ? 5.4 : 9.2; ctx.stroke();
      inkPath(); ctx.strokeStyle = 'rgba(255,253,244,' + (0.98 * fade).toFixed(3) + ')'; ctx.lineWidth = narrow ? 1.9 : 3.0; ctx.stroke();
      /* 飞白干笔 */
      ctx.strokeStyle = 'rgba(255,232,176,' + (0.34 * fade).toFixed(3) + ')';
      ctx.lineWidth = 1.1;
      for (var d = 0; d < 3; d++) {
        var off = (d - 1) * (narrow ? 5 : 8);
        ctx.beginPath();
        for (i = 1; i < pts.length; i++) {
          var dx = pts[i].x - pts[i - 1].x, dy = pts[i].y - pts[i - 1].y;
          var dl = Math.hypot(dx, dy) || 1;
          var ox = -dy / dl * off * (0.55 + 0.45 * Math.sin(i * 1.7 + d * 2));
          var oy = dx / dl * off * (0.55 + 0.45 * Math.cos(i * 1.3 + d));
          if (i === 1) ctx.moveTo(pts[i].x + ox, pts[i].y + oy); else ctx.lineTo(pts[i].x + ox, pts[i].y + oy);
        }
        ctx.stroke();
      }
      /* 行笔时的飞墨 */
      var tip = pts[pts.length - 1];
      for (var sp = 0; sp < 7; sp++) {
        var sa = hashF(sp * 3.1 + Math.floor(el / 90)) * 6.2832;
        var sd = (narrow ? 8 : 14) + hashF(sp * 5.7 + Math.floor(el / 70)) * (narrow ? 22 : 38);
        var ss = 1.6 + hashF(sp * 7.1) * 2.4;
        ctx.fillStyle = sp % 3 === 0 ? 'rgba(14,9,5,0.75)' : 'rgba(255,220,150,0.8)';
        ctx.fillRect(tip.x + Math.cos(sa) * sd - ss / 2, tip.y + Math.sin(sa) * sd * 0.8 - ss / 2, ss, ss);
      }
      ctx.restore();
    }
    function drawInkVortex(cx, cy, charge, el) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 26; i++) {
        var sd = hashF(i * 2.3 + 1.1);
        var a = sd * 6.2832 + el * 0.0011;
        var p = ((el / 750) + sd * 1.6) % 1;
        var r0 = poolRx * (1.5 - p * 1.15);
        var r1 = r0 + poolRx * 0.20;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,224,160,1)' : 'rgba(212,164,86,1)';
        ctx.globalAlpha = (0.10 + 0.26 * charge) * Math.sin(Math.PI * p);
        ctx.lineWidth = 1.2 + (i % 2) * 0.8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a + 0.2) * r1, cy + Math.sin(a + 0.2) * r1 * poolSquash);
        ctx.quadraticCurveTo(cx + Math.cos(a + 0.45) * (r0 + r1) * 0.5, cy + Math.sin(a + 0.45) * (r0 + r1) * 0.5 * poolSquash,
          cx + Math.cos(a + 0.85) * r0, cy + Math.sin(a + 0.85) * r0 * poolSquash);
        ctx.stroke();
      }
      ctx.restore();
      drawGoldInkRings(cx, cy, poolRx * 0.55, el, 0.10 + 0.26 * charge, 1);
    }
    function drawInkSplash(age) {
      var geom = inkStrokeGeom();
      var cx = geom.single ? geom.cx : W * 0.5;
      var cy = geom.single ? geom.cy : H * 0.5;
      var k = 1 - Math.pow(1 - age, 2.2);
      var fade = 1 - age;
      var baseR = geom.single ? geom.rx : W * 0.28;
      ctx.save();
      /* 墨环 */
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(10,7,4,' + (0.55 * fade).toFixed(3) + ')';
      ctx.lineWidth = (narrow ? 16 : 28) * fade + 3;
      ctx.beginPath(); ctx.ellipse(cx, cy, baseR * (0.65 + k * 0.8), baseR * (0.60 + k * 0.78), 0, 0, 6.2832); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      altRing(cx, cy, baseR * (0.55 + k * 0.95), baseR * (0.50 + k * 0.9), [255, 218, 146], fade * 0.85, 5.4 * fade + 1.4);
      altRing(cx, cy, baseR * (0.42 + k * 0.72), baseR * (0.38 + k * 0.68), [255, 248, 222], fade * 0.6, 2.0 * fade + 0.5);
      altGlow(cx, cy, baseR * (0.8 + k * 1.15), [255, 210, 130], fade * fade * 0.75);
      /* 飞溅墨金点 */
      for (var i = 0; i < 26; i++) {
        var a = hashF(i * 4.1 + 1.4) * 6.2832;
        var d = baseR * (0.35 + hashF(i * 2.7 + 3) * 1.15) * k;
        var sz = (2 + hashF(i * 6.3) * 4.2) * (0.4 + 0.6 * fade);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(12,8,5,0.65)' : 'rgba(255,224,158,' + (0.85 * fade).toFixed(3) + ')';
        ctx.globalCompositeOperation = i % 3 === 0 ? 'source-over' : 'lighter';
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.82, sz * 1.25, sz * 0.75, a, 0, 6.2832);
        ctx.fill();
      }
      ctx.restore();
    }

    /* ================= 5. 战鼓催榜 ================= */
    function drawAltEmbers(el, alpha) {
      if (alpha <= 0.02) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 26; i++) {
        var sd = hashF(i * 3.9 + 2.2);
        var p = ((el / 2600) * (0.5 + sd) + sd * 3) % 1;
        var x = W * hashF(i * 7.7 + 1.3) + Math.sin(el / 500 + i) * 18;
        var y = H * (1.05 - p * 1.1);
        var sz = 1.4 + sd * 2.2;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,222,160,' + (alpha * (1 - p) * 0.9).toFixed(3) + ')' : 'rgba(255,128,72,' + (alpha * (1 - p) * 0.9).toFixed(3) + ')';
        ctx.fillRect(x, y, sz, sz);
      }
      ctx.restore();
    }

    function drawWarDrum(cx, cy, R, alpha, pulse, cracks, el) {
      if (alpha <= 0.008 || R < 6) return;
      var s = 1 + 0.024 * pulse + 0.010 * Math.sin(el / 300);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      /* 外焰光 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var gl = ctx.createRadialGradient(0, 0, R * 0.42, 0, 0, R * 1.95);
      gl.addColorStop(0, 'rgba(255,126,74,' + (0.20 * alpha).toFixed(3) + ')');
      gl.addColorStop(0.48, 'rgba(255,88,44,' + (0.08 * alpha).toFixed(3) + ')');
      gl.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.95, 0, 6.2832); ctx.fill();
      ctx.restore();
      /* 鼓身厚度（后方两层） */
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = alpha;
      for (var d = 2; d >= 1; d--) {
        ctx.beginPath(); ctx.ellipse(0, -d * R * 0.10, R, R * 0.92, 0, 0, 6.2832);
        ctx.fillStyle = d === 2 ? '#210908' : '#38100c'; ctx.fill();
      }
      /* 鼓面 */
      var fg = ctx.createRadialGradient(-R * 0.22, -R * 0.26, R * 0.08, 0, 0, R * 1.02);
      fg.addColorStop(0, '#6a2117');
      fg.addColorStop(0.42, '#3f110c');
      fg.addColorStop(1, '#1b0504');
      ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.92, 0, 0, 6.2832);
      ctx.fillStyle = fg; ctx.fill();
      /* 金边 */
      ctx.lineWidth = Math.max(3.5, R * 0.068); ctx.strokeStyle = '#c8964a';
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.952, R * 0.876, 0, 0, 6.2832); ctx.stroke();
      ctx.lineWidth = Math.max(1, R * 0.014); ctx.strokeStyle = 'rgba(255,234,186,0.75)';
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.986, R * 0.908, 0, 0, 6.2832); ctx.stroke();
      /* 鼓钉 */
      for (var i = 0; i < 20; i++) {
        var a = i / 20 * 6.2832 + 0.07;
        var x = Math.cos(a) * R * 0.89, y = Math.sin(a) * R * 0.82;
        ctx.fillStyle = '#3a1a0b'; ctx.beginPath(); ctx.arc(x + 1, y + 1.5, R * 0.038, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#ffd78e'; ctx.beginPath(); ctx.arc(x, y, R * 0.032, 0, 6.2832); ctx.fill();
      }
      /* 鼓面纹饰 */
      ctx.strokeStyle = 'rgba(255,208,138,0.32)';
      ctx.lineWidth = Math.max(1, R * 0.014);
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.72, R * 0.66, 0, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.50, R * 0.46, 0, 0, 6.2832); ctx.stroke();
      for (var m = 0; m < 12; m++) {
        var ma = m / 12 * 6.2832 + 0.26;
        var mx = Math.cos(ma) * R * 0.61, my = Math.sin(ma) * R * 0.56;
        ctx.save(); ctx.translate(mx, my); ctx.rotate(ma + Math.PI / 2);
        ctx.fillStyle = 'rgba(255,196,116,0.24)';
        ctx.beginPath(); ctx.moveTo(0, -R * 0.055); ctx.lineTo(R * 0.028, R * 0.035); ctx.lineTo(-R * 0.028, R * 0.035); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(255,214,150,0.26)'; ctx.lineWidth = Math.max(1, R * 0.016);
      ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 0.09, 0, 6.2832); ctx.stroke();
      /* 裂纹：从中心向四周蔓延 */
      if (cracks > 0.02) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (var c = 0; c < 6; c++) {
          var ca = -2.2 + c * 0.86 + (hashF(c * 3.2 + 1) - 0.5) * 0.4;
          var maxLen = R * (0.28 + 0.58 * cracks * (0.72 + hashF(c * 5.1) * 0.35));
          var segs = 6;
          for (var pass = 0; pass < 2; pass++) {
            ctx.strokeStyle = pass === 0 ? 'rgba(255,120,48,' + (0.35 * cracks).toFixed(3) + ')' : 'rgba(255,238,190,' + (0.9 * cracks).toFixed(3) + ')';
            ctx.lineWidth = pass === 0 ? Math.max(3, R * 0.045) : Math.max(1.2, R * 0.012);
            ctx.beginPath();
            for (var q = 0; q <= segs; q++) {
              var t = q / segs;
              var rr = maxLen * t;
              var ja = ca + Math.sin(q * 3.1 + c * 2.3) * 0.14 * t;
              var px = Math.cos(ja) * rr, py = Math.sin(ja) * rr * 0.92;
              if (q === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
        }
        /* 裂纹中心炽光 */
        var cgl = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.34 * cracks);
        cgl.addColorStop(0, 'rgba(255,238,190,' + (0.65 * cracks).toFixed(3) + ')');
        cgl.addColorStop(0.5, 'rgba(255,140,52,' + (0.25 * cracks).toFixed(3) + ')');
        cgl.addColorStop(1, 'rgba(255,100,30,0)');
        ctx.fillStyle = cgl;
        ctx.beginPath(); ctx.arc(0, 0, R * 0.34 * cracks, 0, 6.2832); ctx.fill();
        ctx.restore();
      }
      /* 鼓面高光 */
      ctx.strokeStyle = 'rgba(255,226,180,0.16)'; ctx.lineWidth = Math.max(1.5, R * 0.02);
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.84, R * 0.77, 0, -2.5, -1.35); ctx.stroke();
      ctx.restore();
    }

    function drawWarDrumBroken(el, cx, cy, R, age) {
      var fly = meltEaseOut(meltClamp(age / 0.55));
      var alpha = 1 - meltClamp((age - 0.16) / 0.52);
      if (alpha > 0.01) {
        for (var side = -1; side <= 1; side += 2) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(side < 0 ? -R * 1.6 : 0, -R * 1.6, R * 1.6, R * 3.2);
          ctx.clip();
          ctx.translate(cx + side * fly * R * 0.72, cy + fly * R * 0.22);
          ctx.rotate(side * fly * 0.26);
          drawWarDrum(0, 0, R, alpha, 0, 1, el);
          ctx.restore();
        }
      }
      /* 崩裂木屑与金钉 */
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 16; i++) {
        var a = hashF(i * 3.7 + 1) * 6.2832;
        var d = R * (0.2 + hashF(i * 5.3) * 1.9) * fly;
        var sz = (2.4 + hashF(i) * 4.5) * (1 - age * 0.5);
        ctx.globalAlpha = Math.max(0, 1 - age / 0.85) * 0.9;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255,226,170,1)' : (i % 3 === 1 ? 'rgba(255,150,80,1)' : 'rgba(190,80,52,1)');
        ctx.save();
        ctx.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.86);
        ctx.rotate(a + age * 6 * (i % 2 ? 1 : -1));
        ctx.fillRect(-sz, -sz * 0.38, sz * 2, sz * 0.76);
        ctx.restore();
      }
      ctx.restore();
    }

    /* ================= 6. 洪炉铸榜 ================= */
    function drawFurnace(cx, cy, R, alpha, heat, tilt, el, pour) {
      if (alpha <= 0.008 || R < 8) return;
      var h = Math.max(0, Math.min(1.25, heat));
      var rgb = h > 0.78 ? [255, 236, 190] : [255, 156, 66];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      /* 炉外光焰 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var gl = ctx.createRadialGradient(0, -R * 0.1, R * 0.2, 0, -R * 0.1, R * 2.1);
      gl.addColorStop(0, altRgb(rgb, (0.08 + 0.17 * h) * alpha));
      gl.addColorStop(0.45, 'rgba(255,120,40,' + ((0.04 + 0.09 * h) * alpha).toFixed(3) + ')');
      gl.addColorStop(1, 'rgba(255,100,30,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(0, -R * 0.1, R * 2.1, 0, 6.2832); ctx.fill();
      /* 炉口上方热浪 */
      var upA = (0.10 + 0.26 * h) * alpha;
      var ug = ctx.createRadialGradient(0, -R * 0.28 - h * R * 0.35, 0, 0, -R * 0.28 - h * R * 0.35, R * (1.1 + 0.5 * h));
      ug.addColorStop(0, altRgb(rgb, upA));
      ug.addColorStop(0.5, 'rgba(255,144,56,' + (upA * 0.35).toFixed(3) + ')');
      ug.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = ug;
      ctx.beginPath(); ctx.arc(0, -R * 0.28 - h * R * 0.35, R * (1.1 + 0.5 * h), 0, 6.2832); ctx.fill();
      ctx.restore();

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = alpha;
      /* 三足 */
      var legG = ctx.createLinearGradient(0, R * 0.8, 0, R * 1.85);
      legG.addColorStop(0, '#52351c'); legG.addColorStop(0.5, '#24150c'); legG.addColorStop(1, '#100805');
      ctx.fillStyle = legG;
      var legs = [[-R * 0.58, R * 1.72], [R * 0.58, R * 1.72], [0, R * 1.84]];
      for (var l = 0; l < 3; l++) {
        var lx = legs[l][0], ly = legs[l][1];
        ctx.beginPath();
        ctx.moveTo(lx - R * 0.13, R * 0.92);
        ctx.lineTo(lx + R * 0.13, R * 0.92);
        ctx.lineTo(lx + R * 0.085, ly);
        ctx.lineTo(lx - R * 0.085, ly);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(214,154,86,0.34)'; ctx.lineWidth = Math.max(1, R * 0.014);
        ctx.beginPath(); ctx.moveTo(lx - R * 0.07, R * 1.05); ctx.lineTo(lx - R * 0.05, ly - R * 0.04); ctx.stroke();
        ctx.fillStyle = '#2a180c';
        ctx.beginPath(); ctx.ellipse(lx, ly, R * 0.16, R * 0.055, 0, 0, 6.2832); ctx.fill();
      }
      /* 双耳（炉把） */
      ctx.strokeStyle = '#b8843e'; ctx.lineWidth = Math.max(4, R * 0.075); ctx.lineJoin = 'round';
      for (var e = -1; e <= 1; e += 2) {
        ctx.beginPath();
        ctx.moveTo(e * R * 0.72, -R * 0.05);
        ctx.quadraticCurveTo(e * R * 0.90, -R * 0.62, e * R * 0.66, -R * 0.66);
        ctx.quadraticCurveTo(e * R * 0.52, -R * 0.60, e * R * 0.58, -R * 0.20);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,222,166,0.38)'; ctx.lineWidth = Math.max(1.4, R * 0.022);
        ctx.beginPath();
        ctx.moveTo(e * R * 0.76, -R * 0.10);
        ctx.quadraticCurveTo(e * R * 0.92, -R * 0.58, e * R * 0.68, -R * 0.62);
        ctx.stroke();
        ctx.strokeStyle = '#b8843e'; ctx.lineWidth = Math.max(4, R * 0.075);
      }
      /* 炉腹 */
      var bodyG = ctx.createLinearGradient(0, 0, 0, R * 1.16);
      bodyG.addColorStop(0, '#4a3018');
      bodyG.addColorStop(0.28, '#2c1a0e');
      bodyG.addColorStop(0.72, '#1a0e08');
      bodyG.addColorStop(1, '#0d0704');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.moveTo(-R, 0);
      ctx.bezierCurveTo(-R * 1.02, R * 0.56, -R * 0.66, R * 0.98, -R * 0.34, R * 1.12);
      ctx.lineTo(R * 0.34, R * 1.12);
      ctx.bezierCurveTo(R * 0.66, R * 0.98, R * 1.02, R * 0.56, R, 0);
      ctx.quadraticCurveTo(0, R * 0.28, -R, 0);
      ctx.closePath(); ctx.fill();
      /* 炉腹铜边与光带 */
      ctx.strokeStyle = 'rgba(206,148,80,0.55)'; ctx.lineWidth = Math.max(1.6, R * 0.026);
      ctx.beginPath();
      ctx.moveTo(-R * 0.98, R * 0.10);
      ctx.bezierCurveTo(-R * 0.97, R * 0.56, -R * 0.64, R * 0.94, -R * 0.34, R * 1.08);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(R * 0.98, R * 0.10);
      ctx.bezierCurveTo(R * 0.97, R * 0.56, R * 0.64, R * 0.94, R * 0.34, R * 1.08);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,160,72,' + ((0.22 + 0.36 * h) * alpha).toFixed(3) + ')';
      ctx.lineWidth = Math.max(1.4, R * 0.020);
      ctx.beginPath(); ctx.ellipse(0, R * 0.46, R * 0.86, R * 0.22, 0, 0.05, Math.PI - 0.05); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, R * 0.76, R * 0.68, R * 0.18, 0, 0.08, Math.PI - 0.08); ctx.stroke();
      /* 回纹 */
      ctx.strokeStyle = 'rgba(232,176,104,0.38)'; ctx.lineWidth = Math.max(1, R * 0.014);
      for (var q = -2; q <= 2; q++) {
        var qx = q * R * 0.24, qy = R * 0.62 + Math.abs(q) * 3;
        ctx.strokeRect(qx - R * 0.06, qy - R * 0.06, R * 0.12, R * 0.12);
        ctx.beginPath(); ctx.moveTo(qx - R * 0.025, qy); ctx.lineTo(qx + R * 0.03, qy); ctx.stroke();
      }
      /* 炉口外沿 */
      ctx.fillStyle = '#2b1a0e';
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.04, R * 0.30, 0, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#c0904a'; ctx.lineWidth = Math.max(3, R * 0.06);
      ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.28, 0, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,232,184,0.55)'; ctx.lineWidth = Math.max(1, R * 0.016);
      ctx.beginPath(); ctx.ellipse(0, -R * 0.006, R * 0.985, R * 0.27, 0, Math.PI, Math.PI * 2); ctx.stroke();
      /* 炉口熔金 */
      var mg = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R * 0.98);
      mg.addColorStop(0, 'rgba(255,252,236,' + (0.55 + 0.42 * h).toFixed(3) + ')');
      mg.addColorStop(0.28 + 0.18 * h, 'rgba(255,' + Math.round(196 - 30 * h) + ',' + Math.round(96 + 40 * h) + ',' + (0.60 + 0.34 * h).toFixed(3) + ')');
      mg.addColorStop(0.72, 'rgba(190,66,16,' + (0.26 + 0.42 * h).toFixed(3) + ')');
      mg.addColorStop(1, 'rgba(66,18,6,0.92)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.90, R * 0.235, 0, 0, 6.2832); ctx.fill();
      /* 熔金涡纹 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,240,204,' + (0.30 + 0.35 * h).toFixed(3) + ')';
      ctx.lineWidth = Math.max(1.2, R * 0.02);
      ellipseArcPath(0, 0, R * 0.62, R * 0.155, el * 0.0014, 0, 4.6, 28); ctx.stroke();
      ellipseArcPath(0, 0, R * 0.38, R * 0.092, -el * 0.0019 + 1, 0, 4.9, 24); ctx.stroke();
      ctx.restore();
      ctx.restore();
    }
    function drawMoltenStream(x0, y0, x1, y1, w, k, fade, el) {
      if (k <= 0.01) return;
      var ex = x0 + (x1 - x0) * meltEaseOut(k), ey = y0 + (y1 - y0) * k;
      var steps = 16, i;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      function traceStream(off, width, color, alpha) {
        ctx.beginPath();
        for (var s = 0; s <= steps; s++) {
          var t = s / steps;
          var xx = x0 + (ex - x0) * t + Math.sin(t * 6.5 + el / 80) * (1 - t) * w * 0.34 + off;
          var yy = y0 + (ey - y0) * t;
          if (s === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      traceStream(0, w * 3.6, 'rgba(255,126,40,1)', 0.17 * fade);
      traceStream(0, w * 1.9, 'rgba(255,170,68,1)', 0.50 * fade);
      traceStream(0, w * 0.95, 'rgba(255,222,140,1)', 0.88 * fade);
      traceStream(0, w * 0.38, 'rgba(255,253,244,1)', 0.95 * fade);
      /* 飞溅熔滴 */
      for (var d = 0; d < 6; d++) {
        var dt = ((el / 260) + d * 0.21) % 1;
        var side = d % 2 ? 1 : -1;
        var dx = x0 + (ex - x0) * dt + side * (w * 0.8 + dt * w * 1.8);
        var dy = y0 + (ey - y0) * dt + dt * dt * w * 2.2;
        var ds = (2.2 + (d % 3)) * (1 - dt * 0.5);
        ctx.fillStyle = 'rgba(255,210,130,' + ((1 - dt) * 0.85 * fade).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(dx, dy, ds, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
    }

    /* ================= 7. 天机沙漏 ================= */
    function hourglassSandPaths(ww, halfH, topY, botY) {
      /* 只在调用处使用，返回上下玻璃灯泡的路径（由调用方负责 beginPath） */
      var neckW = ww * 0.16;
      ctx.beginPath();
      ctx.moveTo(-ww, topY);
      ctx.bezierCurveTo(-ww, topY + halfH * 0.32, -neckW * 1.8, -halfH * 0.24, -neckW, 0);
      ctx.lineTo(neckW, 0);
      ctx.bezierCurveTo(neckW * 1.8, -halfH * 0.24, ww, topY + halfH * 0.32, ww, topY);
      ctx.closePath();
    }
    function hourglassLowerPath(ww, halfH, botY) {
      var neckW = ww * 0.16;
      ctx.beginPath();
      ctx.moveTo(-ww, botY);
      ctx.bezierCurveTo(-ww, botY - halfH * 0.32, -neckW * 1.8, halfH * 0.24, -neckW, 0);
      ctx.lineTo(neckW, 0);
      ctx.bezierCurveTo(neckW * 1.8, halfH * 0.24, ww, botY - halfH * 0.32, ww, botY);
      ctx.closePath();
    }
    function drawHourglass(cx, cy, hh, ww, alpha, drain, rot, crackK, el, flowing) {
      if (alpha <= 0.008 || hh < 40) return;
      var lerp = function (a, b, t) { return a + (b - a) * t; };
      var halfH = hh / 2;
      var topY = -halfH + 18, botY = halfH - 18;
      var flipped = rot > Math.PI / 2;
      /* 倒转时稍作淡化遮住沙面切换 */
      var flipDim = 1 - 0.82 * Math.sin(meltClamp(rot / Math.PI) * Math.PI);
      var funnelAmt = flipped ? drain : (1 - drain);   // 正在漏出沙的那个球里剩余的沙量
      var pileAmt = flipped ? (1 - drain) : drain;    // 已经接住沙的那个球里的沙量
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;

      /* 玻璃外柔光 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var gl = ctx.createRadialGradient(0, 0, ww * 0.2, 0, 0, halfH * 0.85);
      gl.addColorStop(0, 'rgba(255,226,160,0.10)');
      gl.addColorStop(0.55, 'rgba(255,196,110,0.045)');
      gl.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(-ww * 1.5, -halfH, ww * 3, hh);
      ctx.restore();

      /* 玻璃灯泡 */
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      var glassG = ctx.createLinearGradient(-ww, -halfH, ww, halfH);
      glassG.addColorStop(0, 'rgba(255,246,222,0.085)');
      glassG.addColorStop(0.46, 'rgba(255,232,190,0.025)');
      glassG.addColorStop(1, 'rgba(255,246,222,0.07)');
      hourglassSandPaths(ww, halfH, topY, botY);
      ctx.fillStyle = glassG; ctx.fill();
      ctx.strokeStyle = 'rgba(255,234,190,0.55)'; ctx.lineWidth = 2;
      ctx.stroke();
      hourglassLowerPath(ww, halfH, botY);
      ctx.fillStyle = glassG; ctx.fill();
      ctx.strokeStyle = 'rgba(255,234,190,0.50)'; ctx.lineWidth = 2;
      ctx.stroke();
      /* 玻璃高光 */
      ctx.strokeStyle = 'rgba(255,250,235,0.24)'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-ww * 0.78, topY + halfH * 0.12);
      ctx.bezierCurveTo(-ww * 0.74, topY + halfH * 0.32, -ww * 0.30, -halfH * 0.12, -ww * 0.07, -halfH * 0.035);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-ww * 0.78, botY - halfH * 0.12);
      ctx.bezierCurveTo(-ww * 0.74, botY - halfH * 0.32, -ww * 0.30, halfH * 0.12, -ww * 0.07, halfH * 0.035);
      ctx.stroke();
      /* 玻璃折射宽光带与细微划痕 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var refr = ctx.createLinearGradient(-ww, -halfH, ww, halfH);
      refr.addColorStop(0, 'rgba(255,250,232,0)');
      refr.addColorStop(0.32, 'rgba(255,250,232,0.075)');
      refr.addColorStop(0.46, 'rgba(255,250,232,0.00)');
      refr.addColorStop(0.70, 'rgba(255,236,198,0.045)');
      refr.addColorStop(1, 'rgba(255,250,232,0)');
      hourglassSandPaths(ww, halfH, topY, botY); ctx.fillStyle = refr; ctx.fill();
      hourglassLowerPath(ww, halfH, botY); ctx.fillStyle = refr; ctx.fill();
      ctx.strokeStyle = 'rgba(255,250,236,0.10)'; ctx.lineWidth = 1;
      for (var sc = 0; sc < 5; sc++) {
        var scy = -halfH * 0.62 + sc * halfH * 0.26;
        var scx = (sc % 2 ? 1 : -1) * ww * (0.34 + hashF(sc * 3.1) * 0.26);
        ctx.beginPath();
        ctx.moveTo(scx, scy);
        ctx.lineTo(scx + (sc % 2 ? -1 : 1) * ww * 0.20, scy + halfH * (0.08 + hashF(sc * 5.3) * 0.10));
        ctx.stroke();
      }
      /* 右侧弧面细高光 */
      ctx.strokeStyle = 'rgba(255,246,224,0.13)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(ww * 0.84, topY + halfH * 0.10);
      ctx.quadraticCurveTo(ww * 0.78, topY + halfH * 0.30, ww * 0.16, -4); ctx.stroke();
      ctx.restore();
      ctx.restore();

      /* 沙：漏沙球（funnel）与接沙球（pile） */
      if (flipDim > 0.02) {
        ctx.save();
        ctx.globalAlpha = alpha * flipDim;
        var sandCol = ['#fff0c4', '#e8be76', '#b9853c'];
        /* 漏沙球位置：未翻转时在上，翻转后在下 */
        var fSign = flipped ? 1 : -1;
        var pSign = -fSign;
        var fBase = fSign < 0 ? topY : botY;
        var pBase = pSign < 0 ? topY : botY;
        /* 漏沙球：漏斗状积沙，沙面随剩余量下降（从球口往颈部靠） */
        if (funnelAmt > 0.015) {
          ctx.save();
          if (fSign < 0) hourglassSandPaths(ww, halfH, topY, botY);
          else hourglassLowerPath(ww, halfH, botY);
          ctx.clip();
          var fDepth = (hh * 0.37) * funnelAmt; // 沙占据靠颈部的一段
          var surfY = -fSign * fDepth; // 离颈部 fDepth 的平面（flipped 时在下方 +y）
          var sfg = ctx.createLinearGradient(0, surfY, 0, 0);
          sfg.addColorStop(0, 'rgba(255,236,190,0.85)');
          sfg.addColorStop(0.35, 'rgba(232,188,112,0.85)');
          sfg.addColorStop(1, 'rgba(150,104,44,0.80)');
          ctx.fillStyle = sfg;
          /* 漏斗沙面：中心下陷，两侧略高，边缘随余量收窄 */
          var sandHalf = Math.min(ww * 1.0, lerp(ww * 0.86, ww * 0.20, Math.pow(1 - funnelAmt, 1.4)));
          var dip = ww * (0.14 + 0.10 * funnelAmt) * (0.7 + 0.3 * Math.sin(el / 240));
          var cY = surfY - fSign * dip;
          ctx.beginPath();
          ctx.moveTo(-sandHalf, surfY);
          ctx.quadraticCurveTo(-sandHalf * 0.34, surfY, 0, cY);
          ctx.quadraticCurveTo(sandHalf * 0.34, surfY, sandHalf, surfY);
          ctx.lineTo(ww * 1.1, 0);
          ctx.lineTo(-ww * 1.1, 0);
          ctx.closePath(); ctx.fill();
          /* 沙面凹陷亮/暗双线：表现流动中的沙面正在往里塌 */
          ctx.strokeStyle = 'rgba(255,246,214,0.62)'; ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-sandHalf, surfY);
          ctx.quadraticCurveTo(-sandHalf * 0.34, surfY, 0, cY);
          ctx.quadraticCurveTo(sandHalf * 0.34, surfY, sandHalf, surfY);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(92,58,20,0.30)'; ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-sandHalf * 0.72, surfY + fSign * 2.5);
          ctx.quadraticCurveTo(0, cY + fSign * 2.5, sandHalf * 0.72, surfY + fSign * 2.5);
          ctx.stroke();
          /* 沙面细粒闪烁 */
          for (var fsg = 0; fsg < 16; fsg++) {
            var fxp = (hashF(fsg * 3.7 + 5) * 2 - 1) * sandHalf * 0.86;
            var nrm = 1 - Math.abs(fxp) / (sandHalf * 1.1);
            var fyp = surfY + (cY - surfY) * (nrm * nrm) * 1.04 + (hashF(fsg * 5.3) - 0.3) * Math.max(3, dip * 0.5);
            ctx.fillStyle = 'rgba(255,246,214,' + (0.45 + 0.35 * Math.sin(el / 110 + fsg * 2.1)).toFixed(3) + ')';
            ctx.fillRect(fxp - 1, fyp - 1, 1.8 + (fsg % 2) * 0.7, 1.8 + (fsg % 2) * 0.7);
          }
          ctx.restore();
        }
        /* 接沙球：锥形沙堆 */
        if (pileAmt > 0.012) {
          ctx.save();
          if (pSign < 0) hourglassSandPaths(ww, halfH, topY, botY);
          else hourglassLowerPath(ww, halfH, botY);
          ctx.clip();
          var pDepth = (hh * 0.34) * pileAmt;
          var peakY = -pSign * pDepth;
          var pbg = ctx.createLinearGradient(0, peakY, 0, pBase);
          pbg.addColorStop(0, 'rgba(255,242,200,0.92)');
          pbg.addColorStop(0.4, 'rgba(232,188,112,0.92)');
          pbg.addColorStop(1, 'rgba(146,100,42,0.90)');
          ctx.fillStyle = pbg;
          ctx.beginPath();
          ctx.moveTo(-ww * 0.95, pBase);
          ctx.quadraticCurveTo(-ww * 0.34, pBase - pSign * pDepth * 0.5, 0, peakY);
          ctx.quadraticCurveTo(ww * 0.34, pBase - pSign * pDepth * 0.5, ww * 0.95, pBase);
          ctx.closePath(); ctx.fill();
          /* 沙堆高光 */
          ctx.strokeStyle = 'rgba(255,248,222,0.55)'; ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-ww * 0.28, pBase - pSign * pDepth * 0.45);
          ctx.quadraticCurveTo(0, peakY + pSign * 3, ww * 0.28, pBase - pSign * pDepth * 0.45);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      /* 沙流：逐粒漏下（桌面 180 粒 / 手机 90 粒），中快边慢，带横向抖动 */
      if (flowing && flipDim > 0.4 && pileAmt < 0.96) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        /* 为了在翻转后仍落向屏幕下方，按 flipped 选择本地方向 */
        var dirY = flipped ? -1 : 1;
        var streamEnd = dirY > 0 ? (hh * 0.34 * pileAmt + 8) : -(hh * 0.34 * pileAmt + 8);
        /* 颈部沙芯：一根细而亮的沙线 */
        var sg = ctx.createLinearGradient(0, 0, 0, streamEnd);
        sg.addColorStop(0, 'rgba(255,242,206,0.80)');
        sg.addColorStop(1, 'rgba(236,190,112,0.22)');
        ctx.strokeStyle = sg; ctx.lineWidth = 1.4 + 0.5 * Math.sin(el / 70);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(el / 90) * 1.3, streamEnd); ctx.stroke();
        /* 逐粒沙：数量随性能档位，速度按重力加速，越靠边越慢 */
        var grainN = narrow ? 90 : 180;
        var span = Math.max(6, Math.abs(streamEnd));
        var speed = 1450 + 520 * Math.min(1, pileAmt * 1.6);
        for (var gp = 0; gp < grainN; gp++) {
          var hv = hashF(gp * 3.17 + 0.7);
          var hv2 = hashF(gp * 5.71 + 2.3);
          var edge = Math.pow(Math.abs(hv - 0.5) * 2, 1.6);      // 0 中心 → 1 边缘
          var phase = (el / speed + hv2 + gp * 0.137) % 1;
          var fall = phase * phase * 0.72 + phase * 0.28;         // 重力加速感
          var gy = fall * streamEnd;
          var wob = Math.sin(gp * 2.1 + el / 95 + phase * 5) * (1.2 + edge * 2.2) * (0.35 + phase);
          var spread = (1 - edge * 0.55) * ww * 0.035 * (0.6 + phase);
          var gx = Math.sin(gp * 1.7) * spread + wob;
          var gsz = 1.15 + hv * 1.45 - phase * 0.45;
          if (gy < 0 ? gy < streamEnd : gy > streamEnd) continue;
          ctx.fillStyle = 'rgba(255,' + Math.round(226 + hv * 20) + ',' + Math.round(160 + hv2 * 50) + ',' + (0.50 + 0.45 * (1 - phase * 0.4)).toFixed(3) + ')';
          ctx.fillRect(gx - gsz / 2, gy - gsz / 2, gsz, gsz * 1.25);
          if (gp % 9 === 0) {
            ctx.fillStyle = 'rgba(255,250,230,0.78)';
            ctx.fillRect(gx - 0.6, gy - 0.6, 1.2, 1.2);
          }
        }
        /* 颈口微微扬起的两三粒反溅 */
        for (var sp2 = 0; sp2 < 3; sp2++) {
          var sph = ((el / 520) + sp2 * 0.31) % 1;
          ctx.fillStyle = 'rgba(255,236,190,' + (0.6 * (1 - sph)).toFixed(3) + ')';
          ctx.fillRect((sp2 - 1) * 2.4 + Math.sin(sph * 3.1) * 2, -dirY * sph * 7, 1.3, 1.3);
        }
        ctx.restore();
      }

      /* 落沙锥：粒粒滚落、沿坡滑沙 */
      if (flipDim > 0.4 && pileAmt > 0.015) {
        var pSign2 = flipped ? -1 : 1;
        var pDepth2 = (hh * 0.34) * pileAmt;
        var peakY2 = -pSign2 * pDepth2;
        var pBase2 = pSign2 < 0 ? topY : botY;
        var slopeH = Math.abs(pBase2 - peakY2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var sg2 = 0; sg2 < (narrow ? 22 : 36); sg2++) {
          var sv = hashF(sg2 * 4.3 + 1.9);
          var sv2 = hashF(sg2 * 7.1 + 3.3);
          var sideS = sg2 % 2 ? 1 : -1;
          var sp2p = (el / 760 + sv2 * 4) % 1;
          var along = sp2p;                                   // 0 锥顶 → 1 锥底
          var sx2 = sideS * ww * 0.95 * along;
          var sy2 = pBase2 + pSign2 * (1 - along) * slopeH + pSign2 * 1.5;
          /* 坡面滚动抖动 */
          sy2 += Math.sin(sp2p * 18 + sg2) * 1.1;
          var sa = (0.35 + 0.5 * sv) * (1 - sp2p * 0.55) * Math.min(1, pileAmt * 4);
          ctx.fillStyle = 'rgba(255,232,180,' + sa.toFixed(3) + ')';
          ctx.fillRect(sx2 - 0.9, sy2 - 0.9, 1.5 + sv * 1.2, 1.5 + sv * 1.2);
          if (sg2 % 6 === 0) {
            /* 偶尔一粒滑到坡脚弹一下 */
            var hop = Math.max(0, Math.sin((sp2p - 0.78) / 0.22 * Math.PI)) * (sp2p > 0.78 ? 4.5 : 0);
            ctx.fillStyle = 'rgba(255,246,220,' + (0.7 * (1 - sp2p)).toFixed(3) + ')';
            ctx.fillRect(sideS * ww * 0.80 + (sp2p - 0.78) * 30 * sideS, pBase2 - pSign2 * 2 - hop, 1.3, 1.3);
          }
        }
        ctx.restore();
      }

      /* 沙粒挂壁：上下球内壁残留的 20~30 粒沙，偶尔脱落 */
      if (flipDim > 0.2) {
        ctx.save();
        ctx.globalAlpha = alpha * flipDim * 0.9;
        var neckW2 = ww * 0.16;
        for (var cw = 0; cw < (narrow ? 18 : 28); cw++) {
          var cwv = hashF(cw * 3.3 + 0.4);
          var cwv2 = hashF(cw * 5.9 + 1.7);
          var cSide = cw % 2 ? 1 : -1;
          var cTop = cw % 3 === 0;                         // 分布在上下两个球的壁面
          var cY0 = cTop ? topY : botY;
          var cu = 0.12 + cwv * 0.62;                     // 从球口往颈部
          var cy2 = cTop ? cY0 + (0 - cY0) * cu : cY0 + (0 - cY0) * cu;
          var cwW = lerp(ww, neckW2, Math.pow(cu, 0.72)) * 0.86;
          var cx2 = cSide * (cwW + (cwv2 - 0.5) * ww * 0.05);
          /* 偶尔脱落：沿壁面向下滚一小段后消失淡出 */
          var dropPh = (el / (1900 + cwv * 1400) + cwv2) % 1;
          var dropping = dropPh > 0.86;
          var dropK = dropping ? (dropPh - 0.86) / 0.14 : 0;
          if (dropping) {
            var targetY = cTop ? cy2 - dropK * halfH * 0.18 : cy2 + dropK * halfH * 0.16;
            cy2 = targetY;
            cx2 = cSide * lerp(cwW, cwW * 0.55, dropK);
          }
          var ca = dropping ? (1 - dropK) * (0.55 + cwv2 * 0.4) : (0.32 + cwv2 * 0.45);
          ctx.fillStyle = 'rgba(255,236,190,' + ca.toFixed(3) + ')';
          ctx.fillRect(cx2 - 1, cy2 - 1, 1.6 + cwv * 1.1, 1.6 + cwv * 1.1);
        }
        ctx.restore();
      }

      /* 金框：上下底座与四根弯柱 */
      var capW = ww * 1.16, capH = Math.max(10, hh * 0.032);
      var cg = ctx.createLinearGradient(0, -halfH, 0, -halfH + capH);
      cg.addColorStop(0, '#f0cf8a'); cg.addColorStop(0.45, '#b98640'); cg.addColorStop(1, '#70501f');
      ctx.fillStyle = cg;
      this_roundRect(-capW / 2, -halfH, capW, capH, capH * 0.35); ctx.fill();
      this_roundRect(-capW / 2, halfH - capH, capW, capH, capH * 0.35); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,204,0.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-capW * 0.42, -halfH + capH * 0.35); ctx.lineTo(capW * 0.42, -halfH + capH * 0.35); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-capW * 0.42, halfH - capH * 0.35); ctx.lineTo(capW * 0.42, halfH - capH * 0.35); ctx.stroke();
      /* 四根立柱 */
      for (var st = -1; st <= 1; st += 2) {
        for (var inner = 0; inner < 2; inner++) {
          var px = st * ww * (inner ? 0.90 : 1.03);
          var curve = st * ww * (inner ? 0.22 : 0.26);
          ctx.strokeStyle = inner ? 'rgba(214,172,104,0.75)' : 'rgba(170,126,66,0.85)';
          ctx.lineWidth = inner ? Math.max(2.5, ww * 0.022) : Math.max(3.5, ww * 0.034);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px, -halfH + capH);
          ctx.quadraticCurveTo(px - curve, -halfH * 0.42, px - curve * 0.42, 0);
          ctx.quadraticCurveTo(px - curve, halfH * 0.42, px, halfH - capH);
          ctx.stroke();
        }
        /* 端头金珠 */
        ctx.fillStyle = '#e8c27c';
        ctx.beginPath(); ctx.arc(st * ww * 1.11, -halfH + capH * 0.5, Math.max(3, ww * 0.045), 0, 6.2832); ctx.fill();
        ctx.beginPath(); ctx.arc(st * ww * 1.11, halfH - capH * 0.5, Math.max(3, ww * 0.045), 0, 6.2832); ctx.fill();
      }
      /* 腰部金箍 */
      ctx.fillStyle = 'rgba(232,192,120,0.85)';
      ctx.fillRect(-ww * 0.10, -3, ww * 0.20, 6);
      ctx.restore();
    }
    function drawHourglassCracks(cx, cy, hh, ww, k) {
      if (k <= 0.02) return;
      k = meltClamp(k);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      var halfH = hh / 2;
      var seeds = [[-0.55, -0.22, 0.62, -0.06], [0.42, -0.30, 0.78, 0.10], [-0.30, 0.18, -0.62, 0.40], [0.22, 0.22, 0.60, 0.42], [0, -0.08, 0.10, 0.16]];
      for (var i = 0; i < seeds.length; i++) {
        var sd = seeds[i];
        var x0 = sd[0] * ww, y0 = sd[1] * hh, x1 = sd[2] * ww, y1 = sd[3] * hh;
        var ex = x0 + (x1 - x0) * k, ey = y0 + (y1 - y0) * k;
        ctx.strokeStyle = 'rgba(255,248,226,' + (0.85 * k).toFixed(3) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        var mx = (x0 + ex) / 2 + (hashF(i * 3.3) - 0.5) * 16;
        var my = (y0 + ey) / 2 + (hashF(i * 5.1) - 0.5) * 16;
        ctx.lineTo(mx, my); ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,214,140,' + (0.38 * k).toFixed(3) + ')';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
      }
      ctx.restore();
    }
    function drawLastGrains(el, cx, cy, hh, ww, alpha) {
      if (alpha <= 0.01) return;
      var t0 = T_RIFT + 40, t1 = T_OPEN;
      var span = Math.max(1, t1 - t0);
      for (var i = 0; i < 3; i++) {
        var delay = i * 0.24;
        var p = (el - t0 - delay * span * 0.5) / (span * 0.68);
        if (p < 0 || p > 1) continue;
        var eased = p * p * (3 - 2 * p) * 0.55 + p * 0.45;
        var y = cy + 6 + eased * hh * 0.36;
        var x = cx + Math.sin(el / 220 + i * 2.1) * 2.5;
        var r = (narrow ? 3.4 : 4.8) - i * 0.5;
        altGlow(x, y, r * 6, [255, 230, 170], 0.55 * alpha);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,246,214,' + (0.95 * alpha).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,250,1)';
        ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.4, 0, 6.2832); ctx.fill();
        ctx.restore();
      }
    }
    function drawHourglassShatter(el, cx, cy, hh, ww, age) {
      if (age < 0) return;
      var k = meltEaseOut(meltClamp(age / 0.45));
      var fade = 1 - meltClamp((age - 0.18) / 0.72);
      if (fade <= 0.01) return;
      ctx.save();
      /* 中心爆闪与金环 */
      altGlow(cx, cy, Math.min(W, H) * (0.28 + 0.42 * k), [255, 222, 150], fade * fade * 0.85);
      var rr = Math.min(W, H) * 0.06 + k * Math.max(W, H) * 0.42;
      altRing(cx, cy, rr, rr * 0.86, [255, 228, 164], fade * 0.8, 3.0 * fade + 0.6);
      altRing(cx, cy, rr * 0.72, rr * 0.58, [255, 246, 214], fade * 0.5, 1.5);
      /* 金沙炸散 */
      ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 46; i++) {
        var sd = hashF(i * 3.3 + 1.2);
        var a = sd * 6.2832;
        var d = (0.1 + hashF(i * 5.7) * 0.55) * Math.max(W, H) * k;
        var x = cx + Math.cos(a) * d;
        var y = cy + Math.sin(a) * d * 0.86 + k * 60 * (i % 3 === 0 ? 0.4 : 0);
        var ss = (2 + sd * 3) * (0.4 + 0.6 * fade);
        ctx.fillStyle = i % 4 === 0 ? 'rgba(255,252,232,' + (0.9 * fade).toFixed(3) + ')' : 'rgba(255,218,146,' + (0.86 * fade).toFixed(3) + ')';
        ctx.fillRect(x - ss / 2, y - ss / 2, ss, ss);
      }
      /* 玻璃碎片 & 金框断块 */
      for (var s = 0; s < 18; s++) {
        var sa = hashF(s * 4.1 + 2.2) * 6.2832 + 0.3;
        var sd2 = hashF(s * 6.3 + 1.1);
        var sx = cx + Math.cos(sa) * ww * 0.55 * (0.3 + 0.7 * sd2) + Math.cos(sa) * k * Math.max(W, H) * (0.12 + 0.24 * sd2);
        var sy = cy + Math.sin(sa) * hh * 0.36 * (0.3 + 0.7 * sd2) + Math.sin(sa) * k * Math.max(W, H) * (0.10 + 0.20 * sd2);
        var sz = (narrow ? 8 : 13) + sd2 * (narrow ? 12 : 22);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(sa + age * 3.4 * (s % 2 ? 1 : -1));
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = fade * 0.78;
        ctx.fillStyle = s % 5 === 0 ? '#e2b86c' : 'rgba(255,244,218,0.48)';
        ctx.beginPath();
        ctx.moveTo(-sz, -sz * 0.35); ctx.lineTo(sz * 0.85, -sz * 0.55); ctx.lineTo(sz * 0.25, sz * 0.5); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,246,222,' + (0.6 * fade).toFixed(3) + ')'; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.restore();
      }
      /* 上下金座残片 */
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#c8964a';
      var capW = ww * 1.16, capH = Math.max(10, hh * 0.032);
      ctx.save();
      ctx.translate(cx - k * ww * 0.55, cy - hh * 0.5 - k * hh * 0.12);
      ctx.rotate(-k * 0.35);
      this_roundRect(-capW * 0.5, -capH * 0.5, capW * 0.5, capH, 4); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(cx + k * ww * 0.55, cy + hh * 0.5 + k * hh * 0.12);
      ctx.rotate(k * 0.35);
      this_roundRect(0, -capH * 0.5, capW * 0.5, capH, 4); ctx.fill();
      ctx.restore();
      ctx.restore();
    }

/* ---------- 主动画循环 ---------- */
    var t0 = performance.now(), last = t0;

    function frame(ts) {
      if (myRun !== stageRunId) return;
      var el = ts - t0;
      var dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      if (!(dt > 0)) dt = 0.016;

      /* 拖尾：与帧率解耦的渐隐；压线后留一点金线余晖，但不至于糊屏 */
      var fadeBase = el < 1780 ? 0.92 : (el < T_SUCK ? 0.46 : (el >= T_FIRST ? 0.68 : 0.38));
      var fadeA = 1 - Math.pow(1 - fadeBase, dt * 60);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,' + fadeA.toFixed(4) + ')';
      ctx.fillRect(0, 0, W, H);

      /* 镜头：前 6 秒沿旧鼓点推进；压线时轻推，裂天瞬间重震，金柱落点补脉冲 */
      ctx.save();
      if (el < T_FIRST) {
        var camEm = meltClamp((el - 1300) / Math.max(1, T_SUCK - 1300));
        var zoom = 1 + 0.010 * camEm * camEm + 0.014 * beatPulse * camEm + 0.026 * pullGlow;
        if (zoom > 1.0005) {
          ctx.translate(W / 2, H / 2);
          ctx.scale(zoom, zoom);
          ctx.translate(-W / 2, -H / 2);
        }
        var tremor = camEm * camEm * 1.5;
        var totalShake = shakeAmt * 1.9 + tremor;
        if (totalShake > 0.12) {
          ctx.translate((Math.random() - 0.5) * totalShake * 2, (Math.random() - 0.5) * totalShake * 2);
          if (shakeAmt > 0.12) shakeAmt *= Math.pow(0.004, dt);
        }
      } else {
        var heartNow = heartPulseAt(el);
        var zoomIn = meltEaseIO(meltClamp((el - T_FIRST) / 480));
        var burstK = meltEaseOut(meltClamp((el - T_RIFT) / 520));
        var boardK = meltEaseIO(meltClamp((el - T_BEAM) / 320));
        var postZoom = 1 + 0.016 * zoomIn + 0.036 * burstK + 0.012 * boardK;
        if (fxMode !== 0) postZoom += 0.022 * pulseDecay(el, T_OPEN, 460);
        ctx.translate(W / 2, H / 2);
        ctx.scale(postZoom, postZoom);
        ctx.translate(-W / 2, -H / 2);
        var postShake = 0.65 * heartNow + 1.0 * meltClamp((el - T_HUSH) / 400);
        postShake += 11.5 * pulseDecay(el, T_RIFT, 560);
        postShake += 4.6 * pulseDecay(el, T_RIFT + 90, 460);
        for (var bi2 = 0; bi2 < beamHits.length; bi2++) postShake += 4.4 * pulseDecay(el, beamHits[bi2], 300);
        postShake += 6.5 * pulseDecay(el, T_HIT, 320);
        if (fxMode !== 0) {
          postShake += 11.5 * pulseDecay(el, T_OPEN, 560) + 4.2 * pulseDecay(el, T_OPEN + 110, 420);
          postShake += altExtraShake(el);
        }
        if (postShake > 0.12) {
          ctx.translate((Math.random() - 0.5) * postShake * 2, (Math.random() - 0.5) * postShake * 2);
        }
      }

      if (fxMode === 0) {
        drawAmbient(el);
        if (el < T_FIRST) {
          drawFocusVignette(el);
          drawSigil(el, el > T_PULL ? meltClamp((el - T_PULL) / Math.max(1, T_SUCK - T_PULL)) : 0);
        }
        drawCandidates(el, dt);
        drawBrush(el);

        if (el >= T_FIRST && el < T_RIFT) drawLinePhase(el);
        if (el >= T_RIFT) drawRiftPhase(el);
      } else {
        drawAltBackground(el);
        drawAltAmbient(el);
        drawAltPoolMotes(el);
        if (el < T_FIRST) {
          drawFocusVignette(el);
          drawAltPrelude(el);
        }
        drawCandidates(el, dt);
        if (el >= T_FIRST) drawAltClimax(el);
      }

      /* 金池光粒：绕池旋转 → 被压进竖直线；裂开后改由喷涌金屑接管 */
      if (fxMode === 0 && el < T_RIFT) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var heartP = heartPulseAt(el);
        var partCharge = el > T_POUR ? meltClamp((el - T_POUR) / (T_FIRST - T_POUR)) : 0;
        var partPull = el > T_PULL ? meltClamp((el - T_PULL) / Math.max(1, T_SUCK - T_PULL)) : 0;
        for (var k = 0; k < parts.length; k++) {
          var p = parts[k];
          var x, y, alpha, size = p.size;
          if (el < T_FIRST) {
            var op0 = poolOrbit(p, el);
            x = op0[0]; y = op0[1];
            alpha = (0.40 + 0.16 * partCharge + 0.16 * partPull) * meltClamp(el / 420);
          } else {
            var op1 = poolOrbit(p, T_FIRST);
            var pk = meltEaseOut(meltClamp((el - T_FIRST - p.rel * 170) / 360));
            var txp = poolCx + Math.sin(p.ph * 3.1) * (1.2 + p.r);
            var typ = lineTop + 10 + (lineBot - lineTop - 20) * p.ord;
            x = op1[0] + (txp - op1[0]) * pk;
            y = op1[1] + (typ - op1[1]) * pk;
            alpha = (0.42 - 0.24 * pk) * (0.82 + 0.34 * heartP * pk);
            size = p.size * (1 - 0.32 * pk);
          }
          if (alpha <= 0.012) continue;
          ctx.globalAlpha = alpha > 1 ? 1 : alpha;
          var d = size * 4.0;
          ctx.drawImage(sprites[p.ci], x - d * 0.5, y - d * 0.5, d, d);
        }
        ctx.restore();
      }

      if (rush && el >= rushStart && el <= T_FIRST - 80) {
        try { window.XY_NY.drawNameRush(ctx, rush, el - rushStart); } catch (e) { /* 单帧异常不影响主流程 */ }
      }

      ctx.globalAlpha = 1;
      ctx.restore();
      if (el >= T_END) {
        if (myRun === stageRunId) finishRound(true);
        return;
      }
      stageRaf = requestAnimationFrame(frame);
    }
    stageRaf = requestAnimationFrame(frame);
  }

      function finishRound(fromShow) {
    clearTimeout(timer);
    rolling = false;
    var wasSkipped = skipFlag;
    skipFlag = false;
    var meltIn = !!fromShow && !wasSkipped;
    clearStageRun();
    hideStage();

    var w = pending;
    pending = null;
    if (!w) return;
    w.winners.forEach(function (p) { p.drawn = true; });
    /* 抽完即清空内定，不留痕迹 */
    people.forEach(function (p) { p.rigged = false; });
    currentWinners = w.winners;
    records.unshift({ ts: Date.now(), prize: w.prize, winners: w.winners.map(displayName) });

    render();
    showBigScreen(w.winners, w.prize, { melt: meltIn, fx: w.fx || '0' });
  }

  function skip() {
    if (!rolling) return;
    skipFlag = true;
    clearTimeout(timer);
    finishRound();
  }

  /* ---------------- 滚动抽奖层 ---------------- */
  function showStage() {
    var st = $('stage');
    clearTimeout(stageHideTimer);
    st.hidden = false;
    st.classList.remove('out');
    document.body.style.overflow = 'hidden';
  }
  function hideStage() {
    var st = $('stage');
    st.classList.add('out');
    clearTimeout(stageHideTimer);
    stageHideTimer = setTimeout(function () { st.hidden = true; }, 380);
  }

  /* ---------------- 中奖大屏 ---------------- */
/* 羊年大屏名单：七套各自载体，姓名一律横排，长名自动收字号、按“·”最多两行 */
var NY_CN = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾'];
function nySizeCls(dn) {
  var l = Array.from ? Array.from(dn).length : dn.length;
  return l > 12 ? ' ny-xlong' : (l > 8 ? ' ny-long' : '');
}
function nyBitsHTML() {
  return '<span class="ny-bits" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
}
function nyInkNameHTML(dn, brk) {
  var chars = Array.from ? Array.from(dn) : dn.split('');
  var out = '', ci = 0;
  for (var i = 0; i < chars.length; i++) {
    if (i === brk) out += '<br>';
    var ch = chars[i];
    out += '<span class="ny-ch' + (ch === '·' ? ' dot' : '') + '" style="--ci:' + ci + '">' + esc(ch) + '</span>';
    ci++;
  }
  return out;
}
function nyWinnersHTML(winners, fxId, n, many, base, step) {
  return winners.map(function (p, i) {
    var d = (base + i * step).toFixed(3);
    var dn = displayName(p);
    var safe = esc(dn);
    var sz = nySizeCls(dn);
    var two = safe;
    var dotIdx = safe.indexOf('·');
    if (dotIdx > -1 && dn.length > 7) two = '<span class="ny-line1">' + safe.slice(0, dotIdx + 1) + '</span><br>' + safe.slice(dotIdx + 1);
    var no = pad(i + 1), cn = NY_CN[i] || String(i + 1);
    var longBreak = (dn.indexOf('·') > -1 && dn.length > 7) ? dn.indexOf('·') + 1 : -1;
    if (fxId === '9') {
      return '<div class="bs-card ny9-row' + sz + '" style="--d:' + d + 's">' +
        '<span class="ny9-eave" aria-hidden="true"></span>' +
        '<span class="ny9-cap">第' + cn + '位</span>' +
        '<span class="ny9-cut" aria-hidden="true"></span>' +
        '<span class="ny-slot">待 揭</span>' +
        '<span class="bs-name">' + two + '</span>' +
        '<span class="bs-stamp ny9-stamp">中奖</span>' +
        nyBitsHTML() +
        '</div>';
    }
    if (fxId === '10') {
      return '<div class="bs-card ny10-row' + sz + '" style="--d:' + d + 's">' +
        '<span class="ny10-oil" aria-hidden="true"></span>' +
        '<span class="ny10-no">' + no + '</span>' +
        '<span class="ny10-grill" aria-hidden="true"><i></i><i></i><i></i></span>' +
        '<span class="ny-slot">待 揭</span>' +
        '<span class="bs-name">' + two + '</span>' +
        '<span class="ny10-dots" aria-hidden="true"></span>' +
        '<span class="bs-stamp ny10-stamp">中奖</span>' +
        nyBitsHTML() +
        '</div>';
    }
    if (fxId === '11') {
      return '<div class="bs-card ny11-row' + sz + '" style="--d:' + d + 's">' +
        '<span class="ny11-stroke" aria-hidden="true"></span>' +
        '<span class="ny11-no">题名 · ' + no + '</span>' +
        '<span class="ny-slot">待 题</span>' +
        '<span class="bs-name">' + nyInkNameHTML(dn, longBreak) + '</span>' +
        '<span class="ny11-drop" aria-hidden="true"></span>' +
        '<span class="ny11-seal">中奖</span>' +
        nyBitsHTML() +
        '</div>';
    }
    if (fxId === '12') {
      return '<div class="bs-card ny12-ticket' + sz + '" style="--d:' + d + 's">' +
        '<span class="ny12-stub"><i>丁未</i><b>' + no + '</b></span>' +
        '<span class="ny12-main">' +
          '<span class="ny12-punch" aria-hidden="true"></span>' +
          '<span class="ny12-route">2027 · 元旦号 · 羊角帆船</span>' +
          '<span class="ny-slot">待 检</span>' +
          '<span class="bs-name">' + two + '</span>' +
          '<span class="ny12-route ny12-route2">凭票入席 · 对号入座</span>' +
          '<span class="ny12-seat">SEAT ' + no + '</span>' +
          '<span class="ny12-wave" aria-hidden="true"></span>' +
        '</span>' +
        '<span class="ny12-round">中<br>奖</span>' +
        nyBitsHTML() +
        '</div>';
    }
    if (fxId === '13') {
      return '<div class="bs-card ny13-plaque' + (i % 2 ? ' alt' : '') + sz + '" style="--d:' + d + 's">' +
        '<span class="ny13-rope" aria-hidden="true"></span>' +
        '<span class="ny13-grain" aria-hidden="true"></span>' +
        '<span class="bs-no">NO.' + no + '</span>' +
        '<span class="ny-slot">待 刻</span>' +
        '<span class="bs-name">' + two + '</span>' +
        '<span class="bs-stamp ny13-brand">中奖</span>' +
        nyBitsHTML() +
        '</div>';
    }
    if (fxId === '14') {
      var brk14 = (dn.indexOf('·') > -1 && dn.length > 7) ? dn.indexOf('·') + 1 : -1;
      var chars = Array.from ? Array.from(dn) : dn.split('');
      var cells = '', ci14 = 0;
      for (var k14 = 0; k14 < chars.length; k14++) {
        if (k14 === brk14) cells += '<i class="ny14-br" aria-hidden="true"></i>';
        var isDot = chars[k14] === '·';
        cells += '<span class="ny14-char' + (isDot ? ' dot' : '') + '" style="--ci:' + ci14 + '">' + esc(chars[k14]) + '</span>';
        ci14++;
      }
      return '<div class="bs-card ny14-row' + sz + '" style="--d:' + d + 's">' +
        '<span class="ny14-no">' + no + '</span>' +
        '<span class="ny14-cells">' + cells + '</span>' +
        '<span class="ny14-status">中奖</span>' +
        nyBitsHTML() +
        '</div>';
    }
    if (fxId === '15') {
      return '<div class="bs-card ny15-seat' + sz + '" style="--d:' + d + 's">' +
        '<span class="ny15-fold" aria-hidden="true"></span>' +
        '<span class="ny15-plate">席签 · ' + no + '</span>' +
        '<span class="ny-slot">待 绣</span>' +
        '<span class="bs-name">' + two + '</span>' +
        '<span class="ny15-seal">中奖</span>' +
        nyBitsHTML() +
        '</div>';
    }
    return '';
  }).join('');
}
function showBigScreen(winners, prize, opts) {
    clearAllBigTimers();
    var melt = !!(opts && opts.melt);
    var fxId = (opts && opts.fx != null) ? String(opts.fx) : '0';
    var isNy = isNyFx(fxId);
    var reduceMotion = false;
    try { reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduceMotion = false; }
    if (!isNy) sfxWin();
    $('bsPrize').textContent = prize;
    $('bsDate').textContent = fmtDate(Date.now());
    $('bsLabel').textContent = '恭 喜 中 奖 · ' + winners.length + ' 位';
    var bsRoundEl = $('bsRound');
    if (bsRoundEl) bsRoundEl.textContent = records.length || 1;

    var box = $('bsWinners');
    var many = winners.length > 6;
    var n = Math.min(6, winners.length);
    /* 天裂开榜：卡片从金柱落点炸出，快速归位；节奏随人数联动，正式名单只出现这一次 */
    var STEP = { 1: 0.14, 2: 0.12, 3: 0.09, 4: 0.075, 5: 0.06, 6: 0.055 };
    var NY_STEP = { 9: 0.070, 10: 0.072, 11: 0.074, 12: 0.072, 13: 0.070, 14: 0.074, 15: 0.074 };
    var step = isNy ? (NY_STEP[fxId] || 0.09) : (STEP[n] || 0.09);
    var base = isNy ? 0.08 : (melt ? 0.30 : 0.45);
    box.className = 'bs-winners n' + n + (many ? ' many' : '') + (melt && !isNy ? ' spit' : '') + (isNy ? ' ny-list ny-fx' + fxId : '');
    if (isNy) {
      box.innerHTML = nyWinnersHTML(winners, fxId, n, many, base, step);
    } else {
      box.innerHTML = winners.map(function (p, i) {
        var d = (base + i * step).toFixed(3);
        var dn = displayName(p);
        var label = esc(dn);
        /* 三列以上时在网名与备注之间的「·」处换行，两行各自完整，不硬断字 */
        if (n >= 3 && dn.indexOf('·') > -1 && dn.length > 7) {
          label = label.replace('·', '<br>');
        } else if (n === 1 && dn.indexOf('·') > -1 && dn.length > 6) {
          label = label.replace('·', '<br>·');
        }
        return '<div class="bs-card" style="--d:' + d + 's">' +
          '<span class="bs-no">NO.' + pad(i + 1) + '</span>' +
          '<span class="bs-stamp">中<br>奖</span>' +
          '<span class="bs-name">' + label + '</span>' +
          '<span class="bs-sheen" aria-hidden="true"></span>' +
          '</div>';
      }).join('');
    }

    var bsEl = $('bigscreen');
    bsEl.setAttribute('data-fx', fxId);
    bsEl.style.setProperty('--bd', base.toFixed(2) + 's');
    bsEl.classList.remove('ny-v10', 'ny-finale', 'ny-single', 'ny-skip');
    bsEl.classList.toggle('melt-in', melt);
    bsEl.classList.toggle('rift-in', melt && !isNy);
    bsEl.classList.toggle('ny-in', isNy);
    if (isNy) {
      bsEl.classList.add('ny-v10');
      if (winners.length === 1) bsEl.classList.add('ny-single');
      if (!melt || reduceMotion) bsEl.classList.add('ny-skip');
      void bsEl.offsetWidth;
    }

    /* 天裂金榜背景：每次开屏重建动画，避免上一次的动画状态残留 */
    var riftBg = $('bsRiftBg');
    if (riftBg) {
      riftBg.classList.remove('on');
      if (melt && !isNy) {
        void riftBg.offsetWidth;
        riftBg.classList.add('on');
      }
    }

    var vw = window.innerWidth, vh = window.innerHeight;
    var hand = $('bsHandoff');
    if (hand) { hand.hidden = true; hand.classList.remove('on'); }

    var bsBody = document.querySelector('.bs-body');
    if (bsBody) bsBody.classList.toggle('has-many', many);
    /* 羊年大屏：背景从舞台最后一帧里化出来，舞台压在大屏透明底后面直到新底铺满，避免闪出抽奖台页面 */
    if (isNy && melt && !reduceMotion) {
      var stKeep = $('stage');
      if (stKeep) { clearTimeout(stageHideTimer); stKeep.hidden = false; stKeep.classList.remove('out'); }
    }
    bsEl.hidden = false;
    if (isNy && melt && !reduceMotion) {
      clearTimeout(stageHideTimer);
      stageHideTimer = setTimeout(function () {
        var stDone = $('stage');
        if (stDone) stDone.hidden = true;
      }, 440);
    }
    document.body.style.overflow = 'hidden';
    if (!isNy) beginControls();

    /* 金柱落点 → 卡片落位：旧光柱特效才需要量落点飞入；羊年七套由各自主题入场动画直接落位 */
    if (melt && !isNy) {
      var cards = box.children;
      var cardRects = [];
      var ci;
      for (ci = 0; ci < cards.length; ci++) cards[ci].style.animation = 'none';
      for (ci = 0; ci < cards.length; ci++) cardRects.push(cards[ci].getBoundingClientRect());
      for (ci = 0; ci < cards.length; ci++) {
        var cr = cardRects[ci];
        var tg = (riftTargets && riftTargets[ci]) ? riftTargets[ci] : { x: vw * 0.5, y: vh * 0.32 };
        var ddx = tg.x - (cr.left + cr.width / 2);
        var ddy = tg.y - (cr.top + cr.height / 2);
        cards[ci].style.animation = '';
        cards[ci].style.setProperty('--sx', ddx.toFixed(1) + 'px');
        cards[ci].style.setProperty('--sy', ddy.toFixed(1) + 'px');
        cards[ci].style.setProperty('--sr', ((ci % 2 ? 1 : -1) * (4 + ci * 1.5)) + 'deg');
      }
    }

    /* 暗场压到位，让金榜光门与卡片成为唯一亮点 */
    var dim = $('bsDim');
    if (dim) { dim.classList.add('on'); dim.classList.toggle('ny-dim', isNy); }
    document.body.classList.add('big-open');
    seedStardust();

    rainT0 = isNy ? (performance.now() + 9999999) : (performance.now() + Math.max(0, base - 0.10) * 1000);
    /* 大屏余波：旧光柱特效扩散一圈光环；羊年七套各自有自己的装饰与卡片入场 */
    if (!isNy) bset(riftAfterglow, Math.round((base - 0.12) * 1000));
    /* v10 揭榜仪式：背景承接 → 空白留拍 → 逐位成形落章 → 收束定格 */
    if (isNy) {
      var nySingle = winners.length === 1;
      var nyT0 = nySingle ? 0.66 : 0.58;
      var nyBeat = nySingle ? 1.05 : 0.40;
      var nySlow = (fxId === '11' || fxId === '14');
      var nySealLead = nySingle ? (nySlow ? 0.60 : 0.52) : (nySlow ? 0.33 : 0.26);
      var nyFinalAt = nyT0 + (winners.length - 1) * nyBeat + nySealLead + 0.10;
      if (!melt || reduceMotion) {
        bsEl.classList.add('ny-finale');
        beginControls();
      } else {
        winners.forEach(function (_, i) {
          var at = nyT0 + i * nyBeat;
          bset(function () {
            var el = box.children[i];
            if (el) el.classList.add('on');
            sfxNyName(fxId);
          }, Math.round(at * 1000));
          bset(function () {
            var el = box.children[i];
            if (el) el.classList.add('seal');
            sfxNySeal(fxId, nySingle || i === winners.length - 1);
            if (fx && el && el.getBoundingClientRect) {
              var r = el.getBoundingClientRect();
              var gy = r.top + r.height * 0.52;
              var gxL = Math.max(18, r.left - 14);
              var gxR = Math.min(vw - 18, r.right + 14);
              var nStar = nySingle ? 6 : 3;
              starBurst(fx.width * gxL / Math.max(1, vw), fx.height * gy / Math.max(1, vh), nStar);
              starBurst(fx.width * gxR / Math.max(1, vw), fx.height * gy / Math.max(1, vh), nStar);
            }
          }, Math.round((at + nySealLead) * 1000));
        });
        bset(function () {
          bsEl.classList.add('ny-finale');
          sfxNyFinale(fxId);
          beginControls();
        }, Math.round(nyFinalAt * 1000));
      }
    } else if (melt) {
      var bTargets = riftTargets && riftTargets.length ? riftTargets : [{ x: vw * 0.5, y: vh * 0.5 }];
      /* 裂缝中心与各金柱落点同时炸金屑、星芒，卡片随即从落点成形 */
      bset(function () {
        confettiBurst(vw * 0.5, vh * 0.47, winners.length === 1 ? 48 : 22);
        if (fx) starBurst(fx.width * 0.5, fx.height * 0.47, winners.length === 1 ? 22 : 10);
      }, 70);
      for (var ti = 0; ti < bTargets.length; ti++) {
        (function (tg, idx) {
          bset(function () {
            confettiBurst(tg.x, tg.y, winners.length === 1 ? 64 : (idx === 0 ? 34 : 24));
            if (fx) starBurst(fx.width * tg.x / Math.max(1, vw), fx.height * tg.y / Math.max(1, vh), winners.length === 1 ? 24 : 12);
          }, Math.round((base + idx * step) * 1000) + 30);
        })(bTargets[ti], ti);
      }
    } else {
      bset(confettiBurst, Math.round((base + 0.02) * 1000));
      if (fx) {
        bset(function () { starBurst(fx.width * 0.5, fx.height * 0.5, 12); }, Math.round((base + 0.02) * 1000));
      }
    }

    /* 每张卡落定的瞬间补一次星屑与轻响，和落位节奏对齐（羊年七套已在上面按自己的入场节奏补过） */
    if (!isNy) winners.forEach(function (_, i) {
      bset(function () {
        var el = box.children[i];
        if (el && el.getBoundingClientRect) {
          var r = el.getBoundingClientRect();
          var cx = r.left + r.width / 2;
          var cy = r.top + Math.min(r.height * 0.5, 220);
          confettiBurst(cx, cy, 20);
          starBurst(cx, cy, 5);
        }
        if (soundOn) sfxTick();
      }, Math.round((base + i * step) * 1000) + (melt ? 460 : 60));
    });
  }

  function closeBigScreen() {
    clearAllBigTimers();
    $('bigscreen').hidden = true;
    $('bigscreen').classList.remove('melt-in');
    $('bigscreen').classList.remove('rift-in');
    $('bigscreen').classList.remove('ny-in');
    $('bigscreen').classList.remove('ny-v10', 'ny-finale', 'ny-single', 'ny-skip');
    var riftBg = $('bsRiftBg');
    if (riftBg) riftBg.classList.remove('on');
    var hand = $('bsHandoff');
    if (hand) { hand.hidden = true; hand.classList.remove('on'); }
    var box = $('bsWinners');
    if (box) { box.classList.remove('spit'); box.classList.remove('many'); }
    var bsBody = document.querySelector('.bs-body');
    if (bsBody) bsBody.classList.remove('has-many');
    document.body.style.overflow = '';
    document.body.classList.remove('big-open');
    stopControls();
    stopFx();
    stopDragon();
    var dim = $('bsDim');
    if (dim) { dim.classList.remove('on'); dim.classList.remove('ny-dim'); }
    $('bsCtrl').classList.remove('show');
    $('bsTip').classList.remove('show');
  }

    function beginControls() {
    var ctrl = $('bsCtrl');
    var tip = $('bsTip');
    clearTimeout(controlTimer);
    setTimeout(function () { ctrl.classList.add('show'); tip.classList.add('show'); }, 700);
    controlTimer = setTimeout(function () {
      ctrl.classList.remove('show');
      tip.classList.remove('show');
    }, 7000);
  }
  function stopControls() { clearTimeout(controlTimer); }

  /* ---------------- 金箔彩纸 ---------------- */
  var cv = $('confetti');
  var ctx = cv ? cv.getContext('2d') : null;
  var bits = [];

  function sizeCanvas() {
    if (!cv) return;
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);

  function confettiBurst(x, y, count) {
    if (!ctx) return;
    var colors = ['#f2d79f', '#d9a862', '#fbeed0', '#c58f45', '#fff6e2', '#a8762e', '#e0704b'];
    var cx = (typeof x === 'number') ? x : cv.width * (0.25 + Math.random() * 0.5);
    var cy = (typeof y === 'number') ? y : cv.height * (0.18 + Math.random() * 0.34);
    var n = count || 90;
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 3 + Math.random() * 7;
      var round = Math.random() < 0.28;
      bits.push({
        x: cx, y: cy,
        w: round ? Math.random() * 4 + 2 : Math.random() * 5 + 3,
        h: round ? Math.random() * 4 + 2 : Math.random() * 11 + 5,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 4,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.25,
        a: 1,
        round: round,
        life: 90 + Math.random() * 70,
        c: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  function confettiRain() {
    if (!ctx) return;
    var colors = ['#f2d79f', '#d9a862', '#fbeed0', '#c58f45', '#e0704b'];
    bits.push({
      x: Math.random() * cv.width,
      y: -20 - Math.random() * 100,
      w: Math.random() * 4 + 2,
      h: Math.random() * 8 + 4,
      vx: (Math.random() - 0.5) * 1.2,
      vy: Math.random() * 2 + 1.6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.08,
      a: 1,
      round: Math.random() < 0.3,
      life: 300,
      c: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  /* 彩屑雨只在开奖后几秒内落，平时不持续生成，避免长期占用一整个全屏 canvas */
  var rainT0 = -1e9;
  var bsEl = null;
  (function loop() {
    if (!ctx) return;
    if (!bsEl) bsEl = $('bigscreen');
    var bigOpen = bsEl && !bsEl.hidden;
    if (bigOpen && performance.now() >= rainT0 && performance.now() - rainT0 < 3600 && Math.random() < 0.22) confettiRain();
    if (bits.length) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (var i = bits.length - 1; i >= 0; i--) {
        var b = bits[i];
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.09;
        b.vx *= 0.99;
        b.rot += b.vr;
        b.life--;
        if (b.y > cv.height + 40 || b.life <= 0) { bits.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, b.life / 60)) * b.a;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.c;
        if (b.round) {
          ctx.beginPath();
          ctx.arc(0, 0, b.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        }
        ctx.restore();
      }
    }
    requestAnimationFrame(loop);
  })();

  /* ---------------- 金龙 · 星芒特效层 ---------------- */
  var fx = $('fxLayers');
  var fctx = fx ? fx.getContext('2d') : null;
  var fxRAF = 0;
  var fxStars = [];

  function sizeFx() {
    if (!fx) return;
    fx.width = window.innerWidth;
    fx.height = window.innerHeight;
  }
  sizeFx();
  window.addEventListener('resize', sizeFx);

  function reduceMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* 一颗四尖星芒 */
  function drawStar(g, x, y, r, rot, alpha) {
    if (alpha <= 0) return;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    var grd = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
    grd.addColorStop(0, 'rgba(255,252,242,' + (0.9 * alpha) + ')');
    grd.addColorStop(0.34, 'rgba(242,215,159,' + (0.42 * alpha) + ')');
    grd.addColorStop(1, 'rgba(217,168,98,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, r * 2.6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,250,236,' + (0.85 * alpha) + ')';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-r, 0); g.lineTo(r, 0);
    g.moveTo(0, -r); g.lineTo(0, r);
    g.stroke();
    g.restore();
  }

  function starBurst(x, y, count) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 0.35 + Math.random() * 0.9;
      fxStars.push({
        x: x, y: y,
        vx: Math.cos(ang) * spd * 90,
        vy: Math.sin(ang) * spd * 90,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 3,
        r: 5 + Math.random() * 9,
        born: performance.now(),
        life: 620 + Math.random() * 380
      });
    }
  }

  /* 天裂开榜后的余韵：一道从榜单上方荡开的轻冲击 + 星芒飘散 */
  function riftAfterglow() {
    if (!fctx || reduceMotion()) return;
    cancelAnimationFrame(fxRAF);
    fctx.clearRect(0, 0, fx.width, fx.height);
    var W = fx.width, H = fx.height;
    var DUR = 1500;
    var t0 = performance.now();
    fxStars = [];

    function frame(now) {
      var el = now - t0;
      fctx.clearRect(0, 0, W, H);
      if (el > DUR) { fxRAF = 0; fctx.globalCompositeOperation = 'source-over'; fctx.globalAlpha = 1; return; }
      fctx.globalCompositeOperation = 'lighter';
      fctx.globalAlpha = 1;

      /* 一道克制的余波 */
      var p = el / 900;
      if (p > 0 && p < 1) {
        var rad = 80 + (Math.max(W, H) * 0.36 - 80) * (1 - Math.pow(1 - p, 3));
        var cx = W * 0.5, cy = H * 0.42;
        fctx.strokeStyle = 'rgba(242,215,159,1)';
        fctx.globalAlpha = (1 - p) * 0.3;
        fctx.lineWidth = 1.8 * (1 - p) + 0.4;
        fctx.beginPath(); fctx.ellipse(cx, cy, rad, rad * 0.72, 0, 0, Math.PI * 2); fctx.stroke();
        fctx.globalAlpha = 1;
      }

      /* 星芒迸射 */
      for (var i = fxStars.length - 1; i >= 0; i--) {
        var st = fxStars[i];
        var age = now - st.born;
        if (age > st.life) { fxStars.splice(i, 1); continue; }
        var pr = age / st.life;
        var px = st.x + st.vx * pr * 0.9;
        var py = st.y + st.vy * pr * 0.9 + 40 * pr * pr;
        fctx.globalAlpha = 1;
        drawStar(fctx, px, py, st.r * (1 - pr * 0.55), st.rot + st.vr * pr, Math.max(0, 1 - pr));
      }
      fctx.globalAlpha = 1;

      fxRAF = requestAnimationFrame(frame);
    }
    fxRAF = requestAnimationFrame(frame);
  }

  function stopFx() {
    cancelAnimationFrame(fxRAF);
    fxRAF = 0;
    fxStars = [];
    if (fctx) {
      fctx.globalCompositeOperation = 'source-over';
      fctx.clearRect(0, 0, fx.width, fx.height);
    }
  }

  var dragonTimer = 0;
  var dragonWait = 0;

  /* 开奖过程中的所有延时统一登记，关屏时一次性清掉，
     否则提前关掉大屏，龙与特效还会在后台继续触发 */
  var bigTimers = [];
  function bset(fn, ms) { bigTimers.push(setTimeout(fn, ms)); }
  function clearAllBigTimers() {
    for (var i = 0; i < bigTimers.length; i++) clearTimeout(bigTimers[i]);
    bigTimers = [];
  }
  var dragonWatch = 0;

  /* 金龙视觉收尾：只负责解冻背景 */
  function dragonStill() {
    document.body.classList.remove('dragon-run');
  }

  /* 卡住就重启这条片子，绝不拿静态图顶上 —— 只认会动的龙。
     每条片子只重启一次，第二次仍卡就收尾，不让一张冻住的画面留在屏上 */
  function dragonStall(v) {
    clearInterval(dragonWatch);
    clearTimeout(dragonTimer);
    clearTimeout(dragonWait);
    if (!v) { document.body.classList.remove('dragon-run'); return; }
    if (v.getAttribute('data-retry') === '1') {
      v.classList.remove('play');
      try { v.pause(); } catch (e) {}
      document.body.classList.remove('dragon-run');
      return;
    }
    v.setAttribute('data-retry', '1');
    try { v.currentTime = 0; } catch (e) {}
    try { v.load(); } catch (e) {}
    dragonStart(v);
  }

  function dragonStart(v) {
    clearTimeout(dragonTimer);
    clearTimeout(dragonWait);
    clearInterval(dragonWatch);
    v.classList.remove('lowfx');
    v.classList.add('play');
    document.body.classList.add('dragon-run');

    /* 卡顿判死只有一条：数据已经够了（readyState>=3）却还停在同一帧 450ms。
       缓冲途中时间轴本来就不走，不能算卡；也绝不看帧数 */
    var lastT = -1, moveAt = performance.now();
    dragonWatch = setInterval(function () {
      var now = performance.now();
      if (!v.classList.contains('play') || v.ended) { clearInterval(dragonWatch); return; }
      if (v.currentTime > lastT + 0.002) { lastT = v.currentTime; moveAt = now; }
      if (v.readyState >= 3 && now - moveAt > 450) { dragonStall(v); return; }
    }, 120);

    /* 整条片子放完（约 5 秒）：停在最后一帧，让中奖卡压在龙头上，1.6 秒后再淡出 */
    v.onended = function () {
      clearInterval(dragonWatch);
      clearTimeout(dragonTimer);
      dragonTimer = setTimeout(function () {
        v.classList.remove('play');
        dragonStill();
      }, 1600);
    };
    /* 缓冲只做提示，不判死：等数据够了自然会继续往下走 */
    v.onwaiting = function () { clearTimeout(dragonTimer); };
    v.onplaying = function () { v.classList.remove('lowfx'); };

    var pr = null;
    try { pr = v.play(); } catch (e) { dragonStall(v); return; }
    if (pr && pr.catch) pr.catch(function () { dragonStall(v); });
  }

  function dragonPlay() {
    var v = $('bsDragonVideo');
    clearTimeout(dragonTimer);
    clearTimeout(dragonWait);
    clearInterval(dragonWatch);
    /* 金龙是开奖内容本身，不是装饰：系统开了「减少动效」也照常播。
       没有视频就什么都不做，不再拿静态图冒充 */
    if (!v) return;
    v.removeAttribute('data-retry');
    v.classList.remove('lowfx');
    v.classList.remove('play');
    /* 直接开播，由浏览器自己等缓冲：不再预设「多久出不来就降级」 */
    dragonStart(v);
  }

  function stopDragon() {
    clearTimeout(dragonTimer);
    clearTimeout(dragonWait);
    clearInterval(dragonWatch);
    document.body.classList.remove('dragon-run');
    var v = $('bsDragonVideo');
    if (v) {
      v.onended = null;
      v.onwaiting = null;
      v.onplaying = null;
      v.removeAttribute('data-retry');
      v.classList.remove('play');
      v.classList.remove('lowfx');
      try { v.pause(); } catch (e) {}
    }
  }

  function seedStardust() {
    var el = $('bsStardust');
    if (!el || el.childElementCount) return;
    var out = '';
    var n = window.innerWidth > 900 ? 24 : 16;
    for (var i = 0; i < n; i++) {
      var sz = (1 + Math.random() * 1.8).toFixed(1);
      out += '<i style="left:' + (Math.random() * 100).toFixed(2) + '%;top:' +
        (Math.random() * 100).toFixed(2) + '%;width:' + sz + 'px;height:' + sz +
        'px;animation-delay:' + (Math.random() * 3.6).toFixed(2) + 's"></i>';
    }
    el.innerHTML = out;
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    loadStore();
    initFxUI();
    render();

    /* 按钮波纹 */
    document.querySelectorAll('.btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        var r = btn.getBoundingClientRect();
        var ripple = document.createElement('span');
        ripple.className = 'ripple';
        var size = Math.max(r.width, r.height);
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = (e.clientX - r.left - size / 2) + 'px';
        ripple.style.top = (e.clientY - r.top - size / 2) + 'px';
        btn.appendChild(ripple);
        setTimeout(function () { ripple.remove(); }, 600);
      });
    });

    $('applyNames').onclick = applyNames;

    $('demoNames').onclick = function () {
      $('namesInput').value = [
        '1. 独孤求败 于国辉',
        '2. 小千主义 小千',
        '3. 欣挞蛋 小宇',
        '4. 宇宇 小宇',
        '5. 九点准时睡 刘宣池',
        '6. 小石'
      ].join('\n');
      toast('已填入示例，点「应用名单」生效');
    };

    $('clearNames').onclick = function () {
      $('namesInput').value = '';
      people = [];
      render();
      toast('已清空名单');
    };

    $('resetDrawn').onclick = function () {
      people.forEach(function (n) { n.drawn = false; });
      render();
      toast('已重置中奖标记');
    };

    $('clearRigged').onclick = function () {
      people.forEach(function (n) { n.rigged = false; });
      render();
      toast('已清空内定');
    };

    /* 点击名单筹码：仅内定编辑态可切换，隐藏态点击无反应 */
    $('chips').addEventListener('click', function (e) {
      if (!rigEdit) return;
      var c = e.target && e.target.closest ? e.target.closest('.chip') : null;
      if (!c) return;
      var idx = parseInt(c.getAttribute('data-i'), 10);
      var p = people[idx];
      if (!p || p.drawn) return;
      p.rigged = !p.rigged;
      render();
    });

    /* 音效开关 */
    $('soundToggle').onclick = function () {
      soundOn = !soundOn;
      var b = $('soundToggle');
      b.classList.toggle('off', !soundOn);
      b.querySelector('.st-txt').textContent = '音效 ' + (soundOn ? '开' : '关');
      if (soundOn) sfxTone(880, 0.12, 'sine', 0.05);
    };

    $('drawBtn').onclick = startDraw;
    $('stageSkip').onclick = skip;
    var exportBtn = $('exportPub');
    if (exportBtn) exportBtn.onclick = exportPub;

    var prizeEl = $('prizeInput');
    if (prizeEl) {
      prizeEl.addEventListener('input', function () {
        var hp = $('hostPrize');
        if (hp) hp.textContent = prizeEl.value.trim() || '家宴名额';
      });
    }

    $('bsClose').onclick = closeBigScreen;
    $('bsAgain').onclick = function () {
      closeBigScreen();
      setTimeout(startDraw, 120);
    };
    $('bsCopy').onclick = function () {
      var text = fmtDate(Date.now()) + '「' + ($('bsPrize').textContent || '家宴名额') + '」中奖名单：' + currentWinners.map(displayName).join('、');
      copyText(text).then(function (ok) { toast(ok ? '已复制 · 可直接粘贴到群里' : '复制失败'); });
    };

    $('bigscreen').addEventListener('mousemove', beginControls);
    $('bigscreen').addEventListener('touchstart', beginControls, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (!$('bigscreen').hidden) {
        if (e.key === 'Escape') { closeBigScreen(); }
        return;
      }
      var tag = document.activeElement && document.activeElement.tagName;
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'F2' || (e.code === 'Backquote' && !typing)) {
        e.preventDefault();
        setRigEdit(!rigEdit);
        return;
      }
      if (e.key === 'Escape' && rigEdit) {
        e.preventDefault();
        setRigEdit(false, true);
        return;
      }
      if (e.code === 'Space') {
        if (rolling) { e.preventDefault(); skip(); }
        else if (!typing) { e.preventDefault(); startDraw(); }
      }
    });
  });
})();
