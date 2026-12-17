// Local preview of the GitHub profile page with this README, to check it before pushing.
//   npm run preview  ->  http://localhost:4173   (add ?theme=dark or ?theme=light)
//
// README.md is read on every request and shown the way GitHub shows it: its HTML stays as
// written, the comment is hidden, and the few Markdown lines become a list and a paragraph.
// Around it is a copy of the profile page a signed-out visitor sees. The sidebar and the
// repository cards come from profile/data/profile.json when it exists (copied from the live
// profile, not committed); the contribution graph comes from profile/data/github.json, which
// fetch.mjs writes. The server listens on this machine only and hands out nothing but the
// page, the cards and the avatar.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolveIcon } from './lib/icons.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4173;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];
const TYPES = { svg: 'image/svg+xml', jpg: 'image/jpeg' };

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Inline Markdown as GitHub renders it: `code`, [text](url) and **bold**; the rest escaped. */
function inline(text) {
  const codes = [];
  let s = esc(text).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}

/** README.md as GitHub shows it, for the kinds of Markdown this README uses. */
export function readmeHtml(markdown) {
  const blocks = String(markdown).replace(/\r\n/g, '\n').split(/\n\s*\n/)
    .map((b) => b.trim()).filter(Boolean);
  return blocks.map((block) => {
    if (block.startsWith('<!--')) return block.replace(/<!--[\s\S]*?-->/g, '').trim();
    if (block.startsWith('<')) return block;
    const lines = block.split('\n');
    if (lines.every((l) => /^[-*] /.test(l))) {
      return `<ul dir="auto">\n${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('\n')}\n</ul>`;
    }
    return `<p dir="auto">${inline(lines.join('\n'))}</p>`;
  }).filter(Boolean).join('\n');
}

/**
 * Show the card images a dark or light visitor gets. GitHub picks them from the visitor's
 * theme; here the theme comes from ?theme=. 'auto' leaves the choice to the browser.
 */
export function forceTheme(html, theme) {
  if (theme !== 'dark' && theme !== 'light') return html;
  return html.replace(/media="\(prefers-color-scheme:\s*(dark|light)\)"/g,
    (_, want) => `media="${want === theme ? 'all' : 'not all'}"`);
}

/** The repo file a request may read (a card or the avatar), or null for anything else. */
export function servable(pathname) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return null; }
  if (p === '/profile/avatar.jpg') return 'profile/avatar.jpg';
  return /^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(p) ? p.slice(1) : null;
}

/** Where the month names go over the contribution graph: the first week of each month. */
export function monthLabels(weeks) {
  const month = (week) => (week?.[0]?.date ? Number(week[0].date.slice(5, 7)) - 1 : -1);
  return weeks.flatMap((week, col) => {
    const m = month(week);
    return m >= 0 && m !== month(weeks[col - 1]) ? [{ col, label: MONTHS[m] }] : [];
  });
}

