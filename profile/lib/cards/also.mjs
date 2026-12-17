// Also: one more piece of work, drawn as a card so the README stays cards only.
// The text before the first colon is the headline; the rest is the detail under it.
import { Anim } from '../anim.mjs';
import { renderCard, esc } from '../svg.mjs';
import { charWidth } from '../font.mjs';
import { wrap } from '../text.mjs';

export async function alsoCard({ cfg, p }) {
  const W = 1280;
  const a = new Anim(12);
  const text = String(cfg.also);
  const cut = text.indexOf(': ');
  const lead = cut > 0 ? text.slice(0, cut + 1) : text;
  const rest = cut > 0 ? text.slice(cut + 2) : '';
  let y = 110;
  let body = '';
  wrap(lead, Math.floor((W - 80) / charWidth(24)), 2).forEach((line, i) => {
    body += `<text x="40" y="${y}" font-size="24" class="b ${a.at('slide', 0.03 + i * 0.03, { out: 0.9 })}">${esc(line)}</text>`;
    y += 34;
  });
  y += 8;
  wrap(rest, Math.floor((W - 80) / charWidth(20)), 3).forEach((line, i) => {
    body += `<text x="40" y="${y}" font-size="20" class="m ${a.at('rise', 0.08 + i * 0.03, { out: 0.9 })}">${esc(line)}</text>`;
    y += 30;
  });
  return renderCard({ w: W, h: y + 10, p, anim: a, body, label: 'also', right: cfg.alsoLabel, title: text });
}
