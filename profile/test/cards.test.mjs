import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildCards, readme, linkLayout } from '../render.mjs';
import { linkCard } from '../lib/cards/links.mjs';
import { PALETTE } from '../lib/palette.mjs';
import { avatarCells } from '../lib/cards/header.mjs';
import { sampleData } from '../lib/sample.mjs';
import { resolveIcon } from '../lib/icons.mjs';
import { textChars } from '../lib/svg.mjs';
import { plainLinks } from '../lib/text.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const cfg = JSON.parse(await readFile(here('../config.json'), 'utf8'));
// Header, about, stack, stats, languages, streak, projects heading and footer, then the rest.
const LINKS = Math.min(cfg.links.length, 4);
const CARDS = 8 + Math.min(cfg.projects.length, 4) + (cfg.also ? 1 : 0) + LINKS;
const avatar = await avatarCells(here(`../${cfg.avatar.file}`), cfg.avatar.crop, cfg.avatar.grid, cfg.avatar.tone);

/** Minimal XML well-formedness check: every tag closes in order, attributes are quoted. */
function wellFormed(xml) {
  const stack = [];
  const re = /<!--[\s\S]*?-->|<\/?([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|<[^>]*>/g;
  let m;
  while ((m = re.exec(xml))) {
    const [tag, name, , self] = m;
    if (tag.startsWith('<!--')) continue;
    if (!name) return `bad tag: ${tag.slice(0, 60)}`;
    if (tag.startsWith('</')) {
      const open = stack.pop();
      if (open !== name) return `</${name}> closes <${open}>`;
    } else if (!self) {
      stack.push(name);
    }
  }
  if (stack.length) return `unclosed: ${stack.join(' > ')}`;
  const stray = xml.replace(re, '').match(/[<>]/);
  return stray ? `stray "${stray[0]}"` : null;
}

for (const [label, data, sample] of [['sample data', sampleData(cfg), true], ['empty account', {
  totals: { commits: 0, prs: 0, issues: 0, stars: 0, repos: 0, followers: 0 },
  calendar: { total: 0, weeks: [[{ date: '2026-12-13', count: 0, level: 0 }]] },
  languages: [],
  repoStars: {},
}, false]]) {
  test(`every card is a valid, self-contained SVG (${label})`, async () => {
    const cards = await buildCards({ cfg, data, sample, avatar });
    assert.equal(cards.length, CARDS);
    for (const c of cards) {
      for (const mode of ['light', 'dark']) {
        const svg = c.svg[mode];
        assert.equal(wellFormed(svg), null, `${c.id}-${mode}`);
        assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), `${c.id}-${mode} root`);
        assert.ok(!/<script|href="http|url\(http|@import/i.test(svg), `${c.id}-${mode} loads nothing from outside`);
        assert.ok(svg.includes('prefers-reduced-motion'), `${c.id}-${mode} respects reduced motion`);
        assert.ok(svg.includes("font-family:'JBM'"), `${c.id}-${mode} embeds the font`);
        assert.equal(svg.includes('Sample data'), sample && ['stats', 'languages', 'streak'].includes(c.id), `${c.id}-${mode} sample label`);
      }
    }
  });
}

test('README uses picture + prefers-color-scheme and alt text on every image', async () => {
  const data = sampleData(cfg);
  const cards = await buildCards({ cfg, data, sample: true, avatar });
  const md = readme({ cards, cfg, data, sample: true });
  const imgs = md.match(/<img [^>]*>/g);
  assert.equal(imgs.length, CARDS);
  assert.ok(imgs.every((i) => / alt="[^"]+"/.test(i)));
  assert.equal(md.match(/prefers-color-scheme: dark/g).length, CARDS);
  const lines = md.split('\n').filter((l) => l.trim());
  assert.ok(lines.every((l) => l.startsWith('<!--') || l.startsWith('<p align="center">')),
    'every line is a row of cards, as in the reference: no plain text');
  assert.equal(md.match(/width="49%"/g).length, 6);
  assert.equal(md.match(new RegExp(`width="${linkLayout(LINKS).pct}%"`, "g")).length, LINKS);
  for (const pr of cfg.projects) assert.ok(md.includes(`<a href="${pr.url}">`), pr.name);
});

test('a tool simple-icons does not have falls back to a line icon', () => {
  assert.equal(resolveIcon('no-such-logo-xyz').kind, 'line');
  assert.equal(resolveIcon('python').kind, 'brand');
  assert.equal(resolveIcon('linkedin').kind, 'line');
});

test('each project card carries its proof line, and the abstract has a card of its own', async () => {
  const cards = await buildCards({ cfg, data: sampleData(cfg), sample: true, avatar });
  for (const pr of cfg.projects.slice(0, 4)) {
    const shown = textChars(cards.find((c) => c.project?.name === pr.name).svg.dark);
    for (const word of plainLinks(pr.proof).split(/\s+/)) assert.ok(shown.includes(word), `${pr.name}: "${word}" missing`);
    assert.ok(!/\]\(|https?:/.test(shown), `${pr.name}: no Markdown or web addresses in the card`);
  }
  const also = textChars(cards.find((c) => c.id === 'also').svg.light);
  for (const word of cfg.also.split(/\s+/)) assert.ok(also.includes(word), `abstract: "${word}" missing`);
});

test('the projects heading counts the cards against the real public repo total, never a made-up one', async () => {
  const shown = Math.min(cfg.projects.length, 4);
  const heading = async (data, sample) =>
    textChars((await buildCards({ cfg, data, sample, avatar })).find((c) => c.id === 'projects').svg.dark);
  const real = { ...sampleData(cfg), totals: { ...sampleData(cfg).totals, repos: 6 } };
  assert.ok((await heading(real, false)).includes(`${shown} of 6 public repos`));
  const fake = await heading(sampleData(cfg), true);
  assert.ok(fake.includes(`${shown} projects`) && !fake.includes('public repos'), 'sample data shows no repo count');
  const few = { ...real, totals: { ...real.totals, repos: shown - 1 } };
  assert.ok((await heading(few, false)).includes(`${shown} projects`), 'never "4 of 3"');
});

test('the profile never links back to itself: a GitHub button on your GitHub profile goes nowhere new', () => {
  const self = new RegExp(`^https?://(www\\.)?github\\.com/${cfg.username}/?$`, 'i');
  for (const link of cfg.links) assert.ok(!self.test(link.url), `${link.label} points at this profile`);
});

test('link buttons fill one row at any count, and their text stays the same size', async () => {
  for (const n of [1, 2, 3, 4]) {
    const { pct, w } = linkLayout(n);
    assert.ok(n * pct + (n - 1) <= 98 && n * pct + (n - 1) >= 94, `${n} buttons: ${pct}% each`);
    assert.ok(Math.abs(w / pct - 300 / 23) < 0.05, `${n} buttons: ${w} wide at ${pct}%`);
  }
  assert.deepEqual(linkLayout(4), { pct: 23, w: 300 });
  assert.deepEqual(linkLayout(3), { pct: 32, w: 417 });
  const svg = await linkCard({ link: { label: 'LinkedIn', url: 'https://example.com', icon: 'linkedin' }, p: PALETTE.dark, w: 417 });
  assert.match(svg, /^<svg [^>]*width="417" height="84"/);
  assert.ok(textChars(svg).includes('LinkedIn'));
});
