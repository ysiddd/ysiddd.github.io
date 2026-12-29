import { PROJECTS, ABOUT_DATA, CONTACT_DATA, CONSTELLATION_GRAPH, QUICK_ROUTES } from "./src/portfolio-data.js?v=20261229b";
import { SoundEngine } from "./src/sound-engine.js?v=20261229b";
import { AmbientCosmos } from "./src/ambient-cosmos.js?v=20261229b";
import { HeroScene } from "./src/hero-scene.js?v=20261229b";
import { MonolithScene } from "./src/monolith-scene.js?v=20261229b";
import { SummaryConstellationScene } from "./src/summary-constellation.js?v=20261229b";

// Preserve legacy Crickillion redirect query behavior
const legacyPlayGames = new Set([
  "daily-over",
  "higher-or-lower",
  "career-path",
  "cross-crease",
  "honour-roll",
  "match-xi",
  "stat-chase",
  "false-appeal",
]);
const initialParams = new URLSearchParams(window.location.search);
if (legacyPlayGames.has(initialParams.get("play"))) {
  window.location.replace(`./crickillion/${window.location.search}${window.location.hash}`);
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sound = new SoundEngine();

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
};

const liveStatusEl = document.getElementById("live-status");
const projectMap = new Map(PROJECTS.map((p) => [p.id, p]));

// 0. Independent Whole-Page Interactive Starfield + Grain Background
const cosmosCanvas = document.getElementById("ambient-cosmos");
if (cosmosCanvas) {
  new AmbientCosmos({ canvas: cosmosCanvas, reducedMotion });
}

// Smooth top scroll progress hairline + scroll cue
const scrollProgressEl = document.getElementById("scroll-progress");
const syncScrollState = () => {
  const y = window.scrollY || 0;
  document.body.classList.toggle("is-scrolled", y > 36);
  if (scrollProgressEl) {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.max(0, Math.min(1, y / max));
    scrollProgressEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }
};
window.addEventListener("scroll", syncScrollState, { passive: true });
window.addEventListener("resize", syncScrollState, { passive: true });
syncScrollState();

// Gentle scroll reveals
const revealEls = [...document.querySelectorAll(".reveal-el")];
if (reducedMotion) {
  revealEls.forEach((node) => node.classList.add("is-revealed"));
} else if (revealEls.length) {
  const revObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          revObs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.02, rootMargin: "120px 0px 80px 0px" },
  );
  revealEls.forEach((node) => revObs.observe(node));
}

// Sound toggle (off by default)
const soundToggleBtn = document.getElementById("sound-toggle");
function syncSoundUi() {
  const on = sound.isEnabled();
  soundToggleBtn?.setAttribute("aria-pressed", String(on));
  const label = soundToggleBtn?.querySelector(".sound-label");
  if (label) label.textContent = on ? "sound:on" : "sound";
}
soundToggleBtn?.addEventListener("click", () => {
  sound.toggle();
  syncSoundUi();
});
syncSoundUi();

