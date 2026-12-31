'use strict';

// Covers share a square artboard. Each cover opens its project preview.
function coverArt(id) {
  const art = (markup) => `<svg class="art" viewBox="0 0 320 320" aria-hidden="true">${markup}</svg>`;
  switch (id) {
    case 'devora':
      return `<b>devora<span>.</span></b><canvas width="768" height="768"></canvas>`;
    case 'crickillion':
      return (
        `<img src="assets/night-stadium-portrait.webp" alt="" draggable="false"><b>Crickillion</b>` +
        art(`
   <defs><radialGradient id="leather" cx=".32" cy=".2" r=".86"><stop stop-color="#ff977d"/><stop offset=".32" stop-color="#ec2f55"/><stop offset=".63" stop-color="#ac1633"/><stop offset=".92" stop-color="#510a39"/><stop offset="1" stop-color="#ff577c"/></radialGradient></defs>
   <g transform="rotate(27 166 180)">
    <path d="M160 128Q28 160 -60 268L69 216L-9 270L166 228Z" fill="#ffefab" opacity=".96"/>
    <path d="M137 144L-21 232L136 190L-12 285L172 212" fill="#fe8852"/>
    <circle cx="182" cy="175" r="60" fill="url(#leather)"/>
    <path d="M144 129Q245 161 186 235M149 126Q251 160 192 234" stroke="#ffc4aa" fill="none" stroke-width="2"/>
    <path d="M137 136Q230 164 175 234M156 121Q266 153 201 231" stroke="#fff6d7" fill="none" stroke-width="6" stroke-dasharray="1.6 3.1"/>
   </g>`)
      );
    case 'campus':
      return (
        art(
          `<g fill="none" stroke="#589163" stroke-width=".8" opacity=".52">${Array.from({ length: 21 }, (_, i) => `<path d="M-2 ${85 + i * 14}Q70 ${105 + i * 8} 105 ${230 + i * 7}T330 ${110 + i * 14}"/>`).join('')}</g>`,
        ) + '<b>VIT Pune <em>3D</em></b><img src="campus/r3/turn00-m.webp" draggable="false" alt="">'
      );
    case 'foundry':
      return '<b>Foundry</b><img src="foundry/belongings.svg" alt="" draggable="false">';
    case 'repomentor': {
      // A dependency graph laid out on three intersecting orbits.
      const stars = Array.from(
        { length: 141 },
        (_, i) =>
          `<circle cx="${(i * 117) % 319}" cy="${(i * i * 43) % 311}" r="${i % 9 === 0 ? 1.4 : 0.67}" opacity="${0.5 + (i % 5) / 9}"/>`,
      ).join('');
      const points = Array.from({ length: 18 }, (_, i) => [
        160 + Math.sin(i * 2.39) * (58 + i * 4.4),
        190 + Math.cos(i * 2.39) * (45 + i * 3.4),
      ]);
      return (
        '<b>Repo<span>Mentor</span></b>' +
        art(`<g fill="#f8fdff">${stars}</g>
   <g stroke="#7ab8ff" fill="none" stroke-width=".9">
    ${[20, 80, 140].map((a) => `<ellipse cx="160" cy="190" rx="108" ry="48" transform="rotate(${a} 160 190)"/>`).join('')}
    ${points.map(([x, y], i) => `<path opacity=".45" d="M160 190L${x} ${y}L${points[(i + 5) % 18].join(' ')}"/>`).join('')}</g>
   ${points.map(([x, y], i) => `<g fill="${i % 3 === 0 ? '#d5acff' : '#bbf3ff'}"><circle cx="${x}" cy="${y}" r="10" opacity=".15"/><circle cx="${x}" cy="${y}" r="${(i % 3) + 2}"/></g>`).join('')}
   <g transform="translate(129 159)"><circle r="32" cx="31" cy="31" fill="#c9f5ff"/><path d="M21 20L10 31 21 42M41 20L52 31 41 42M36 16L26 46" stroke="#14284a" stroke-width="4" stroke-linejoin="round" fill="none"/></g>`)
      );
    }
    case 'farecheck':
      return (
        '<b>FareCheck</b>' +
        art(`
   <g transform="rotate(-24 150 200)">
    <path fill="#228171" d="M-40 120H70V270H-40ZM82 120H155V200H82ZM168 126H244V205H168ZM256 135H393V207H256ZM170 218H244V363H170ZM80 215H155V364H80Z"/>
    <path d="M-45 173H401M-36 245H420M-44 307H365M27 124V400M115 102V405M203 142V397M282 98V364" stroke="#55a694" stroke-width="4"/>
    <path d="M-25 329L66 275H163V138L329 186" stroke="#f6ffda" stroke-width="18" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M-25 329L66 275H163V138L329 186" stroke="#092022" stroke-width="4" stroke-dasharray="13 8" fill="none"/>
   </g>
   <circle cx="188" cy="218" r="26" fill="#092022" opacity=".25"/>
   <path d="M188 224C180 209 138 170 138 138a50 50 0 1 1 100 0C238 170 197 209 188 224Z" fill="#e1ff73" stroke="#103d34" stroke-width="4"/>
   <path d="M164 137l16 15 31-31" stroke="#103d34" stroke-width="10" stroke-linecap="round" fill="none"/>`)
      );
    case 'briefready':
      return (
        '<b>Brief<i>Ready</i></b>' +
        art(`
    <g transform="translate(82 111) rotate(-14 83 116)">
     <rect x="-14" y="14" width="178" height="216" rx="5" fill="#fcb8b4" transform="rotate(-9 80 100)"/>
     <rect x="20" y="4" width="178" height="216" rx="5" fill="#ffddb8" transform="rotate(23 96 156)"/>
     <rect width="178" height="226" rx="5" fill="#fff8eb"/>
     <path d="M18 34H85" stroke="#2c233b" stroke-width="12"/>
     <path d="M19 74H146 M20 122H114" stroke="#ffda6d" stroke-width="16"/>
     <path d="M20 60H155M20 74H143M20 88H129M20 122H114M20 136H152M20 150H148M20 164H90M20 190H155" stroke="#685865" stroke-width="3.5"/>
     <path d="M110 175q26 26 59-31" fill="none" stroke="#b62c3b" stroke-width="7" stroke-linecap="round"/>
     <path d="M137 20V-3a10 10 0 0 1 20 0v30a15 15 0 0 1-30 0V-5" fill="none" stroke="#4a414c" stroke-width="4"/>
    </g>`)
      );
  }
}

