# LifeScan — hero 3D module

A drop-in 3D scene for the LifeScan site hero, in the same visual family as
`chrisransford.com/cyber-castle` (dark 3D viewport, additive glow, floating
labels, drag-to-orbit) but built for a **light clinical page**: the panel reads
as an imaging viewport rather than a game.

**What it shows:** a volume of studies stacked in the queue; a reviewing sweep
passes through all of them; five flagged studies lift out of the stack with an
amber ring; the third label states that the radiologist decides. Three
**deep-linkable layers** reframe it (see below). It is
deliberately business-model-neutral — it reads correctly whether the hero copy
says *"validation layer"* or *"workflow layer"*, so it does not have to be
rebuilt when that positioning question is settled.

![Hero module preview](preview-desktop.png)

---

## Files

```
hero3d.js               the scene (IIFE, no build step, ~330 lines)
hero3d.css              panel, labels, HUD, fallbacks — all scoped under .ls3d
index.html              standalone preview in context (open it, don't deploy it)
vendor/three.min.js     three.js r128 UMD, 589 KB (~150 KB gzipped, cacheable)
vendor/OrbitControls.js orbit/damping/auto-rotate
```

Nothing is fetched from a CDN at runtime. No `import`, no bundler, no module
scripts — plain `<script>` tags, exactly like the cyber-castle.

---

## Integration — three steps

### 1. Copy the files

Put them next to your existing assets, e.g.:

```
/styles.css
/hero3d.css
/hero3d.js
/vendor/three.min.js
/vendor/OrbitControls.js
```

### 2. Add the markup inside the hero

Replace whatever visual currently sits on the right of the hero with this
block. Only `[data-hero3d]` and its `canvas` are required — the labels and HUD
are optional extras.

```html
<div class="ls3d" data-hero3d aria-hidden="true">
  <canvas></canvas>

  <span class="ls3d-label" data-anchor="-1.52,0.22,0">Routine studies</span>
  <span class="ls3d-label is-urgent" data-anchor="0.12,3.12,0">Flagged urgent</span>
  <span class="ls3d-label" data-anchor="0.62,-2.15,1.15">Radiologist decides</span>

  <div class="ls3d-hud">
    <span><span class="dot"></span><b>Queue</b> · assisted read</span>
    <span>Drag to orbit</span>
  </div>
</div>
```

`data-anchor="x,y,z"` is a world-space point the label sticks to. Change the
numbers to move a label; delete the `<span>` to remove it.

### 3. Add the assets, in this order, at the end of `<body>`

```html
<link rel="stylesheet" href="hero3d.css" />
...
<script src="vendor/three.min.js"></script>
<script src="vendor/OrbitControls.js"></script>
<script src="hero3d.js"></script>
```

The script self-initialises on `DOMContentLoaded` for the first
`[data-hero3d]` it finds. To mount it manually:

```js
const hero = LifeScanHero3D.init(document.querySelector('.ls3d'));
// hero.stop(); hero.start(); hero.resize(); hero.destroy();
```


## Layers and deep links

Same mechanic as the castle's `?layer=drawbridge`: focusing a layer moves the
camera, ghosts everything that is not the subject, swaps the caption, and writes
the state into the URL so it is shareable.

| Layer | URL | Camera | Ghosts |
|---|---|---|---|
| The queue | `?layer=queue` | wide, resting pose | nothing |
| Flagged first | `?layer=flagged` | pushed in on the flagged cluster | the routine stack |
| The decision | `?layer=decision` | eye-level, whole queue | nothing |

- Buttons are generated from `CFG.layers` + `CFG.layerOrder` into
  `[data-layers]`. Clicking the active layer toggles back out.
- **Esc** clears focus, as in the castle.
- Labels declare which layer they belong to with `data-layer="flagged"`; a
  label without that attribute shows on every layer.
- State is written with `history.replaceState`, so no history spam.

From code:

```js
LifeScanHero3D.focusLayer('flagged');
LifeScanHero3D.clearFocus();
LifeScanHero3D.layers; // [{id,label,blurb}, …]
```

To change a layer's framing, edit its `cam`, `target` and `ghost` in `CFG.layers`.

---

## Tuning

Everything lives in one object at the top of `hero3d.js`:

