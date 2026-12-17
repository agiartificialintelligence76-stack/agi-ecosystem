// Silk can steal anything inside a loop, even before the aperture grows.
// Grand Tapestry Chain rewards multi-cell loops, big territory captures, or ensnaring rivals
// with an escalating combo multiplier and Golden Silk Overdrive (speed, shield aura, 2x score).
import { FeverMeter, drawGlow, drawStarburst, rgba } from '../kit/fx.js';

const tau = Math.PI * 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pos = ({ x, y }) => ({ x, y });

export const GRAND_AREA = 34;

export function spin(S) {
  S.silk = {
    trail: [pos(S.me)], radius: 5, loops: 0, gems: 0, burst: 0, charge: 0, speed: 0,
    chain: 0, chainTimer: 0, bestChain: 0, tapestries: 0, overdrives: 0, shields: 0,
    overdrive: new FeverMeter({ duration: 7.5, mult: 2, drain: 0.015 }),
    captures: [],
    ripples: [],
    nodes: [[48, 43.5], [66, 54], [67, 30], [41, 22], [29, 42], [37, 63], [60, 75], [80, 62]]
      .map(([x, y], i) => ({ x: x + (i ? S.rnd.range(-4, 4) : 0), y: y + (i ? S.rnd.range(-4, 4) : 0), taken: false })),
  };
}

export function inside(points, p) {
  let yes = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < a.x + (p.y - a.y) * (b.x - a.x) / (b.y - a.y)) yes = !yes;
  }
  return yes;
}

export function closest(S) {
  let best = null;
  for (const p of S.silk.nodes) if (!p.taken && (!best || dist(p, S.me) < dist(best, S.me))) best = p;
  return best;
}

function centroid(pts) {
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  const n = Math.max(1, pts.length);
  return { x: x / n, y: y / n };
}

export function trail(S, h, dt) {
  const w = S.silk;
  w.burst = Math.max(0, w.burst - dt);
  w.charge = Math.max(0, w.charge - dt);
  if (w.chainTimer > 0) {
    w.chainTimer = Math.max(0, w.chainTimer - dt);
    if (w.chainTimer === 0) w.chain = 0;
  }
  if (w.overdrive) w.overdrive.step(dt);
  for (let i = w.ripples.length - 1; i >= 0; i--) {
    w.ripples[i].age += dt;
    if (w.ripples[i].age >= w.ripples[i].maxAge) w.ripples.splice(i, 1);
  }
  for (let i = w.captures.length - 1; i >= 0; i--) {
    w.captures[i].age += dt;
    if (w.captures[i].age >= w.captures[i].maxAge) w.captures.splice(i, 1);
  }
  if (h.dead) { w.trail = []; return []; }
  const t = w.trail;
  if (t.length && dist(h, t.at(-1)) < .33) return [];
  // No reward for a tight turn back along a straight road.
  let area = 0;
  for (let i = t.length - 1; i >= 0; i--) {
    if (i < t.length - 1) area += (t[i].x - h.x) * (t[i + 1].y - h.y) - (t[i + 1].x - h.x) * (t[i].y - h.y);
    if (Math.abs(area) < 7 || dist(h, t[i]) > .96) continue;
    const loop = t.slice(i).concat(pos(h));
    const polyArea = Math.abs(area) * 0.5;
    w.trail = [pos(h)]; w.last = loop; w.burst = .82; w.loops++;
    let n = 0;
    for (const p of w.nodes) if (!p.taken && inside(loop, p)) {
      p.taken = true; w.gems++; n++; w.charge = 3.2;
    }
    let stunned = 0;
    for (const r of S.holes) if (r !== h && r.dead <= 0 && inside(loop, r)) {
      r.webbed = 3; stunned++;
    }
    const caught = S.items.filter(it => !it.gone && inside(loop, it));
    const grand = n >= 2 || stunned >= 1 || polyArea >= GRAND_AREA || caught.length >= 10;
    let triggered = false;
    if (grand) {
      w.chain = Math.min(4, w.chain + 1);
      w.bestChain = Math.max(w.bestChain, w.chain);
      w.chainTimer = 11;
      w.tapestries++;
      w.charge = Math.max(w.charge, 4.0);
      const gain = (n >= 2 ? 0.65 : n === 1 ? 0.25 : 0) + stunned * 0.45 + (polyArea >= GRAND_AREA || caught.length >= 10 ? 0.48 : 0);
      triggered = w.overdrive ? w.overdrive.charge(Math.max(0.45, gain), { auto: true }) : false;
    } else if (n >= 1 || caught.length >= 3) {
      if (n >= 1) {
        w.chain = Math.max(1, w.chain);
        w.chainTimer = Math.max(w.chainTimer, 8);
      }
      const gain = n >= 1 ? 0.36 : 0.14;
      triggered = w.overdrive ? w.overdrive.charge(gain, { auto: true }) : false;
    }
    if (triggered) {
      w.overdrives++;
      S.events.push({ type: 'silk-overdrive', x: h.x, y: h.y, chain: w.chain });
    }
    const chainMult = Math.max(1, w.chain);
    const odMult = w.overdrive?.active ? w.overdrive.mult : 1;
    if (stunned) h.score += stunned * 220 * chainMult * odMult;
    if (n) h.score += n * 1000 * chainMult * odMult;
    if (grand) h.score += Math.round((240 + caught.length * 16) * chainMult * odMult);
    const center = centroid(loop);
    w.captures.push({
      pts: loop, center, grand, gold: Boolean(w.overdrive?.active || grand),
      age: 0, maxAge: grand ? 9.5 : 5.5,
    });
    if (w.captures.length > 10) w.captures.shift();
    w.ripples.push({
      x: center.x, y: center.y,
      r0: 0.9, r1: Math.max(4.5, Math.sqrt(polyArea) * 1.15),
      age: 0, maxAge: grand ? 0.85 : 0.58,
      gold: Boolean(grand || w.overdrive?.active),
    });
    S.events.push({
      type: 'silk', n, count: caught.length, stunned, grand,
      chain: w.chain, odMult, area: polyArea, x: center.x, y: center.y, triggered,
    });
    return caught;
  }
  t.push(pos(h));
  if (t.length > 138) t.shift();
  return [];
}

