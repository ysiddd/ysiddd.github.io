export const THEME = {
  bg: "#000000",
  ink: "#f6f4fb",
  lavender: "#b49cff",
  lavenderBright: "#dcd1ff",
  lavenderDeep: "#7a5af8",
  muted: "#7c7596",
};

export const PROJECTS = [
  {
    id: "devora",
    index: "01",
    name: "Devora",
    codeTag: "devora.py",
    subtitle: "Python for Engineers",
    status: "LIVE · /devora/",
    summary:
      "Interactive Python learning observatory covering Units I–III with live step-by-step execution traces, browser Pyodide WebAssembly runtime, and 219 practice problems.",
    previewType: "devora",
    image: "./devora/assets/atlas-planet-BHPlo-hW.webp",
    primaryHref: "./devora/",
    primaryLabel: "Open Devora",
    external: false,
    sharePath: "/devora/",
    repoHref: null,
    stack: ["React", "TypeScript", "Pyodide WASM", "Web Workers"],
    routes: [
      { label: "Observatory & Home", path: "/devora/", href: "./devora/", external: false },
      { label: "Learning Paths (Units I–III)", path: "/devora/paths/", href: "./devora/paths/", external: false },
      { label: "219 Practice Problems", path: "/devora/practice/", href: "./devora/practice/", external: false },
      { label: "Python Practice Terminal", path: "/devora/python/", href: "./devora/python/", external: false },
    ],
    demos: [
      {
        label: "Unit I · Trace",
        title: "Execution & Frames",
        code: "vel = 14.5\ntime = 3.2\nprint(round(vel * time, 2))",
        note: "Step-by-step browser runtime trace",
      },
      {
        label: "Unit II · Slice",
        title: "String Slicing",
        code: 'code = "VIT-PUNE"\nprint(code[0:3], code[::-1])',
        note: "Interactive stride visualizer",
      },
      {
        label: "Unit III · Loops",
        title: "Iteration & Logic",
        code: "for i, ch in enumerate('PYTHON'):\n    if i % 2 == 0: print(i, ch)",
        note: "219 debug & trace exercises",
      },
    ],
  },
  {
    id: "crickillion",
    index: "02",
    name: "Crickillion",
    codeTag: "crickillion.ipl",
    subtitle: "Daily IPL Games",
    status: "LIVE · 4 routes",
    summary:
      "Three daily IPL cricket games under the floodlights with shared Google Sign-In, Canvas 2D pitch visuals, Web Audio feedback, and Cricsheet match data (2008–2026).",
    previewType: "crickillion",
    image: "./assets/night-stadium.webp",
    primaryHref: "./crickillion/",
    primaryLabel: "Open Crickillion",
    external: false,
    sharePath: "/crickillion/",
    repoHref: null,
    stack: ["ES Modules", "Canvas 2D", "Web Audio", "Cloudflare Workers"],
    routes: [
      { label: "Crickillion Hub & Account", path: "/crickillion/", href: "./crickillion/", external: false },
      { label: "Daily Over · 6-Ball Trivia", path: "/daily-over/", href: "./daily-over/", external: false },
      { label: "Higher or Lower · Stat Calls", path: "/higher-or-lower/", href: "./higher-or-lower/", external: false },
      { label: "Career Path · Mystery Player", path: "/career-path/", href: "./career-path/", external: false },
    ],
    demos: [
      {
        label: "Daily Over",
        title: "6-Ball Rarity Trivia",
        img: "./assets/night-stadium.webp",
        note: "Name the rarest IPL player who fits today's prompt — deep cuts score 4s & 6s.",
        href: "./daily-over/",
      },
      {
        label: "Higher or Lower",
        title: "Stat Comparisons",
        img: "./assets/comparison-stadium.webp",
        note: "Call five close IPL career totals in sequence before midnight IST.",
        href: "./higher-or-lower/",
      },
      {
        label: "Career Path",
        title: "Franchise Clue Trail",
        img: "./assets/clubhouse-stadium.webp",
        note: "Follow franchise stints from 2008–2026 to uncover the mystery player.",
        href: "./career-path/",
      },
    ],
  },
  {
    id: "campus",
    index: "03",
    name: "VIT Pune 3D",
    codeTag: "campus.webgl",
    subtitle: "Bibwewadi Campus Explorer",
    status: "LIVE · /campus/",
    summary:
      "Student-built 3D exterior model of VIT Pune’s Bibwewadi campus featuring 15 curated landmarks, 3D & Plan projections, dark mode, and rendered fallback stills.",
    previewType: "campus",
    image: "./campus/r3/turn00-m.webp",
    primaryHref: "./campus/",
    primaryLabel: "Open 3D Campus",
    external: false,
    sharePath: "/campus/",
    repoHref: null,
    stack: ["Three.js", "WebGL", "3D Renders", "Vanilla JS"],
    routes: [
      { label: "Bibwewadi 3D Overview", path: "/campus/", href: "./campus/", external: false },
      { label: "Main Lawn & Plaza", path: "/campus/#lawn", href: "./campus/#lawn", external: false },
      { label: "Library & CSE Wing", path: "/campus/#library", href: "./campus/#library", external: false },
      { label: "Canteen 1 & Student Spots", path: "/campus/#canteen-1", href: "./campus/#canteen-1", external: false },
    ],
    demos: [
      { label: "Overview", img: "./campus/r3/turn00-m.webp", href: "./campus/", note: "Full Bibwewadi exterior orbit" },
      { label: "Main Lawn", img: "./campus/r3/lawn-m.webp", href: "./campus/#lawn", note: "Central quad & student plaza" },
      { label: "Library", img: "./campus/r3/reading-m.webp", href: "./campus/#library", note: "Reading hall & CSE wing" },
      { label: "Central Court", img: "./campus/r3/court-m.webp", href: "./campus/#canteen-1", note: "Courtyard & campus life" },
    ],
  },
  {
    id: "farecheck",
    index: "04",
    name: "FareCheck",
    codeTag: "farecheck.pwa",
    subtitle: "Maharashtra Fare Estimator",
    status: "LIVE · /farecheck/",
    summary:
      "Pune and Mumbai local transport fare estimator. Plot interactive routes, compute official auto/cab meter rates, and compare Ola, Uber, and Rapido screenshots via client OCR.",
    previewType: "farecheck",
    image: null,
    primaryHref: "https://ysidd.xyz/farecheck/",
    primaryLabel: "Open FareCheck",
    external: true,
    sharePath: "https://ysidd.xyz/farecheck/",
    repoHref: "https://github.com/ysiddd/farecheck",
    stack: ["React", "Interactive Maps", "Client OCR", "Offline PWA"],
    routes: [
      { label: "FareCheck Live Web App", path: "ysidd.xyz/farecheck/", href: "https://ysidd.xyz/farecheck/", external: true },
      { label: "GitHub Source Repository", path: "github.com/ysiddd/farecheck", href: "https://github.com/ysiddd/farecheck", external: true },
    ],
    demos: [
      { label: "Auto Rickshaw", route: "Shaniwar Wada → Phoenix Mall", distance: "9.4 km", estimate: "₹154 – ₹172", surge: "Official Pune RTO tariff" },
      { label: "AC Cab", route: "Shaniwar Wada → Phoenix Mall", distance: "9.4 km", estimate: "₹199 – ₹228", surge: "Fair meter baseline" },
      { label: "7-Seater Cab", route: "Shaniwar Wada → Phoenix Mall", distance: "9.4 km", estimate: "₹248 – ₹284", surge: "OCR screenshot check ready" },
    ],
  },
  {
    id: "repomentor",
    index: "05",
    name: "RepoMentor",
    codeTag: "repomentor.3d",
    subtitle: "3D Codebase Constellation",
    status: "LIVE · /repomentor/",
    summary:
      "Turns any GitHub repository into a navigable 3D star constellation with architectural dependency links, live CodeMirror 6 inspection, and an evidence-cited AI Mentor.",
    previewType: "repomentor",
    image: null,
    primaryHref: "./repomentor/#/explore/demo",
    primaryLabel: "Open 3D Demo",
    external: false,
    sharePath: "/repomentor/#/explore/demo",
    repoHref: "https://github.com/y8sidd/y8sidd.github.io",
    stack: ["React 19", "Three.js", "TypeScript", "CodeMirror 6", "Workers"],
    routes: [
      { label: "Interactive 3D Constellation Demo", path: "/repomentor/#/explore/demo", href: "./repomentor/#/explore/demo", external: false },
      { label: "RepoMentor Landing", path: "/repomentor/", href: "./repomentor/", external: false },
      { label: "Analyze Live Repository", path: "y8sidd.github.io", href: "https://y8sidd.github.io/", external: true },
      { label: "GitHub Repository", path: "github.com/y8sidd/y8sidd.github.io", href: "https://github.com/y8sidd/y8sidd.github.io", external: true },
    ],
    demos: [
      { label: "src/main.tsx", role: "Entry", edges: "App.tsx", note: "Mounts root container and boots constellation store." },
      { label: "src/App.tsx", role: "Module", edges: "TaskList, useTasks", note: "Connects state hook and component graph." },
      { label: "ConstellationCanvas", role: "WebGL", edges: "Instanced Stars", note: "Fibonacci sphere + custom glow shader + pulse edges." },
    ],
  },
  {
    id: "briefready",
    index: "06",
    name: "BriefReady",
    codeTag: "briefready.ai",
    subtitle: "Scope & Brief Workspace",
    status: "LIVE · Render",
    summary:
      "Converts messy client requests into a source-linked scope review, editable project brief, deliverables checklist, and clarification questions. Built with team code_blooded at CodeAstra India 2026.",
    previewType: "briefready",
    image: null,
    primaryHref: "https://briefready-codeastra.onrender.com/",
    primaryLabel: "Open BriefReady",
    external: true,
    sharePath: "https://briefready-codeastra.onrender.com/",
    repoHref: "https://github.com/ysiddd/briefready-codeastra",
    stack: ["React 19", "TypeScript", "FastAPI", "Docker", "Structured Outputs"],
    routes: [
      { label: "BriefReady Live Workspace", path: "briefready-codeastra.onrender.com", href: "https://briefready-codeastra.onrender.com/", external: true },
      { label: "GitHub Repository & Docs", path: "github.com/ysiddd/briefready-codeastra", href: "https://github.com/ysiddd/briefready-codeastra", external: true },
    ],
    demos: [
      {
        label: "EvidenceGuard",
        quote: '"Build a 4-page site: Home, About, Contact + admin dashboard."',
        finding: "Count mismatch flagged (3 named pages vs 4 requested) · asks dashboard auth scope.",
      },
      {
        label: "ClarifyLoop",
        quote: '"Budget is ₹25k–₹40k. Payment terms TBD."',
        finding: "Preserves budget bounds · queues client approval before locking deliverable.",
      },
    ],
  },
];

