// Footer: `git push origin main`, a bar of squares filling up, then "Everything up-to-date".
import { Anim } from '../anim.mjs';
import { renderCard, sq, cls } from '../svg.mjs';
import { charWidth } from '../font.mjs';

export async function footerCard({ p }) {
  const W = 1280;
  const H = 200;
  const a = new Anim(12);
  const fs = 24;
  const cw = charWidth(fs);
  const cmd = 'git push origin main';

  let body = `<text x="40" y="66" font-size="${fs}" class="ac b">$</text>`
    + `<text x="${40 + 2 * cw}" y="66" font-size="${fs}">${cmd}</text>`;
  // Typing: a cover in the card colour shrinks to the right in steps. At rest it is gone.
  const typing = a.custom('typing', `0%,3%{transform:scaleX(1);animation-timing-function:steps(${cmd.length},end)}20%,90%{transform:scaleX(0)}93%,100%{transform:scaleX(1)}`);
  body += `<rect x="${40 + 2 * cw - 2}" y="40" width="${cmd.length * cw + 8}" height="34" fill="${p.bg}" style="transform:scaleX(0);transform-origin:right" class="${typing}"/>`;

  const label = 'Writing objects:';
  body += `<text x="40" y="116" font-size="${fs}" class="m ${a.at('fade', 0.22, { out: 0.9 })}">${label}</text>`;
  const bx = 40 + (label.length + 1) * cw;
  const n = 32;
  for (let k = 0; k < n; k += 1) {
    body += sq(bx + k * 20, 98, 16, p.levels[k === n - 1 ? 4 : 3], cls(a.at('pop', 0.25 + k * 0.008, { dur: 0.02, out: 0.9 })));
  }
  body += `<text x="${bx + n * 20 + 12}" y="116" font-size="${fs}" class="b ${a.at('fade', 0.52, { out: 0.9 })}">100%</text>`;
  body += `<text x="40" y="166" font-size="${fs}" class="ac b ${a.at('rise', 0.56, { out: 0.9 })}">Everything up-to-date</text>`;
  const blink = a.custom('blink', '0%,49%{opacity:1}50%,100%{opacity:0}', { T: 1.1, ease: 'steps(1,end)' });
  body += `<g${cls(a.at('fade', 0.58, { out: 0.9 }))}><rect x="${40 + 22 * cw + 6}" y="146" width="13" height="24" fill="${p.strong}" class="${blink}"/></g>`;

  return renderCard({ w: W, h: H, p, anim: a, body, title: 'git push origin main. Everything up-to-date.' });
}
