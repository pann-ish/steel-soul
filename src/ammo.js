// ================= 射击武器 + 残弹系统（src/ammo.js） =================
// 每台机体一把射击武器（G 键 / 手机「射击」按钮），数值在 data/weapons.json。
// 弹数用完要等自动装填（每发 reload 秒），走进补给整备点会立刻补满（stages.js 调 AMMO.refill()）。
// 子弹会被场内掩体挡住。
const AMMO = (function () {
  const W = __DATA__("weapons");
  const st = { n: 0, max: 0, t: 0, cd: 0, key: null, empty: 0, reloadFlash: 0 };
  const list = [];
  const wp = () => W[CUR] || W.saber;
  const hex = s => parseInt(String(s).slice(1), 16);
  const glowM = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

  function sync() { if (st.key !== CUR) { st.key = CUR; st.max = wp().max; st.n = st.max; st.t = 0; } }
  function refill() { sync(); st.n = st.max; st.t = 0; st.reloadFlash = 1; }

  function muzzle() {
    try { const H = HEROES[CUR] && HEROES[CUR].h; const hand = H && H.arms && H.arms[1] && H.arms[1].hand; if (hand && CUR !== 'blaze') return hand.getWorldPosition(new THREE.Vector3()); } catch (e) {}
    return rigW(CUR === 'blaze' ? .9 : .7, CUR === 'blaze' ? 4.2 : 3, 1.2);
  }

  function makeBullet(w, c) {
    const g = new THREE.Group();
    if (w.kind === 'shell') { const s = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 10), glowM(c)); const h = new THREE.Mesh(new THREE.SphereGeometry(.8, 12, 10), glowM(c, .35)); g.add(s, h); }
    else if (w.kind === 'missile') { const b = new THREE.Mesh(new THREE.CylinderGeometry(.14, .18, 1, 8), pm(0xd8dce4, { metalness: .6, roughness: .35 })); b.rotation.x = Math.PI / 2; const f = new THREE.Mesh(new THREE.ConeGeometry(.2, .9, 8), glowM(c, .9)); f.rotation.x = -Math.PI / 2; f.position.z = -.9; g.add(b, f); }
    else if (w.kind === 'needle') { const n = new THREE.Mesh(new THREE.ConeGeometry(.09, 1, 6), glowM(c)); n.rotation.x = Math.PI / 2; g.add(n); }
    else { const L = w.kind === 'pierce' ? 5 : 2.6, R = w.kind === 'pierce' ? .16 : .2;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(R * .5, R * .5, L, 8), glowM(0xffffff)); core.rotation.x = Math.PI / 2;
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.6, R * 1.2, L * 1.1, 10, 1, true), glowM(c, .55)); halo.rotation.x = Math.PI / 2; g.add(core, halo); }
    return g;
  }

  function fire() {
    if (typeof MODE === 'undefined' || MODE !== 'level' || LV.state !== 'fight' || PL.dead) return false;
    sync(); if (st.cd > 0) return false;
    if (typeof busy === 'function' && busy()) return false;
    if (st.n <= 0) { st.empty = 1; if (AC && SFX.clank) SFX.clank(); return false; }
    const w = wp(), c = hex(w.col);
    st.n--; st.cd = w.kind === 'pierce' ? .55 : .28;
    const t = fuTarget(); const [dx, dz] = fuDir(t); rig.rotation.y = Math.atan2(dx, dz);
    const o = muzzle(); const ty = t ? (t.hitY || 2.2) : o.y;
    const n = w.count || 1, sp = w.spread || 0;
    for (let i = 0; i < n; i++) {
      const a = n > 1 ? (i - (n - 1) / 2) * sp / Math.max(1, n - 1) * 2 : 0, ca = Math.cos(a), sa = Math.sin(a);
      const vx = dx * ca - dz * sa, vz = dx * sa + dz * ca;
      const m = makeBullet(w, c); m.position.copy(o); scene.add(m);
      const home = w.kind === 'missile' || w.kind === 'needle';
      list.push({ m, w, c, x: o.x, y: o.y, z: o.z, vx: vx * w.speed, vz: vz * w.speed, vy: home ? 6 : (t ? (ty - o.y) / Math.max(.2, Math.hypot(t.x - o.x, t.z - o.z) / w.speed) : 0),
        t: 0, life: w.kind === 'pierce' ? .9 : 2.2, tgt: t, home, hit: new Set(), delay: i * (w.kind === 'missile' ? .08 : 0) });
    }
    if (typeof VFX !== 'undefined') { VFX.flash(o, c, w.kind === 'pierce' ? 4 : 2.6, .09, 6); VFX.S.spawn(o, new THREE.Vector3(dx, .1, dz), 6, 16, c, { life: .18, grav: 2, spread: .5 }); if (w.kind === 'shell' || w.kind === 'missile') VFX.smoke(o, 1, { size: .8, rise: .6, life: .7, op: .35 }); }
    if (AC) { if (w.kind === 'pierce' && SFX.zap) SFX.zap(.8); else if (SFX.whoosh) SFX.whoosh(.18, true, .55); }
    camKick = Math.max(camKick, w.kind === 'pierce' ? .7 : .25);
    return true;
  }

  function boom(p, b) {
    const w = b.w, at = new THREE.Vector3(p.x, p.y, p.z);
    if (w.splash) { LV.enemies.forEach(e => { if (!e.dead && !b.hit.has(e) && Math.hypot(e.x - p.x, e.z - p.z) < w.splash) hitEnemy(e, Math.round(w.dmg * .5), 1, false); });
      if (typeof groundRing === 'function') groundRing(new THREE.Vector3(p.x, 0, p.z), b.c, .6, w.splash * 1.2, .35, .7);
      if (typeof VFX !== 'undefined') { VFX.shell(at, b.c, w.splash * 1.1, .35); VFX.smoke(at, 2, { size: 1.4, rise: 1.2, life: 1.2, op: .5 }); }
      if (AC && SFX.boom) SFX.boom(.7); camKick = Math.max(camKick, .5); }
    if (typeof VFX !== 'undefined') { VFX.flash(at, b.c, w.splash ? 4 : 2.4, .1, w.splash ? 6 : 0); VFX.S.spawn(at, null, w.splash ? 18 : 8, 14, b.c, { life: .35 }); }
  }

  function tick(dt) {
    if (typeof MODE === 'undefined' || MODE !== 'level') { if (list.length) clear(); return; }
    sync(); st.cd = Math.max(0, st.cd - dt); st.empty = Math.max(0, st.empty - dt * 2); st.reloadFlash = Math.max(0, st.reloadFlash - dt * 1.5);
    if (st.n < st.max) { st.t += dt * (typeof AWK !== 'undefined' && AWK.t >= 0 ? 2 : 1); if (st.t >= wp().reload) { st.t = 0; st.n++; if (st.n === st.max) st.reloadFlash = 1; } } else st.t = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (b.delay > 0) { b.delay -= dt; b.m.visible = false; continue; } b.m.visible = true;
      b.t += dt;
      if (b.home && b.tgt && !b.tgt.dead && b.t > .12) { const dx = b.tgt.x - b.x, dz = b.tgt.z - b.z, dy = (b.tgt.hitY || 2.2) - b.y, l = Math.hypot(dx, dz, dy) || 1, sp = b.w.speed, k = Math.min(1, dt * 5);
        b.vx += (dx / l * sp - b.vx) * k; b.vz += (dz / l * sp - b.vz) * k; b.vy += (dy / l * sp - b.vy) * k; }
      else if (b.home) b.vy *= 1 - dt * 3;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      b.m.position.set(b.x, b.y, b.z); b.m.lookAt(b.x + b.vx, b.y + b.vy, b.z + b.vz);
      if (b.w.kind === 'missile' && typeof VFX !== 'undefined' && Math.random() < .5) VFX.smoke(b.m.position, 1, { size: .45, rise: .2, spread: .1, life: .6, op: .35, col: 0xaaaaaa });
      let end = b.t >= b.life || b.y < .1;
      // 掩体挡子弹
      if (!end && typeof OBST !== 'undefined') for (const o of OBST) { if ((o.h == null || b.y < o.h) && Math.hypot(o.x - b.x, o.z - b.z) < o.r) { end = true; break; } }
      if (!end) for (const e of LV.enemies) { if (e.dead || b.hit.has(e)) continue;
        if (Math.hypot(e.x - b.x, e.z - b.z) < (e.r || 1) + .6 + (e.boss ? 1 : 0) && Math.abs((e.hitY || 2.2) - b.y) < (e.boss ? 5 : 3)) {
          b.hit.add(e); hitEnemy(e, b.w.dmg, 1, b.w.dmg >= 150);
          if (b.w.kind !== 'pierce') { end = true; break; } } }
      if (end) { boom(b, b); scene.remove(b.m); list.splice(i, 1); }
    }
  }
  function clear() { list.forEach(b => scene.remove(b.m)); list.length = 0; }

  return {
    W, st, fire, refill, tick, clear, wp,
    late() {
      sync();
      if (typeof I18N_EN !== 'undefined') { I18N_EN['射击'] = 'Shoot'; I18N_EN['G 射击 · E 推进'] = 'G Shoot · E Boost'; Object.keys(W).forEach(k => { if (W[k].name) I18N_EN[W[k].name] = W[k].en; }); }
      addEventListener('keydown', e => { if (MODE !== 'level') return; if (e.key.toLowerCase() === 'g') fire(); });
      // 手机：推进 / 觉醒那一列上面加「射击」
      const mb = document.getElementById('mbtns');
      if (mb) { const b = document.createElement('button'); b.dataset.x = 'shoot'; b.innerHTML = '🎯<br>' + tr('射击') + ' G';
        b.style.cssText = 'background:radial-gradient(circle at 45% 35%,#e8fff6,#2fae8a 55%,#063a2c);border:2px solid #8fffd8';
        b.addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); fire(); }); mb.insertBefore(b, mb.firstChild); }
      const help = document.getElementById('lvhelp'); if (help && !help.textContent.includes('G ')) help.textContent = help.textContent.replace('E 推进', 'G 射击 · E 推进');
      const _el = enterLevel; enterLevel = function () { const r = _el.apply(this, arguments); try { st.key = null; sync(); clear(); } catch (e) {} return r; };
      const _gt = gradeTick; gradeTick = function (dt) { _gt(dt); try { tick(Math.min(.1, dt || .016)); } catch (e) { console.warn(e); } };
    }
  };
})();
