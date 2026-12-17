// Stats: commits, PRs, issues, stars and repos as towers of blocks that drop in.
import { Anim } from '../anim.mjs';
import { renderCard, esc, cls } from '../svg.mjs';
import { towerBlocks, formatNumber, statsSentence } from '../stats.mjs';

const W = 630;
const H = 400;
const BLOCK = 18;
const PITCH = 22;
const BASE = 318;

export const STAT_ROWS = [
  ['commits', 'commits'],
  ['prs', 'PRs'],
  ['issues', 'issues'],
  ['stars', 'stars'],
  ['repos', 'repos'],
];

export async function statsCard({ data, sample, p }) {
  const a = new Anim(12);
  let body = '';
  STAT_ROWS.forEach(([key, label], i) => {
    const n = data.totals[key] ?? 0;
    const blocks = towerBlocks(n);
    const cx = 95 + i * 110;
    const t0 = 0.03 + i * 0.05;
    for (let j = 0; j < blocks; j += 1) {
      const y = BASE - (j + 1) * PITCH + (PITCH - BLOCK);
      const fill = p.levels[1 + Math.min(3, Math.floor((j * 4) / 10))];
      body += `<rect x="${cx - 30}" y="${y}" width="60" height="${BLOCK}" rx="4" fill="${fill}"${cls(a.at('drop', t0 + j * 0.015, { dur: 0.04, out: 0.88 + i * 0.006 }))}/>`;
    }
    const top = BASE - blocks * PITCH + (PITCH - BLOCK);
    body += `<text x="${cx}" y="${top - 14}" font-size="28" class="b ${a.at('rise', t0 + blocks * 0.015 + 0.02, { out: 0.88 + i * 0.006 })}" text-anchor="middle">${esc(formatNumber(n))}</text>`;
    body += `<text x="${cx}" y="${BASE + 34}" font-size="20" class="m" text-anchor="middle">${esc(label)}</text>`;
  });
  body += `<rect x="40" y="${BASE + 2}" width="${W - 80}" height="2" fill="${p.border}"/>`;

  const t = data.totals;
  return renderCard({
    w: W, h: H, p, anim: a, body, sample, label: 'stats', right: 'public',
    title: `${sample ? 'Sample data. ' : ''}GitHub stats: ${statsSentence(t)}.`,
  });
}
