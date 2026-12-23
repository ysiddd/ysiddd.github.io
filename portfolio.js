import { NODES, ABOUT_DATA, CONTACT_DATA, QUICK_ROUTES } from "./src/portfolio-data.js";
import { SoundEngine } from "./src/sound-engine.js";
import { ConstellationScene } from "./src/constellation-scene.js";

// Preserve legacy Crickillion redirect query behavior
const legacyPlayGames = new Set(["daily-over", "higher-or-lower", "career-path"]);
const initialParams = new URLSearchParams(window.location.search);
if (legacyPlayGames.has(initialParams.get("play"))) {
  window.location.replace(`./crickillion/${window.location.search}${window.location.hash}`);
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sound = new SoundEngine();

const canvasEl = document.getElementById("stage-canvas");
const labelsEl = document.getElementById("scene-labels");
const roomEl = document.getElementById("spatial-room");
const brandHomeBtn = document.getElementById("brand-home");
const navAboutBtn = document.getElementById("nav-about");
const navContactBtn = document.getElementById("nav-contact");
const soundToggleBtn = document.getElementById("sound-toggle");
const telemetryTextEl = document.getElementById("telemetry-text");
const liveStatusEl = document.getElementById("live-status");
const dockTrackEl = document.getElementById("dock-track");
const dockPrevBtn = document.getElementById("dock-prev");
const dockNextBtn = document.getElementById("dock-next");

const nodeMap = new Map(NODES.map((n) => [n.id, n]));
const projectNodes = NODES.filter((n) => n.kind === "project");
const cycleOrder = ["hub", ...projectNodes.map((n) => n.id), "about", "contact"];

let activeNodeId = "hub";
let activeDemoIndex = 0;
let activePillarId = ABOUT_DATA.pillars[0].id;
let openDrawerTab = null; // null | "routes" | "stack"
let phoneRevealed = false;
let scene = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function setStagePalette(nodeId) {
  const node = nodeMap.get(nodeId);
  const root = document.documentElement;
  if (!node) {
    root.style.setProperty("--stage-accent", "#e2b86b");
    root.style.setProperty("--stage-accent-2", "#cdb4f6");
    root.style.setProperty("--stage-tint", "rgba(226, 184, 107, 0.13)");
    return;
  }
  root.style.setProperty("--stage-accent", node.accent);
  root.style.setProperty("--stage-accent-2", node.accent2 || node.accent);
  root.style.setProperty("--stage-tint", node.tint || "rgba(226, 184, 107, 0.14)");
}

// Subtle uixmat-inspired text scramble on telemetry line
const SCRAMBLE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·/’";
let scrambleTimer = null;
function scrambleText(element, targetText) {
  if (!element || reducedMotion) {
    if (element) element.textContent = targetText;
    return;
  }
  window.clearInterval(scrambleTimer);
  let frame = 0;
  const total = 14;
  scrambleTimer = window.setInterval(() => {
    frame++;
    const progress = frame / total;
    const lockedCount = Math.floor(progress * targetText.length);
    let out = "";
    for (let i = 0; i < targetText.length; i++) {
      if (i < lockedCount || targetText[i] === " ") {
        out += targetText[i];
      } else {
        out += SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
      }
    }
    element.textContent = out;
    if (frame >= total) {
      element.textContent = targetText;
      window.clearInterval(scrambleTimer);
    }
  }, 24);
}

function resolveShareUrl(target) {
  if (/^https?:\/\//i.test(target)) return target;
  return new URL(target.replace(/^\//, "./"), window.location.href).href;
}

async function copyUrlWithFeedback(button, target, labelReset = "Copy URL") {
  const url = target.startsWith("+") || target.includes("@") ? target : resolveShareUrl(target);
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const temp = document.createElement("textarea");
    temp.value = url;
    temp.setAttribute("readonly", "");
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    document.execCommand("copy");
    temp.remove();
  }
  sound.playTick();
  button.classList.add("is-copied");
  button.textContent = "Copied";
  if (liveStatusEl) liveStatusEl.textContent = `Copied ${url}`;
  window.clearTimeout(button._copyTimer);
  button._copyTimer = window.setTimeout(() => {
    button.classList.remove("is-copied");
    button.textContent = labelReset;
  }, 1700);
}

function syncSoundUi() {
  const on = sound.isEnabled();
  soundToggleBtn?.setAttribute("aria-pressed", String(on));
  const label = soundToggleBtn?.querySelector(".sound-label");
  if (label) label.textContent = on ? "Sound On" : "Sound";
}

soundToggleBtn?.addEventListener("click", () => {
  sound.toggle();
  syncSoundUi();
});
syncSoundUi();

// Build Bottom Tactile Dock
const dockPills = new Map();
function buildDock() {
  dockTrackEl.replaceChildren();
  const items = [
    { id: "hub", num: "◎", label: "Hub", accent: "#e2b86b" },
    ...projectNodes.map((n) => ({ id: n.id, num: n.index, label: n.name, accent: n.accent })),
    { id: "about", num: "00", label: "About", accent: "#e2b86b" },
    { id: "contact", num: "∞", label: "Contact", accent: "#f08327" },
  ];

  items.forEach((item) => {
    const btn = el("button", "dock-pill");
    btn.type = "button";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(item.id === activeNodeId));
    btn.dataset.nodeId = item.id;
    btn.style.setProperty("--pill-accent", item.accent);

    const numSpan = el("span", "dock-pill-num", item.num);
    const labelSpan = el("span", "dock-pill-label", item.label);
    btn.append(numSpan, labelSpan);

    btn.addEventListener("pointerenter", () => {
      if (item.id !== "hub") {
        setStagePalette(item.id);
        scene?.setHover(item.id);
      }
    });
    btn.addEventListener("pointerleave", () => {
      if (item.id !== "hub") {
        setStagePalette(activeNodeId);
        scene?.setHover(null);
      }
    });
    btn.addEventListener("click", () => selectNode(item.id));

    dockTrackEl.append(btn);
    dockPills.set(item.id, btn);
  });
}

function syncDockSelection() {
  dockPills.forEach((btn, id) => {
    const selected = id === activeNodeId;
    btn.setAttribute("aria-selected", String(selected));
    if (selected) {
      btn.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", inline: "center", block: "nearest" });
    }
  });
}

function stepCycle(delta) {
  const idx = cycleOrder.indexOf(activeNodeId);
  const nextIdx = (idx + delta + cycleOrder.length) % cycleOrder.length;
  selectNode(cycleOrder[nextIdx]);
}

dockPrevBtn?.addEventListener("click", () => stepCycle(-1));
dockNextBtn?.addEventListener("click", () => stepCycle(1));

// Render Project / About / Contact Spatial Room
function renderRoomHeader(node) {
  const head = el("div", "room-head");

  const meta = el("div", "room-meta");
  const idx = el("span", "room-index", node.index);
  const sep = el("span", "", "/");
  sep.setAttribute("aria-hidden", "true");
  const status = el("span", "", node.status);
  meta.append(idx, sep, status);

  const navGroup = el("div", "room-nav-group");
  const prevBtn = el("button", "room-icon-btn", "←");
  prevBtn.type = "button";
  prevBtn.setAttribute("aria-label", "Previous item");
  prevBtn.addEventListener("click", () => stepCycle(-1));

  const nextBtn = el("button", "room-icon-btn", "→");
  nextBtn.type = "button";
  nextBtn.setAttribute("aria-label", "Next item");
  nextBtn.addEventListener("click", () => stepCycle(1));

  const backBtn = el("button", "room-back-btn", "Pull back");
  backBtn.type = "button";
  backBtn.setAttribute("aria-label", "Return to constellation hub");
  backBtn.addEventListener("click", () => selectNode("hub"));

  navGroup.append(prevBtn, nextBtn, backBtn);
  head.append(meta, navGroup);
  return head;
}

function buildInteractivePreview(node) {
  const stage = el("div", "preview-stage");
  const demos = node.demos || [];
  if (!demos.length) return null;

  const tabs = el("div", "preview-tabs");
  tabs.setAttribute("role", "tablist");
  const contentArea = el("div");

  function renderDemoBody(index) {
    activeDemoIndex = index;
    const item = demos[index];
    [...tabs.children].forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
    });
    contentArea.replaceChildren();

    if (node.previewType === "devora") {
      const wrap = el("div", "preview-media-wrap preview-media-wrap--compact");
      const img = el("img", "preview-media-img");
      img.src = node.image;
      img.alt = "Devora Python observatory planet";
      wrap.append(img);

      const widget = el("div", "preview-widget");
      const pre = el("pre", "code-snippet");
      pre.textContent = item.code;
      const cap = el("div", "preview-caption-bar");
      const left = el("span");
      left.append(el("strong", "", item.title), document.createTextNode(` — ${item.note}`));
      const link = el("a", "preview-mini-link", "Try in Devora ↗");
      link.href = "./devora/practice/";
      cap.append(left, link);
      widget.append(pre);
      contentArea.append(wrap, widget, cap);
    } else if (node.previewType === "crickillion" || node.previewType === "campus") {
      const wrap = el("div", "preview-media-wrap");
      const img = el("img", "preview-media-img");
      img.src = item.img;
      img.alt = `${node.name} — ${item.label}`;
      wrap.append(img);

      const cap = el("div", "preview-caption-bar");
      const left = el("span");
      left.append(el("strong", "", item.title || item.label), document.createTextNode(` · ${item.note}`));
      const link = el("a", "preview-mini-link", "Launch view ↗");
      link.href = item.href;
      cap.append(left, link);
      contentArea.append(wrap, cap);
    } else if (node.previewType === "farecheck") {
      const widget = el("div", "preview-widget");
      const row = el("div", "fare-meter-row");
      const routeSpan = el("span", "", item.route);
      routeSpan.style.fontSize = "0.84rem";
      routeSpan.style.color = "var(--ink-secondary)";
      const price = el("span", "fare-price", item.estimate);
      row.append(routeSpan, price);

      const line = el("div", "fare-route-line");
      const fill = el("div", "fare-route-fill");
      fill.style.width = `${55 + index * 18}%`;
      line.append(fill);

      const meta = el("div", "preview-caption-bar");
      meta.style.padding = "0";
      meta.style.borderTop = "0";
      meta.append(
        el("span", "", `${item.distance} · ${item.surge}`),
        (() => {
          const a = el("a", "preview-mini-link", "Estimate live ↗");
          a.href = node.primaryHref;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          return a;
        })(),
      );
      widget.append(row, line, meta);
      contentArea.append(widget);
    } else if (node.previewType === "repomentor") {
      const widget = el("div", "preview-widget");
      const row = el("div", "fare-meter-row");
      row.append(
        el("strong", "", item.label),
        el("span", "stack-chip", `${item.role} → ${item.edges}`),
      );
      const note = el("p", "room-summary", item.note);
      note.style.fontSize = "0.85rem";
      const link = el("a", "preview-mini-link", "Inspect 3D constellation ↗");
      link.href = "./repomentor/#/explore/demo";
      widget.append(row, note, link);
      contentArea.append(widget);
    } else if (node.previewType === "briefready") {
      const widget = el("div", "preview-widget");
      const quote = el("blockquote", "evidence-quote", item.quote);
      const finding = el("p", "evidence-finding", `→ ${item.finding}`);
      widget.append(quote, finding);
      contentArea.append(widget);
    }
  }

  demos.forEach((d, idx) => {
    const tab = el("button", "preview-tab", d.label);
    tab.type = "button";
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", String(idx === 0));
    tab.addEventListener("click", () => {
      sound.playTick();
      renderDemoBody(idx);
    });
    tabs.append(tab);
  });

  renderDemoBody(0);
  stage.append(tabs, contentArea);
  return stage;
}

