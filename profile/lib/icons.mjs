// Logos from simple-icons, drawn in one colour so the palette stays orange.
// Where simple-icons has no logo, a simple line icon stands in.
import * as simpleIcons from 'simple-icons';

// 24x24 line icons, drawn with stroke.
const LINE = {
  database: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  spark: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
  hexagon: 'M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4zM12 8.3l3.2 1.85v3.7L12 15.7l-3.2-1.85v-3.7z',
  vectors: 'M3 15h5v5H3zM16 15h5v5h-5zM9.5 3h5v5h-5zM8 17.5h8M10.5 8l-4 7M13.5 8l4 7',
  globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9M12 3c-2.5 2.5-3.8 5.5-3.8 9s1.3 6.5 3.8 9',
  mail: 'M3 5.5h18v13H3zM3 6.5l9 6.5 9-6.5',
  linkedin: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 10.5V17M8 7.2v.1M11.8 17v-6.5M11.8 13.4c0-1.9 1.1-2.9 2.6-2.9s2.4 1 2.4 2.9V17',
  arrow: 'M7 17L17 7M9 7h8v8',
  box: 'M4 4h16v16H4z',
};

function brand(slug) {
  const key = `si${slug.charAt(0).toUpperCase()}${slug.slice(1).toLowerCase()}`;
  return simpleIcons[key]?.path ?? null;
}

/** { kind: 'line' | 'brand', path } for a config icon name. Never throws. */
export function resolveIcon(name) {
  const n = String(name || '').toLowerCase();
  if (LINE[n]) return { kind: 'line', path: LINE[n] };
  const path = brand(n);
  if (path) return { kind: 'brand', path };
  return { kind: 'line', path: LINE.box };
}

/** The icon as SVG, its top-left at (x, y), `size` wide. */
export function iconSvg(name, x, y, size, color) {
  const icon = resolveIcon(name);
  const s = +(size / 24).toFixed(4);
  const paint = icon.kind === 'brand'
    ? `fill="${color}"`
    : `fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="${icon.path}" ${paint}/></g>`;
}
