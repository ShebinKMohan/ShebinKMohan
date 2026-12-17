// Draws every card in light and dark into profile/cards/, then writes README.md
// and a local preview page (profile/preview.html, not committed).
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MODES, PALETTE } from './lib/palette.mjs';
import { sampleData } from './lib/sample.mjs';
import { avatarCells, headerCard } from './lib/cards/header.mjs';
import { aboutCard } from './lib/cards/about.mjs';
import { stackCard } from './lib/cards/stack.mjs';
import { statsCard } from './lib/cards/stats.mjs';
import { languagesCard } from './lib/cards/languages.mjs';
import { streakCard, streakInfo } from './lib/cards/streak.mjs';
import { projectsHeadingCard, projectCard } from './lib/cards/projects.mjs';
import { linkCard } from './lib/cards/links.mjs';
import { footerCard } from './lib/cards/footer.mjs';
import { alsoCard } from './lib/cards/also.mjs';
import { percentages, plural, statsSentence } from './lib/stats.mjs';
import { plainLinks } from './lib/text.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * The link buttons share one row: four at 23% of the width each, three at 32%, two at 48%.
 * Each card keeps the 300-wide, 23% button's width per percent, so its text renders at the same size.
 */
export function linkLayout(n) {
  const pct = Math.floor((98 - (n - 1)) / Math.max(1, n));
  return { pct, w: Math.round((pct * 300) / 23) };
}

export async function buildCards({ cfg, data, sample, avatar }) {
  const cards = [
    { id: 'header', width: 100, fn: (c) => headerCard(c) },
    { id: 'about', width: 100, fn: (c) => aboutCard(c) },
    { id: 'stack', width: 100, fn: (c) => stackCard(c) },
    { id: 'stats', width: 49, fn: (c) => statsCard(c), group: 'pair' },
    { id: 'languages', width: 49, fn: (c) => languagesCard(c), group: 'pair' },
    { id: 'streak', width: 100, fn: (c) => streakCard(c) },
    { id: 'projects', width: 100, fn: (c) => projectsHeadingCard(c) },
    ...cfg.projects.slice(0, 4).map((project) => ({
      id: `project-${slug(project.name)}`, width: 49, group: 'projects', href: project.url, project,
      fn: (c) => projectCard({ ...c, project }),
    })),
    ...(cfg.also ? [{ id: 'also', width: 100, fn: (c) => alsoCard(c) }] : []),
    ...cfg.links.slice(0, 4).map((link, _, shown) => ({
      id: `link-${slug(link.label)}`, width: linkLayout(shown.length).pct, group: 'links', href: link.url, link,
      fn: (c) => linkCard({ ...c, link, w: linkLayout(shown.length).w }),
    })),
    { id: 'footer', width: 100, fn: (c) => footerCard(c) },
  ];
  const out = [];
  for (const card of cards) {
    const svg = {};
    for (const mode of MODES) {
      svg[mode] = await card.fn({ cfg, data, sample, mode, p: PALETTE[mode], avatar });
    }
    out.push({ ...card, svg });
  }
  return out;
}

function altText(card, cfg, data, sample) {
  const tag = sample ? ' (sample data)' : '';
  const t = data.totals;
  switch (card.id) {
    case 'header': return `${cfg.fullName}, ${cfg.role}, ${cfg.location}. Photo and name drawn in contribution squares.`;
    case 'about': return `About: ${cfg.about.map((c) => c.message).join('; ')}.`;
    case 'stack': return `Stack: ${cfg.stack.map((s) => s.name).join(', ')}.`;
    case 'stats': return `GitHub stats${tag}: ${statsSentence(t)}.`;
    case 'languages': return `Languages${tag}: ${percentages(data.languages ?? []).map((l) => `${l.name} ${l.pct}%`).join(', ')}.`;
    case 'streak': {
      const s = streakInfo(data);
      return `Contributions${tag}: ${data.calendar.total} in the last 12 months, current streak ${plural(s.current.length, 'day')}, longest ${plural(s.longest.length, 'day')}.`;
    }
    case 'projects': return 'Projects';
    case 'footer': return 'git push origin main. Everything up-to-date.';
    case 'also': return cfg.also;
    default:
      if (card.project) return `${card.project.name}: ${card.project.description}${card.project.proof ? ` ${plainLinks(card.project.proof)}.` : ''}`;
      if (card.link) return card.link.label;
      return card.id;
  }
}