export function hunt(S, dt) {
  const w = S.silk, h = S.me, goal = closest(S);
  if (!goal) return null;
  if (goal !== w.goal) { w.goal = goal; w.angle = Math.atan2(h.y - goal.y, h.x - goal.x); }
  const a = w.angle;
  const x = goal.x + 4.5 * Math.cos(a) - h.x, y = goal.y + 4.5 * Math.sin(a) - h.y;
  if (Math.hypot(x, y) < .87) w.angle += .23;
  return { x, y };
}

export function network(c, S, toS, z, t, still, show, L, weaver) {
  const w = S.silk, h = S.me, p = toS(h.x, h.y);
  const over = Boolean(w.overdrive?.active);
  c.save();
  const pt = u => { const v = toS(u.x, u.y); return [v.x, v.y]; };
  const line = (pts, color, lw, fill) => {
    if (pts.length < 2) return;
    c.beginPath(); for (const u of pts) c.lineTo(...pt(u));
    if (fill) { c.fillStyle = fill; c.fill(); }
    c.strokeStyle = color; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
  };

  // Luminous stained-glass captured territory panels with golden borders & web spokes
  for (const cap of w.captures) {
    const fade = Math.max(0, 1 - cap.age / cap.maxAge);
    const alpha = Math.min(1, fade * 1.4) * (cap.grand ? 0.52 : 0.34);
    if (alpha <= 0.01) continue;
    const ctr = toS(cap.center.x, cap.center.y);
    c.save();
    c.globalAlpha = alpha;
    const grad = c.createRadialGradient(ctr.x, ctr.y, 4, ctr.x, ctr.y, Math.max(40, z * 4.2));
    if (cap.gold) {
      grad.addColorStop(0, 'rgba(255, 240, 140, 0.72)');
      grad.addColorStop(0.55, 'rgba(63, 240, 195, 0.38)');
      grad.addColorStop(1, 'rgba(180, 108, 255, 0.28)');
    } else {
      grad.addColorStop(0, 'rgba(126, 249, 255, 0.52)');
      grad.addColorStop(0.6, 'rgba(218, 122, 255, 0.28)');
      grad.addColorStop(1, 'rgba(60, 32, 120, 0.2)');
    }
    line(cap.pts, cap.gold ? '#ffe47a' : '#8ef7e8', cap.grand ? 3.2 : 2, grad);
    // Delicate stained-glass filigree spokes from centroid
    c.strokeStyle = cap.gold ? 'rgba(255, 244, 180, 0.65)' : 'rgba(220, 250, 255, 0.42)';
    c.lineWidth = 1.1;
    for (let j = 0; j < cap.pts.length; j += Math.max(2, Math.floor(cap.pts.length / 8))) {
      const v = toS(cap.pts[j].x, cap.pts[j].y);
      c.beginPath(); c.moveTo(ctr.x, ctr.y); c.lineTo(v.x, v.y); c.stroke();
    }
    c.restore();
  }

  // Web-shot & Grand Tapestry expanding silk ripples
  for (const rp of w.ripples) {
    const q = Math.min(1, rp.age / rp.maxAge);
    const cp = toS(rp.x, rp.y);
    const rr = (rp.r0 + (rp.r1 - rp.r0) * q) * z;
    c.save();
    c.globalAlpha = (1 - q) * 0.85;
    c.strokeStyle = rp.gold ? '#ffe673' : '#96fff0';
    c.lineWidth = Math.max(1.5, (1 - q) * (rp.gold ? 5 : 3));
    c.beginPath(); c.arc(cp.x, cp.y, rr, 0, tau); c.stroke();
    if (rp.gold) {
      c.strokeStyle = '#fff9d6';
      c.lineWidth = 1.4;
      c.setLineDash([8, 6]);
      c.beginPath(); c.arc(cp.x, cp.y, rr * 0.78, 0, tau); c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }

  // Freshly closed loop burst flash
  if (w.burst && w.last) {
    const q = w.burst / .82;
    c.save();
    c.globalAlpha = q;
    line(w.last, over ? '#fff6bd' : '#fff093', 4, over ? 'rgba(255, 210, 74, 0.42)' : 'rgba(255, 181, 16, 0.34)');
    for (let j = 0; j < w.last.length; j += 3) line([w.last[j], h], '#fff2a6', 1.1);
    c.restore();
  }

  // Iridescent glowing silk thread with sparkling dewdrop nodes
  const thread = w.trail.concat(h);
  if (thread.length >= 2) {
    const firstP = toS(thread[0].x, thread[0].y);
    const silkGrad = c.createLinearGradient(firstP.x, firstP.y, p.x, p.y);
    if (over) {
      silkGrad.addColorStop(0, '#ff9f3f');
      silkGrad.addColorStop(0.5, '#ffe873');
      silkGrad.addColorStop(1, '#ffffff');
    } else {
      silkGrad.addColorStop(0, '#59e8ff');
      silkGrad.addColorStop(0.5, '#f287ff');
      silkGrad.addColorStop(1, '#ffe98a');
    }
    line(thread, over ? 'rgba(110, 56, 8, 0.72)' : 'rgba(38, 16, 74, 0.78)', 9.5);
    if (!still) {
      c.save();
      c.shadowColor = over ? '#ffd24a' : '#d67eff';
      c.shadowBlur = over ? 16 : 11;
      line(thread, silkGrad, over ? 6 : 4.8);
      c.restore();
    } else {
      line(thread, silkGrad, 5);
    }
    c.setLineDash([8, 7]); c.lineDashOffset = still ? 0 : -t * (over ? 34 : 22);
    line(thread, '#fffbe0', 2); c.setLineDash([]);
    // Sparkling moonlight dewdrop nodes strung along the silk thread
    for (let j = 2; j < thread.length - 1; j += 5) {
      const dp = toS(thread[j].x, thread[j].y);
      if (dp.x < -12 || dp.x > L.w + 12 || dp.y < -12 || dp.y > L.h + 12) continue;
      const glint = still ? 1 : 0.7 + 0.3 * Math.sin(t * 7 + j);
      const dr = (over ? 3.6 : 2.9) * glint;
      drawGlow(c, dp.x, dp.y, dr * 4.2, over ? '#ffe66d' : '#9fffe8', 0.36 * glint);
      c.fillStyle = over ? '#fff7c2' : '#e6ffff';
      c.beginPath(); c.arc(dp.x, dp.y, dr, 0, tau); c.fill();
    }
  }

  // Golden conservatory dewdrop power nodes
  const nearest = closest(S);
  for (const u of w.nodes) {
    if (u.taken) continue;
    const [x, y] = pt(u);
    if (x < -65 || x > L.w + 65 || y < -65 || y > L.h + 65) continue;
    c.save(); c.translate(x, y);
    const k = Math.min(1.85, Math.max(.84, z / 25));
    c.scale(k, k);
    if (show && nearest === u && w.gems === 0) {
      c.strokeStyle = 'rgba(255, 253, 208, 0.62)'; c.lineWidth = 2 / k; c.setLineDash([9, 8]);
      c.beginPath(); c.arc(0, 0, 4.5 * z / k, 0, tau); c.stroke(); c.setLineDash([]);
    }
    drawGlow(c, 0, 0, 62, '#ffe066', 0.45);
    drawGlow(c, 0, 0, 34, '#6cf7d6', 0.25);
    // Delicate spun-silk orbital halo
    c.strokeStyle = 'rgba(255, 245, 190, 0.55)';
    c.lineWidth = 1.4;
    c.beginPath(); c.arc(0, 0, 27 + (still ? 0 : Math.sin(t * 4) * 2.5), 0, tau); c.stroke();
    c.rotate(still ? 0 : t * .85);
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3); c.fillStyle = i % 2 ? '#ffb347' : '#ffcf56';
      c.beginPath(); c.moveTo(0, -22); c.lineTo(18, -10.5); c.lineTo(0, 0); c.fill();
      c.strokeStyle = '#fffde3'; c.lineWidth = 1.5; c.stroke();
      // Tiny dewdrop orb on each outer vertex
      c.fillStyle = '#e8ffff'; c.beginPath(); c.arc(0, -23, 2.3, 0, tau); c.fill();
    }
    c.fillStyle = '#241436'; c.beginPath(); c.arc(0, 0, 13, 0, tau); c.fill();
    c.strokeStyle = '#ffe97a'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#ffdf49'; c.beginPath(); c.moveTo(2, -11); c.lineTo(-7, 1); c.lineTo(-2, 1); c.lineTo(-3, 10); c.lineTo(7, -2); c.lineTo(2, -2); c.fill();
    c.restore();
  }

  // Player Orb Weaver spider + shimmering silk legs + Golden Silk Shield Aura
  if (!h.dead) {
    const speed = Math.hypot(h.vx, h.vy);
    const walking = !still && speed > .2 && Math.floor(t * 8) % 2;
    const pose = w.burst > .35 ? 2 : (w.charge || over) ? 3 : walking ? 1 : 0;
    const size = Math.max(70, h.r * z * 3.18);

    // Golden Silk Overdrive Shield Aura (rotating hexagonal stained-glass barrier)
    if (over) {
      const sr = Math.max(size * 0.62, h.r * z * 1.55);
      drawGlow(c, p.x, p.y, sr * 1.55, '#ffd24a', 0.44);
      c.save();
      c.translate(p.x, p.y);
      c.rotate(still ? 0 : t * 1.6);
      c.strokeStyle = '#fff2a6';
      c.fillStyle = 'rgba(255, 210, 74, 0.14)';
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * tau;
        c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * sr, Math.sin(a) * sr);
      }
      c.closePath(); c.fill(); c.stroke();
      if (!still) {
        c.globalAlpha = 0.24;
        drawStarburst(c, 0, 0, sr * 1.12, 8, '#ffe66d', null, -t * 2.4);
      }
      c.restore();
    } else if (w.charge > 0) {
      drawGlow(c, p.x, p.y, size * 0.72, '#82ffe4', 0.28);
    }

    // Shimmering translucent silk-leg stride ripples under the spider
    if (!still && speed > 0.35) {
      c.save();
      c.translate(p.x, p.y);
      c.strokeStyle = over ? 'rgba(255, 232, 122, 0.62)' : 'rgba(136, 255, 232, 0.46)';
      c.lineWidth = 2;
      c.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const swing = Math.sin(t * 18 + j * 1.9 + (side > 0 ? 0 : Math.PI)) * 0.18;
          const a = (side > 0 ? 0 : Math.PI) + (j - 1) * 0.42 + swing;
          const r0 = size * 0.24, r1 = size * 0.46;
          c.beginPath();
          c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
          c.stroke();
        }
      }
      c.restore();
    }

    c.save();
    c.translate(p.x, p.y - size * .09);
    if (!still) c.rotate(Math.max(-.22, Math.min(.22, h.vx * .025)));
    if (h.vx < 0) c.scale(-1, 1);
    const painted = weaver?.draw(c, pose, 0, 0, size);
    c.restore();
    if (painted && (w.charge || over)) {
      const frac = over ? w.overdrive.ratio : w.charge / 3.2;
      c.beginPath();
      c.arc(p.x, p.y, size * .5, -Math.PI / 2, tau * frac - Math.PI / 2);
      c.lineWidth = over ? 4 : 3;
      c.strokeStyle = over ? '#fff18c' : '#ffe256';
      c.stroke();
    }
    if (!painted) drawShell(c, h, p, w, z, still, t);
  }

  if (nearest && !h.dead) {
    const a = Math.atan2(nearest.y - h.y, nearest.x - h.x), r = Math.max(48, h.r * z * 1.57 + 15);
    c.save(); c.translate(p.x, p.y); c.rotate(a); c.translate(r, 0);
    c.beginPath(); c.moveTo(10, 0); c.lineTo(-6, -8); c.lineTo(-3, 0); c.lineTo(-6, 8); c.closePath();
    c.fillStyle = over ? '#fff4a8' : '#ffe754'; c.strokeStyle = '#281632'; c.lineWidth = 2; c.fill(); c.stroke(); c.restore();
  }
  c.restore();
}

