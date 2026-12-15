// ================= v3.0 渲染光影（阶段 1）=================
// 这个文件由构建填进 index.html（位置：/*__SRC__("render")*/，紧跟在 pm()/gm()/addm() 后面，机体还没建造之前）。
// 做五件事：
//   1. 高度雾：贴地更浓，越高越淡（所有带雾的材质自动生效）
//   2. 装甲刻线：程序生成的板缝 / 螺丝 / 散热格法线贴图 + 边缘磨损粗糙度贴图，所有机体金属件生效
//   3. 机库式反射环境：顶灯条 + 地平线亮带，每个关卡按色调各生成一张
//   4. 关卡光照：data/stage-looks.json（天光 / 主光 / 轮廓光 / 曝光 / 高度雾 / 远景光束）
//   5. 远景体积光束（假体积光，流畅画质关闭）
// 画质：流畅档用 512 贴图、不加光束；均衡 / 高画质用 1024 贴图。
const RENDER = (function(){
  const LOWTEX = IS_MOBILE || QKEY === 'low';

  // ---------- 1. 高度雾 ----------
  // 用一个共享对象当 uniform（不会被 three 复制），这样改一次所有材质都跟着变
  const HFOG = { x: 0, y: .22, z: 0, w: 30 };  // x=浓度 y=随高度衰减 z=基准高度 w=从多远开始起雾
  THREE.ShaderChunk.fog_pars_vertex = THREE.ShaderChunk.fog_pars_vertex.replace('varying float fogDepth;', 'varying float fogDepth; varying float fogWY;');
  THREE.ShaderChunk.fog_vertex = THREE.ShaderChunk.fog_vertex.replace('fogDepth = - mvPosition.z;',
    'fogDepth = - mvPosition.z; fogWY = dot( vec3( viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y ), mvPosition.xyz - viewMatrix[3].xyz );');
  THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace('varying float fogDepth;', 'varying float fogDepth; varying float fogWY; uniform vec4 hFog;');
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix(',
    'float hfA = hFog.x * exp( - max( fogWY - hFog.z, 0.0 ) * hFog.y ) * smoothstep( hFog.w, hFog.w * 3.5, fogDepth );\n\tfogFactor = max( fogFactor, clamp( hfA, 0.0, 0.85 ) );\n\tgl_FragColor.rgb = mix(');
  for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u && u.fogColor) u.hFog = { value: HFOG }; }

  // ---------- 2. 装甲刻线贴图 ----------
  const N = LOWTEX ? 512 : 1024;
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 高度图：灰底，板缝是凹下去的深线，螺丝凸起，散热格一排凹槽
  const hc = document.createElement('canvas'); hc.width = hc.height = N; const h = hc.getContext('2d');
  // 粗糙度图（绿色通道被 three 读取）：越亮越粗糙
  const rc = document.createElement('canvas'); rc.width = rc.height = N; const r = rc.getContext('2d');
  h.fillStyle = '#808080'; h.fillRect(0, 0, N, N);
  r.fillStyle = 'rgb(120,120,120)'; r.fillRect(0, 0, N, N);
  const S = N / 1024;
  // 把方形分割成大小不一的装甲板
  const panels = [];
  (function split(x, y, w, hh, d) {
    if (d > 3 || (d > 1 && Math.random() < .3) || w < 140 * S || hh < 140 * S) { panels.push([x, y, w, hh]); return; }
    if (w > hh ? Math.random() < .75 : Math.random() < .25) { const c = w * rnd(.3, .7); split(x, y, c, hh, d + 1); split(x + c, y, w - c, hh, d + 1); }
    else { const c = hh * rnd(.3, .7); split(x, y, w, c, d + 1); split(x, y + c, w, hh - c, d + 1); }
  })(0, 0, N, N, 0);
  const line = (ctx, w, col, pts) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); };
  for (const [x, y, w, hh] of panels) {
    // 每块板略有高低差，读起来更像分件
    const lift = rnd(-10, 10) | 0; h.fillStyle = `rgb(${128 + lift},${128 + lift},${128 + lift})`; h.fillRect(x + 3 * S, y + 3 * S, w - 6 * S, hh - 6 * S);
    // 板缝（切角）
    const cut = Math.min(w, hh) * rnd(.06, .14);
    const pts = [x + cut, y, x + w - cut, y, x + w, y + cut, x + w, y + hh - cut, x + w - cut, y + hh, x + cut, y + hh, x, y + hh - cut, x, y + cut, x + cut, y];
    line(h, 5 * S, '#2a2a2a', pts);
    // 板缝两侧的边缘磨损：粗糙度更低（露出金属亮边）
    line(r, 9 * S, 'rgb(60,60,60)', pts); line(r, 4 * S, 'rgb(150,150,150)', pts);
    // 螺丝
    if (Math.random() < .7) for (const [px, py] of [[x + cut + 10 * S, y + 12 * S], [x + w - cut - 10 * S, y + 12 * S], [x + cut + 10 * S, y + hh - 12 * S], [x + w - cut - 10 * S, y + hh - 12 * S]]) {
      h.fillStyle = '#c8c8c8'; h.beginPath(); h.arc(px, py, 4.5 * S, 0, 7); h.fill(); h.fillStyle = '#505050'; h.fillRect(px - 3 * S, py - .8 * S, 6 * S, 1.6 * S);
    }
    // 散热格 / 检修口
    const roll = Math.random();
    if (roll < .22 && w > 200 * S) { const n = 5 + (Math.random() * 4 | 0), gx = x + w * .2, gy = y + hh * rnd(.3, .6), gw = w * .6;
      for (let i = 0; i < n; i++) line(h, 4 * S, '#3a3a3a', [gx, gy + i * 11 * S, gx + gw, gy + i * 11 * S]); }
    else if (roll < .4) { const iw = w * rnd(.25, .4), ih = hh * rnd(.15, .3), ix = x + w * rnd(.15, .5), iy = y + hh * rnd(.15, .6);
      line(h, 3 * S, '#4a4a4a', [ix, iy, ix + iw, iy, ix + iw, iy + ih, ix, iy + ih, ix, iy]); }
    else if (roll < .55) { // 细分刻线
      const yy = y + hh * rnd(.25, .75); line(h, 2.5 * S, '#555', [x + 8 * S, yy, x + w - 8 * S, yy]); }
  }
  // 划痕和污渍（只影响粗糙度和少量凹凸）
  for (let i = 0; i < 420 * S * S + 120; i++) { const px = Math.random() * N, py = Math.random() * N, a = Math.random() * 6.28, L = rnd(4, 40) * S;
    line(r, rnd(.5, 1.5) * S, `rgba(${Math.random() < .5 ? 40 : 200},0,0,${rnd(.15, .4)})`.replace(/rgba\((\d+),0,0/, (m, v) => `rgba(${v},${v},${v}`), [px, py, px + Math.cos(a) * L, py + Math.sin(a) * L]);
    if (i % 3 === 0) line(h, .8 * S, 'rgba(90,90,90,.35)', [px, py, px + Math.cos(a) * L, py + Math.sin(a) * L]); }
  for (let i = 0; i < 50; i++) { const g = r.createRadialGradient(0, 0, 0, 0, 0, 1), px = Math.random() * N, py = Math.random() * N, rr = rnd(20, 90) * S;
    r.save(); r.translate(px, py); r.scale(rr, rr); g.addColorStop(0, 'rgba(210,210,210,.35)'); g.addColorStop(1, 'rgba(210,210,210,0)'); r.fillStyle = g; r.fillRect(-1, -1, 2, 2); r.restore(); }
  // 高度图 → 法线贴图（Sobel）
  const hd = h.getImageData(0, 0, N, N).data, nc = document.createElement('canvas'); nc.width = nc.height = N;
  const nctx = nc.getContext('2d'), nd = nctx.createImageData(N, N), D = nd.data, H = (x, y) => hd[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255;
  const STR = 3.2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * STR, ny = dy * STR, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const o = (y * N + x) * 4; D[o] = (nx * .5 + .5) * 255; D[o + 1] = (ny * .5 + .5) * 255; D[o + 2] = (nz * .5 + .5) * 255; D[o + 3] = 255;
  }
  nctx.putImageData(nd, 0, 0);
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.encoding = THREE.sRGBEncoding; return t; };
  const panelN = tex(nc), panelR = tex(rc);

  // 给一个金属材质装上刻线（已装过的跳过；发光、透明、叠加的不装）
  function armor(m, strength = .9) {
    if (!m || m.userData.armor || !(m.isMeshStandardMaterial) || m.transparent || m.toneMapped === false) return;
    if (m.emissiveIntensity > .5 && m.emissive && m.emissive.getHex() !== 0xffffff) return;
    m.userData.armor = true;
    m.normalMap = panelN; m.normalScale = new THREE.Vector2(strength, strength);
    m.roughnessMap = panelR; m.roughness = Math.min(1, (m.roughness ?? .4) + .12);
    m.bumpMap = null;
    if (m.isMeshPhysicalMaterial) { m.clearcoat = Math.min(m.clearcoat ?? 0, .35); m.clearcoatRoughness = .3; }
    m.envMapIntensity = 1.0;
    m.needsUpdate = true;
  }
  // 现有共用材质（赤焰魂等用的 M.*）
  ['main', 'sub', 'trim', 'joint', 'drill'].forEach(k => armor(M[k], k === 'trim' ? .6 : .9));
  if (M.gold) armor(M.gold, .5);
  // 以后所有 pm() 做出来的机体材质都自动装上
  const _pm = pm;
  pm = function (c, o) { const m = _pm(c, o); armor(m); return m; };

  // ---------- 3. 机库式反射环境 ----------
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ENV = {};
  function buildEnv(look) {
    const env = new THREE.Scene();
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 256; const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 256); const [top, mid, bot] = look.env || ['#5a6478', '#1a1e28', '#060608'];
    g.addColorStop(0, top); g.addColorStop(.46, mid); g.addColorStop(.5, look.horizon || '#e8d8c0'); g.addColorStop(.53, mid); g.addColorStop(.6, bot); g.addColorStop(1, bot);
    c.fillStyle = g; c.fillRect(0, 0, 16, 256);
    env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.BackSide })));
    const bar = (x, y, z, w, hh, col, k = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    // 顶灯条（机库天花板）
    for (let i = -3; i <= 3; i++) bar(i * 2.2, 8.5, 0, .22, 9, '#ffffff', 1.6);
    // 主光方向的大面光 + 冷暖两侧
    bar(6, 5, 5, 3, 2.2, look.keyCol || '#fff2e6', 2.2);
    bar(-7, 2.5, -4, 2.5, 6, look.rimCol || '#ff6a3a', 2.4);
    bar(7, 2, -5, 2, 5, look.rim2Col || '#5fb0ff', 2);
    // 地平线一圈细亮带（让圆柱/球面边缘有亮线）
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; bar(Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5, 4.6, .1, look.horizon || '#e8d8c0', 1.2); }
    const t = pmrem.fromScene(env, .015).texture;
    env.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    return t;
  }

  // ---------- 4. 关卡光照 ----------
  const LOOKS = __DATA__("stage-looks");
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const DEF = {
    env: ['#c8d4e8', '#3a4050', '#0c0c10'], horizon: '#e8d8c0',
    hemi: ['#9fb4ff', '#120818', .35], key: 2.4, keyCol: '#fff2e6', rimCol: '#ff5522', rim: 2.6, rim2Col: '#5fb0ff', rim2: 1.3,
    exposure: .95, hfog: [0, .22, 0, 30], hfogCol: null, rays: null
  };
  function lookOf(k) { return Object.assign({}, DEF, LOOKS[k] || {}); }
  let curLook = DEF, BASE_EXP = .95;
  function applyLook(k) {
    const L = lookOf(k); curLook = L;
    if (!ENV[k]) ENV[k] = buildEnv(L);
    scene.environment = ENV[k];
    if (hemi) { hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; }
    key.intensity = L.key; key.color.set(L.keyCol);
    rim.color.set(L.rimCol); rim.intensity = L.rim; rim2.color.set(L.rim2Col); rim2.intensity = L.rim2;
    BASE_EXP = L.exposure; renderer.toneMappingExposure = L.exposure;
    HFOG.x = QKEY === 'low' ? L.hfog[0] * .7 : L.hfog[0]; HFOG.y = L.hfog[1]; HFOG.z = L.hfog[2]; HFOG.w = L.hfog[3];
    if (L.hfogCol) scene.fog.color.set(L.hfogCol);
    rays.set(L);
  }

  // ---------- 5. 远景体积光束 ----------
  const rays = (function () {
    const grp = new THREE.Group(); grp.renderOrder = -1; scene.add(grp);
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c = cv.getContext('2d');
    const gx = c.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, 'rgba(255,255,255,0)'); gx.addColorStop(.5, 'rgba(255,255,255,1)'); gx.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gx; c.fillRect(0, 0, 64, 256);
    c.globalCompositeOperation = 'destination-in'; const gy = c.createLinearGradient(0, 0, 0, 256); gy.addColorStop(0, 'rgba(0,0,0,1)'); gy.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gy; c.fillRect(0, 0, 64, 256);
    const map = new THREE.CanvasTexture(cv); const list = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }));
      const a = i / 7 * Math.PI * 2 + rnd(-.3, .3), R = rnd(60, 95);
      m.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); m.userData = { a, ph: Math.random() * 6.28, sp: rnd(.15, .4), w: rnd(8, 18), tilt: rnd(-.35, .35) };
      grp.add(m); list.push(m);
    }
    let L = null;
    return {
      grp,
      set(look) { L = look.rays; grp.visible = !!L && QKEY !== 'low'; if (L) list.forEach(m => m.material.color.set(L[0])); },
      tick(dt, t) {
        grp.visible = !!L && QKEY !== 'low' && typeof APP !== 'undefined' && APP.state !== 'cover'; if (!grp.visible) return;
        const H = L[2] || 120;
        for (const m of list) { const u = m.userData;
          m.scale.set(u.w, H, 1); m.position.y = H * .5 - 6; m.rotation.set(0, 0, 0); m.lookAt(camera.position.x, m.position.y, camera.position.z); m.rotateZ(u.tilt);
          m.material.opacity = (L[1] || .12) * (.55 + .45 * Math.sin(t * u.sp + u.ph)); }
      }
    };
  })();

  function tick(dt) { rays.tick(dt, performance.now() * .001); }

  return {
    HFOG, panelN, panelR, armor, applyLook, tick, rays, get look() { return curLook; },
    // 在主循环、关卡切换都定义好之后调用（index.html 结尾）
    late() {
      const _as = applyStage;
      applyStage = function (k) { const r = _as.apply(this, arguments); try { applyLook(k); } catch (e) { console.warn(e); } return r; };
      applyLook(typeof STAGE !== 'undefined' ? STAGE : 'space');
      // 稍后才建造的机体（隐藏机、预览用分身）也补上刻线
      // 所有没贴图的金属件（机体、敌人、柱子、箱子）都补上刻线
      const sweep = () => scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m && !m.map && (m.metalness ?? 0) >= .3) armor(m, m.isMeshPhysicalMaterial ? .9 : .75); }); });
      sweep();
      const _gt = gradeTick; gradeTick = function (dt) { _gt(dt); try { tick(dt); } catch (e) {} };
      const _aq = applyQuality; applyQuality = function (k) { _aq.apply(this, arguments); try { applyLook(STAGE); } catch (e) {} };
    }
  };
})();
