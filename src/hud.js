// ================= 全息 HUD（src/hud.js） =================
// 把关卡里的血条、能量、推进、觉醒换成半透明全息面板（斜切边框、扫描线、发光分格），
// 再加上：射击残弹表、锁定准星（红=射程内 / 绿=射程外）、画面外敌人箭头、右上角雷达。
// 全部画在原来的 2D 叠加画布上，不加 DOM，不影响手机按钮。
const HUD = (function () {
  const CY = '#5ff6ff', RED = '#ff4a5a', AMB = '#ffc23a', GRN = '#5fff9a';
  const RANGE = 45;      // 射程（红锁 / 绿锁的分界）
  const RADAR = 70;      // 雷达显示半径（场景单位）
  let T = 0;
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };

  // 斜切面板：半透明玻璃 + 发光边 + 扫描线 + 角标
  function panel(c, x, y, w, h, u, col, right) {
    const s = 12 * u;
    c.save(); c.beginPath();
    if (right) { c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h); c.lineTo(x + s, y + h); }
    else { c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w - s, y + h); c.lineTo(x, y + h); }
    c.closePath();
    const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, 'rgba(4,16,30,.62)'); g.addColorStop(.5, rgba(col, .14)); g.addColorStop(1, 'rgba(2,8,18,.7)');
    c.fillStyle = g; c.fill();
    c.save(); c.clip(); c.fillStyle = rgba(col, .05); for (let yy = y + ((T * 30 * u) % (4 * u)); yy < y + h; yy += 4 * u) c.fillRect(x, yy, w, 1.2 * u); c.restore();
    c.strokeStyle = rgba(col, .85); c.lineWidth = 1.4 * u; c.shadowColor = col; c.shadowBlur = 8 * u; c.stroke(); c.shadowBlur = 0;
    // 角标
    c.strokeStyle = col; c.lineWidth = 2.6 * u; const k = 10 * u;
    const cx = right ? x + w : x;
    c.beginPath(); c.moveTo(cx, y + k); c.lineTo(cx, y); c.lineTo(cx + (right ? -k : k), y); c.stroke();
    c.restore();
  }
  // 发光分格条
  function cells(c, x, y, w, h, u, r, col, right, ghost, ghostCol) {
    const cw = 7 * u, gap = 2 * u, n = Math.max(1, Math.floor(w / (cw + gap))), on = r * n, gn = (ghost ?? 0) * n;
    c.save(); c.shadowColor = col;
    for (let i = 0; i < n; i++) {
      const xx = right ? x + w - (i + 1) * (cw + gap) : x + i * (cw + gap);
      const skew = 3 * u; c.beginPath(); c.moveTo(xx + skew, y); c.lineTo(xx + cw + skew, y); c.lineTo(xx + cw, y + h); c.lineTo(xx, y + h); c.closePath();
      if (i < on) { const part = Math.min(1, on - i); c.globalAlpha = .35 + .65 * part; c.fillStyle = col; c.shadowBlur = 6 * u; c.fill(); c.shadowBlur = 0; }
      else if (i < gn) { c.globalAlpha = .55; c.fillStyle = ghostCol || '#fff'; c.fill(); }
      else { c.globalAlpha = 1; c.fillStyle = 'rgba(120,200,255,.1)'; c.fill(); }
    }
    c.restore();
  }
  function txt(c, s, x, y, size, col, align = 'left', glow = true, italic = false) {
    c.save(); c.font = `${italic ? 'italic ' : ''}900 ${size}px Arial,"PingFang SC","Microsoft YaHei"`; c.textAlign = align;
    c.lineWidth = Math.max(2, size * .18); c.strokeStyle = 'rgba(0,8,20,.8)'; c.strokeText(s, x, y);
    if (glow) { c.shadowColor = col; c.shadowBlur = size * .5; } c.fillStyle = col; c.fillText(s, x, y); c.restore();
  }

  // ---- 替换：大血条 ----
  function holoBig(c, W, H, u, right, hp, max, disp, en, enMax, sub) {
    const bw = Math.min(W * .44, 560 * u), x = right ? W - 14 * u - bw : 14 * u, y = 12 * u, ph = (en != null ? 50 : 34) * u;
    const col = right ? RED : CY;
    panel(c, x - 4 * u, y - 4 * u, bw + 8 * u, ph, u, col, right);
    const r = Math.max(0, hp / max), rd = Math.max(0, (disp ?? hp) / max);
    const hc = right ? (sub ? RED : r > .5 ? '#ff6a5a' : r > .25 ? AMB : '#ff2a3a') : (r > .5 ? CY : r > .25 ? AMB : RED);
    const lw = 92 * u, bx = right ? x : x + lw, bwid = bw - lw - 6 * u;
    cells(c, bx, y + 4 * u, bwid, 16 * u, u, r, hc, right, rd, right ? '#ffd0d0' : '#ffffff');
    if (sub) { txt(c, sub, right ? x + bw - 6 * u : x + 6 * u, y + 20 * u, 14 * u, '#ffd8dc', right ? 'right' : 'left'); }
    else {
      const lx = right ? x + bw - 6 * u : x + 4 * u, al = right ? 'right' : 'left';
      txt(c, 'HP', lx, y + 9 * u, 9 * u, rgba(col, .9), al, false);
      const low = !right && r < .3 ? (.6 + .4 * Math.sin(T * 10)) : 1;
      c.save(); c.globalAlpha = low; txt(c, String(Math.max(0, Math.round(hp))), lx + (right ? 0 : 2 * u), y + 25 * u, 21 * u, right ? '#ffd8dc' : (r < .3 ? RED : '#e8feff'), al, true, true); c.restore();
    }
    if (en != null) {
      const ey = y + 26 * u, er = Math.max(0, en / enMax);
      txt(c, 'EN', right ? x + bw - 6 * u : x + 4 * u, ey + 10 * u, 9 * u, '#7fc8ff', right ? 'right' : 'left', false);
      cells(c, right ? x : x + 24 * u, ey + 2 * u, (bw - 34 * u) * .75, 8 * u, u, er, '#4fb4ff', right);
      txt(c, String(Math.round(en)), right ? x + 6 * u : x + 26 * u + (bw - 34 * u) * .75 + 6 * u, ey + 10 * u, 10 * u, '#a8dcff', right ? 'left' : 'left', false);
    }
  }

  // ---- 替换：推进 / 觉醒 ----
  function holoBoost(c, W, u) {
    const bw = Math.min(W * .44, 560 * u), x = 14 * u, y = 66 * u, h = 10 * u, w1 = bw * .56, w2 = bw * .4, x2 = x + bw - w2;
    const awk = AWK.t >= 0, hcol = (HEROES[CUR] && HEROES[CUR].col) || '#ff6a3a';
    panel(c, x - 4 * u, y - 4 * u, bw + 8 * u, h + 18 * u, u, awk ? hcol : CY, false);
    const br = BST.g / BST.max;
    cells(c, x + 48 * u, y + 2 * u, w1 - 50 * u, h, u, br, awk ? '#ffffff' : br < .25 ? '#ff8a5a' : CY, false);
    txt(c, 'BOOST', x + 2 * u, y + h + 1 * u, 10 * u, awk ? '#fff' : CY, 'left', false, true);
    const ar = AWK.g / AWK.max, pulse = AWK.ready && !awk ? .6 + .4 * Math.sin(T * 9) : 1;
    c.save(); c.globalAlpha = pulse; cells(c, x2, y + 2 * u, w2 - 4 * u, h, u, ar, awk ? hcol : AWK.ready ? '#ffe04a' : '#c8902a', false); c.restore();
    const l2 = awk ? tr('觉醒中 · R 终极') : AWK.ready ? (LANG === 'en' ? 'AWAKEN READY · R' : '觉醒就绪 · R') : tr('觉醒');
    txt(c, l2, x2 + 2 * u, y + h + 13 * u, 10 * u, AWK.ready || awk ? '#ffe04a' : '#d8b070', 'left', AWK.ready);
  }

  // ---- 残弹表 ----
  function ammo(c, W, H, u) {
    if (typeof AMMO === 'undefined') return; const s = AMMO.st, w = AMMO.wp(); if (!s.max) return;
    const x = Math.max(14 * u, 62 * W / innerWidth), y = 96 * u, pw = 15 * u, ph = 14 * u, gap = 4 * u, tw = 128 * u + s.max * (pw + gap);
    const col = s.n === 0 ? RED : (w.col || CY);
    panel(c, x - 4 * u, y - 4 * u, tw, ph + 20 * u, u, s.n === 0 ? RED : CY, false);
    txt(c, (LANG === 'en' ? w.en : w.name), x + 2 * u, y + 10 * u, 11 * u, '#e8feff', 'left', false);
    txt(c, 'G', x + 2 * u, y + ph + 11 * u, 9 * u, rgba(CY, .8), 'left', false);
    const px0 = x + 108 * u;
    for (let i = 0; i < s.max; i++) {
      const px = px0 + i * (pw + gap), loaded = i < s.n, filling = i === s.n ? s.t / w.reload : 0;
      c.save(); c.beginPath(); c.moveTo(px + 4 * u, y); c.lineTo(px + pw, y); c.lineTo(px + pw - 4 * u, y + ph); c.lineTo(px, y + ph); c.closePath();
      c.fillStyle = 'rgba(120,200,255,.1)'; c.fill(); c.strokeStyle = rgba(CY, .5); c.lineWidth = 1 * u; c.stroke();
      if (loaded) { c.shadowColor = col; c.shadowBlur = 8 * u * (1 + s.reloadFlash); c.fillStyle = col; c.fill(); }
      else if (filling > 0) { c.clip(); c.globalAlpha = .55; c.fillStyle = col; c.fillRect(px, y + ph * (1 - filling), pw, ph * filling); }
      c.restore();
    }
    const cx = px0 + s.max * (pw + gap) + 4 * u;
    txt(c, s.n + '/' + s.max, cx, y + ph - 1 * u, 13 * u, s.n === 0 ? RED : '#e8feff', 'left', true, true);
    if (s.n === 0) { const a = .5 + .5 * Math.sin(T * 12); c.save(); c.globalAlpha = a; txt(c, 'RELOAD', px0, y + ph + 13 * u, 11 * u, RED, 'left', true, true); c.restore(); }
    if (s.empty > 0) { c.save(); c.globalAlpha = s.empty; txt(c, LANG === 'en' ? 'OUT OF AMMO' : '弹药耗尽！', W / 2, H * .62, 22 * u, RED, 'center', true, true); c.restore(); }
  }

  // ---- 锁定准星 + 画面外箭头 ----
  const _v = new THREE.Vector3();
  function lock(c, W, H, u) {
    let t = LV.target && !LV.target.dead ? LV.target : null; if (!t && typeof fuTarget === 'function') t = fuTarget();
    LV.enemies.forEach(e => {
      if (e.dead) return; const p = _v.set(e.x, e.hitY || 2, e.z).project(camera); const back = p.z > 1;
      if (!back && Math.abs(p.x) < .95 && Math.abs(p.y) < .92) return;
      let dx = p.x, dy = p.y; if (back) { dx = -dx; dy = -dy; if (Math.abs(dx) < .01 && Math.abs(dy) < .01) dy = -1; }
      const m = Math.max(Math.abs(dx) / .9, Math.abs(dy) / .85) || 1; const sx = (dx / m + 1) / 2 * W, sy = (1 - dy / m) / 2 * H, a = Math.atan2(-dy, dx);
      c.save(); c.translate(sx, sy); c.rotate(a); c.fillStyle = e === t ? RED : rgba(RED, .65); c.shadowColor = RED; c.shadowBlur = 8 * u;
      const s = (e.boss ? 16 : 10) * u; c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * .6, -s * .7); c.lineTo(-s * .3, 0); c.lineTo(-s * .6, s * .7); c.closePath(); c.fill(); c.restore();
    });
    if (!t) return;
    const [sx, sy, ok] = projectTo(new THREE.Vector3(t.x, t.hitY || 2.2, t.z), W, H); if (!ok || sx < 0 || sx > W || sy < 0 || sy > H) return;
    const d = Math.hypot(t.x - rig.position.x, t.z - rig.position.z), inR = d <= RANGE, col = inR ? RED : GRN;
    const R = Math.max(26, Math.min(70, 900 / Math.max(6, d))) * u * (t.boss ? 1.5 : 1), rot = T * (inR ? 1.6 : .6);
    c.save(); c.translate(sx, sy); c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 10 * u; c.lineWidth = 2.4 * u;
    for (let i = 0; i < 4; i++) { c.save(); c.rotate(rot + i * Math.PI / 2); c.beginPath(); c.moveTo(R * .55, -R); c.lineTo(R, -R); c.lineTo(R, -R * .55); c.stroke(); c.restore(); }
    c.lineWidth = 1.4 * u; c.globalAlpha = .8; c.beginPath(); c.moveTo(0, -R * .35); c.lineTo(R * .35, 0); c.lineTo(0, R * .35); c.lineTo(-R * .35, 0); c.closePath(); c.stroke();
    c.globalAlpha = .45; c.beginPath(); c.arc(0, 0, R * 1.25, -rot, -rot + Math.PI * .6); c.stroke(); c.beginPath(); c.arc(0, 0, R * 1.25, Math.PI - rot, Math.PI - rot + Math.PI * .6); c.stroke();
    c.restore();
    txt(c, (inR ? 'LOCK ' : 'RANGE ') + Math.round(d) + 'm', sx + R + 6 * u, sy - R * .6, 11 * u, col, 'left', true, true);
  }

  // ---- 雷达 ----
  function radar(c, W, H, u) {
    const R = 54 * u, cx = W - 14 * u - R - 4 * u, cy = 62 * u + R;
    const f = camera.getWorldDirection(new THREE.Vector3()); f.y = 0; f.normalize(); const rx = -f.z, rz = f.x;
    const px = rig.position.x, pz = rig.position.z, sc = R / RADAR;
    const toR = (x, z) => { const dx = x - px, dz = z - pz; return [dx * rx + dz * rz, dx * f.x + dz * f.z]; };
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2);
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, 'rgba(10,60,80,.35)'); g.addColorStop(1, 'rgba(2,12,24,.6)'); c.fillStyle = g; c.fill();
    c.strokeStyle = rgba(CY, .8); c.lineWidth = 1.4 * u; c.shadowColor = CY; c.shadowBlur = 8 * u; c.stroke(); c.shadowBlur = 0; c.clip();
    c.strokeStyle = rgba(CY, .18); c.lineWidth = 1 * u; c.beginPath(); c.arc(cx, cy, R * .5, 0, Math.PI * 2); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
    // 扫描线
    const a = T * 2.2; const sg = c.createConicGradient ? c.createConicGradient(a - Math.PI / 2, cx, cy) : null;
    if (sg) { sg.addColorStop(0, rgba(CY, .35)); sg.addColorStop(.12, rgba(CY, 0)); sg.addColorStop(1, rgba(CY, 0)); c.fillStyle = sg; c.fillRect(cx - R, cy - R, R * 2, R * 2); }
    // 射程圈
    c.strokeStyle = rgba(RED, .3); c.setLineDash([3 * u, 4 * u]); c.beginPath(); c.arc(cx, cy, Math.min(R, RANGE * sc), 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    if (typeof OBST !== 'undefined') { c.fillStyle = 'rgba(160,200,220,.35)'; OBST.forEach(o => { const [x, y] = toR(o.x, o.z); if (Math.hypot(x, y) > RADAR) return; c.beginPath(); c.arc(cx + x * sc, cy - y * sc, Math.max(1.5 * u, o.r * sc), 0, Math.PI * 2); c.fill(); }); }
    if (typeof ARENA !== 'undefined' && ARENA.DEP && ARENA.DEP.g && ARENA.DEP.g.visible) { const [x, y] = toR(ARENA.DEP.x, ARENA.DEP.z); const k = Math.min(1, (R - 5 * u) / Math.max(1e-3, Math.hypot(x, y) * sc)); const X = cx + x * sc * k, Y = cy - y * sc * k;
      c.fillStyle = ARENA.DEP.cd > 0 ? 'rgba(90,160,120,.7)' : GRN; c.shadowColor = GRN; c.shadowBlur = 6 * u; c.fillRect(X - 4 * u, Y - 1.3 * u, 8 * u, 2.6 * u); c.fillRect(X - 1.3 * u, Y - 4 * u, 2.6 * u, 8 * u); c.shadowBlur = 0; }
    const tgt = LV.target && !LV.target.dead ? LV.target : null;
    LV.enemies.forEach(e => { if (e.dead) return; const [x, y] = toR(e.x, e.z); const k = Math.min(1, (R - 4 * u) / Math.max(1e-3, Math.hypot(x, y) * sc));
      c.fillStyle = RED; c.shadowColor = RED; c.shadowBlur = 6 * u; c.beginPath(); c.arc(cx + x * sc * k, cy - y * sc * k, (e.boss ? 4.5 : 2.6) * u, 0, Math.PI * 2); c.fill();
      if (e === tgt) { c.strokeStyle = '#fff'; c.lineWidth = 1 * u; c.beginPath(); c.arc(cx + x * sc * k, cy - y * sc * k, 5.5 * u, 0, Math.PI * 2); c.stroke(); } });
    c.restore();
    c.save(); c.translate(cx, cy); c.fillStyle = '#e8feff'; c.shadowColor = CY; c.shadowBlur = 6 * u; const pr = rig.rotation.y, fy = Math.atan2(f.x, f.z);
    c.rotate(-(pr - fy)); c.beginPath(); c.moveTo(0, -6 * u); c.lineTo(4 * u, 4 * u); c.lineTo(0, 2 * u); c.lineTo(-4 * u, 4 * u); c.closePath(); c.fill(); c.restore();
    txt(c, 'RADAR', cx - R, cy + R + 11 * u, 8 * u, rgba(CY, .8), 'left', false);
  }

  return {
    panel, cells, txt,
    late() {
      const _bb = bigBars; bigBars = function () { try { return holoBig.apply(this, arguments); } catch (e) { return _bb.apply(this, arguments); } };
      const _vb = v28Bars; v28Bars = function () { try { return holoBoost.apply(this, arguments); } catch (e) { return _vb.apply(this, arguments); } };
      const _do = drawOverlay; drawOverlay = function (c, W, H, dt) {
        T += dt || 0; const r = _do.apply(this, arguments);
        if (MODE === 'level' && LV.state !== 'win' && LV.state !== 'lose') { const u = Math.min(W, H) / 720; try { lock(c, W, H, u); radar(c, W, H, u); ammo(c, W, H, u); } catch (e) { } }
        return r; };
    }
  };
})();