// Copy utility
function resolveShareUrl(target) {
  if (/^https?:\/\//i.test(target)) return target;
  return new URL(target.replace(/^\//, "./"), window.location.href).href;
}

async function copyText(button, rawTarget, resetLabel = "copy") {
  const val = rawTarget.includes("@") || rawTarget.startsWith("+") ? rawTarget : resolveShareUrl(rawTarget);
  try {
    await navigator.clipboard.writeText(val);
  } catch {
    const t = document.createElement("textarea");
    t.value = val;
    t.setAttribute("readonly", "");
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }
  sound.playTick();
  button.classList.add("is-copied");
  button.textContent = "copied";
  if (liveStatusEl) liveStatusEl.textContent = `Copied ${val}`;
  window.clearTimeout(button._copyTimer);
  button._copyTimer = window.setTimeout(() => {
    button.classList.remove("is-copied");
    button.textContent = resetLabel;
  }, 1700);
}

// 1. ACT I: Interactive Morphing 3D Neural/Tensor Sculpture
const heroCanvas = document.getElementById("hero-canvas");
const heroMorphBtn = document.getElementById("hero-morph");
const heroMorphLabel = document.getElementById("hero-morph-label");

const MORPH_SHORT_NAMES = ["wave", "shell", "helix", "saddle", "ripple", "vortex", "lattice"];

const heroScene = heroCanvas
  ? new HeroScene({
      canvas: heroCanvas,
      reducedMotion,
      onPulse: () => sound.playSpark(),
      onModeChange: (idx) => {
        sound.playSpark();
        if (heroMorphLabel) {
          heroMorphLabel.textContent = `shape: ${MORPH_SHORT_NAMES[idx] || "wave"}`;
        }
      },
    })
  : null;

heroMorphBtn?.addEventListener("click", () => {
  heroScene?.cycleMode();
});

// Subtle code-telemetry scramble on hero hover
const telemetryEl = document.getElementById("telemetry-text");
const GLYPHS = "abcdefghijklmnopqrstuvwxyz0123456789_./";
if (telemetryEl && !reducedMotion) {
  const target = telemetryEl.textContent;
  telemetryEl.addEventListener("pointerenter", () => {
    let frame = 0;
    const id = window.setInterval(() => {
      frame++;
      const locked = Math.floor((frame / 14) * target.length);
      telemetryEl.textContent = [...target]
        .map((c, i) => (i < locked || c === " " ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
        .join("");
      if (frame >= 14) {
        telemetryEl.textContent = target;
        window.clearInterval(id);
      }
    }, 24);
  });
}

// 2. ACT II: 3D Monolith Showcase
const showcaseCanvas = document.getElementById("showcase-canvas");
const monolithTabsEl = document.getElementById("monolith-tabs");
const inspectLabelEl = document.getElementById("inspect-label");
const inspectBtn = document.getElementById("monolith-inspect");
const monolithPrevBtn = document.getElementById("monolith-prev");
const monolithNextBtn = document.getElementById("monolith-next");

let activeProjectIndex = 0;
const monolithTabButtons = [];

function syncMonolithTabs(idx) {
  activeProjectIndex = idx;
  const p = PROJECTS[idx];
  monolithTabButtons.forEach((btn, i) => {
    const active = i === idx;
    btn.setAttribute("aria-selected", String(active));
    if (active) {
      btn.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", inline: "center", block: "nearest" });
    }
  });
  if (inspectLabelEl && p) {
    inspectLabelEl.textContent = `inspect ${p.codeTag}`;
  }
}

if (monolithTabsEl) {
  PROJECTS.forEach((project, idx) => {
    const btn = el("button", "monolith-tab", `${project.index} ${project.codeTag}`);
    btn.type = "button";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(idx === 0));
    btn.addEventListener("click", () => {
      sound.playSelect(idx);
      monolithScene?.setIndex(idx);
    });
    monolithTabsEl.append(btn);
    monolithTabButtons.push(btn);
  });
}

const monolithScene = showcaseCanvas
  ? new MonolithScene({
      canvas: showcaseCanvas,
      projects: PROJECTS,
      reducedMotion,
      onChangeIndex: (idx) => syncMonolithTabs(idx),
      onHoverProject: (idx) => sound.playHover(idx),
      onOpenProject: (id) => openProjectModal(id),
    })
  : null;

monolithPrevBtn?.addEventListener("click", () => {
  sound.playTick();
  monolithScene?.step(-1);
});
monolithNextBtn?.addEventListener("click", () => {
  sound.playTick();
  monolithScene?.step(1);
});
inspectBtn?.addEventListener("click", () => {
  const p = PROJECTS[activeProjectIndex];
  if (p) openProjectModal(p.id);
});
syncMonolithTabs(0);

// 3. Project Click-to-Reveal Modal (non-Top-Layer fixed overlay so custom cursor renders on top)
const projectModalBackdrop = document.getElementById("project-modal-backdrop");
const projectModal = document.getElementById("project-modal");
const launcherBackdrop = document.getElementById("route-launcher-backdrop");
let projectModalCloseTimer = 0;
let launcherCloseTimer = 0;
let lastProjectTriggerEl = null;
let lastLauncherTriggerEl = null;

function isBackdropOpen(backdropEl) {
  return Boolean(backdropEl && !backdropEl.hidden && backdropEl.classList.contains("is-open"));
}

function syncBodyModalLock() {
  const locked = isBackdropOpen(projectModalBackdrop) || isBackdropOpen(launcherBackdrop);
  document.body.style.overflow = locked ? "hidden" : "";
}

function buildModalPreview(project) {
  const demos = project.demos || [];
  if (!demos.length) return null;

  const stage = el("div", "preview-stage");
  const tabs = el("div", "preview-tabs");
  tabs.setAttribute("role", "tablist");
  const body = el("div");

  function renderDemo(index) {
    const item = demos[index];
    [...tabs.children].forEach((b, i) => b.setAttribute("aria-selected", String(i === index)));
    body.replaceChildren();

    if (project.previewType === "devora") {
      const wrap = el("div", "preview-media-wrap preview-media-wrap--compact");
      const img = el("img", "preview-media-img");
      img.src = project.image;
      img.alt = "Devora Python observatory";
      wrap.append(img);

      const w = el("div", "preview-widget");
      const pre = el("pre", "code-snippet");
      pre.textContent = item.code;
      w.append(pre);

      const cap = el("div", "preview-caption-bar");
      const left = el("span");
      left.append(el("strong", "", item.title), document.createTextNode(` — ${item.note}`));
      const a = el("a", "preview-mini-link", "try in devora ↗");
      a.href = "./devora/practice/";
      cap.append(left, a);
      body.append(wrap, w, cap);
    } else if (project.previewType === "crickillion" || project.previewType === "campus") {
      if (item.img) {
        const wrap = el("div", "preview-media-wrap");
        const img = el("img", "preview-media-img");
        img.src = item.img;
        img.alt = `${project.name} — ${item.label}`;
        wrap.append(img);
        body.append(wrap);
      } else {
        const stageBox = el("div", "preview-arcade-stage");
        stageBox.append(el("span", "preview-arcade-glyph", item.glyph || "IPL"));
        body.append(stageBox);
      }

      const cap = el("div", "preview-caption-bar");
      const left = el("span");
      left.append(el("strong", "", item.title || item.label), document.createTextNode(` · ${item.note}`));
      const a = el("a", "preview-mini-link", "play game ↗");
      a.href = item.href;
      if (project.previewType === "campus") a.textContent = "launch view ↗";
      cap.append(left, a);
      body.append(cap);
    } else if (project.previewType === "foundry") {
      const wrap = el("div", "preview-media-wrap preview-media-wrap--compact");
      const img = el("img", "preview-media-img preview-media-img--contain");
      img.src = project.image;
      img.alt = "Foundry classroom lost and found workspace";
      wrap.append(img);

      const w = el("div", "preview-widget");
      w.append(el("p", "pm-summary", item.note));
      const cap = el("div", "preview-caption-bar");
      cap.style.padding = "0";
      cap.style.borderTop = "0";
      const a = el("a", "preview-mini-link", "try sample class ↗");
      a.href = project.primaryHref;
      cap.append(el("strong", "", item.title), a);
      w.append(cap);
      body.append(wrap, w);
    } else if (project.previewType === "farecheck") {
      const w = el("div", "preview-widget");
      const row = el("div", "fare-meter-row");
      row.append(el("span", "", item.route), el("span", "fare-price", item.estimate));
      const line = el("div", "fare-route-line");
      const fill = el("div", "fare-route-fill");
      fill.style.width = `${56 + index * 18}%`;
      line.append(fill);
      const cap = el("div", "preview-caption-bar");
      cap.style.padding = "0";
      cap.style.borderTop = "0";
      const a = el("a", "preview-mini-link", "estimate live ↗");
      a.href = project.primaryHref;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      cap.append(el("span", "", `${item.distance} · ${item.surge}`), a);
      w.append(row, line, cap);
      body.append(w);
    } else if (project.previewType === "repomentor") {
      const w = el("div", "preview-widget");
      const row = el("div", "fare-meter-row");
      row.append(el("strong", "", item.label), el("span", "skill-chip", `${item.role} → ${item.edges}`));
      const note = el("p", "pm-summary", item.note);
      const a = el("a", "preview-mini-link", "open 3D constellation ↗");
      a.href = "./repomentor/#/explore/demo";
      w.append(row, note, a);
      body.append(w);
    } else if (project.previewType === "briefready") {
      const w = el("div", "preview-widget");
      w.append(el("blockquote", "evidence-quote", item.quote), el("p", "evidence-finding", `→ ${item.finding}`));
      body.append(w);
    }
  }

  demos.forEach((d, idx) => {
    const t = el("button", "preview-tab", d.label);
    t.type = "button";
    t.setAttribute("role", "tab");
    t.addEventListener("click", () => {
      sound.playTick();
      renderDemo(idx);
    });
    tabs.append(t);
  });

  renderDemo(0);
  stage.append(tabs, body);
  return stage;
}

function closeProjectModal() {
  if (!projectModalBackdrop || !isBackdropOpen(projectModalBackdrop)) return;
  window.clearTimeout(projectModalCloseTimer);
  projectModalBackdrop.classList.remove("is-open");
  syncBodyModalLock();
  const finish = () => {
    if (!projectModalBackdrop.classList.contains("is-open")) {
      projectModalBackdrop.hidden = true;
      lastProjectTriggerEl?.focus?.();
      lastProjectTriggerEl = null;
    }
  };
  if (reducedMotion) finish();
  else projectModalCloseTimer = window.setTimeout(finish, 220);
}

function openProjectModal(projectId) {
  const project = projectMap.get(projectId);
  if (!project || !projectModal || !projectModalBackdrop) return;

  lastProjectTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  window.clearTimeout(projectModalCloseTimer);

  const idx = PROJECTS.findIndex((p) => p.id === projectId);
  if (idx >= 0) monolithScene?.setIndex(idx);

  sound.playSelect(idx);
  projectModal.replaceChildren();

  const head = el("div", "pm-head");
  head.append(el("span", "pm-meta", `// ${project.index} · ${project.codeTag} · ${project.status}`));
  const closeBtn = el("button", "launcher-close", "esc");
  closeBtn.type = "button";
  closeBtn.addEventListener("click", closeProjectModal);
  head.append(closeBtn);

  const body = el("div", "pm-body");
  const title = el("h2", "pm-title", `${project.name} — ${project.subtitle}`);
  title.id = "pm-title";
  const summary = el("p", "pm-summary", project.summary);
  body.append(title, summary);

  const preview = buildModalPreview(project);
  if (preview) body.append(preview);

  let openTab = null;
  const subtabs = el("div", "room-subtabs");
  const drawer = el("div", "room-drawer-panel");
  drawer.hidden = true;

  const routesBtn = el("button", "room-subtab", `routes (${project.routes.length})`);
  routesBtn.type = "button";
  const stackBtn = el("button", "room-subtab", `stack (${project.stack.length})`);
  stackBtn.type = "button";

  function syncDrawer() {
    routesBtn.setAttribute("aria-expanded", String(openTab === "routes"));
    stackBtn.setAttribute("aria-expanded", String(openTab === "stack"));
    drawer.replaceChildren();
    if (!openTab) {
      drawer.hidden = true;
      return;
    }
    drawer.hidden = false;
    if (openTab === "routes") {
      const list = el("ul", "room-route-list");
      project.routes.forEach((r) => {
        const li = el("li");
        const a = el("a", "room-route-link");
        a.href = r.href;
        if (r.external) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        const left = el("span");
        left.append(el("span", "room-route-title", r.label), el("span", "room-route-path", r.path));
        a.append(left, el("span", "", "↗"));
        li.append(a);
        list.append(li);
      });
      drawer.append(list);
    } else {
      const chips = el("div", "skill-chips");
      chips.style.marginTop = "0";
      chips.style.padding = "0.35rem";
      project.stack.forEach((s) => chips.append(el("span", "skill-chip", s)));
      drawer.append(chips);
    }
  }

  routesBtn.addEventListener("click", () => {
    sound.playTick();
    openTab = openTab === "routes" ? null : "routes";
    syncDrawer();
  });
  stackBtn.addEventListener("click", () => {
    sound.playTick();
    openTab = openTab === "stack" ? null : "stack";
    syncDrawer();
  });
  subtabs.append(routesBtn, stackBtn);
  syncDrawer();
  body.append(subtabs, drawer);

  const foot = el("div", "pm-foot");
  const openBtn = el("a", "btn-primary", `${project.primaryLabel} ↗`);
  openBtn.href = project.primaryHref;
  if (project.external) {
    openBtn.target = "_blank";
    openBtn.rel = "noopener noreferrer";
  }
  foot.append(openBtn);

  if (project.repoHref) {
    const repoBtn = el("a", "btn-ghost", "source ↗");
    repoBtn.href = project.repoHref;
    repoBtn.target = "_blank";
    repoBtn.rel = "noopener noreferrer";
    foot.append(repoBtn);
  }

  const copyBtn = el("button", "btn-ghost", "copy url");
  copyBtn.type = "button";
  copyBtn.addEventListener("click", () => copyText(copyBtn, project.sharePath, "copy url"));
  foot.append(copyBtn);

  projectModal.append(head, body, foot);
  projectModalBackdrop.hidden = false;
  void projectModalBackdrop.offsetWidth;
  projectModalBackdrop.classList.add("is-open");
  syncBodyModalLock();
  projectModal.focus({ preventScroll: true });
}

projectModalBackdrop?.addEventListener("click", (e) => {
  if (e.target === projectModalBackdrop) closeProjectModal();
});

// 4. ACT III: Interactive Constellation Universe (4 Independent Branches on Unified Cosmos)
const cStage = document.getElementById("constellation-stage");
const cCanvas = document.getElementById("constellation-canvas");
const cLabels = document.getElementById("constellation-labels");
const cTooltip = document.getElementById("constellation-tooltip");
const cInspector = document.getElementById("constellation-inspector");
const cNav = document.getElementById("constellation-nav");
const cNavList = document.getElementById("c-nav-list");
const cNavClose = document.getElementById("c-nav-close");
const cListBtn = document.getElementById("c-list-btn");
const cAutoRotateBtn = document.getElementById("c-autorotate");
const cResetBtn = document.getElementById("c-reset");
const cZoomInBtn = document.getElementById("c-zoom-in");
const cZoomOutBtn = document.getElementById("c-zoom-out");
const cReplayBtn = document.getElementById("c-replay");
const cSearchInput = document.getElementById("c-search");
const cFilterBtns = [...document.querySelectorAll("[data-c-filter]")];
const cNodeCountEl = document.getElementById("c-node-count");
const cEdgeCountEl = document.getElementById("c-edge-count");
const cMetaSubEl = document.getElementById("c-meta-sub");

const cNodeMap = new Map(CONSTELLATION_GRAPH.nodes.map((n) => [n.id, n]));
let constellationScene = null;
let cCurrentFilter = "all";

function nodeVisibleInFilter(n) {
  if (cCurrentFilter === "hubs") return ["repository", "module"].includes(n.type);
  if (cCurrentFilter === "builds") return n.type === "repository" || n.branch === "builds";
  if (cCurrentFilter === "interests") return n.type === "repository" || n.branch === "interests";
  if (cCurrentFilter === "sports") return n.type === "repository" || n.branch === "sports";
  return true;
}

function renderNavigator(query = "") {
  if (!cNavList) return;
  const q = query.trim().toLowerCase();
  cNavList.replaceChildren();
  const list = CONSTELLATION_GRAPH.nodes.filter((n) => {
    if (!nodeVisibleInFilter(n)) return false;
    if (!q) return true;
    return `${n.label} ${n.path} ${n.technology || ""}`.toLowerCase().includes(q);
  });
  list.forEach((n) => {
    const item = el("button", "c-nav-item");
    item.type = "button";
    item.setAttribute("aria-current", String(constellationScene?.selectedId === n.id));
    item.append(el("span", "", n.label), el("small", "", n.branch === "core" ? "root" : n.branch));
    item.addEventListener("click", () => {
      sound.playSelect(n.id.length);
      constellationScene?.selectNode(n.id);
      if (window.innerWidth <= 860 && cNav) {
        cNav.hidden = true;
        cListBtn?.setAttribute("aria-expanded", "false");
      }
    });
    cNavList.append(item);
  });
}

function renderConstellationInspector(nodeId) {
  if (!cInspector) return;
  cStage?.classList.toggle("has-selection", Boolean(nodeId));
  renderNavigator(cSearchInput?.value || "");

  if (!nodeId) {
    cInspector.hidden = true;
    cInspector.replaceChildren();
    return;
  }

  const node = cNodeMap.get(nodeId);
  if (!node) return;
  cInspector.replaceChildren();

  const top = el("div", "ci-top");
  top.append(el("span", "", node.branch === "core" ? "CORE NODE" : `BRANCH // ${node.branch.toUpperCase()}`));
  const closeBtn = el("button", "c-close-btn", "×");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Close inspector");
  closeBtn.addEventListener("click", () => {
    sound.playReturn();
    constellationScene?.selectNode(null);
  });
  top.append(closeBtn);

  const title = el("h3", "ci-title", node.label);
  const path = el("p", "ci-path", node.path);
  const divider = el("div", "ci-divider");
  const overLabel = el("p", "ci-eyebrow", "OVERVIEW");
  const sum = el("p", "ci-summary", node.summary);

  const tags = el("div", "ci-tags");
  if (node.technology) tags.append(el("span", "", node.technology));
  tags.append(el("span", "", node.type === "repository" ? "root" : node.type === "module" ? "hub" : "node"));

  const actions = el("div", "ci-actions");
  if (node.actionType === "project") {
    const btn = el("button", "btn-primary", `${node.actionLabel} ↗`);
    btn.type = "button";
    btn.style.width = "100%";
    btn.addEventListener("click", () => openProjectModal(node.actionTarget));
    actions.append(btn);
  } else if (node.actionType === "scroll") {
    const a = el("a", "btn-primary", `${node.actionLabel} ↑`);
    a.href = node.actionTarget;
    a.style.width = "100%";
    actions.append(a);
  } else if (node.actionType === "href") {
    const a = el("a", "btn-primary", `${node.actionLabel} ↗`);
    a.href = node.actionTarget;
    a.style.width = "100%";
    if (node.external) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    actions.append(a);
  }

  const conns = CONSTELLATION_GRAPH.edges.filter(([s, t]) => s === node.id || t === node.id);
  const connHead = el("div", "ci-conn-head");
  connHead.append(el("span", "", "BRANCHES"), el("span", "", String(conns.length).padStart(2, "0")));

  const connList = el("div", "ci-conn-list");
  conns.forEach(([s, t]) => {
    const isSource = s === node.id;
    const other = cNodeMap.get(isSource ? t : s);
    if (!other) return;
    const relation = isSource ? "Contains" : "Originates from";

    const row = el("button", "ci-conn-row");
    row.type = "button";
    const info = el("span");
    info.append(el("small", "", relation), el("strong", "", other.label));
    row.append(info, el("span", "ci-conn-type", other.branch === "core" ? "root" : other.branch));
    row.addEventListener("click", () => {
      sound.playTick();
      constellationScene?.selectNode(other.id);
    });
    connList.append(row);
  });

  cInspector.append(top, title, path, divider, overLabel, sum, tags, actions, connHead, connList);
  cInspector.hidden = false;
}

if (cCanvas && cLabels) {
  constellationScene = new SummaryConstellationScene({
    canvas: cCanvas,
    labelsContainer: cLabels,
    tooltipEl: cTooltip,
    graph: CONSTELLATION_GRAPH,
    reducedMotion,
    onHoverNode: (id) => {
      if (id) sound.playHover(id.length);
    },
    onSelectNode: (id) => {
      if (id) sound.playSelect(id.length);
      renderConstellationInspector(id);
    },
  });
  renderNavigator("");
}

function updateConstellationStats(stats) {
  if (!stats || !cNodeCountEl || !cEdgeCountEl || !cMetaSubEl) return;
  const shownNodes = stats.hasQuery ? stats.matchCount : stats.nodesCount;
  cNodeCountEl.textContent = String(shownNodes).padStart(2, "0");
  cEdgeCountEl.textContent = String(stats.edgesCount).padStart(2, "0");
  const labelMap = {
    all: "ALL NODES",
    hubs: "4 BRANCH HUBS",
    builds: "BUILDS BRANCH",
    interests: "INTERESTS BRANCH",
    sports: "SPORTS BRANCH",
  };
  if (stats.hasQuery) {
    cMetaSubEl.innerHTML = `${labelMap[cCurrentFilter] || "FILTERED"} <span>/</span> ${stats.matchCount} ${stats.matchCount === 1 ? "MATCH" : "MATCHES"}`;
  } else {
    cMetaSubEl.innerHTML = `${labelMap[cCurrentFilter] || "FILTERED"} <span>/</span> ${stats.edgesCount} LINKS`;
  }
}

cFilterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    sound.playTick();
    cCurrentFilter = btn.dataset.cFilter || "all";
    cFilterBtns.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
    const stats = constellationScene?.setFilter({ mode: cCurrentFilter, query: cSearchInput?.value || "" });
    updateConstellationStats(stats);
    renderNavigator(cSearchInput?.value || "");
  });
});

