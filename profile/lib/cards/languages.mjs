// Languages: a 10x10 grid where each square is 1% of the code, filling square by square.
import { Anim } from '../anim.mjs';
import { renderCard, esc, sq, cls } from '../svg.mjs';
import { percentages } from '../stats.mjs';
import { fit } from '../text.mjs';

const W = 630;
const H = 400;

export async function languagesCard({ data, sample, p }) {
  const a = new Anim(12);
  const langs = percentages(data.languages ?? []);
  const colour = (i, name) => (name === 'Other' ? p.other : p.langs[i % p.langs.length]);
  const squares = [];
  langs.forEach((l, i) => { for (let k = 0; k < l.pct; k += 1) squares.push(colour(i, l.name)); });

  let body = '';
  const cell = 25;
  for (let k = 0; k < 100; k += 1) {
    const x = 40 + (k % 10) * cell;
    const y = 96 + Math.floor(k / 10) * cell;
    const fill = squares[k] ?? p.levels[0];
    body += sq(x, y, 21, fill, cls(a.at('pop', 0.02 + k * 0.0028, { dur: 0.025, out: 0.88 + (k / 100) * 0.03 })));
  }

  langs.forEach((l, i) => {
    const y = 124 + i * 40;
    const row = sq(330, y - 16, 18, colour(i, l.name))
      + `<text x="360" y="${y}" font-size="20">${esc(fit(l.name, 12))}</text>`
      + `<text x="${W - 40}" y="${y}" font-size="20" class="m" text-anchor="end">${l.pct}%</text>`;
    body += `<g${cls(a.at('rise', 0.05 + i * 0.04, { out: 0.88 }))}>${row}</g>`;
  });
  if (!langs.length) body += '<text x="330" y="124" font-size="20" class="m">no public code yet</text>';

  return renderCard({
    w: W, h: H, p, anim: a, body, sample, label: 'languages', right: 'public repos',
    title: `${sample ? 'Sample data. ' : ''}Languages by share of public code: ${langs.map((l) => `${l.name} ${l.pct}%`).join(', ') || 'none yet'}.`,
  });
}