function renderProjectRoom(node) {
  roomEl.replaceChildren();
  roomEl.append(renderRoomHeader(node));

  const body = el("div", "room-body");
  const title = el("h2", "room-title");
  title.append(document.createTextNode(`${node.name} — `), el("em", "", node.headline));
  const summary = el("p", "room-summary", node.summary);
  body.append(title, summary);

  const preview = buildInteractivePreview(node);
  if (preview) body.append(preview);

  // Click-to-reveal sub-tabs (Routes & Stack hidden cleanly behind buttons)
  const subtabs = el("div", "room-subtabs");
  const drawerPanel = el("div", "room-drawer-panel");
  drawerPanel.hidden = true;

  function toggleDrawer(tabName) {
    sound.playTick();
    openDrawerTab = openDrawerTab === tabName ? null : tabName;
    syncDrawer();
  }

  const routesBtn = el("button", "room-subtab", `Routes (${node.routes.length})`);
  routesBtn.type = "button";
  routesBtn.addEventListener("click", () => toggleDrawer("routes"));

  const stackBtn = el("button", "room-subtab", `Stack (${node.stack.length})`);
  stackBtn.type = "button";
  stackBtn.addEventListener("click", () => toggleDrawer("stack"));

  subtabs.append(routesBtn, stackBtn);

  function syncDrawer() {
    routesBtn.setAttribute("aria-expanded", String(openDrawerTab === "routes"));
    stackBtn.setAttribute("aria-expanded", String(openDrawerTab === "stack"));
    drawerPanel.replaceChildren();

    if (!openDrawerTab) {
      drawerPanel.hidden = true;
      return;
    }

    drawerPanel.hidden = false;
    if (openDrawerTab === "routes") {
      const list = el("ul", "room-route-list");
      node.routes.forEach((r) => {
        const li = el("li");
        const a = el("a", "room-route-link");
        a.href = r.href;
        if (r.external) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        const left = el("span");
        left.append(el("span", "room-route-title", r.label), el("span", "room-route-path", r.path));
        const arrow = el("span", "", "↗");
        arrow.setAttribute("aria-hidden", "true");
        a.append(left, arrow);
        li.append(a);
        list.append(li);
      });
      drawerPanel.append(list);
    } else if (openDrawerTab === "stack") {
      const chips = el("div", "room-stack-chips");
      node.stack.forEach((tech) => {
        chips.append(el("span", "stack-chip", tech));
      });
      drawerPanel.append(chips);
    }
  }

  openDrawerTab = null;
  syncDrawer();
  body.append(subtabs, drawerPanel);

  // Footer CTA bar
  const foot = el("div", "room-foot");
  const primary = el("a", "btn-accent", `${node.primaryLabel} ↗`);
  primary.href = node.primaryHref;
  if (node.external) {
    primary.target = "_blank";
    primary.rel = "noopener noreferrer";
  }
  foot.append(primary);

  if (node.repoHref) {
    const repo = el("a", "btn-subtle", "Source ↗");
    repo.href = node.repoHref;
    repo.target = "_blank";
    repo.rel = "noopener noreferrer";
    foot.append(repo);
  }

  const copyBtn = el("button", "btn-subtle", "Copy URL");
  copyBtn.type = "button";
  copyBtn.addEventListener("click", () => copyUrlWithFeedback(copyBtn, node.sharePath, "Copy URL"));
  foot.append(copyBtn);

  roomEl.append(body, foot);
}