export const ABOUT_DATA = {
  fullName: "Siddhant Yeole",
  handle: "@ysiddd",
  tagline: "CS @ VIT Pune ’30 · AI/ML, Mathematics, Startups & Sports",
  university: "Vishwakarma Institute of Technology, Pune",
  aspiration:
    "Working toward the intersection of foundational AI/mathematical research and deep-tech entrepreneurship.",
  pillars: [
    {
      id: "aiml",
      index: "01",
      label: "AI/ML & Math",
      title: "Foundational Intelligence & Math",
      body: "Digging beneath API abstractions into the mathematical principles behind machine learning, reasoning systems, and verifiable outputs.",
      tags: ["Machine Learning", "Linear Algebra", "Structured Outputs", "Research"],
    },
    {
      id: "systems",
      index: "02",
      label: "DSA & Systems",
      title: "Algorithms & Practical Software",
      body: "Sharpening data structures, algorithms, and computational problem-solving while shipping fast browser-native and full-stack software.",
      tags: ["Python", "TypeScript", "Data Structures", "WebAssembly"],
    },
    {
      id: "builds",
      index: "03",
      label: "3D & Web Craft",
      title: "Interactive Products on the Web",
      body: "Engineering tactile interfaces — from Three.js 3D architectures and particle systems to offline-first PWAs and live Pyodide runtimes.",
      tags: ["Three.js", "React 19", "FastAPI", "Cloudflare Workers"],
    },
    {
      id: "startups",
      index: "04",
      label: "Startups & Hackathons",
      title: "Deep-Tech & Case Competitions",
      body: "Energized by hackathons (CodeAstra India 2026 with team code_blooded), case competitions, product strategy, and zero-to-one building.",
      tags: ["Product Strategy", "CodeAstra ’26", "0→1 Execution", "Venture"],
    },
    {
      id: "sports",
      index: "05",
      label: "Sports Fanatic",
      title: "Cricket, Football, NBA, F1 & Tennis",
      body: "Outside software: tracking IPL match analytics, football tactics, NBA showdowns, F1 race weekends, and five-set tennis thrillers.",
      tags: ["Cricket / IPL", "Football", "NBA", "Formula 1", "Tennis"],
    },
  ],
  skills: [
    "Python",
    "TypeScript",
    "React",
    "Three.js / WebGL",
    "FastAPI",
    "Pyodide WASM",
    "Cloudflare Workers",
    "Docker",
    "AI / ML Foundations",
    "Data Structures",
  ],
};

