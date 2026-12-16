# LifeScan — "The Study Journey" (interactive 3D explainer)

A standalone explainer page built on the **same setup as `cyber-castle`** —
full-bleed three.js stage, bloom pipeline, chapter rail, brief panel, lens menu,
console, event log, hotspot labels, deep links and keyboard shortcuts — with the
style and the model changed for LifeScan.

**Style change:** clinical dark instead of the castle's warm parchment. Inter
throughout (no serif), thinner rules, cooler palette, mono reserved for labels
and numbers.
**Model change:** an imaging workflow instead of a fortress — a study volume
rising through a scanner aperture, flagged studies lifting out of the queue, a
radiologist station that never goes dark, an evidence pack, and the decision
record pooling on the floor.

![Preview](preview.png)

---

## Run it

No build step, no server required:

```bash
open index.html                      # or: python3 -m http.server 8080
```

Deploy by copying the folder (7 vendor files, 4 source files, 1 stylesheet).

## Files

| File | What it is |
|---|---|
| `index.html` | the shell: masthead, journey bar, rail, brief, console, log |
| `styles.css` | all styling; palette + type at the top in `:root` |
| `content.js` | **all copy** — 6 chapters, 3 label modes, 6 hotspots, 3 scenarios |
| `scene.js` | three.js scene, models, camera moves, hotspot projection |
| `app.js` | UI wiring: rail, brief, lens menu, console, log, deep links, keys |
| `vendor/` | three.js r128 + bloom composer + OrbitControls (offline) |

## Editing

**Change what the page says** → `content.js` only. Each chapter owns its kicker,
title, thesis, three body paragraphs, a "so what" line, a camera pose
(`cam`/`target`), a hotspot to focus, and an optional journey `step`.

**Change how it looks** → `styles.css` `:root` block:

```css
--bg: #070E12;      /* stage */
--teal: #35C2B0;    /* accent */
--amber: #F2A63B;   /* flagged studies */
--red: #E2564A;     /* critical / auto-file warning */
```

**Change the model** → `scene.js`: `URGENT_SETS` decides which slices are
flagged per scenario; `sliceTexture()`, `docTexture()` and `screenTexture()`
generate every texture procedurally (no image assets to manage).

## What is interactive

- **Rail / 1–6** — six lenses, each moves the camera and swaps the brief.
- **Lens menu / L** — the same six as an overview grid.
- **Reads as: How it works / What goes wrong / What it's worth** — relabels every
  hotspot on the model. The same geometry, three readings.
- **Queue console** — Routine day / Surge / Critical finding change how many
  studies are flagged and how fast the reviewing sweep runs.
- **Human sign-off toggle** — turn it off and the console screens go red, the
  radiologist dims, and the log records that this is the configuration the
  product refuses to ship. (It is a demonstration, not a setting.)
- **Hotspots** — click to focus a layer; everything else dims.
- **Drag / scroll** — orbit and zoom. **H** hides the chrome. **Esc** clears focus.

## Deep links

```
?lens=read          chapter by id: gap | queue | read | evidence | economics | platform
?mode=risk          label mode: control | risk | value
?layer=flagged      focus a hotspot layer
```

Combinable — `?lens=read&mode=risk` is what `preview.png` shows.

## Deliberate content choices

The copy is written from the LifeScan strategy pages, and it is **qualitative on
purpose**. There are no percentages, no market-size figures and no competitor
counts, because the public site currently carries several uncited stats — better
to ship a page that cannot be falsified in a procurement meeting. If you want a
number on screen, it needs a source first.

Two claims are load-bearing and should be your call, not mine:
1. **"Billed on measured gain"** (§05) — the outcomes-based model. It is in your
   strategy docs but not on the live site.
2. **"A workflow layer, not a diagnostic device"** (§03) — the regulatory
   position. It matches the guardrails in the project hub.

If the positioning question (validation layer vs workflow layer) is still open,
§03 and §04 are the two chapters that would need rewriting.

## Verified

- Rendered at 1600×1000 in headless Chrome — default state and
  `?lens=read&mode=risk` (`preview.png`).
- Chapter navigation, label modes, active states, brief content, journey step
  mapping and deep links all confirmed from the rendered output.
- `node --check` clean on `content.js`, `scene.js`, `app.js`.

**Not verified:** touch interaction on a phone, Safari/WebGL fallback path, and
real frame rate on low-end hardware. The mobile layout is written but has only
been checked at a 500px layout width.

## Known limitations

- Bloom is deliberately mild (0.5 strength) to keep the text panels readable and
  the page light. Raising it makes the volume hotter but muddies the type.
- The radiologist station sits at the edge of the additive volume, so it picks up
  glow depending on orbit angle. The stack fades near the floor for this reason.
- No light theme yet. The palette is one `:root` block away, but the bloom and
  additive materials are tuned for dark — a light version needs a different
  render path, not just new colours.
