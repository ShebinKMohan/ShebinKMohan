// Streak: the year of contributions; then the longest streak lights up one day at a time.
import { Anim } from '../anim.mjs';
import { renderCard, esc, sq, cls } from '../svg.mjs';
import { streaks, formatRange, plural, formatNumber, monthName } from '../stats.mjs';

const W = 1280;
const H = 340;
const CELL = 14;
const S = 11;
const GX = 40;
const GY = 128;

export function streakInfo(data) {
  const days = data.calendar.weeks.flat();
  return { days, ...streaks(days) };
}

export async function streakCard({ data, sample, p }) {
  const a = new Anim(14);
  const weeks = data.calendar.weeks;
  const { current, longest } = streakInfo(data);
  const inLongest = new Set();
  if (longest.length) {
    for (const d of weeks.flat()) if (d.date >= longest.start && d.date <= longest.end) inLongest.add(d.date);
  }

  let body = '';
  let lastLabel = -4;
  const ordered = [];
  weeks.forEach((week, wi) => {
    const x = GX + wi * CELL;
    const first = week[0];
    if (first) {
      const [, m, d] = first.date.split('-').map(Number);
      if (d <= 7 && wi - lastLabel >= 4) {
        body += `<text x="${x}" y="${GY - 12}" font-size="17" class="m">${monthName(m - 1)}</text>`;
        lastLabel = wi;
      }
    }
    week.forEach((day) => {
      const dow = new Date(`${day.date}T00:00:00Z`).getUTCDay();
      const y = GY + dow * CELL;
      body += sq(x, y, S, p.levels[day.level ?? 0], cls(a.at('pop', 0.01 + wi * 0.0035, { dur: 0.02, out: 0.9 + wi * 0.0006 })));
      if (inLongest.has(day.date)) ordered.push({ x, y, date: day.date });
    });
  });

  // Longest streak, one day at a time.
  ordered.sort((m, n) => (m.date < n.date ? -1 : 1));
  const step = ordered.length ? Math.min(0.02, 0.3 / ordered.length) : 0;
  ordered.forEach((o, k) => {
    body += `<rect x="${o.x - 1.5}" y="${o.y - 1.5}" width="${S + 3}" height="${S + 3}" rx="3" fill="${p.strong}" stroke="${p.text}" stroke-width="1.5"${cls(a.at('pop', 0.24 + k * step, { dur: 0.02, out: 0.9 }))}/>`;
  });

  // Legend under the graph, left-aligned so it never meets the numbers.
  const ly = GY + 7 * CELL + 30;
  let legend = `<text x="${GX}" y="${ly}" font-size="17" class="m">less</text>`;
  const lx = GX + 5 * 10.2 + 8;
  for (let l = 0; l < 5; l += 1) legend += sq(lx + l * CELL, ly - 12, S, p.levels[l]);
  legend += `<text x="${lx + 5 * CELL + 6}" y="${ly}" font-size="17" class="m">more</text>`;
  body += legend;

  // Numbers on the right.
  const rx = 820;
  body += `<g${cls(a.at('rise', 0.1, { out: 0.9 }))}><text x="${rx}" y="132" font-size="48" class="b">${esc(formatNumber(data.calendar.total))}</text>`
    + `<text x="${rx}" y="164" font-size="20" class="m">contributions in 12 months</text></g>`;
  body += `<g${cls(a.at('rise', 0.16, { out: 0.9 }))}><text x="${rx}" y="210" font-size="20" class="m">current streak</text>`
    + `<text x="${rx}" y="238" font-size="24"><tspan class="b">${esc(plural(current.length, 'day'))}</tspan><tspan class="m" font-size="18" dx="12">${esc(current.length ? formatRange(current.start, current.end) : '')}</tspan></text></g>`;
  body += `<g${cls(a.at('rise', 0.22, { out: 0.9 }))}><text x="${rx}" y="282" font-size="20" class="m">longest streak</text>`
    + `<text x="${rx}" y="310" font-size="24"><tspan class="b ac">${esc(plural(longest.length, 'day'))}</tspan><tspan class="m" font-size="18" dx="12">${esc(longest.length ? formatRange(longest.start, longest.end) : '')}</tspan></text></g>`;

  return renderCard({
    w: W, h: H, p, anim: a, body, sample, label: 'contributions', right: 'last 12 months',
    title: `${sample ? 'Sample data. ' : ''}${data.calendar.total} contributions in the last 12 months. Current streak ${plural(current.length, 'day')}. Longest streak ${plural(longest.length, 'day')}${longest.length ? `, ${formatRange(longest.start, longest.end)}` : ''}.`,
  });
}
