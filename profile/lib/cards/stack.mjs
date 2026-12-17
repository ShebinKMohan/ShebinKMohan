// Stack: tools as square tiles with their logos, flipping in one by one.
import { Anim } from '../anim.mjs';
import { renderCard, esc, cls } from '../svg.mjs';
import { iconSvg } from '../icons.mjs';
import { fit } from '../text.mjs';

const W = 1280;
const PER_ROW = 8;
const GAP = 16;
const TILE = (W - 80 - GAP * (PER_ROW - 1)) / PER_ROW;

export async function stackCard({ cfg, p }) {
  const a = new Anim(12);
  const tools = cfg.stack.slice(0, 16);
  const rows = Math.ceil(tools.length / PER_ROW);
  const top = 80;
  const h = top + rows * TILE + (rows - 1) * GAP + 40;
  let body = '';

  tools.forEach((t, i) => {
    const x = 40 + (i % PER_ROW) * (TILE + GAP);
    const y = top + Math.floor(i / PER_ROW) * (TILE + GAP);
    const icon = 46;
    const tile = `<rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="12" fill="${p.levels[0]}" stroke="${p.border}" stroke-width="1.5"/>`
      + iconSvg(t.icon, x + (TILE - icon) / 2, y + 26, icon, p.text)
      + `<text x="${x + TILE / 2}" y="${y + TILE - 22}" font-size="17" text-anchor="middle">${esc(fit(t.name, 11))}</text>`;
    body += `<g${cls(a.at('flip', 0.02 + i * 0.018, { dur: 0.04, out: 0.88 + i * 0.004 }))}>${tile}</g>`;
  });

  return renderCard({
    w: W, h, p, anim: a, body, label: 'stack',
    title: `Tools I work with: ${tools.map((t) => t.name).join(', ')}.`,
  });
}
