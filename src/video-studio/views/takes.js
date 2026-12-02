// AGI Studio, the video studio (2026-11-29): one video, as a tile (a "take") and big (the monitor), with what you can do with
// it: watch, download, extend it, upscale it, make it again, render a draft in HD, copy its prompt, delete it. Create and the
// library both use these.
import { h, add, icon, btn, busy, dialog, toast, copyText } from '../ui.js';
import { RATIOS, UPSCALE, EDIT, pickRoute } from '../catalog.js';
import { modelName, resLabel, creditsText, usd, errorText, failText, ago, clock, sizeText } from '../words.js';
import { videoUrl, posterUrl, downloadUrl, downloadParts, fileName, canExtend, ensureFrame } from '../media.js';

const MAKING = new Set(['queued', 'making', 'saving']);
export const isMaking = (j) => MAKING.has(j?.status);
const DRAFT_MS = 23 * 3600_000;
export const draftOpen = (j) => j?.status === 'done' && j.draft && j.model === 'seedance-pro' && Date.now() - (j.done || 0) < DRAFT_MS;

// what's going on with one being made
function makingWords(j, now = Date.now()) {
  if (j.status === 'queued') return 'Waiting for a free slot';
  if (j.status === 'saving') return 'Saving your file';
  return j.progress ? `Rendering ${j.progress}%` : 'Rendering';
}
const elapsed = (j, now = Date.now()) => clock(Math.max(0, (now - (j.created || now)) / 1000));

// ---------- a tile ----------
export function takeTile(ctx, j, { selected = false, onOpen = null } = {}) {
  const pic = h('div', { class: 'vs-take-pic' });
  const tile = h('button', { type: 'button', class: 'vs-take', attrs: { 'aria-current': selected ? 'true' : null, 'aria-label': `${modelName(j.model)}, ${resLabel(j.res)}, ${j.seconds} seconds: ${j.prompt || 'upscale'}` } }, pic);
  if (isMaking(j)) {
    const time = h('span', { class: 'vs-making-time vs-num', text: elapsed(j) });
    const bar = h('i');
    bar.style.width = `${Math.max(6, j.status === 'saving' ? 96 : j.progress || 8)}%`;
    add(pic, h('div', { class: 'vs-making' }, h('span', { class: 'vs-rec vs-small', text: 'REC' }), time, h('div', { class: 'vs-making-bar' }, bar),
      h('span', { class: 'vs-making-what', text: makingWords(j) })));
    tile.dataset.vsTimer = String(j.created || Date.now());
  } else if (j.status === 'failed' || j.status === 'expired') {
    add(pic, h('div', { class: 'vs-failed' }, icon('alert'), h('span', { text: j.status === 'expired' ? 'Deleted after its days were up' : failText(j.error) }),
      j.status === 'failed' ? h('span', { class: 'vs-muted vs-small', text: `${creditsText(j.cost)} returned` }) : null));
  } else {
    if (j.poster) add(pic, h('img', { src: posterUrl(j.id), alt: '', loading: 'lazy', decoding: 'async' }));
    else add(pic, h('div', { class: 'vs-failed' }, icon('film')));
    // a quick look on hover (computers): its first seconds, muted
    let v = null;
    tile.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || j.res === '4k' && ctx.hevc === false) return;
      v = h('video', { src: videoUrl(j.id), muted: true, playsInline: true, autoplay: true, loop: true, preload: 'auto' });
      v.defaultMuted = true;
      pic.append(v);
    });
    tile.addEventListener('pointerleave', () => { if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); v = null; } });
    add(pic, h('span', { class: 'vs-take-len', text: clock(j.seconds) }));
  }
  add(pic, h('span', { class: 'vs-take-badge', text: `${j.draft ? 'Draft ' : ''}${resLabel(j.res)}` }));
  add(tile, h('div', { class: 'vs-take-meta' },
    h('p', { class: 'vs-take-prompt', text: j.tool === 'upscale' ? `Upscaled to ${resLabel(j.res)}` : j.prompt || 'HD render of a draft' }),
    h('span', { class: 'vs-take-sub' }, h('span', { text: modelName(j.model) }), h('span', { text: ago(j.created) }), h('span', { class: 'vs-num', text: creditsText(j.cost) }))));
  if (onOpen) tile.addEventListener('click', () => onOpen(j));
  return tile;
}
// The timers on tiles being made, every second (call from a view's ctx.every)
export function tickTimers(root) {
  const now = Date.now();
  for (const t of root.querySelectorAll('[data-vs-timer]')) {
    const el = t.querySelector('.vs-making-time');
    if (el) el.textContent = clock(Math.max(0, (now - Number(t.dataset.vsTimer)) / 1000));
  }
}

