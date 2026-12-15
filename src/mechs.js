// ================= v3.0 机体造型重做（参考概念图）=================
// 这个文件由构建填进 index.html（紧跟在 src/render.js 后面）。机体建好之后，在原有身体外面加一层“尖角硬装甲”：
//   · 胸甲：切角盾形胸甲 + 发光核心，取代原来的黄色散热格（避免像高达）
//   · 肩甲：每台不同（尖刺 / 后掠鳍 / 巨型圆肩 / 特斯拉线圈 / 冰爪 / 牛角）
//   · 背部：翼片或推进鳍
//   · 比例：胸更宽、腰更窄、脚更大
//   · 头饰：新增 crescent（月牙）、bull（牛角）两种，配合 data/hero-faces.json
// 每台的设定在下面的 STYLE 表里（含颜色，所以留在代码里；纯数值可以以后再搬去 data/）。
const MECH = (function () {
  const STYLE = {
    blaze:     { shoulder: 'spike', spikeCol: 'trim', wingCol: [0x7a0812, 0x141416], knee: true },
    saber:     { chest: 0x2848c8, core: 0x7ad8ff, shoulder: 'fin', back: 'fins', knee: true, feet: 1.2, chestW: 1.08, sub: 0x9aa3b2 },
    goliath:   { chest: 'main', core: 0xffb020, shoulder: 'round', knee: true, feet: 1.35, chestW: 1.14 },
    shade:     { chest: 'main', core: 0xff2a3a, shoulder: 'spike', spikeCol: 'main', back: 'scarf', knee: true, feet: 1.1, main: 0x1c1e24, sub: 0x0e0f12 },
    volt:      { chest: 'main', core: 0x6ae8ff, shoulder: 'coil', knee: true, feet: 1.25, chestW: 1.1 },
    lemonwolf: { chest: 'main', core: 0xbff4ff, shoulder: 'claw', back: 'ice', knee: true, feet: 1.2, main: 0xcfe4f0 },
    starguard: { chest: 'main', core: 0x5ac8ff, shoulder: 'fin', back: 'fins', knee: true, feet: 1.2, main: 0xeef1f5, sub: 0xb4bcc8, chestW: 1.06 },
    junxiang:  { chest: 'main', core: 0xff4fd8, shoulder: 'fin', back: 'wings', knee: true, feet: 1.15 },
    yunhong:   { chest: 'main', core: 0xffb040, shoulder: 'horn', back: 'fins', knee: true, feet: 1.3, chestW: 1.1, main: 0x4a4e58, sub: 0x24262c }
  };

  // ---- 硬表面零件：带倒角的挤出平板（边缘会吃到高光，看起来是金属切面）----
  function xshape(pts, depth, mat, parent, bevel = .025) {
    const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -depth / 2); g.computeVertexNormals();
    return add(new THREE.Mesh(g, mat), parent);
  }
  const glowM = {}; function glow(c) { return glowM[c] || (glowM[c] = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 2.4, toneMapped: false })); }
  const DARK = () => (typeof GD_D !== 'undefined' ? GD_D : M.dark);
  const matOf = (h, v) => v === 'main' ? h.m.main : v === 'sub' ? (h.m.sub || h.m.main) : v === 'trim' ? (h.m.trim || M.trim) : (typeof v === 'number' ? pm(v, { metalness: .45, roughness: .32, clearcoat: .6 }) : h.m.main);

  // ---- 胸甲 ----
  function chestPlate(h, st, k) {
    const ch = h.chest; const cb = gdOwnBox(ch); if (cb.isEmpty()) return;
    // 去掉高达式的黄色散热格、蓝色驾驶舱块
    const gd = [typeof GD_Y !== 'undefined' && GD_Y, typeof GD_B !== 'undefined' && GD_B, typeof GD_D !== 'undefined' && GD_D].filter(Boolean);
    ch.children.forEach(o => { if (o.isMesh && gd.includes(o.material) && o.position.z > 0) o.visible = false; });
    // 机体自己做的金色散热格（白星等）也拿掉：胸前、用饰条材质的小零件
    ch.children.forEach(o => { if (o.isMesh && o.material === h.m.trim && o.position.z > 0 && o.position.y > 0) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (b.max.x - b.min.x < .5) o.visible = false; } });
    // 腰前的红色块和黄色横条（高达式前裙）
    if (h.hips) h.hips.children.forEach(o => { if (o.isMesh && (o.material === GD_R || o.material === GD_Y) && o.position.z > 0) o.visible = false; });
    const W = cb.max.x - cb.min.x, Hc = cb.max.y - cb.min.y, fz = cb.max.z, top = cb.max.y;
    const mat = matOf(h, st.chest);
    const w = W * .44, hh = Hc * .5;
    // 盾形胸甲（左右两片，中间留一道深缝）
    [-1, 1].forEach(s => {
      const p = xshape([[0, 0], [s * w, hh * .08], [s * w * 1.02, -hh * .42], [s * w * .55, -hh * .95], [0, -hh * .7]], .1, mat, ch);
      p.position.set(s * W * .012, top - Hc * .1, fz - .05); p.rotation.set(.12, s * .18, 0);
      // 外缘饰条
      const t = xshape([[s * w * .2, hh * .07], [s * w, hh * .12], [s * w * 1.04, hh * .02], [s * w * .25, -hh * .04]], .06, h.m.trim || M.trim, ch, .01);
      t.position.copy(p.position).add(new THREE.Vector3(0, 0, .04)); t.rotation.copy(p.rotation);
    });
    // 发光核心
    const core = G(ch, 0, top - Hc * .48, fz + .03);
    const ring = xshape([[-.16, 0], [-.08, .14], [.08, .14], [.16, 0], [.08, -.14], [-.08, -.14]], .08, DARK(), core, .015);
    const gem = xshape([[-.11, 0], [-.055, .095], [.055, .095], [.11, 0], [.055, -.095], [-.055, -.095]], .06, glow(st.core || 0x7ad8ff), core, .01);
    gem.position.z = .06; core.scale.setScalar(W / 1.6);
    h.ext.mechCore = gem;
    // 腹部分节装甲
    for (let i = 0; i < 2; i++) B(W * (.34 - i * .05), Hc * .07, .12, mat, ch, 0, cb.min.y + Hc * (.3 - i * .1), fz - .1 - i * .03, .15, 0, 0, .02);
  }

  // ---- 肩甲 ----
  function shoulder(h, st, a, k) {
    const s = Math.sign(a.sh.position.x) || 1, pad = a.pad, main = h.m.main, trim = h.m.trim || M.trim;
    const g = G(a.sh, s * .12, .22, 0); g.rotation.z = s * -.15;
    if (st.shoulder === 'spike') {
      const sm = matOf(h, st.spikeCol || 'trim');
      [[.0, 0, .55, .13], [-.18, -.05, .38, .1], [.18, -.05, .38, .1]].forEach(([z, y, L, r], i) => {
        const c = add(new THREE.Mesh(new THREE.ConeGeometry(r, L, 4), sm), g, s * .2, .2 + y, z); c.rotation.set(0, Math.PI / 4, s * -.75); });
      xshape([[0, 0], [s * .55, .12], [s * .5, -.08], [0, -.12]], .5, main, g).position.set(0, .12, 0);
    } else if (st.shoulder === 'fin') {
      const f = xshape([[0, 0], [s * .5, .28], [s * .62, .2], [s * .45, -.1], [0, -.14]], .55, main, g); f.position.set(0, .1, 0);
      const t = xshape([[s * .05, .02], [s * .5, .3], [s * .56, .26], [s * .1, -.02]], .58, trim, g, .01); t.position.set(0, .1, 0);
      B(.06, .18, .4, glow(st.core || 0x7ad8ff), g, s * .4, .05, 0, 0, 0, s * -.6, .01);
    } else if (st.shoulder === 'round') {
      pad.scale.multiplyScalar(1.3);
      const r = xshape([[0, 0], [s * .6, .1], [s * .7, -.15], [s * .4, -.3], [0, -.25]], .8, main, g, .04); r.position.set(0, .15, 0);
      for (let i = 0; i < 3; i++) B(.08, .08, .08, DARK(), g, s * (.25 + i * .14), .3 - i * .04, .3, 0, 0, 0, .01);
    } else if (st.shoulder === 'coil') {
      xshape([[0, 0], [s * .5, .08], [s * .45, -.15], [0, -.15]], .55, main, g).position.set(0, .1, 0);
      const rod = G(g, s * .25, .25, -.05); rod.rotation.z = s * -.25;
      C(.04, .05, .9, h.m.trim || M.trim, rod, 0, .45, 0, 0, 0, 0, 10);
      for (let i = 0; i < 3; i++) C(.11 - i * .02, .11 - i * .02, .05, glow(st.core), rod, 0, .35 + i * .22, 0, 0, 0, 0, 14);
      S(.08, glow(st.core), rod, 0, .95, 0);
    } else if (st.shoulder === 'claw') {
      [0, 1, 2].forEach(i => { const c = xshape([[0, 0], [s * .12, .5 - i * .08], [s * .2, .45 - i * .08], [s * .14, 0]], .08, trim, g, .01);
        c.position.set(s * (.12 + i * .12), .05, -.15 + i * .15); c.rotation.z = s * -.3; });
      xshape([[0, 0], [s * .5, .1], [s * .45, -.15], [0, -.15]], .55, main, g).position.set(0, .1, 0);
    } else if (st.shoulder === 'horn') {
      xshape([[0, 0], [s * .6, .1], [s * .55, -.2], [0, -.2]], .65, main, g, .035).position.set(0, .12, 0);
      const c = add(new THREE.Mesh(new THREE.ConeGeometry(.12, .6, 6), trim), g, s * .45, .45, 0); c.rotation.z = s * -.5;
    }
  }

  // ---- 背部 ----
  function back(h, st, k) {
    const bp = h.ext.thr; if (!bp || !st.back) return;
    const col = st.core || 0x7ad8ff;
    if (st.back === 'fins') [-1, 1].forEach(s => {
      const f = xshape([[0, 0], [s * .9, .9], [s * 1.05, .8], [s * .4, -.2]], .08, h.m.main, bp); f.position.set(s * .2, .2, -.2); f.rotation.y = s * .25;
      B(.05, .5, .1, glow(col), bp, s * .7, .65, -.32, 0, s * .25, s * -.8, .01);
    });
    if (st.back === 'wings') [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) {
      const w = xshape([[0, 0], [s * (1.5 - i * .3), .7 + i * .4], [s * (1.6 - i * .3), .55 + i * .4], [s * .3, -.05]], .03, glow(col), bp, .005);
      w.material = w.material.clone(); w.material.transparent = true; w.material.opacity = .7; w.material.depthWrite = false; w.position.set(s * .2, .1 - i * .25, -.3 - i * .04); w.rotation.y = s * .2; } });
    if (st.back === 'ice') [-1, 1].forEach(s => { for (let i = 0; i < 2; i++) { const c = add(new THREE.Mesh(new THREE.ConeGeometry(.12, 1.1 - i * .3, 5), glow(col)), bp, s * (.35 + i * .25), .6 - i * .2, -.3); c.rotation.z = s * (-.5 - i * .3); } });
    if (st.back === 'scarf') { const sc = G(h.neck, 0, .1, -.25); for (let i = 0; i < 4; i++) B(.22, .5, .03, matOf(h, 0xd0202a), sc, .1 * i, -.2 - i * .42, -.15 - i * .12, .4 + i * .1, 0, .15 * i, .01); h.ext.mechScarf = sc; }
  }

  // ---- 膝甲、脚 ----
  function legs(h, st) {
    h.legs.forEach(l => {
      if (st.knee) { const k = xshape([[-.2, 0], [0, .32], [.2, 0], [.14, -.3], [-.14, -.3]], .1, h.m.main, l.knee); k.position.set(0, .05, .24); k.rotation.x = -.2; }
      if (st.feet) { const ank = l.ankle || l.shin.children.find(o => o.isGroup); if (ank) { ank.scale.multiplyScalar(st.feet);
        const toe = xshape([[-.2, 0], [.2, 0], [.16, .3], [0, .42], [-.16, .3]], .14, h.m.main, ank); toe.rotation.x = -Math.PI / 2; toe.position.set(0, -.12, .32); } }
    });
  }

  // ---- 比例：宽胸窄腰（只拉宽胸甲本体，头和手臂反向补偿，不会被拉变形）----
  function proportions(h, st) {
    const k = st.chestW || 1.08; if (k === 1) return;
    h.chest.scale.x *= k; h.neck.scale.x /= k; h.arms.forEach(a => { a.sh.scale.x /= k; a.sh.position.x *= 1.04; });
    if (h.waist) { h.waist.scale.x *= .88; h.waist.scale.z *= .9; }
  }

  function recolor(h, st) {
    if (st.main && h.m.main) h.m.main.color.setHex(st.main);
    if (st.sub && h.m.sub) h.m.sub.color.setHex(st.sub);
    // 涂装系统会记住“标准色”，这里同步改掉，换回标准涂装时才不会变回旧颜色
    if (h.m0) { if (st.main) h.m0.main = st.main; if (st.sub) h.m0.sub = st.sub; }
  }

  function apply(h, k) {
    if (!h || h._mech || !STYLE[k] || k === 'blaze') return; h._mech = 1; const st = STYLE[k];
    try { recolor(h, st); proportions(h, st); chestPlate(h, st, k); h.arms.forEach(a => shoulder(h, st, a, k)); back(h, st, k); legs(h, st);
      h.root.traverse(o => { if (o.isMesh) { o.castShadow = true; if (o.material && typeof RENDER !== 'undefined') RENDER.armor(o.material); } }); }
    catch (e) { console.warn('mech', k, e); }
  }

  // 赤焰魂是另一套骨架：换红金翼、加肩刺
  // 赤焰魂：照概念图重做（深红 + 黑 + 金，切角胸甲配金色进气口，大切角肩甲，皇冠角，右臂常驻绿光钻头，橙红推进火焰）
  const BZ = { drill: null, swirl: null };
  function applyBlaze() {
    if (applyBlaze.done) return; applyBlaze.done = 1; const st = STYLE.blaze;
    try {
      // 颜色：更深的红、黑色骨架、少一点透明漆反光（不会显粉）
      PAINTS[0].main = 0x7a0812; PAINTS[0].sub = 0x1c1c22; PAINTS[0].trim = 0xe8b830; PAINTS[0].glow = 0xff6a2a;
      if (!paintIdx) applyPaint(PAINTS[0]);
      M.main.clearcoat = .18; M.main.clearcoatRoughness = .4; M.main.metalness = .22; M.main.roughness = .44; M.main.envMapIntensity = .35;
      M.wing.color.setHex(st.wingCol[0]); M.wingDark.color.setHex(st.wingCol[1]);
      try { [0x1a1a1e, 0x7a0e16, 0x2a2a30, 0x9a1018, 0x111114].forEach((c, i) => scrapMats[i] && scrapMats[i].color.setHex(c)); } catch (e) {}
      try { M.dpanel.color.setHex(0x163a22); M.dband.color.setHex(0x9dffb4); M.dband.emissive = new THREE.Color(0x1aff5a); M.dband.emissiveIntensity = .55; } catch (e) {}
      const gold = M.gold || M.trim, red = M.main, blk = M.sub;
      const gem = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff3a1a, emissiveIntensity: 2.2, toneMapped: false });

      // ---- 胸：拿掉圆桶胸和圆形核心，换切角胸甲 ----
      [0, 1, 5, 6, 7, 8, 9].forEach(i => { const o = chest.children[i]; if (o) o.visible = false; });
      const cg = G(chest, 0, 0, 0); cg.name = 'blazeChest';
      xshape([[-.96, .98], [.96, .98], [1.1, .62], [.92, .18], [.5, -.22], [-.5, -.22], [-.92, .18], [-1.1, .62]], 1.2, red, cg, .05).position.set(0, 0, -.02);
      B(1.0, .75, .95, blk, cg, 0, -.45, -.02, 0, 0, 0, .06);
      [-1, 1].forEach(sd => {
        const pg = G(cg, sd * .04, 0, .64); pg.rotation.set(-.08, sd * .24, 0);
        xshape([[0, .92], [sd * .98, .86], [sd * 1.02, .5], [sd * .74, .16], [sd * .06, .22]], .24, red, pg, .035);
        xshape([[sd * .02, .95], [sd * 1.0, .89], [sd * 1.0, .83], [sd * .02, .88]], .2, gold, pg, .015);
        // 金色斜进气口 + 黑色格栅
        const ig = G(pg, sd * .6, .6, .13); ig.rotation.z = -sd * .18;
        xshape([[-.34, .15], [.34, .15], [.28, -.15], [-.4, -.15]].map(([x, y]) => [x * sd, y]), .08, gold, ig, .015);
        xshape([[-.28, .1], [.28, .1], [.23, -.1], [-.33, -.1]].map(([x, y]) => [x * sd, y]), .06, M.dark, ig, .005).position.z = .03;
        for (let k = 0; k < 5; k++) B(.035, .18, .03, gold, ig, sd * (-.22 + k * .1), 0, .07, 0, 0, 0, .005);
      });
      // 胸口金色 V 形徽章 + 红色发光宝石
      const em = G(cg, 0, .3, .84);
      xshape([[-.36, .28], [-.18, .28], [0, -.02], [.18, .28], [.36, .28], [0, -.36]], .12, gold, em, .02);
      const g1 = add(new THREE.Mesh(new THREE.OctahedronGeometry(.13), gem), em, 0, .12, .08); g1.scale.set(1, 1.25, .55);
      // 腰腹：黑色分节腹甲 + 金边
      for (let r = 0; r < 3; r++) [-1, 1].forEach(sd => B(.36 - r * .04, .16, .14, blk, cg, sd * .21, -.2 - r * .19, .5 - r * .03, 0, 0, 0, .03));
      for (let r = 0; r < 3; r++) B(.86 - r * .08, .025, .16, gold, cg, 0, -.29 - r * .19, .49 - r * .03);
      B(.07, .5, .14, gold, cg, 0, -.4, .5, 0, 0, 0, .02);
      B(1.7, .1, .5, gold, cg, 0, .99, .28, 0, 0, 0, .02);      // 金色领口
      // 胸前的钻头口移到胸甲表面，不再露出圆盘
      try { ports.forEach(P => { if (P.g.parent === chest && P.g.position.z > 0) { P.g.position.z = .78; P.g.children.forEach(c => { if (c.isMesh) c.visible = false; }); } }); } catch (e) {}

      // ---- 肩：大切角红肩甲 + 金边 + 黑底 + 金尖角 ----
      [shL, shR].forEach((sh, i) => { const sd = i ? 1 : -1; const pad = sh.children[0];
        if (pad) pad.children.forEach(c => { if (c.isMesh) c.visible = false; });
        const g = G(sh, sd * .1, .2, 0); g.scale.setScalar(.88);
        const P = q => q.map(([x, y]) => [x * sd, y]);
        xshape(P([[-.42, .5], [.5, .58], [.74, .2], [.66, -.42], [-.3, -.36]]), 1.08, red, g, .04);
        xshape(P([[-.44, .56], [.52, .64], [.56, .54], [-.42, .47]]), 1.12, gold, g, .012);
        xshape(P([[-.28, -.36], [.66, -.42], [.6, -.52], [-.22, -.46]]), 1.0, blk, g, .012);
        xshape(P([[.08, .16], [.42, .22], [.5, -.12], [.16, -.2]]), 1.12, gold, g, .012);           // 侧面金色徽板
        const fin = G(g, sd * .18, .58, 0); fin.rotation.z = -sd * .35;
        xshape(P([[-.12, 0], [.12, 0], [.03, .7]]), .14, gold, fin, .012);
        const f2 = G(g, sd * .5, .5, 0); f2.rotation.z = -sd * .8;
        xshape(P([[-.08, 0], [.08, 0], [.02, .42]]), .1, gold, f2, .01);
      });
      chest.scale.x *= 1.06; shL.scale.x /= 1.06; shR.scale.x /= 1.06; neck.scale.x /= 1.06;

      // 脸：白色面罩换成黑色（概念图是黑脸绿眼）
      try { const fd = new THREE.MeshStandardMaterial({ color: 0x18181c, metalness: .7, roughness: .35 }); head.traverse(o => { if (o.isMesh && typeof FC_MAT !== 'undefined' && o.material === FC_MAT.white) o.material = fd; }); } catch (e) {}
      // ---- 右臂：常驻的绿光钻头（放大招时由原来的大钻头接手）----
      const dg = G(foreR, 0, -.9, 0); dg.rotation.x = Math.PI;
      const cuff = C(.34, .3, .24, red, dg, 0, -.04, 0, 0, 0, 0, 16); C(.36, .36, .06, gold, dg, 0, .08, 0, 0, 0, 0, 16);
      const spin = G(dg, 0, .1, 0); const md = miniDrill(1.25, .3); spin.add(md);
      const sw = new THREE.Mesh(new THREE.TorusGeometry(.32, .025, 6, 40), new THREE.MeshBasicMaterial({ color: 0x5aff8a, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      sw.rotation.x = Math.PI / 2; spin.add(sw); sw.position.y = .25;
      const sw2 = sw.clone(); sw2.scale.setScalar(.6); sw2.position.y = .75; spin.add(sw2);
      BZ.drill = dg; BZ.spin = spin; BZ.sw = [sw, sw2];
      M.gdrill.emissiveIntensity = 1.2;

      // ---- 推进火焰：青色 → 橙红 ----
      try { engineLight.color.setHex(0xff7a2a); exhaust.forEach(f => { f.userData.core.material.color.setHex(0xfff0c0); f.userData.disc.material.color.setHex(0xffb060); }); } catch (e) {}
    } catch (e) { console.warn('mech blaze', e); }
  }
  function blazeTick(dt) {
    if (!BZ.drill) return;
    try {
      BZ.drill.visible = !(drillSpin.visible && drillSpin.scale.y > .05); if (typeof handR !== 'undefined' && handR.wrist) handR.wrist.visible = !BZ.drill.visible;
      BZ.spin.rotation.y += dt * 9; const t = performance.now() * .001;
      BZ.sw.forEach((s, i) => { s.position.y = .1 + ((t * .9 + i * .5) % 1) * 1.1; s.scale.setScalar((1 - (s.position.y - .1) / 1.3) * (i ? .8 : 1.1) + .15); s.material.opacity = .75 * (1 - (s.position.y - .1) / 1.2); });
      exhaust.forEach(f => f.material.color.setHex(Math.random() < .5 ? 0xff7a2a : 0xffa040));
    } catch (e) {}
  }

  // 新头饰：crescent 月牙角、bull 牛角（由 gundamFace 调用）
  function crest(F, g, fin, W, H, D, L, base) {
    if (F.crest === 'crescent') {
      const s = new THREE.Shape(); s.absarc(0, 0, L * .55, Math.PI * .1, Math.PI * .9, false); s.absarc(0, -L * .12, L * .44, Math.PI * .86, Math.PI * .14, true);
      const geo = new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelSegments: 1 }); geo.translate(0, 0, -.02);
      const m = add(new THREE.Mesh(geo, fin), g); m.position.copy(base).add(new THREE.Vector3(0, -L * .3, 0)); m.rotation.x = -.25;
      const c = fcBlade(L * .5, W * .1, fin, g); c.position.copy(base); c.rotation.x = -.3;
      return true;
    }
    if (F.crest === 'crown') {
      // 皇冠角：中间直立尖角 + 两支大 V 角 + 两支小副角 + 两侧耳角
      const c = fcBlade(L * .62, W * .13, fin, g); c.position.copy(base); c.rotation.x = -.2;
      [-1, 1].forEach(s => {
        const b = fcBlade(L, W * .12, fin, g); b.position.copy(base).add(new THREE.Vector3(s * W * .05, 0, 0)); b.rotation.set(-.15, 0, -s * .95);
        const b2 = fcBlade(L * .55, W * .09, fin, g); b2.position.copy(base).add(new THREE.Vector3(s * W * .1, -H * .03, -.02)); b2.rotation.set(-.1, 0, -s * 1.45);
        const e = fcBlade(L * .42, W * .09, fin, g); e.position.set(s * W * .5, H * .1, -D * .05); e.rotation.set(-.2, 0, -s * .5);
      });
      return true;
    }
    if (F.crest === 'bull') {
      [-1, 1].forEach(sd => { const h = G(g, sd * W * .42, H * .18, D * .05); h.rotation.z = -sd * .2;
        for (let i = 0; i < 4; i++) { const seg = C(W * (.09 - i * .018), W * (.11 - i * .018), L * .28, fin, h, sd * L * (.12 + i * .1), L * (.02 + i * i * .045), 0, 0, 0, -sd * (1.25 - i * .38), 8); }
        const tip = add(new THREE.Mesh(new THREE.ConeGeometry(W * .035, L * .25, 8), fin), h, sd * L * .52, L * .5, 0); tip.rotation.z = -sd * .1; });
      return true;
    }
    return false;
  }

  return {
    STYLE, apply, crest,
    late() {
      applyBlaze();
      const _gt = gradeTick; gradeTick = function (dt) { _gt(dt); blazeTick(Math.min(.1, dt || .016)); };
      const each = (k, h) => apply(h, k);
      Object.keys(STYLE).forEach(k => { if (HEROES[k] && HEROES[k].h) each(k, HEROES[k].h); });
      try { Object.keys(PARTNER_INST).forEach(k => each(k, PARTNER_INST[k])); } catch (e) {}
      const _bh = buildHero; buildHero = function (cfg, parent) { const h = _bh(cfg, parent); const k = typeof keyOfCfg === 'function' && keyOfCfg(cfg); if (k) apply(h, k); return h; };
    }
  };
})();