// Compact fallback while the atlas decodes.
function drawShell(c, h, p, w, z, still, t) {
  const r = Math.max(18, h.r * z);
  const gold = Boolean(w.charge || w.overdrive?.active);
  c.save(); c.translate(p.x, p.y); c.lineCap = 'round';
  for (const sign of [-1, 1]) for (let j = 0; j < 4; j++) {
    const y = (j - 1.5) * .57, bend = still ? 0 : Math.sin(t * 16 + j * 2) * Math.min(1, Math.hypot(h.vx, h.vy)) * .13;
    c.beginPath(); c.moveTo(sign * r * .73, r * y * .67); c.lineTo(sign * r * (1.18 + bend), r * y);
    c.lineTo(sign * r * (1.43 - .5 * y * y), r * (1.5 * y + .31 + bend));
    c.strokeStyle = '#130c2c'; c.lineWidth = 6; c.stroke();
    c.strokeStyle = gold ? '#ffd859' : '#8fffe1'; c.lineWidth = 2.6; c.stroke();
  }
  const armor = gold ? '#ffcc39' : '#5bffdb';
  c.scale(r / 20, r / 20);
  const shell = c.createLinearGradient(0, -20, 0, 20);
  shell.addColorStop(0, gold ? '#d98a2b' : '#9651e9');
  shell.addColorStop(.65, gold ? '#753915' : '#431c80');
  shell.addColorStop(1, '#201440');
  c.beginPath(); c.ellipse(0, 0, 19, 20, 0, 0, tau); c.fillStyle = shell; c.fill();
  c.strokeStyle = '#201440'; c.lineWidth = 5; c.stroke();
  c.strokeStyle = armor; c.lineWidth = 2.4; c.stroke();
  c.beginPath(); c.ellipse(0, 1, 16, 10, 0, 0, tau); c.fillStyle = '#1f1433'; c.fill();
  c.beginPath(); c.moveTo(0, -18); c.lineTo(4, -14); c.lineTo(0, -10); c.lineTo(-4, -14);
  c.fillStyle = '#ffcb46'; c.fill();
  for (const side of [-1, 1]) {
    c.fillStyle = '#fff8de'; c.beginPath(); c.ellipse(side * 6, 0, 3.2, 5, side * -.23, 0, tau); c.fill();
    c.fillStyle = armor; c.beginPath(); c.ellipse(side * 10, 6, 2.4, 1.2, 0, 0, tau); c.fill();
    c.fillStyle = '#efe4ff'; c.beginPath(); c.moveTo(side * 8, 12); c.lineTo(side * 4, 11); c.lineTo(side * 5, 17); c.fill();
  }
  c.restore();
}