function renderAboutRoom(node) {
  roomEl.replaceChildren();
  roomEl.append(renderRoomHeader(node));

  const body = el("div", "room-body");
  const title = el("h2", "room-title");
  title.append(document.createTextNode("Siddhant "), el("em", "", "Yeole"));

  const sub = el("p", "room-summary");
  sub.append(
    el("strong", "", ABOUT_DATA.university),
    document.createTextNode(` — ${ABOUT_DATA.tagline}.`),
  );

  // Click-to-reveal LinkedIn pillars
  const pillarTabs = el("div", "pillar-tabs");
  pillarTabs.setAttribute("role", "tablist");
  const pillarCard = el("div", "pillar-card");

  function renderPillar(pillarId) {
    activePillarId = pillarId;
    const p = ABOUT_DATA.pillars.find((x) => x.id === pillarId) || ABOUT_DATA.pillars[0];
    [...pillarTabs.children].forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.dataset.pillarId === p.id));
    });
    pillarCard.replaceChildren();
    pillarCard.append(el("h3", "", p.title), el("p", "", p.body));
    const tags = el("div", "room-stack-chips");
    tags.style.padding = "0";
    p.tags.forEach((t) => tags.append(el("span", "stack-chip", t)));
    pillarCard.append(tags);
  }

  ABOUT_DATA.pillars.forEach((p) => {
    const btn = el("button", "pillar-pill", p.label);
    btn.type = "button";
    btn.dataset.pillarId = p.id;
    btn.setAttribute("role", "tab");
    btn.addEventListener("click", () => {
      sound.playTick();
      renderPillar(p.id);
    });
    pillarTabs.append(btn);
  });

  renderPillar(activePillarId);

  const aspiration = el("p", "room-summary", ABOUT_DATA.aspiration);
  aspiration.style.fontSize = "0.86rem";

  const skillsWrap = el("div", "room-stack-chips");
  skillsWrap.style.padding = "0";
  ABOUT_DATA.skills.forEach((s) => skillsWrap.append(el("span", "stack-chip", s)));

  body.append(title, sub, pillarTabs, pillarCard, aspiration, skillsWrap);

  const foot = el("div", "room-foot");
  const exploreProjectsBtn = el("button", "btn-accent", "Explore Projects →");
  exploreProjectsBtn.type = "button";
  exploreProjectsBtn.addEventListener("click", () => selectNode("devora"));

  const contactBtn = el("button", "btn-subtle", "Contact");
  contactBtn.type = "button";
  contactBtn.addEventListener("click", () => selectNode("contact"));

  const linkedinLink = el("a", "btn-subtle", "LinkedIn ↗");
  linkedinLink.href = "https://www.linkedin.com/in/y-sidd/";
  linkedinLink.target = "_blank";
  linkedinLink.rel = "noopener noreferrer";

  foot.append(exploreProjectsBtn, contactBtn, linkedinLink);
  roomEl.append(body, foot);
}