// ---------- the monitor ----------
// actions: { onExtend(j), onUpscale(j), onEdit(j), onSettings(j) } (Create fills its composer; the library goes to Create)
export function monitor(ctx, j, actions = {}) {
  const box = h('div', { class: 'vs-monitor' });
  if (!j) return box;
  const ratio = RATIOS[j.ratio] || RATIOS['16:9'];
  const vf = h('div', { class: 'vs-vf' });
  vf.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
  if (isMaking(j)) {
    add(vf, h('div', { class: 'vs-making' }, h('span', { class: 'vs-rec', text: 'REC' }), h('span', { class: 'vs-making-time vs-num', text: elapsed(j) }),
      h('span', { class: 'vs-making-what', text: `${makingWords(j)}. Most take 3 to 15 minutes: you can keep working.` })));
    box.dataset.vsTimer = String(j.created || Date.now());
  } else if (j.status === 'done') {
    const v = h('video', { src: videoUrl(j.id), poster: j.poster ? posterUrl(j.id) : undefined, controls: true, playsInline: true, preload: 'metadata', attrs: { 'aria-label': j.prompt || 'Your video' } });
    add(vf, v);
    if (j.hevc && ctx.hevc === false) {
      add(vf, h('div', { class: 'vs-hevc' }, h('p', { class: 'vs-hevc-title', text: '4K doesn’t play in this browser' }), downloadButton(ctx, j, { kind: 'primary' })));
    }
  } else {
    add(vf, h('div', { class: 'vs-failed' }, icon('alert', { size: 28 }), h('span', { text: j.status === 'expired' ? `Deleted after ${ctx.info?.keepDays || 14} days` : failText(j.error) }),
      j.status === 'failed' ? h('span', { class: 'vs-muted', text: `Your ${creditsText(j.cost)} are back.` }) : null));
  }
  add(box, vf);
  // its words and facts, and what to do with it
  const facts = h('div', { class: 'vs-facts' },
    h('span', { class: 'vs-fact', text: modelName(j.model) }), h('span', { class: 'vs-fact vs-fact-num', text: `${j.draft ? 'Draft ' : ''}${resLabel(j.res)}` }),
    h('span', { class: 'vs-fact vs-fact-num', text: clock(j.seconds) }), j.ratio ? h('span', { class: 'vs-fact vs-fact-num', text: j.ratio }) : null,
    h('span', { class: 'vs-fact vs-fact-num', text: creditsText(j.cost) }), j.bytes ? h('span', { class: 'vs-fact vs-fact-num', text: sizeText(j.bytes) }) : null,
    h('span', { class: 'vs-fact', text: ago(j.created) }),
    // (2026-11-30) its maker's C2PA Content Credentials, kept as they came: anyone can check them with the file
    j.c2pa ? h('a', { class: 'vs-fact vs-fact-cr', href: 'https://contentcredentials.org/verify', attrs: { target: '_blank', rel: 'noopener noreferrer', title: 'It carries C2PA Content Credentials: download it and drop it on contentcredentials.org/verify' } }, icon('check', { size: 14 }), 'Content Credentials') : null);
  const acts = h('div', { class: 'vs-actions' });
  if (j.status === 'done') {
    add(acts, downloadButton(ctx, j));
    if (draftOpen(j)) for (const res of ['720p', '1080p']) add(acts, finalButton(ctx, j, res));
    if (canExtend(j) && actions.onExtend) add(acts, btn('Extend', { icon: 'extend', on: { click: () => actions.onExtend(j) } }));
    if (actions.onUpscale && UPSCALE.res.indexOf(j.res) < UPSCALE.res.indexOf('4k') && j.res !== '4k') add(acts, btn('Upscale', { icon: 'upscale', on: { click: () => actions.onUpscale(j) } }));
    // (2026-11-30) Edit: change something in it (4 to 30 seconds long)
    if (actions.onEdit && Number(j.seconds) >= EDIT.minSeconds - 0.25 && Number(j.seconds) <= EDIT.maxSeconds + 0.5 && !(Number(j.bytes) > 95_000_000)) {
      add(acts, btn('Edit video', { icon: 'wand', on: { click: () => actions.onEdit(j) } }));
    }
  }
  if (j.tool !== 'upscale' && !j.final) {
    add(acts, btn('Make again', { icon: 'repeat', on: { click: () => again(ctx, j) } }));
    if (actions.onSettings) add(acts, btn('Reuse settings', { kind: 'quiet', icon: 'type', on: { click: () => actions.onSettings(j) } }));
  }
  if (j.prompt) add(acts, btn('Copy prompt', { kind: 'quiet', icon: 'copy', on: { click: async () => toast(await copyText(j.prompt) ? 'Prompt copied' : "Couldn't copy it", 'good') } }));
  if (!isMaking(j)) add(acts, btn('Delete', { kind: 'danger', icon: 'trash', on: { click: () => remove(ctx, j) } }));
  add(box, h('div', { class: 'vs-monitor-info' }, h('div', { class: 'vs-monitor-prompt' },
    h('span', { text: j.tool === 'upscale' ? `Upscaled to ${resLabel(j.res)}` : j.prompt || 'HD render of a draft' }), facts), acts));
  if (j.hevc && j.status === 'done') add(box, h('p', { class: 'vs-fine', text: ctx.hevc === false
    ? '4K comes as H.265 (HEVC). Download it and play it with your computer’s player or VLC, or open AGI Studio in Safari, or in Chrome or Edge on a recent computer.'
    : '4K comes as H.265 (HEVC). If it won’t play somewhere else, use a player like VLC.' }));
  return box;
}