// 16px line icons in the spirit of GitHub's, and the logos from profile/lib/icons.mjs.
const ICON = {
  book: 'M1.75 2.75h4A2.25 2.25 0 0 1 8 5v8.25a1.75 1.75 0 0 0-1.75-1.75h-4.5zM14.25 2.75h-4A2.25 2.25 0 0 0 8 5v8.25a1.75 1.75 0 0 1 1.75-1.75h4.5z',
  repo: 'M2.75 12.5V2.75a1 1 0 0 1 1-1h9.5v10h-9.5a1 1 0 0 0-1 1 1 1 0 0 0 1 1h1.5M7.5 11.75V15l1.25-.9L10 15v-3.25',
  table: 'M1.75 2.75h12.5v10.5H1.75zM1.75 6.25h12.5M6.25 6.25v7',
  package: 'M8 1.5l6 3.25v6.5L8 14.5l-6-3.25v-6.5zM2 4.75 8 8l6-3.25M8 8v6.5',
  star: 'M8 1.75l1.9 3.85 4.25.62-3.08 3 .73 4.23L8 11.45l-3.8 2 .73-4.23-3.08-3 4.25-.62z',
  location: 'M8 14.5s4.75-4.2 4.75-8a4.75 4.75 0 0 0-9.5 0c0 3.8 4.75 8 4.75 8zM8 4.75a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5z',
  people: 'M5.5 2.75a2.25 2.25 0 1 1 0 4.5 2.25 2.25 0 0 1 0-4.5zM1.5 13.25a4 4 0 0 1 8 0M10.75 3.5a2 2 0 1 1 0 4M11.5 9.6a3.5 3.5 0 0 1 3 3.65',
  search: 'M7 2.25a4.75 4.75 0 1 1 0 9.5 4.75 4.75 0 0 1 0-9.5zM10.5 10.5l3.75 3.75',
  chevron: 'M4.5 6.25 8 9.75l3.5-3.5',
  sliders: 'M2 4.5h7.5M12.5 4.5H14M2 11.5h1.5M6.5 11.5H14M11 3v3M5 10v3',
};
const icon = (name, size = 16) => `<svg class="oi" viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true"><path d="${ICON[name]}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function logo(name, size) {
  const { kind, path } = resolveIcon(name);
  const paint = kind === 'brand' ? 'fill="currentColor"'
    : 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  return `<svg class="oi" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${path}" ${paint}/></svg>`;
}

// Primer's colours for GitHub's light and dark themes.
const TOKENS = {
  light: {
    bg: '#ffffff', border: '#d1d9e0', 'border-muted': '#d1d9e0b3', badge: '#f6f8fa', fg: '#1f2328', 'fg-muted': '#59636e',
    accent: '#0969da', 'accent-emphasis': '#0969da', 'btn-bg': '#f6f8fa', 'btn-fg': '#25292e',
    'nav-active': '#fd8c73', neutral: '#818b981f', 'avatar-border': '#1f232826', 'c-line': '#1f23280d',
    c0: '#eff2f5', c1: '#aceebb', c2: '#4ac26b', c3: '#2da44e', c4: '#116329',
  },
  dark: {
    bg: '#0d1117', border: '#3d444d', 'border-muted': '#3d444db3', badge: '#212830', fg: '#f0f6fc', 'fg-muted': '#9198a1',
    accent: '#4493f8', 'accent-emphasis': '#1f6feb', 'btn-bg': '#212830', 'btn-fg': '#f0f6fc',
    'nav-active': '#f78166', neutral: '#656c7633', 'avatar-border': '#ffffff26', 'c-line': '#0104090d',
    c0: '#151b23', c1: '#033a16', c2: '#196c2e', c3: '#2ea043', c4: '#56d364',
  },
};
const vars = (t) => Object.entries(TOKENS[t]).map(([k, v]) => `--${k}:${v}`).join(';');
const MONO = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

