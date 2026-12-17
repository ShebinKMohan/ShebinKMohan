// Projects: a small heading card, then one half-width card per repo.
import { Anim } from '../anim.mjs';
import { renderCard, esc, sq, cls } from '../svg.mjs';
import { charWidth } from '../font.mjs';
import { wrap, wrapSegments, fit, plainLinks } from '../text.mjs';
import { rng } from '../sample.mjs';

// "4 of 6 public repos" with real numbers. With sample data, or when the shown projects are not
// all counted among your own public repos, just "4 projects", so the card never states a wrong total.
export async function projectsHeadingCard({ cfg, data, sample, p }) {
  const W = 1280;
  const shown = cfg.projects.slice(0, 4).length;
  const repos = sample ? 0 : (data?.totals?.repos ?? 0);
  const count = repos >= shown ? `${shown} of ${repos} public repos` : `${shown} projects`;
  const H = 130;
  const a = new Anim(12);
  const rand = rng(`${cfg.username}-projects`);
  let body = `<text x="40" y="66" font-size="34" class="b ${a.at('slide', 0.02, { out: 0.9 })}">Projects</text>`
    + `<text x="${W - 40}" y="64" font-size="20" class="m ${a.at('fade', 0.06, { out: 0.9 })}" text-anchor="end">${count} · open a card for the code</text>`;
  const n = Math.floor((W - 80 + 4) / 14);
  for (let k = 0; k < n; k += 1) {
    const r = rand();
    const level = r < 0.35 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : r < 0.94 ? 3 : 4;
    body += sq(40 + k * 14, 92, 10, p.levels[level], cls(a.at('pop', 0.04 + (k / n) * 0.2, { dur: 0.02, out: 0.9 + (k / n) * 0.03 })));
  }
  return renderCard({ w: W, h: H, p, anim: a, body, title: 'Projects. Each card below links to its repository.' });
}

// Under the description, the proof line (tests, CI, a published listing), up to three lines.
// A link cannot be clicked inside an image, so only its words are drawn. Every card with a
// proof gets the same height, so cards side by side line up.
const PROOF_FS = 17;

export async function projectCard({ project, data, sample, p }) {
  const W = 630;
  const a = new Anim(12);
  const proof = project.proof
    ? wrapSegments(plainLinks(project.proof), Math.floor((W - 40 - 62) / charWidth(PROOF_FS)), 3) : [];
  const rowY = proof.length ? 292 : 186; // top of the language square in the bottom row
  const H = rowY + 54;
  const fs = 20;
  const width = Math.floor((W - 80) / charWidth(fs));
  const stars = sample ? null : data.repoStars?.[project.repo];

  let body = `<g${cls(a.at('slide', 0.02, { out: 0.9 }))}>${sq(40, 38, 18, p.strong)}`
    + `<text x="70" y="55" font-size="28" class="b">${esc(fit(project.name, 26))}</text></g>`;
  if (stars) {
    body += `<g${cls(a.at('fade', 0.05, { out: 0.9 }))}><path d="M${W - 92} 38l4.4 9 9.9 1.4-7.2 7 1.7 9.8-8.8-4.6-8.8 4.6 1.7-9.8-7.2-7 9.9-1.4z" fill="${p.strong}"/>`
      + `<text x="${W - 40}" y="58" font-size="20" class="m" text-anchor="end">${stars}</text></g>`;
  }
  wrap(project.description, width, 3).forEach((line, i) => {
    body += `<text x="40" y="${104 + i * 30}" font-size="${fs}" class="m ${a.at('rise', 0.06 + i * 0.03, { out: 0.9 })}">${esc(line)}</text>`;
  });

  if (proof.length) {
    body += `<rect x="40" y="185" width="${W - 80}" height="1.5" fill="${p.border}"${cls(a.at('fade', 0.1, { out: 0.9 }))}/>`
      + sq(40, 202, 12, p.strong, cls(a.at('pop', 0.12, { out: 0.9 })));
    proof.forEach((line, i) => {
      body += `<text x="62" y="${214 + i * 24}" font-size="${PROOF_FS}" class="${a.at('rise', 0.12 + i * 0.03, { out: 0.9 })}">${esc(line)}</text>`;
    });
  }

  // Bottom row: language, then tags as outlined pills while they fit.
  let row = sq(40, rowY, 14, p.levels[3]) + `<text x="62" y="${rowY + 13}" font-size="18">${esc(fit(project.language, 12))}</text>`;
  let x = 62 + (fit(project.language, 12).length + 2) * charWidth(18);
  for (const tag of project.tags ?? []) {
    const label = fit(tag, 16);
    const pw = label.length * charWidth(16) + 24;
    if (x + pw > W - 40) break;
    row += `<rect x="${x}" y="${rowY - 7}" width="${pw}" height="28" rx="14" fill="none" stroke="${p.border}" stroke-width="1.5"/>`
      + `<text x="${x + 12}" y="${rowY + 12}" font-size="16" class="m">${esc(label)}</text>`;
    x += pw + 10;
  }
  body += `<g${cls(a.at('fade', proof.length ? 0.2 : 0.16, { out: 0.9 }))}>${row}</g>`;

  return renderCard({
    w: W, h: H, p, anim: a, body,
    title: `${project.name}: ${project.description} ${proof.length ? `${plainLinks(project.proof)}. ` : ''}${project.language}.`,
  });
}