cSearchInput?.addEventListener("input", (e) => {
  const q = e.target.value;
  const stats = constellationScene?.setFilter({ mode: cCurrentFilter, query: q });
  updateConstellationStats(stats);
  renderNavigator(q);
});

let cAuto = true;
cAutoRotateBtn?.addEventListener("click", () => {
  cAuto = !cAuto;
  cAutoRotateBtn.setAttribute("aria-pressed", String(cAuto));
  constellationScene?.setAutoRotate(cAuto);
});
cZoomInBtn?.addEventListener("click", () => {
  sound.playTick();
  constellationScene?.zoomIn();
});
cZoomOutBtn?.addEventListener("click", () => {
  sound.playTick();
  constellationScene?.zoomOut();
});
cReplayBtn?.addEventListener("click", () => {
  sound.playSpark();
  constellationScene?.replayFormation();
});
cResetBtn?.addEventListener("click", () => {
  sound.playReturn();
  constellationScene?.resetCamera();
});
cListBtn?.addEventListener("click", () => {
  if (!cNav) return;
  sound.playTick();
  const opening = cNav.hidden;
  cNav.hidden = !opening;
  cListBtn.setAttribute("aria-expanded", String(opening));
});
cNavClose?.addEventListener("click", () => {
  if (!cNav) return;
  cNav.hidden = true;
  cListBtn?.setAttribute("aria-expanded", "false");
});

