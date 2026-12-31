'use strict';
const $ = (selector, base = document) => base.querySelector(selector);
const $$ = (selector, base = document) => [...base.querySelectorAll(selector)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const icon = (id) => `<svg aria-hidden="true"><use href="#glyph-${id}"/></svg>`;
const safe = (text) =>
  String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const works = [
  {
    id: 'devora',
    name: 'Devora',
    type: 'Education',
    url: './devora/',
    color: '#c4b3fa',
    summary: 'A hands-on Python course for engineering students, with 61 lessons across six units.',
    stack: ['React', 'TypeScript', 'WebAssembly', 'Python', 'NumPy'],
    build:
      'Read a lesson, edit the example and run it in the same tab. Pyodide runs Python in a background worker so the page stays responsive.',
  },
  {
    id: 'crickillion',
    name: 'Crickillion',
    type: 'Games',
    url: 'https://ysidd.xyz/crickillion/',
    color: '#97a9ff',
    summary: 'Eight daily IPL games about players, lineups and the matches that made them.',
    stack: ['JavaScript', 'Python', 'Cloudflare Workers', 'CSS'],
    build:
      'Python turns match records into puzzles. A Cloudflare Worker scores each guess and keeps the answers hidden until the next set arrives at midnight in India.',
  },
  {
    id: 'campus',
    name: 'VIT Pune 3D',
    type: '3D web',
    url: './campus/',
    color: '#bfde98',
    summary: 'An interactive 3D map of VIT Pune’s Bibwewadi campus, from the main lawn to the library steps.',
    stack: ['Blender', 'Python', 'WebGL', 'JavaScript'],
    build:
      'Python scripts assemble the buildings and paths in Blender. Fly around the model in WebGL or jump straight to a labelled landmark.',
  },
  {
    id: 'foundry',
    name: 'Foundry',
    type: 'AI',
    url: './foundry/',
    source: 'https://github.com/ysiddd/lostnfound',
    color: '#f5c989',
    summary: 'A lost and found for schools where teachers can reunite students with missing belongings.',
    stack: ['React', 'TypeScript', 'Cloudflare Workers', 'SQLite', 'Vite'],
    build:
      'Report a find with a photo or a voice note. Sarvam helps interpret the clues, then a teacher checks the possible matches before handing the item back.',
  },
  {
    id: 'repomentor',
    name: 'RepoMentor',
    type: '3D web',
    url: './repomentor/#/explore/demo',
    source: 'https://github.com/y8sidd/y8sidd.github.io',
    color: '#a3c9ff',
    summary: 'A 3D map of a GitHub repository that shows which files depend on each other.',
    stack: ['Three.js', 'React', 'TypeScript', 'WebGL'],
    build:
      'Follow an import through the constellation, open the code alongside it and ask a question. The answers point back to the relevant files.',
  },
  {
    id: 'farecheck',
    name: 'FareCheck',
    type: 'Tools',
    url: 'https://ysidd.xyz/farecheck/',
    source: 'https://github.com/ysiddd/farecheck',
    color: '#88d7c1',
    summary: 'Compare Pune and Mumbai ride quotes against the estimated meter fare for the same trip.',
    stack: ['TypeScript', 'React', 'Leaflet', 'Vite'],
    build:
      'Plot a route on the map. Local rate tables turn the distance into an estimate, and you can compare it with quotes typed in or read from screenshots.',
  },
  {
    id: 'briefready',
    name: 'BriefReady',
    type: 'AI',
    url: 'https://briefready-codeastra.onrender.com/',
    source: 'https://github.com/ysiddd/briefready-codeastra',
    color: '#ffa6a0',
    summary:
      'A tool that turns a client message into an editable project brief, with a source for every requirement.',
    stack: ['React', 'TypeScript', 'FastAPI', 'Docker', 'Python'],
    build:
      'FastAPI links each proposed deliverable to the original wording. Review the suggestions, flag open questions and export the brief.',
  },
];
// Project visits always open the actual app, including from localhost and file previews.
for (const w of works) w.url = new URL(w.url, 'https://ysidd.xyz/').href;
const skills = {
  Python: [
    'python',
    '#3676ac',
    'Python turns cricket scorecards into daily puzzles and builds the geometry for the VIT Pune campus map.',
  ],
  TypeScript: [
    'typescript',
    '#3178c6',
    'Shared types keep lesson editors, report forms and API responses in sync.',
  ],
  JavaScript: [
    'javascript',
    '#ae7900',
    'JavaScript drives the camera on the campus map, handles game controls and moves the project covers on this page.',
  ],
  React: [
    'react',
    '#0989ae',
    'Reusable components power the lesson editor in Devora and the reporting flow in Foundry.',
  ],
  CSS: [
    'css',
    '#7955b5',
    'Responsive layouts fit eight IPL games onto small screens, with keyboard focus and motion that respects device settings.',
  ],
  'Three.js': [
    'threedotjs',
    '',
    'Scene graphs and camera controls turn a tree of files into a constellation you can explore.',
  ],
  WebGL: [
    'webgl',
    '#ad3430',
    'Real-time views let people explore a place or a codebase from different angles.',
  ],
  Blender: [
    'blender',
    '#e38630',
    'The campus model takes shape here, from the slope of the terrain to the paths between buildings.',
  ],
  Leaflet: ['leaflet', '#639936', 'An interactive map gives a ride estimate a concrete route and distance.'],
  FastAPI: [
    'fastapi',
    '#008b77',
    'Python endpoints turn a client message into structured requirements linked to their source.',
  ],
  'Cloudflare Workers': [
    'cloudflareworkers',
    '#da7217',
    'Workers handle game scoring, account sessions and classroom workflows.',
  ],
  SQLite: ['sqlite', '#25729e', 'Relational storage for registered belongings and handover records.'],
  Docker: [
    'docker',
    '#1682cc',
    'A container packages the web client and API so the same setup runs across deployments.',
  ],
  Vite: ['vite', '#9362df', 'Fast local iteration and static builds for browser projects.'],
  WebAssembly: [
    'webassembly',
    '#6755d9',
    'A browser-based Python runtime keeps the editor close to each lesson.',
  ],
  NumPy: [
    'numpy',
    '#4874ba',
    'Array operations and the maths behind the machine learning concepts I’m studying.',
  ],
};
const journey = [
  {
    date: 'Dec 2026',
    title: 'Sarvam Year End Hackathon',
    role: 'Foundry · School lost and found',
    icon: 'scan-line',
    project: 'foundry',
    text: 'How can someone return a lost item without seeing a student register? CampusFind AI grew into Foundry, where anyone can report a find and a teacher verifies the owner.',
    link: ['First build note on X', 'https://x.com/y__sidd/status/2136528462789906543'],
  },
  {
    date: 'Dec 2026',
    title: 'CodeAstra India',
    role: 'Team lead · code_blooded',
    icon: 'trophy',
    project: 'briefready',
    text: 'Our four-person team built BriefReady for the gap between a client’s first message and a clear scope of work. Each requirement points back to the words that prompted it.',
  },
  {
    date: 'Dec 2026',
    title: 'BlinC Workshop',
    role: 'Entrepreneurship · IIT Bombay',
    icon: 'lightbulb',
    text: 'What does it take to turn an idea into a startup? The BlinC workshop at IIT Bombay explored the early decisions behind building a business.',
  },
  {
    date: 'Dec 2026',
    title: 'My2027: Make It Happen Night',
    role: 'Workshop · Google Student Ambassador',
    icon: 'sparkles',
    text: 'Small edits to a prompt can change the picture entirely. This workshop explored how word choice shapes an image as it’s generated.',
  },
  {
    date: 'Nov 2026',
    title: 'VIT Code Apex 3.0',
    role: 'Participant · Team Code Blooded',
    icon: 'code-xml',
    project: 'repomentor',
    text: 'Our team built RepoMentor to make unfamiliar code easier to navigate. Following a dependency opens the file without losing sight of the rest of the project.',
  },
  {
    date: 'Sep 2026 – Present',
    title: 'Vishwakarma Institute of Technology',
    role: 'B.Tech · Pune · Class of 2030',
    icon: 'graduation-cap',
    project: 'campus',
    text: 'Computer science at VIT Pune brings together programming, calculus and linear algebra. Outside class, the focus is on data structures in C++ and the maths behind machine learning.',
  },
];

const skillIcon = (name) =>
  `<span class="tech" style="--brand:${skills[name][1] || 'currentColor'}">${icon('brand-' + skills[name][0])}</span>`;

// The printed shortcuts only apply while the pad itself has focus.
const skillNames = Object.keys(skills);
const shortcuts = '1234QWERASDFZXCV';
const pad = $('#tools');
pad.innerHTML = skillNames
  .map(
    (name, i) =>
      `<button data-select="${name}" aria-label="${name}" aria-pressed="false" aria-keyshortcuts="${shortcuts[i]}" data-tip="${name}">
    <span class="key-face" data-letter="${shortcuts[i]}">${skillIcon(name)}</span></button>`,
  )
  .join('');
const keys = $$('button', pad);
const skillNote = $('#skill-note');
function showSkill(name, focus = false) {
  const next = skillNames.indexOf(name);
  if (next < 0) return;
  const current = keys.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
  if (focus) keys[next].focus({ preventScroll: true });
  if (next === current) return;
  keys.forEach((b, i) => {
    b.setAttribute('aria-pressed', i === next);
    b.tabIndex = next === i ? 0 : -1;
  });
  const relevant = works.filter((w) => w.stack.includes(name));
  skillNote.innerHTML = `<h3>${skillIcon(name)}<strong>${name}</strong></h3>
    <p>${skills[name][2]}</p>
    <div class="used-in"><h4>Used in</h4><div>${relevant
      .map(
        (w) => `<button class="text-link" data-project="${w.id}">${w.name} ${icon('arrow-up-right')}</button>`,
      )
      .join('')}</div></div>`;
  if (!motion.matches && current >= 0) {
    skillNote.getAnimations().forEach((a) => a.cancel());
    skillNote.animate(
      [
        { opacity: 0.35, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 180, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
  }
}
showSkill(skillNames[0]);
pad.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const i = keys.indexOf(e.target);
  if (i < 0) return;
  const shortcut = e.key.length === 1 ? shortcuts.indexOf(e.key.toUpperCase()) : -1;
  const next = {
    ArrowLeft: i - 1,
    ArrowRight: i + 1,
    ArrowUp: i - 4,
    ArrowDown: i + 4,
    Home: 0,
    End: keys.length - 1,
  }[e.key];
  if (next === undefined && shortcut < 0) return;
  e.preventDefault();
  showSkill(skillNames[((next ?? shortcut) + keys.length) % keys.length], true);
});
$$('[data-key-step]').forEach(
  (btn) =>
    (btn.onclick = () => {
      const i = keys.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
      showSkill(skillNames[(i + keys.length + Number(btn.dataset.keyStep)) % keys.length]);
    }),
);

function openProject(id, direction = 0) {
  const index = works.findIndex((p) => p.id === id);
  const p = works[index];
  if (!p) return;
  const hash = '#project-' + id;
  if (location.hash !== hash) {
    if (location.hash.startsWith('#project-')) history.replaceState(history.state, '', hash);
    else history.pushState({ projectFromPage: true }, '', hash);
  }
  const toApp = `href="${p.url}" target="_blank" rel="noopener"`;
  const focused = document.activeElement?.dataset.step;
  const opened = panel.open;
  panel.style.setProperty('--tint', p.color);
  panel.dataset.projectId = id;
  $('.panel-inner').innerHTML = `<div class="line panel-head">
      <div class="case-nav">
        <button class="icon" data-step="-1" aria-label="Previous project">${icon('arrow-left')}</button>
        <span>${index + 1} / ${works.length}</span>
        <button class="icon" data-step="1" aria-label="Next project">${icon('arrow-right')}</button>
      </div>
      <div class="case-actions">
        <button class="share icon" aria-label="Copy project link" data-tip="Copy link">${icon('link-2')}</button>
        <button class="icon dismiss" aria-label="Close details">${icon('x')}</button>
      </div>
    </div>
    <article class="case">
      <a class="preview-stage" ${toApp} tabindex="-1" aria-label="Visit ${safe(p.name)}">
        <img class="full-preview" src="assets/portfolio/previews/${p.id}.webp" alt="${safe(p.name)} interface" width="1344" height="846" draggable="false">
      </a>
      <a class="visit" ${toApp}>Visit project ${icon('arrow-up-right')}</a>
      <div class="case-copy">
      <div class="case-intro"><h2 id="panel-title">${safe(p.name)}<span aria-hidden="true"></span></h2><p>${safe(p.summary)}</p></div>
      <div class="how"><h3>How it works</h3><p>${safe(p.build)}</p></div>
      <div class="case-tools"><h3>Built with</h3>
        <ul>${p.stack.map((t) => `<li><button data-skill="${t}" aria-label="See ${t} skill">${skillIcon(t)}${t}</button></li>`).join('')}</ul>
      </div>
      </div>
    </article>`;
  if (!opened) panel.showModal();
  panel.scrollTop = 0;
  $(focused ? '[data-step="' + focused + '"]' : '.dismiss', panel).focus({ preventScroll: true });
  $('.dismiss', panel).onclick = () => panel.close();
  $('.share', panel).onclick = (e) => copyText(e.currentTarget, location.href, 'Link copied');
  $$('[data-step]', panel).forEach((btn) => (btn.onclick = () => stepProject(Number(btn.dataset.step))));
  if (opened && direction && !motion.matches) {
    $('.case', panel).animate(
      [
        { opacity: 0.33, transform: 'translateX(' + direction * 16 + 'px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
  }
}
function stepProject(step) {
  const i = works.findIndex((p) => p.id === panel.dataset.projectId);
  openProject(works[(i + step + works.length) % works.length].id, step);
}
