// Header: the portrait redrawn as a grid of squares, and the name spelled in a
// 5x7 pixel font that lights up out of a random contribution graph.
import sharp from 'sharp';
import { Anim } from '../anim.mjs';
import { renderCard, esc, sq, cls } from '../svg.mjs';
import { pixelText } from '../pixelfont.mjs';
import { rng } from '../sample.mjs';

const W = 1280;
const H = 420;
const AREA = 336; // the portrait is always this many units square
const SUB = 8; // background is found at 8x the grid resolution, then each cell votes

const median = (v) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/** Least-squares plane v = a + b*x + c*y through the points [x, y, v]. */
function fitPlane(points) {
  let n = 0; let sx = 0; let sy = 0; let sxx = 0; let syy = 0; let sxy = 0; let sv = 0; let sxv = 0; let syv = 0;
  for (const [x, y, v] of points) {
    n += 1; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sv += v; sxv += x * v; syv += y * v;
  }
  // Solve the 3x3 normal equations by Cramer's rule; fall back to a flat colour if degenerate.
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
    - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
    + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const A = [[n, sx, sy], [sx, sxx, sxy], [sy, sxy, syy]];
  const rhs = [sv, sxv, syv];
  const d = det3(A);
  if (!n) return [0, 0, 0];
  if (Math.abs(d) < 1e-9) return [sv / n, 0, 0];
  const swap = (k) => A.map((row, i) => row.map((val, j) => (j === k ? rhs[i] : val)));
  return [det3(swap(0)) / d, det3(swap(1)) / d, det3(swap(2)) / d];
}

/**
 * Which pixels of an R*R RGB image are backdrop. The backdrop is modelled as a smooth
 * gradient (one plane per colour channel) fitted to the edge pixels, ignoring edge pixels
 * that belong to the subject (shoulders often reach the edge). Pixels close to that model
 * and connected to the top or side edges are backdrop. Handles a flat black backdrop and a
 * lit studio grey; assumes the backdrop is more than half of the photo's edge.
 *
 * The flood starts from the top and side edges only. The bottom edge is where the frame
 * cuts through the body: a white shirt in shadow there can match a grey backdrop, and
 * starting from it would flood the shirt (one side of the collar vanished into the
 * background that way). Backdrop beside the shoulders still fills in from the sides. The
 * bottom edge does still help fit the backdrop's colour, which darkens towards the bottom.
 */
export function backdropMask(base, R) {
  const rgb = (i) => [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]];
  const xy = (i) => [(i % R) / R, Math.floor(i / R) / R];
  const border = [];
  const seeds = [];
  for (let k = 0; k < R; k += 1) {
    border.push(k, R * (R - 1) + k, k * R, k * R + R - 1);
    seeds.push(k, k * R, k * R + R - 1);
  }

  // Start flat at the median edge colour, then refit a few times to the half of the edge
  // pixels the current model explains best. The backdrop is most of the edge, so the fit
  // settles on it even when a dark suit or hair fills the rest.
  let planes = [0, 1, 2].map((ch) => [median(border.map((i) => rgb(i)[ch])), 0, 0]);
  const residual = (i) => {
    const [x, y] = xy(i);
    const c = rgb(i);
    return Math.hypot(...planes.map(([a, b, cc], ch) => c[ch] - (a + b * x + cc * y)));
  };
  let best = border;
  for (let pass = 0; pass < 5; pass += 1) {
    best = border.map((i) => [residual(i), i]).sort((a, b) => a[0] - b[0])
      .slice(0, Math.ceil(border.length / 2)).map(([, i]) => i);
    planes = [0, 1, 2].map((ch) => fitPlane(best.map((i) => [...xy(i), rgb(i)[ch]])));
  }

  // Edge pixels count as backdrop when the model explains them about as well as that half.
  const fit = best.map(residual);
  const m = median(fit);
  const mad = median(fit.map((r) => Math.abs(r - m)));
  const inliers = border.filter((i) => residual(i) <= m + 3 * 1.4826 * mad + 4);

  // Tolerance follows how well the model explains the backdrop: a flat black backdrop
  // gets a tight tolerance (so dark hair survives), a noisy one a looser tolerance.
  const res = inliers.map(residual).sort((a, b) => a - b);
  const tol = Math.min(34, Math.max(9, (res[Math.floor(res.length * 0.9)] ?? 0) * 2 + 8));

  const mask = new Uint8Array(R * R);
  const queue = seeds.filter((i) => residual(i) < tol);
  queue.forEach((i) => { mask[i] = 1; });
  while (queue.length) {
    const i = queue.pop();
    const r = Math.floor(i / R);
    const c = i % R;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= R || cc >= R) continue;
      const j = rr * R + cc;
      if (!mask[j] && residual(j) < tol) { mask[j] = 1; queue.push(j); }
    }
  }
  return mask;
}

