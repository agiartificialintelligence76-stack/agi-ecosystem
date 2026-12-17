// HEARTBEAT (2026-11-08): one run of a chart (pure: no DOM, no clock of its own; tests/heartbeat.test.js plays it).
//
//   const run = createRun(notes)            notes: [{ t, lane, hold }] (seconds of the song; hold 0 = a tap)
//   run.press(lane, t) / run.release(lane, t)   a finger or a key, at song time t (when it really happened)
//   run.update(t)                            the song reached t: notes let through are missed, holds held to the end
//   run.drain()                              what happened since the last call (the screen's hits, misses, FEVER)
//   run.score, run.accuracy, run.grade, run.combo, run.counts, run.done …
//
// The game asks it nothing else: the song's clock, the screen and the sound stay outside, so a run plays the same in a
// test, in the demo (its own AI pressing) and in the browser.
import {
  LANES, WINDOW, WORTH, FEVER_AT, FEVER_X, HOLD_GRACE, COMBO_CAP, MAX_SCORE, judge, scoreOf, accuracyOf, gradeOf, stampOf,
} from './rules.js';
import { FeverMeter } from '../kit/fx.js';

export const STARLIGHT_CHAIN = 12;
export const STARLIGHT_DUR = 8.0;
export const STARLIGHT_BONUS_MULT = 2; // +2x multiplier jump while Starlight Fever burns
export const REMIX_DROP_BONUS = 2500;

// a note let through is called a MISS a little after its window closes: a tap that happened in time but reached the
// page late (a busy frame) is still judged by when it happened
// Write fills into open spaces in each difficulty. Never cross a double or a
// ribbon, even where a long hold starts several notes before the fill.
export function scratchPairs(notes) {
  const out=[];
  let free=-Infinity, next=-Infinity, side=0;
  for(let i=0;i<notes.length;i++){
    const n=notes[i], gap=(notes[i+1]?.t ?? n.t)-n.t;
    out.push(n);
    if(!n.hold && gap>=.43 && n.t>=next && free<=n.t-.15) {
      const at=n.t+Math.min(.49,gap*.57);
      const dir=n.lane===0?1:n.lane===3?-1:(side++%2?1:-1);
      n.cross=at;
      n.to=n.lane+dir;
      out.push({t:at,lane:n.to,link:n,hold:0,end:at,head:null,tail:null,err:0,regrab:false,cut:null});
      next=at+1.05;
    }
    free=Math.max(free,n.end);
  }
  notes.splice(0,notes.length,...out);
}
export const MISS_GRACE = 0.06;

