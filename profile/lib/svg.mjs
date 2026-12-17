// The frame every card shares: size, background, border, font, label, "Sample data" pill.
import { fontFaceCss } from './font.mjs';

export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const unesc = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/** Every character drawn as text in this SVG fragment, for font subsetting. */
export function textChars(svg) {
  let out = '';
  for (const m of svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)) out += unesc(m[1].replace(/<[^>]+>/g, ''));
  return out;
}

export const sq = (x, y, size, fill, extra = '') =>
  `<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${size}" height="${size}" rx="${+(size * 0.2).toFixed(2)}" fill="${fill}"${extra}/>`;

export const cls = (c) => (c ? ` class="${c}"` : '');

/** Small label in the top-left corner, optional note on the right. */
function label(p, w, text, right, sample) {
  let s = `<rect x="40" y="35" width="14" height="14" rx="3" fill="${p.strong}"/>`
    + `<text x="66" y="49" font-size="20" class="m">${esc(text)}</text>`;
  if (right) s += `<text x="${w - 40 - (sample ? 160 : 0)}" y="49" font-size="20" class="m" text-anchor="end">${esc(right)}</text>`;
  return s;
}

function samplePill(p, w) {
  return `<rect x="${w - 180}" y="28" width="140" height="30" rx="15" fill="none" stroke="${p.accent}" stroke-width="1.5"/>`
    + `<text x="${w - 110}" y="48" font-size="16" class="ac b" text-anchor="middle">Sample data</text>`;
}

export async function renderCard({ w, h, p, title, label: lab, right, sample = false, anim, defs = '', body }) {
  const top = (lab ? label(p, w, lab, right, sample) : '') + (sample ? samplePill(p, w) : '');
  const content = top + body;
  const fonts = await fontFaceCss(textChars(content));
  const css = `${fonts}`
    + `text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,monospace;fill:${p.text}}`
    + `.m{fill:${p.muted}}.ac{fill:${p.accent}}.b{font-weight:700}`
    + '*{transform-box:fill-box;transform-origin:center}'
    + (anim ? anim.css() : '')
    + '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title">`
    + `<title id="title">${esc(title)}</title>`
    + `<defs>${defs}</defs><style>${css}</style>`
    + `<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="18" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>`
    + content
    + '</svg>\n';
}
