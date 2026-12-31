'use strict';
// Only dates and counts belong in the portfolio.
const dayMs = 86400000;
const indiaDay = (t) => new Date(+new Date(t) + 19800000).toISOString().slice(0, 10);
const shift = (d, n) => new Date(Date.parse(d) + n * dayMs).toISOString().slice(0, 10);
const dayName = (d, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(d).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
const chart = $('#chart');
const pop = $('.point-tip');
// One column per Sunday. The year and its totals are the same in both views.
const calendar = $('.calendar-scroll');
const plot = $('.git-view');
let dates;
function drawCalendar() {
  const start = activitySnapshot.first;
  const countDays = Math.round((Date.parse(activitySnapshot.last) - Date.parse(start)) / dayMs) + 1;
  dates = Array.from({ length: countDays }, (_, i) => shift(start, i));
  const intensities = [
    '0 contributions',
    '1–3 contributions',
    '4–8 contributions',
    '9–15 contributions',
    '16+ contributions',
  ];
  const level = (n) => (n === 0 ? 0 : n <= 3 ? 1 : n <= 8 ? 2 : n <= 15 ? 3 : 4);
  const activeDays = dates.filter((d) => activitySnapshot.days[d]);
  const weeks = Math.ceil(dates.length / 7);

  const total = Object.values(activitySnapshot.days).reduce((a, b) => a + b, 0);
  $('#total').textContent = total;
  $('#period').textContent =
    activitySnapshot.last === indiaDay(Date.now())
      ? 'in the last year'
      : 'to ' + dayName(activitySnapshot.last);
  $('.summary').title = dayName(start) + ' – ' + dayName(activitySnapshot.last);
  $('.chart-area').style.setProperty('--weeks', weeks);
  const latest = activeDays.at(-1) || dates.at(-1);
  const months = [];
  const peak = Math.max(1, ...Object.values(activitySnapshot.days));
  chart.innerHTML = dates
    .map((date, i) => {
      if (date.endsWith('-01') && dates.length - i >= 10)
        months.push(
          `<span style="grid-column:${Math.floor(i / 7) + 1}">${dayName(date, { month: 'short' })}</span>`,
        );
      const n = activitySnapshot.days[date] || 0;
      const h = n ? Math.round(7 + 31 * Math.sqrt(n / peak)) : 2;
      return `<button data-date="${date}" data-level="${level(n)}" aria-label="${dayName(date)} · ${n} contribution${n === 1 ? '' : 's'}" style="--height:${h}px" tabindex="${date === latest ? 0 : -1}"><span></span></button>`;
    })
    .join('');
  $('#ticks').innerHTML = months.join('');
  calendar.scrollLeft = calendar.scrollWidth;
  if ($('#levels').children.length) return;
  $('#levels').innerHTML = intensities
    .map(
      (text, i) =>
        `<button data-level="${i}" title="${text}" aria-label="Highlight days with ${text}" aria-pressed="false"><i></i></button>`,
    )
    .join('');
  let pinned = null;
  function highlight(item) {
    if (!item) {
      delete chart.dataset.highlight;
      return;
    }
    chart.dataset.highlight = item.dataset.level;
  }
  $$('#levels button').forEach((item) => {
    item.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') highlight(item);
    };
    item.onpointerleave = () => highlight(pinned);
    item.onfocus = () => highlight(item);
    item.onblur = () => highlight(pinned);
    item.onclick = () => {
      pinned = pinned === item ? null : item;
      $$('#levels button').forEach((b) => b.setAttribute('aria-pressed', b === pinned));
      highlight(pinned);
    };
  });
}
drawCalendar();
// Keep recent weeks in view when the layout changes to a narrow screen.
new ResizeObserver(() => {
  calendar.scrollLeft = calendar.scrollWidth;
}).observe(calendar);
let currentCell;
function point(cell) {
  if (!cell || cell === currentCell) return;
  currentCell?.classList.remove('current');
  currentCell = cell;
  cell.classList.add('current');
  pop.textContent = cell.getAttribute('aria-label');
  pop.hidden = false;
  const box = $('span', cell).getBoundingClientRect(),
    parent = plot.getBoundingClientRect();
  const half = pop.offsetWidth / 2;
  pop.style.left =
    Math.max(half, Math.min(plot.clientWidth - half, box.left - parent.left + box.width / 2)) + 'px';
  pop.style.top = box.top - parent.top - 8 + 'px';
}
function clearPoint() {
  currentCell?.classList.remove('current');
  currentCell = null;
  pop.hidden = true;
}
chart.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'touch') point(e.target.closest('button'));
});
chart.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'touch') return;
  const focused = chart.querySelector(':focus-visible');
  if (focused) point(focused);
  else clearPoint();
});
calendar.addEventListener(
  'scroll',
  () => {
    const focused = chart.querySelector(':focus-visible');
    clearPoint();
    if (focused) point(focused);
  },
  { passive: true },
);
addEventListener('resize', clearPoint);
chart.addEventListener('focusin', (e) => {
  if (e.target.matches(':focus-visible')) point(e.target);
});
chart.addEventListener('focusout', clearPoint);
chart.addEventListener('click', (e) => {
  const cell = e.target.closest('button');
  if (!cell) return;
  $('button[tabindex="0"]', chart).tabIndex = -1;
  cell.tabIndex = 0;
  point(cell);
});
document.addEventListener('pointerdown', (e) => {
  if (!chart.contains(e.target)) clearPoint();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') clearPoint();
});
chart.addEventListener('keydown', (e) => {
  const i = dates.indexOf(e.target.dataset.date);
  let j = {
    ArrowRight: i + 7,
    ArrowLeft: i - 7,
    ArrowUp: i - 1,
    ArrowDown: i + 1,
    Home: 0,
    End: dates.length - 1,
  }[e.key];
  if (e.shiftKey && e.key === 'ArrowRight') j = dates.findIndex((d, k) => k > i && activitySnapshot.days[d]);
  if (e.shiftKey && e.key === 'ArrowLeft') j = dates.findLastIndex((d, k) => k < i && activitySnapshot.days[d]);
  if (j === undefined) return;
  e.preventDefault();
  if (!chart.children[j]) return;
  $('button[tabindex="0"]', chart).tabIndex = -1;
  const next = chart.children[j];
  next.tabIndex = 0;
  next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  next.focus({ preventScroll: true });
  requestAnimationFrame(() => point(next));
});
$$('[data-depth]').forEach(
  (btn) =>
    (btn.onclick = () => {
      clearPoint();
      const raised = btn.dataset.depth === 'raised';
      plot.classList.toggle('raised', raised);
      $$('[data-depth]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    }),
);

// The hourly job writes a JSON file to a separate branch. The bundled chart
// remains usable without a connection or when GitHub has no newer data.
async function updateCounts() {
  if (document.hidden || location.protocol === 'file:') return;
  try {
    const res = await fetch(
      'https://raw.githubusercontent.com/ysiddd/ysiddd.github.io/portfolio-counts/counts.json',
      {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!res.ok) return;
    const { first, last, days } = await res.json();
    const valid = (d) =>
      typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d).toISOString().slice(0, 10) === d;
    if (!valid(first) || !valid(last) || last < activitySnapshot.last || new Date(first).getUTCDay() !== 0)
      return;
    const span = (Date.parse(last) - Date.parse(first)) / dayMs;
    if (span < 363 || span > 377 || !days || typeof days !== 'object' || Array.isArray(days)) return;
    if (
      Object.entries(days).some(
        ([d, n]) => !valid(d) || d < first || d > last || !Number.isSafeInteger(n) || n < 0,
      )
    )
      return;
    if (JSON.stringify({ first, last, days }) === JSON.stringify(activitySnapshot)) return;
    const focused = chart.querySelector(':focus')?.dataset.date;
    const offset = calendar.scrollWidth - calendar.clientWidth - calendar.scrollLeft;
    clearPoint();
    Object.assign(activitySnapshot, { first, last, days });
    drawCalendar();
    calendar.scrollLeft -= offset;
    if (focused) {
      const current = $('button[tabindex="0"]', chart);
      const next = chart.querySelector('[data-date="' + focused + '"]') || current;
      current.tabIndex = -1;
      next.tabIndex = 0;
      next.focus({ preventScroll: true });
    }
  } catch {
    // Retain the last valid calendar if the connection or data fails.
  }
}
updateCounts();
setInterval(updateCounts, 3600000);
document.addEventListener('visibilitychange', updateCounts);