function picture(card, alt) {
  const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${card.id}-dark.svg">`
    + `<img src="profile/cards/${card.id}-light.svg" width="${card.width}%" alt="${attr(alt)}"></picture>`;
  return card.href ? `<a href="${attr(card.href)}">${img}</a>` : img;
}

export function readme({ cards, cfg, data, sample }) {
  const by = (g) => cards.filter((c) => c.group === g);
  const one = (id) => cards.find((c) => c.id === id);
  const pic = (c) => picture(c, altText(c, cfg, data, sample));
  // Every row is cards, as in the reference design: no plain Markdown text in between.
  const rows = [[one('header')], [one('about')], [one('stack')], by('pair'), [one('streak')], [one('projects')],
    by('projects'), [one('also')], by('links'), [one('footer')]]
    .map((row) => row.filter(Boolean)).filter((row) => row.length);
  return '<!-- Generated by profile/render.mjs from profile/config.json. Edit the config, not this file. -->\n\n'
    + rows.map((row) => `<p align="center">${row.map(pic).join(' ')}</p>`).join('\n') + '\n';
}

function previewHtml(cards) {
  const col = (mode, bg) => {
    const rows = [];
    let pending = [];
    const flush = () => { if (pending.length) rows.push(`<div class="row">${pending.join('')}</div>`); pending = []; };
    for (const c of cards) {
      const img = `<img src="cards/${c.id}-${mode}.svg" style="width:${c.width}%" alt="${attr(c.id)}">`;
      if (c.width === 100) { flush(); rows.push(`<div class="row">${img}</div>`); } else {
        if (pending.length && cards[cards.indexOf(c) - 1]?.group !== c.group) flush();
        pending.push(img);
      }
    }
    flush();
    return `<section style="background:${bg}"><h2>${mode}</h2>${rows.join('')}</section>`;
  };
  return `<!doctype html><meta charset="utf-8"><title>Profile cards preview</title>
<style>body{margin:0;display:flex;gap:24px;flex-wrap:wrap;font:14px system-ui;background:#888}
section{width:830px;padding:16px 24px}h2{margin:0 0 8px;color:#888;font-weight:500}
.row{display:flex;flex-wrap:wrap;column-gap:2%;row-gap:8px;justify-content:center;margin:0 0 8px}.row img{display:block}</style>
${col('dark', '#0d1117')}${col('light', '#ffffff')}`;
}

async function main() {
  const cfg = JSON.parse(await readFile(here('./config.json'), 'utf8'));
  const dataPath = here('./data/github.json');
  const data = existsSync(dataPath) ? JSON.parse(await readFile(dataPath, 'utf8')) : sampleData(cfg);
  const sample = !existsSync(dataPath);
  if (sample) console.log('No profile/data/github.json yet: drawing with sample data.');

  const avatar = await avatarCells(here(`./${cfg.avatar.file}`), cfg.avatar.crop, cfg.avatar.grid, cfg.avatar.tone);
  const cards = await buildCards({ cfg, data, sample, avatar });

  const dir = here('./cards/');
  await mkdir(dir, { recursive: true });
  const keep = new Set();
  for (const c of cards) {
    for (const mode of MODES) {
      const name = `${c.id}-${mode}.svg`;
      keep.add(name);
      await writeFile(`${dir}${name}`, c.svg[mode]);
    }
  }
  for (const f of await readdir(dir)) if (f.endsWith('.svg') && !keep.has(f)) await unlink(`${dir}${f}`);

  await writeFile(here('../README.md'), readme({ cards, cfg, data, sample }));
  await writeFile(here('./preview.html'), previewHtml(cards));
  const kb = cards.map((c) => `${c.id} ${Math.round(c.svg.dark.length / 1024)}KB`).join(', ');
  console.log(`Wrote ${keep.size} cards (${kb}), README.md and profile/preview.html.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
