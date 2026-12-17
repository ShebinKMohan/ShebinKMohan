import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streaks, percentages, towerBlocks, formatRange, publicCommitCount, statsSentence } from '../lib/stats.mjs';
import { pixelText } from '../lib/pixelfont.mjs';
import { wrap, fit, plainLinks, wrapSegments } from '../lib/text.mjs';

const day = (date, count) => ({ date, count });

test('longest streak picks the longest run', () => {
  const days = [day('2026-01-01', 1), day('2026-01-02', 2), day('2026-01-03', 0),
    day('2026-01-04', 1), day('2026-01-05', 1), day('2026-01-06', 1), day('2026-01-07', 0)];
  const { longest } = streaks(days);
  assert.deepEqual(longest, { length: 3, start: '2026-01-04', end: '2026-01-06' });
});

test('current streak counts back from yesterday when today has nothing yet', () => {
  const days = [day('2026-01-01', 0), day('2026-01-02', 3), day('2026-01-03', 1), day('2026-01-04', 0)];
  assert.deepEqual(streaks(days).current, { length: 2, start: '2026-01-02', end: '2026-01-03' });
});

test('current streak includes today when today has contributions', () => {
  const days = [day('2026-01-01', 1), day('2026-01-02', 1)];
  assert.equal(streaks(days).current.length, 2);
});

test('current streak is zero after two empty days', () => {
  const days = [day('2026-01-01', 4), day('2026-01-02', 0), day('2026-01-03', 0)];
  assert.equal(streaks(days).current.length, 0);
});

test('no contributions at all gives empty streaks', () => {
  const { current, longest } = streaks([day('2026-01-01', 0)]);
  assert.equal(current.length, 0);
  assert.equal(longest.length, 0);
});

test('language squares always add up to exactly 100', () => {
  const cases = [
    [{ name: 'A', size: 1 }, { name: 'B', size: 1 }, { name: 'C', size: 1 }],
    [{ name: 'A', size: 9999 }, { name: 'B', size: 1 }],
    [{ name: 'A', size: 50 }, { name: 'B', size: 30 }, { name: 'C', size: 10 }, { name: 'D', size: 5 },
      { name: 'E', size: 3 }, { name: 'F', size: 1 }, { name: 'G', size: 1 }],
  ];
  for (const c of cases) {
    const out = percentages(c);
    assert.equal(out.reduce((s, e) => s + e.pct, 0), 100, JSON.stringify(out));
  }
});

test('languages past five are grouped as Other', () => {
  const out = percentages([..."ABCDEFG"].map((n, i) => ({ name: n, size: 70 - i * 10 })));
  assert.equal(out.length, 6);
  assert.equal(out.at(-1).name, 'Other');
});

test('no language data gives no squares', () => {
  assert.deepEqual(percentages([]), []);
  assert.deepEqual(percentages([{ name: 'A', size: 0 }]), []);
});

test('towers: zero still shows one block, big numbers cap at ten', () => {
  assert.equal(towerBlocks(0), 1);
  assert.equal(towerBlocks(undefined), 1);
  assert.equal(towerBlocks(2), 2);
  assert.equal(towerBlocks(100), 6);
  assert.equal(towerBlocks(1e9), 10);
  assert.ok(towerBlocks(10) < towerBlocks(500));
});

test('date ranges read naturally', () => {
  assert.equal(formatRange('2026-03-03', '2026-03-14'), 'Mar 3 – Mar 14, 2026');
  assert.equal(formatRange('2025-12-28', '2026-01-04'), 'Dec 28, 2025 – Jan 4, 2026');
  assert.equal(formatRange('2026-05-01', '2026-05-01'), 'May 1, 2026');
  assert.equal(formatRange(null, null), 'no streak yet');
});

test('pixel font: SHEBIN is 35 columns by 7 rows', () => {
  const t = pixelText('SHEBIN');
  assert.equal(t.cols, 35);
  assert.equal(t.rows, 7);
  assert.ok(t.cells.every((c) => c.x < 35 && c.y < 7));
  assert.ok(t.cells.length > 60);
});

test('wrap keeps lines within width and marks cut text', () => {
  const long = 'Finds the first real divergence between two traces of the same program, then writes a pytest file that reproduces it and also does a great many other things';
  const lines = wrap(long, 45, 3);
  assert.equal(lines.length, 3);
  assert.ok(lines.every((l) => l.length <= 45), JSON.stringify(lines));
  assert.ok(lines[2].endsWith('...'));
  assert.deepEqual(wrap('short text', 45, 3), ['short text']);
  assert.equal(fit('abcdefghij', 6), 'abc...');
  assert.ok(wrap('a'.repeat(80), 45, 2).every((l) => l.length <= 45));
});

test('only commits in public repositories count, the way the public profile counts them', () => {
  assert.equal(publicCommitCount([
    { repository: { isPrivate: false }, contributions: { totalCount: 5 } },
    { repository: { isPrivate: true }, contributions: { totalCount: 7 } },
    { repository: { isPrivate: false }, contributions: { totalCount: 2 } },
  ]), 7);
  assert.equal(publicCommitCount([]), 0);
});

test('the stats sentence says 1 issue, not 1 issues', () => {
  assert.equal(statsSentence({ commits: 194, prs: 75, issues: 1, stars: 2, repos: 6 }),
    '194 commits, 75 pull requests, 1 issue, 2 stars, 6 public repos');
  assert.equal(statsSentence({ commits: 1, prs: 1, issues: 0, stars: 1, repos: 1 }),
    '1 commit, 1 pull request, 0 issues, 1 star, 1 public repo');
});

test('a proof line drawn in a card keeps the words of its links, not the addresses', () => {
  assert.equal(plainLinks('[Published on the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=x) · 11,793 lines · MIT'),
    'Published on the VS Code Marketplace · 11,793 lines · MIT');
  assert.equal(plainLinks('synthetic data only · [live demo](https://example.com)'), 'synthetic data only · live demo');
  assert.equal(plainLinks('no links here'), 'no links here');
});

test('proof lines break at the · separators, so no line starts with a dangling ·', () => {
  assert.deepEqual(wrapSegments('Published on the VS Code Marketplace · 11,793 lines · MIT', 51, 3),
    ['Published on the VS Code Marketplace ·', '11,793 lines · MIT']);
  assert.deepEqual(wrapSegments('519 tests · CI on Python 3.10 to 3.13, Linux and macOS · 18,195 lines of source · MIT', 51, 3),
    ['519 tests · CI on Python 3.10 to 3.13, Linux and', 'macOS · 18,195 lines of source · MIT']);
  assert.deepEqual(wrapSegments('A plain-code rules engine checks facts before any model output · the nurse confirms every urgency · synthetic data only · live demo', 51, 3),
    ['A plain-code rules engine checks facts before any', 'model output · the nurse confirms every urgency ·', 'synthetic data only · live demo']);
  assert.deepEqual(wrapSegments('Codex and Claude Code connect over MCP · a manually closed card never counts as verified work', 51, 3),
    ['Codex and Claude Code connect over MCP · a manually', 'closed card never counts as verified work']);
  const long = wrapSegments('one two three · four five six · seven eight nine · ten', 12, 2);
  assert.equal(long.length, 2);
  assert.ok(long[1].endsWith('...'), 'text that does not fit ends in ...');
  assert.ok(long.every((l) => l.length <= 12 && !l.startsWith('·')));
});