export const CONTACT_DATA = {
  email: "yeole8siddhant@gmail.com",
  phoneRaw: "+919404696833",
  phoneFormatted: "+91 94046 96833",
  phoneMasked: "+91 ••••• •6833",
  location: "Pune, India",
  socials: [
    { id: "github", label: "GitHub", handle: "@ysiddd", href: "https://github.com/ysiddd" },
    { id: "x", label: "X / Twitter", handle: "@y__sidd", href: "https://x.com/y__sidd" },
    { id: "linkedin", label: "LinkedIn", handle: "in/y-sidd", href: "https://www.linkedin.com/in/y-sidd/" },
  ],
};

// RepoMentor-exact Bottom Summary Constellation Graph (clean independent branches, no cross-node links)
export const CONSTELLATION_GRAPH = {
  nodes: [
    // Root core
    { id: "siddhant", label: "ysidd.xyz", path: "/", type: "repository", parentId: null, technology: "Portfolio · Three.js", summary: "Siddhant Yeole — CS undergraduate at VIT Pune ’30 building AI tools, interactive 3D web experiences, and daily browser games.", actionType: "scroll", actionTarget: "#hero", actionLabel: "Back to top" },

    // Primary module hubs
    { id: "mod-builds", label: "builds/", path: "src/builds", type: "module", parentId: "siddhant", technology: "6 Shipped Apps", summary: "Six shipped web apps spanning Python runtimes, Three.js 3D models, transit PWAs, and AI scope workspaces.", actionType: "scroll", actionTarget: "#work", actionLabel: "View 3D Showcase" },
    { id: "mod-research", label: "ai-math/", path: "src/research", type: "module", parentId: "siddhant", technology: "ML · Algorithms", summary: "Exploring the mathematical foundations of AI/ML, structured reasoning, and algorithmic problem-solving.", actionType: "scroll", actionTarget: "#about", actionLabel: "Explore Pillars" },
    { id: "mod-craft", label: "webgl-craft/", path: "src/interactive", type: "module", parentId: "siddhant", technology: "Three.js · GLSL", summary: "Three.js shaders, Canvas 2D physics, particle fields, and tactile zero-clutter product design.", actionType: "scroll", actionTarget: "#work", actionLabel: "Open Projects" },
    { id: "mod-venture", label: "ventures/", path: "src/ventures", type: "module", parentId: "siddhant", technology: "0→1 Startups", summary: "Hackathons, case competitions, and zero-to-one product thinking with team code_blooded.", actionType: "scroll", actionTarget: "#about", actionLabel: "Explore Pillars" },
    { id: "mod-sports", label: "sports/", path: "src/athletics", type: "module", parentId: "siddhant", technology: "Cricket · Football · NBA · F1 · Tennis", summary: "Outside software: passionate follower of cricket, football, NBA basketball, Formula 1, and tennis.", actionType: "scroll", actionTarget: "#about", actionLabel: "Explore Pillars" },
    { id: "mod-contact", label: "connect/", path: "src/contact", type: "module", parentId: "siddhant", technology: "Pune · India", summary: "Always open to collaborating with builders, researchers, founders, and sports fans.", actionType: "scroll", actionTarget: "#contact", actionLabel: "Open Contact" },

    // Builds branch (6 shipped projects)
    { id: "node-devora", label: "Devora", path: "/devora/", type: "entry", parentId: "mod-builds", technology: "Python · Pyodide", summary: "Python for Engineers — step-by-step traces, Pyodide WASM runtime, and 219 problems.", actionType: "project", actionTarget: "devora", actionLabel: "Inspect Devora" },
    { id: "node-crickillion", label: "Crickillion", path: "/crickillion/", type: "entry", parentId: "mod-builds", technology: "Canvas 2D · Workers", summary: "Three daily IPL games with Canvas 2D visuals and Cricsheet 2008–2026 match data.", actionType: "project", actionTarget: "crickillion", actionLabel: "Inspect Crickillion" },
    { id: "node-campus", label: "VIT Pune 3D", path: "/campus/", type: "entry", parentId: "mod-builds", technology: "Three.js · WebGL", summary: "Bibwewadi 3D campus explorer across 15 curated views and Plan projection.", actionType: "project", actionTarget: "campus", actionLabel: "Inspect VIT 3D" },
    { id: "node-farecheck", label: "FareCheck", path: "/farecheck/", type: "entry", parentId: "mod-builds", technology: "PWA · Leaflet · OCR", summary: "Pune & Mumbai ride fare estimator with interactive maps and screenshot OCR.", actionType: "project", actionTarget: "farecheck", actionLabel: "Inspect FareCheck" },
    { id: "node-repomentor", label: "RepoMentor", path: "/repomentor/", type: "entry", parentId: "mod-builds", technology: "Three.js · React", summary: "GitHub codebase 3D constellation explorer with CodeMirror 6 and AI Mentor.", actionType: "project", actionTarget: "repomentor", actionLabel: "Inspect RepoMentor" },
    { id: "node-briefready", label: "BriefReady", path: "render.com", type: "entry", parentId: "mod-builds", technology: "FastAPI · React 19", summary: "Source-linked client brief & scope verifier built at CodeAstra India 2026.", actionType: "project", actionTarget: "briefready", actionLabel: "Inspect BriefReady" },

    // AI/Math branch
    { id: "f-ml", label: "ml-foundations", path: "research/ml", type: "file", parentId: "mod-research", technology: "Machine Learning", summary: "First-principles study of optimization, representations, and model behavior.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },
    { id: "f-linalg", label: "linear-algebra", path: "research/math", type: "file", parentId: "mod-research", technology: "Mathematics", summary: "Linear algebra, probability, and calculus foundations behind modern ML.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },
    { id: "f-dsa", label: "dsa-systems", path: "research/dsa", type: "file", parentId: "mod-research", technology: "Algorithms", summary: "Data structures, graph traversals, and practical computational efficiency.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },

    // WebGL/Craft branch
    { id: "f-three", label: "three-js", path: "craft/webgl", type: "file", parentId: "mod-craft", technology: "Three.js r172", summary: "Custom scenes, instanced geometries, camera choreography, and WebGL performance.", actionType: "scroll", actionTarget: "#work", actionLabel: "View 3D Showcase" },
    { id: "f-glsl", label: "glsl-shaders", path: "craft/shaders", type: "file", parentId: "mod-craft", technology: "GLSL", summary: "Additive Fresnel rim halos, radial particle glows, and atmospheric lighting.", actionType: "scroll", actionTarget: "#hero", actionLabel: "View Hero Core" },
    { id: "f-canvas", label: "canvas-2d", path: "craft/2d", type: "file", parentId: "mod-craft", technology: "Canvas 2D", summary: "Responsive visual simulations and fallback graphics engines.", actionType: "scroll", actionTarget: "#work", actionLabel: "View 3D Showcase" },
    { id: "f-wasm", label: "pyodide-wasm", path: "craft/runtime", type: "file", parentId: "mod-craft", technology: "WebAssembly", summary: "In-browser sandboxed execution runtimes without server latency.", actionType: "scroll", actionTarget: "#work", actionLabel: "View 3D Showcase" },

    // Ventures branch
    { id: "f-codeblooded", label: "code_blooded", path: "ventures/team", type: "file", parentId: "mod-venture", technology: "Hackathon Team", summary: "Engineering & product squad shipping rapid hackathon builds.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },
    { id: "f-vit", label: "VIT Pune '30", path: "edu/btech-cse", type: "file", parentId: "mod-venture", technology: "B.Tech CSE", summary: "B.Tech Computer Science & Engineering undergraduate in Pune, India.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },
    { id: "f-hackathons", label: "hackathons", path: "ventures/0-to-1", type: "file", parentId: "mod-venture", technology: "Product · Strategy", summary: "Case competitions, product teardowns, and zero-to-one venture sprints.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },

    // Sports branch (purely independent sports interests — not connected to Crickillion)
    { id: "f-cricket", label: "cricket", path: "sports/cricket", type: "file", parentId: "mod-sports", technology: "Cricket", summary: "Test matches, IPL strategy, pitch dynamics, and match analytics.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },
    { id: "f-football", label: "football", path: "sports/football", type: "file", parentId: "mod-sports", technology: "Football", summary: "Tactical setups, pressing systems, and European & international football.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },
    { id: "f-nba", label: "nba", path: "sports/nba", type: "file", parentId: "mod-sports", technology: "Basketball", summary: "NBA playoff series, shot selection, and spacing analytics.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },
    { id: "f-f1", label: "formula-1", path: "sports/f1", type: "file", parentId: "mod-sports", technology: "Motorsport", summary: "Race strategy, tire degradation windows, and qualifying telemetry.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },
    { id: "f-tennis", label: "tennis", path: "sports/tennis", type: "file", parentId: "mod-sports", technology: "Tennis", summary: "Grand Slam rallies, surface shifts, and five-set momentum swings.", actionType: "scroll", actionTarget: "#about", actionLabel: "Read About" },

    // Connect branch
    { id: "f-email", label: "email", path: "yeole8siddhant@gmail.com", type: "file", parentId: "mod-contact", technology: "Direct Mail", summary: "Direct email contact for collaborations and engineering roles.", actionType: "scroll", actionTarget: "#contact", actionLabel: "Go to Contact" },
    { id: "f-github", label: "github.com/ysiddd", path: "git/@ysiddd", type: "file", parentId: "mod-contact", technology: "GitHub", summary: "Open-source repositories and live deployments.", actionType: "href", actionTarget: "https://github.com/ysiddd", actionLabel: "Open GitHub ↗", external: true },
    { id: "f-x", label: "x.com/y__sidd", path: "social/@y__sidd", type: "file", parentId: "mod-contact", technology: "X / Twitter", summary: "Thoughts on AI, engineering builds, and sports.", actionType: "href", actionTarget: "https://x.com/y__sidd", actionLabel: "Open X ↗", external: true },
    { id: "f-linkedin", label: "in/y-sidd", path: "linkedin/y-sidd", type: "file", parentId: "mod-contact", technology: "LinkedIn", summary: "Education, background, and professional updates.", actionType: "href", actionTarget: "https://www.linkedin.com/in/y-sidd/", actionLabel: "Open LinkedIn ↗", external: true },
  ],
  edges: [
    // Root -> module hubs
    ["siddhant", "mod-builds", "contains"],
    ["siddhant", "mod-research", "contains"],
    ["siddhant", "mod-craft", "contains"],
    ["siddhant", "mod-venture", "contains"],
    ["siddhant", "mod-sports", "contains"],
    ["siddhant", "mod-contact", "contains"],
    // builds/ -> projects
    ["mod-builds", "node-devora", "contains"],
    ["mod-builds", "node-crickillion", "contains"],
    ["mod-builds", "node-campus", "contains"],
    ["mod-builds", "node-farecheck", "contains"],
    ["mod-builds", "node-repomentor", "contains"],
    ["mod-builds", "node-briefready", "contains"],
    // ai-math/ -> independent leaves
    ["mod-research", "f-ml", "contains"],
    ["mod-research", "f-linalg", "contains"],
    ["mod-research", "f-dsa", "contains"],
    // webgl-craft/ -> independent leaves
    ["mod-craft", "f-three", "contains"],
    ["mod-craft", "f-glsl", "contains"],
    ["mod-craft", "f-canvas", "contains"],
    ["mod-craft", "f-wasm", "contains"],
    // ventures/ -> independent leaves
    ["mod-venture", "f-codeblooded", "contains"],
    ["mod-venture", "f-vit", "contains"],
    ["mod-venture", "f-hackathons", "contains"],
    // sports/ -> independent leaves
    ["mod-sports", "f-cricket", "contains"],
    ["mod-sports", "f-football", "contains"],
    ["mod-sports", "f-nba", "contains"],
    ["mod-sports", "f-f1", "contains"],
    ["mod-sports", "f-tennis", "contains"],
    // connect/ -> independent leaves
    ["mod-contact", "f-email", "contains"],
    ["mod-contact", "f-github", "contains"],
    ["mod-contact", "f-x", "contains"],
    ["mod-contact", "f-linkedin", "contains"],
  ],
};

export const QUICK_ROUTES = [
  { name: "Top — 3D Singularity Hero", desc: "Scroll back to the interactive particle field", path: "#hero", scrollTarget: "#hero", keywords: "home hero top particle 3d singularity" },
  { name: "Work — 3D Project Monoliths", desc: "Explore all 6 shipped projects in the 3D carousel", path: "#work", scrollTarget: "#work", keywords: "work projects showcase 3d monoliths" },
  { name: "About — Siddhant Yeole", desc: "VIT Pune ’30 · AI/ML, Math, Startups & Sports", path: "#about", scrollTarget: "#about", keywords: "about siddhant yeole vit pune skills linkedin bio sports" },
  { name: "Universe — RepoMentor Constellation", desc: "Sleek RepoMentor-style interactive 3D summary map", path: "#constellation", scrollTarget: "#constellation", keywords: "constellation universe graph repomentor map" },
  { name: "Contact — Reach Out", desc: "Email, masked phone reveal, GitHub, X, LinkedIn", path: "#contact", scrollTarget: "#contact", keywords: "contact email phone github twitter x linkedin" },
  { name: "Devora — Home", desc: "Interactive Python lessons & observatory", path: "/devora/", href: "./devora/", external: false, keywords: "devora python lessons observatory units" },
  { name: "Devora — Learning Paths", desc: "Units I–III curriculum for Programming for Engineers", path: "/devora/paths/", href: "./devora/paths/", external: false, keywords: "devora paths curriculum units python" },
  { name: "Devora — Practice Library", desc: "219 interactive Python practice problems", path: "/devora/practice/", href: "./devora/practice/", external: false, keywords: "devora practice problems exercises" },
  { name: "Devora — Python Runtime", desc: "Browser-based Python runner powered by Pyodide", path: "/devora/python/", href: "./devora/python/", external: false, keywords: "devora python pyodide compiler runtime" },
  { name: "Crickillion — Games Hub", desc: "Shared account hub & daily IPL cricket scorecard", path: "/crickillion/", href: "./crickillion/", external: false, keywords: "crickillion ipl cricket hub home sign in" },
  { name: "Crickillion — Daily Over", desc: "Name the rarest IPL cricket player in six balls", path: "/daily-over/", href: "./daily-over/", external: false, keywords: "crickillion daily over ipl cricket trivia game" },
  { name: "Crickillion — Higher or Lower", desc: "Five close IPL cricket player stat comparisons", path: "/higher-or-lower/", href: "./higher-or-lower/", external: false, keywords: "crickillion higher lower stats ipl cricket game" },
  { name: "Crickillion — Career Path", desc: "Guess the mystery IPL cricket player from franchise clues", path: "/career-path/", href: "./career-path/", external: false, keywords: "crickillion career path franchise ipl cricket game" },
  { name: "VIT Pune 3D Campus — Overview", desc: "Interactive 3D exterior model of Bibwewadi campus (15 views)", path: "/campus/", href: "./campus/", external: false, keywords: "campus vit pune bibwewadi 3d threejs explorer" },
  { name: "VIT Pune 3D Campus — Main Lawn", desc: "Jump directly to the Bibwewadi main lawn view", path: "/campus/#lawn", href: "./campus/#lawn", external: false, keywords: "campus vit pune lawn view" },
  { name: "VIT Pune 3D Campus — Library & CSE", desc: "Jump directly to Library and CSE wing view", path: "/campus/#library", href: "./campus/#library", external: false, keywords: "campus vit pune library cse" },
  { name: "VIT Pune 3D Campus — Canteen 1", desc: "Jump directly to Canteen 1 view", path: "/campus/#canteen-1", href: "./campus/#canteen-1", external: false, keywords: "campus vit pune canteen" },
  { name: "FareCheck — Ride Fare Estimator", desc: "Estimate Pune & Mumbai transport fares and compare ride quotes", path: "/farecheck/", href: "https://ysidd.xyz/farecheck/", external: true, keywords: "farecheck pune mumbai ola uber rapido fare map ocr" },
  { name: "FareCheck — GitHub Repository", desc: "FareCheck college project source repository", path: "github.com/ysiddd/farecheck", href: "https://github.com/ysiddd/farecheck", external: true, keywords: "farecheck github source repo" },
  { name: "RepoMentor AI — Interactive 3D Demo", desc: "Offline-ready 43-node constellation, CodeMirror & AI Mentor demo", path: "/repomentor/#/explore/demo", href: "./repomentor/#/explore/demo", external: false, keywords: "repomentor demo constellation threejs codemirror" },
  { name: "RepoMentor AI — Landing", desc: "Portfolio-hosted introduction to RepoMentor AI", path: "/repomentor/", href: "./repomentor/", external: false, keywords: "repomentor ai 3d constellation codebase explorer" },
  { name: "RepoMentor AI — Live Analysis", desc: "Open the hosted app to analyze any GitHub repository", path: "y8sidd.github.io", href: "https://y8sidd.github.io/", external: true, keywords: "repomentor analyze live repository github" },
  { name: "RepoMentor AI — GitHub Repository", desc: "Source code & Cloudflare Worker backend", path: "github.com/y8sidd/y8sidd.github.io", href: "https://github.com/y8sidd/y8sidd.github.io", external: true, keywords: "repomentor github y8sidd source repo" },
  { name: "BriefReady — Live Workspace", desc: "Turn a client request into an editable project brief", path: "briefready-codeastra.onrender.com", href: "https://briefready-codeastra.onrender.com/", external: true, keywords: "briefready project brief codeastra live render" },
  { name: "BriefReady — GitHub Repository", desc: "Client request review workspace (CodeAstra India 2026)", path: "github.com/ysiddd/briefready-codeastra", href: "https://github.com/ysiddd/briefready-codeastra", external: true, keywords: "briefready codeastra github fastapi react repo" },
];
