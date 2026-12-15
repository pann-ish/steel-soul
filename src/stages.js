// ================= v3.0 十大战场 + 补给整备点 =================
// 这个文件由构建填进 index.html（紧跟在 src/mechs.js 后面）；ARENA.late() 在 index.html 结尾调用。
// 关卡名字、说明、掩体摆放、补给点位置都在 data/arenas.json；这里只放“怎么造”。
//   · 远景布景（set）：星环、小行星要塞、露天矿场、地底船坞、防线战舰、舰队、沙海遗迹、环形都市、发射塔、机库
//   · 场内掩体（cover）：货柜、防爆墙、岩块、残骸、储罐、遗迹石板、支柱、吊臂 —— 会挡住机体和镜头
//   · 补给整备点（depot）：力场圆台 + 两只整备机械臂，站上去回血 30%、EN 和推进全满，冷却 30 秒
const ARENA = (function () {
  const DATA = __DATA__("arenas");
  const rnd = (a, b) => a + Math.random() * (b - a);
  const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, metalness: .6, roughness: .5 }, o));
  const emis = (c, k = 1.6) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: k, toneMapped: false });
  const MAT = {
    steel: std(0x5a6270), dark: std(0x262a32, { roughness: .6 }), light: std(0x9aa2ae, { metalness: .5, roughness: .4 }),
    rust: std(0x7a4a32, { metalness: .4, roughness: .7 }), rock: std(0x5e524a, { metalness: .05, roughness: .95 }), redrock: std(0x8a3e26, { metalness: .05, roughness: .95 }),
    sand: std(0xb08250, { metalness: 0, roughness: 1 }), stone: std(0xb89a70, { metalness: .05, roughness: .9 }), ashrock: std(0x3e3a3a, { metalness: .1, roughness: .9 }),
    yellow: std(0xe0a820, { metalness: .5, roughness: .4 }), concrete: std(0x6e7278, { metalness: .1, roughness: .85 }), water: std(0x0a1a24, { metalness: .9, roughness: .12 }),
    win: null
  };
  const armorOn = m => { if (typeof RENDER !== 'undefined') RENDER.armor(m, .7); };
  ['steel', 'dark', 'light', 'rust', 'yellow'].forEach(k => armorOn(MAT[k]));
  // 都市大楼的窗户贴图
  MAT.win = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#05080c'; x.fillRect(0, 0, 64, 256);
    for (let r = 0; r < 64; r++) for (let q = 0; q < 8; q++) if (Math.random() < .45) { x.fillStyle = Math.random() < .7 ? '#9fe8ff' : '#ffd890'; x.globalAlpha = rnd(.35, 1); x.fillRect(q * 8 + 2, r * 4 + 1, 5, 2); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ color: 0x1a222c, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.1, metalness: .7, roughness: .3, map: null }); })();

  const box = (w, h, d, m, p, x, y, z, ry = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const cyl = (rt, rb, h, m, p, x, y, z, seg = 16, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  function lumpy(r, detail, m, amp = .25) { const g = new THREE.IcosahedronGeometry(r, detail); const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = v.clone().divideScalar(r); const n = 1 + amp * (Math.sin(q.x * 5.1 + 1.3) * Math.cos(q.y * 6.3) * .6 + Math.sin(q.z * 9.7 + q.x * 4.1) * .3 + Math.sin(q.y * 13 + q.z * 7) * .15); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; }

  // ================= 场内掩体（返回碰撞圆：本地坐标） =================
  const COVER = {
    container(g) { box(6.2, 2.7, 2.6, MAT.steel, g, 0, 1.35, 0); for (let i = -2; i <= 2; i++) box(.12, 2.5, 2.7, MAT.dark, g, i * 1.25, 1.35, 0);
      box(6.3, .16, 2.7, hazard, g, 0, 2.2, 0); return [[-2, 0, 1.6, 2.7], [0, 0, 1.6, 2.7], [2, 0, 1.6, 2.7]]; },
    barrier(g) { box(5.2, 3.2, .8, MAT.concrete, g, 0, 1.6, 0); box(5.4, .5, 1.6, MAT.dark, g, 0, .25, 0); [-2, 0, 2].forEach(x => box(.5, 2.6, 1.2, MAT.steel, g, x, 1.3, -.7, 0, -.25));
      box(5.25, .25, .85, hazard, g, 0, 2.9, 0); return [[-1.7, 0, 1.1, 3.2], [0, 0, 1.1, 3.2], [1.7, 0, 1.1, 3.2]]; },
    rock(g, st) { const m = st === 'lava' ? MAT.redrock : st === 'storm' ? MAT.ashrock : st === 'dunes' ? MAT.stone : MAT.rock;
      const r = lumpy(2.2, 1, m, .3); r.scale.set(1, .8, 1.1); r.position.y = 1.2; g.add(r); const r2 = lumpy(1.1, 1, m); r2.position.set(1.6, .6, .8); g.add(r2); return [[0, 0, 2.3, 3], [1.6, .8, 1.1, 1.5]]; },
    wreck(g) { const t = box(2.6, 2, 2.2, MAT.rust, g, 0, 1, 0, .3, .2, .25); box(1.6, 1.2, 1.6, MAT.dark, g, -.3, 2.1, .1, .6, .3, .4);
      const arm = cyl(.45, .55, 4, MAT.rust, g, 1.8, .6, 1.2, 10, 1.35, .2); const sp = box(.5, .5, .5, emis(0xff6a1a, 1), g, .9, 2.2, -.3); sp.userData.flicker = 1; return [[0, 0, 1.9, 2.6], [2.2, 1.4, 1, 1.2]]; },
    tank(g) { cyl(1.3, 1.3, 3.4, MAT.light, g, 0, 1.7, 0, 20); cyl(1.35, 1.35, .2, MAT.yellow, g, 0, 1, 0, 20); cyl(1.35, 1.35, .2, MAT.yellow, g, 0, 2.6, 0, 20);
      const top = new THREE.Mesh(new THREE.SphereGeometry(1.3, 20, 10, 0, 6.3, 0, Math.PI / 2), MAT.light); top.position.y = 3.4; g.add(top); return [[0, 0, 1.45, 4.6]]; },
    monolith(g) { const a = box(2.2, 7, 1.4, MAT.stone, g, 0, 3, 0, 0, 0, .25); const b = box(1.8, 5, 1.2, MAT.stone, g, 1.6, 2.2, .6, .4, 0, -.35);
      box(2.6, .6, 1.8, MAT.stone, g, -.5, 6.4, 0, 0, 0, .25); box(4, .8, 3, MAT.sand, g, .5, .2, .2); return [[0, 0, 1.6, 6], [1.6, .6, 1.2, 4.5]]; },
    pillar(g, st) { const m = st === 'dunes' ? MAT.stone : MAT.steel; cyl(1.3, 1.45, 7, m, g, 0, 3.5, 0, 20); cyl(1.7, 1.7, .4, MAT.dark, g, 0, .2, 0, 20); cyl(1.6, 1.6, .3, MAT.dark, g, 0, 7, 0, 20);
      for (let i = 0; i < 4; i++) box(.15, 5, .3, MAT.dark, g, Math.cos(i * 1.57) * 1.35, 3.5, Math.sin(i * 1.57) * 1.35, -i * 1.57);
      const l = cyl(.5, .5, .2, emis(0x4fc4ff, 2), g, 0, 7.25, 0, 16); l.userData.glowCol = 1; return [[0, 0, 1.7, 7]]; },
    crane(g) { box(3, 1.2, 3, MAT.yellow, g, 0, .6, 0); cyl(.5, .6, 6, MAT.yellow, g, 0, 4, 0, 10);
      const boom = new THREE.Group(); boom.position.set(0, 7, 0); g.add(boom); box(.6, .6, 9, MAT.yellow, boom, 0, 0, 3.5, 0, -.25);
      const hook = cyl(.05, .05, 4, MAT.dark, boom, 0, -1.5, 7.2, 4); box(.9, .5, .9, MAT.dark, boom, 0, -3.6, 7.2); g.userData.boom = boom; return [[0, 0, 2, 7]]; }
  };

  // ================= 远景布景 =================
  const SETS = {
    ring(R) { // 断裂的环形居住区 + 漂浮残骸 + 近处的废弃整备坞大门
      const ring = new THREE.Group(); ring.position.set(30, 70, -210); ring.rotation.set(.35, .4, .2); R.add(ring);
      const hull = new THREE.Mesh(new THREE.TorusGeometry(150, 9, 10, 90, Math.PI * 1.25), MAT.light); ring.add(hull);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(150, 9.4, 6, 90, Math.PI * 1.25), emis(0x6ab8ff, .7)); inner.scale.set(1, 1, .15); inner.position.z = 6; ring.add(inner);
      const frag = new THREE.Mesh(new THREE.TorusGeometry(150, 8, 8, 20, Math.PI * .22), MAT.steel); frag.rotation.z = Math.PI * 1.42; frag.position.set(-20, -14, 10); ring.add(frag);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 1.25 + .2; box(3, 140, 3, MAT.steel, ring, Math.cos(a) * 75, Math.sin(a) * 75, 0, 0, 0, a - Math.PI / 2); }
      const hub = cyl(18, 18, 14, MAT.light, ring, 0, 0, 0, 24, Math.PI / 2); hub.rotation.x = Math.PI / 2;
      const gate = new THREE.Group(); gate.position.set(0, 0, -52); R.add(gate);
      box(36, 4, 6, MAT.steel, gate, 0, 18, 0); [-16, 16].forEach(x => box(4, 20, 6, MAT.steel, gate, x, 9, 0));
      for (let i = 0; i < 3; i++) { const w = box(9, 12, .5, emis(0x6ab8ff, .45), gate, -10 + i * 10, 8, -1); }
      box(36, .6, 6.4, hazard, gate, 0, 16, 0);
      debris(R, 26, MAT.steel, 50, 140, 8, 60);
    },
    asteroid(R) {
      const ast = lumpy(48, 3, MAT.ashrock, .22); ast.position.set(-60, 40, -180); R.add(ast); R.userData.spin = ast;
      for (let i = 0; i < 7; i++) { const t = new THREE.Group(); const a = rnd(0, 6.28), b = rnd(-.6, .9); t.position.set(Math.cos(a) * Math.cos(b) * 46, Math.sin(b) * 46, Math.sin(a) * Math.cos(b) * 46);
        t.lookAt(0, 0, 0); t.rotateX(-Math.PI / 2); ast.add(t); box(10, 5, 10, MAT.dark, t, 0, 2, 0); cyl(1, 1, 14, MAT.steel, t, 2, 6, 5, 8, 1.2); cyl(1, 1, 14, MAT.steel, t, -2, 6, 5, 8, 1.2);
        const l = box(2, 1, 2, emis(0xff5a2a, 2), t, 0, 5, -3); }
      for (let i = 0; i < 14; i++) { const r = lumpy(rnd(3, 9), 1, MAT.ashrock); const a = rnd(0, 6.28), d = rnd(60, 160); r.position.set(Math.cos(a) * d, rnd(5, 60), Math.sin(a) * d); r.userData.spin = rnd(-.3, .3); R.add(r); }
      ring(R, 39, 0xff5a2a);
    },
    mine(R) { // 一圈圈往外升高的露天矿坑台阶 + 挖掘机 + 储料塔
      for (let i = 0; i < 6; i++) { const r = 44 + i * 16, y = i * 5 - 2;
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 5.2, 64, 1, true), MAT.redrock); wall.material = MAT.redrock; wall.position.y = y + 2.6; wall.material.side = THREE.DoubleSide; R.add(wall);
        const top = new THREE.Mesh(new THREE.RingGeometry(r, r + 16, 64), MAT.redrock); top.rotation.x = -Math.PI / 2; top.position.y = y + 5.2; R.add(top); }
      [[-60, 6, -60, .8], [70, 11, -40, -1.1], [20, 21, 95, 3]].forEach(([x, y, z, ry]) => { const ex = new THREE.Group(); ex.position.set(x, y, z); ex.rotation.y = ry; R.add(ex);
        box(10, 6, 8, MAT.yellow, ex, 0, 5, 0); box(12, 2, 10, MAT.dark, ex, 0, 1, 0); box(2, 2, 26, MAT.yellow, ex, 0, 14, 10, 0, -.6); box(1.4, 1.4, 16, MAT.yellow, ex, 0, 16, 28, 0, .7);
        box(5, 4, 4, MAT.dark, ex, 0, 8, 34); });
      [[48, 0, 70], [55, 0, 76], [62, 0, 68]].forEach(([x, , z]) => { cyl(4, 4, 22, MAT.light, R, x, 11 + 6, z, 18); const c = new THREE.Mesh(new THREE.ConeGeometry(4, 5, 18), MAT.light); c.position.set(x, 30.5, z); R.add(c); });
    },
    dock(R) { // 地底船坞：拱形岩洞 + 支撑梁 + 黑水 + 顶灯
      const water = new THREE.Mesh(new THREE.RingGeometry(36, 220, 64), MAT.water); water.rotation.x = -Math.PI / 2; water.position.y = -1.6; R.add(water);
      for (let i = -3; i <= 3; i++) { const a = new THREE.Mesh(new THREE.TorusGeometry(64, 3.5, 8, 30, Math.PI), MAT.dark); a.position.set(0, 0, i * 26); R.add(a);
        box(130, 1.2, 1.2, emis(0xa8d8ff, 1.2), R, 0, 58, i * 26); }
      [-1, 1].forEach(s => { box(8, 70, 220, MAT.concrete, R, s * 70, 30, 0); for (let i = -4; i <= 4; i++) box(4, 60, 4, MAT.steel, R, s * 64, 30, i * 22); });
      const roof = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), MAT.rock); roof.rotation.x = Math.PI / 2; roof.position.y = 66; R.add(roof);
      // 停在船坞里的半截战舰
      const ship = new THREE.Group(); ship.position.set(-40, 2, -80); ship.rotation.y = .4; R.add(ship); box(24, 14, 80, MAT.steel, ship, 0, 6, 0); box(10, 10, 20, MAT.light, ship, 0, 18, -10);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(12, 26, 4), MAT.steel); nose.rotation.x = Math.PI / 2; nose.rotation.y = Math.PI / 4; nose.position.set(0, 6, 53); ship.add(nose);
    },
    bulwark(R) { // 沿着防线战舰作战：两侧是长长的舰体和炮塔
      [-1, 1].forEach(s => { const hull = new THREE.Group(); hull.position.set(s * 78, -12, 0); R.add(hull);
        box(36, 26, 420, MAT.steel, hull, 0, 0, 0); box(26, 8, 380, MAT.light, hull, 0, 17, 0); box(1, 1, 400, emis(0xff4a3a, 1.4), hull, -s * 18.2, 8, 0);
        for (let i = -3; i <= 3; i++) { const t = new THREE.Group(); t.position.set(0, 22, i * 50); hull.add(t); cyl(7, 8, 5, MAT.dark, t, 0, 0, 0, 16);
          [-2, 2].forEach(x => cyl(.9, .9, 22, MAT.steel, t, x, 2, 10, 8, Math.PI / 2 - .25)); t.rotation.y = -s * .8; R.userData.turrets = (R.userData.turrets || []).concat(t); } });
      for (let i = 0; i < 4; i++) { const sat = new THREE.Group(); sat.position.set(rnd(-140, 140), rnd(50, 90), rnd(-220, -140)); R.add(sat);
        box(6, 6, 6, MAT.light, sat, 0, 0, 0); [-1, 1].forEach(s => box(18, .3, 7, std(0x1a3a8a, { metalness: .8, roughness: .2 }), sat, s * 13, 0, 0)); }
      debris(R, 10, MAT.steel, 90, 180, 20, 70);
    },
    fleet(R) { // 两支舰队在远处交火
      const ships = []; const mk = (L, col) => { const g = new THREE.Group(); box(L * .18, L * .1, L, MAT.steel, g, 0, 0, 0); box(L * .08, L * .08, L * .25, MAT.light, g, 0, L * .08, -L * .15);
        const n = new THREE.Mesh(new THREE.ConeGeometry(L * .1, L * .25, 4), MAT.steel); n.rotation.x = Math.PI / 2; n.rotation.y = Math.PI / 4; n.position.z = L * .62; g.add(n);
        [-1, 1].forEach(s => { cyl(L * .035, L * .035, L * .06, emis(col, 3), g, s * L * .05, 0, -L * .52, 10, Math.PI / 2); }); return g; };
      for (let i = 0; i < 9; i++) { const side = i % 2 ? 1 : -1, L = rnd(30, 80); const s = mk(L, side > 0 ? 0x6ab8ff : 0xff6a3a);
        s.position.set(rnd(-200, 200), rnd(30, 110), -120 - rnd(0, 140) * (side > 0 ? 1 : .6)); s.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2; s.userData.v = side * rnd(3, 8); R.add(s); ships.push(s); }
      R.userData.ships = ships; R.userData.shots = [];
    },
    dunes(R) { // 沙丘 + 半埋的古代巨像遗迹 + 帐篷
      for (let i = 0; i < 22; i++) { const a = rnd(0, 6.28), r = rnd(25, 55), d = rnd(42 + r, 220); const s = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, 6.3, 0, Math.PI / 2), MAT.sand);
        s.scale.y = rnd(.18, .35); s.position.set(Math.cos(a) * d, -3, Math.sin(a) * d); s.receiveShadow = true; R.add(s); }
      const ruin = new THREE.Group(); ruin.position.set(-30, 0, -110); R.add(ruin);
      box(10, 46, 8, MAT.stone, ruin, -14, 18, 0, 0, 0, .3); box(10, 40, 8, MAT.stone, ruin, 16, 15, 4, .2, 0, -.35); box(44, 8, 9, MAT.stone, ruin, 0, 36, 2, .1, 0, .05);
      const head = lumpy(9, 1, MAT.stone, .15); head.position.set(40, 4, -20); ruin.add(head); box(6, 6, 30, MAT.stone, ruin, 55, 2, 0, .3, .1, .2);
      [[60, 70], [70, 62]].forEach(([x, z]) => { const t = new THREE.Mesh(new THREE.ConeGeometry(5, 5, 4), std(0x9a7a50, { metalness: 0, roughness: 1 })); t.position.set(x, 2.5, z); t.rotation.y = .8; R.add(t); });
    },
    metro(R) { // 环形都市：一圈高楼 + 头顶的城市环 + 高架路
      for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28 + rnd(-.05, .05), d = rnd(70, 170), h = rnd(30, 150), w = rnd(10, 22);
        const b = box(w, h, w, MAT.win, R, Math.cos(a) * d, h / 2 - 4, Math.sin(a) * d, -a); b.material = MAT.win; b.castShadow = false;
        if (Math.random() < .3) cyl(.6, .6, 18, MAT.steel, R, b.position.x, h + 5, b.position.z, 6); }
      const arc = new THREE.Mesh(new THREE.TorusGeometry(280, 14, 8, 80, Math.PI), MAT.light); arc.position.set(0, -40, -120); arc.rotation.x = -.5; R.add(arc);
      const lights = new THREE.Mesh(new THREE.TorusGeometry(280, 14.5, 4, 80, Math.PI), emis(0x6af0d0, .8)); lights.scale.set(1, 1, .1); lights.position.copy(arc.position); lights.rotation.copy(arc.rotation); R.add(lights);
      [0, 1.2, 2.4].forEach(ry => { const hw = new THREE.Group(); hw.rotation.y = ry; R.add(hw); box(6, 1.5, 400, MAT.concrete, hw, 60, 22, 0); box(.3, .3, 400, emis(0xffb060, 2), hw, 57, 23, 0); });
    },
    skyhook(R) { // 发射塔（桁架）+ 吊车 + 云海
      const tower = new THREE.Group(); tower.position.set(46, 0, -70); R.add(tower);
      const H = 230, s = 7; [[-s, -s], [s, -s], [s, s], [-s, s]].forEach(([x, z]) => cyl(.9, .9, H, MAT.light, tower, x, H / 2 - 30, z, 8));
      for (let y = -20; y < H - 30; y += 12) { box(2 * s, .8, .8, MAT.steel, tower, 0, y, -s); box(2 * s, .8, .8, MAT.steel, tower, 0, y, s); box(.8, .8, 2 * s, MAT.steel, tower, -s, y, 0); box(.8, .8, 2 * s, MAT.steel, tower, s, y, 0);
        box(.5, 17, .5, MAT.steel, tower, 0, y + 6, -s, 0, 0, .78); }
      for (let i = 0; i < 6; i++) box(.6, .6, .6, emis(0xff3a2a, 3), tower, 0, 20 + i * 34, s + .8);
      const rocket = new THREE.Group(); rocket.position.set(-14, 0, 0); tower.add(rocket); cyl(6, 6, 120, MAT.light, rocket, 0, 40, 0, 20);
      const n = new THREE.Mesh(new THREE.ConeGeometry(6, 18, 20), MAT.light); n.position.y = 109; rocket.add(n); cyl(6.1, 6.1, 4, std(0x2a4aa8), rocket, 0, 70, 0, 20);
      const crane = new THREE.Group(); crane.position.set(-60, 0, -60); R.add(crane); cyl(1.2, 1.2, 90, MAT.yellow, crane, 0, 45, 0, 6); box(60, 2.5, 2.5, MAT.yellow, crane, 18, 90, 0);
      const cc = document.createElement('canvas'); cc.width = cc.height = 256; const x = cc.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 60; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.translate(rnd(0, 256), rnd(0, 256)); x.scale(rnd(20, 50), rnd(10, 25)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
      const ct = new THREE.CanvasTexture(cc); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(4, 4);
      const clouds = new THREE.Mesh(new THREE.RingGeometry(40, 330, 48), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: .9, depthWrite: false }));
      clouds.rotation.x = -Math.PI / 2; clouds.position.y = -14; R.add(clouds); R.userData.clouds = ct;
    },
    hangar(R) { // 旗舰机库：四面墙、顶部龙门吊、整备架
      const room = new THREE.Mesh(new THREE.BoxGeometry(170, 60, 170), std(0x3a4048, { side: THREE.BackSide, metalness: .5, roughness: .6 })); room.position.y = 26; armorOn(room.material); R.add(room);
      for (let i = -3; i <= 3; i++) { box(170, 3, 3, MAT.yellow, R, 0, 46, i * 22); box(60, .6, 2, emis(0xe8f2ff, 2), R, 0, 55.5, i * 22 + 11); }
      const gantry = new THREE.Group(); gantry.position.set(0, 44, 0); R.add(gantry); box(6, 4, 170, MAT.yellow, gantry, 0, 0, 0); box(4, 6, 4, MAT.dark, gantry, 0, -4, 0); R.userData.gantry = gantry;
      [-1, 1].forEach(s => { for (let i = -2; i <= 2; i++) { const bay = new THREE.Group(); bay.position.set(s * 74, 0, i * 30); R.add(bay);
        [-6, 6].forEach(z => box(1.5, 34, 1.5, MAT.yellow, bay, 0, 17, z)); [10, 20, 30].forEach(y => box(1.5, 1, 14, MAT.yellow, bay, 0, y, 0));
        box(6, 22, 8, MAT.dark, bay, s * 2, 15, 0); box(4, 4, 4, emis(0x55e6ff, 1.2), bay, s * 2 - s * 3.2, 25, 0); } });
      box(30, 30, 1, emis(0xff8a2a, .9), R, 0, 22, -84.4);
    },
    stage() {}
  };
  function debris(R, n, m, d0, d1, y0, y1) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), d = rnd(d0, d1); const b = box(rnd(2, 8), rnd(1, 4), rnd(2, 10), m, R, Math.cos(a) * d, rnd(y0, y1), Math.sin(a) * d, rnd(0, 6), rnd(0, 6), rnd(0, 6)); b.userData.spin = rnd(-.25, .25); } }
  function ring(R, n, col) { for (let i = 0; i < 6; i++) { const l = box(1.2, 1.2, 1.2, emis(col, 2.4), R, Math.cos(i) * 60, 2, Math.sin(i) * 60); l.userData.blink = rnd(0, 6); } }

  // ================= 补给整备点 =================
  const DEP = { g: null, field: null, ring: null, arms: [], label: null, cd: 0, x: 0, z: 0, name: '', en: '' };
  function buildDepot() {
    const g = new THREE.Group(); DEP.g = g;
    const pad = cyl(3.1, 3.4, .5, MAT.steel, g, 0, .25, 0, 6); box(6.6, .05, .6, hazard, g, 0, .52, 2.6); box(6.6, .05, .6, hazard, g, 0, .52, -2.6);
    DEP.ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.75, 48), new THREE.MeshBasicMaterial({ color: 0x4fffa0, transparent: true, opacity: .9, toneMapped: false, side: THREE.DoubleSide }));
    DEP.ring.rotation.x = -Math.PI / 2; DEP.ring.position.y = .54; g.add(DEP.ring);
    DEP.field = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.9, 5, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x4fffa0, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    DEP.field.position.y = 3; g.add(DEP.field);
    [-1, 1].forEach(s => { const base = new THREE.Group(); base.position.set(s * 4, 0, -1.4); g.add(base); box(1.6, 1, 1.6, MAT.yellow, base, 0, .5, 0);
      const up = new THREE.Group(); up.position.y = 1; base.add(up); box(.5, 2.6, .5, MAT.yellow, up, 0, 1.3, 0);
      const fore = new THREE.Group(); fore.position.y = 2.6; up.add(fore); box(.4, .4, 2.4, MAT.yellow, fore, 0, 0, 1.1); const tip = box(.3, .3, .5, emis(0x4fffa0, 2), fore, 0, 0, 2.4);
      DEP.arms.push({ s, base, up, fore, tip }); });
    // 名牌
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; DEP.labelCtx = c.getContext('2d'); DEP.labelTex = new THREE.CanvasTexture(c);
    DEP.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: DEP.labelTex, transparent: true, depthWrite: false, toneMapped: false })); DEP.label.scale.set(6.4, 1.2, 1); DEP.label.position.y = 6.4; g.add(DEP.label);
    return g;
  }
  function drawLabel() { const x = DEP.labelCtx, en = typeof LANG !== 'undefined' && LANG === 'en'; x.clearRect(0, 0, 512, 96);
    x.fillStyle = 'rgba(4,20,16,.72)'; x.beginPath(); x.moveTo(16, 4); x.lineTo(508, 4); x.lineTo(496, 92); x.lineTo(4, 92); x.closePath(); x.fill();
    x.strokeStyle = DEP.cd > 0 ? '#ffb040' : '#4fffa0'; x.lineWidth = 3; x.stroke();
    x.fillStyle = '#e8fff4'; x.font = 'bold 36px sans-serif'; x.textAlign = 'center'; x.fillText((en ? '[SUPPLY] ' : '【补给区】') + (en ? DEP.en : DEP.name), 256, 46);
    x.font = '24px sans-serif'; x.fillStyle = DEP.cd > 0 ? '#ffc070' : '#9fffd0'; x.fillText(DEP.cd > 0 ? (en ? 'Recharging ' : '整备中 ') + Math.ceil(DEP.cd) + 's' : (en ? 'Stand here: repair + EN + boost' : '站上来：修复 + EN + 推进'), 256, 80);
    DEP.labelTex.needsUpdate = true; }
  let lastLabel = -1;
  function depotTick(dt, t) {
    if (!DEP.g || !DEP.g.visible) return;
    const ready = DEP.cd <= 0; DEP.cd = Math.max(0, DEP.cd - dt);
    DEP.field.material.opacity = ready ? .13 + .06 * Math.sin(t * 3) : .04; DEP.field.material.color.setHex(ready ? 0x4fffa0 : 0xffb040);
    DEP.ring.material.color.setHex(ready ? 0x4fffa0 : 0xffb040); DEP.ring.rotation.z += dt * (ready ? .8 : .2);
    DEP.arms.forEach((a, i) => { const w = ready ? 1 : 3; a.base.rotation.y = a.s * (.5 + .35 * Math.sin(t * .7 * w + i)); a.up.rotation.x = -.2 + .25 * Math.sin(t * .9 * w + i * 2); a.fore.rotation.x = .5 + .35 * Math.sin(t * 1.3 * w + i); });
    const sec = Math.ceil(DEP.cd); if (sec !== lastLabel) { lastLabel = sec; drawLabel(); }
    if (!(typeof MODE !== 'undefined' && MODE === 'level' && LV.state === 'fight' && !PL.dead && APP.state === 'game')) return;
    const d = Math.hypot(rig.position.x - DEP.x, rig.position.z - DEP.z);
    if (ready && d < 2.9) {
      DEP.cd = 30; const amt = Math.round(PL.max * .3); PL.hp = Math.min(PL.max, PL.hp + amt); OV.en = OV.enMax; if (typeof BST !== 'undefined') BST.g = BST.max;
      if (typeof AMMO !== 'undefined' && AMMO.refill) AMMO.refill();
      healPop('+' + amt + ' HP · EN MAX', '#4fffa0'); toast('🔧 ' + DEP.name + '：整备完成！');
      try { groundRing(new THREE.Vector3(DEP.x, .1, DEP.z), 0x4fffa0, 1, 10, .7); } catch (e) {}
      if (AC) SFX.clank(); lastLabel = -1;
    }
  }

  // ================= 应用关卡 =================
  const ROOT = new THREE.Group(); scene.add(ROOT);           // 远景
  const COVER_ROOT = new THREE.Group(); scene.add(COVER_ROOT); // 掩体 + 补给点
  const BUILT = {}; let cur = null;
  function apply(k) {
    const S = DATA.stages[k]; if (!S) return;
    Object.values(BUILT).forEach(g => g.visible = false);
    if (!BUILT[k]) { const g = new THREE.Group(); ROOT.add(g); try { (SETS[S.set] || SETS.stage)(g, k); } catch (e) { console.warn('set', k, e); } BUILT[k] = g;
      g.traverse(o => { if (o.isMesh && o.geometry && o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere(); }); }
    BUILT[k].visible = true; cur = BUILT[k];
    // 掩体
    while (COVER_ROOT.children.length) { const o = COVER_ROOT.children.pop(); if (o !== DEP.g) o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
    OBST.length = 0;
    (S.cover || []).forEach(([kind, x, z, ry]) => { const f = COVER[kind]; if (!f) return; const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; COVER_ROOT.add(g);
      const cols = f(g, k) || []; const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
      cols.forEach(([lx, lz, r, h]) => OBST.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c, r, h })); });
    COVER_ROOT.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // 补给点
    if (!DEP.g) buildDepot(); COVER_ROOT.add(DEP.g);
    const [nm, en, dx, dz] = S.depot || ['补给区', 'Supply Bay', -18, 14]; DEP.name = nm; DEP.en = en; DEP.x = dx; DEP.z = dz; DEP.g.position.set(dx, 0, dz); DEP.g.rotation.y = Math.atan2(-dx, -dz); DEP.cd = 0; lastLabel = -1; drawLabel();
    const pc = COVER_ROOT.children.filter(o => o.userData.glowCol);
  }
  function tick(dt) {
    const t = performance.now() * .001;
    if (cur) { cur.traverse(o => { const u = o.userData; if (u.spin && o.isMesh) { o.rotation.x += u.spin * dt * .3; o.rotation.y += u.spin * dt; }
        if (u.blink !== undefined) o.visible = Math.sin(t * 3 + u.blink) > -.2; });
      const u = cur.userData;
      if (u.spin && u.spin.rotation) u.spin.rotation.y += dt * .01;
      if (u.ships) { u.ships.forEach(s => { s.position.x += s.userData.v * dt; if (s.position.x > 260) s.position.x = -260; if (s.position.x < -260) s.position.x = 260; });
        if (Math.random() < dt * 2.5) { const a = u.ships[(Math.random() * u.ships.length) | 0], b = u.ships[(Math.random() * u.ships.length) | 0];
          if (a !== b) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 1, 6), new THREE.MeshBasicMaterial({ color: Math.random() < .5 ? 0x6ab8ff : 0xff6a3a, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
            const p = a.position, q = b.position, L = p.distanceTo(q); m.scale.y = L; m.position.copy(p).add(q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()); cur.add(m); u.shots.push({ m, t: 0 }); } }
        u.shots = u.shots.filter(s => { s.t += dt; s.m.material.opacity = 1 - s.t / .35; if (s.t > .35) { cur.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); return false; } return true; }); }
      if (u.clouds) u.clouds.offset.x += dt * .004;
      if (u.gantry) u.gantry.position.x = Math.sin(t * .15) * 40;
      if (u.turrets) u.turrets.forEach((tt, i) => tt.rotation.y += Math.sin(t * .3 + i) * dt * .1);
    }
    COVER_ROOT.children.forEach(g => { if (g.userData.boom) g.userData.boom.rotation.y = Math.sin(t * .2 + g.position.x) * .8; });
    COVER_ROOT.traverse(o => { if (o.userData.flicker) o.visible = Math.random() > .08; });
    depotTick(dt, t);
  }

  return {
    DATA, DEP, apply, tick, SETS, COVER,
    late() {
      // 旧的箱子和柱子拿掉，换成每关自己的掩体
      OBSTG.forEach(g => { if (g.parent) g.parent.remove(g); }); OBSTG.length = 0; OBSTG.push(COVER_ROOT); DECKX.push(ROOT);
      // 关卡改名、新关卡、顺序
      for (const [k, S] of Object.entries(DATA.stages)) {
        if (!STAGES[k] && S.base) STAGES[k] = Object.assign({ icon: S.icon }, S.base);
        const st = STAGES[k]; if (!st) continue;
        if (S.name) st.name = S.name; if (S.icon) st.icon = S.icon; if (S.desc) st.desc = S.desc; if (S.fx) st.fx = S.fx; if (S.patch) Object.assign(st, S.patch);
        if (S.no) st.no = S.no; st.en = S.en;
      }
      const ord = DATA.order.filter(k => STAGES[k]).concat(Object.keys(STAGES).filter(k => !DATA.order.includes(k)));
      const tmp = ord.map(k => [k, STAGES[k]]); Object.keys(STAGES).forEach(k => delete STAGES[k]); tmp.forEach(([k, v]) => STAGES[k] = v);
      try { Object.assign(STAGE_MUSIC, { bulwark: 'cosmos', fleet: 'cosmos', dunes: 'frontier' }); } catch (e) {}
      try { Object.assign(GRADE_LOOK, { bulwark: [[0.1, 0.18, 0.4], [1.0, 0.75, 0.55], 1.08], fleet: [[0.12, 0.1, 0.4], [1.0, 0.7, 0.5], 1.12], dunes: [[0.35, 0.22, 0.1], [1.0, 0.85, 0.6], 1.08] }); } catch (e) {}
      try { Object.assign(MOTES.COL, { bulwark: 0x9fd0ff, fleet: 0xffb070, dunes: 0xffe0a0 }); } catch (e) {}
      // 英文名
      try { Object.values(DATA.stages).forEach(S => { if (S.name && S.en) I18N_EN[S.name] = S.en; }); } catch (e) {}
      const _as = applyStage; applyStage = function (k) { if (!STAGES[k]) k = 'space'; const r = _as.apply(this, arguments); try { apply(k); } catch (e) { console.warn('arena', e); } return r; };
      apply(typeof STAGE !== 'undefined' && STAGES[STAGE] ? STAGE : 'space');
      const _mt = motesTick; motesTick = function (dt) { _mt(dt); try { tick(dt); } catch (e) {} };
    }
  };
})();