/**
 * Unsharp mask on the grid itself, so eyes, brows and mouth stay crisp at a few screen
 * pixels per square. Only subject cells take part, so the backdrop never bleeds into the
 * edge of the face.
 */
export function sharpenCells(cells, n, amount) {
  if (!amount) return cells;
  return cells.map((cell) => {
    if (cell.bg) return cell;
    let sum = 0;
    let count = 0;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const r = cell.r + dr;
        const c = cell.c + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const other = cells[r * n + c];
        if (other.bg) continue;
        sum += other.v;
        count += 1;
      }
    }
    const v = cell.v + amount * (cell.v - sum / count);
    return { ...cell, v: Math.min(1, Math.max(0, v)) };
  });
}

// Along the outline, about this many pixels of the original photo blend person and backdrop.
const BLEND = 2.5;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const isSkin = (k) => !k.bg && k.warm > 0.08 && k.l > 0.12; // warm and not dark: not hair, suit or shirt
const mean = (v) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);

/** Chessboard distance from every pixel to the nearest backdrop pixel (0 on the backdrop). */
export function backdropDistance(mask, R) {
  const d = new Float32Array(R * R);
  for (let i = 0; i < R * R; i += 1) d[i] = mask[i] ? 0 : 1e9;
  for (let y = 0; y < R; y += 1) {
    for (let x = 0; x < R; x += 1) {
      const i = y * R + x;
      if (!d[i]) continue;
      let m = d[i];
      if (x > 0) m = Math.min(m, d[i - 1] + 1);
      if (y > 0) {
        m = Math.min(m, d[i - R] + 1);
        if (x > 0) m = Math.min(m, d[i - R - 1] + 1);
        if (x < R - 1) m = Math.min(m, d[i - R + 1] + 1);
      }
      d[i] = m;
    }
  }
  for (let y = R - 1; y >= 0; y -= 1) {
    for (let x = R - 1; x >= 0; x -= 1) {
      const i = y * R + x;
      if (!d[i]) continue;
      let m = d[i];
      if (x < R - 1) m = Math.min(m, d[i + 1] + 1);
      if (y < R - 1) {
        m = Math.min(m, d[i + R] + 1);
        if (x < R - 1) m = Math.min(m, d[i + R + 1] + 1);
        if (x > 0) m = Math.min(m, d[i + R - 1] + 1);
      }
      d[i] = m;
    }
  }
  return d;
}

/**
 * One cell per SUB*SUB block: backdrop if most of its pixels are. Brightness (l) and warmth
 * come from the person's own pixels and leave out the thin band along the outline where
 * photo pixels mix person and backdrop: counted in, that band makes edge squares glow.
 * edge: the width of that band, in pixels of grey and base.
 */