const CSS = `
:root{${vars('light')};color-scheme:light}
:root[data-theme="dark"]{${vars('dark')};color-scheme:dark}
@media (prefers-color-scheme:dark){:root[data-theme="auto"]{${vars('dark')};color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji"}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.oi{flex:none;vertical-align:text-bottom}
.preview-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 14px;min-height:32px;padding:4px 16px;background:#E0621F;color:#fff;font-size:13px}
.preview-bar a{color:#fff;opacity:.85}
.preview-bar a.on{opacity:1;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.gh-header{display:flex;align-items:center;height:68px;padding:0 16px;background:#000;color:#fff;font-size:16px}
.gh-header .oi{color:#fff}
.gh-menu{display:flex;gap:4px;margin-left:16px}
.gh-menu span{display:inline-flex;align-items:center;gap:4px;padding:6px 8px}
.gh-right{display:flex;align-items:center;gap:16px;margin-left:auto}
.gh-search{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border:1px solid #3d444d;border-radius:6px}
.gh-signup{padding:3px 11px;border-radius:6px;background:#fff;color:#000;line-height:24px}
.container{max-width:1280px;margin:0 auto;padding:0 32px}
.profile-nav{padding-top:24px;border-bottom:1px solid var(--border)}
.nav-inner{display:flex}
.nav-spacer{flex:none;width:320px}
.tabs{display:flex;align-items:center;gap:8px;height:48px}
.tab{position:relative;display:inline-flex;align-items:center;gap:8px;height:30px;padding:0 8px;border-radius:6px;color:var(--fg);white-space:nowrap}
.tab .oi{color:var(--fg-muted)}
.tab.selected{font-weight:600}
.tab.selected::after{content:"";position:absolute;left:0;right:0;bottom:-10px;height:2px;border-radius:6px;background:var(--nav-active)}
.counter{display:inline-block;min-width:20px;padding:0 6px;border-radius:2em;background:var(--neutral);color:var(--fg);font-size:12px;font-weight:500;line-height:18px;text-align:center}
.layout{display:grid;grid-template-columns:296px minmax(0,1fr);gap:24px;padding-top:24px}
.sidebar{position:relative;z-index:2;margin-top:-56px}
.avatar-wrap{position:relative}
.avatar{display:block;width:100%;height:auto;aspect-ratio:1;border-radius:50%;box-shadow:0 0 0 1px var(--avatar-border)}
.status{position:absolute;right:2px;bottom:33px;display:flex;align-items:center;justify-content:center;width:38px;height:38px;border:1px solid var(--border);border-radius:50%;background:var(--bg);font-size:16px}
.names{margin:16px 0 0;font-weight:400}
.fullname{display:block;font-size:24px;font-weight:600;line-height:1.25}
.login{display:block;color:var(--fg-muted);font-size:20px;font-weight:300;line-height:24px}
.btn{display:block;width:100%;height:32px;margin:16px 0;padding:0 12px;border:1px solid var(--border);border-radius:6px;background:var(--btn-bg);color:var(--btn-fg);font-family:inherit;font-size:14px;font-weight:500;line-height:30px;text-align:center}
.bio{margin:0 0 16px;font-size:16px}
.follow{display:flex;align-items:center;gap:4px;margin:0 0 16px;color:var(--fg-muted)}
.follow b{color:var(--fg);font-weight:600}
.vcard{margin:0;padding:0;list-style:none}
.vcard li{display:flex;align-items:center;gap:8px;margin-top:4px}
.vcard .oi{color:var(--fg-muted)}
.vcard a{color:var(--fg)}
.side-section{margin-top:16px;padding-top:16px;border-top:1px solid var(--border-muted)}
.side-section h2{margin:0 0 8px;font-size:16px;font-weight:600}
.badges{display:flex;flex-wrap:wrap;gap:8px}
.badges img{width:64px;height:64px}
.report{color:var(--fg-muted);font-size:12px}
.readme-box{padding:24px;border:1px solid var(--border);border-radius:6px;background:var(--bg)}
.readme-head{margin-bottom:16px;font:12px/1.5 ${MONO}}
.readme-head a{color:var(--fg)}
.readme-head b{font-weight:600}
.readme-head span{color:var(--fg-muted)}
.markdown-body{font-size:14px;line-height:1.5;word-wrap:break-word}
.markdown-body>:first-child{margin-top:0!important}
.markdown-body>:last-child{margin-bottom:0!important}
.markdown-body p,.markdown-body ul{margin:0 0 16px}
.markdown-body ul{padding-left:2em}
.markdown-body li+li{margin-top:.25em}
.markdown-body strong{font-weight:600}
.markdown-body img{max-width:100%;box-sizing:content-box;border-style:none;background-color:var(--bg)}
.markdown-body code{padding:.2em .4em;border-radius:6px;background:var(--neutral);font:85% ${MONO}}
.section-title{margin:24px 0 8px;font-size:16px;font-weight:400}
.pins{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:0;padding:0;list-style:none}
.pin{display:flex;flex-direction:column;padding:16px;border:1px solid var(--border);border-radius:6px;background:var(--bg)}
.pin-top{display:flex;align-items:center;gap:8px}
.pin-top .oi{color:var(--fg-muted)}
.pin-name{font-weight:600;word-break:break-all}
.label{margin-left:auto;padding:0 7px;border:1px solid var(--border);border-radius:2em;color:var(--fg-muted);font-size:12px;font-weight:500;line-height:18px;white-space:nowrap}
.pin-desc{flex:auto;margin:8px 0 0;color:var(--fg-muted);font-size:12px}
.pin-meta{display:flex;gap:16px;margin:8px 0 0;color:var(--fg-muted);font-size:12px}
.pin-meta span{display:inline-flex;align-items:center;gap:4px}
.dot{width:12px;height:12px;border:1px solid var(--c-line);border-radius:50%}
.contrib{display:grid;grid-template-columns:minmax(0,1fr) 118px;gap:32px;margin-top:24px}
.contrib .section-title:first-child{margin-top:0}
.graph{padding:8px 0;border:1px solid var(--border);border-radius:6px}
.graph-scroll{overflow-x:auto;padding:0 12px}
.graph svg{display:block}
.graph text{fill:var(--fg);font-size:12px}
.graph rect{stroke:var(--c-line);stroke-width:1}
.d0{fill:var(--c0)}.d1{fill:var(--c1)}.d2{fill:var(--c2)}.d3{fill:var(--c3)}.d4{fill:var(--c4)}
.graph-foot{display:flex;align-items:center;justify-content:space-between;margin-top:4px;padding:0 16px;color:var(--fg-muted);font-size:12px}
.graph-foot a{color:var(--fg-muted)}
.legend{display:flex;align-items:center;gap:3px}
.legend i{width:10px;height:10px;border-radius:2px;outline:1px solid var(--c-line);outline-offset:-1px}
.legend span{margin:0 4px}
.years{position:sticky;top:16px;align-self:start;margin:32px 0 0;padding:0;list-style:none}
.years a{display:block;margin-bottom:8px;padding:8px 16px;border-radius:6px;color:var(--fg-muted);font-size:12px}
.years a.on{background:var(--accent-emphasis);color:#fff}
.month{display:flex;align-items:center;gap:8px;margin-top:16px;font-size:12px;font-weight:600}
.month span{color:var(--fg-muted);font-weight:400}
.month::after{content:"";flex:1;height:1px;background:var(--border-muted)}
.no-activity{margin:16px 0;color:var(--fg-muted)}
.tl-item{position:relative;display:flex;padding:16px 0;margin-left:16px}
.tl-item::before{content:"";position:absolute;top:0;bottom:0;left:0;width:2px;background:var(--border-muted)}
.tl-badge{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;flex-shrink:0;width:32px;height:32px;margin:0 8px 0 -15px;border:2px solid var(--bg);border-radius:50%;background:var(--badge);color:var(--fg-muted)}
.tl-badge svg{fill:currentColor}
.tl-body{flex:auto;min-width:0;margin-top:4px;color:var(--fg-muted);font-size:16px;line-height:1.25}
.tl-range{float:right;padding-top:4px;font-size:12px}
.more{color:var(--accent);background:var(--bg)}
.gh-footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 16px;max-width:1280px;margin:40px auto 0;padding:32px 16px 40px;color:var(--fg-muted);font-size:12px}
.gh-footer nav{display:flex;flex-wrap:wrap;gap:8px 16px}
.gh-footer a{color:var(--fg-muted)}
@media (max-width:1011.98px){
  .container{padding:0 24px}.nav-spacer{width:272px}.gh-menu{display:none}
  .layout{grid-template-columns:256px minmax(0,1fr);gap:16px}
  .contrib{grid-template-columns:minmax(0,1fr)}.years{display:none}
}
@media (max-width:767.98px){
  .container{padding:0 16px}.nav-spacer{display:none}.gh-signin{display:none}
  .layout{grid-template-columns:minmax(0,1fr)}.sidebar{margin-top:0}
  .avatar-wrap{display:inline-block;width:25%;min-width:64px;vertical-align:middle}.status{display:none}
  .names{display:inline-block;margin:0 0 0 16px;vertical-align:middle}
  .pins{grid-template-columns:minmax(0,1fr)}
}`;

