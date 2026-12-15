// ================= 战斗特效（src/vfx.js） =================
// 在原有特效上再加一层：拉丝火花、硝烟、枪口闪光、冲击波球壳、地面焦痕、
// 推进冲刺音爆环、落地扬尘、受伤红屏 + 色散、觉醒光柱、低血量冒烟。
// 全部用对象池，手机和低画质自动减量。挂钩在 VFX.late() 里做（index.html 结尾调用）。
const VFX = (function () {
  const LITE = IS_MOBILE;
  const NS = LITE ? 120 : 260;      // 火花条数
  const NM = LITE ? 18 : 42;        // 烟雾数
  const NF = 8, NW = LITE ? 3 : 5, ND = LITE ? 6 : 12;
  const ROOT = new THREE.Group(); ROOT.name = 'vfx'; scene.add(ROOT);
  const add = THREE.AdditiveBlending;
  const glow = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: add, depthWrite: false, toneMapped: false });
  const fx = () => (typeof Q !== 'undefined' && Q.fx != null ? Q.fx : 1) * (typeof QKEY !== 'undefined' && QKEY === 'low' ? .5 : 1);
  const col = c => new THREE.Color(typeof tc === 'function' ? tc(c) : c);
  const tex = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); return t; };

  // ---------- 拉丝火花：一条 LineSegments 画全部，按速度拉长，带重力 ----------
  const S = (function () {
    const pos = new Float32Array(NS * 6), cl = new Float32Array(NS * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: add, depthWrite: false, toneMapped: false }));
    m.frustumCulled = false; m.renderOrder = 15; ROOT.add(m);
    const P = []; for (let i = 0; i < NS; i++) P.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), life: 0, t: 1, g: 1, len: .05 });
    let cur = 0;
    function spawn(at, dir, n, speed, c, o = {}) {
      n = Math.max(1, Math.round(n * fx())); const cc = col(c);
      for (let i = 0; i < n; i++) {
        const s = P[cur++ % NS]; s.p.copy(at);
        s.v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(o.spread ?? 1.2);
        if (dir) s.v.add(dir); s.v.normalize().multiplyScalar(speed * (.45 + Math.random() * .9));
        s.c.copy(cc).lerp(new THREE.Color(1, 1, 1), Math.random() * .6);
        s.life = (o.life ?? .45) * (.6 + Math.random() * .7); s.t = 0; s.g = o.grav ?? 22; s.len = o.len ?? .045;
      }
    }
    function tick(dt) {
      for (let i = 0; i < NS; i++) {
        const s = P[i], j = i * 6;
        if (s.t >= s.life) { pos[j] = pos[j + 3] = 0; pos[j + 1] = pos[j + 4] = -999; pos[j + 2] = pos[j + 5] = 0; continue; }
        s.t += dt; s.v.y -= s.g * dt; s.v.multiplyScalar(Math.max(0, 1 - dt * 2.2)); s.p.addScaledVector(s.v, dt);
        if (s.p.y < .05 && s.v.y < 0) { s.p.y = .05; s.v.y *= -.35; s.v.x *= .6; s.v.z *= .6; }
        const k = 1 - s.t / s.life, L = s.len;
        pos[j] = s.p.x; pos[j + 1] = s.p.y; pos[j + 2] = s.p.z;
        pos[j + 3] = s.p.x - s.v.x * L; pos[j + 4] = s.p.y - s.v.y * L; pos[j + 5] = s.p.z - s.v.z * L;
        cl[j] = s.c.r * k; cl[j + 1] = s.c.g * k; cl[j + 2] = s.c.b * k; cl[j + 3] = s.c.r * k * .2; cl[j + 4] = s.c.g * k * .2; cl[j + 5] = s.c.b * k * .2;
      }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    }
    return { spawn, tick, mesh: m };
  })();

  // ---------- 硝烟：柔边精灵，慢慢升起、变大、变淡 ----------
  const SMOKE = tex(64, (x, n) => {
    for (let i = 0; i < 9; i++) { const r = n * (.16 + Math.random() * .14), cx = n / 2 + (Math.random() - .5) * n * .3, cy = n / 2 + (Math.random() - .5) * n * .3;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
  });
  const M = []; for (let i = 0; i < NM; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SMOKE, transparent: true, depthWrite: false, opacity: 0, color: 0x555555 }));
    s.visible = false; s.renderOrder = 6; ROOT.add(s); M.push({ s, t: 1, life: 1, v: new THREE.Vector3(), r0: 1, r1: 3, o: .6, spin: 0 });
  }
  let mc = 0;
  function smoke(at, n = 3, o = {}) {
    if (typeof QKEY !== 'undefined' && QKEY === 'low') n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const P = M[mc++ % NM]; P.s.visible = true; P.t = 0; P.life = (o.life ?? 1.6) * (.7 + Math.random() * .6);
      P.s.position.copy(at).add(new THREE.Vector3((Math.random() - .5) * (o.spread ?? 1.2), Math.random() * .5, (Math.random() - .5) * (o.spread ?? 1.2)));
      P.v.set((Math.random() - .5) * .8, (o.rise ?? 1.6) * (.6 + Math.random() * .8), (Math.random() - .5) * .8);
      P.r0 = (o.size ?? 1.6) * (.6 + Math.random() * .5); P.r1 = P.r0 * (o.grow ?? 2.6); P.o = o.op ?? .55; P.spin = (Math.random() - .5) * 1.2;
      P.s.material.color.set(o.col ?? (Math.random() < .5 ? 0x4a4a4e : 0x6a6660)); P.s.material.rotation = Math.random() * 6.28;
    }
  }
  function smokeTick(dt) {
    for (const P of M) { if (!P.s.visible) continue; P.t += dt; const k = P.t / P.life; if (k >= 1) { P.s.visible = false; continue; }
      P.s.position.addScaledVector(P.v, dt); P.v.multiplyScalar(1 - dt * .8); const r = P.r0 + (P.r1 - P.r0) * (1 - Math.pow(1 - k, 2));
      P.s.scale.set(r, r, 1); P.s.material.rotation += P.spin * dt; P.s.material.opacity = P.o * Math.min(1, k * 6) * (1 - k); }
  }

  // ---------- 枪口闪光 / 命中耀斑：星形精灵 + 一盏共用点光源（手机不加光源） ----------
  const STAR = tex(128, (x, n) => {
    const h = n / 2, g = x.createRadialGradient(h, h, 0, h, h, h); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.15, 'rgba(255,255,255,.9)'); g.addColorStop(.45, 'rgba(255,255,255,.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,255,255,.95)';
    for (let i = 0; i < 6; i++) { x.save(); x.translate(h, h); x.rotate(i * Math.PI / 3 + (i % 2) * .2); const L = i % 2 ? h * .55 : h * .98, w = i % 2 ? 2.5 : 4.5; x.beginPath(); x.moveTo(-L, 0); x.lineTo(0, -w); x.lineTo(L, 0); x.lineTo(0, w); x.fill(); x.restore(); }
  });
  const F = []; for (let i = 0; i < NF; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR, transparent: true, blending: add, depthWrite: false, depthTest: false, toneMapped: false }));
    s.visible = false; s.renderOrder = 21; ROOT.add(s); F.push({ s, t: 1, life: .1, r: 2 });
  }
  const LIGHT = LITE ? null : new THREE.PointLight(0xffffff, 0, 14, 2); if (LIGHT) scene.add(LIGHT);
  let lightT = 1, lightI = 0, fc = 0;
  function flash(at, c, size = 2.2, life = .09, light = 6) {
    const P = F[fc++ % NF]; P.s.position.copy(at); P.s.visible = true; P.t = 0; P.life = life; P.r = size;
    P.s.material.color.copy(col(c)).lerp(new THREE.Color(1, 1, 1), .35); P.s.material.rotation = Math.random() * 6.28;
    if (LIGHT && light) { LIGHT.position.copy(at); LIGHT.color.copy(col(c)); lightI = light; lightT = 0; }
  }
  function flashTick(dt) {
    for (const P of F) { if (!P.s.visible) continue; P.t += dt; const k = P.t / P.life; if (k >= 1) { P.s.visible = false; continue; }
      const r = P.r * (k < .3 ? .6 + k * 1.6 : 1.1 - (k - .3) * .6); P.s.scale.set(r, r, 1); P.s.material.opacity = 1 - k * k; }
    if (LIGHT) { lightT += dt; LIGHT.intensity = lightT < .14 ? lightI * (1 - lightT / .14) : 0; }
  }

  // ---------- 冲击波球壳：菲涅尔边缘发光，从中心炸开 ----------
  const shellMat = c => new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(c) }, uO: { value: 1 } }, transparent: true, depthWrite: false, blending: add, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uO; varying vec3 vN; varying vec3 vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); f=pow(f,2.6); gl_FragColor=vec4(uC*(f*2.2+.04),1.)*uO; }'
  });
  const SPH = new THREE.SphereGeometry(1, LITE ? 20 : 32, LITE ? 14 : 20);
  const W = []; for (let i = 0; i < NW; i++) { const m = new THREE.Mesh(SPH, shellMat(0xffffff)); m.visible = false; m.renderOrder = 14; ROOT.add(m); W.push({ m, t: 1, life: .5, r0: .5, r1: 8, flat: 1 }); }
  let wc = 0;
  function shell(at, c, r1 = 8, life = .5, flat = 1, r0 = .6) {
    const P = W[wc++ % NW]; P.m.position.copy(at); P.m.visible = true; P.t = 0; P.life = life; P.r0 = r0; P.r1 = r1; P.flat = flat;
    P.m.material.uniforms.uC.value.copy(col(c));
  }
  function shellTick(dt) {
    for (const P of W) { if (!P.m.visible) continue; P.t += dt; const k = P.t / P.life; if (k >= 1) { P.m.visible = false; continue; }
      const r = P.r0 + (P.r1 - P.r0) * (1 - Math.pow(1 - k, 3)); P.m.scale.set(r, r * P.flat, r); P.m.material.uniforms.uO.value = Math.pow(1 - k, 1.5); }
  }

  // ---------- 地面焦痕：击毁后留在地上几秒 ----------
  const SCORCH = tex(128, (x, n) => { const h = n / 2, g = x.createRadialGradient(h, h, 0, h, h, h); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.55, 'rgba(10,8,6,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 2; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28; x.beginPath(); x.moveTo(h, h); x.lineTo(h + Math.cos(a) * h * .95, h + Math.sin(a) * h * .95); x.stroke(); } });
  const GLOWR = tex(128, (x, n) => { const h = n / 2, g = x.createRadialGradient(h, h, 0, h, h, h); g.addColorStop(0, 'rgba(255,200,120,1)'); g.addColorStop(.35, 'rgba(255,90,20,.6)'); g.addColorStop(1, 'rgba(255,40,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  const D = []; for (let i = 0; i < ND; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: SCORCH, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
    const e = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: GLOWR, transparent: true, depthWrite: false, blending: add, opacity: 0, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    m.rotation.x = e.rotation.x = -Math.PI / 2; m.visible = e.visible = false; m.renderOrder = 2; e.renderOrder = 3; ROOT.add(m); ROOT.add(e); D.push({ m, e, t: 9, life: 7 });
  }
  let dc = 0;
  function scorch(at, r = 3) { const P = D[dc++ % ND]; P.t = 0; [P.m, P.e].forEach(o => { o.visible = true; o.position.set(at.x, .04 + dc * .0005, at.z); o.scale.set(r * 2, r * 2, 1); o.rotation.z = Math.random() * 6.28; }); P.e.scale.multiplyScalar(.7); }
  function scorchTick(dt) {
    for (const P of D) { if (!P.m.visible) continue; P.t += dt; const k = P.t / P.life; if (k >= 1) { P.m.visible = P.e.visible = false; continue; }
      P.m.material.opacity = .8 * (k > .7 ? (1 - k) / .3 : 1); P.e.material.opacity = Math.max(0, 1 - P.t / 1.6) * .9; }
  }

  // ---------- 受伤红屏 ----------
  const HURT = document.createElement('div');
  HURT.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;z-index:3;background:radial-gradient(ellipse at center,rgba(255,0,0,0) 45%,rgba(220,20,30,.45) 78%,rgba(150,0,15,.9) 100%)';
  let hurt = 0, chroma = 0;
  function hurtTick(dt) {
    hurt = Math.max(0, hurt - dt * 1.5); chroma = Math.max(0, chroma - dt * 3);
    const low = (typeof MODE !== 'undefined' && MODE === 'level' && typeof PL !== 'undefined' && PL.max && !PL.dead && PL.hp / PL.max < .3) ? .18 + .12 * Math.sin(performance.now() * .006) : 0;
    HURT.style.opacity = Math.min(1, hurt + low).toFixed(3);
    if (chroma > 0 && typeof GRADE !== 'undefined' && GRADE) { const u = GRADE.uniforms.uCA; u.value = Math.max(u.value, chroma * 1.5); }
  }

  // ---------- 持续状态：冲刺尾焰、落地扬尘、低血量冒烟、觉醒光柱 ----------
  let wasAir = false, airT = 0, dashPrev = -1, lowT = 0, pillar = null;
  function heroCol() { try { return v28HeroCol(); } catch (e) { return 0x8fe6ff; } }
  function makePillar() {
    const g = new THREE.CylinderGeometry(1, 1.6, 40, 24, 1, true); g.translate(0, 20, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color() }, uO: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: add, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uC; uniform float uO; uniform float uT; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-abs(dot(vN,vV)),1.6); float s=.65+.35*sin(vU.y*40.-uT*18.+vU.x*25.); float fade=(1.-vU.y)*smoothstep(0.,.08,vU.y+.02); gl_FragColor=vec4(uC*(f*1.8+.15)*s*fade,1.)*uO; }'
    }));
    m.visible = false; m.renderOrder = 13; ROOT.add(m); return m;
  }
  function stateTick(dt) {
    if (typeof MODE === 'undefined' || MODE !== 'level' || typeof rig === 'undefined') { wasAir = false; return; }
    const y = rig.position.y, air = y > .6;
    if (air) airT += dt;
    if (wasAir && !air && airT > .35) { const p = new THREE.Vector3(rig.position.x, .2, rig.position.z); smoke(p, 4, { size: 1.4, rise: .5, spread: 2.2, grow: 2.2, life: 1, col: 0x8a8070, op: .45 }); S.spawn(p, new THREE.Vector3(0, .3, 0), 8, 6, 0xffd9a0, { grav: 18, life: .35 }); if (typeof groundRing === 'function') groundRing(p, 0xcfc6b0, .6, 4.5, .35, .5); }
    if (!air) airT = 0; wasAir = air;
    // 冲刺：开头一个音爆环 + 尾焰拉丝
    if (typeof BST !== 'undefined') {
      if (BST.dash >= 0 && dashPrev < 0) {
        const back = rigW(0, 2.4, -1.2), c = heroCol();
        shell(back, c, 3.2, .3, .35, .4); flash(back, c, 3, .1, 4);
        S.spawn(back, new THREE.Vector3(-BST.dx * 2, .2, -BST.dz * 2), 14, 16, c, { grav: 4, life: .3, len: .03, spread: .6 });
        smoke(new THREE.Vector3(rig.position.x, .3, rig.position.z), 3, { size: 1.2, rise: .4, spread: 1.4, life: .8, col: 0x9a9488, op: .35 });
      }
      if (BST.dash >= 0 && Math.random() < .7) S.spawn(rigW((Math.random() - .5) * .8, 2.3, -1.1), new THREE.Vector3(-BST.dx, .1, -BST.dz), 2, 10, heroCol(), { grav: 2, life: .22, len: .05, spread: .4 });
      dashPrev = BST.dash;
    }
    // 低血量：机体冒烟、偶尔迸火花
    if (typeof PL !== 'undefined' && PL.max && !PL.dead && PL.hp / PL.max < .3) {
      lowT -= dt; if (lowT <= 0) { lowT = LITE ? .35 : .2; smoke(rigW((Math.random() - .5), 3.6, 0), 1, { size: .9, rise: 2.2, spread: .3, life: 1.3, col: 0x2a2a2c, op: .5 });
        if (Math.random() < .3) S.spawn(rigW(.5, 3.8, .2), new THREE.Vector3(0, .5, 0), 5, 5, 0xffc060, { life: .3 }); }
    }
    // 觉醒光柱
    if (typeof AWK !== 'undefined' && pillar) {
      const on = AWK.t >= 0, u = pillar.material.uniforms; u.uT.value += dt;
      const tgt = on ? (AWK.t < .6 ? .7 - AWK.t * .6 : .22) : 0; u.uO.value += (tgt - u.uO.value) * Math.min(1, dt * 6);
      pillar.visible = u.uO.value > .01; if (pillar.visible) { pillar.position.set(rig.position.x, 0, rig.position.z); const w = on && AWK.t < .6 ? 1.8 - AWK.t * 1.2 : 1.1; pillar.scale.set(w, 1, w); }
    }
  }

  function tick(dt) { if (!dt || dt > .25) dt = .016; S.tick(dt); smokeTick(dt); flashTick(dt); shellTick(dt); scorchTick(dt); hurtTick(dt); try { stateTick(dt); } catch (e) {} }

  // ---------- 事件：给原有招式补特效 ----------
  const fromHero = (x, z) => { const dx = x - rig.position.x, dz = z - rig.position.z, l = Math.hypot(dx, dz) || 1; return new THREE.Vector3(dx / l, .35, dz / l); };
  function onHit(e, dmg, big) {
    const dir = fromHero(e.x, e.z), p = new THREE.Vector3(e.x - dir.x * e.r * .7, e.hitY || 2.2, e.z - dir.z * e.r * .7), c = heroCol();
    S.spawn(p, dir.clone().multiplyScalar(1.5), big ? 22 : 10, big ? 26 : 18, 0xffd080, { life: big ? .5 : .35 });
    S.spawn(p, dir, big ? 8 : 3, 14, c, { life: .3, grav: 6 });
    if (big) { smoke(p, 2, { size: 1.3, rise: 1, spread: .6, life: 1.1, op: .45 }); flash(p, c, 3.4, .08, 7); }
  }
  function onKill(e) {
    const p = new THREE.Vector3(e.x, e.hitY || 2, e.z), big = !!e.boss, c = 0xffa040;
    shell(p, c, big ? 14 : 7, big ? .7 : .45); flash(p, 0xffb060, big ? 9 : 5, .16, big ? 18 : 10);
    S.spawn(p, new THREE.Vector3(0, .8, 0), big ? 60 : 28, big ? 30 : 22, 0xffc070, { life: .8, spread: 2 });
    smoke(p, big ? 10 : 5, { size: big ? 3 : 2, rise: 2.4, spread: big ? 3 : 1.6, life: big ? 3 : 2.2, op: .6 });
    scorch(new THREE.Vector3(e.x, 0, e.z), big ? 5.5 : 3);
  }
  function onHurt(n, fx, fz) {
    hurt = Math.min(1, hurt + .45 + Math.min(.4, n / 200)); chroma = 1;
    const p = rigW(0, 3, 0), dir = new THREE.Vector3(rig.position.x - fx, .4, rig.position.z - fz).normalize();
    S.spawn(p, dir, 14, 18, 0xffb050, { life: .4 }); smoke(p, 2, { size: 1, rise: 1.2, spread: .5, life: 1, op: .5, col: 0x333336 });
  }
  function onAwaken() {
    const c = heroCol(), p = rigW(0, 3, 0);
    shell(p, c, 13, .7, 1, 1); shell(new THREE.Vector3(p.x, .5, p.z), c, 22, 1, .12, 1); flash(p, c, 6, .22, 14);
    S.spawn(p, new THREE.Vector3(0, 1.4, 0), 60, 30, c, { life: .9, grav: 10, spread: 1.6 });
    smoke(new THREE.Vector3(p.x, .3, p.z), 8, { size: 2, rise: .6, spread: 5, grow: 2, life: 1.4, col: 0x8a8478, op: .4 });
    chroma = 1.2; if (!pillar) pillar = makePillar(); pillar.material.uniforms.uC.value.copy(col(c));
  }
  function onMuzzle(at, c, dir) { flash(at, c, 2.6, .09, 5); if (dir) S.spawn(at, dir, 6, 16, c, { life: .18, grav: 2, spread: .5 }); }
  function onBeamEnd(a, b, c) { flash(a, c, 2.4, .08, 4); flash(b, c, 3, .12, 0); S.spawn(b, a.clone().sub(b).normalize(), 8, 14, c, { life: .3 }); }

  return {
    S, smoke, flash, shell, scorch, tick, onHit, onKill, onHurt, onAwaken,
    late() {
      const ui = document.getElementById('flash'); (ui && ui.parentNode ? ui.parentNode : document.body).insertBefore(HURT, ui ? ui.nextSibling : null);
      const lvl = () => typeof MODE !== 'undefined' && MODE === 'level';
      const _he = hitEnemy; hitEnemy = function (e, dmg, force, big) { const alive = e && !e.dead; const r = _he.apply(this, arguments); if (alive) { try { onHit(e, dmg, big || dmg >= 150); } catch (err) {} } return r; };
      const _ke = killEnemy; killEnemy = function (e) { const r = _ke.apply(this, arguments); try { onKill(e); } catch (err) {} return r; };
      const _dp = damagePlayer; damagePlayer = function (n, fx, fz) { const h0 = PL.hp; const r = _dp.apply(this, arguments); if (PL.hp < h0) { try { onHurt(h0 - PL.hp, fx, fz); } catch (err) {} } return r; };
      const _aw = awaken; awaken = function () { const was = AWK.t; const r = _aw.apply(this, arguments); if (was < 0 && AWK.t >= 0) { try { onAwaken(); } catch (err) {} } return r; };
      const _fu = fireFU; fireFU = function (k) { const n = PROJ.list.length; const r = _fu.apply(this, arguments);
        if (lvl() && PROJ.list.length > n || k === 'lemonwolf') { try { const d = new THREE.Vector3(Math.sin(rig.rotation.y), 0, Math.cos(rig.rotation.y)); onMuzzle(rigW(0, 2.6, 1.4), PROJ.list.length ? PROJ.list[PROJ.list.length - 1].col || heroCol() : heroCol(), d); } catch (err) {} } return r; };
      const _bt = beamTo; beamTo = function (a, b, c) { const r = _bt.apply(this, arguments); try { onBeamEnd(a, b, c); } catch (err) {} return r; };
      const _bl = beamLine; beamLine = function (a, b, c) { const r = _bl.apply(this, arguments); try { if (Math.random() < .5) onBeamEnd(a, b, c); } catch (err) {} return r; };
      const _gt = gradeTick; gradeTick = function (dt) { _gt(dt); try { tick(dt); } catch (e) {} };
      // 封面、选人画面不显示残留特效
      const _ss = typeof setScreen === 'function' ? setScreen : null;
      if (_ss) setScreen = function () { const r = _ss.apply(this, arguments); try { hurt = 0; if (pillar) pillar.visible = false; } catch (e) {} return r; };
    }
  };
})();
