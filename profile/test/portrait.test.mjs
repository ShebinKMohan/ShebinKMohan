import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backdropMask, sharpenCells, measureCells, cleanOutline, flattenLight, despeckle } from '../lib/cards/header.mjs';

const R = 96;

/** A synthetic photo: backdrop(x, y) everywhere, a head and shoulders drawn on top. */
function photo(backdrop, subject) {
  const px = new Uint8Array(R * R * 3);
  const isSubject = new Uint8Array(R * R);
  for (let y = 0; y < R; y += 1) {
    for (let x = 0; x < R; x += 1) {
      const i = y * R + x;
      const head = (x - 48) ** 2 / 18 ** 2 + (y - 38) ** 2 / 24 ** 2 <= 1;
      const shoulders = y >= 66 && x >= 14 && x < 82; // reaches the bottom edge
      isSubject[i] = head || shoulders ? 1 : 0;
      const c = isSubject[i] ? subject(x, y, head) : backdrop(x, y);
      px.set(c, i * 3);
    }
  }
  return { px, isSubject };
}

function score(mask, isSubject) {
  let subjectKept = 0;
  let subjectTotal = 0;
  let backdropFound = 0;
  let backdropTotal = 0;
  for (let i = 0; i < R * R; i += 1) {
    if (isSubject[i]) { subjectTotal += 1; if (!mask[i]) subjectKept += 1; } else { backdropTotal += 1; if (mask[i]) backdropFound += 1; }
  }
  return { subject: subjectKept / subjectTotal, backdrop: backdropFound / backdropTotal };
}

test('a lit studio backdrop is found even where it is far from its average grey', () => {
  // Light falls from the left: about 150 grey at one side, 215 at the other, a little
  // darker towards the bottom. A single flat backdrop colour cannot cover that range.
  const backdrop = (x, y) => { const g = Math.round(150 + (65 * x) / R - (12 * y) / R); return [g, g, g + 2]; };
  const subject = (x, y, head) => (head ? [196, 140, 112] : [32, 38, 70]);
  const { px, isSubject } = photo(backdrop, subject);
  const s = score(backdropMask(px, R), isSubject);
  assert.ok(s.backdrop > 0.97, `backdrop found ${s.backdrop}`);
  assert.ok(s.subject > 0.99, `subject kept ${s.subject}`);
});

test('a flat black backdrop keeps dark hair and a dark suit', () => {
  const backdrop = () => [0, 0, 0];
  const subject = (x, y, head) => (head ? (y < 26 ? [26, 22, 20] : [120, 110, 104]) : [24, 26, 34]);
  const { px, isSubject } = photo(backdrop, subject);
  const s = score(backdropMask(px, R), isSubject);
  assert.ok(s.backdrop > 0.99, `backdrop found ${s.backdrop}`);
  assert.ok(s.subject > 0.99, `subject kept ${s.subject}`);
});

test('sharpening crisps features, stays in range and leaves the backdrop alone', () => {
  const n = 5;
  const cells = [];
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) cells.push({ r, c, bg: c === 0, v: 0.5 });
  cells[2 * n + 2].v = 0.9; // a highlight
  cells[2 * n + 3].v = 0.1; // a shadow next to it
  const out = sharpenCells(cells, n, 0.6);
  assert.ok(out[2 * n + 2].v > 0.9, 'highlight gets brighter');
  assert.ok(out[2 * n + 3].v < 0.1, 'shadow gets darker');
  assert.ok(out.every((k) => k.v >= 0 && k.v <= 1), 'values stay within 0..1');
  assert.deepEqual(out.filter((k) => k.bg), cells.filter((k) => k.bg), 'backdrop cells untouched');
  assert.equal(sharpenCells(cells, n, 0), cells, 'amount 0 is a no-op');
});

/** A grid of cells from a picture of characters: '.' backdrop, '#' person. */
function cellsFrom(rows, v = () => 0.5) {
  const n = rows.length;
  return rows.flatMap((row, r) => [...row].map((ch, c) => ({ r, c, bg: ch === '.', v: v(r, c), l: v(r, c), warm: 0.2 })));
}
const picture = (cells, n) => Array.from({ length: n }, (_, r) => cells.slice(r * n, r * n + n).map((k) => (k.bg ? '.' : '#')).join(''));