export function downloadButton(ctx, j, { kind = 'secondary' } = {}) {
  const b = btn('Download', { kind, icon: 'download' });
  b.addEventListener('click', () => busy(b, 'Downloading…', async () => {
    if (!(j.parts > 1)) {
      const a = h('a', { href: downloadUrl(j.id), download: fileName(j) });
      document.body.append(a);
      a.click();
      a.remove();
      return;
    }
    const label = b.querySelector('span:last-child');
    try {
      await downloadParts(j, fileName(j), (p) => { if (label) label.textContent = `Downloading ${Math.round(p * 100)}%`; });
      toast('Downloaded', 'good');
    } catch {
      toast("The download stopped. Try again.", 'bad');
    }
  }));
  return b;
}

// Seedance 2.5 Official: the very same shot as its draft, rendered in HD
function finalButton(ctx, j, res) {
  const p = pickRoute('seedance-pro', { res, seconds: j.seconds, ratio: j.ratio || '16:9', img: 0, vid: 0, aud: 0, vidSeconds: j.vidSeconds || 0, promptLength: 0 }, { down: ctx.down() });
  const b = btn(`Make it ${resLabel(res)}${p.route ? `, ${creditsText(p.credits)}` : ''}`, { kind: res === '1080p' ? 'primary' : 'secondary', icon: 'sparkle', attrs: { disabled: p.route ? null : true } });
  b.addEventListener('click', () => send(ctx, { tool: j.tool, model: 'seedance-pro', res, from: j.id }, p.credits, b));
  return b;
}