export function measureCells(grey, base, mask, R, n, edge = 3) {
  const dist = backdropDistance(mask, R);
  const sub = R / n;
  const cells = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      let bgCount = 0;
      let core = 0; let coreL = 0; let coreW = 0;
      let wSum = 0; let wL = 0; let wW = 0;
      for (let y = 0; y < sub; y += 1) {
        for (let x = 0; x < sub; x += 1) {
          const i = (r * sub + y) * R + c * sub + x;
          if (mask[i]) { bgCount += 1; continue; }
          const l = grey[i] / 255;
          const warm = (base[i * 3] - base[i * 3 + 2]) / 255;
          if (dist[i] > edge) { core += 1; coreL += l; coreW += warm; } else {
            const w = dist[i]; // a narrow sliver of person: trust its inner pixels most
            wSum += w; wL += w * l; wW += w * warm;
          }
        }
      }
      const bg = bgCount * 2 > sub * sub;
      cells.push({ r, c, bg, core, l: core ? coreL / core : wSum ? wL / wSum : 0, warm: core ? coreW / core : wSum ? wW / wSum : 0 });
    }
  }
  // A square holding only a sliver of person (no pixel clear of the blend band) takes its
  // shade from the squares just inside it, so the outline never picks up the backdrop.
  return cells.map((k) => {
    if (k.bg || k.core) return k;
    const inner = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const o = cells[(k.r + dr) * n + k.c + dc];
        if ((dr || dc) && k.r + dr >= 0 && k.r + dr < n && k.c + dc >= 0 && k.c + dc < n && !o.bg && o.core) inner.push(o);
      }
    }
    return inner.length ? { ...k, l: mean(inner.map((o) => o.l)), warm: mean(inner.map((o) => o.warm)) } : k;
  });
}

/**
 * A clean outline: lone squares sticking out of the person become backdrop, and backdrop
 * squares boxed in on three sides fill in. Beyond the frame counts as person, because the
 * photo carries on there (shoulders cut by the frame keep their corners).
 */
export function cleanOutline(cells, n) {
  let cur = cells;
  for (let pass = 0; pass < 2; pass += 1) {
    const prev = cur;
    cur = prev.map((k) => {
      const person = [];
      let beyond = 0;
      for (const [dr, dc] of DIRS) {
        const r = k.r + dr;
        const c = k.c + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) { beyond += 1; continue; }
        if (!prev[r * n + c].bg) person.push(prev[r * n + c]);
      }
      if (!k.bg && person.length + beyond <= 1) return { ...k, bg: true };
      if (k.bg && person.length >= 3) return { ...k, bg: false, l: mean(person.map((o) => o.l)), warm: mean(person.map((o) => o.warm)) };
      return k;
    });
  }
  return cur;
}

/**
 * A square far brighter or darker than every square around it reads as a stray dot, not
 * detail (a sliver of white collar, a glint): it takes the middle shade of its neighbours.
 */
export function despeckle(cells, n, margin = 0.15) {
  return cells.map((k) => {
    if (k.bg) return k;
    const around = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const r = k.r + dr;
        const c = k.c + dc;
        if ((!dr && !dc) || r < 0 || c < 0 || r >= n || c >= n) continue;
        if (!cells[r * n + c].bg) around.push(cells[r * n + c].v);
      }
    }
    if (around.length < 5) return k;
    if (k.v <= Math.max(...around) + margin && k.v >= Math.min(...around) - margin) return k;
    return { ...k, v: median(around) };
  });
}

/**
 * Evens out light falling from one side by lifting the side in shadow up to the lit side:
 * a plane fitted to the skin squares (warm, not dark) is divided out, so both halves of the
 * face read as the same bright skin. Multiplying keeps hair, beard and suit dark wherever
 * they are. Values may pass 1 here; the tone mapping after this clamps them.
 */
export function flattenLight(cells, n, amount) {
  if (!amount) return cells;
  const skin = cells.filter(isSkin);
  if (skin.length < 12) return cells;
  const [a, b, c] = fitPlane(skin.map((k) => [k.c / n, k.r / n, k.l]));
  const plane = (k) => a + b * (k.c / n) + c * (k.r / n);
  const lit = median(skin.map(plane).sort((x, y) => y - x).slice(0, Math.ceil(skin.length / 5))); // the lit side
  return cells.map((k) => {
    if (k.bg) return k;
    return { ...k, l: k.l * (lit / Math.max(lit * 0.25, plane(k))) ** amount };
  });
}