test('edge squares take the person\'s shade, not a blend with the backdrop', () => {
  // A dark head (grey 40) on a light backdrop (grey 200), with a soft 4-pixel edge as in a photo.
  const S = 128;
  const n = 16;
  const base = new Uint8Array(S * S * 3);
  const grey = new Uint8Array(S * S);
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      const d = Math.hypot(x - 64, y - 64) - 40; // distance outside the head's rim
      const t = Math.min(1, Math.max(0, (d + 2) / 4)); // 0 inside, 1 on the backdrop
      const g = Math.round(40 + 160 * t);
      grey[y * S + x] = g;
      base.set([g, g, g], (y * S + x) * 3);
    }
  }
  const mask = backdropMask(base, S);
  const edgeLift = (cells) => {
    const at = (r, c) => cells[r * n + c];
    const lifts = cells.filter((k) => !k.bg && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => at(k.r + dr, k.c + dc)?.bg))
      .map((k) => k.l - 40 / 255);
    return Math.max(...lifts);
  };
  assert.ok(edgeLift(measureCells(grey, base, mask, S, n, 4)) < 0.03, 'edge squares as dark as the head');
  assert.ok(edgeLift(measureCells(grey, base, mask, S, n, 0)) > 0.08, 'counting the blend band in makes them glow');
});

test('the outline loses stray squares and fills notches, but keeps shoulders cut by the frame', () => {
  const n = 8;
  const before = cellsFrom([
    '........',
    '....#...', // a lone square sticking up out of the hair
    '...###..',
    '..##.##.', // a one-square notch
    '..#####.',
    '..#####.',
    '########',
    '########', // shoulders run off the bottom and both sides of the frame
  ]);
  assert.deepEqual(picture(cleanOutline(before, n), n), [
    '........',
    '........',
    '...###..',
    '..#####.',
    '..#####.',
    '..#####.',
    '########',
    '########',
  ]);
});

test('the side in shadow is lifted to match the lit side; hair and beard stay dark', () => {
  const n = 10;
  const cells = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) cells.push({ r, c, bg: false, l: 0.4 + 0.3 * (c / (n - 1)), warm: 0.2 });
  }
  cells[0].l = 0.03; cells[0].warm = 0.01; // a dark beard square on the shadow side
  cells[9].l = 0.03; cells[9].warm = 0.01; // and one on the lit side
  const skin = (cs) => cs.filter((k) => k.warm > 0.1).map((k) => k.l);
  const spread = (v) => Math.max(...v) - Math.min(...v);
  const out = flattenLight(cells, n, 1);
  assert.ok(spread(skin(out)) < 0.25 * spread(skin(cells)), 'skin spread shrinks to under a quarter');
  const shadowSide = out.filter((k) => k.warm > 0.1 && k.c <= 2).map((k) => k.l);
  assert.ok(Math.min(...shadowSide) > 0.6, 'the shadow side comes up to the lit side (about 0.7), not down to the middle');
  assert.ok(out[0].l < 0.08 && out[9].l < 0.08, 'beard stays dark on both sides');
  assert.equal(flattenLight(cells, n, 0), cells, 'amount 0 is a no-op');
});

test('a lone stray square takes its neighbours\' shade; features of two or more squares stay', () => {
  const n = 5;
  const cells = cellsFrom(['#####', '#####', '#####', '#####', '#####']);
  cells[1 * n + 1].v = 0.95; // a stray bright dot
  cells[3 * n + 2].v = 0.1; // an eye: two dark squares side by side
  cells[3 * n + 3].v = 0.1;
  const out = despeckle(cells, n);
  assert.equal(out[1 * n + 1].v, 0.5, 'stray dot takes the field\'s shade');
  assert.equal(out[3 * n + 2].v, 0.1, 'feature kept');
  assert.equal(out[3 * n + 3].v, 0.1, 'feature kept');
});

test('a shirt that matches the backdrop stays part of the person where the frame cuts it', () => {
  // The suit has a light grey shirt showing down the middle, cut by the bottom of the frame,
  // nearly the backdrop's own grey (a white shirt in shadow). Both collars must survive.
  const backdrop = (x, y) => { const g = Math.round(150 + (65 * x) / R - (12 * y) / R); return [g, g, g + 2]; };
  const shirt = (x) => x >= 38 && x < 58;
  const subject = (x, y, head) => {
    if (head) return [196, 140, 112];
    if (shirt(x) && y >= 70) { const [g] = backdrop(x, y); return [g + 6, g + 6, g + 8]; }
    return [32, 38, 70];
  };
  const { px, isSubject } = photo(backdrop, subject);
  const mask = backdropMask(px, R);
  let shirtKept = 0; let shirtTotal = 0;
  for (let y = 70; y < R; y += 1) for (let x = 38; x < 58; x += 1) { shirtTotal += 1; if (!mask[y * R + x]) shirtKept += 1; }
  assert.ok(shirtKept / shirtTotal > 0.99, `shirt kept ${shirtKept / shirtTotal}`);
  const s = score(mask, isSubject);
  assert.ok(s.backdrop > 0.97, `backdrop beside the shoulders still found: ${s.backdrop}`);
});