// The same shot again (its words, settings and uploads, while they're kept: 2 days)
async function again(ctx, j) {
  const edit = j.tool === 'edit';
  const shot = edit
    ? { tool: 'edit', model: j.model, prompt: j.prompt, res: j.res, images: j.refs?.images || [], audios: j.refs?.audios || [], ...(j.from ? { from: j.from } : { upload: j.upload }) }
    : {
      tool: j.tool, model: j.model, prompt: j.prompt, res: j.res, seconds: j.seconds, ratio: j.ratio || '16:9', draft: j.draft,
      images: j.refs?.images || [], videos: j.refs?.videos || [], audios: j.refs?.audios || [], ...(j.tool === 'extend' ? { from: j.from } : {}),
    };
  const q = edit
    ? { res: shot.res, seconds: j.seconds, ratio: j.ratio || '16:9', img: shot.images.length, vid: 1, aud: shot.audios.length, vidSeconds: j.seconds, promptLength: shot.prompt.length, draft: false, edit: true }
    : { res: shot.res, seconds: shot.seconds, ratio: shot.ratio, img: shot.images.length + (j.tool === 'extend' ? 1 : 0), vid: shot.videos.length, aud: shot.audios.length, vidSeconds: j.vidSeconds || 0, promptLength: shot.prompt.length + 60, draft: shot.draft };
  const p = pickRoute(shot.model, q, { down: ctx.down() });
  if (!p.route) { toast(errorText({ error: 'settings', field: p.why }, { model: shot.model, res: shot.res }), 'bad'); return; }
  const d = dialog({ title: 'Make it again?', sub: `${modelName(shot.model)}, ${resLabel(shot.res)}, ${edit ? j.seconds : shot.seconds} seconds`, size: 'sm' });
  add(d.body, h('p', { class: 'vs-muted', text: `The same words and settings, a new take. ${creditsText(p.credits)} (${usd(p.credits)}).` }));
  const go = btn(`Generate for ${creditsText(p.credits)}`, { kind: 'primary', icon: 'sparkle' });
  go.addEventListener('click', async () => { await send(ctx, shot, p.credits, go); d.close(); });
  d.setFoot(btn('Cancel', { kind: 'quiet', on: { click: () => d.close() } }), go);
}

// Sends a shot (after 18+, the wallet and enough credits). → the new video, or null
// (quiet: no toast of its own, for shots sent one after another)
export async function send(ctx, shot, cost, button = null, { human = null, quiet = false } = {}) {
  if (!(await ctx.requireAdult())) return null;
  if (!(await ctx.requireWallet())) return null;
  if (!ctx.me) await ctx.refreshMe();
  if (ctx.credits < cost) { await ctx.buyCredits({ need: cost }); if (ctx.credits < cost) return null; }
  const run = async () => {
    if (shot.tool === 'extend' && shot.from && !ctx.jobs.get(shot.from)?.frame) {
      const ok = await ensureFrame(ctx, shot.from);
      if (!ok) { toast(errorText({ error: 'no_frame' }), 'bad', { ms: 9000 }); return null; }
    }
    const r = await ctx.act('vid-make', { shot, cost, adult: true }, { human: human || document.querySelector('[data-vs-human]') || document.body });
    if (!r.ok) {
      if (r.data?.error === 'short') { toast(errorText(r.data), 'bad', { action: { label: 'Add credits', run: () => ctx.buyCredits({ need: r.data.cost }) } }); return null; }
      toast(errorText(r.data, { model: shot.model, res: shot.res }), 'bad', { ms: 9000 });
      return null;
    }
    if (r.data.job) ctx.jobs.put(r.data.job);
    if (!quiet) toast(r.data.queued ? 'In line: it starts as soon as there’s room' : 'Rendering. It’s in your takes: most take 3 to 15 minutes.', 'good');
    return r.data.job;
  };
  return button ? busy(button, 'Sending…', run) : run();
}

async function remove(ctx, j) {
  const d = dialog({ title: 'Delete this video?', sub: "It's deleted for good, with its file. Credits aren't returned.", size: 'sm' });
  const go = btn('Delete', { kind: 'danger', icon: 'trash' });
  go.addEventListener('click', () => busy(go, 'Deleting…', async () => {
    const r = await ctx.act('vid-delete', { job: j.id });
    if (!r.ok && r.data?.error !== 'gone') { toast(errorText(r.data), 'bad'); return; }
    ctx.jobs.remove(j.id);
    d.close();
    toast('Deleted');
  }));
  d.setFoot(btn('Keep it', { kind: 'quiet', on: { click: () => d.close() } }), go);
}