/**
 * The photo as n*n cells: background flag and brightness 0..1.
 * tone.contrast: local contrast (CLAHE slope, whole number, 0 = off).
 * tone.flatten: 0..1, how far to lift the side of the face in shadow up to the lit side.
 * tone.gamma: below 1 brightens the face (skin towards the palest shades), above 1 darkens it.
 * tone.equalize: 0..1, how far to spread the shades evenly across the face.
 * tone.sharpen: 0..1, how much to crisp up features on the grid (0 = off).
 */
export async function avatarCells(file, crop, n = 56, tone = {}) {
  const meta = await sharp(file).metadata();
  const side = Math.min(meta.width, meta.height);
  const size = Math.max(8, Math.min(side, Math.round(side * crop.size)));
  const left = Math.max(0, Math.min(meta.width - size, Math.round(meta.width * crop.x)));
  const top = Math.max(0, Math.min(meta.height - size, Math.round(meta.height * crop.y)));
  const R = n * SUB;
  const base = await sharp(file)
    .extract({ left, top, width: size, height: size })
    .resize(R, R, { kernel: 'lanczos3' })
    .flatten({ background: '#ffffff' })
    .removeAlpha()
    .raw()
    .toBuffer();

  let toneImg = sharp(base, { raw: { width: R, height: R, channels: 3 } }).greyscale();
  const slope = Math.round(tone.contrast ?? 0);
  if (slope > 0) toneImg = toneImg.clahe({ width: Math.round(R / 6), height: Math.round(R / 6), maxSlope: slope });
  const grey = await toneImg.raw().toBuffer();

  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  let raw = measureCells(grey, base, backdropMask(base, R), R, n, Math.max(2, Math.round(BLEND * (R / size))));
  raw = cleanOutline(raw, n);
  raw = flattenLight(raw, n, clamp01(tone.flatten ?? 0));

  const fg = raw.filter((k) => !k.bg).map((k) => k.l).sort((a, b) => a - b);
  const lo = fg[Math.floor(fg.length * 0.02)] ?? 0;
  // The palest shade is set by the brightest skin: a white shirt or collar, brighter still,
  // simply stays white instead of pulling the whole face darker.
  const skin = raw.filter(isSkin).map((k) => k.l).sort((a, b) => a - b);
  const ref = skin.length >= 12 ? skin : fg;
  const hi = ref[Math.floor(ref.length * 0.98)] ?? 1;
  const gamma = Math.max(0.2, tone.gamma ?? 1);
  const eq = clamp01(tone.equalize ?? 0);
  const rank = (l) => {
    let a = 0;
    let b = fg.length;
    while (a < b) { const m = (a + b) >> 1; if (fg[m] < l) a = m + 1; else b = m; }
    return a / Math.max(1, fg.length - 1);
  };
  const cells = raw.map(({ r, c, bg, l }) => {
    const linear = clamp01((l - lo) / Math.max(0.01, hi - lo)) ** gamma;
    return { r, c, bg, v: (1 - eq) * linear + eq * Math.min(1, rank(l)) };
  });
  return sharpenCells(despeckle(cells, n), n, clamp01(tone.sharpen ?? 0));
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Smooth blend along colour stops, t in 0..1. */
export function blend(stops, t) {
  const x = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const a = hex(stops[i]);
  const b = hex(stops[i + 1]);
  return `#${a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, '0')).join('')}`;
}

export async function headerCard({ cfg, p, avatar }) {
  const a = new Anim(12);
  let body = '';

  // Portrait: every square gets its own blended colour; one shared square shape keeps
  // the file small. Squares fade in along diagonals, one band at a time.
  const n = Math.round(Math.sqrt(avatar.length));
  const cell = AREA / n;
  const s = +(cell * 0.84).toFixed(2);
  const ax = 52;
  const ay = 42;
  const bands = new Map();
  for (const k of avatar) {
    const fill = k.bg ? p.levels[0] : blend(p.portrait, k.v);
    const use = `<use href="#px" x="${+(ax + k.c * cell).toFixed(1)}" y="${+(ay + k.r * cell).toFixed(1)}" fill="${fill}"/>`;
    const d = k.r + k.c;
    bands.set(d, (bands.get(d) ?? '') + use);
  }
  const maxD = 2 * (n - 1);
  for (const [d, uses] of [...bands].sort((x, y) => x[0] - y[0])) {
    const t = d / maxD;
    body += `<g${cls(a.at('fade', 0.005 + t * 0.14, { dur: 0.03, out: 0.88 + t * 0.04 }))}>${uses}</g>`;
  }

  // Name grid.
  const name = pixelText(cfg.name);
  const cols = name.cols + 4;
  const rows = 11;
  const gx = 440;
  const gc = Math.min(20, Math.floor(800 / cols));
  const gs = Math.round(gc * 0.8);
  const gy = 48;
  const lit = new Set(name.cells.map((c) => `${c.x + 2},${c.y + 2}`));
  const rand = rng(`${cfg.username}-header`);

  let base = '';
  let noise = '';
  let letters = '';
  let clip = '';
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = gx + c * gc;
      const y = gy + r * gc;
      const t = c / cols;
      base += sq(x, y, gs, p.levels[0], cls(a.at('pop', ((c + r) / (cols + rows)) * 0.06, { dur: 0.02, out: 0.9 + t * 0.03 })));
      const roll = rand();
      if (roll > 0.42) {
        const level = roll > 0.93 ? 4 : roll > 0.8 ? 3 : roll > 0.62 ? 2 : 1;
        // Hidden at rest; only visible while the graph is "random".
        noise += sq(x, y, gs, p.levels[level], ` opacity="0"${cls(a.at('fade', 0.02 + t * 0.06, { dur: 0.03, out: 0.2 + t * 0.08, outDur: 0.03 }))}`);
      }
      if (lit.has(`${c},${r}`)) {
        letters += sq(x, y, gs, p.strong, cls(a.at('pop', 0.2 + t * 0.08, { dur: 0.025, out: 0.9 + t * 0.03 })));
        clip += sq(x, y, gs, '#000');
      }
    }
  }
  body += base + noise + letters;

  // A soft light sweeps across the letters once they are lit.
  const gw = cols * gc;
  const sweep = a.custom('sweep', `0%,31%{opacity:0;transform:translateX(0)}32%{opacity:1;transform:translateX(0)}41%{opacity:1;transform:translateX(${gw + 160}px)}42%,100%{opacity:0;transform:translateX(${gw + 160}px)}`, { ease: 'ease-in-out' });
  body += `<g clip-path="url(#letters)"><rect x="${gx - 160}" y="${gy}" width="160" height="${rows * gc}" fill="url(#sweepfill)" opacity="0" class="${sweep}"/></g>`;

  const tx = gx + 2 * gc;
  body += `<text x="${tx}" y="324" font-size="40" class="b ${a.at('rise', 0.3, { out: 0.9 })}">${esc(cfg.role)}</text>`;
  body += `<g class="${a.at('rise', 0.34, { out: 0.9 })}">${sq(tx, 346, 16, p.strong)}<text x="${tx + 28}" y="362" font-size="24" class="m">${esc(cfg.location)}</text></g>`;

  const defs = `<rect id="px" width="${s}" height="${s}" rx="${+(s * 0.2).toFixed(2)}"/>`
    + `<clipPath id="letters">${clip}</clipPath>`
    + `<linearGradient id="sweepfill" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${p.sweep}" stop-opacity="0"/>`
    + `<stop offset=".5" stop-color="${p.sweep}" stop-opacity=".6"/><stop offset="1" stop-color="${p.sweep}" stop-opacity="0"/></linearGradient>`;

  return renderCard({
    w: W, h: H, p, anim: a, defs, body,
    title: `${cfg.fullName}: portrait drawn in squares next to the name ${cfg.name} spelled in contribution squares. ${cfg.role}, ${cfg.location}.`,
  });
}