// 5. ACT IV: Short Interactive One-Line Bio Above Connect
const aboutLineEl = document.getElementById("about-strip-line");
const aboutPillsEl = document.getElementById("about-strip-pills");
let activeBioId = null;

function renderBioStrip(snippetId = null) {
  activeBioId = snippetId;
  const active = ABOUT_DATA.snippets.find((s) => s.id === snippetId);
  if (aboutLineEl) {
    aboutLineEl.classList.remove("is-swapping");
    void aboutLineEl.offsetWidth;
    aboutLineEl.textContent = active ? active.line : ABOUT_DATA.defaultLine;
    aboutLineEl.classList.add("is-swapping");
  }
  if (aboutPillsEl) {
    [...aboutPillsEl.children].forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.bioId === snippetId));
    });
  }
}

if (aboutPillsEl) {
  ABOUT_DATA.snippets.forEach((item, idx) => {
    const btn = el("button", "strip-pill", item.label);
    btn.type = "button";
    btn.dataset.bioId = item.id;
    btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", () => {
      sound.playSelect(idx);
      renderBioStrip(activeBioId === item.id ? null : item.id);
    });
    aboutPillsEl.append(btn);
  });
  renderBioStrip(null);
}

// 6. ACT V: Contact Actions
document.getElementById("copy-email")?.addEventListener("click", (e) => {
  copyText(e.currentTarget, CONTACT_DATA.email, "copy");
});

