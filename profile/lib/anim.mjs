// CSS keyframe animation for one card. Every element in a card shares the card's
// period T, so the whole card builds, holds, clears and builds again together.
// Instead of animation-delay, each start time gets its own keyframes; that keeps
// the "clear" in step for every element and the loop clean.
//
// The element's own attributes are always the finished state, so with
// prefers-reduced-motion (animation: none) the card simply shows finished.

const KINDS = {
  pop: ['opacity:0;transform:scale(.25)', 'opacity:1;transform:scale(1)', 'cubic-bezier(.34,1.56,.64,1)'],
  fade: ['opacity:0', 'opacity:1', 'ease-out'],
  rise: ['opacity:0;transform:translateY(12px)', 'opacity:1;transform:translateY(0)', 'cubic-bezier(.2,.8,.2,1)'],
  slide: ['opacity:0;transform:translateX(-16px)', 'opacity:1;transform:translateX(0)', 'cubic-bezier(.2,.8,.2,1)'],
  drop: ['opacity:0;transform:translateY(-70px)', 'opacity:1;transform:translateY(0)', 'cubic-bezier(.34,1.4,.64,1)'],
  flip: ['opacity:0;transform:scaleX(0)', 'opacity:1;transform:scaleX(1)', 'cubic-bezier(.2,.8,.2,1)'],
  growY: ['transform:scaleY(0)', 'transform:scaleY(1)', 'cubic-bezier(.4,0,.2,1)'],
};

const snap = (v) => Math.round(v * 400) / 400; // 0.25% steps keep the keyframe count small
const pct = (v) => +(Math.min(Math.max(v, 0), 1) * 100).toFixed(2);

export class Anim {
  constructor(seconds) {
    this.T = seconds;
    this.rules = new Map();
    this.keys = new Map();
  }

  /**
   * Hidden until `start`, shown by start+dur, held until `out`, hidden by out+outDur.
   * All values are fractions of the period. Returns the class name to put on the element.
   */
  at(kind, start, { dur = 0.03, out = 0.88, outDur = 0.04 } = {}) {
    const [hide, show, ease] = KINDS[kind];
    const o = snap(Math.min(out, 0.97));
    const s = snap(Math.min(start, o - 0.02));
    const a = pct(s);
    const b = pct(Math.min(s + dur, o - 0.01));
    const c = pct(o);
    const d = pct(o + outDur);
    const key = `${kind}|${a}|${b}|${c}|${d}`;
    if (!this.keys.has(key)) {
      const name = `k${this.keys.size.toString(36)}`; // short: thousands of elements carry it
      this.keys.set(key, name);
      this.rules.set(name, {
        frames: `0%,${a}%{${hide}}${b}%,${c}%{${show}}${d}%,100%{${hide}}`,
        ease,
        T: this.T,
      });
    }
    return this.keys.get(key);
  }

  /** Hand-written keyframes, for the few effects `at` can't express. */
  custom(name, frames, { T = this.T, ease = 'linear' } = {}) {
    if (!this.rules.has(name)) this.rules.set(name, { frames, ease, T });
    return name;
  }

  css() {
    let out = '';
    for (const [name, r] of this.rules) {
      out += `@keyframes ${name}{${r.frames}}.${name}{animation:${name} ${r.T}s ${r.ease} infinite both}`;
    }
    return out;
  }
}