export function createRun(input, { from = -Infinity, remix = false } = {}) {
  const notes = input
    .filter((n) => n.t >= from - 1e-9)
    .map((n, i) => ({ i, t: n.t, lane: n.lane, hold: n.hold || 0, end: n.t + (n.hold || 0), head: null, tail: null, err: 0, regrab: false, cut: null }))
    .sort((a, b) => a.t - b.t || a.lane - b.lane);
  if (remix) scratchPairs(notes);
  notes.forEach((n, i) => { n.i = i; });
  const lanes = Array.from({ length: LANES }, () => ({ queue: [], cursor: 0, active: null, down: false }));
  for (const n of notes) lanes[n.lane].queue.push(n);
  const units = notes.length + notes.filter((n) => n.hold > 0).length;
  const counts = { perfect: 0, great: 0, good: 0, miss: 0, break: 0 };
  const starlight = new FeverMeter({ duration: STARLIGHT_DUR, mult: 1 + STARLIGHT_BONUS_MULT, drain: 0 });
  const st = {
    combo: 0, maxCombo: 0, fever: false, value: 0, comboSum: 0, worth: 0, judged: 0, last: -Infinity, regrabUntil: Infinity,
    starlightChain: 0, remixDrops: 0, remixBonus: 0, groove: 0.6,
  };
  let events = [];
  const emit = (e) => { events.push(e); return e; };

  // one judged unit (a note's head, or a hold's tail)
  function unit(kind, note, t, tail = false) {
    const mult = st.fever ? FEVER_X : 10;
    const worth = WORTH[kind];
    st.judged++;
    st.worth += worth;
    st.value += worth * mult;
    if (kind === 'miss' || kind === 'break') {
      counts[kind]++;
      if (st.fever) emit({ type: 'fever', on: false, t });
      st.fever = false;
      st.combo = 0;
      st.starlightChain = 0;
      st.groove = Math.max(0, st.groove - 0.22);
      if (!starlight.active) starlight.value = Math.max(0, starlight.value - 0.35);
    } else {
      if (!tail) counts[kind]++;
      st.combo++;
      if (st.combo > st.maxCombo) st.maxCombo = st.combo;
      if (!st.fever && st.combo >= FEVER_AT) { st.fever = true; emit({ type: 'fever', on: true, t }); }
      if (st.combo % 100 === 0 || st.combo === FEVER_AT) emit({ type: 'milestone', combo: st.combo, t });
      if (kind === 'perfect' || kind === 'great') {
        st.starlightChain++;
        st.groove = Math.min(1, st.groove + (kind === 'perfect' ? 0.04 : 0.02));
        if (starlight.active) {
          st.remixBonus += worth * 120 * STARLIGHT_BONUS_MULT;
          starlight.charge(0.02, { auto: false });
        } else {
          const triggered = starlight.charge(1 / STARLIGHT_CHAIN + 1e-6, { auto: true });
          if (triggered) emit({ type: 'starlight', on: true, mult: starlight.mult, combo: st.combo, t });
        }
      } else {
        st.groove = Math.min(1, st.groove + 0.01);
      }
    }
    if (tail && kind === 'perfect') counts.perfect++;
    st.comboSum += Math.min(st.combo, COMBO_CAP);
  }

  function missHead(note, t) {
    note.head = 'miss';
    unit('miss', note, t);
    if (note.hold > 0) { note.tail = 'miss'; unit('miss', note, t, true); }
    emit({ type: 'miss', lane: note.lane, note, t });
  }

  function advance(L) {
    while (L.cursor < L.queue.length && L.queue[L.cursor].head !== null) L.cursor++;
  }

  const api = {
    notes, units, counts,
    // notes before `t` that nobody pressed: missed. Holds held to their end: done.
    update(t) {
      const dt = st.last === -Infinity ? 0 : Math.max(0, t - st.last);
      if (dt > 0 && starlight.step(dt) === 'end') emit({ type: 'starlight', on: false, t });
      for (let l = 0; l < LANES; l++) {
        const L = lanes[l];
        advance(L);
        while (L.cursor < L.queue.length) {
          const n = L.queue[L.cursor];
          if (n.head === null && t > n.t + WINDOW.good + MISS_GRACE) { missHead(n, n.t + WINDOW.good); L.cursor++; advance(L); } else break;
        }
        const a = L.active;
        if (a) {
          if (a.regrab && !L.down && t > st.regrabUntil) {
            // after a pause the hold wasn't picked up again in time
            a.tail = 'break'; a.cut = t; L.active = null; unit('break', a, t, true);
            emit({ type: 'tail', lane: l, kind: 'break', note: a, t });
          } else if (t >= a.end) {
            a.tail = 'perfect'; L.active = null; unit('perfect', a, a.end, true);
            emit({ type: 'tail', lane: l, kind: 'perfect', note: a, t: a.end });
          }
        }
      }
      st.last = Math.max(st.last, t);
    },
    press(lane, t) {
      const L = lanes[lane];
      if (!L) return null;
      L.down = true;
      if (L.active && L.active.regrab) { L.active.regrab = false; return emit({ type: 'regrab', lane, t }); }
      api.update(t);
      advance(L);
      // notes whose window closed before this press: missed (the next one may be the one meant)
      while (L.cursor < L.queue.length && t > L.queue[L.cursor].t + WINDOW.good) {
        missHead(L.queue[L.cursor], L.queue[L.cursor].t + WINDOW.good);
        L.cursor++;
        advance(L);
      }
      const n = L.queue[L.cursor];
      const err = n ? t - n.t : 0;
      const kind = n ? judge(err) : null;
      if (!n || kind === null) return emit({ type: 'tap', lane, t });   // too early, or nothing coming: no harm
      // The B record is a crossfade, not a separate tap. The first deck
      // must still be held when the second starts.
      if (n.link && (!n.link.head || n.link.head==='miss' || !lanes[n.link.lane].down)) {
        return emit({type:'tap',lane,t});
      }
      if (n.cross) L.cross = n;
      n.head = kind;
      n.err = err;
      unit(kind, n, t);
      if (n.link && (kind === 'perfect' || kind === 'great')) {
        st.remixDrops++;
        st.groove = Math.min(1, st.groove + 0.25);
        const dropBonus = REMIX_DROP_BONUS * (starlight.active ? 2 : 1);
        st.remixBonus += dropBonus;
        if (starlight.active) {
          starlight.timer = Math.min(starlight.duration, starlight.timer + 1.2);
        } else if (starlight.charge(0.25, { auto: true })) {
          emit({ type: 'starlight', on: true, mult: starlight.mult, combo: st.combo, t });
        }
        emit({ type: 'remixDrop', lane, kind, bonus: dropBonus, drops: st.remixDrops, groove: st.groove, starlight: starlight.active, note: n, t });
      }
      L.cursor++;
      advance(L);
      if (n.hold > 0) L.active = n;
      return emit({ type: 'hit', lane, kind, err, note: n, t });
    },
    release(lane, t) {
      const L = lanes[lane];
      if (!L) return null;
      L.down = false;
      L.cross = null;
      const a = L.active;
      if (!a || a.regrab) return null;
      L.active = null;
      if (t >= a.end - HOLD_GRACE) {
        a.tail = 'perfect'; unit('perfect', a, t, true);
        return emit({ type: 'tail', lane, kind: 'perfect', note: a, t });
      }
      a.tail = 'break'; a.cut = t; unit('break', a, t, true);
      return emit({ type: 'tail', lane, kind: 'break', note: a, t });
    },
    // a pause: fingers lift while the card is up, so held holds wait to be picked up again (until `resumeHolds`)
    pauseHolds() {
      for (const L of lanes) { L.down = false; if (L.active) L.active.regrab = true; }
      st.regrabUntil = Infinity;
    },
    // the run goes on (after the rewind): a hold not pressed again by song time `deadline` breaks
    resumeHolds(deadline) { st.regrabUntil = deadline; },
    // the demo starts mid-song with a combo already going (so FEVER burns from its first second)
    warm(combo) {
      st.combo = combo; st.maxCombo = Math.max(st.maxCombo, combo);
      if (combo >= FEVER_AT) st.fever = true;
      if (combo >= STARLIGHT_CHAIN) {
        st.starlightChain = combo;
        starlight.value = 1;
        starlight.trigger();
      }
    },
    crossover(lane, t) {
      const next=lanes[lane]?.cross;
      return next && lanes[lane].down && t<=next.cross+WINDOW.good ? next : null;
    },
    isDown: (lane) => Boolean(lanes[lane]?.down),
    activeHold: (lane) => lanes[lane]?.active || null,
    drain() { const e = events; events = []; return e; },
    get combo() { return st.combo; },
    get maxCombo() { return st.maxCombo; },
    get fever() { return st.fever; },
    get starlight() {
      return {
        active: starlight.active,
        ratio: starlight.ratio,
        mult: starlight.mult,
        chain: st.starlightChain,
        activations: starlight.activations,
        timer: starlight.timer,
      };
    },
    get multiplier() {
      return Math.round(((st.fever ? FEVER_X / 10 : 1) + (starlight.active ? STARLIGHT_BONUS_MULT : 0)) * 10) / 10;
    },
    get remixDrops() { return st.remixDrops; },
    get remixBonus() { return st.remixBonus; },
    get groove() { return st.groove; },
    get judged() { return st.judged; },
    get score() {
      const base = scoreOf(st, units);
      if (!units || base === 0) return 0;
      const boost = Math.min(MAX_SCORE - base, Math.round(st.remixBonus * 0.25));
      return Math.min(MAX_SCORE, base + boost);
    },
    get accuracy() { return accuracyOf(st.worth, st.judged); },
    // the final accuracy counts every unit of the chart (one not judged yet is worth nothing)
    get finalAccuracy() { return accuracyOf(st.worth, units); },
    get grade() { return gradeOf(accuracyOf(st.worth, units)); },
    get stamp() { return api.done ? stampOf(counts) : null; },
    get done() { return st.judged >= units; },
    get lastTime() { return notes.length ? notes[notes.length - 1].end : 0; },
  };
  return api;
}
