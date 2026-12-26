/*!
 * mdc-core-3d.js v2.3.4 — Shared Three.js 3D Stage, Texture Bakers, Glow Sprites,
 * Instanced 3D Particles, Shockwaves, Beams & Screen/Ground Projection for MDC Core.
 * Zero cross-dependencies; attaches cleanly to window.MDCCore.ThreeD.
 */
(function (global) {
  'use strict';
  const NS = (global.MDCCore = global.MDCCore || {});

  const DEFAULT_THREE_URLS = [
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
    'https://unpkg.com/three@0.128.0/build/three.min.js'
  ];

  let _threePromise = null;

  function loadThree(urls) {
    if (global.THREE) return Promise.resolve(global.THREE);
    if (_threePromise) return _threePromise;
    const list = (Array.isArray(urls) && urls.length) ? urls : DEFAULT_THREE_URLS;
    _threePromise = new Promise((resolve, reject) => {
      function tryIdx(i) {
        if (global.THREE) { resolve(global.THREE); return; }
        if (i >= list.length) {
          _threePromise = null;
          reject(new Error('THREE.JS 3D ENGINE FAILED TO LOAD (CHECK NETWORK/CDN ACCESS)'));
          return;
        }
        const s = document.createElement('script');
        s.src = list[i];
        s.async = true;
        s.onload = () => {
          if (global.THREE) resolve(global.THREE);
          else tryIdx(i + 1);
        };
        s.onerror = () => tryIdx(i + 1);
        document.head.appendChild(s);
      }
      tryIdx(0);
    });
    return _threePromise;
  }

  function bakeGlowTex(innerCol, midCol, size) {
    const THREE = global.THREE;
    const sz = size || 64, h = sz * 0.5;
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(h, h, 1, h, h, h * 0.88);
    gr.addColorStop(0.0, innerCol || 'rgba(255,255,255,0.96)');
    gr.addColorStop(0.30, midCol || 'rgba(0,240,255,0.72)');
    gr.addColorStop(0.66, 'rgba(0,0,0,0.08)');
    gr.addColorStop(1.0, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, sz, sz);
    return new THREE.CanvasTexture(c);
  }

  function makeGlowSprite(tex, scale, colorHex, opacity) {
    const THREE = global.THREE;
    const opts = {
      map: tex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: opacity != null ? opacity : 0.85
    };
    if (colorHex != null) opts.color = colorHex;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial(opts));
    const sc = scale != null ? scale : 6;
    sp.scale.set(sc, sc, 1);
    return sp;
  }

  function bakeTerrainDetailTex(repeatX, repeatY) {
    const THREE = global.THREE;
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#e8ecf0'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1300; i++) {
      const x = (Math.random() * 256) | 0, y = (Math.random() * 256) | 0;
      const v = 208 + ((Math.random() * 42) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2);
    }
    g.strokeStyle = 'rgba(255,255,255,0.17)'; g.lineWidth = 1;
    for (let p = 0; p < 256; p += 32) {
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.moveTo(0, p); g.lineTo(256, p); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 12, repeatY || 12);
    return tex;
  }

  function bakeCausticTex(repeatX, repeatY) {
    const THREE = global.THREE;
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#185b8a'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(150,238,255,0.32)'; g.lineWidth = 2;
    const twoPi = Math.PI * 2;
    for (let y = 0; y < 256; y += 16) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const wy = y + Math.sin((x / 256) * twoPi * 2 + y * 0.1) * 4.8;
        if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
      }
      g.stroke();
    }
    for (let i = 0; i < 75; i++) {
      const x = Math.random() * 256, y = Math.random() * 256, r = 4 + Math.random() * 13;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(200,250,255,0.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, twoPi); g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 18, repeatY || 16);
    return tex;
  }

  function bakeCloudTex() {
    const THREE = global.THREE;
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d'), twoPi = Math.PI * 2;
    for (const [x, y, r] of [[42,36,24],[64,30,28],[86,36,22],[54,40,20],[74,40,20]]) {
      const gr = g.createRadialGradient(x, y - 4, 2, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.72)');
      gr.addColorStop(0.55, 'rgba(215,236,255,0.34)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, twoPi); g.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  function bakeSkyDomeTex(palOrTop, midHex, horHex) {
    const THREE = global.THREE;
    const isObj = palOrTop && typeof palOrTop === 'object';
    const top = (isObj ? palOrTop.skyTop : palOrTop) || '#061530';
    const mid = (isObj ? palOrTop.skyMid : midHex)   || '#184e7a';
    const hor = (isObj ? palOrTop.skyHor : horHex)   || '#74d8e8';
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0.00, top);
    gr.addColorStop(0.42, mid);
    gr.addColorStop(0.54, hor);
    gr.addColorStop(1.00, top);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    return new THREE.CanvasTexture(c);
  }

  function bakeEnvMap(renderer, stops) {
    const THREE = global.THREE;
    const ec = document.createElement('canvas'); ec.width = 256; ec.height = 128;
    const eg = ec.getContext('2d'), egr = eg.createLinearGradient(0, 0, 0, 128);
    const st = stops || [[0, '#0a1e44'], [0.44, '#88f4ff'], [0.50, '#ffffff'], [1, '#081224']];
    for (let i = 0; i < st.length; i++) egr.addColorStop(st[i][0], st[i][1]);
    eg.fillStyle = egr; eg.fillRect(0, 0, 256, 128);
    const rawEnv = new THREE.CanvasTexture(ec);
    rawEnv.mapping = THREE.EquirectangularReflectionMapping;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromEquirectangular(rawEnv).texture;
      rawEnv.dispose(); pmrem.dispose();
      return env;
    } catch (_) {
      return rawEnv;
    }
  }

  function setGroupFlash(group, on, flashHex) {
    if (!group) return;
    const hex = flashHex != null ? flashHex : 0xffffff;
    group.traverse((ch) => {
      if (!ch.isMesh || !ch.material || ch.userData.noFlash) return;
      const mat = ch.material;
      if (!mat.emissive) return;
      const ud = mat.userData || (mat.userData = {});
      if (on) {
        if (ud.origEm == null) {
          ud.origEm = mat.emissive.getHex();
          ud.origEmInt = mat.emissiveIntensity != null ? mat.emissiveIntensity : 0.35;
        }
        mat.emissive.setHex(hex);
        mat.emissiveIntensity = 1.45;
      } else if (ud.origEm != null) {
        mat.emissive.setHex(ud.origEm);
        mat.emissiveIntensity = ud.origEmInt;
      }
    });
  }

  function createStage(canvasOrSel, opts) {
    const THREE = global.THREE;
    if (!THREE) throw new Error('MDCCore.ThreeD.createStage requires window.THREE');
    let target = canvasOrSel, o = opts;
    if (canvasOrSel && typeof canvasOrSel === 'object' && !canvasOrSel.getContext && !(canvasOrSel instanceof HTMLElement)) {
      o = canvasOrSel;
      target = o.canvas || o.selector || '#webgl-canvas';
    }
    o = o || {};
    const cv = typeof target === 'string' ? document.querySelector(target) : target;
    if (!cv) throw new Error('MDCCore.ThreeD.createStage: canvas not found');

    const rw = Math.max(320, (o.width || window.innerWidth || 640) | 0);
    const rh = Math.max(240, (o.height || window.innerHeight || 480) | 0);
    const capDpr = (w, h, dpr) => {
      const lim = o.adaptiveDpr && (w * h > 900000) ? 1.5 : (o.maxDpr || 2.0);
      return Math.min(dpr || window.devicePixelRatio || 1, lim);
    };

    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: o.antialias !== false, powerPreference: 'high-performance' }); }
    catch (_) { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false }); }
    renderer.setPixelRatio(capDpr(rw, rh, o.dpr));
    renderer.setSize(rw, rh, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = o.exposure != null ? o.exposure : 1.24;

    const onLost = (e) => { e.preventDefault(); if (o.onContextLost) o.onContextLost(e); };
    const onRestored = () => { if (o.onContextRestored) o.onContextRestored(); };
    cv.addEventListener('webglcontextlost', onLost, false);
    cv.addEventListener('webglcontextrestored', onRestored, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(o.fov || 52, rw / rh, o.near || 0.5, o.far || 920);
    const envMap = bakeEnvMap(renderer, o.envStops);

    const hemiLight = new THREE.HemisphereLight(o.hemiSky || 0xc8f0ff, o.hemiGround || 0x1e3050, o.hemiIntensity != null ? o.hemiIntensity : 1.05);
    const sunLight  = new THREE.DirectionalLight(o.sunColor || 0xfff4df, o.sunIntensity != null ? o.sunIntensity : 1.48);
    const sp = o.sunPos || [140, 200, -120];
    sunLight.position.set(sp[0], sp[1], sp[2]);
    const rimLight  = new THREE.DirectionalLight(o.rimColor || 0x38f2ff, o.rimIntensity != null ? o.rimIntensity : 0.80);
    const rp = o.rimPos || [-120, 80, 120];
    rimLight.position.set(rp[0], rp[1], rp[2]);
    if (o.lights !== false) { scene.add(hemiLight); scene.add(sunLight); scene.add(rimLight); }

    const tex = {
      cyan:   bakeGlowTex('#ffffff', 'rgba(0,240,255,0.85)'),
      rose:   bakeGlowTex('#ffffff', 'rgba(255,46,147,0.88)'),
      gold:   bakeGlowTex('#ffffff', 'rgba(255,196,48,0.88)'),
      red:    bakeGlowTex('#ffffff', 'rgba(255,42,85,0.90)'),
      green:  bakeGlowTex('#ffffff', 'rgba(57,255,20,0.88)'),
      purple: bakeGlowTex('#ffffff', 'rgba(192,132,252,0.88)')
    };

    const ringGeo = new THREE.RingGeometry(0.75, 1.0, 28); ringGeo.rotateX(-Math.PI / 2);
    const shGeo   = new THREE.CircleGeometry(1, 18); shGeo.rotateX(-Math.PI / 2);
    const geo = {
      box:    new THREE.BoxGeometry(1, 1, 1),
      sphere: new THREE.SphereGeometry(1, 10, 8),
      octa:   new THREE.OctahedronGeometry(1, 0),
      ring:   ringGeo,
      shadow: shGeo
    };

    const _vP = new THREE.Vector3(), _hitV = new THREE.Vector3(), _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
    const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const api = {
      canvas: cv, renderer, scene, camera, envMap,
      hemiLight, sunLight, rimLight, tex, geo,
      viewW: rw, viewH: rh,

      resize(w, h, dpr) {
        const nw = Math.max(320, (w || window.innerWidth || 640) | 0);
        const nh = Math.max(240, (h || window.innerHeight || 480) | 0);
        api.viewW = nw; api.viewH = nh;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(capDpr(nw, nh, dpr));
        renderer.setSize(nw, nh, false);
      },

      projectToScreen(wx, wy, wz, out) {
        _vP.set(wx, wy, wz).project(camera);
        if (_vP.z >= 1) return false;
        out.x = (_vP.x * 0.5 + 0.5) * api.viewW;
        out.y = (-_vP.y * 0.5 + 0.5) * api.viewH;
        return true;
      },

      screenToWorldXZ(clientX, clientY, outVec, planeY) {
        _ndc.x = (clientX / Math.max(1, api.viewW)) * 2 - 1;
        _ndc.y = -(clientY / Math.max(1, api.viewH)) * 2 + 1;
        _plane.constant = -(planeY || 0);
        _ray.setFromCamera(_ndc, camera);
        const hit = _ray.ray.intersectPlane(_plane, _hitV);
        if (!hit) return false;
        if (outVec) { outVec.x = _hitV.x; outVec.y = _hitV.y; outVec.z = _hitV.z; }
        return true;
      },

      render() { renderer.render(scene, camera); },

      destroy() {
        cv.removeEventListener('webglcontextlost', onLost, false);
        cv.removeEventListener('webglcontextrestored', onRestored, false);
        Object.values(tex).forEach((t) => t && t.dispose && t.dispose());
        Object.values(geo).forEach((g) => g && g.dispose && g.dispose());
        if (envMap && envMap.dispose) envMap.dispose();
        renderer.dispose();
      }
    };
    return api;
  }

  function createFX(scene, ringGeo) {
    const THREE = global.THREE;
    const ownRingGeo = !ringGeo;
    const rGeo = ringGeo || (() => { const g = new THREE.RingGeometry(0.75, 1.0, 28); g.rotateX(-Math.PI / 2); return g; })();
    const shockwaves = [];
    const beams = [];
    const _swPool = [];
    const _bmPool = [];
    const MAX_POOL = 96;

    function acquireShockwave(colHex) {
      let sw = _swPool.pop();
      if (sw) {
        sw.mesh.material.color.setHex(colHex != null ? colHex : 0x38f2ff);
        sw.mesh.material.opacity = 0.9;
        sw.mesh.visible = true;
        return sw;
      }
      const m = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({
        color: colHex != null ? colHex : 0x38f2ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      }));
      scene.add(m);
      return { mesh: m, wx: 0, wy: 0, wz: 0, maxR: 18, life: 0, max: 0.36 };
    }

    function acquireBeam(colHex) {
      let bm = _bmPool.pop();
      if (bm) {
        bm.line.material.color.setHex(colHex != null ? colHex : 0x80f8ff);
        bm.line.material.opacity = 1;
        bm.line.visible = true;
        return bm;
      }
      const buf = new Float32Array(7 * 3);
      const attr = new THREE.BufferAttribute(buf, 3);
      if (attr.setUsage && THREE.DynamicDrawUsage) attr.setUsage(THREE.DynamicDrawUsage);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      const mat = new THREE.LineBasicMaterial({
        color: colHex != null ? colHex : 0x80f8ff,
        transparent: true,
        opacity: 1
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      scene.add(line);
      return { line, buf, attr, geo, life: 0, max: 0.22 };
    }

    return {
      shockwaves,
      beams,

      spawnShockwave(wx, wy, wz, colHex, maxR, lifeSec) {
        const sw = acquireShockwave(colHex);
        const maxL = (typeof lifeSec === 'number' && lifeSec > 0) ? lifeSec : 0.36;
        sw.wx = wx; sw.wy = wy; sw.wz = wz;
        sw.maxR = maxR || 18;
        sw.life = maxL; sw.max = maxL;
        sw.mesh.position.set(wx, wy, wz);
        sw.mesh.scale.setScalar(1.4);
        shockwaves.push(sw);
      },

      spawnBeam(x1, y1, z1, x2, y2, z2, colHex, lifeSec, jagged) {
        const bm = acquireBeam(colHex);
        const buf = bm.buf;
        let vCount = 2;
        if (jagged) {
          vCount = 7;
          const jMag = typeof jagged === 'number' ? jagged : 3.6;
          for (let s = 0; s <= 6; s++) {
            const u = s / 6;
            const j = (s === 0 || s === 6) ? 0 : jMag;
            const o = s * 3;
            buf[o]     = x1 + (x2 - x1) * u + (j ? (Math.random() - 0.5) * j : 0);
            buf[o + 1] = y1 + (y2 - y1) * u + (j ? 0.4 : 0);
            buf[o + 2] = z1 + (z2 - z1) * u + (j ? (Math.random() - 0.5) * j : 0);
          }
        } else {
          buf[0] = x1; buf[1] = y1; buf[2] = z1;
          buf[3] = x2; buf[4] = y2; buf[5] = z2;
        }
        bm.attr.needsUpdate = true;
        if (bm.geo.setDrawRange) bm.geo.setDrawRange(0, vCount);
        const maxL = (typeof lifeSec === 'number' && lifeSec > 0) ? lifeSec : 0.22;
        bm.life = maxL; bm.max = maxL;
        beams.push(bm);
      },

      update(dt, px, pz, wrapDeltaFn) {
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.life -= dt;
          if (sw.life <= 0) {
            sw.mesh.visible = false;
            if (_swPool.length < MAX_POOL) _swPool.push(sw);
            else { scene.remove(sw.mesh); sw.mesh.material.dispose(); }
            shockwaves[i] = shockwaves[shockwaves.length - 1]; shockwaves.pop();
            continue;
          }
          const u = 1 - sw.life / sw.max;
          if (wrapDeltaFn) sw.mesh.position.set(wrapDeltaFn(sw.wx, px), sw.wy, wrapDeltaFn(sw.wz, pz));
          sw.mesh.scale.setScalar(1.4 + u * sw.maxR);
          sw.mesh.material.opacity = (1 - u) * 0.88;
        }
        for (let i = beams.length - 1; i >= 0; i--) {
          const bm = beams[i];
          bm.life -= dt;
          if (bm.life <= 0) {
            bm.line.visible = false;
            if (_bmPool.length < MAX_POOL) _bmPool.push(bm);
            else { scene.remove(bm.line); bm.line.geometry.dispose(); bm.line.material.dispose(); }
            beams[i] = beams[beams.length - 1]; beams.pop();
            continue;
          }
          bm.line.material.opacity = bm.life / bm.max;
        }
      },

      clear() {
        for (let i = 0; i < shockwaves.length; i++) {
          const sw = shockwaves[i];
          sw.mesh.visible = false;
          if (_swPool.length < MAX_POOL) _swPool.push(sw);
          else { scene.remove(sw.mesh); sw.mesh.material.dispose(); }
        }
        for (let i = 0; i < beams.length; i++) {
          const bm = beams[i];
          bm.line.visible = false;
          if (_bmPool.length < MAX_POOL) _bmPool.push(bm);
          else { scene.remove(bm.line); bm.line.geometry.dispose(); bm.line.material.dispose(); }
        }
        shockwaves.length = 0; beams.length = 0;
      },

      destroy() {
        this.clear();
        while (_swPool.length) { const sw = _swPool.pop(); scene.remove(sw.mesh); sw.mesh.material.dispose(); }
        while (_bmPool.length) { const bm = _bmPool.pop(); scene.remove(bm.line); bm.line.geometry.dispose(); bm.line.material.dispose(); }
        if (ownRingGeo && rGeo && rGeo.dispose) rGeo.dispose();
      }
    };
  }

  function createParticleField(scene, maxCount, radiusOrGeo) {
    const THREE = global.THREE;
    const cap = maxCount || 512;
    const isSharedGeo = Boolean(radiusOrGeo && typeof radiusOrGeo === 'object' && radiusOrGeo.isBufferGeometry);
    const geo = isSharedGeo
      ? radiusOrGeo
      : new THREE.OctahedronGeometry((typeof radiusOrGeo === 'number' && radiusOrGeo > 0) ? radiusOrGeo : 0.52, 0);
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      cap
    );
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);

    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();

    return {
      mesh,
      capacity: cap,
      set(i, x, y, z, sc, colHex, rx, ry) {
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(sc);
        dummy.rotation.set(rx || 0, ry || 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        tmpCol.setHex(colHex);
        mesh.setColorAt(i, tmpCol);
      },
      setRGB(i, x, y, z, sc, r, g, b) {
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(sc);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        tmpCol.setRGB(r, g, b);
        mesh.setColorAt(i, tmpCol);
      },
      commit(count) {
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
      destroy() {
        scene.remove(mesh);
        if (!isSharedGeo && geo && geo.dispose) geo.dispose();
        if (mesh.material && mesh.material.dispose) mesh.material.dispose();
      }
    };
  }

  function disposeObject3D(root, sharedSet) {
    if (!root) return;
    const visit = (node) => {
      if (!node) return;
      if (node.geometry && (!sharedSet || !sharedSet.has(node.geometry)) && typeof node.geometry.dispose === 'function') {
        node.geometry.dispose();
      }
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i];
          if (m && (!sharedSet || !sharedSet.has(m)) && typeof m.dispose === 'function') m.dispose();
        }
      }
    };
    if (typeof root.traverse === 'function') root.traverse(visit);
    else visit(root);
  }

  NS.ThreeD = Object.freeze({
    DEFAULT_THREE_URLS,
    loadThree,
    bakeGlowTex,
    makeGlowSprite,
    bakeTerrainDetailTex,
    bakeCausticTex,
    bakeCloudTex,
    bakeSkyDomeTex,
    bakeEnvMap,
    setGroupFlash,
    disposeObject3D,
    createStage,
    createFX,
    createParticleField
  });
})(typeof window !== 'undefined' ? window : globalThis);