const phoneDisplayEl = document.getElementById("phone-display");
const phoneActionsEl = document.getElementById("phone-actions");
const revealPhoneBtn = document.getElementById("reveal-phone");

revealPhoneBtn?.addEventListener("click", () => {
  if (!phoneDisplayEl || !phoneActionsEl) return;
  phoneDisplayEl.textContent = CONTACT_DATA.phoneFormatted;
  phoneActionsEl.replaceChildren();
  const callLink = el("a", "mini-pill", "call ↗");
  callLink.href = `tel:${CONTACT_DATA.phoneRaw}`;
  const copyPhoneBtn = el("button", "mini-pill", "copy");
  copyPhoneBtn.type = "button";
  copyPhoneBtn.addEventListener("click", () => copyText(copyPhoneBtn, CONTACT_DATA.phoneRaw, "copy"));
  phoneActionsEl.append(callLink, copyPhoneBtn);
  copyText(copyPhoneBtn, CONTACT_DATA.phoneRaw, "copy");
});

const socialsEl = document.getElementById("contact-socials");
if (socialsEl) {
  CONTACT_DATA.socials.forEach((s) => {
    const a = el("a", "social-link-row");
    a.href = s.href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.append(el("strong", "", `${s.label} ↗`), el("span", "", s.handle));
    socialsEl.append(a);
  });
}

