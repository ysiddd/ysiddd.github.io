// Run with node tools/refresh-activity.mjs. Save only the calendar range and daily counts.
import { writeFile } from 'node:fs/promises';

const account = 'ysiddd';
const read = async (url) => {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(30000),
    headers: { 'User-Agent': 'ysidd-portfolio' },
  });
  if (!res.ok) throw Error('GitHub returned ' + res.status);
  return res;
};
const calendar = await (await read('https://github.com/users/' + account + '/contributions')).text();
const labels = new Map(
  [...calendar.matchAll(/for="(contribution-day-component-[^"]+)"[^>]*>(No|[\d,]+) contributions? on /g)].map(
    ([, id, n]) => [id, n === 'No' ? 0 : Number(n.replaceAll(',', ''))],
  ),
);
const days = [...calendar.matchAll(/data-date="([\d-]+)"[^>]*id="(contribution-day-component-[^"]+)"/g)]
  .map(([, date, id]) => [date, labels.get(id)])
  .sort();
const sum = Number(
  calendar.match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)/)?.[1]?.replaceAll(',', ''),
);
if (
  days.length < 364 ||
  days.length > 378 ||
  days.some(
    ([date, n], i) =>
      !Number.isSafeInteger(n) || n < 0 || Date.parse(date) !== Date.parse(days[0][0]) + i * 86400000,
  ) ||
  new Date(days[0][0]).getUTCDay() !== 0 ||
  days.reduce((a, [, n]) => a + n, 0) !== sum
)
  throw Error('Calendar totals did not match. Retaining prior data.');
const snapshot = {
  first: days[0][0],
  last: days.at(-1)[0],
  days: Object.fromEntries(days.filter(([, n]) => n)),
};
console.log(snapshot.first, snapshot.last, sum);
if (process.argv.includes('--json')) {
  await writeFile('counts.json', JSON.stringify(snapshot) + '\n');
} else
  await writeFile(
    new URL('../assets/portfolio/activity.js', import.meta.url),
    'const activitySnapshot = ' + JSON.stringify(snapshot, null, 2) + ';\n',
  );