async function readJson(rel) {
  try { return JSON.parse(await readFile(join(ROOT, rel), 'utf8')); } catch { return null; }
}

function profileData(prof, gh, cfg) {
  const login = prof?.login || gh?.login || 'you';
  return {
    login,
    name: prof?.name || login,
    bio: prof?.bio || '',
    status: prof?.status || null,
    followers: prof?.followers ?? gh?.totals?.followers ?? 0,
    following: prof?.following ?? 0,
    location: prof?.location || cfg?.location || '',
    social: prof?.social || [],
    achievements: prof?.achievements || [],
    repositories: prof?.counts?.repositories ?? gh?.totals?.repos ?? 0,
    stars: prof?.counts?.stars ?? 0,
    popular: prof?.popular || [],
    years: prof?.years?.length ? prof.years : [new Date().getFullYear()],
    activity: prof?.activity ?? null,
  };
}

function dayTip(d) {
  const [, m, day] = d.date.split('-').map(Number);
  const n = d.count ? `${d.count} contribution${d.count === 1 ? '' : 's'}` : 'No contributions';
  return `${n} on ${MONTH_NAMES[m - 1]} ${day}.`;
}

function calendarSvg(weeks) {
  const STEP = 13; const LEFT = 30; const TOP = 20;
  const width = LEFT + weeks.length * STEP;
  const height = TOP + 7 * STEP;
  const months = monthLabels(weeks).map(({ col, label }) => `<text x="${LEFT + col * STEP}" y="12">${label}</text>`).join('');
  const days = [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']].map(([r, t]) => `<text x="0" y="${TOP + r * STEP + 9}">${t}</text>`).join('');
  const cells = weeks.map((week, c) => week.map((d) => {
    const r = new Date(`${d.date}T00:00:00Z`).getUTCDay();
    return `<rect class="d${Math.min(4, Math.max(0, d.level | 0))}" x="${LEFT + c * STEP + 0.5}" y="${TOP + r * STEP + 0.5}" width="9" height="9" rx="2"><title>${dayTip(d)}</title></rect>`;
  }).join('')).join('');
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Contribution graph">${months}${days}${cells}</svg>`;
}

function pinHtml(p, login) {
  const meta = [
    p.language ? `<span><span class="dot" style="background:${esc(p.color || '#8b949e')}"></span>${esc(p.language)}</span>` : '',
    p.stars ? `<span>${icon('star')}${p.stars}</span>` : '',
  ].join('');
  return `<li class="pin">
  <div class="pin-top">${icon('repo')}<a class="pin-name" href="https://github.com/${esc(login)}/${esc(p.name)}">${esc(p.name)}</a><span class="label">Public</span></div>
  <p class="pin-desc">${esc(p.description || '')}</p>
  ${meta ? `<p class="pin-meta">${meta}</p>` : ''}
</li>`;
}

// GitHub's lock octicon, as on a "contributions in private repositories" line.
const LOCK = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M4 4a4 4 0 0 1 8 0v2h.25c.966 0 1.75.784 1.75 1.75v5.5A1.75 1.75 0 0 1 12.25 15h-8.5A1.75 1.75 0 0 1 2 13.25v-5.5C2 6.784 2.784 6 3.75 6H4Zm8.25 3.5h-8.5a.25.25 0 0 0-.25.25v5.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-5.5a.25.25 0 0 0-.25-.25ZM10.5 6V4a2.5 2.5 0 1 0-5 0v2Z"/></svg>';

/** "Contribution activity": the month's lines copied from the live page, else a plain fallback. */
export function activityHtml(p, now, thisMonth) {
  const a = p.activity;
  if (a?.items?.length) {
    return `<div class="month">${esc(a.month)} <span>${esc(a.year)}</span></div>`
      + a.items.map((it) => `<div class="tl-item"><div class="tl-badge">${it.icon === 'lock' ? LOCK : ''}</div>`
        + `<div class="tl-body"><span class="tl-range">${esc(it.range ?? '')}</span>${esc(it.text)}</div></div>`).join('');
  }
  return `<div class="month">${MONTH_NAMES[now.getMonth()]} <span>${now.getFullYear()}</span></div>`
    + `<p class="no-activity">${thisMonth ? `${thisMonth} contribution${thisMonth === 1 ? '' : 's'} so far this month.` : `${esc(p.login)} has no activity yet for this period.`}</p>`;
}

function pageHtml({ theme, p, readme, calendar, fetchedAt }) {
  const weeks = calendar?.weeks || [];
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const thisMonth = weeks.flat().filter((d) => d.date.startsWith(ym)).reduce((s, d) => s + d.count, 0);
  const fetched = fetchedAt ? new Date(fetchedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;
  const themeLink = (t, label) => `<a href="?theme=${t}"${t === theme ? ' class="on"' : ''}>${label}</a>`;
  const tab = (name, label, count, selected) => `<a class="tab${selected ? ' selected' : ''}" href="#">${icon(name)}${label}${count ? ` <span class="counter">${count}</span>` : ''}</a>`;
  return `<!doctype html>
<html lang="en" data-theme="${theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.login)} (${esc(p.name)}) · local preview of the GitHub profile</title>
<style>${CSS}</style>
</head>
<body>
<div class="preview-bar"><span><strong>Local preview</strong> of github.com/${esc(p.login)} with the new README, as a signed-out visitor sees it. Not live.${fetched ? ` Numbers fetched from GitHub on ${fetched}.` : ' No GitHub numbers fetched yet: the cards show sample data.'}</span><span>Theme: ${themeLink('auto', 'Auto')} · ${themeLink('dark', 'Dark')} · ${themeLink('light', 'Light')}</span></div>
<header class="gh-header">
  ${logo('github', 32)}
  <nav class="gh-menu">${['Products', 'Developers', 'Businesses', 'Resources'].map((m) => `<span>${m} ${icon('chevron', 12)}</span>`).join('')}<span>Pricing</span></nav>
  <div class="gh-right"><span class="gh-search">${icon('search')}</span><span class="gh-signin">Sign in</span><span class="gh-signup">Sign up</span>${icon('sliders')}</div>
</header>
<div class="profile-nav"><div class="container nav-inner"><div class="nav-spacer"></div><nav class="tabs">
  ${tab('book', 'Overview', 0, true)}${tab('repo', 'Repositories', p.repositories)}${tab('table', 'Projects')}${tab('package', 'Packages')}${tab('star', 'Stars', p.stars)}
</nav></div></div>
<div class="container layout">
  <aside class="sidebar">
    <div class="avatar-wrap"><img class="avatar" src="/profile/avatar.jpg" width="296" height="296" alt="">${p.status ? `<span class="status" title="${esc(p.status.message)}">${esc(p.status.emoji)}</span>` : ''}</div>
    <h1 class="names"><span class="fullname">${esc(p.name)}</span><span class="login">${esc(p.login)}</span></h1>
    <div class="btn">Follow</div>
    ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}
    <p class="follow">${icon('people')} <b>${p.followers}</b> followers · <b>${p.following}</b> following</p>
    <ul class="vcard">
      ${p.location ? `<li>${icon('location')}${esc(p.location)}</li>` : ''}
      ${p.social.map((s) => `<li>${logo(s.icon, 16)}<a href="${esc(s.url)}">${esc(s.label)}</a></li>`).join('')}
    </ul>
    ${p.achievements.length ? `<div class="side-section"><h2>Achievements</h2><div class="badges">${p.achievements.map((a) => `<img src="${esc(a.image)}" alt="Achievement: ${esc(a.name)}" title="${esc(a.name)}">`).join('')}</div></div>` : ''}
    <div class="side-section"><span class="report">Block or report user</span></div>
  </aside>
  <main>
    <div class="readme-box">
      <div class="readme-head"><a href="https://github.com/${esc(p.login)}/${esc(p.login)}">${esc(p.login)}</a> / <b>README</b><span>.md</span></div>
      <article class="markdown-body">
${readme}
      </article>
    </div>
    ${p.popular.length ? `<h2 class="section-title">Popular repositories</h2>
    <ol class="pins">${p.popular.map((r) => pinHtml(r, p.login)).join('')}</ol>` : ''}
    <div class="contrib">
      <div>
        <h2 class="section-title">${(calendar?.total ?? 0).toLocaleString('en-US')} contribution${calendar?.total === 1 ? '' : 's'} in the last year</h2>
        <div class="graph">
          <div class="graph-scroll">${calendarSvg(weeks)}</div>
          <div class="graph-foot"><a href="https://docs.github.com/articles/why-are-my-contributions-not-showing-up-on-my-profile">Learn how we count contributions</a><span class="legend"><span>Less</span><i style="background:var(--c0)"></i><i style="background:var(--c1)"></i><i style="background:var(--c2)"></i><i style="background:var(--c3)"></i><i style="background:var(--c4)"></i><span>More</span></span></div>
        </div>
        <h2 class="section-title">Contribution activity</h2>
        ${activityHtml(p, now, thisMonth)}
        <div class="btn more">Show more activity</div>
      </div>
      <ul class="years">${p.years.map((y, i) => `<li><a href="#"${i === 0 ? ' class="on"' : ''}>${y}</a></li>`).join('')}</ul>
    </div>
  </main>
</div>
<footer class="gh-footer">${logo('github', 24)}<span>© ${now.getFullYear()} GitHub, Inc.</span><nav>${['Terms', 'Privacy', 'Security', 'Status', 'Community', 'Docs', 'Contact', 'Manage cookies', 'Do not share my personal information'].map((l) => `<a href="#">${l}</a>`).join('')}</nav></footer>
<script>document.querySelectorAll('.graph-scroll').forEach((e) => { e.scrollLeft = e.scrollWidth; });</script>
</body>
</html>`;
}

/** The whole preview page for a theme ('dark', 'light' or 'auto'). */
export async function page(theme) {
  const [md, gh, prof, cfg] = await Promise.all([
    readFile(join(ROOT, 'README.md'), 'utf8'),
    readJson('profile/data/github.json'),
    readJson('profile/data/profile.json'),
    readJson('profile/config.json'),
  ]);
  return pageHtml({ theme, p: profileData(prof, gh, cfg), readme: forceTheme(readmeHtml(md), theme), calendar: gh?.calendar, fetchedAt: gh?.fetchedAt });
}

async function handle(req, res) {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    const url = new URL(req.url, 'http://localhost');
    const send = (type, body) => {
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (url.pathname === '/') {
      const t = url.searchParams.get('theme');
      send('text/html; charset=utf-8', await page(t === 'dark' || t === 'light' ? t : 'auto'));
      return;
    }
    const file = servable(url.pathname);
    if (!file) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
    send(TYPES[file.split('.').pop()], await readFile(join(ROOT, file)));
  } catch (err) {
    res.writeHead(500, { 'content-type': 'text/plain' }).end(String(err?.message ?? err));
  }
}

function start() {
  // Both loopback addresses, so http://localhost works whichever one the browser tries.
  for (const host of ['127.0.0.1', '::1']) {
    createServer(handle).on('error', (err) => {
      if (host === '::1' && err.code !== 'EADDRINUSE') return; // no IPv6 loopback: 127.0.0.1 serves
      console.error(`Could not start the preview on port ${PORT}: ${err.message}`);
      process.exit(1);
    }).listen(PORT, host, () => {
      if (host === '127.0.0.1') console.log(`GitHub profile preview: http://localhost:${PORT}  (?theme=dark or ?theme=light)`);
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) start();