| Key | Default | Effect |
|---|---|---|
| `slices` | `34` | number of routine study planes |
| `urgent` | `5` | (documentation only — the five flagged indices are literal, see `i === 7 \|\| i === 13 …`) |
| `spacing` | `0.145` | vertical gap; raise for a taller, airier stack |
| `lift` | `0.95` | how far flagged studies rise above the stack |
| `sweepPeriod` | `6.2` | seconds per pass of the reviewing sweep |
| `camStart` | `[3.55, 4.15, 10.6]` | initial camera position |
| `target` | `[0, 0.50, 0]` | what the camera looks at |
| `autoRotate` | `0.42` | idle orbit speed; `0` to disable |
| `tintRoutine` | `0xa9f2ea` | routine slice tint (teal-white) |
| `tintUrgent` | `0xffb43a` | flagged tint (amber) |

Colours and label styling come from `hero3d.css`; the teal matches the site
variable `--teal:#0B6E6E`, the panel base is your existing `#041E1E`.

**The flagged studies** are hard-coded by index (`7, 13, 20, 26, 30`). To
change which ones lift, edit that one `if` in the build loop.

---

## Performance

- **1 texture, 34 planes, ~2.4k triangles, no post-processing.** No bloom pass
  on purpose: additive blending gives the glow without the extra render targets
  and the mobile cost.
- **Pauses when off-screen** (`IntersectionObserver`) and when the tab is hidden.
- **Pixel ratio capped at 2** so retina phones don't render 4× the pixels.
- Mobile: drag is `pan-y`, so vertical scrolling still works; horizontal drag
  orbits.
- `vendor/three.min.js` is 589 KB raw, ~150 KB gzipped, and is cached after
  first load. If that is too heavy for the hero, it can be swapped for a slimmer
  build of three (the scene only uses `WebGLRenderer`, `Scene`,
  `PerspectiveCamera`, `Group`, `Mesh`, `PlaneGeometry`, `RingGeometry`,
  `CircleGeometry`, `BufferGeometry`, `Points`, the basic materials and
  `CanvasTexture`).

## Accessibility / degradation

- The panel is `aria-hidden="true"` — it is decorative; all meaning is in the
  hero copy, not the canvas.
- `prefers-reduced-motion: reduce` → single static frame, no auto-orbit, no
  sweep, no lift.
- No WebGL (older browser, locked-down hardware) → `.ls3d--fallback` is added,
  the canvas hides and the panel keeps a radial gradient. Nothing breaks.

---

## What to check after you drop it in

1. Load the page at 1440px and at 390px — the stack should sit centred, labels
   should not collide with the headline.
2. Drag it: it should orbit smoothly and stop, without the page scrolling.
3. Scroll it out of view and back — it should pause and resume.
4. Toggle *Reduce Motion* in macOS System Settings → the scene should be still.
5. Throttle to "Fast 3G" in DevTools — the fallback gradient should hold the
   layout before three.js finishes parsing.

---

## Verified

- Rendered in headless Chrome at 1440×980 — resting pose (`preview-desktop.png`)
  and `?layer=flagged` (`preview-flagged.png`).
- Rendered at a 500px layout width — panel, labels and HUD all stay inside.
- All three layer poses checked; deep-link, toggle and caption verified by
  screenshot.
- Rendered with `prefers-reduced-motion: reduce` — static frame, no errors.
- `node --check hero3d.js` clean.

**Not** verified: real touch-drag on a phone, Safari, and the underlying WebGL
performance on low-end hardware. Those need a device pass.

## Known limitations

- No click-to-focus on labels yet (the cyber-castle has "show in the castle");
  say the word and it's a small addition — labels can drive camera easing to an
  anchor.
- Labels clip at the panel edge when you orbit far to one side. That is
  deliberate (they belong to the scene) but can be changed to fade earlier.
- The scene is a metaphor, not a data visualisation: the numbers in the HUD are
  neutral on purpose. If you want it to display real queue counts, that is a
  text binding, not a geometry change.

---

## Deploying

Same pipeline as the current site — `wrangler pages deploy <dir>` against the
`lifescan-site` project, or a push to the connected branch. Three new static
files plus a `vendor/` folder; no build step, no functions needed.