function renderContactRoom(node) {
  roomEl.replaceChildren();
  roomEl.append(renderRoomHeader(node));

  const body = el("div", "room-body");
  const title = el("h2", "room-title");
  title.append(document.createTextNode("Say "), el("em", "", "hello."));
  const intro = el("p", "room-summary", node.summary);

  const grid = el("div", "contact-grid");

  // Email tile
  const emailTile = el("div", "contact-tile");
  const emailInfo = el("div");
  emailInfo.append(el("span", "contact-label", "Email"), el("span", "contact-value", CONTACT_DATA.email));
  const emailActs = el("div", "contact-actions");
  const mailLink = el("a", "contact-mini-btn", "Mail ↗");
  mailLink.href = `mailto:${CONTACT_DATA.email}`;
  const mailCopy = el("button", "contact-mini-btn", "Copy");
  mailCopy.type = "button";
  mailCopy.addEventListener("click", () => copyUrlWithFeedback(mailCopy, CONTACT_DATA.email, "Copy"));
  emailActs.append(mailLink, mailCopy);
  emailTile.append(emailInfo, emailActs);

  // Phone click-to-reveal tile
  const phoneTile = el("div", "contact-tile");
  const phoneInfo = el("div");
  const phoneVal = el(
    "span",
    "contact-value",
    phoneRevealed ? CONTACT_DATA.phoneFormatted : CONTACT_DATA.phoneMasked,
  );
  phoneInfo.append(el("span", "contact-label", "Phone (India)"), phoneVal);
  const phoneActs = el("div", "contact-actions");

  function syncPhoneActions() {
    phoneActs.replaceChildren();
    phoneVal.textContent = phoneRevealed ? CONTACT_DATA.phoneFormatted : CONTACT_DATA.phoneMasked;
    if (!phoneRevealed) {
      const revealBtn = el("button", "contact-mini-btn", "Reveal & Copy");
      revealBtn.type = "button";
      revealBtn.addEventListener("click", () => {
        phoneRevealed = true;
        syncPhoneActions();
        copyUrlWithFeedback(revealBtn, CONTACT_DATA.phoneRaw, "Copy");
      });
      phoneActs.append(revealBtn);
    } else {
      const callLink = el("a", "contact-mini-btn", "Call ↗");
      callLink.href = `tel:${CONTACT_DATA.phoneRaw}`;
      const copyNum = el("button", "contact-mini-btn", "Copy");
      copyNum.type = "button";
      copyNum.addEventListener("click", () => copyUrlWithFeedback(copyNum, CONTACT_DATA.phoneRaw, "Copy"));
      phoneActs.append(callLink, copyNum);
    }
  }
  syncPhoneActions();
  phoneTile.append(phoneInfo, phoneActs);

  grid.append(emailTile, phoneTile);

  // Social links row
  const socials = el("div", "social-pills");
  CONTACT_DATA.socials.forEach((s) => {
    const a = el("a", "social-pill");
    a.href = s.href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    const textWrap = el("span");
    textWrap.append(el("strong", "", s.label), el("span", "", s.handle));
    const arr = el("span", "", "↗");
    arr.setAttribute("aria-hidden", "true");
    a.append(textWrap, arr);
    socials.append(a);
  });

  body.append(title, intro, grid, socials);

  const foot = el("div", "room-foot");
  const emailCta = el("a", "btn-accent", "Send Email ↗");
  emailCta.href = `mailto:${CONTACT_DATA.email}`;
  const sparkBtn = el("button", "btn-subtle", "Send Pulse ✦");
  sparkBtn.type = "button";
  sparkBtn.addEventListener("click", () => {
    sound.playSpark();
    scene?.triggerPulse("contact");
  });
  foot.append(emailCta, sparkBtn);
  roomEl.append(body, foot);
}

