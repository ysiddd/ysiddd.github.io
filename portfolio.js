const legacyPlayGames = new Set(["daily-over", "higher-or-lower", "career-path"]);
const initialParams = new URLSearchParams(window.location.search);
if (legacyPlayGames.has(initialParams.get("play"))) {
  window.location.replace(`./crickillion/${window.location.search}${window.location.hash}`);
}

const ROUTES = [
  {
    name: "Devora — Home",
    desc: "Interactive Python lessons & observatory",
    path: "/devora/",
    href: "./devora/",
    external: false,
    keywords: "devora python lessons observatory units",
  },
  {
    name: "Devora — Learning Paths",
    desc: "Units I–III curriculum for Programming for Engineers",
    path: "/devora/paths/",
    href: "./devora/paths/",
    external: false,
    keywords: "devora paths curriculum units python",
  },
  {
    name: "Devora — Practice Library",
    desc: "219 interactive Python practice problems",
    path: "/devora/practice/",
    href: "./devora/practice/",
    external: false,
    keywords: "devora practice problems exercises",
  },
  {
    name: "Devora — Python Runtime",
    desc: "Browser-based Python runner powered by Pyodide",
    path: "/devora/python/",
    href: "./devora/python/",
    external: false,
    keywords: "devora python pyodide compiler runtime",
  },
  {
    name: "Crickillion — Games Hub",
    desc: "Shared account hub & daily IPL scorecard",
    path: "/crickillion/",
    href: "./crickillion/",
    external: false,
    keywords: "crickillion ipl cricket hub home sign in",
  },
  {
    name: "Crickillion — Daily Over",
    desc: "Name the rarest IPL player in six balls",
    path: "/daily-over/",
    href: "./daily-over/",
    external: false,
    keywords: "crickillion daily over ipl trivia game",
  },
  {
    name: "Crickillion — Higher or Lower",
    desc: "Five close IPL player stat comparisons",
    path: "/higher-or-lower/",
    href: "./higher-or-lower/",
    external: false,
    keywords: "crickillion higher lower stats ipl game",
  },
  {
    name: "Crickillion — Career Path",
    desc: "Guess the mystery IPL player from franchise clues",
    path: "/career-path/",
    href: "./career-path/",
    external: false,
    keywords: "crickillion career path franchise ipl game",
  },
  {
    name: "VIT Pune 3D Campus — Overview",
    desc: "Interactive 3D exterior model of Bibwewadi campus (15 views)",
    path: "/campus/",
    href: "./campus/",
    external: false,
    keywords: "campus vit pune bibwewadi 3d threejs explorer",
  },
  {
    name: "VIT Pune 3D Campus — Main Lawn",
    desc: "Jump directly to the Bibwewadi main lawn camera view",
    path: "/campus/#lawn",
    href: "./campus/#lawn",
    external: false,
    keywords: "campus vit pune lawn view",
  },
  {
    name: "VIT Pune 3D Campus — Library & CSE",
    desc: "Jump directly to Library and CSE wing view",
    path: "/campus/#library",
    href: "./campus/#library",
    external: false,
    keywords: "campus vit pune library cse",
  },
  {
    name: "VIT Pune 3D Campus — Canteen 1",
    desc: "Jump directly to Canteen 1 view",
    path: "/campus/#canteen-1",
    href: "./campus/#canteen-1",
    external: false,
    keywords: "campus vit pune canteen",
  },
  {
    name: "FareCheck — Ride Fare Estimator",
    desc: "Estimate Pune & Mumbai transport fares and compare ride quotes",
    path: "/farecheck/",
    href: "https://ysidd.xyz/farecheck/",
    external: true,
    keywords: "farecheck pune mumbai ola uber rapido fare map ocr",
  },
  {
    name: "FareCheck — GitHub Repository",
    desc: "FareCheck college project source repository",
    path: "github.com/ysiddd/farecheck",
    href: "https://github.com/ysiddd/farecheck",
    external: true,
    keywords: "farecheck github source repo",
  },
  {
    name: "RepoMentor AI — Landing",
    desc: "Portfolio-hosted introduction to the 3D codebase demo",
    path: "/repomentor/",
    href: "./repomentor/",
    external: false,
    keywords: "repomentor ai 3d constellation codebase explorer y8sidd",
  },
  {
    name: "RepoMentor AI — Interactive 3D Demo",
    desc: "Offline-ready 43-node constellation, CodeMirror & AI Mentor demo",
    path: "/repomentor/#/explore/demo",
    href: "./repomentor/#/explore/demo",
    external: false,
    keywords: "repomentor demo constellation threejs codemirror",
  },
  {
    name: "RepoMentor AI — Live Repository Analysis",
    desc: "Open the hosted app to analyze a GitHub repository",
    path: "y8sidd.github.io",
    href: "https://y8sidd.github.io/",
    external: true,
    keywords: "repomentor analyze live repository github",
  },
  {
    name: "RepoMentor AI — GitHub Repository",
    desc: "Source code & Cloudflare Worker backend (Team Code Blooded)",
    path: "github.com/y8sidd/y8sidd.github.io",
    href: "https://github.com/y8sidd/y8sidd.github.io",
    external: true,
    keywords: "repomentor github y8sidd source repo",
  },
  {
    name: "BriefReady — Live Workspace",
    desc: "Turn a client request into an editable project brief",
    path: "briefready-codeastra.onrender.com",
    href: "https://briefready-codeastra.onrender.com/",
    external: true,
    keywords: "briefready project brief codeastra live render",
  },
  {
    name: "BriefReady — GitHub Repository",
    desc: "Client request review workspace (CodeAstra India 2026)",
    path: "github.com/ysiddd/briefready-codeastra",
    href: "https://github.com/ysiddd/briefready-codeastra",
    external: true,
    keywords: "briefready codeastra github fastapi react repo",
  },
];