// 7. Desktop Custom Circular Dot Reticle (hides native OS pointer completely)
(function initCustomCursor() {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const layer = document.getElementById("cursor-layer");
  const trail = document.getElementById("cursor-trail");
  const reticle = document.getElementById("cursor-reticle");
  if (!fine || !layer || !trail || !reticle) return;

  let dot = document.getElementById("cursor-dot");
  if (!dot) {
    dot = document.createElement("div");
    dot.id = "cursor-dot";
    dot.className = "cursor-dot";
    layer.append(dot);
  }

  document.documentElement.classList.add("has-custom-cursor");
  layer.classList.add("is-active");
  const ctx = trail.getContext("2d");
  let w = window.innerWidth;
  let h = window.innerHeight;
  const particles = [];

  let targetX = -100;
  let targetY = -100;
  let ringX = -100;
  let ringY = -100;
  let cursorVisible = false;
  let lastFrame = performance.now();

  const resizeTrail = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    trail.width = Math.round(w * dpr);
    trail.height = Math.round(h * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeTrail();
  window.addEventListener("resize", resizeTrail);

  const syncReticleMode = (target) => {
    const interactive = target?.closest?.(
      "a, button, input, textarea, select, [role='tab'], [role='option'], .star-label, .c-node-action"
    );
    const c3d = document.body.dataset.cursor3d || "";
    const isMag = Boolean(interactive) || c3d === "pointer";
    const isGrab =
      !isMag &&
      (c3d === "grab" ||
        c3d === "grabbing" ||
        Boolean(target?.closest?.("canvas.showcase-canvas, canvas.constellation-canvas, canvas.hero-canvas")));
    reticle.classList.toggle("is-magnetic", isMag);
    reticle.classList.toggle("is-grab", isGrab);
    dot.classList.toggle("is-magnetic", isMag);
  };

  const updateCardGlow = (target, cx, cy) => {
    const card = target?.closest?.(".project-modal, .launcher-dialog, .contact-card, .about-strip-inner");
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--gx", `${Math.round(cx - rect.left)}px`);
    card.style.setProperty("--gy", `${Math.round(cy - rect.top)}px`);
  };

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch" || e.pointerType === "pen") return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!cursorVisible) {
        ringX = targetX;
        ringY = targetY;
        cursorVisible = true;
      }

      dot.classList.add("is-visible");
      reticle.classList.add("is-visible");
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;

      syncReticleMode(e.target);
      updateCardGlow(e.target, e.clientX, e.clientY);

      if (!reducedMotion) {
        particles.push({
          x: e.clientX,
          y: e.clientY,
          vx: (Math.random() - 0.5) * 0.52,
          vy: (Math.random() - 0.5) * 0.52,
          life: 1,
          size: 1.15 + Math.random() * 1.25,
        });
        if (particles.length > 22) particles.shift();
      }
    },
    { passive: true }
  );

  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.pointerType === "pen") return;
    dot.classList.add("is-pressed");
    reticle.classList.add("is-pressed");
  });

  window.addEventListener("pointerup", () => {
    dot.classList.remove("is-pressed");
    reticle.classList.remove("is-pressed");
  });

  document.documentElement.addEventListener("mouseleave", (e) => {
    if (!e.relatedTarget) {
      cursorVisible = false;
      dot.classList.remove("is-visible");
      reticle.classList.remove("is-visible");
    }
  });

  function loop(now = performance.now()) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    if (cursorVisible) {
      if (reducedMotion) {
        ringX = targetX;
        ringY = targetY;
      } else {
        const follow = 1 - Math.exp(-18 * dt);
        ringX += (targetX - ringX) * follow;
        ringY += (targetY - ringY) * follow;
      }
      reticle.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%)`;
    }

    if (!ctx || reducedMotion || document.hidden) return;
    ctx.clearRect(0, 0, w, h);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.055;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life * 0.42;
      ctx.fillStyle = "#b49cff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  loop();
})();

// 8. Quick Route Launcher (/, Cmd/Ctrl+K)
const dialog = document.getElementById("route-launcher");
const searchInput = document.getElementById("launcher-input");
const resultsList = document.getElementById("launcher-results");
const emptyState = document.getElementById("launcher-empty");
const closeBtn = document.getElementById("launcher-close");
const openers = [document.getElementById("open-launcher"), document.getElementById("hero-jump")].filter(Boolean);

let activeOptionIdx = 0;
let filteredRoutes = [...QUICK_ROUTES];

function renderLauncher(query = "") {
  if (!resultsList) return;
  const q = query.trim().toLowerCase();
  filteredRoutes = q
    ? QUICK_ROUTES.filter((r) => `${r.name} ${r.desc} ${r.path} ${r.keywords}`.toLowerCase().includes(q))
    : [...QUICK_ROUTES];

  resultsList.replaceChildren();
  emptyState.hidden = filteredRoutes.length > 0;

  filteredRoutes.forEach((r, idx) => {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.className = "launcher-option";
    link.setAttribute("role", "option");
    link.setAttribute("aria-selected", String(idx === activeOptionIdx));
    link.href = r.scrollTarget || r.href;
    if (r.external) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }

    const left = document.createElement("span");
    left.append(el("span", "launcher-option-name", r.name), el("span", "launcher-option-desc", r.desc));
    link.append(left, el("span", "launcher-option-path", r.path));

    if (r.scrollTarget) {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        closeLauncher();
        document.querySelector(r.scrollTarget)?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
      });
    } else {
      link.addEventListener("click", () => closeLauncher());
    }

    li.append(link);
    resultsList.append(li);
  });
}

function syncLauncherSelection() {
  [...resultsList.querySelectorAll(".launcher-option")].forEach((opt, i) => {
    const sel = i === activeOptionIdx;
    opt.setAttribute("aria-selected", String(sel));
    if (sel) opt.scrollIntoView({ block: "nearest" });
  });
}

let suppressNextSlash = false;

function openLauncher(fromSlashKey = false) {
  if (!dialog || !launcherBackdrop) return;
  lastLauncherTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  window.clearTimeout(launcherCloseTimer);
  sound.playTick();
  suppressNextSlash = fromSlashKey;
  activeOptionIdx = 0;
  searchInput.value = "";
  renderLauncher("");
  launcherBackdrop.hidden = false;
  void launcherBackdrop.offsetWidth;
  launcherBackdrop.classList.add("is-open");
  syncBodyModalLock();
  requestAnimationFrame(() => {
    if (suppressNextSlash && searchInput.value === "/") {
      searchInput.value = "";
    }
    searchInput.focus();
  });
}

function closeLauncher() {
  if (!dialog || !launcherBackdrop || !isBackdropOpen(launcherBackdrop)) return;
  window.clearTimeout(launcherCloseTimer);
  suppressNextSlash = false;
  launcherBackdrop.classList.remove("is-open");
  syncBodyModalLock();
  const finish = () => {
    if (!launcherBackdrop.classList.contains("is-open")) {
      launcherBackdrop.hidden = true;
      lastLauncherTriggerEl?.focus?.();
      lastLauncherTriggerEl = null;
    }
  };
  if (reducedMotion) finish();
  else launcherCloseTimer = window.setTimeout(finish, 200);
}

openers.forEach((b) => b.addEventListener("click", () => openLauncher(false)));
closeBtn?.addEventListener("click", closeLauncher);
launcherBackdrop?.addEventListener("click", (e) => {
  if (e.target === launcherBackdrop) closeLauncher();
});
searchInput?.addEventListener("input", (e) => {
  if (suppressNextSlash) {
    suppressNextSlash = false;
    if (e.target.value === "/") {
      e.target.value = "";
    }
  }
  activeOptionIdx = 0;
  renderLauncher(e.target.value);
});
searchInput?.addEventListener("keydown", (e) => {
  if (e.key !== "/") suppressNextSlash = false;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (filteredRoutes.length) {
      activeOptionIdx = (activeOptionIdx + 1) % filteredRoutes.length;
      syncLauncherSelection();
    }
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (filteredRoutes.length) {
      activeOptionIdx = (activeOptionIdx - 1 + filteredRoutes.length) % filteredRoutes.length;
      syncLauncherSelection();
    }
  } else if (e.key === "Enter") {
    const target = filteredRoutes[activeOptionIdx];
    if (!target) return;
    e.preventDefault();
    if (target.scrollTarget) {
      closeLauncher();
      document.querySelector(target.scrollTarget)?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    } else if (target.external) {
      window.open(target.href, "_blank", "noopener noreferrer");
      closeLauncher();
    } else {
      window.location.assign(target.href);
    }
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (isBackdropOpen(launcherBackdrop)) {
      e.preventDefault();
      closeLauncher();
      return;
    }
    if (isBackdropOpen(projectModalBackdrop)) {
      e.preventDefault();
      closeProjectModal();
      return;
    }
  }

  const tag = document.activeElement?.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (isBackdropOpen(launcherBackdrop)) closeLauncher();
    else openLauncher(false);
    return;
  }

  if (typing) return;

  if (e.key === "/" && !isBackdropOpen(launcherBackdrop) && !isBackdropOpen(projectModalBackdrop)) {
    e.preventDefault();
    openLauncher(true);
  }
});

// 9. Live Website Visit Counter (Abacus API with per-session deduplication)
function initVisitCounter() {
  const countEls = [...document.querySelectorAll("[data-visit-count]")];
  const footerPill = document.getElementById("footer-visits");
  if (!countEls.length) return;

  const NAMESPACE = "ysidd.xyz";
  const KEY = "visits";
  const SESSION_FLAG = "ysidd_visit_counted_v1";
  const CACHE_KEY = "ysidd_last_visits_v1";
  const isLocalHost =
    window.location.protocol === "file:" ||
    /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(window.location.hostname);

  let currentDisplay = 0;
  let animRaf = 0;

  const formatNum = (n) => Math.max(0, Math.round(n)).toLocaleString("en-US");

  const setText = (text) => {
    countEls.forEach((node) => {
      node.textContent = text;
    });
  };

  const animateTo = (targetValue) => {
    if (!Number.isFinite(targetValue)) return;
    window.cancelAnimationFrame(animRaf);
    const end = Math.max(0, Math.round(targetValue));
    if (reducedMotion || currentDisplay === end) {
      currentDisplay = end;
      setText(formatNum(end));
      return;
    }
    const start = currentDisplay;
    const duration = 620;
    const startedAt = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(start + (end - start) * eased);
      setText(formatNum(val));
      if (t < 1) {
        animRaf = window.requestAnimationFrame(tick);
      } else {
        currentDisplay = end;
        setText(formatNum(end));
      }
    };
    animRaf = window.requestAnimationFrame(tick);
  };

  async function fetchCount(mode) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      const endpoint = mode === "hit" ? "hit" : "get";
      const res = await fetch(`https://abacus.jasoncameron.dev/${endpoint}/${NAMESPACE}/${KEY}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.status === 404 && endpoint === "get") {
        return 0;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (typeof data?.value !== "number") {
        throw new Error("Invalid counter payload");
      }
      return data.value;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function loadVisits(forceReadOnly = false) {
    footerPill?.classList.remove("is-offline");
    let shouldHit = false;
    if (!forceReadOnly && !isLocalHost) {
      try {
        shouldHit = !window.sessionStorage.getItem(SESSION_FLAG);
      } catch {
        shouldHit = true;
      }
    }

    try {
      const value = await fetchCount(shouldHit ? "hit" : "get");
      if (shouldHit) {
        try {
          window.sessionStorage.setItem(SESSION_FLAG, "1");
        } catch {
          // ignore storage quota errors
        }
      }
      try {
        window.localStorage.setItem(CACHE_KEY, String(value));
      } catch {
        // ignore storage quota errors
      }
      animateTo(value);
      if (footerPill) {
        footerPill.title = isLocalHost
          ? `Live global visits on ${NAMESPACE}: ${formatNum(value)} (read-only locally; click to refresh)`
          : `Live global visits on ${NAMESPACE}: ${formatNum(value)} (counted once per session; click to refresh)`;
      }
    } catch {
      footerPill?.classList.add("is-offline");
      let cached = null;
      try {
        const raw = window.localStorage.getItem(CACHE_KEY);
        if (raw !== null && Number.isFinite(Number(raw))) {
          cached = Number(raw);
        }
      } catch {
        cached = null;
      }
      if (cached !== null) {
        animateTo(cached);
        if (footerPill) {
          footerPill.title = "Showing last cached visit count (counter service unreachable)";
        }
      } else {
        setText("--");
        if (footerPill) {
          footerPill.title = "Visit counter temporarily unreachable";
        }
      }
    }
  }

  footerPill?.addEventListener("click", () => {
    sound.playTick();
    loadVisits(true).then(() => {
      if (liveStatusEl && Number.isFinite(currentDisplay)) {
        liveStatusEl.textContent = `Website visits: ${formatNum(currentDisplay)}`;
      }
    });
  });

  loadVisits(false);
}

initVisitCounter();