// A continuous ridged tube follows a trefoil. Sort its sections in depth and draw once.
function drawKnot() {
  const canvas = $('#devora canvas'),
    ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(2.4, 2.4);
  const tau = 2 * Math.PI;
  const point = (t) => [
    160 + 36 * (Math.sin(t) + 2 * Math.sin(2 * t)),
    196 + 31 * (Math.cos(t) - 2 * Math.cos(2 * t)),
    Math.sin(3 * t),
  ];
  const rings = Array.from({ length: 286 }, (_, i) => {
    const t = (i * tau) / 286,
      [x, y, z] = point(t),
      next = point(t + 0.002);
    return { x, y, z, t, angle: Math.atan2(next[1] - y, next[0] - x) };
  });
  rings.sort((a, b) => a.z - b.z);
  for (const { x, y, z, t, angle } of rings) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const r = 30 + 5 * Math.sin(t * 3 - 0.6);
    const enamel = ctx.createLinearGradient(0, -r, 0, r);
    ['#b9a2fa', '#7265e2', '#2e207f', '#130e47', '#684fbc', '#e1cfff', '#9284e7', '#2c246a'].forEach((s, i) =>
      enamel.addColorStop(i / 7, s),
    );
    ctx.strokeStyle = enamel;
    ctx.lineWidth = 1.5;
    ctx.fillStyle = '#251454';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (0.24 + 0.44 * Math.abs(Math.cos(t * 3))), r, 0, 0, tau);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(4,1,24,${(1 - z) * 0.21})`;
    ctx.fill();
    ctx.restore();
  }
}

const collection = $('#collection'),
  shelf = $('#works'),
  info = $('#project-info');
shelf.innerHTML = works
  .map(
    (w) => `<button class="entry" id="${w.id}" aria-label="${w.name}" type="button">
  <span aria-hidden="true" class="sleeve">${coverArt(w.id)}</span>
  <span class="grid-caption">${w.name} ${icon('arrow-up-right')}</span></button>`,
  )
  .join('');
drawKnot();
const entries = $$('.entry', shelf);
let visible = works.slice(),
  selectedId = works[0].id;
const focusIndex = () => visible.findIndex((w) => w.id === selectedId);
const cyclic = (i) => ((i % visible.length) + visible.length) % visible.length;
const inGrid = () => collection.dataset.view === 'grid';
function projectInfo(w, animate) {
  info.innerHTML = `<h3><button data-project="${w.id}">${w.name}</button></h3>
 <p>${w.summary}</p><div class="project-links">
 <div class="tech-set">${w.stack.map((t) => `<button data-skill="${t}" aria-label="See ${t} skill" data-tip="${t}">${skillIcon(t)}</button>`).join('')}</div>
 <button class="text-link" data-project="${w.id}">Details ${icon('arrow-right')}</button>
 <a class="visit" href="${w.url}" target="_blank" rel="noopener">Visit project ${icon('arrow-up-right')}</a>
 ${w.source ? `<a class="source" href="${w.source}" aria-label="${w.name} source code" data-tip="Source on GitHub" target="_blank" rel="noopener">${icon('brand-github')}</a>` : ''}
 </div>`;
  if (animate && !motion.matches) {
    info.getAnimations().forEach((a) => a.cancel());
    info.animate(
      [
        { opacity: 0.2, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 200, easing: 'ease-out' },
    );
  }
}
function fan(offset = 0) {
  const count = visible.length;
  visible.forEach((w, i) => {
    const el = document.getElementById(w.id);
    let d = i - focusIndex();
    if (d > count / 2) d -= count;
    if (d < -count / 2) d += count;
    if (count === 2 && d < 0) d = 1;
    const at = d + offset;
    const step = Math.abs(at),
      side = Math.sign(at);
    el.style.setProperty('--dx', side * (step * 32.5 + Math.min(step, 1) * 8) + '%');
    el.style.setProperty('--drop', Math.pow(step, 1.45) * 3.1 + '%');
    el.style.setProperty('--angle', at * 5.5 + 'deg');
    el.style.setProperty('--scale', 1 - step * 0.052);
    el.style.zIndex = String(Math.round(500 - step * 100));
    el.dataset.place = d;
  });
}
function choose(index, focus = false) {
  const before = selectedId;
  selectedId = visible[cyclic(index)].id;
  fan();
  const w = visible[focusIndex()];
  if (before !== selectedId || !info.children.length) projectInfo(w, !!info.children.length);
  for (const btn of entries) {
    const selected = btn.id === selectedId;
    const label = works.find((w) => w.id === btn.id).name;
    btn.setAttribute('aria-label', (selected || inGrid() ? 'Explore ' : 'Select ') + label);
    btn.title = btn.getAttribute('aria-label');
    btn.tabIndex = inGrid() || selected ? 0 : -1;
  }
  $$('#markers button').forEach((btn) => btn.setAttribute('aria-pressed', btn.dataset.to === selectedId));
  if (focus) document.getElementById(selectedId).focus({ preventScroll: true });
}
function markers() {
  $('#markers').innerHTML = visible
    .map(
      (w) =>
        `<button type="button" data-to="${w.id}" data-tip="${w.name}" aria-label="Show ${w.name}"></button>`,
    )
    .join('');
  $('.deck-navigation').hidden = visible.length < 2;
}
markers();
choose(0);
$('#markers').onclick = (e) => {
  const dest = e.target.closest('button')?.dataset.to;
  if (dest) choose(visible.findIndex((w) => w.id === dest));
};
$$('[data-turn]').forEach((b) => (b.onclick = () => choose(focusIndex() + Number(b.dataset.turn))));
shelf.addEventListener('keydown', (e) => {
  if (inGrid() || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  choose(
    { Home: 0, End: visible.length - 1, ArrowLeft: focusIndex() - 1, ArrowRight: focusIndex() + 1 }[e.key],
    true,
  );
});
let gesture = null,
  ignoreClick = false;
shelf.addEventListener('click', (e) => {
  const btn = e.target.closest('.entry');
  if (!btn || (ignoreClick && e.detail)) return;
  if (inGrid() || btn.id === selectedId) openProject(btn.id);
  else
    choose(
      visible.findIndex((w) => w.id === btn.id),
      e.detail === 0,
    );
});
shelf.onpointerdown = (e) => {
  if (inGrid() || visible.length < 2 || !e.isPrimary || e.button !== 0) return;
  ignoreClick = false;
  gesture = { x: e.clientX, y: e.clientY, id: e.pointerId, t: e.timeStamp };
};
shelf.onpointermove = (e) => {
  const cover = e.target.closest('.sleeve');
  if (cover && !motion.matches && !gesture) {
    const r = cover.getBoundingClientRect();
    cover.style.setProperty('--shine', (100 * (e.clientX - r.left)) / r.width + '%');
  }
  if (!gesture || gesture.id !== e.pointerId) return;
  const dx = e.clientX - gesture.x;
  if (!ignoreClick) {
    if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - gesture.y)) return;
    ignoreClick = true;
    shelf.setPointerCapture(e.pointerId);
    shelf.classList.add('dragging');
  }
  if (!motion.matches) fan(Math.max(-0.94, Math.min(0.94, dx / (shelf.clientWidth * 0.29))));
};
function endGesture(e) {
  if (!gesture || gesture.id !== e.pointerId) return;
  const dx = e.clientX - gesture.x,
    dt = Math.max(1, e.timeStamp - gesture.t);
  gesture = null;
  shelf.classList.remove('dragging');
  if (ignoreClick) {
    const step = e.type === 'pointerup' && (Math.abs(dx) > 40 || Math.abs(dx / dt) > 0.29) ? Math.sign(dx) : 0;
    choose(focusIndex() - step);
    setTimeout(() => (ignoreClick = false), 0);
  }
}
shelf.onpointerup = shelf.onpointercancel = shelf.onlostpointercapture = endGesture;
shelf.addEventListener('pointerleave', (e) => {
  if (gesture && !ignoreClick) gesture = null;
});
let lastWheel = -Infinity;
shelf.addEventListener(
  'wheel',
  (e) => {
    if (
      e.ctrlKey ||
      inGrid() ||
      visible.length < 2 ||
      Math.abs(e.deltaX) < 8 ||
      Math.abs(e.deltaX) < Math.abs(e.deltaY)
    )
      return;
    e.preventDefault();
    if (e.timeStamp - lastWheel > 180) choose(focusIndex() + Math.sign(e.deltaX));
    lastWheel = e.timeStamp;
  },
  { passive: false },
);

// Preserve each sleeve's position while moving between the deck and the contact sheet.
function arrange(fn) {
  const before = entries.map((b) => {
    const rect = b.getBoundingClientRect();
    const transform = getComputedStyle(b).transform;
    const matrix = transform === 'none' ? new DOMMatrix() : new DOMMatrix(transform);
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      width: b.offsetWidth * Math.hypot(matrix.a, matrix.b),
      angle: Math.atan2(matrix.b, matrix.a),
    };
  });
  shelf.classList.add('placing');
  entries.forEach((e) => e.getAnimations().forEach((a) => a.cancel()));
  fn();
  const box = shelf.getBoundingClientRect();
  const after = entries.map((b) => ({
    x: box.left + b.offsetLeft + b.offsetWidth / 2,
    y: box.top + b.offsetTop + b.offsetHeight / 2,
    width: b.offsetWidth,
    transform: getComputedStyle(b).transform,
  }));
  shelf.classList.remove('placing');
  if (motion.matches) return;
  entries.forEach((el, i) => {
    const end = after[i],
      start = before[i];
    if (!end.width) return;
    const dx = start.x - end.x,
      dy = start.y - end.y;
    const from = start.width
      ? `translate(${dx}px,${dy}px) rotate(${start.angle}rad) scale(${start.width / end.width})`
      : end.transform;
    const final = end.transform;
    el.animate(
      [
        { transform: from, opacity: start.width ? 1 : 0 },
        { transform: final, opacity: 1 },
      ],
      { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
  });
}
$$('[data-layout]').forEach(
  (b) =>
    (b.onclick = () => {
      if (collection.dataset.view === b.dataset.layout) return;
      arrange(() => {
        collection.dataset.view = b.dataset.layout;
        $$('[data-layout]').forEach((other) => other.setAttribute('aria-pressed', other === b));
        choose(focusIndex());
      });
    }),
);
// Move existing content from its previous position when a disclosure changes layout.
function revealBlock(block, open) {
  if (block.hidden === !open) return;
  if (motion.matches) {
    block.hidden = !open;
    return;
  }
  const below = [];
  for (let item = block.nextElementSibling; item; item = item.nextElementSibling) below.push(item);
  const previous = below.map((el) => el.getBoundingClientRect().top);
  block.hidden = !open;
  below.forEach((el, i) => {
    el.getAnimations()
      .filter((a) => a.id === 'reflow')
      .forEach((a) => a.cancel());
    const distance = previous[i] - el.getBoundingClientRect().top;
    if (!distance || Math.abs(distance) > innerHeight * 0.66) return;
    el.animate([{ transform: 'translateY(' + distance + 'px)' }, { transform: 'none' }], {
      id: 'reflow',
      duration: open ? 245 : 185,
      easing: 'cubic-bezier(.22,1,.36,1)',
    });
  });
}
const filterToggle = $('.filters'),
  categories = $('#categories');
filterToggle.onclick = () => {
  revealBlock(categories, categories.hidden);
  filterToggle.setAttribute('aria-expanded', !categories.hidden);
};
categories.innerHTML = ['All', ...new Set(works.map((w) => w.type))]
  .map((type) => `<button aria-pressed="${type === 'All'}">${type}</button>`)
  .join('');
function filterBy(type) {
  arrange(() => {
    $$('button', categories).forEach((b) => b.setAttribute('aria-pressed', b.textContent === type));
    visible = works.filter((w) => type === 'All' || w.type === type);
    entries.forEach((b) => (b.hidden = !visible.some((w) => w.id === b.id)));
    $('.filters span').textContent = type === 'All' ? 'Filter' : type;
    $('#project-title sup').textContent = String(visible.length).padStart(2, '0');
    markers();
    choose(Math.max(0, focusIndex()));
  });
}
$$('button', categories).forEach((b) => (b.onclick = () => filterBy(b.textContent)));

// The six impressions are drawn separately so their lettering follows the shape of each die.
const stampArt = [
  `<g fill="none">
    <circle cx="80" cy="80" r="72" stroke-width="3"/><circle cx="80" cy="80" r="66" stroke-width="2.5" stroke-dasharray="2.3 3.1"/>
    <circle cx="80" cy="80" r="45"/>
    <path id="sarvam-top" d="M29 82A51 51 0 0 1 131 82" stroke="none"/>
    <path id="sarvam-base" d="M17 78A63 63 0 0 0 143 78" stroke="none"/>
  </g>
  <text font-size="18" letter-spacing="3"><textPath href="#sarvam-top" startOffset="50%">SARVAM</textPath></text>
  <text font-size="12" letter-spacing="1.8"><textPath href="#sarvam-base" startOffset="50%">HACKATHON</textPath></text>
  <circle cx="25" cy="83" r="3.5"/><circle cx="135" cy="83" r="3.5"/>
  <g transform="translate(80 80)" fill="none" stroke-width="3">${Array.from({ length: 14 }, (_, i) => `<ellipse rx="7" ry="16" cy="-20" transform="rotate(${(i * 360) / 14})"/>`).join('')}</g>`,
  `<path d="M9 44L24 28H136L151 44V116L136 132H24L9 116Z" fill="none" stroke-width="4"/>
  <path d="M15 47L27 34H133L145 47V113L133 126H27L15 113Z M16 94H144" fill="none"/>
  <path d="M33 53H60M100 53H127" fill="none" stroke-width="2"/>
  <path d="M80 37L84 48L96 49L86 57L89 68L80 61L70 68L74 57L64 49L76 48Z"/>
  <text x="80" y="88" font-size="20" letter-spacing="-.5">CODEASTRA</text>
  <text x="80" y="116" font-size="15" letter-spacing="3">INDIA</text>
  <circle cx="32" cy="110" r="3"/><circle cx="128" cy="110" r="3"/>`,
  `<path d="M18 135V76a62 62 0 0 1 124 0V135Q80 153 18 135Z" fill="none" stroke-width="4"/>
  <path d="M24 130V76a56 56 0 0 1 112 0V130Q80 147 24 130Z" fill="none"/>
  <path d="M29 107H131M28 75H132" stroke-width="2"/>
  <g fill="none" stroke-width="3.2"><path d="M73 59C73 52 65 52 65 42A15 15 0 0 1 95 42C95 52 87 53 87 59ZM73 63H87M76 68H84M77 58V46L73 42M83 58V46L87 42M57 46H43M103 46H117M56 54L47 59M104 54L113 59M59 36L53 31M101 36L107 31"/></g>
  <text x="80" y="101" font-size="30" letter-spacing="1.5">BlinC</text> <text x="80" y="124" font-size="12.5" letter-spacing=".7">IIT BOMBAY</text>`,
  `<rect x="13" y="17" width="134" height="126" rx="7" fill="none" stroke-width="6" stroke-dasharray="5 3"/>
  <rect x="20" y="24" width="120" height="112" rx="2" fill="none" stroke-width="2"/>
  <path d="M95 30Q95 51 116 53Q95 54 93 74Q90 54 70 54Q90 51 95 30M57 38Q57 48 68 49Q58 50 57 61Q55 51 45 50Q55 47 57 38"/>
  <path d="M32 75L69 56M52 74L74 61M70 73L79 65M31 110H129" fill="none" stroke-width="2.5"/>
  <text x="80" y="103" font-size="23" letter-spacing="-.7">My2027</text> <text x="80" y="127" font-size="14" letter-spacing="3">NIGHT</text>`,
  `<path d="M80 7L144 42V117L80 153L16 117V42Z" fill="none" stroke-width="4"/>
  <path d="M80 14L138 46V113L80 146L22 113V46Z M22 83H138 M22 110H138" fill="none"/>
  <circle cx="102" cy="47" r="8"/>
  <path d="M30 78L59 44L68 54L82 33L116 78H107L82 45L75 56L82 53L90 66L78 61L70 74L61 57L42 78ZM105 60L112 52L134 78H123Z"/>
  <text x="80" y="103" font-size="18" letter-spacing="-.4">CODE APEX</text> <text x="80" y="130" font-size="17">3.0</text>`,
  `<circle cx="80" cy="80" r="71" fill="none" stroke-width="4"/><circle cx="80" cy="80" r="65" fill="none"/><circle cx="80" cy="80" r="43" fill="none" stroke-width="2"/>
  <path id="vit-top" d="M29 82A51 51 0 0 1 131 82" fill="none" stroke="none"/>
  <path id="vit-base" d="M20 82A60 60 0 0 0 140 82" fill="none" stroke="none"/>
  <text font-size="17" letter-spacing="2.7"><textPath href="#vit-top" startOffset="50%">VIT PUNE</textPath></text>
  <text font-size="12" letter-spacing="1.5"><textPath href="#vit-base" startOffset="50%">CLASS OF 2030</textPath></text>
  <path d="M80 55L119 72L80 89L41 72ZM57 83V96Q80 111 103 96V83L80 93Z"/><path d="M112 73V99" stroke-width="3"/><circle cx="26" cy="83" r="3"/><circle cx="134" cy="83" r="3"/>`,
];
// The same small pattern interrupts the ink in the printed marks without a filter on the entire page.
function inkPattern() {
  const c = document.createElement('canvas');
  c.width = c.height = 166;
  const g = c.getContext('2d');
  if (!g) return;
  let seed = 73;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillRect(0, 0, 166, 166);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 3900; i++) {
    g.globalAlpha = random() * 0.94;
    g.fillRect(random() * 166, random() * 166, random() * 1.64 + 0.43, random() * 1.18 + 0.36);
  }
  $('#timeline').style.setProperty('--ink-grain', `url(${c.toDataURL()})`);
}
const inks = ['#6d43b3', '#195eb0', '#b53860', '#077664', '#4851a0', '#28677d'];
const angles = [-11, 7, -6, 8, -7, 12];
const book = $('.notebook');
const stampLabels = [
  'Sarvam Hackathon',
  'CodeAstra India',
  'BlinC IIT Bombay',
  'My2027 Night',
  'Code Apex 3.0',
  'VIT Pune Class of 2030',
];
$('#timeline').innerHTML = journey
  .map(
    (j, i) => `
 <button class="event" aria-label="${stampLabels[i]}" aria-description="${safe(j.title)}" aria-controls="story" style="--dye:${inks[i]};--turn:${angles[i]}deg">
   <svg aria-hidden="true" viewBox="0 0 160 160">${stampArt[i]}</svg>
 </button>`,
  )
  .join('');
inkPattern();
const stamps = $$('.event');
let chapter = -1;
function setEvent(i, focus = false) {
  const previous = chapter;
  chapter = (i + journey.length) % journey.length;
  const j = journey[chapter],
    stamp = stamps[chapter],
    story = $('#story');
  if (focus) stamp.focus({ preventScroll: true });
  if (chapter === previous) return;
  stamps.forEach((b, k) => b.setAttribute('aria-pressed', k === chapter));
  $('#page-count').textContent = chapter + 1 + ' / ' + journey.length;
  $('#page .date').textContent = j.date;
  story.innerHTML = `<h3>${j.title}</h3><span class="role">${j.role}</span><p>${j.text}</p>
 <div class="story-links">${j.project ? `<button class="text-link" data-project="${j.project}">Explore ${works.find((w) => w.id === j.project).name} ${icon('arrow-right')}</button>` : ''}
 ${j.link ? `<a class="text-link" href="${j.link[1]}">${j.link[0]} ${icon('arrow-up-right')}</a>` : ''}</div>`;
  if (previous >= 0 && !motion.matches) {
    const direction = (chapter - previous + journey.length) % journey.length <= journey.length / 2 ? 1 : -1;
    [story, $('svg', stamp)].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    story.animate(
      [
        {
          opacity: 0.15,
          transform:
            'perspective(760px) rotateY(' + -direction * 12 + 'deg) translateX(' + direction * 10 + 'px)',
        },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 330, easing: 'cubic-bezier(.22,1,.36,1)' },
    );
    $('svg', stamp).animate(
      [
        { scale: 1.15, opacity: 0.4 },
        { scale: 0.95, opacity: 1, offset: 0.45 },
        { scale: 1, opacity: 1 },
      ],
      { duration: 280, easing: 'ease-out' },
    );
  }
}
function goToEvent(i) {
  setEvent(i, true);
  selectSection('#experience');
  book.scrollIntoView({ block: 'center' });
}
stamps.forEach((b, i) => (b.onclick = () => setEvent(i)));
$('#timeline').onkeydown = (e) => {
  const n = stamps.indexOf(e.target);
  const next = {
    Home: 0,
    End: journey.length - 1,
    ArrowRight: n + 1,
    ArrowLeft: n - 1,
    ArrowUp: n - 3,
    ArrowDown: n + 3,
  }[e.key];
  if (next !== undefined) {
    e.preventDefault();
    setEvent(next, true);
  }
};
$$('[data-page]').forEach((b) => (b.onclick = () => setEvent(chapter + Number(b.dataset.page))));
let pageStart;
$('#story').onpointerdown = (e) => {
  if (e.pointerType === 'touch' && e.isPrimary && !e.target.closest('button,a')) pageStart = e.clientX;
};
$('#story').onpointercancel = () => (pageStart = undefined);
$('#story').onpointerup = (e) => {
  if (pageStart !== undefined && Math.abs(e.clientX - pageStart) > 48)
    setEvent(chapter + Math.sign(pageStart - e.clientX));
  pageStart = undefined;
};
setEvent(0);
