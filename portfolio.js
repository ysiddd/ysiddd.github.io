'use strict';
const root = document.documentElement;
const panel = $('#panel'),
  palette = $('#palette'),
  menu = $('#menu');
const email = 'yeole8siddhant@gmail.com';
const isiOS = /Mac|iPhone|iPad/.test(navigator.platform);
$('kbd').textContent = isiOS ? '⌘ K' : 'Ctrl K';
$('.search').ariaLabel = 'Search portfolio, ' + $('kbd').textContent;
$('#year').textContent = new Date().getFullYear();
const clockFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
function time() {
  const now = new Date(),
    local = new Date(+now + 19800000);
  const h = local.getUTCHours(),
    m = local.getUTCMinutes();
  $('#watch').style.setProperty('--hour', 30 * h + m * 0.5 + 'deg');
  $('#watch').style.setProperty('--min', 6 * m + 'deg');
  $('#clock').dateTime = now.toISOString();
  $('#clock').textContent = clockFormat.format(now) + ' IST';
}
time();
setInterval(time, 15000);

function labelTheme() {
  const dark = root.dataset.theme === 'dark';
  const next = dark ? 'light' : 'dark';
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon');
  $('#theme').ariaLabel = 'Switch to ' + next + ' mode';
  $('#theme').title = $('#theme').ariaLabel;
}
function changeTheme(event) {
  const toggle = () => {
    root.toggleAttribute('data-theme-switching', true);
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    labelTheme();
    void root.offsetWidth;
    requestAnimationFrame(() => root.removeAttribute('data-theme-switching'));
    try {
      localStorage.setItem('ysidd.theme', root.dataset.theme);
    } catch {}
  };
  if (!document.startViewTransition || motion.matches) return toggle();
  const rect = $('#theme').getBoundingClientRect();
  const x = event?.clientX || rect.x + rect.width / 2,
    y = event?.clientY || rect.y + rect.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const transition = document.startViewTransition(toggle);
  transition.ready
    .then(() =>
      root.animate(
        {
          clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
        },
        { duration: 440, easing: 'cubic-bezier(.32,.8,.32,1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {});
}
labelTheme();
$('#theme').onclick = changeTheme;

function moreAbout(open) {
  const bio = $('#bio'),
    more = $('#more');
  more.ariaExpanded = String(open);
  more.innerHTML = (open ? 'Less about me' : 'More about me') + icon(open ? 'minus' : 'plus');
  revealBlock(bio, open);
  if (open && !motion.matches)
    $('article', bio).forEach((el, i) =>
      el.animate(
        [
          { opacity: 0, transform: 'translateY(-7px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 235, delay: i * 40, fill: 'backwards', easing: 'cubic-bezier(.22,1,.36,1)' },
      ),
    );
}
$('#more').onclick = () => moreAbout($('#bio').hidden);
$('[data-education]').onclick = (e) => {
  e.preventDefault();
  goToEvent(journey.length - 1);
};
const navLinks = $$('nav a');
const menuLinks = $('#mobile-nav');
menuLinks.innerHTML = navLinks
  .map((a) => `<a href="${a.hash}">${a.textContent}${icon('arrow-down-right')}</a>`)
  .join('');
function toggleMenu(open) {
  menuLinks.hidden = !open;
  menu.ariaExpanded = String(open);
  menu.ariaLabel = open ? 'Close navigation' : 'Open navigation';
  menu.innerHTML = icon(open ? 'x' : 'menu');
}
menu.onclick = () => toggleMenu(menuLinks.hidden);
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target) && !menuLinks.hidden) toggleMenu(false);
});
function ink(link) {
  const underline = $('#ink');
  underline.style.transform = `translateX(${link.offsetLeft}px) scaleX(${link.offsetWidth})`;
}
navLinks.forEach((link) => (link.onpointerenter = () => ink(link)));
$('nav').onpointerleave = () => ink($('nav [aria-current]'));
const sections = navLinks.map((a) => $(a.hash));
const progress = $('#read-progress');
let waiting = false;
let destination = location.hash;
function selectSection(hash) {
  destination = hash;
  onScroll();
}
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (link) selectSection(link.hash);
});
// At the bottom of a large viewport, Skills and Contact can share a scroll position.
for (const type of ['touchmove', 'wheel'])
  addEventListener(
    type,
    () => {
      destination = '';
    },
    { passive: true },
  );
