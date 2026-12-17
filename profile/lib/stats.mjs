// Pure number work for the cards. No I/O, so it is easy to test.

/**
 * Longest and current streaks from calendar days sorted oldest first.
 * If today has no contributions yet, the current streak counts back from yesterday.
 */
export function streaks(days) {
  const none = { length: 0, start: null, end: null };
  let longest = { ...none };
  let run = 0;
  let runStart = null;
  for (const d of days) {
    if (d.count > 0) {
      if (run === 0) runStart = d.date;
      run += 1;
      if (run > longest.length) longest = { length: run, start: runStart, end: d.date };
    } else {
      run = 0;
    }
  }

  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i -= 1; // today, not over yet
  let current = { ...none };
  if (i >= 0 && days[i].count > 0) {
    const end = days[i].date;
    let start = end;
    let length = 0;
    while (i >= 0 && days[i].count > 0) {
      start = days[i].date;
      length += 1;
      i -= 1;
    }
    current = { length, start, end };
  }
  return { current, longest };
}

/**
 * Shares of `total` squares, biggest first. Past `max` entries the rest become "Other".
 * Largest remainder rounding, so the squares always add up to exactly `total`.
 */
export function percentages(entries, { total = 100, max = 5 } = {}) {
  const sorted = entries.filter((e) => e.size > 0).sort((a, b) => b.size - a.size);
  const sum = sorted.reduce((s, e) => s + e.size, 0);
  if (sum === 0) return [];
  let items = sorted.slice(0, max);
  const rest = sorted.slice(max).reduce((s, e) => s + e.size, 0);
  if (rest > 0) items = [...items, { name: 'Other', size: rest }];

  const raw = items.map((e) => ({ ...e, exact: (e.size / sum) * total }));
  raw.forEach((e) => { e.pct = Math.floor(e.exact); });
  let left = total - raw.reduce((s, e) => s + e.pct, 0);
  [...raw]
    .sort((a, b) => (b.exact - b.pct) - (a.exact - a.pct))
    .forEach((e) => { if (left > 0) { e.pct += 1; left -= 1; } });
  return raw.filter((e) => e.pct > 0).map(({ name, size, pct }) => ({ name, size, pct }));
}

/** Tower height in blocks on a log scale; zero still gets one block. */
export function towerBlocks(n, max = 10) {
  const v = Math.max(0, Number(n) || 0);
  return Math.max(1, Math.min(max, 1 + Math.round(Math.log10(v + 1) * 2.25)));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (i) => MONTHS[i];

function parts(date) {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m: m - 1, d };
}

/** "Mar 3 – Mar 14, 2026" or "Dec 28, 2025 – Jan 4, 2026". */
export function formatRange(start, end) {
  if (!start || !end) return 'no streak yet';
  const a = parts(start);
  const b = parts(end);
  const left = `${MONTHS[a.m]} ${a.d}${a.y !== b.y ? `, ${a.y}` : ''}`;
  if (start === end) return `${MONTHS[b.m]} ${b.d}, ${b.y}`;
  return `${left} – ${MONTHS[b.m]} ${b.d}, ${b.y}`;
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const formatNumber = (n) => Number(n).toLocaleString('en-US');

/** Commits that count on the public profile: those made in public repositories. */
export const publicCommitCount = (byRepository) => byRepository
  .reduce((sum, r) => sum + (r.repository.isPrivate ? 0 : r.contributions.totalCount), 0);

/** The stats card in words, for its title and the README's alt text. */
export const statsSentence = (t) => [plural(t.commits, 'commit'), plural(t.prs, 'pull request'),
  plural(t.issues, 'issue'), plural(t.stars, 'star'), plural(t.repos, 'public repo')].join(', ');