function selectNode(nodeId, updateHash = true) {
  const targetId = nodeMap.has(nodeId) ? nodeId : "hub";
  activeNodeId = targetId;

  document.body.dataset.mode = targetId === "hub" ? "hub" : "room";
  document.body.dataset.activeNode = targetId;
  setStagePalette(targetId);

  navAboutBtn?.setAttribute("aria-pressed", String(targetId === "about"));
  navContactBtn?.setAttribute("aria-pressed", String(targetId === "contact"));

  if (targetId === "hub") {
    roomEl.hidden = true;
    roomEl.replaceChildren();
    scrambleText(telemetryTextEl, "RX · VIT PUNE ’30");
    sound.playReturn();
  } else {
    const node = nodeMap.get(targetId);
    const idx = cycleOrder.indexOf(targetId);
    sound.playSelect(idx);
    scrambleText(telemetryTextEl, `${node.index} · ${node.name.toUpperCase()}`);
    if (node.kind === "project") renderProjectRoom(node);
    else if (node.id === "about") renderAboutRoom(node);
    else if (node.id === "contact") renderContactRoom(node);
    roomEl.hidden = false;
  }

  scene?.focusNode(targetId);
  syncDockSelection();

  if (updateHash) {
    const nextHash = targetId === "hub" ? "" : `#${targetId}`;
    if (window.location.hash !== nextHash) {
      history.replaceState(null, "", nextHash || window.location.pathname + window.location.search);
    }
  }
}

