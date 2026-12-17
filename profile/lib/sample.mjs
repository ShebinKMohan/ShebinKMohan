// Stand-in numbers used only until real data has been fetched.
// Every card that uses these shows a "Sample data" label.

export function rng(seedText) {
  let h = 2166136261;
  for (const ch of String(seedText)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (d) => d.toISOString().slice(0, 10);

export function sampleData(config) {
  const rand = rng(`${config.username}-sample`);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay());
  const weeks = [];
  let total = 0;
  for (let d = new Date(start); d <= today; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() === 0 || weeks.length === 0) weeks.push([]);
    const r = rand();
    const count = r < 0.45 ? 0 : Math.floor((r - 0.45) * 14);
    const level = count === 0 ? 0 : count < 2 ? 1 : count < 4 ? 2 : count < 6 ? 3 : 4;
    total += count;
    weeks.at(-1).push({ date: iso(d), count, level });
  }
  return {
    sample: true,
    login: config.username,
    totals: { commits: 480, prs: 36, issues: 14, stars: 21, repos: 9, followers: 12 },
    calendar: { total, weeks },
    languages: [
      { name: 'Python', size: 520000 },
      { name: 'TypeScript', size: 340000 },
      { name: 'JavaScript', size: 60000 },
      { name: 'Shell', size: 20000 },
      { name: 'Dockerfile', size: 6000 },
    ],
    repoStars: {},
  };
}
