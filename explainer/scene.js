/* ============================================================
   LifeScan — "The Study Journey" · scene
   three.js r128 UMD + the castle's bloom pipeline, no build step.

   Model, not metaphor:
     - a study volume rising through a scanner aperture
     - flagged studies lifting out of the queue, ringed in amber
     - a radiologist station that stays lit: the human is always on
     - an evidence stack, and the decision record pooling on the floor

   Public API: window.LSC_SCENE
     init(opts) -> instance
     setChapter(i) / setMode(m) / setScenario(id) / setSignoff(b)
     focusLayer(id|null) / project([x,y,z])
   ============================================================ */
(function (global) {
  "use strict";

  var THREE = global.THREE;
  var C = global.LSC_CONTENT;

  var PALETTE = {
    bg: 0x070e12,
    slice: 0x9ef0e6,
    flagged: 0xf2a63b,
    critical: 0xe2564a,
    ring: 0x2fbfae,
    console: 0x7fe8dc,
    doc: 0xdfe9ec,
    moat: 0x1e6f68
  };

  var URGENT_SETS = {
    routine: [6, 12, 19, 25, 31],
    surge: [3, 7, 10, 14, 18, 22, 27, 30, 34],
    critical: [12, 32]
  };

  function supportsWebGL() {
    try {
      var c = document.createElement("canvas");
      return !!(global.WebGLRenderingContext &&
        (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) { return false; }
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------------------------------------------------------------- textures */
  function tex(canvas) {
    var t = new THREE.CanvasTexture(canvas);
    t.needsUpdate = true;
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function sliceTexture() {
    var S = 256;
    var c = document.createElement("canvas");
    c.width = c.height = S;
    var g = c.getContext("2d");
    g.save();
    g.translate(S / 2, S / 2);

    var core = g.createRadialGradient(0, 0, 3, 0, 0, S * 0.42);
    core.addColorStop(0.00, "rgba(255,255,255,0.95)");
    core.addColorStop(0.30, "rgba(198,246,240,0.55)");
    core.addColorStop(0.70, "rgba(120,215,205,0.15)");
    core.addColorStop(1.00, "rgba(90,190,185,0)");
    g.fillStyle = core;
    g.beginPath();
    g.ellipse(0, 0, S * 0.37, S * 0.31, 0, 0, Math.PI * 2);
    g.fill();

    for (var i = 1; i <= 7; i++) {
      var k = i / 7;
      g.beginPath();
      g.ellipse(0, 0, S * 0.37 * k, S * 0.31 * k, 0, 0, Math.PI * 2);
      g.strokeStyle = "rgba(210,252,247," + (0.05 + 0.16 * (1 - k)) + ")";
      g.lineWidth = 1.35;
      g.stroke();
    }
    // a couple of internal structures so slices are not identical
    var foci = [[-38, 16, 8], [24, -20, 6], [10, 26, 4]];
    for (var f = 0; f < foci.length; f++) {
      var fx = foci[f][0], fy = foci[f][1], fr = foci[f][2];
      var rg = g.createRadialGradient(fx, fy, 0, fx, fy, fr * 2.6);
      rg.addColorStop(0, "rgba(255,255,255,0.5)");
      rg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = rg;
      g.beginPath(); g.arc(fx, fy, fr * 2.6, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    return tex(c);
  }

  function glowTexture() {
    var S = 128;
    var c = document.createElement("canvas");
    c.width = c.height = S;
    var g = c.getContext("2d");
    var rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    rg.addColorStop(0, "rgba(150,240,230,0.6)");
    rg.addColorStop(0.45, "rgba(70,190,180,0.2)");
    rg.addColorStop(1, "rgba(40,140,140,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
    return tex(c);
  }

  function sweepTexture() {
    var W = 256, H = 64;
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var g = c.getContext("2d");
    var v = g.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0.00, "rgba(216,255,251,0)");
    v.addColorStop(0.42, "rgba(216,255,251,0.55)");
    v.addColorStop(0.50, "rgba(240,255,253,0.95)");
    v.addColorStop(0.58, "rgba(216,255,251,0.55)");
    v.addColorStop(1.00, "rgba(216,255,251,0)");
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "destination-in";
    var h = g.createLinearGradient(0, 0, W, 0);
    h.addColorStop(0, "rgba(0,0,0,0)");
    h.addColorStop(0.16, "rgba(0,0,0,1)");
    h.addColorStop(0.84, "rgba(0,0,0,1)");
    h.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = h;
    g.fillRect(0, 0, W, H);
    return tex(c);
  }

  /* a page of evidence: rules and a filled block, faint */
  function docTexture() {
    var W = 128, H = 168;
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var g = c.getContext("2d");
    g.fillStyle = "rgba(12,26,30,.92)";
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(190,225,228,.5)";
    g.lineWidth = 1;
    g.strokeRect(1.5, 1.5, W - 3, H - 3);

    g.fillStyle = "rgba(210,240,240,.75)";
    g.fillRect(12, 14, 52, 5);

    g.fillStyle = "rgba(160,200,205,.28)";
    for (var i = 0; i < 9; i++) g.fillRect(12, 30 + i * 11, W - 24 - (i % 3) * 14, 3);

    g.fillStyle = "rgba(53,194,176,.55)";
    g.fillRect(12, H - 34, 46, 4);
    g.fillStyle = "rgba(242,166,59,.6)";
    g.fillRect(12, H - 24, 30, 4);

    return tex(c);
  }

  /* the console screen: a miniature reporting view */
  function screenTexture(state) {
    var W = 256, H = 160;
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var g = c.getContext("2d");
    g.fillStyle = "#07171a";
    g.fillRect(0, 0, W, H);

    var accent = state === "auto" ? "#E2564A" : "#35C2B0";
    g.fillStyle = accent;
    g.fillRect(0, 0, W, 3);
    g.fillRect(0, H - 12, W, 12);

    // header line
    g.fillStyle = "rgba(220,240,240,.75)";
    g.fillRect(12, 16, 96, 6);

    // study rows
    for (var r = 0; r < 5; r++) {
      var y = 34 + r * 20;
      g.fillStyle = "rgba(160,200,205,.22)";
      g.fillRect(12, y, W - 24, 10);
      g.fillStyle = r === 1 ? accent : "rgba(180,220,225,.5)";
      g.fillRect(12, y, r === 1 ? 54 : 34, 10);
      if (r === 1) {
        g.fillStyle = "rgba(242,166,59,.9)";
        g.fillRect(W - 34, y + 1, 10, 8);
      }
    }

    g.fillStyle = state === "auto" ? "rgba(226,86,74,.95)" : "rgba(53,194,176,.95)";
    g.fillRect(12, H - 30, state === "auto" ? 108 : 74, 8);

    return tex(c);
  }

  // ---------------------------------------------------------------- build
  function build(opts) {
    var root = opts.root;
    var canvas = root.querySelector("canvas");

    var renderer = new THREE.WebGLRenderer({
      canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance"
    });
    renderer.setClearColor(PALETTE.bg, 1);
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));

    var scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(PALETTE.bg, 0.014);

    var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 160);
    camera.position.set(4.2, 4.6, 11.4);

    var controls = null;
    if (THREE.OrbitControls) {
      controls = new THREE.OrbitControls(camera, canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.enablePan = false;
      controls.minDistance = 7.2;
      controls.maxDistance = 17;
      controls.minPolarAngle = Math.PI * 0.12;
      controls.maxPolarAngle = Math.PI * 0.47;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.22;
      controls.target.set(0, 0.6, 0);
    }

    var composer = null;
    if (THREE.EffectComposer && THREE.UnrealBloomPass) {
      composer = new THREE.EffectComposer(renderer);
      composer.addPass(new THREE.RenderPass(scene, camera));
      var bloom = new THREE.UnrealBloomPass(
        new THREE.Vector2(1024, 1024), 0.5, 0.8, 0.55
      );
      composer.addPass(bloom);
    }

    // ------------------------------------------------------------ volume
    var sliceTex = sliceTexture();
    var planeGeo = new THREE.PlaneGeometry(3.06, 2.34);
    var stack = new THREE.Group();
    scene.add(stack);

    var COUNT = 40;
    var SPACING = 0.155;
    var mid = (COUNT - 1) / 2;
    var slices = [];

    for (var i = 0; i < COUNT; i++) {
      var m = new THREE.MeshBasicMaterial({
        map: sliceTex,
        color: PALETTE.slice,
        transparent: true,
        opacity: 0.135,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      var mesh = new THREE.Mesh(planeGeo, m);
      var baseY = (i - mid) * SPACING;
      mesh.position.set(Math.sin(i * 1.7) * 0.03, baseY, Math.cos(i * 2.1) * 0.03);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = (i * 0.07) % (Math.PI * 2);
      stack.add(mesh);

      // every slice carries a ring; only flagged ones show it
      var ringMat = new THREE.MeshBasicMaterial({
        color: PALETTE.flagged, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
      });
      var ring = new THREE.Mesh(new THREE.RingGeometry(1.62, 1.675, 64), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(mesh.position);
      ring.visible = false;
      stack.add(ring);

      slices.push({
        mesh: mesh, mat: m, ring: ring, ringMat: ringMat,
        baseY: baseY, flagged: false, phase: (i * 0.83) % (Math.PI * 2), baseOp: 0.135
      });
    }

    // ------------------------------------------------------------ aperture
    var aperture = new THREE.Group();
    scene.add(aperture);

    var ringMatA = new THREE.MeshBasicMaterial({
      color: PALETTE.ring, transparent: true, opacity: 0.38,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var ringA = new THREE.Mesh(new THREE.TorusGeometry(2.36, 0.012, 8, 128), ringMatA);
    ringA.rotation.x = Math.PI / 2;
    ringA.position.y = 0.25;
    aperture.add(ringA);

    var ringB = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.009, 8, 128), ringMatA.clone());
    ringB.rotation.x = Math.PI / 2;
    ringB.position.y = 0.25;
    ringB.material.opacity = 0.3;
    aperture.add(ringB);

    // four aperture posts
    for (var p = 0; p < 4; p++) {
      var a = (p / 4) * Math.PI * 2 + Math.PI / 4;
      var post = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.5, 0.045),
        new THREE.MeshBasicMaterial({
          color: PALETTE.ring, transparent: true, opacity: 0.35,
          blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      post.position.set(Math.cos(a) * 2.36, 0.25, Math.sin(a) * 2.36);
      aperture.add(post);
    }

    // a tick that rotates with the aperture
    var tick = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.02, 0.02),
      new THREE.MeshBasicMaterial({ color: PALETTE.console, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    );
    tick.position.set(2.34, 0.25, 0);
    aperture.add(tick);

    // ------------------------------------------------------------ sweep
    var sweepMat = new THREE.MeshBasicMaterial({
      map: sweepTexture(), color: 0xd8fffb, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    var sweep = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.52), sweepMat);
    sweep.rotation.x = -Math.PI / 2;
    scene.add(sweep);

    // ------------------------------------------------------------ console
    var station = new THREE.Group();
    station.position.set(2.0, -0.55, 2.5);
    station.rotation.y = -0.62;
    scene.add(station);

    var deskMat = new THREE.MeshBasicMaterial({
      color: 0x0d272d, transparent: false, opacity: 1
    });
    var desk = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.055, 0.74), deskMat);
    desk.position.y = 0.02;
    station.add(desk);

    var legMat = new THREE.MeshBasicMaterial({ color: 0x0b1e23 });
    [-0.74, 0.74].forEach(function (x) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), legMat);
      leg.position.set(x, -0.3, 0);
      station.add(leg);
    });

    var screenTexOn = screenTexture("human");
    function makeScreen(x, y, z, ry, w, h, map) {
      var mat = new THREE.MeshBasicMaterial({
        map: map, transparent: true, opacity: 0.95, depthWrite: false
      });
      var s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      s.position.set(x, y, z);
      s.rotation.y = ry;
      station.add(s);
      return s;
    }
    var screen1 = makeScreen(-0.36, 0.56, -0.1, 0.12, 0.92, 0.58, screenTexOn);
    var screen2 = makeScreen(0.46, 0.5, -0.18, 0.3, 0.54, 0.35, screenTexOn);

    // the radiologist — small, deliberate, never removed
    var personMat = new THREE.MeshBasicMaterial({
      color: 0x2b8b80, transparent: true, opacity: 0.78
    });
    var person = new THREE.Group();
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.44, 12), personMat);
    body.position.y = 0.38;
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), personMat);
    head.position.y = 0.68;
    person.add(body); person.add(head);
    person.position.set(-0.04, 0, 0.56);
    station.add(person);

    // ------------------------------------------------------------ evidence
    var docs = new THREE.Group();
    docs.position.set(-2.15, -0.75, 1.35);
    docs.rotation.y = 0.5;
    scene.add(docs);

    var docMat = new THREE.MeshBasicMaterial({
      map: docTexture(), color: 0xffffff, transparent: true, opacity: 0.42,
      side: THREE.DoubleSide, depthWrite: false
    });
    for (var d = 0; d < 3; d++) {
      var doc = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.2), docMat.clone());
      doc.material.opacity = 0.42 - d * 0.09;
      doc.rotation.x = -Math.PI / 2 + 0.22;
      doc.rotation.z = 0.18 - d * 0.1;
      doc.position.set(d * 0.12, d * 0.09, -d * 0.1);
      docs.add(doc);
    }
    // edge rules on the top sheet
    var sheetEdge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 1.2),
      new THREE.MeshBasicMaterial({ color: PALETTE.console, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
    );
    sheetEdge.rotation.copy(docs.children[0].rotation);
    sheetEdge.position.copy(docs.children[0].position);
    sheetEdge.position.y += 0.004;
    docs.add(sheetEdge);

    // ------------------------------------------------------------ floor
    var floor = new THREE.Mesh(
      new THREE.CircleGeometry(6.4, 72),
      new THREE.MeshBasicMaterial({
        map: glowTexture(), transparent: true, opacity: 0.42,
        depthWrite: false, blending: THREE.AdditiveBlending
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -mid * SPACING - 1.05;
    scene.add(floor);

    // ------------------------------------------------------------ moat (decision record)
    var moatMat = new THREE.MeshBasicMaterial({
      color: PALETTE.moat, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var moat = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.008, 6, 160), moatMat);
    moat.rotation.x = Math.PI / 2;
    moat.position.y = -mid * SPACING - 0.95;
    scene.add(moat);

    var moatPts = [];
    var moatGeo = new THREE.BufferGeometry();
    var MOAT_N = 90;
    var moatPos = new Float32Array(MOAT_N * 3);
    for (var mp = 0; mp < MOAT_N; mp++) {
      var aa = (mp / MOAT_N) * Math.PI * 2;
      moatPos[mp * 3] = Math.cos(aa) * 3.35;
      moatPos[mp * 3 + 1] = -mid * SPACING - 0.95;
      moatPos[mp * 3 + 2] = Math.sin(aa) * 3.35;
    }
    moatGeo.setAttribute("position", new THREE.BufferAttribute(moatPos, 3));
    var moatDots = new THREE.Points(moatGeo, new THREE.PointsMaterial({
      color: 0x6fe3d6, size: 0.05, transparent: true, opacity: 0.8,
      depthWrite: false, blending: THREE.AdditiveBlending
    }));
    scene.add(moatDots);

    // ------------------------------------------------------------ dust
    var DUST = 260;
    var dustPos = new Float32Array(DUST * 3);
    for (var j = 0; j < DUST; j++) {
      var ang = Math.random() * Math.PI * 2;
      var rad = 1.6 + Math.random() * 3.4;
      dustPos[j * 3] = Math.cos(ang) * rad;
      dustPos[j * 3 + 1] = -1.8 + Math.random() * 4.6;
      dustPos[j * 3 + 2] = Math.sin(ang) * rad;
    }
    var dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0x8fe4dc, size: 0.026, transparent: true, opacity: 0.5,
      depthWrite: false, blending: THREE.AdditiveBlending
    })));

    /* ---------------------------------------------------------- state */
    var state = {
      chapter: 0,
      mode: "control",
      scenario: "routine",
      signoff: true,
      layer: null,
      ghost: 0,
      ghostTarget: 0
    };

    var tween = null;

    function poseFor(idx) {
      var ch = C.CHAPTERS[idx] || C.CHAPTERS[0];
      return {
        cam: new THREE.Vector3(ch.cam[0], ch.cam[1], ch.cam[2]),
        target: new THREE.Vector3(ch.target[0], ch.target[1], ch.target[2])
      };
    }

    function applyScenario(id) {
      var sc = C.SCENARIOS[id] || C.SCENARIOS.routine;
      var set = URGENT_SETS[id] || URGENT_SETS.routine;
      state.scenario = id;
      state.sweepPeriod = sc.sweep;

      for (var s = 0; s < slices.length; s++) {
        var isFlagged = set.indexOf(s) !== -1;
        slices[s].flagged = isFlagged;
        slices[s].ring.visible = isFlagged;
        slices[s].mat.color.setHex(isFlagged ? PALETTE.flagged : PALETTE.slice);
      }
      // critical scenario tints the rings red
      for (var t = 0; t < slices.length; t++) {
        if (slices[t].flagged) {
          slices[t].ringMat.color.setHex(id === "critical" ? PALETTE.critical : PALETTE.flagged);
        }
      }
      if (opts.onStatus) opts.onStatus(sc.status);
    }

    function setChapter(idx) {
      idx = clamp(idx, 0, C.CHAPTERS.length - 1);
      state.chapter = idx;
      var pose = poseFor(idx);
      tween = {
        fromCam: camera.position.clone(),
        fromTarget: controls ? controls.target.clone() : new THREE.Vector3(),
        toCam: pose.cam, toTarget: pose.target, t: 0, dur: 1.0
      };
      var ch = C.CHAPTERS[idx];
      if (ch.hotspot) focusLayer(ch.hotspot, true);
    }

    function setMode(mode) {
      state.mode = mode;
      applyHotspotLabels();
      if (opts.onHotspots) opts.onHotspots(mode);
    }

    function setSignoff(on) {
      state.signoff = !!on;
      var map = screenTexture(on ? "human" : "auto");
      screen1.material.map = map;
      screen2.material.map = map;
      screen1.material.needsUpdate = true;
      screen2.material.needsUpdate = true;
      personMat.color.setHex(on ? 0x2fa99b : 0x6b2b26);
      personMat.opacity = on ? 0.78 : 0.34;
    }

    function focusLayer(id, silent) {
      if (id && id === state.layer) id = null;
      state.layer = id;
      // only the flagged view ghosts the routine stack; the other layers
      // dim their own hotspot labels instead of hiding the model
      state.ghostTarget = (id === "flagged") ? 1 : 0;
      if (!silent && opts.onLayer) opts.onLayer(id);
    }

    function setScenario(id) { applyScenario(id); }

    // ------------------------------------------------------------ hotspots
    var hotspotsEl = opts.hotspotsEl;
    var hotspotEls = {};
    var tmpV = new THREE.Vector3();

    function buildHotspots() {
      if (!hotspotsEl) return;
      for (var h = 0; h < C.HOTSPOTS.length; h++) {
        (function (spot) {
          var el = document.createElement("button");
          el.type = "button";
          el.className = "hotspot";
          el.setAttribute("data-spot", spot.id);
          el.innerHTML = '<span class="hs-dot"></span><span class="hs-label"></span>';
          el.addEventListener("click", function () {
            focusLayer(spot.layer);
            if (opts.onSpot) opts.onSpot(spot, state.mode);
          });
          hotspotsEl.appendChild(el);
          hotspotEls[spot.id] = el;
        })(C.HOTSPOTS[h]);
      }
      applyHotspotLabels();
    }

    function applyHotspotLabels() {
      for (var h = 0; h < C.HOTSPOTS.length; h++) {
        var spot = C.HOTSPOTS[h];
        var el = hotspotEls[spot.id];
        if (!el) continue;
        var lab = el.querySelector(".hs-label");
        if (lab) lab.textContent = spot.labels[state.mode] || spot.name;
      }
    }

    function project(point) {
      tmpV.set(point[0], point[1], point[2]).project(camera);
      return {
        x: (tmpV.x * 0.5 + 0.5) * root.clientWidth,
        y: (-tmpV.y * 0.5 + 0.5) * root.clientHeight,
        visible: tmpV.z < 1
      };
    }

    function placeHotspots() {
      if (!hotspotsEl) return;
      var w = root.clientWidth, hgt = root.clientHeight;
      for (var h = 0; h < C.HOTSPOTS.length; h++) {
        var spot = C.HOTSPOTS[h];
        var el = hotspotEls[spot.id];
        if (!el) continue;
        var p = project(spot.anchor);
        var inside = p.visible && p.x > -40 && p.x < w + 40 && p.y > -30 && p.y < hgt + 30;
        // the layer being focused is the only one that stays fully lit
        var dimmed = state.layer && spot.layer !== state.layer;
        el.style.transform = "translate(-50%,-50%) translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px)";
        el.classList.toggle("is-dim", !!dimmed);
        el.style.opacity = inside ? (dimmed ? 0.32 : 1) : 0;
        el.style.pointerEvents = inside ? "auto" : "none";
      }
    }

    // ------------------------------------------------------------ size/loop
    function resize() {
      var w = root.clientWidth || 800;
      var h = root.clientHeight || 600;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      if (composer) composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      placeHotspots();
    }

    var clock = new THREE.Clock();
    var elapsed = 0;
    var visible = true;
    var running = false;
    var rafId = 0;

    function frame() {
      rafId = global.requestAnimationFrame(frame);
      if (!visible || document.hidden) return;

      var dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;

      if (tween) {
        tween.t += dt / tween.dur;
        var k = Math.min(tween.t, 1);
        var e = 1 - Math.pow(1 - k, 3);
        camera.position.lerpVectors(tween.fromCam, tween.toCam, e);
        if (controls) controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
        if (k >= 1) tween = null;
      }

      state.ghost += (state.ghostTarget - state.ghost) * Math.min(1, dt * 4.5);

      if (controls) {
        controls.autoRotate = !tween && !state.layer;
        controls.update();
      }

      // aperture breathes
      aperture.rotation.y = elapsed * 0.09;
      ringMatA.opacity = 0.32 + Math.sin(elapsed * 0.9) * 0.06;
      ringB.material.opacity = 0.24 + Math.sin(elapsed * 0.9 + 1) * 0.06;

      // sweep
      var period = state.sweepPeriod || 6.2;
      var cycle = (elapsed % period) / period;
      var sweepY = -mid * SPACING - 1.3 + cycle * (COUNT * SPACING + 2.2);
      sweep.position.y = sweepY;
      sweepMat.opacity = 0.3 * Math.sin(cycle * Math.PI);

      var lift = 0.95;
      for (var s = 0; s < slices.length; s++) {
        var sl = slices[s];
        var liftY = 0;

        if (sl.flagged) {
          var ph = 0.34 + 0.66 * (0.5 - 0.5 * Math.cos(elapsed * 0.5 + sl.phase));
          liftY = lift * ph;
        }
        sl.mesh.position.y = sl.baseY + liftY;

        var near = Math.exp(-Math.pow(sl.mesh.position.y - sweepY, 2) * 5.2);
        var subject = !state.ghostTarget || sl.flagged;
        var dim = subject ? 1 : (1 - 0.93 * state.ghost);
        var liftRatio = sl.flagged ? liftY / lift : 0;

        var baseFade = clamp((sl.baseY + 3.4) / 2.2, 0.12, 1);
        sl.mat.opacity = clamp((sl.baseOp + near * 0.42 + liftRatio * 0.3) * dim * baseFade, 0, 0.9);

        if (sl.flagged) {
          sl.ring.position.y = sl.mesh.position.y;
          var pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.7 + sl.phase);
          var sc = 0.97 + pulse * 0.08;
          sl.ring.scale.set(sc, sc, sc);
          sl.ringMat.opacity = (0.2 + liftRatio * 0.6 * (0.62 + 0.38 * pulse)) * dim;
        }
      }

      // console flicker + moat drift
      screen1.material.opacity = 0.9 + Math.sin(elapsed * 2.1) * 0.05;
      moatDots.rotation.y = elapsed * 0.05;
      moatMat.opacity = 0.4 + Math.sin(elapsed * 1.1) * 0.08;

      placeHotspots();
      if (composer) composer.render();
      else renderer.render(scene, camera);
    }

    function start() {
      if (running) return;
      running = true;
      clock.getDelta();
      frame();
    }
    function stop() {
      running = false;
      if (rafId) global.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    // ------------------------------------------------------------ wiring
    buildHotspots();
    applyScenario("routine");
    resize();

    if (global.ResizeObserver) new ResizeObserver(resize).observe(root);
    else global.addEventListener("resize", resize);

    if (global.IntersectionObserver) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0 }).observe(root);
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else start();
    });

    setChapter(0);
    if (opts.onHotspots) opts.onHotspots(state.mode);
    start();

    return {
      setChapter: setChapter,
      setMode: setMode,
      setScenario: setScenario,
      setSignoff: setSignoff,
      focusLayer: focusLayer,
      get state() { return state; },
      resize: resize,
      stop: stop,
      start: start,
      scene: scene,
      camera: camera
    };
  }

  // ---------------------------------------------------------------- init
  var instance = null;

  function init(opts) {
    if (instance) return instance;
    if (!THREE) return null;
    var root = opts.root || document.querySelector(".stage");
    if (!root) return null;
    if (!supportsWebGL()) {
      root.classList.add("no-webgl");
      return null;
    }
    instance = build(Object.assign({ root: root }, opts || {}));
    return instance;
  }

  global.LSC_SCENE = { init: init, get instance() { return instance; } };
})(window);
