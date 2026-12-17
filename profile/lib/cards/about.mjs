// About: a `git log --graph` panel. Each line about you is a commit.
import { createHash } from 'node:crypto';
import { Anim } from '../anim.mjs';
import { renderCard, esc, sq, cls } from '../svg.mjs';
import { charWidth } from '../font.mjs';
import { fit } from '../text.mjs';

const W = 1280;
const FS = 22;
const ROW = 62;
const TOP = 124;

export const shortHash = (text) => createHash('sha1').update(String(text)).digest('hex').slice(0, 7);

export async function aboutCard({ cfg, p }) {
  const a = new Anim(12);
  const commits = cfg.about.slice(0, 7);
  const h = TOP + commits.length * ROW + 10;
  const cw = charWidth(FS);
  const gx = 68;
  let body = '';

  const yOf = (i) => TOP + i * ROW;
  const first = yOf(0) - 7;
  const last = yOf(commits.length - 1) - 7;
  if (commits.length > 1) {
    body += `<rect x="${gx - 1.5}" y="${first}" width="3" height="${last - first}" fill="${p.levels[2]}" style="transform-origin:top"${cls(a.at('growY', 0.02, { dur: 0.3, out: 0.88, outDur: 0.05 }))}/>`;
  }

  commits.forEach((c, i) => {
    const y = yOf(i);
    const start = 0.04 + i * 0.055;
    const head = i === 0;
    body += sq(gx - 9, y - 16, 18, head ? p.strong : p.levels[3], cls(a.at('pop', start, { out: 0.88 + i * 0.008 })));
    const hash = shortHash(c.message);
    const dateW = Math.max(8, String(c.date).length) * cw;
    let x = 104;
    let line = `<text x="${x}" y="${y}" font-size="${FS}" class="m">${hash}</text>`;
    x += 8 * cw;
    if (head) {
      line += `<text x="${x}" y="${y}" font-size="${FS}" class="ac b">(HEAD -&gt; main)</text>`;
      x += 15 * cw;
    }
    const room = Math.floor((W - 40 - dateW - 24 - x) / cw);
    line += `<text x="${x}" y="${y}" font-size="${FS}">${esc(fit(c.message, room))}</text>`;
    line += `<text x="${W - 40}" y="${y}" font-size="${FS}" class="m" text-anchor="end">${esc(c.date)}</text>`;
    body += `<g${cls(a.at('slide', start, { dur: 0.035, out: 0.88 + i * 0.008 }))}>${line}</g>`;
  });

  return renderCard({
    w: W, h, p, anim: a, body, label: 'about', right: 'git log --graph',
    title: `About, as a git log: ${commits.map((c) => `${c.message} (${c.date})`).join('; ')}.`,
  });
}
