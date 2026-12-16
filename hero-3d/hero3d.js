/* ============================================================
   LifeScan — hero 3D: "The study queue"
   Pure three.js r128 (UMD). No build step. No network at runtime.

   Interaction model borrowed from chrisransford.com/cyber-castle:
     - layers that are deep-linkable (?layer=queue|flagged|decision)
     - focus moves the camera AND ghosts everything that is not the subject
     - clearFocus returns to the resting pose

   What the scene says:
     a volume of studies, a reviewing sweep, five flagged studies
     lifted out of the queue, and a radiologist who still decides.
   Deliberately business-model-neutral: reads correctly whether the
   hero copy says "validation layer" or "workflow layer".

   Public API on window.LifeScanHero3D:
     init(el)        -> instance | null
     focusLayer(id)  -> focus a layer
     clearFocus()    -> back to resting pose
     layers          -> [{id,label,blurb}]
     config          -> CFG (mutable before init)
   ============================================================ */
(function (global) {
  "use strict";

  var THREE = global.THREE;

  // ---------------------------------------------------------------- brand
  // The one place the brand name is defined for this site. Every
  // [data-brand] element, the page title and the meta description read it.
  var BRAND_NAME = "LifeScan AI";

  function applyBrand() {
    var nodes = document.querySelectorAll("[data-brand]");
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = BRAND_NAME;
    document.title = BRAND_NAME + " — 3D hero preview";
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", "Preview of the " + BRAND_NAME + " hero 3D module, in context of the existing hero copy.");
  }
  applyBrand();

  // ---------------------------------------------------------------- knobs
  var CFG = {
    slices: 34,          // routine study planes
    spacing: 0.145,      // vertical gap
    lift: 0.95,          // how far a flagged study rises
    sweepPeriod: 6.2,    // seconds per pass of the reviewing sweep
    camStart: [3.15, 3.72, 9.35],
    target: [0, 0.50, 0],
    autoRotate: 0.42,
    tintRoutine: 0xa9f2ea,
    tintUrgent: 0xff7a1a,

    /* Deep-linkable layers. cam/target are world-space poses.
       ghost:true dims everything that is not the subject of the layer. */
    layers: {
      queue: {
        label: "The queue",
        blurb: "Every study in the day, in order.",
        cam: [3.15, 3.72, 9.35],
        target: [0, 0.50, 0],
        ghost: false
      },
      flagged: {
        label: "Flagged first",
        blurb: "Abnormal studies surface above the routine stack.",
        cam: [2.70, 4.40, 9.20],
        target: [0, 1.90, 0],
        ghost: true
      },
      decision: {
        label: "The decision",
        blurb: "A radiologist signs off every case — nothing auto-files.",
        cam: [-1.80, 1.05, 9.60],
        target: [0, 0.30, 0],
        ghost: false
      }
    },
    layerOrder: ["queue", "flagged", "decision"]
  };

  var reduceMotion = false;
  try {
    reduceMotion = global.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}

  // ---------------------------------------------------------------- utils
  function supportsWebGL() {
    try {
      var c = document.createElement("canvas");
      return !!(global.WebGLRenderingContext &&
        (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) { return false; }
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function readParam(name) {
    try {
      return new URLSearchParams(global.location.search).get(name);
    } catch (e) { return null; }
  }

  function writeParam(name, value) {
    try {
      var u = new URL(global.location.href);
      if (value) u.searchParams.set(name, value);
      else u.searchParams.delete(name);
      global.history.replaceState({}, "", u);
    } catch (e) { /* file:// or blocked — harmless */ }
  }

  /* A procedural "slice": soft core, contour rings, two foci.
     One texture, drawn once, reused by every plane. */
  function makeSliceTexture() {
    var S = 256;
    var c = document.createElement("canvas");
    c.width = c.height = S;
    var g = c.getContext("2d");
    var cx = S / 2, cy = S / 2;

    g.save();
    g.translate(cx, cy);

    var core = g.createRadialGradient(0, 0, 3, 0, 0, S * 0.42);
    core.addColorStop(0.00, "rgba(255,255,255,0.92)");
    core.addColorStop(0.30, "rgba(200,248,244,0.52)");
    core.addColorStop(0.72, "rgba(130,225,214,0.14)");
    core.addColorStop(1.00, "rgba(110,205,200,0)");
    g.fillStyle = core;
    g.beginPath();
    g.ellipse(0, 0, S * 0.37, S * 0.31, 0, 0, Math.PI * 2);
    g.fill();

    for (var i = 1; i <= 6; i++) {
      var k = i / 6;
      g.beginPath();
      g.ellipse(0, 0, S * 0.37 * k, S * 0.31 * k, 0, 0, Math.PI * 2);
      g.strokeStyle = "rgba(210,252,247," + (0.055 + 0.17 * (1 - k)) + ")";
      g.lineWidth = 1.4;
      g.stroke();
    }

    var foci = [[-34, 18, 7], [26, -22, 5]];
    for (var f = 0; f < foci.length; f++) {
      var fx = foci[f][0], fy = foci[f][1], fr = foci[f][2];
      var rg = g.createRadialGradient(fx, fy, 0, fx, fy, fr * 2.4);
      rg.addColorStop(0, "rgba(255,255,255,0.55)");
      rg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = rg;
      g.beginPath(); g.arc(fx, fy, fr * 2.4, 0, Math.PI * 2); g.fill();
    }

    g.restore();

    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeGlowTexture() {
    var S = 128;
    var c = document.createElement("canvas");
    c.width = c.height = S;
    var g = c.getContext("2d");
    var rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    rg.addColorStop(0, "rgba(150,240,230,0.55)");
    rg.addColorStop(0.45, "rgba(90,200,195,0.18)");
    rg.addColorStop(1, "rgba(60,160,160,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  /* soft horizontal band used by the reviewing sweep — without this the
     sweep renders as a flat white quad and reads as a grey card */
  function makeSweepTexture() {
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

    // fade the left/right edges so the band has no hard ends
    g.globalCompositeOperation = "destination-in";
    var h = g.createLinearGradient(0, 0, W, 0);
    h.addColorStop(0.00, "rgba(0,0,0,0)");
    h.addColorStop(0.16, "rgba(0,0,0,1)");
    h.addColorStop(0.84, "rgba(0,0,0,1)");
    h.addColorStop(1.00, "rgba(0,0,0,0)");
    g.fillStyle = h;
    g.fillRect(0, 0, W, H);

    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // ---------------------------------------------------------------- scene
  function build(root) {
    var canvas = root.querySelector("canvas");
    if (!canvas) return null;

    var renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    renderer.setClearColor(0x000000, 0);
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(36, 1, 0.1, 140);
    camera.position.set(CFG.camStart[0], CFG.camStart[1], CFG.camStart[2]);

    var controls = null;
    if (THREE.OrbitControls) {
      controls = new THREE.OrbitControls(camera, canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.075;
      controls.enablePan = false;
      controls.enableZoom = true;
      controls.minDistance = 6.8;
      controls.maxDistance = 14.5;
      controls.minPolarAngle = Math.PI * 0.16;
      controls.maxPolarAngle = Math.PI * 0.44;
      controls.target.set(CFG.target[0], CFG.target[1], CFG.target[2]);
      controls.autoRotate = !reduceMotion;
      controls.autoRotateSpeed = CFG.autoRotate;
      controls.update();
    }

    // ------------------------------------------------------------ slices
    var sliceTex = makeSliceTexture();
    var planeGeo = new THREE.PlaneGeometry(3.02, 2.3);
    var stack = new THREE.Group();
    scene.add(stack);

    var slices = [];
    var mid = (CFG.slices - 1) / 2;

    for (var i = 0; i < CFG.slices; i++) {
      var urgent = (i === 7 || i === 13 || i === 20 || i === 26 || i === 30);
      var strength = urgent ? (0.72 + ((i % 3) * 0.14)) : 0;

      var mat = new THREE.MeshBasicMaterial({
        map: sliceTex,
        color: urgent ? CFG.tintUrgent : CFG.tintRoutine,
        transparent: true,
        opacity: urgent ? 0.40 : 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });

      var mesh = new THREE.Mesh(planeGeo, mat);
      var baseY = (i - mid) * CFG.spacing;

      mesh.position.set(
        (Math.sin(i * 1.7) * 0.035),
        baseY,
        (Math.cos(i * 2.1) * 0.035)
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = (i * 0.08) % (Math.PI * 2);

      stack.add(mesh);

      var entry = {
        mesh: mesh,
        mat: mat,
        baseY: baseY,
        urgent: urgent,
        strength: strength,
        phase: (i * 0.9) % (Math.PI * 2),
        baseOpacity: urgent ? 0.40 : 0.16
      };

      if (urgent) {
        var ringMat = new THREE.MeshBasicMaterial({
          color: CFG.tintUrgent,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide
        });
        var ring = new THREE.Mesh(new THREE.RingGeometry(1.63, 1.68, 72), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(mesh.position);
        stack.add(ring);
        entry.ring = ring;
        entry.ringMat = ringMat;
      }

      slices.push(entry);
    }

    // ------------------------------------------------------------ sweep
    var sweepMat = new THREE.MeshBasicMaterial({
      map: makeSweepTexture(),
      color: 0xd8fffb,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    var sweep = new THREE.Mesh(new THREE.PlaneGeometry(3.34, 2.56), sweepMat);
    sweep.rotation.x = -Math.PI / 2;
    scene.add(sweep);

    // ------------------------------------------------------------ floor
    var floor = new THREE.Mesh(
      new THREE.CircleGeometry(4.3, 64),
      new THREE.MeshBasicMaterial({
        map: makeGlowTexture(),
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = (0 - mid) * CFG.spacing - 1.15;
    scene.add(floor);

    // ------------------------------------------------------------ dust
    var DUST = 240;
    var dustPos = new Float32Array(DUST * 3);
    for (var d = 0; d < DUST; d++) {
      var ang = Math.random() * Math.PI * 2;
      var rad = 1.4 + Math.random() * 3.0;
      dustPos[d * 3] = Math.cos(ang) * rad;
      dustPos[d * 3 + 1] = -1.6 + Math.random() * 3.9;
      dustPos[d * 3 + 2] = Math.sin(ang) * rad;
    }
    var dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0x9fe8e0,
      size: 0.028,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    scene.add(dust);

    // ------------------------------------------------------------ labels
    var labels = [];
    var labelEls = root.querySelectorAll("[data-anchor]");
    for (var l = 0; l < labelEls.length; l++) {
      var parts = (labelEls[l].getAttribute("data-anchor") || "0,0,0").split(",");
      labels.push({
        el: labelEls[l],
        layer: labelEls[l].getAttribute("data-layer") || null,
        pos: new THREE.Vector3(
          parseFloat(parts[0]) || 0,
          parseFloat(parts[1]) || 0,
          parseFloat(parts[2]) || 0
        )
      });
    }
    var tmpV = new THREE.Vector3();

    // ------------------------------------------------------------ layer UI
    var buttonHost = root.querySelector("[data-layers]");
    var captionEl = root.querySelector("[data-caption]");
    var buttons = {};

    if (buttonHost) {
      for (var o = 0; o < CFG.layerOrder.length; o++) {
        (function (id) {
          var L = CFG.layers[id];
          if (!L) return;
          var b = document.createElement("button");
          b.type = "button";
          b.className = "ls3d-layer";
          b.textContent = L.label;
          b.setAttribute("data-layer", id);
          b.addEventListener("click", function () { setLayer(id); });
          buttonHost.appendChild(b);
          buttons[id] = b;
        })(CFG.layerOrder[o]);
      }
    }

    var focus = { active: null, ghost: 0, ghostTarget: 0, tween: null };

    function setCaption(id) {
      if (!captionEl) return;
      var L = id && CFG.layers[id];
      captionEl.textContent = L ? L.blurb : "";
      captionEl.classList.toggle("is-on", !!L);
    }

    function paintButtons(id) {
      for (var key in buttons) {
        if (!Object.prototype.hasOwnProperty.call(buttons, key)) continue;
        buttons[key].classList.toggle("is-active", key === id);
        buttons[key].setAttribute("aria-pressed", key === id ? "true" : "false");
      }
    }

    function poseFor(id) {
      var L = id && CFG.layers[id];
      var cam = L ? L.cam : CFG.camStart;
      var tgt = L ? L.target : CFG.target;
      return {
        cam: new THREE.Vector3(cam[0], cam[1], cam[2]),
        target: new THREE.Vector3(tgt[0], tgt[1], tgt[2])
      };
    }

    function setLayer(id, opts) {
      opts = opts || {};
      if (id && !CFG.layers[id]) id = null;

      // clicking the active layer toggles back out
      if (id && id === focus.active && !opts.force) id = null;

      focus.active = id;
      focus.ghostTarget = (id && CFG.layers[id].ghost) ? 1 : 0;

      var pose = poseFor(id);
      var dur = (opts.instant || reduceMotion) ? 0 : 0.95;

      if (dur === 0) {
        camera.position.copy(pose.cam);
        if (controls) controls.target.copy(pose.target);
        focus.ghost = focus.ghostTarget;
        focus.tween = null;
        renderer.render(scene, camera);
      } else {
        focus.tween = {
          fromCam: camera.position.clone(),
          fromTarget: controls ? controls.target.clone() : new THREE.Vector3(),
          toCam: pose.cam,
          toTarget: pose.target,
          t: 0,
          dur: dur
        };
      }

      paintButtons(id);
      setCaption(id);
      if (!opts.silent) writeParam("layer", id);
    }

    function clearFocus() { setLayer(null); }

    // ------------------------------------------------------------ size
    function resize() {
      var w = root.clientWidth || 640;
      var h = root.clientHeight || 480;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      updateLabels();
    }

    // ------------------------------------------------------------ labels
    function updateLabels() {
      camera.updateMatrixWorld();
      for (var n = 0; n < labels.length; n++) {
        tmpV.copy(labels[n].pos).project(camera);
        var layerOk = !focus.active || !labels[n].layer || labels[n].layer === focus.active;
        var on = layerOk && tmpV.z < 1 && Math.abs(tmpV.x) < 1.15 && Math.abs(tmpV.y) < 1.15;
        var x = (tmpV.x * 0.5 + 0.5) * root.clientWidth;
        var y = (-tmpV.y * 0.5 + 0.5) * root.clientHeight;
        labels[n].el.style.transform =
          "translate(-50%,-50%) translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
        labels[n].el.style.opacity = on ? "1" : "0";
      }
    }

    // ------------------------------------------------------------ frame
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

      // camera tween (ease-out cubic)
      if (focus.tween) {
        var tw = focus.tween;
        tw.t += dt / tw.dur;
        var k = Math.min(tw.t, 1);
        var e = 1 - Math.pow(1 - k, 3);
        camera.position.lerpVectors(tw.fromCam, tw.toCam, e);
        if (controls) controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
        if (k >= 1) focus.tween = null;
      }

      // ghost eases toward its target
      focus.ghost += (focus.ghostTarget - focus.ghost) * Math.min(1, dt * 5);

      if (controls) {
        controls.autoRotate = !reduceMotion && !focus.tween && !focus.active;
        controls.update();
      }

      var cycle = (elapsed % CFG.sweepPeriod) / CFG.sweepPeriod;
      var sweepY = (0 - mid) * CFG.spacing - 1.25 + cycle * 4.6;
      sweep.position.y = sweepY;
      sweepMat.opacity = 0.26 * Math.sin(cycle * Math.PI);

      for (var s = 0; s < slices.length; s++) {
        var sl = slices[s];
        var liftY = 0;

        if (sl.urgent && !reduceMotion) {
          liftY = CFG.lift * sl.strength *
            (0.34 + 0.66 * (0.5 - 0.5 * Math.cos(elapsed * 0.5 + sl.phase)));
        } else if (sl.urgent) {
          liftY = CFG.lift * sl.strength * 0.67;
        }

        sl.mesh.position.y = sl.baseY + liftY;

        var dist = Math.abs(sl.mesh.position.y - sweepY);
        var near = Math.exp(-dist * dist * 5.5);
        var liftRatio = sl.urgent ? (liftY / CFG.lift) : 0;

        // ghosting: when a layer is focused, non-subjects recede
        var subject = !focus.ghostTarget || sl.urgent;
        var dim = subject ? 1 : (1 - 0.94 * focus.ghost);

        sl.mat.opacity = clamp(
          (sl.baseOpacity + near * 0.55 + liftRatio * 0.34) * dim,
          0, 0.94
        );

        if (sl.urgent) {
          var grow = 1 + liftRatio * 0.06;
          sl.mesh.scale.set(grow, grow, grow);
        }

        if (sl.ring) {
          sl.ring.position.y = sl.mesh.position.y;
          var pulse = reduceMotion ? 0.5 : (0.5 + 0.5 * Math.sin(elapsed * 1.6 + sl.phase));
          var sc = 0.96 + pulse * 0.1;
          sl.ring.scale.set(sc, sc, sc);
          sl.ringMat.opacity = (0.22 + liftRatio * 0.62 * (0.62 + 0.38 * pulse)) * dim;
        }
      }

      if (!reduceMotion) dust.rotation.y = elapsed * 0.02;

      updateLabels();
      renderer.render(scene, camera);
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
    resize();

    if (global.ResizeObserver) {
      new ResizeObserver(resize).observe(root);
    } else {
      global.addEventListener("resize", resize);
    }

    if (global.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.02 }).observe(root);
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else start();
    });

    // Esc clears focus — same muscle memory as the castle
    document.addEventListener("keydown", function (e) {
      if ((e.key === "Escape" || e.key === "Esc") && focus.active) clearFocus();
    });

    // deep link: ?layer=flagged
    var fromURL = readParam("layer");
    if (fromURL && CFG.layers[fromURL]) {
      setLayer(fromURL, { instant: true, silent: true, force: true });
    } else {
      paintButtons(null);
      setCaption(null);
    }

    if (reduceMotion) {
      renderer.render(scene, camera);
    } else {
      start();
    }

    return {
      scene: scene,
      camera: camera,
      renderer: renderer,
      controls: controls,
      focusLayer: function (id) { setLayer(id, { force: true }); },
      clearFocus: clearFocus,
      get activeLayer() { return focus.active; },
      resize: resize,
      stop: stop,
      start: start,
      destroy: function () {
        stop();
        renderer.dispose();
        root.classList.add("ls3d--off");
      }
    };
  }

  // ---------------------------------------------------------------- boot
  var instance = null;

  function init(el) {
    var root = el || document.querySelector("[data-hero3d]");
    if (!root || !THREE) return null;
    if (root.getAttribute("data-hero3d-ready") === "1") return root.__ls3d || null;
    if (!supportsWebGL()) {
      root.classList.add("ls3d--fallback");
      return null;
    }
    var inst = build(root);
    if (inst) {
      root.setAttribute("data-hero3d-ready", "1");
      root.__ls3d = inst;
      instance = inst;
    }
    return inst;
  }

  global.LifeScanHero3D = {
    init: init,
    focusLayer: function (id) { return instance ? instance.focusLayer(id) : null; },
    clearFocus: function () { return instance ? instance.clearFocus() : null; },
    get layers() {
      return CFG.layerOrder.map(function (id) {
        var L = CFG.layers[id];
        return { id: id, label: L.label, blurb: L.blurb };
      });
    },
    config: CFG
  };

  function boot() { if (!instance) init(); }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
