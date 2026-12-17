// Text fitting for a monospace font: width is just characters x advance.

/** Trim to `max` characters, ending in "..." when cut. */
export function fit(text, max) {
  const s = String(text);
  return s.length <= max ? s : `${s.slice(0, Math.max(0, max - 3)).trimEnd()}...`;
}

/** Word-wrap to lines of at most `width` characters; the last allowed line ends in "..." if text is left over. */
export function wrap(text, width, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const word = w.length > width ? fit(w, width) : w;
    const next = line ? `${line} ${word}` : word;
    if (next.length <= width) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = fit(`${kept[maxLines - 1]} ${lines[maxLines]}`, width);
  if (!kept[maxLines - 1].endsWith('...')) kept[maxLines - 1] = fit(`${kept[maxLines - 1]}...`, width);
  return kept;
}

/** Markdown links reduced to their words: "[live demo](https://...)" becomes "live demo". */
export const plainLinks = (text) => String(text ?? '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

/**
 * Word-wrap text made of parts joined by " · ", breaking between parts where that leaves tidy
 * lines: a line may end with "·" but never starts with one. A part that cannot start a line of
 * its own (too long, or the line before is still mostly empty) carries on the current line and
 * wraps by word. Past `maxLines` the last line ends in "...", as in wrap().
 */
export function wrapSegments(text, width, maxLines, sep = ' · ') {
  const parts = String(text).split(sep).map((x) => x.trim()).filter(Boolean);
  const lines = [];
  let line = '';
  parts.forEach((part, i) => {
    const words = part.split(/\s+/).map((w) => (w.length > width ? fit(w, width) : w));
    if (i < parts.length - 1) words[words.length - 1] += ' ·';
    const piece = words.join(' ');
    if (line && `${line} ${piece}`.length > width && line.length >= width * 0.6 && piece.length <= width) {
      lines.push(line);
      line = '';
    }
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (next.length <= width || !line) line = next;
      else { lines.push(line); line = w; }
    }
  });
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = fit(`${kept[maxLines - 1]} ${lines[maxLines]}`, width);
  if (!kept[maxLines - 1].endsWith('...')) kept[maxLines - 1] = fit(`${kept[maxLines - 1]}...`, width);
  return kept;
}
