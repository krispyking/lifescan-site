/* ============================================================
   LifeScan — "The Study Journey" · content model
   All copy lives here. The scene and the UI read from it, so
   changing a chapter means editing one object, not the engine.
   ============================================================ */
(function (global) {
  "use strict";

  /* ---------------------------------------------------------- chapters
     Six lenses on one model: the same volume of studies, read six ways.
     cam/target are world-space poses; hotspot is the part of the model
     the chapter is about.                                            */
  var CHAPTERS = [
    {
      id: "gap",
      step: null,
      num: "01",
      label: "The gap",
      kicker: "Why this exists",
      title: "The confidence gap",
      thesis: "A hospital can buy an AI tool in a week. Proving it works on their patients takes months they do not have.",
      body: [
        "Every imaging AI arrives with vendor accuracy claims measured somewhere else: a different scanner, a different population, a different reporting culture.",
        "Procurement cannot verify those claims. Radiology cannot ignore them. So the tool either ships on trust — or the deployment stalls in a pilot that never converts.",
        "The missing piece is not another model. It is a way to answer one question in situ: <b>on our patients, with our protocols, does this thing work?</b>"
      ],
      proof: "The question is never \u201cis the model accurate?\u201d — it is \u201cis it accurate here?\u201d",
      cam: [4.2, 4.6, 11.4],
      target: [0, 0.6, 0],
      hotspot: "volume",
      sources: [
        { label: "LifeScan AI (hub)", url: "https://app.notion.com/p/32728547eaa78166ac2efdce8086479f" },
        { label: "Stage 0-8 Tracker: clinical imaging pilot", url: "https://app.notion.com/p/42128547eaa7811289f4c1b9f38984e8" }
      ]
    },
    {
      id: "queue",
      step: 2,
      num: "02",
      label: "The queue",
      kicker: "The daily pressure",
      title: "Work arrives faster than people",
      thesis: "A radiologist reads tens of studies a day in a first-in-first-out queue. The urgent one is not always first.",
      body: [
        "Backlogs are not a staffing story alone — they are an ordering story. FIFO lists treat a routine follow-up and a suspected bleed as the same unit of work.",
        "Prioritisation changes the shape of the day without adding a single radiologist: the scans that matter surface earlier, and the routine reads stay fast and unremarkable.",
        "Nothing about this removes judgement. It changes which case the radiologist sees next."
      ],
      proof: "Same queue. Same people. Different order — and the critical study is read while it still changes the outcome.",
      cam: [3.2, 3.1, 9.2],
      target: [0, 0.9, 0],
      hotspot: "queue",
      sources: [
        { label: "LifeScan AI (hub)", url: "https://app.notion.com/p/32728547eaa78166ac2efdce8086479f" },
        { label: "Project Phases", url: "https://app.notion.com/p/42228547eaa78107a474c644b2e6e557" }
      ]
    },
    {
      id: "read",
      step: 3,
      num: "03",
      label: "The read",
      kicker: "Human in the loop",
      title: "The AI proposes. The radiologist decides",
      thesis: "Every case ends at a person. The tool raises findings, measures them against the study, and keeps its mouth shut about the diagnosis.",
      body: [
        "Assistive means assistive. Findings are surfaced with the evidence behind them and a confidence band, so a radiologist can accept, reject or ignore — with the override recorded.",
        "Every accept and every override is a labelled data point. The system's most valuable output is not a prediction; it is a documented human decision attached to a real case.",
        "This is also the regulatory position: a workflow layer, not a diagnostic device."
      ],
      proof: "Override rate is the honest metric. A tool nobody overrides is either perfect or unused.",
      cam: [1.1, 2.2, 8.4],
      target: [0.55, 0.15, 0.6],
      hotspot: "console",
      sources: [
        { label: "LifeScan AI (hub)", url: "https://app.notion.com/p/32728547eaa78166ac2efdce8086479f" },
        { label: "Stage 0-8 Tracker: clinical imaging pilot", url: "https://app.notion.com/p/42128547eaa7811289f4c1b9f38984e8" }
      ]
    },
    {
      id: "evidence",
      step: 4,
      num: "04",
      label: "The evidence",
      kicker: "Proving it",
      title: "Evidence that survives a committee",
      thesis: "The deliverable is not a dashboard. It is a body of site-specific evidence a procurement committee and a regulator will both accept.",
      body: [
        "Structured reporting, confidence intervals, failure modes and edge cases — measured on the hospital's own studies, before it signs anything.",
        "That package serves three audiences at once: the radiology department asking whether it can be trusted, the committee asking whether it is defensible, and the regulator asking how it is classified.",
        "It is also what makes the deployment repeatable: the second site starts from the first site's evidence, not from zero."
      ],
      proof: "Validation in the customer's environment is the product, not a phase before the product.",
      cam: [5.4, 3.4, 9.8],
      target: [0, 0.4, 0],
      hotspot: "evidence",
      sources: [
        { label: "Stage 0-8 Tracker: clinical imaging pilot", url: "https://app.notion.com/p/42128547eaa7811289f4c1b9f38984e8" },
        { label: "Project Phases", url: "https://app.notion.com/p/42228547eaa78107a474c644b2e6e557" }
      ]
    },
    {
      id: "economics",
      step: 5,
      num: "05",
      label: "The economics",
      kicker: "How it is priced",
      title: "Billed on measured gain",
      thesis: "A percentage of the throughput improvement actually delivered — measured before and after, on the department\u2019s own numbers.",
      body: [
        "A flat licence asks a procurement committee to bet on a benefit they cannot see yet. A share of measured gain asks them to accept a smaller, checkable risk.",
        "The instrument is unglamorous: baseline studies per radiologist per shift, then the same measure after go-live. No baseline, no invoice.",
        "This aligns the incentive honestly — the platform earns in proportion to the capacity it actually creates."
      ],
      proof: "Pricing that only works if the customer gets faster is a different conversation in the room.",
      cam: [3.0, 5.0, 10.6],
      target: [0, 1.2, 0],
      hotspot: "throughput",
      sources: [
        { label: "LSC-091 Outcomes-Based Billing 1-Pager (draft)", url: "https://app.notion.com/p/3c228547eaa781d6b722ec920fa0213b" },
        { label: "LifeScan AI (hub)", url: "https://app.notion.com/p/32728547eaa78166ac2efdce8086479f" }
      ]
    },
    {
      id: "platform",
      step: null,
      num: "06",
      label: "The platform",
      kicker: "What compounds",
      title: "The moat is the record of decisions",
      thesis: "Every study read, every finding accepted, every override made becomes a labelled case nobody else has.",
      body: [
        "Competitors can copy a model. They cannot copy a hospital's accumulated record of what its radiologists decided was true, on its own equipment, over years.",
        "That is why the second site is cheaper than the first, the tenth is cheaper again, and the platform becomes harder to remove as it gets more useful.",
        "Hong Kong first. Then Singapore and Australia — same method, different regulator."
      ],
      proof: "A dataset of decisions appreciates. A licence depreciates.",
      cam: [4.6, 2.4, 10.2],
      target: [0, -0.4, 0],
      hotspot: "datamoat",
      sources: [
        { label: "Brand & Trademark Strategy", url: "https://app.notion.com/p/43528547eaa781869703d1c906bfcf5a" },
        { label: "LifeScan AI (hub)", url: "https://app.notion.com/p/32728547eaa78166ac2efdce8086479f" }
      ]
    }
  ];

  /* ---------------------------------------------------------- lens modes
     Three ways to read the same model — the castle's controls/risks toggle,
     retargeted.                                                            */
  var MODES = {
    control: {
      id: "control",
      label: "How it works",
      title: "How it works",
      short: "The mechanism"
    },
    risk: {
      id: "risk",
      label: "What goes wrong",
      title: "What goes wrong",
      short: "The failure"
    },
    value: {
      id: "value",
      label: "What it is worth",
      title: "What it is worth",
      short: "The return"
    }
  };

  /* ---------------------------------------------------------- hotspots
     Anchors on the model. `layer` scopes focus; `labels` change by mode. */
  var HOTSPOTS = [
    {
      id: "volume",
      name: "Study volume",
      layer: "volume",
      anchor: [-1.62, 1.18, 0.15],
      dir: [-1, 0.3, 0.4],
      labels: {
        control: "Studies in the day",
        risk: "Volume outruns staffing",
        value: "Capacity created, not licences sold"
      }
    },
    {
      id: "queue",
      name: "The queue",
      layer: "queue",
      anchor: [0.1, 1.05, 1.2],
      dir: [0.4, 0.2, 1],
      labels: {
        control: "Ordered by urgency",
        risk: "FIFO hides the critical case",
        value: "Earlier read, earlier treatment"
      }
    },
    {
      id: "flagged",
      name: "Flagged studies",
      layer: "flagged",
      anchor: [1.35, 2.9, 0.2],
      dir: [1, 0.8, 0.3],
      labels: {
        control: "Findings surfaced with evidence",
        risk: "Alert fatigue if unsuppressed",
        value: "The case that changes the outcome"
      }
    },
    {
      id: "console",
      name: "Radiologist station",
      layer: "console",
      anchor: [2.15, 0.15, 2.9],
      dir: [1, 0.1, 1],
      labels: {
        control: "Accept, reject, override — recorded",
        risk: "Automation bias if it looks certain",
        value: "Human authority, and the data it leaves"
      }
    },
    {
      id: "evidence",
      name: "Evidence package",
      layer: "evidence",
      anchor: [-1.6, -1.5, 1.2],
      dir: [-1, -0.3, 0.8],
      labels: {
        control: "Site-specific validation",
        risk: "Vendor claims never tested here",
        value: "Procurement and regulator, one file"
      }
    },
    {
      id: "datamoat",
      name: "Decision record",
      layer: "datamoat",
      anchor: [0.2, -2.2, 1.0],
      dir: [0.2, -1, 0.6],
      labels: {
        control: "Every decision labelled",
        risk: "Knowledge walks out with staff",
        value: "The asset that appreciates"
      }
    }
  ];

  /* ---------------------------------------------------------- scenarios */
  var SCENARIOS = {
    routine: {
      id: "routine",
      label: "Routine day",
      status: "Queue flowing",
      line: "Routine day — 34 studies, 5 flagged, order preserved.",
      flagged: 5,
      sweep: 6.2,
      burst: false
    },
    surge: {
      id: "surge",
      label: "Surge",
      status: "Queue under load",
      line: "Surge — volume up, routine reads deferred, criticals stay on top.",
      flagged: 9,
      sweep: 3.4,
      burst: true
    },
    critical: {
      id: "critical",
      label: "Critical finding",
      status: "Critical flagged",
      line: "Critical finding detected — escalated to the top of the list.",
      flagged: 2,
      sweep: 9.0,
      burst: false
    }
  };

  /* ---------------------------------------------------------- journey bar */
  var JOURNEY = [
    "Referral",
    "Acquisition",
    "AI triage",
    "Radiologist",
    "Report",
    "Follow-up"
  ];

  global.LSC_CONTENT = {
    CHAPTERS: CHAPTERS,
    MODES: MODES,
    HOTSPOTS: HOTSPOTS,
    SCENARIOS: SCENARIOS,
    JOURNEY: JOURNEY
  };
})(window);
