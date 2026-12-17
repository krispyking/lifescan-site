/* ============================================================
   LifeScan — "The Study Journey" · UI shell
   Wires the castle-style chrome (rail, brief, lens menu, console,
   event log, deep links, keys) to the scene.
   ============================================================ */
(function (global) {
  "use strict";

  var C = global.LSC_CONTENT;
  var CHAPTERS = C.CHAPTERS;
  var MODES = C.MODES;
  var SCENARIOS = C.SCENARIOS;

  // ---------------------------------------------------------------- brand
  // The one place the brand name is defined for this site. Every
  // [data-brand] element and the page title read it.
  var BRAND_NAME = "VERLIRA";
  var nodesBrand = document.querySelectorAll("[data-brand]");
  for (var bi = 0; bi < nodesBrand.length; bi++) nodesBrand[bi].textContent = BRAND_NAME;
  document.title = "The Study Journey — " + BRAND_NAME;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var state = {
    chapter: 0,
    mode: "control",
    scenario: "routine",
    signoff: true,
    log: []
  };

  var scene = null;
  var els = {};

  // ------------------------------------------------------------ event log
  function stamp() {
    var d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()]
      .map(function (n) { return String(n).padStart(2, "0"); }).join(":");
  }

  function log(text, tone) {
    state.log.unshift({ t: stamp(), text: text, tone: tone || "" });
    if (state.log.length > 40) state.log.pop();
    if (!els.logLines) return;
    els.logLines.innerHTML = state.log.slice(0, 12).map(function (e) {
      return '<div class="log-line' + (e.tone ? " tone-" + e.tone : "") + '">' +
        '<span class="lt">' + e.t + "</span>" +
        '<span class="lx">' + e.text + "</span></div>";
    }).join("");
    if (els.logCount) {
      els.logCount.textContent = state.log.length + (state.log.length === 1 ? " event" : " events");
    }
  }

  // ------------------------------------------------------------ rail
  function buildRail() {
    els.rail.innerHTML = CHAPTERS.map(function (ch, i) {
      return '<button class="rail-item" data-ch="' + i + '">' +
        '<span class="rn">' + ch.num + "</span>" +
        '<span class="rl">' + ch.label + "</span>" +
        '<span class="rdot"></span></button>';
    }).join("");

    els.rail.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ch]");
      if (b) goTo(parseInt(b.getAttribute("data-ch"), 10));
    });
  }

  // ------------------------------------------------------------ lens menu
  function buildLensMenu() {
    els.lmGrid.innerHTML = CHAPTERS.map(function (ch, i) {
      return '<button class="lm-item" data-ch="' + i + '">' +
        '<span class="lm-num">' + ch.num + "</span>" +
        '<span class="lm-label">' + ch.title + "</span>" +
        '<span class="lm-thesis">' + ch.thesis + "</span>" +
        "</button>";
    }).join("");
    els.lmGrid.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ch]");
      if (!b) return;
      goTo(parseInt(b.getAttribute("data-ch"), 10));
      toggleLensMenu(false);
    });
  }

  function toggleLensMenu(force) {
    var open = typeof force === "boolean" ? force : !els.lensMenu.classList.contains("open");
    els.lensMenu.classList.toggle("open", open);
    els.lensBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  // ------------------------------------------------------------ journey bar
  function buildJourney() {
    els.journey.innerHTML = '<span class="jb-title">Study journey</span>' +
      C.JOURNEY.map(function (step, i) {
        return '<button class="jb-step" data-step="' + i + '">' + step + "</button>" +
          (i < C.JOURNEY.length - 1 ? '<span class="jb-arrow">→</span>' : "");
      }).join("");
  }

  function paintJourney(chapterIdx) {
    var ch = CHAPTERS[chapterIdx];
    var step = (ch && typeof ch.step === "number") ? ch.step : -1;
    $$(".jb-step", els.journey).forEach(function (b, i) {
      b.classList.toggle("on", i === step);
    });
  }

  // ------------------------------------------------------------ brief
  function sourcesHtml(ch) {
    if (!ch.sources || !ch.sources.length) return "";
    return '<nav class="sources" aria-label="Sources"><span class="sources-label">Sources</span><ul>' +
      ch.sources.map(function (s) {
        return '<li><a href="' + s.url + '" target="_blank" rel="noopener">' + s.label + "</a></li>";
      }).join("") +
      "</ul></nav>";
  }

  function paintBrief() {
    var ch = CHAPTERS[state.chapter];
    els.briefKicker.textContent = ch.kicker;
    els.briefTitle.textContent = ch.title;
    els.briefThesis.textContent = ch.thesis;
    els.briefBody.innerHTML =
      ch.body.map(function (p) { return "<p>" + p + "</p>"; }).join("") +
      '<div class="proof"><span>So what</span><p>' + ch.proof + "</p></div>" +
      sourcesHtml(ch);
    els.brief.classList.add("open");
  }

  // ------------------------------------------------------------ modes
  function paintMode() {
    $$("[data-mode]", els.labelmode).forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-mode") === state.mode);
    });
    if (scene) scene.setMode(state.mode);
  }

  // ------------------------------------------------------------ console
  function buildConsole() {
    els.threats.innerHTML = Object.keys(SCENARIOS).map(function (k) {
      var s = SCENARIOS[k];
      return '<button class="scenario" data-sc="' + k + '"><b>' + s.label + "</b></button>";
    }).join("");

    els.threats.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sc]");
      if (!b) return;
      setScenario(b.getAttribute("data-sc"));
    });
  }

  function setScenario(id) {
    var s = SCENARIOS[id];
    if (!s) return;
    state.scenario = id;
    if (scene) scene.setScenario(id);
    $$("[data-sc]", els.threats).forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-sc") === id);
    });
    if (els.status) els.status.textContent = s.status;
    log(s.line, id === "critical" ? "flag" : "");
  }

  function setSignoff(on) {
    state.signoff = on;
    if (scene) scene.setSignoff(on);
    if (onsignoff) onsignoff.checked = on;
    if (els.signoffLabel) {
      els.signoffLabel.textContent = on ? "Human sign-off" : "Auto-file";
      els.signoffLabel.classList.toggle("warn", !on);
    }
    log(on
      ? "Human sign-off on — every case ends with a radiologist."
      : "Auto-file on — no human in the loop. This is the configuration the product refuses to ship.",
      on ? "" : "warn");
  }

  // ------------------------------------------------------------ navigation
  function goTo(idx, silent) {
    idx = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
    state.chapter = idx;
    var ch = CHAPTERS[idx];

    $$(".rail-item").forEach(function (b, i) { b.classList.toggle("on", i === idx); });
    paintJourney(idx);
    paintBrief();
    if (scene) scene.setChapter(idx);
    if (!silent) {
      log("Lens " + ch.num + " — " + ch.title);
      try {
        var u = new URL(location.href);
        u.searchParams.set("lens", ch.id);
        history.replaceState({}, "", u);
      } catch (e) {}
    }
  }

  // ------------------------------------------------------------ chrome
  function applyMode(mode) {
    if (!MODES[mode]) return;
    state.mode = mode;
    paintMode();
    log("Labels — " + MODES[mode].title);
  }

  // ------------------------------------------------------------ boot
  function boot() {
    els.rail = $("#rail");
    els.lensMenu = $("#lensMenu");
    els.lmGrid = $("#lmGrid");
    els.lensBtn = $("#lensBtn");
    els.journey = $("#journey");
    els.brief = $("#brief");
    els.briefKicker = $("#briefKicker");
    els.briefTitle = $("#briefTitle");
    els.briefThesis = $("#briefThesis");
    els.briefBody = $("#briefBody");
    els.labelmode = $("#labelmode");
    els.threats = $("#threats");
    els.status = $("#status");
    els.logLines = $("#logLines");
    els.logCount = $("#logCount");
    els.hints = $("#hints");

    buildRail();
    buildLensMenu();
    buildJourney();
    buildConsole();

    // stage + scene
    var stage = $(".stage");
    scene = global.LSC_SCENE ? global.LSC_SCENE.init({
      root: stage,
      hotspotsEl: $("#hotspots"),
      onStatus: function (s) { if (els.status) els.status.textContent = s; },
      onHotspots: function (mode) { paintModeLabels(mode); },
      onSpot: function (spot, mode) { log(spot.labels[mode] || spot.name); },
      onLayer: function (id) { if (!id) log("Focus cleared."); }
    }) : null;

    // label mode buttons
    els.labelmode.addEventListener("click", function (e) {
      var b = e.target.closest("[data-mode]");
      if (b) applyMode(b.getAttribute("data-mode"));
    });

    // lens menu
    els.lensBtn.addEventListener("click", function () { toggleLensMenu(); });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".lens-menu") && !e.target.closest(".lens-btn")) toggleLensMenu(false);
    });

    // brief toggle (mobile)
    var briefToggle = $("#briefToggle");
    if (briefToggle) briefToggle.addEventListener("click", function () {
      els.brief.classList.toggle("open");
    });
    var briefClose = $("#briefClose");
    if (briefClose) briefClose.addEventListener("click", function () {
      els.brief.classList.remove("open");
    });

    // sign-off
    onsignoff = $("#signoff");
    if (onsignoff) {
      onsignoff.addEventListener("change", function () { setSignoff(onsignoff.checked); });
    }
    els.signoffLabel = $("#signoffLabel");

    // keys
    document.addEventListener("keydown", function (e) {
      if (e.target.matches("input, textarea")) return;
      var k = e.key;
      if (k >= "1" && k <= "6") goTo(parseInt(k, 10) - 1);
      if (k === "l" || k === "L") toggleLensMenu();
      if (k === "h" || k === "H") document.body.classList.toggle("ui-hidden");
      if (k === "Escape") {
        toggleLensMenu(false);
        if (scene) { scene.focusLayer(null, true); document.querySelectorAll(".hotspot").forEach(function (h) { h.classList.remove("is-dim"); }); }
      }
    });

    // deep links
    var params = null;
    try { params = new URLSearchParams(location.search); } catch (e) {}

    var startChapter = 0;
    if (params && params.get("lens")) {
      var found = CHAPTERS.findIndex(function (c) { return c.id === params.get("lens"); });
      if (found >= 0) startChapter = found;
    }

    setScenario("routine");
    goTo(startChapter, true);
    log("Model ready — " + CHAPTERS.length + " lenses on one volume.", "");

    if (params && params.get("mode") && MODES[params.get("mode")]) applyMode(params.get("mode"));
    if (params && params.get("layer") && scene) {
      scene.focusLayer(params.get("layer"), true);
      log("Deep link — viewing " + params.get("layer") + ".");
    }
  }

  function paintModeLabels(mode) {
    // the scene writes label text; nothing else to do here
  }

  var onsignoff = null;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  global.LSC_UI = {
    goTo: goTo,
    setScenario: setScenario,
    setSignoff: setSignoff,
    get state() { return state; }
  };
})(window);
