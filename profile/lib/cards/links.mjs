// Links: one small button card per link, each wrapped in a link in the README.
import { Anim } from '../anim.mjs';
import { renderCard, esc, cls } from '../svg.mjs';
import { iconSvg } from '../icons.mjs';
import { fit } from '../text.mjs';

export async function linkCard({ link, p }) {
  const W = 300;
  const H = 84;
  const a = new Anim(10);
  const body = `<g${cls(a.at('pop', 0.02, { out: 0.9 }))}>${iconSvg(link.icon, 28, 26, 32, p.strong)}</g>`
    + `<text x="76" y="51" font-size="25" class="b ${a.at('slide', 0.06, { out: 0.9 })}">${esc(fit(link.label, 10))}</text>`
    + `<g${cls(a.at('fade', 0.12, { out: 0.9 }))}>${iconSvg('arrow', W - 52, 30, 24, p.muted)}</g>`;
  return renderCard({ w: W, h: H, p, anim: a, body, title: `${link.label}` });
}