const copyStatus = document.getElementById("copy-status");

function resolveShareUrl(target) {
  if (/^https?:\/\//i.test(target)) return target;
  return new URL(target.replace(/^\//, "./"), window.location.href).href;
}

async function copyTargetUrl(button, target) {
  const url = resolveShareUrl(target);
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

  const original = button.dataset.label || button.textContent;
  button.dataset.label = original;
  button.classList.add("is-copied");
  button.textContent = button.classList.contains("route-copy") ? "OK" : "Copied URL";
  if (copyStatus) {
    copyStatus.textContent = `Copied ${url}`;
  }
  window.clearTimeout(button._copyTimer);
  button._copyTimer = window.setTimeout(() => {
    button.classList.remove("is-copied");
    button.textContent = original;
  }, 1800);
}

document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", () => {
    copyTargetUrl(button, button.dataset.copy);
  });
});

// Project filter buttons
const filterButtons = [...document.querySelectorAll("[data-filter]")];
const projectPanels = [...document.querySelectorAll("[data-kind]")];

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selected = button.dataset.filter;
    filterButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn === button));
    });
    projectPanels.forEach((panel) => {
      const visible = selected === "all" || panel.dataset.kind === selected;
      panel.hidden = !visible;
    });
  });
});

// Quick Route Launcher modal
const dialog = document.getElementById("route-launcher");
const searchInput = document.getElementById("launcher-input");
const resultsList = document.getElementById("launcher-results");
const emptyState = document.getElementById("launcher-empty");
const closeBtn = document.getElementById("launcher-close");
const openers = [
  document.getElementById("open-launcher"),
  document.getElementById("hero-launcher"),
].filter(Boolean);

let activeIndex = 0;
let filteredRoutes = ROUTES;

function renderLauncher(query = "") {
  const q = query.trim().toLowerCase();
  filteredRoutes = q
    ? ROUTES.filter((item) =>
        `${item.name} ${item.desc} ${item.path} ${item.keywords}`.toLowerCase().includes(q),
      )
    : ROUTES;

  if (activeIndex >= filteredRoutes.length) activeIndex = 0;
  resultsList.replaceChildren();
  emptyState.hidden = filteredRoutes.length > 0;

  filteredRoutes.forEach((item, index) => {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.className = "launcher-option";
    link.href = item.href;
    if (item.external) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    link.setAttribute("role", "option");
    link.setAttribute("aria-selected", String(index === activeIndex));

    const left = document.createElement("span");
    const title = document.createElement("span");
    title.className = "launcher-option-name";
    title.textContent = item.name;
    const desc = document.createElement("span");
    desc.className = "launcher-option-desc";
    desc.textContent = item.desc;
    left.append(title, desc);

    const path = document.createElement("span");
    path.className = "launcher-option-path";
    path.textContent = `${item.path} ↗`;

    link.append(left, path);
    link.addEventListener("mousemove", () => {
      if (activeIndex !== index) {
        activeIndex = index;
        syncSelection();
      }
    });
    li.append(link);
    resultsList.append(li);
  });
}

function syncSelection() {
  const options = [...resultsList.querySelectorAll(".launcher-option")];
  options.forEach((option, index) => {
    const isSelected = index === activeIndex;
    option.setAttribute("aria-selected", String(isSelected));
    if (isSelected) {
      option.scrollIntoView({ block: "nearest" });
    }
  });
}

function openLauncher() {
  if (!dialog) return;
  activeIndex = 0;
  searchInput.value = "";
  renderLauncher("");
  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
  searchInput.focus();
}

function closeLauncher() {
  if (!dialog) return;
  if (typeof dialog.close === "function") {
    dialog.close();
  } else {
    dialog.removeAttribute("open");
  }
}

openers.forEach((btn) => btn.addEventListener("click", openLauncher));
closeBtn?.addEventListener("click", closeLauncher);

dialog?.addEventListener("click", (event) => {
  if (event.target === dialog) closeLauncher();
});

searchInput?.addEventListener("input", (event) => {
  activeIndex = 0;
  renderLauncher(event.target.value);
});

searchInput?.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    if (filteredRoutes.length > 0) {
      activeIndex = (activeIndex + 1) % filteredRoutes.length;
      syncSelection();
    }
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    if (filteredRoutes.length > 0) {
      activeIndex = (activeIndex - 1 + filteredRoutes.length) % filteredRoutes.length;
      syncSelection();
    }
  } else if (event.key === "Enter") {
    const target = filteredRoutes[activeIndex];
    if (!target) return;
    event.preventDefault();
    if (target.external) {
      window.open(target.href, "_blank", "noopener,noreferrer");
      closeLauncher();
    } else {
      window.location.assign(target.href);
    }
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !dialog?.open) {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;
    event.preventDefault();
    openLauncher();
  } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (dialog?.open) closeLauncher();
    else openLauncher();
  }
});