// HUD button bindings
brandHomeBtn?.addEventListener("click", () => {
  if (activeNodeId !== "hub") {
    selectNode("hub");
  } else {
    sound.playSpark();
    scene?.triggerPulse("about");
  }
});

document.querySelectorAll("[data-open-node]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.openNode;
    selectNode(activeNodeId === target ? "hub" : target);
  });
});

// Initialize dock & 3D constellation
buildDock();
scene = new ConstellationScene({
  canvas: canvasEl,
  labelsContainer: labelsEl,
  nodes: NODES,
  reducedMotion,
  onSelectNode: (id) => selectNode(id),
  onHoverNode: (id) => {
    if (id) {
      const idx = cycleOrder.indexOf(id);
      sound.playHover(idx);
      setStagePalette(id);
    } else {
      setStagePalette(activeNodeId);
    }
  },
  onIgnite: () => {
    sound.playSpark();
    if (liveStatusEl) liveStatusEl.textContent = "Constellation pulse emitted.";
  },
});

// Respect initial URL hash (#devora, #about, #contact, #projects, etc.)
function applyHashFromUrl() {
  const raw = window.location.hash.replace(/^#/, "").toLowerCase();
  if (!raw || raw === "hub") {
    selectNode("hub", false);
  } else if (raw === "projects") {
    selectNode("devora", false);
  } else if (nodeMap.has(raw)) {
    selectNode(raw, false);
  }
}
window.addEventListener("hashchange", applyHashFromUrl);
applyHashFromUrl();

// Desktop Fine-Pointer Reactive Cursor & Particle Comet Trail
(function initCustomCursor() {
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const cursorLayer = document.getElementById("cursor-layer");
  const trailCanvas = document.getElementById("cursor-trail");
  const reticle = document.getElementById("cursor-reticle");
  if (!finePointer || reducedMotion || !cursorLayer || !trailCanvas || !reticle) return;

  cursorLayer.classList.add("is-active");
  const ctx = trailCanvas.getContext("2d");
  let w = window.innerWidth;
  let h = window.innerHeight;
  const particles = [];
  let mx = -100;
  let my = -100;

  function resizeTrail() {
    w = window.innerWidth;
    h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    trailCanvas.width = Math.round(w * dpr);
    trailCanvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeTrail();
  window.addEventListener("resize", resizeTrail);

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    mx = e.clientX;
    my = e.clientY;
    reticle.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)`;

    const interactive = e.target?.closest("a, button, input, [role='tab']");
    reticle.classList.toggle("is-magnetic", Boolean(interactive));

    const accent = getComputedStyle(document.documentElement).getPropertyValue("--stage-accent").trim() || "#e2b86b";
    particles.push({
      x: mx,
      y: my,
      vx: (Math.random() - 0.5) * 0.7,
      vy: (Math.random() - 0.5) * 0.7,
      life: 1,
      size: 1.5 + Math.random() * 1.4,
      color: accent,
    });
    if (particles.length > 26) particles.shift();
  });

  window.addEventListener("pointerleave", () => {
    reticle.style.transform = "translate3d(-100px, -100px, 0) translate(-50%, -50%)";
  });

  function renderTrail() {
    requestAnimationFrame(renderTrail);
    ctx.clearRect(0, 0, w, h);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.045;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life * 0.42;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  renderTrail();
})();

// Quick Route Launcher Modal (/, Cmd/Ctrl+K)
const dialog = document.getElementById("route-launcher");
const searchInput = document.getElementById("launcher-input");
const resultsList = document.getElementById("launcher-results");
const emptyState = document.getElementById("launcher-empty");
const closeBtn = document.getElementById("launcher-close");
const openLauncherBtn = document.getElementById("open-launcher");

let activeOptionIdx = 0;
let filteredRoutes = QUICK_ROUTES;

function renderLauncher(query = "") {
  const q = query.trim().toLowerCase();
  filteredRoutes = q
    ? QUICK_ROUTES.filter((item) =>
        `${item.name} ${item.desc} ${item.path} ${item.keywords}`.toLowerCase().includes(q),
      )
    : QUICK_ROUTES;

  if (activeOptionIdx >= filteredRoutes.length) activeOptionIdx = 0;
  resultsList.replaceChildren();
  emptyState.hidden = filteredRoutes.length > 0;

  filteredRoutes.forEach((item, index) => {
    const li = el("li");
    const link = el("a", "launcher-option");
    link.href = item.href || `#${item.nodeId}`;
    if (item.external) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    link.setAttribute("role", "option");
    link.setAttribute("aria-selected", String(index === activeOptionIdx));

    const left = el("span");
    left.append(el("span", "launcher-option-name", item.name), el("span", "launcher-option-desc", item.desc));
    const path = el("span", "launcher-option-path", item.nodeId ? `${item.path} ✦` : `${item.path} ↗`);
    link.append(left, path);

    link.addEventListener("mousemove", () => {
      if (activeOptionIdx !== index) {
        activeOptionIdx = index;
        syncLauncherSelection();
      }
    });

    if (item.nodeId) {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        closeLauncher();
        selectNode(item.nodeId);
      });
    }

    li.append(link);
    resultsList.append(li);
  });
}