document.addEventListener('keydown', (e) => {
  if (
    ['PageUp', 'PageDown', 'End', 'Home', 'ArrowUp', 'ArrowDown'].includes(e.key) &&
    !panel.open &&
    !palette.open
  )
    destination = '';
});
function syncNav() {
  waiting = false;
  const max = root.scrollHeight - innerHeight;
  let index = sections.findLastIndex((el) => el.getBoundingClientRect().top <= innerHeight * 0.32);
  if (scrollY >= max - 2) {
    const intended = navLinks.findIndex((a) => a.hash === destination);
    index =
      intended >= 0 && sections[intended].getBoundingClientRect().top >= -2 ? intended : sections.length - 1;
  }
  index = Math.max(index, 0);
  navLinks.forEach((a, i) => {
    if (i === index) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
  ink(navLinks[index]);
  progress.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / Math.max(1, max)))})`;
}
function onScroll() {
  if (!waiting) {
    waiting = true;
    requestAnimationFrame(syncNav);
  }
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
new ResizeObserver(onScroll).observe(document.body);
document.fonts.ready.then(syncNav);
syncNav();

const timeouts = new WeakMap();
async function copyText(btn, text, label) {
  const isEmail = btn.classList.contains('copy');
  clearTimeout(timeouts.get(btn));
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {}
  if (!ok) {
    window.prompt('Copy this ' + (isEmail ? 'email address' : 'link'), text);
    return;
  }
  $('#announce').textContent = label;
  btn.classList.add('feedback');
  btn.innerHTML = icon('check');
  btn.dataset.tip = label;
  timeouts.set(
    btn,
    setTimeout(() => {
      btn.classList.remove('feedback');
      btn.dataset.tip = isEmail ? 'Copy email' : 'Copy link';
      btn.innerHTML = isEmail ? icon('copy') : icon('link-2');
      $('#announce').textContent = '';
    }, 1800),
  );
}
$$('.copy').forEach((btn) => (btn.onclick = () => copyText(btn, email, 'Email copied')));
panel.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    stepProject(e.key === 'ArrowRight' ? 1 : -1);
  }
});
// A horizontal swipe changes projects. A tap still follows the thumbnail link.
let previewTouch;
panel.addEventListener('pointerdown', (e) => {
  previewTouch =
    e.pointerType === 'touch' && e.isPrimary && e.target.closest('.preview-stage')
      ? { id: e.pointerId, x: e.clientX, y: e.clientY }
      : null;
});
panel.addEventListener('pointercancel', () => (previewTouch = null));
panel.addEventListener('pointerup', (e) => {
  if (!previewTouch || previewTouch.id !== e.pointerId) return;
  const dx = e.clientX - previewTouch.x,
    dy = e.clientY - previewTouch.y;
  previewTouch = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > 1.35 * Math.abs(dy)) {
    e.preventDefault();
    stepProject(-Math.sign(dx));
  }
});
for (const dialog of [panel, palette]) {
  dialog.addEventListener('click', (e) => {
    const r = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      dialog.close();
  });
}
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-project],[data-skill],[data-select]');
  if (!target) return;
  e.preventDefault();
  if (target.dataset.project) openProject(target.dataset.project);
  else if (target.dataset.select) showSkill(target.dataset.select, true);
  else goToSkill(target.dataset.skill);
});
// Replace the project entry when a visitor follows a link from inside a preview.
// Otherwise closing the dialog would restore the previous scroll position.
function goToSkill(name) {
  if (panel.open) {
    history.replaceState(null, '', '#skills');
    panel.close();
  } else if (location.hash !== '#skills') {
    history.pushState(null, '', '#skills');
  }
  showSkill(name, true);
  selectSection('#skills');
  $('#skills').scrollIntoView();
}
function openHash() {
  const hash = location.hash;
  if (hash.startsWith('#project-')) openProject(hash.slice(9));
  else {
    if (panel.open && $('.case', panel)) panel.close();
    selectSection(hash);
  }
  if (['#work', '#constellation'].includes(hash)) $('#projects').scrollIntoView();
}
panel.addEventListener('close', () => {
  if (panel.open || !location.hash.startsWith('#project-')) return;
  if (history.state?.projectFromPage) history.back();
  else history.replaceState(null, '', location.pathname + location.search);
});
addEventListener('hashchange', openHash);
openHash();

const find = $('#find'),
  matches = $('#matches');
const commands = [
  ...navLinks.map((a, i) => ({
    label: a.textContent,
    group: 'Section',
    icon: ['compass', 'layers-3', 'award', 'code-xml', 'mail'][i],
    run: () => a.click(),
  })),
  {
    label: 'More about me',
    group: 'Profile',
    keys: 'interests education sport maths learning',
    icon: 'book-open',
    run: () => {
      moreAbout(true);
      $('#bio').scrollIntoView({ block: 'center' });
    },
  },
  {
    label: 'GitHub activity',
    group: 'Section',
    icon: 'brand-github',
    run: () => $('#activity').scrollIntoView(),
  },
  { label: 'Switch theme', group: 'Action', icon: 'sun', keys: 'dark light mode', run: () => changeTheme() },
  {
    label: 'Copy email',
    group: 'Action',
    icon: 'copy',
    run: () => {
      const btn = $('#contact .copy');
      btn.scrollIntoView({ block: 'center' });
      btn.click();
    },
  },
  ...works.map((w) => ({
    label: w.name,
    keys: w.stack.join(' ') + ' ' + w.summary,
    group: 'Project',
    icon: 'panels-top-left',
    run: () => openProject(w.id),
  })),
  ...Object.keys(skills).map((label) => ({
    label,
    group: 'Skill',
    icon: 'code-xml',
    run: () => goToSkill(label),
  })),
  ...journey.map((j, i) => ({
    label: j.title,
    keys: j.role,
    group: 'Experience',
    icon: j.icon,
    run: () => {
      goToEvent(i);
    },
  })),
];
let selected = 0,
  results = [];
function highlight(i, scroll = true) {
  if (!results.length) return;
  selected = (i + results.length) % results.length;
  const items = $$('button', matches);
  items.forEach((b, n) => b.setAttribute('aria-selected', n === selected));
  find.setAttribute('aria-activedescendant', items[selected].id);
  if (scroll) items[selected].scrollIntoView({ block: 'nearest', behavior: 'instant' });
}
function runCommand(index) {
  if (!results[index]) return;
  palette.close();
  const action = results[index];
  if (panel.open && action.group !== 'Project' && action.group !== 'Skill') {
    // Avoid the history back step racing the section selected in search.
    if (history.state?.projectFromPage) {
      addEventListener('popstate', () => requestAnimationFrame(action.run), { once: true });
      panel.close();
      return;
    }
    history.replaceState(null, '', location.pathname + location.search);
    panel.close();
  }
  action.run();
}
function search() {
  const query = find.value.toLowerCase().trim();
  results = commands.filter((c) => [c.label, c.keys, c.group].join(' ').toLowerCase().includes(query));
  if (query)
    results.sort(
      (a, b) =>
        Number(b.label.toLowerCase().startsWith(query)) - Number(a.label.toLowerCase().startsWith(query)),
    );
  find.removeAttribute('aria-activedescendant');
  matches.innerHTML =
    results
      .map(
        (c, i) =>
          `<button tabindex="-1" role="option" id="res-${i}">${icon(c.icon)}<span>${c.label}</span><small>${c.group}</small></button>`,
      )
      .join('') || '<p>No results. Try “Python” or “campus”.</p>';
  $$('button', matches).forEach((btn, i) => {
    btn.onclick = () => runCommand(i);
    btn.onpointermove = () => {
      if (selected !== i) highlight(i, false);
    };
  });
  matches.scrollTop = 0;
  highlight(0, false);
}
function launch() {
  toggleMenu(false);
  find.value = '';
  search();
  palette.showModal();
  find.focus();
}
$('.search').onclick = launch;
$('.escape').onclick = () => palette.close();
find.oninput = search;
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    return palette.open ? palette.close() : launch();
  }
  if (e.key === 'Escape' && !menuLinks.hidden) {
    toggleMenu(false);
    menu.focus();
  }
  if (palette.open) {
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) e.preventDefault();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') highlight(selected + (e.key === 'ArrowDown' ? 1 : -1));
    if (e.key === 'Enter' && e.target === find && !e.isComposing) runCommand(selected);
    if (e.key === 'Enter' && e.target !== find) e.target.click();
    if (e.key === 'Escape') palette.close();
  } else if (
    !panel.open &&
    e.key === '/' &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.target.closest('textarea,input,[contenteditable]')
  ) {
    e.preventDefault();
    launch();
  }
});

// Drafts stay in this tab until the visitor opens their mail app.
const envelope = $('.envelope');
const letter = $('#letter');
const note = $('#note');
function fold(open) {
  envelope.setAttribute('aria-expanded', String(open));
  envelope.hidden = open;
  letter.hidden = !open;
  const shown = open ? letter : envelope;
  if (!motion.matches) {
    shown.getAnimations().forEach((a) => a.cancel());
    shown.animate(
      [
        {
          opacity: 0,
          transform: open ? 'translateY(30px) rotate(4deg) scale(.9)' : 'translateY(-12px) scale(.95)',
        },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
  }
  if (open) note.focus();
  else envelope.focus({ preventScroll: true });
}
envelope.onclick = () => fold(true);
$('.icon', letter).onclick = () => fold(false);
letter.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') fold(false);
});
function prepareDraft() {
  const message = 'Hey siddhant,\n\n' + note.value.trim().replace(/[\ud800-\udfff]/gu, '�');
  $('#counter').textContent = note.value.length + ' / ' + note.maxLength;
  $('#draft').href = 'mailto:' + email + '?body=' + encodeURIComponent(message);
}
note.oninput = prepareDraft;
prepareDraft();