function syncLauncherSelection() {
  const options = [...resultsList.querySelectorAll(".launcher-option")];
  options.forEach((opt, i) => {
    const selected = i === activeOptionIdx;
    opt.setAttribute("aria-selected", String(selected));
    if (selected) opt.scrollIntoView({ block: "nearest" });
  });
}

function openLauncher() {
  if (!dialog) return;
  sound.playTick();
  activeOptionIdx = 0;
  searchInput.value = "";
  renderLauncher("");
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  searchInput.focus();
}

function closeLauncher() {
  if (!dialog) return;
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

openLauncherBtn?.addEventListener("click", openLauncher);
closeBtn?.addEventListener("click", closeLauncher);
dialog?.addEventListener("click", (e) => {
  if (e.target === dialog) closeLauncher();
});

searchInput?.addEventListener("input", (e) => {
  activeOptionIdx = 0;
  renderLauncher(e.target.value);
});

searchInput?.addEventListener("keydown", (e) => {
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
    if (target.nodeId) {
      closeLauncher();
      selectNode(target.nodeId);
    } else if (target.external) {
      window.open(target.href, "_blank", "noopener noreferrer");
      closeLauncher();
    } else {
      window.location.assign(target.href);
    }
  }
});

// Keyboard shortcuts: /, Cmd+K, Esc, Left/Right arrows, 1-6 quick select
document.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (dialog?.open) closeLauncher();
    else openLauncher();
    return;
  }

  if (typing) return;

  if (e.key === "/" && !dialog?.open) {
    e.preventDefault();
    openLauncher();
  } else if (e.key === "Escape" && !dialog?.open && activeNodeId !== "hub") {
    e.preventDefault();
    selectNode("hub");
  } else if (e.key === "ArrowRight" && !dialog?.open) {
    e.preventDefault();
    stepCycle(1);
  } else if (e.key === "ArrowLeft" && !dialog?.open) {
    e.preventDefault();
    stepCycle(-1);
  } else if (!dialog?.open && /^[1-6]$/.test(e.key)) {
    const target = projectNodes[Number(e.key) - 1];
    if (target) selectNode(target.id);
  }
});
