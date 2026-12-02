// AGI Studio's Canvas, Drama Studio / Simple mode (2026-12-01, upgraded 2026-12-02 to Dreamina Drama Studio UX):
// Step 1: Single beginner-friendly composer ("Create better stories your way") with AI Scriptwriter & Upload/Paste Script tabs,
//         compact upload box, Tab-to-fill starter ideas, compact Style / Genre / Aspect ratio / Settings pills, and quick / Skill pills.
// Step 2: Free editable Storyboard review — Production Bible (Visual style, World & props, Sound) + shot-by-shot prompts,
//         framing, dialogue, audio cues, and continuity locks — then 1 click to render & auto-join into one MP4.
// Step 3: Live sequential/anchored rendering, large Cinema Theater lightbox + 1-click Fullscreen, and auto-joined MP4 player.
// Underneath it's the exact same Pro board: every edit, wire, anchor, and character lives on the canvas.
import { h, add, put, icon, btn, busy, toast } from '../ui.js';
import { errorText, creditsText, usd, clock, failText, resLabel, num } from '../words.js';
import { kindOf } from '../uploads.js';
import { posterUrl, videoUrl } from '../media.js';
import { RATIOS, RES, PROMPT, modelSpan } from '../catalog.js';
import { BOARD, takeOf, filmKey } from './doc.js';
import { inputsOf } from './shot.js';
import { planDefaults, fitPlan, planPrice, askPlan, lay, chipRow, IDEA } from './plan.js';
import { joinShots, joinUrl, saveJoin } from './timeline.js';
import { openTheater, goFullscreen } from './player.js';
import { KINDS, kindOf as filmKindOf, STYLES, styleOf, SKILLS, skillOf, rollIdea, FLOW, LENGTHS } from './ideas.js';

const QUALITY = [{ v: '720p', note: 'Cheapest' }, { v: '1080p', note: 'Full HD' }, { v: '4k', note: 'Sharpest' }];
const MAKING = new Set(['queued', 'making', 'saving']);
export const RESUME_MS = 24 * 3600_000;          // a film left being made: carried on when opened again within a day
const CAP = { image: BOARD.PICS, video: BOARD.CHAR_VIDEOS, audio: BOARD.CHAR_SOUNDS };
const SCRIPT_FILE = /\.(txt|md|fountain|srt)$/i;

export function mountSimple(api, host) {
  const { ctx } = api;
  const F = { ...planDefaults(), model: 'seedance', detail: 'detailed', length: 20, files: [], rolled: '', autoRun: false };
  const lengthOf = () => LENGTHS.find((x) => x.id === F.length) || LENGTHS[1];
  const maxChars = () => (F.source === 'script' ? IDEA.SCRIPT_MAX : IDEA.MAX);
  const form = h('div', { class: 'cvs-form' });
  const draftEl = h('div', { class: 'cvs-draft' });
  const filmEl = h('div', { class: 'cvs-film' });
  add(host, form, draftEl, filmEl);
  let built = false, draftKeyShown = '', filmKeyShown = '', joining = null, looked = new Map(), resumed = false;
  let lastPlan = null;                           // remembers the last setup for 1-click "Re-plan storyboard"
  let openTray = null;                           // null | 'style' | 'genre' | 'ratio' | 'settings'
  let ghostIdea = rollIdea('drama').idea;

  // ---------- Step 1: Dreamina-style single-card Drama Studio composer ----------
  const tabsEl = h('div', { class: 'cvs-tabs', attrs: { role: 'tablist', 'aria-label': 'How to start' } });
  const filesEl = h('div', { class: 'cvs-files' });
  const nameIn = h('input', { class: 'vs-input cvs-name', attrs: { type: 'text', maxlength: String(BOARD.NAME), placeholder: 'Character name (optional)', 'aria-label': 'Character name' } });
  nameIn.addEventListener('input', () => { F.name = nameIn.value.replace(/[^\p{L}\p{N} '-]/gu, '').slice(0, BOARD.NAME); });
  const castBar = h('div', { class: 'cvs-cast-bar', hidden: true }, filesEl, nameIn);

  const idea = h('textarea', { class: 'cvs-story-in', attrs: { rows: '5', maxlength: String(IDEA.SCRIPT_MAX), 'aria-label': 'Your story or script' } });
  const ghostBtn = h('button', { type: 'button', class: 'cvs-ghost' });
  const ghostText = h('span', { class: 'cvs-ghost-text' });
  const ghostKey = h('kbd', { class: 'cvs-kbd', text: 'Tab ⇥' });
  add(ghostBtn, ghostText, ghostKey);
  const acceptGhost = () => {
    idea.value = ghostIdea;
    F.idea = ghostIdea;
    F.rolled = ghostIdea;
    drawStoryState();
    drawGo();
    idea.focus();
  };
  ghostBtn.addEventListener('click', acceptGhost);
  idea.addEventListener('input', () => {
    if ([...idea.value].length > maxChars()) idea.value = [...idea.value].slice(0, maxChars()).join('');
    F.idea = idea.value;
    drawStoryState();
    drawGo();
  });
  idea.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.shiftKey && !idea.value.trim() && F.source === 'idea') {
      e.preventDefault();
      acceptGhost();
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); go.click(); }
  });

  const toolbarEl = h('div', { class: 'cvs-toolbar' });
  const trayEl = h('div', { class: 'cvs-tray', hidden: true });
  const skillsEl = h('div', { class: 'cvs-skills', attrs: { 'aria-label': 'Director skills' } });
  const countEl = h('span', { class: 'cvs-count vs-num' });
  const price = h('p', { class: 'cvs-price', attrs: { role: 'status' } });
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const go = btn('Write storyboard', { kind: 'primary', size: 'md', icon: 'sparkle', cls: 'cvs-submit' });

  const picker = h('input', { type: 'file', hidden: true, attrs: { multiple: '', accept: '.txt,.md,.fountain,text/plain,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/*,.mp3,.wav,.m4a,.ogg' } });
  picker.addEventListener('change', () => { handleDroppedFiles([...(picker.files || [])]); picker.value = ''; });
  const dropTitle = h('strong', { text: 'Upload cast, clips or voice' });
  const dropSub = h('span', { text: 'Optional · images, videos, audio or .txt script' });
  const dropZone = h('button', { type: 'button', class: 'cvs-drop-sq' },
    h('span', { class: 'cvs-drop-plus' }, icon('plus', { size: 20 })), dropTitle, dropSub);
  dropZone.addEventListener('click', () => picker.click());
  for (const [type, fn] of [['dragover', (e) => { e.preventDefault(); dropZone.dataset.over = '1'; }], ['dragleave', () => { delete dropZone.dataset.over; }],
    ['drop', (e) => { e.preventDefault(); delete dropZone.dataset.over; handleDroppedFiles([...(e.dataTransfer?.files || [])]); }]]) dropZone.addEventListener(type, fn);

  function drawStoryState() {
    const empty = !idea.value.trim();
    const isScript = F.source === 'script';
    idea.setAttribute('maxlength', String(maxChars()));
    idea.setAttribute('placeholder', isScript ? 'Paste your script or scene breakdown here — or drop a .txt / .md file on the left…' : '');
    ghostBtn.hidden = !empty || isScript;
    ghostText.textContent = ghostIdea;
    countEl.textContent = `${num([...idea.value].length)} / ${num(maxChars())}`;
  }

  function rollNow() {
    const r = rollIdea(F.kind, F.idea || ghostIdea);
    if (!F.kind) F.kind = r.kind;
    ghostIdea = r.idea;
    F.source = 'idea';
    idea.value = r.idea;
    F.idea = r.idea;
    F.rolled = r.idea;
    drawTabs();
    drawStoryState();
    drawToolbar();
    drawGo();
    idea.focus();
  }

  function drawTabs() {
    const mk = (id, label, ic, badge, onClick) => {
      const active = (id === 'idea' && F.source === 'idea') || (id === 'script' && F.source === 'script');
      const b = h('button', { type: 'button', class: 'cvs-tab', attrs: { role: 'tab', 'aria-selected': String(active) } },
        icon(ic, { size: 15 }), h('span', { text: label }), badge ? h('em', { class: 'cvs-tab-tag', text: badge }) : null);
      b.addEventListener('click', onClick);
      return b;
    };
    put(tabsEl,
      mk('idea', 'AI Scriptwriter', 'sparkle', 'Free', () => { F.source = 'idea'; drawTabs(); drawStoryState(); drawGo(); idea.focus(); }),
      mk('script', 'Upload / Paste Script', 'note', null, () => { F.source = 'script'; drawTabs(); drawStoryState(); drawGo(); idea.focus(); }),
      mk('pro', 'Creative Canvas', 'external', 'Pro', () => api.setMode('pro')));
    dropTitle.textContent = F.source === 'script' ? 'Upload script or cast' : 'Upload cast, clips or voice';
    dropSub.textContent = F.source === 'script' ? 'Drop a .txt script, or add reference photos' : 'Optional · or skip and Shot 1 locks the look';
  }

  function drawToolbar() {
    const down = ctx.down();
    const L = lengthOf();
    F.shots = L.shots;
    F.seconds = L.seconds;
    fitPlan(F, { down });
    const st = styleOf(F.style);
    const kd = filmKindOf(F.kind);
    const pill = (id, ic, text, active) => {
      const b = h('button', { type: 'button', class: 'cvs-pill', dataset: { open: openTray === id ? '1' : '0', set: active ? '1' : '0' }, attrs: { 'aria-expanded': String(openTray === id) } },
        icon(ic, { size: 15 }), h('span', { text }));
      b.addEventListener('click', () => { openTray = openTray === id ? null : id; drawToolbar(); drawTray(); });
      return b;
    };
    const dice = h('button', { type: 'button', class: 'cvs-pill cvs-pill-dice', attrs: { title: 'Roll a fresh story idea', 'aria-label': 'Roll an idea' } },
      icon('dice', { size: 15 }), h('span', { text: 'Roll idea' }));
    dice.addEventListener('click', rollNow);
    const left = h('div', { class: 'cvs-tb-left' },
      pill('style', 'image', st ? st.name : 'Style', Boolean(st)),
      pill('genre', 'film', kd ? kd.name : 'Genre', Boolean(kd)),
      pill('ratio', 'frame', F.ratio, F.ratio !== '16:9'),
      pill('settings', 'strip', `${L.label} · ${L.shots} shots · ${RES[F.res].label} · ${FLOW[F.flow].name}`, true),
      dice);
    const right = h('div', { class: 'cvs-tb-right' }, countEl, go);
    put(toolbarEl, left, right);
  }

  function drawTray() {
    trayEl.hidden = !openTray;
    if (!openTray) { put(trayEl); return; }
    const down = ctx.down();
    const span = modelSpan(F.model, { down });
    if (openTray === 'style') {
      put(trayEl, chipRow('Visual style (locked across every shot)',
        [{ v: null, label: 'Auto', note: 'Matches genre' }, ...STYLES.map((s) => ({ v: s.id, label: s.name, note: s.hint }))],
        F.style, (v) => { F.style = v; drawToolbar(); drawTray(); }));
    } else if (openTray === 'genre') {
      put(trayEl, chipRow('Genre & story mood',
        [{ v: null, label: 'Auto', note: 'Any genre' }, ...KINDS.map((k) => ({ v: k.id, label: k.name }))],
        F.kind, (v) => {
          F.kind = v;
          if (v) ghostIdea = rollIdea(v, F.idea).idea;
          if (v && (!F.idea.trim() || F.rolled === F.idea)) { F.idea = ghostIdea; F.rolled = ghostIdea; idea.value = ghostIdea; }
          drawStoryState();
          drawToolbar();
          drawTray();
          drawGo();
        }));
    } else if (openTray === 'ratio') {
      put(trayEl, chipRow('Aspect ratio',
        span.ratios.map((r) => ({ v: r, label: r, note: RATIOS[r].label, glyph: r })),
        F.ratio, (v) => { F.ratio = v; drawToolbar(); drawTray(); drawGo(); }));
    } else if (openTray === 'settings') {
      const dialBox = h('input', { type: 'checkbox', checked: F.dialogue !== false });
      dialBox.addEventListener('change', () => { F.dialogue = dialBox.checked; });
      const autoBox = h('input', { type: 'checkbox', checked: F.autoRun === true });
      autoBox.addEventListener('change', () => { F.autoRun = autoBox.checked; drawGo(); });
      put(trayEl,
        h('div', { class: 'cvs-opts' },
          chipRow('Length', LENGTHS.map((x) => ({ v: x.id, label: x.label, note: `${x.shots} shots` })), F.length, (v) => { F.length = v; drawToolbar(); drawTray(); drawGo(); }),
          chipRow('Quality', QUALITY.filter((q) => span.res.includes(q.v)).map((q) => ({ v: q.v, label: RES[q.v].label, note: q.note })), F.res, (v) => { F.res = v; drawToolbar(); drawTray(); drawGo(); }),
          chipRow('Continuity flow', Object.entries(FLOW).map(([k, f]) => ({ v: k, label: f.name, note: f.hint })), F.flow, (v) => { F.flow = v; drawToolbar(); drawTray(); drawGo(); })),
        h('div', { class: 'cvs-toggles' },
          h('label', { class: 'vs-toggle' }, dialBox, h('span', {}, 'Spoken dialogue & sound design', h('small', { text: 'Short natural lines when the drama calls for it, plus SFX and score.' }))),
          h('label', { class: 'vs-toggle' }, autoBox, h('span', {}, 'Auto-run straight to final video', h('small', { text: 'Skip the free storyboard review and start rendering immediately.' })))));
    }
  }

  function drawSkills() {
    put(skillsEl, SKILLS.map((sk) => {
      const on = F.skill === sk.id;
      const b = h('button', { type: 'button', class: 'cvs-skill', attrs: { 'aria-pressed': String(on), title: sk.hint } },
        h('span', { text: sk.label }));
      b.addEventListener('click', () => {
        if (F.skill === sk.id) { F.skill = null; drawSkills(); return; }
        F.skill = sk.id;
        if (sk.style) F.style = sk.style;
        if (sk.kind) F.kind = sk.kind;
        if (sk.flow) F.flow = sk.flow;
        if (sk.ratio) F.ratio = sk.ratio;
        if (typeof sk.dialogue === 'boolean') F.dialogue = sk.dialogue;
        F.source = sk.source === 'script' ? 'script' : 'idea';
        if (sk.starter) {
          ghostIdea = sk.starter;
          if (!F.idea.trim() || F.rolled === F.idea) { idea.value = sk.starter; F.idea = sk.starter; F.rolled = sk.starter; }
        }
        drawTabs();
        drawStoryState();
        drawToolbar();
        drawTray();
        drawSkills();
        drawGo();
        idea.focus();
      });
      return b;
    }));
  }

  function buildForm() {
    if (built) return;
    built = true;
    const composer = h('section', { class: 'cvs-composer', attrs: { 'aria-label': 'Story composer' } },
      tabsEl,
      h('div', { class: 'cvs-comp-body' },
        dropZone,
        h('div', { class: 'cvs-story-wrap' }, idea, ghostBtn)),
      castBar,
      toolbarEl,
      trayEl);
    put(form,
      h('header', { class: 'cvs-hero' },
        h('h1', { class: 'cvs-hero-title', attrs: { tabindex: '-1' } }, 'Create ', h('em', { text: 'better stories' }), ' your way'),
        h('p', { class: 'vs-lead cvs-hero-sub', text: 'Write an idea or paste a script. AGI-1 writes a locked storyboard for free, keeps your character & world consistent across every shot, and joins it into one video.' })),
      composer,
      skillsEl,
      price,
      msg,
      picker);
    drawTabs();
    drawFiles();
    drawStoryState();
    drawToolbar();
    drawTray();
    drawSkills();
    drawGo();
  }

  const counts = () => {
    const ok = F.files.filter((x) => x.state === 'ok');
    return { imgs: ok.filter((x) => x.kind === 'image').length, vids: ok.filter((x) => x.kind === 'video').length, auds: ok.filter((x) => x.kind === 'audio').length,
      vidSeconds: ok.filter((x) => x.kind === 'video').reduce((t, x) => t + Math.ceil(x.seconds || 0), 0) };
  };
  function priceNow() { return planPrice(F, { ...counts(), down: ctx.down() }); }
  function drawGo() {
    const p = priceNow();
    const up = F.files.some((x) => x.state === 'up');
    const label = up ? 'Uploading…'
      : !p ? 'Write storyboard'
        : F.autoRun ? `Make film · ${creditsText(p.credits)}` : 'Write storyboard';
    put(go, icon('sparkle', { size: 16 }), h('span', { text: label }));
    go.disabled = up || !p;
    put(price, !p
      ? h('span', { text: 'This length can’t be made at this quality: open Settings to pick another.' })
      : F.autoRun
        ? h('span', { text: `${usd(p.credits)} in all, at cost, charged as each shot starts. ${lengthOf().shots} shots of ${F.seconds}\u00a0s, ${RES[F.res].label}.` })
        : h('span', { text: `Free storyboard preview first · Rendering costs ${usd(p.credits)} (${creditsText(p.credits)}) in all, at cost, charged as each shot starts.` }));
  }
  function drawFiles() {
    put(filesEl, ...F.files.map((x) => {
      const face = x.kind === 'audio' ? h('span', { class: 'cvs-file-sound' }, icon('wave', { size: 20 }))
        : x.kind === 'video' ? h('video', { src: x.preview, muted: true, playsInline: true, preload: 'metadata', attrs: { 'aria-hidden': 'true' } })
          : h('img', { src: x.preview, alt: '' });
      if (face.tagName === 'VIDEO') face.defaultMuted = true;
      const rm = h('button', { type: 'button', class: 'cvs-file-x', attrs: { 'aria-label': 'Remove' } }, icon('close', { size: 12 }));
      rm.addEventListener('click', () => { F.files = F.files.filter((y) => y !== x); if (x.preview) URL.revokeObjectURL(x.preview); drawFiles(); drawGo(); });
      return h('div', { class: 'cvs-file', dataset: { state: x.state, kind: x.kind }, attrs: { title: x.state === 'bad' ? x.note : x.file.name } },
        face,
        x.kind !== 'image' ? h('span', { class: 'cvs-file-kind' }, icon(x.kind === 'video' ? 'film' : 'wave', { size: 11 }), x.seconds ? h('span', { class: 'vs-num', text: clock(x.seconds) }) : null) : null,
        x.state === 'up' ? h('span', { class: 'cvs-file-up' }, h('span', { class: 'vs-spin' })) : null,
        x.state === 'bad' ? h('span', { class: 'cvs-file-bad' }, icon('alert', { size: 14 }), h('span', { text: x.note })) : null,
        rm);
    }));
    castBar.hidden = !F.files.length;
    nameIn.hidden = !F.files.some((x) => x.state !== 'bad');
  }
  async function handleDroppedFiles(list) {
    if (!list.length) return;
    const scripts = list.filter((f) => SCRIPT_FILE.test(f.name) || f.type === 'text/plain' || f.type === 'text/markdown');
    const media = list.filter((f) => !scripts.includes(f));
    if (scripts.length) {
      try {
        const text = (await scripts[0].text()).trim();
        if (text) {
          F.source = 'script';
          const clipped = [...text].slice(0, IDEA.SCRIPT_MAX).join('');
          idea.value = clipped;
          F.idea = clipped;
          F.rolled = '';
          drawTabs();
          drawStoryState();
          drawGo();
          toast(`Loaded script from ${scripts[0].name}`, 'good');
        }
      } catch { toast('Couldn’t read that script file.', 'bad'); }
    }
    if (media.length) await addFiles(media);
  }
  async function addFiles(list) {
    if (!list.length) return;
    const want = list.filter((f) => ['image', 'video', 'audio'].includes(kindOf(f)));
    if (want.length < list.length) toast(errorText({ error: 'type' }), 'bad');
    if (!want.length || !(await api.ready())) return;
    let over = 0;
    for (const f of want) {
      const k = kindOf(f);
      if (F.files.filter((x) => x.kind === k && x.state !== 'bad').length >= CAP[k]) { over++; continue; }
      const x = { key: Math.random(), file: f, kind: k, state: 'up', preview: k === 'audio' ? null : URL.createObjectURL(f), id: null, seconds: null, note: '' };
      F.files.push(x);
      api.uploadOne(f).then((r) => {
        if (!F.files.includes(x)) return;
        if (r.ok) { x.state = 'ok'; x.id = r.id; x.seconds = r.seconds ?? null; api.noteFile(r.id, { kind: r.kind || k, seconds: r.seconds ?? null }, x.preview); }
        else { x.state = 'bad'; x.note = errorText(r.data, { kind: k }); toast(x.note, 'bad', { ms: 8000 }); }
        drawFiles();
        drawGo();
      });
    }
    if (over) toast(`Up to ${CAP.image} pictures, ${CAP.video} videos and ${CAP.audio} sounds.`, 'bad');
    drawFiles();
    drawGo();
  }
  async function planAndLay(S, ok, { startNow = false, say = (t) => toast(t, 'bad', { ms: 7000 }) } = {}) {
    const r = await askPlan(ctx, S, { pics: ok.filter((x) => x.kind === 'image').slice(0, 3).map((x) => x.id), refs: ok.length > 0, inline: !ok.length });
    if (!r.ok) { say(errorText(r.data)); return false; }
    // (no pictures: the character lives in the words of each shot, never a card without pictures)
    const plan = ok.length ? r.data.plan : { ...r.data.plan, character: null };
    const laid = lay(api, plan, S, { ups: ok.map((x) => x.id) });
    if (!laid) return false;
    lastPlan = { S: { ...S }, ok: [...ok] };
    api.setFilm({ at: Date.now(), auto: startNow, draft: !startNow, bible: plan.bible || null, join: null, key: '' });
    if (startNow) api.queueShots(laid.shots, { quiet: true });
    draftKeyShown = '';
    filmKeyShown = '';
    update();
    return true;
  }
  go.addEventListener('click', () => busy(go, F.autoRun ? 'Directing…' : 'Writing storyboard…', async () => {
    msg.hidden = true;
    const say = (t) => { msg.hidden = false; msg.dataset.kind = 'bad'; msg.textContent = t; };
    const text = idea.value.trim();
    if ([...text].length < IDEA.MIN) { say(errorText({ error: 'plan_short' })); idea.focus(); return; }
    const p = priceNow();
    if (!p) return;
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
    if (F.autoRun) {
      if (!ctx.me) await ctx.refreshMe();
      if (ctx.credits < p.credits) { await ctx.buyCredits({ need: p.credits }); if (ctx.credits < p.credits) return; }
    }
    const ok = F.files.filter((x) => x.state === 'ok');
    const S = { ...F, idea: text, character: true };
    await planAndLay(S, ok, { startNow: F.autoRun, say });
  }));

  // ---------- helpers for shots & continuity badges ----------
  function rowsNow() {
    const doc = api.doc();
    return doc.timeline.map((t) => api.byId(t.node)).filter(Boolean).map((n) => {
      const tid = takeOf(n);
      const j = tid ? api.job(tid) : null;
      const blocked = api.blocked?.(n.id) || null;
      const state = tid && !j ? 'loading'
        : !j ? (api.pending(n.id) ? 'waiting' : blocked ? 'blocked' : 'new')
          : j.status === 'done' ? 'done'
            : MAKING.has(j.status) ? 'making'
              : api.pending(n.id) ? 'waiting' : 'failed';
      return { n, j, state, blocked };
    });
  }
  function continuityOf(doc, rows, i) {
    const n = rows[i].n;
    const ins = inputsOf(doc, n);
    const idxOf = (id) => rows.findIndex((r) => r.n.id === id);
    const srcNode = (ins.source || [])[0]?.node;
    const ancNode = (ins.anchor || [])[0]?.node;
    const isAnchoredByOthers = i === 0 && doc.edges.some((e) => e.from === n.id && (e.port === 'anchor' || e.port === 'source'));
    if (isAnchoredByOthers) return { kind: 'anchor', text: 'Visual anchor' };
    if (srcNode && ancNode && ancNode.id !== srcNode.id) {
      const si = idxOf(srcNode.id), ai = idxOf(ancNode.id);
      return { kind: 'extend', text: `Continues Shot ${si >= 0 ? si + 1 : ''} + Shot ${ai >= 0 ? ai + 1 : 1} look`.trim() };
    }
    if (srcNode) {
      const si = idxOf(srcNode.id);
      return { kind: 'extend', text: si >= 0 ? `Continues Shot ${si + 1}` : 'Continues previous' };
    }
    if (ancNode) {
      const ai = idxOf(ancNode.id);
      return { kind: 'cut', text: ai >= 0 ? `Matches Shot ${ai + 1}` : 'Matches anchor' };
    }
    return null;
  }

  // ---------- Step 2: editable Drama Studio Storyboard (free preview before rendering) ----------
  function drawDraft(rows) {
    const doc = api.doc();
    const bible = doc.film?.bible || null;
    const note = doc.nodes.find((n) => n.type === 'note' && n.title === 'The film');
    const logline = note?.text ? note.text.split(/\n\n/)[0] : '';
    const sumKey = JSON.stringify([api.title(), logline, bible, rows.map((x) => [x.n.id, x.n.title, x.n.seconds, x.n.tool, x.n.res, x.n.ratio, x.n.meta]), doc.edges.length]);
    if (sumKey === draftKeyShown) {
      if (!draftEl.contains(document.activeElement)) {
        for (const x of rows) {
          const ta = draftEl.querySelector(`textarea[data-shot="${x.n.id}"]`);
          if (ta && ta.value !== (x.n.prompt || '')) ta.value = x.n.prompt || '';
        }
      }
      return;
    }
    draftKeyShown = sumKey;
    const isOneTake = rows.slice(1).some((x) => x.n.tool === 'extend');
    const totalSecs = rows.reduce((t, x) => t + (Number(x.n.seconds) || 5), 0);
    const cost = rows.reduce((t, x) => t + ((api.planShot?.(x.n.id) || api.shot(x.n.id))?.price?.credits || 0), 0);
    const head = h('header', { class: 'cvs-film-head' },
      h('span', { class: 'cvs-sb-kicker', text: `Storyboard · Free preview · ${rows.length} shots · ${totalSecs} s` }),
      h('h1', { class: 'cvs-title', text: api.title(), attrs: { tabindex: '-1' } }),
      logline ? h('p', { class: 'vs-lead', text: logline }) : null,
      h('p', { class: 'cvs-sb-lock' },
        icon('wire', { size: 15 }),
        h('span', { text: isOneTake
          ? 'Continuous one take: Shot 1 sets the world, and each next shot carries the previous clip, exact last frame, and Shot 1’s visual anchor (zero extra cost).'
          : 'Anchored drama cuts: Shot 1 renders first to lock your character, props & world, then Shots 2–' + rows.length + ' render side by side matched to Shot 1 (zero extra cost).' })));

    const bibleEl = bible && (bible.style || bible.world || bible.sound)
      ? h('section', { class: 'cvs-bible' },
        h('h2', { class: 'cvs-h2', text: 'Production Bible (locked across every shot)' }),
        h('div', { class: 'cvs-bible-grid' },
          bible.style ? h('div', { class: 'cvs-bible-item' }, h('strong', { text: 'Visual style' }), h('p', { text: bible.style })) : null,
          bible.world ? h('div', { class: 'cvs-bible-item' }, h('strong', { text: 'World & props' }), h('p', { text: bible.world })) : null,
          bible.sound ? h('div', { class: 'cvs-bible-item' }, h('strong', { text: 'Sound & music' }), h('p', { text: bible.sound })) : null))
      : null;

    const list = h('ol', { class: 'cvs-sb-list' }, rows.map((x, i) => {
      const n = x.n;
      const link = continuityOf(doc, rows, i);
      const ta = h('textarea', { class: 'vs-input cvs-sb-prompt', dataset: { shot: n.id }, attrs: { rows: '4', maxlength: String(PROMPT.MAX), 'aria-label': `Shot ${i + 1} prompt` } });
      ta.value = n.prompt || '';
      const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(340, Math.max(88, ta.scrollHeight + 2))}px`; };
      ta.addEventListener('input', () => { grow(); api.change(n.id, { prompt: ta.value }, { typing: true }); });
      requestAnimationFrame(grow);
      return h('li', { class: 'cvs-sb-card' },
        h('div', { class: 'cvs-sb-head' },
          h('div', { class: 'cvs-sb-title' },
            h('span', { class: 'vs-num cvs-shot-n', text: `${i + 1}` }),
            h('strong', { text: api.titleOf(n) })),
          h('div', { class: 'cvs-sb-pills' },
            n.meta?.shotType ? h('span', { class: 'cvs-sb-pill', text: n.meta.shotType }) : null,
            h('span', { class: 'cvs-sb-pill vs-num', text: `${n.seconds} s` }),
            link ? h('span', { class: 'cvs-sb-pill cvs-sb-pill-link', dataset: { kind: link.kind }, text: link.text }) : null)),
        n.meta?.dialogue ? h('p', { class: 'cvs-sb-cue' }, h('strong', { text: 'Dialogue: ' }), h('span', { text: n.meta.dialogue })) : null,
        n.meta?.audio ? h('p', { class: 'cvs-sb-cue' }, h('strong', { text: 'Sound: ' }), h('span', { text: n.meta.audio })) : null,
        ta,
        n.meta?.endsOn ? h('p', { class: 'cvs-sb-end' }, h('strong', { text: 'Ends on: ' }), h('span', { text: n.meta.endsOn })) : null);
    }));

    const renderBtn = btn(cost ? `Render & join film · ${creditsText(cost)}` : 'Render & join film', { kind: 'primary', size: 'lg', icon: 'sparkle', cls: 'cvs-go' });
    renderBtn.addEventListener('click', () => busy(renderBtn, 'Starting your film…', async () => {
      if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
      if (!ctx.me) await ctx.refreshMe();
      const need = rowsNow().reduce((t, x) => t + ((api.planShot?.(x.n.id) || api.shot(x.n.id))?.price?.credits || 0), 0);
      if (need > 0 && ctx.credits < need) { await ctx.buyCredits({ need }); if (ctx.credits < need) return; }
      const ids = rowsNow().map((x) => x.n.id);
      api.setFilm({ at: Date.now(), auto: true, draft: false });
      api.queueShots(ids, { quiet: true });
      draftKeyShown = '';
      filmKeyShown = '';
      update();
    }));

    const replanBtn = lastPlan ? btn('Re-plan storyboard', { kind: 'secondary', icon: 'refresh' }) : null;
    if (replanBtn) {
      replanBtn.addEventListener('click', () => busy(replanBtn, 'Rewriting storyboard…', async () => {
        const snap = lastPlan;
        api.resetBoard();
        await planAndLay(snap.S, snap.ok, { startNow: false });
      }));
    }
    const proBtn = btn('Edit in Pro', { kind: 'quiet', icon: 'canvas', on: { click: () => api.setMode('pro') } });
    const resetBtn = btn('Start over', { kind: 'quiet', on: { click: () => { lastPlan = null; draftKeyShown = ''; api.resetBoard(); } } });
    const foot = h('div', { class: 'cvs-foot' },
      renderBtn,
      h('p', { class: 'cvs-price', text: cost ? `${usd(cost)} in all, at cost, charged as each shot starts. Edit any prompt above before rendering.` : 'Charged as each shot starts. Edit any prompt above before rendering.' }),
      h('div', { class: 'vs-actions cvs-sb-acts' }, replanBtn, proBtn, resetBtn));

    put(draftEl, head, bibleEl, list, foot);
    document.title = `Storyboard: ${api.title()} · AGI Studio`;
  }

  // ---------- Step 3: live production, auto-join, and big film player ----------
  function drawFilm(rows) {
    const doc = api.doc();
    const f = doc.film || null;
    const all = rows.length, done = rows.filter((x) => x.state === 'done').length;
    const failed = rows.filter((x) => x.state === 'failed' || x.state === 'blocked');
    const fresh = rows.filter((x) => x.state === 'new');
    const loading = rows.some((x) => x.state === 'loading');
    const ids = rows.map((x) => x.j?.id || '');
    const key = done === all ? filmKey(ids) : '';
    // carried on: a film left being made, opened again within a day (only after existing takes have loaded, so a started shot
    // is never sent twice)
    if (!resumed && !loading && api.jobsReady?.() !== false && f?.auto && Date.now() - f.at < RESUME_MS && fresh.length) {
      resumed = true;
      api.queueShots(fresh.map((x) => x.n.id), { quiet: true });
      return;
    }
    const ready = done === all && all > 0;
    const joined = ready && f?.join && f.key === key ? f.join : null;
    // a film joined before: still there?
    if (joined && !looked.has(joined)) {
      looked.set(joined, 'looking');
      ctx.act('vid-join-look', { join: joined }).then((r) => {
        const jn = r.ok ? r.data.join : null;
        looked.set(joined, jn?.status === 'done' ? jn : 'gone');
        if (!jn || jn.status !== 'done') api.setFilm({ join: null, key: '' });
        update();
      });
    }
    const film = joined && looked.get(joined) && typeof looked.get(joined) === 'object' ? looked.get(joined) : null;
    // (its film being looked up: nothing to show yet but its name)
    if (joined && looked.get(joined) === 'looking') {
      if (filmKeyShown !== 'looking') { filmKeyShown = 'looking'; put(filmEl, h('header', { class: 'cvs-film-head' }, h('h1', { class: 'cvs-title', text: api.title() }), h('p', { class: 'vs-lead', text: 'Opening your film…' }))); }
      return;
    }
    // every shot made: the film put together by itself (once), when it was asked for in Simple mode
    if (ready && !joined && !joining && f?.auto) { joinFilm(rows); return; }
    const sumKey = JSON.stringify([rows.map((x) => [x.n.id, x.state, x.blocked, x.j?.progress, x.j?.poster]), joined, film?.id, joining?.p, joining?.words, joining?.error, api.title()]);
    if (sumKey === filmKeyShown) return;
    filmKeyShown = sumKey;
    const ratio = RATIOS[rows[0]?.j?.ratio || rows[0]?.n.ratio] || RATIOS['16:9'];
    const head = h('header', { class: 'cvs-film-head' }, h('h1', { class: 'cvs-title', text: api.title(), attrs: { tabindex: '-1' } }));
    const parts = [head];
    if (film) {
      // ---- done: the film ----
      const v = h('video', { class: 'cvs-player', src: joinUrl(film.id), poster: rows[0]?.j?.poster ? posterUrl(rows[0].j.id) : undefined, controls: true, playsInline: true, preload: 'metadata', attrs: { 'aria-label': api.title() } });
      v.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
      const dl = btn('Download', { kind: 'primary', icon: 'download' });
      dl.addEventListener('click', () => busy(dl, 'Downloading…', async () => { try { await saveJoin(film.id, film, api.title()); } catch { toast('The download stopped. Try again.', 'bad'); } }));
      const fs = btn('Fullscreen', { kind: 'secondary', icon: 'fit', on: { click: () => goFullscreen(v) } });
      add(head, h('p', { class: 'vs-lead', text: `Your film is ready: ${all} shots, ${clock(rows.reduce((t, x) => t + Number(x.j?.seconds || 0), 0))}. It’s kept here 2 days; download it to keep it.` }));
      parts.push(h('div', { class: 'cvs-player-box' }, v),
        h('div', { class: 'vs-actions cvs-acts' }, dl, fs, btn('Make another film', { icon: 'sparkle', on: { click: (e) => newFilm(ctx, e.currentTarget) } }),
          btn('Change it in Pro', { kind: 'quiet', icon: 'canvas', on: { click: () => api.setMode('pro') } })));
      document.title = `${api.title()} · AGI Studio`;
    } else {
      // ---- being made ----
      const making = rows.reduce((t, x) => t + (x.state === 'done' ? 1 : x.state === 'making' ? Math.min(0.95, (x.j?.progress || 5) / 100) : 0), 0);
      const pct = Math.round(Math.min(100, (all ? making / all : 0) * 90 + (joining?.p ? (joining.p / 100) * 10 : 0)));
      const bar = h('i');
      bar.style.width = `${Math.max(2, pct)}%`;
      const line = joining ? (joining.error ? 'Your shots are made, but they couldn’t be put together.' : 'Putting your film together…')
        : failed.length ? `${failed.length === 1 ? 'A shot' : `${failed.length} shots`} stopped. Try again below.`
          : ready ? 'Every shot is made.' : `Making your film: ${done} of ${all} shots made.`;
      add(head, h('p', { class: 'vs-lead cvs-status', attrs: { role: 'status', 'aria-live': 'polite' }, text: line }),
        h('div', { class: 'cvs-bar', attrs: { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct), 'aria-label': 'Your film' } }, bar),
        h('p', { class: 'vs-hint', text: joining && !joining.error ? (joining.words || 'This takes a few seconds to a few minutes.')
          : 'Most shots take 3 to 15 minutes. Keep this page open until every shot has started; after that you can come back to it any time from Canvas.' }));
      const firstTodo = rows.find((x) => x.state !== 'done');
      const rest = rows.filter((x) => !['done', 'making', 'loading'].includes(x.state));
      const stalled = Boolean(!loading && firstTodo && (firstTodo.state === 'new' || firstTodo.state === 'blocked') && !rows.some((x) => x.state === 'making'));
      if (joining?.error) parts.push(h('div', { class: 'vs-actions cvs-acts' }, btn('Try again', { kind: 'primary', icon: 'refresh', on: { click: () => { joining = null; joinFilm(rowsNow()); } } }), h('p', { class: 'vs-note', dataset: { kind: 'bad' }, text: joining.error })));
      else if (ready && !joining) parts.push(h('div', { class: 'vs-actions cvs-acts' }, btn('Make the film from these shots', { kind: 'primary', icon: 'film', on: { click: () => joinFilm(rowsNow()) } })));
      else if (stalled && rest.length) {
        const cost = rest.reduce((t, x) => t + ((api.planShot?.(x.n.id) || api.shot(x.n.id))?.price?.credits || 0), 0);
        parts.push(h('div', { class: 'vs-actions cvs-acts' }, btn(`Make the rest${cost ? ` · ${creditsText(cost)}` : ''}`, { kind: 'primary', icon: 'sparkle', on: { click: () => api.queueShots(rest.map((x) => x.n.id)) } })));
      }
      document.title = ready ? `${api.title()} · AGI Studio` : `(${done}/${all}) Making… · AGI Studio`;
    }
    // ---- its shots ----
    const strip = h('ol', { class: 'cvs-shots' }, rows.map((x, i) => shotCard(doc, x, i, ratio, rows)));
    parts.push(h('section', { class: 'cvs-shots-box' }, h('h2', { class: 'cvs-h2', text: film ? 'Its shots (click any shot to watch big / fullscreen)' : 'The shots' }), strip));
    put(filmEl, ...parts);
  }
  function shotCard(doc, x, i, ratio, rows) {
    const pic = h('div', { class: 'cvs-shot-pic', dataset: { state: x.state } });
    pic.style.aspectRatio = `${ratio.w} / ${ratio.h}`;
    if (x.state === 'done') {
      const img = x.j.poster ? h('img', { src: posterUrl(x.j.id), alt: '', loading: 'lazy', decoding: 'async' }) : null;
      const play = h('button', { type: 'button', class: 'cvs-shot-play', attrs: { 'aria-label': `Watch shot ${i + 1} in theater`, title: 'Watch larger / Fullscreen' } }, icon('play', { size: 20 }));
      const openShot = () => {
        if (x.j.hevc && api.hevc?.() === false) { toast('4K comes as H.265: download it to play on this browser.', 'bad'); return; }
        const readyRows = rows.map((r, idx) => ({ r, idx })).filter((y) => y.r.state === 'done');
        const start = Math.max(0, readyRows.findIndex((y) => y.idx === i));
        openTheater(readyRows.map((y) => ({
          title: `${y.idx + 1}. ${api.titleOf(y.r.n)}`,
          src: videoUrl(y.r.j.id),
          poster: y.r.j.poster ? posterUrl(y.r.j.id) : null,
          ratio: y.r.j.ratio || y.r.n.ratio,
          meta: `${resLabel(y.r.j.res)} · ${clock(y.r.j.seconds)}`,
          job: y.r.j,
        })), start, { onDownload: (it) => it.job && api.download?.(it.job) });
      };
      play.addEventListener('click', openShot);
      pic.addEventListener('click', (e) => { if (e.target !== play) openShot(); });
      add(pic, img, play);
    } else if (x.state === 'making') {
      const bar = h('i');
      bar.style.width = `${Math.max(6, x.j.status === 'saving' ? 96 : x.j.progress || 8)}%`;
      add(pic, h('span', { class: 'cvs-shot-rec', text: 'REC' }), h('span', { class: 'cvs-shot-bar' }, bar));
    } else add(pic, icon(x.state === 'failed' || x.state === 'blocked' ? 'alert' : 'clock', { size: 20 }));
    const link = continuityOf(doc, rows, i);
    const what = {
      done: 'Made',
      loading: 'Checking…',
      making: x.j?.status === 'queued' ? 'In line' : x.j?.status === 'saving' ? 'Saving' : `Rendering${x.j?.progress ? ` ${x.j.progress}%` : ''}`,
      waiting: link?.kind === 'cut' ? 'Waiting for Shot 1' : 'Starts soon',
      new: 'Not started',
      blocked: x.blocked || 'Couldn’t start',
      failed: x.j ? `${failText(x.j.error)} ${creditsText(x.j.cost)} returned.` : 'Not made',
    }[x.state];
    const li = h('li', { class: 'cvs-shot', dataset: { state: x.state } }, pic,
      h('div', { class: 'cvs-shot-meta' }, h('strong', {}, h('span', { class: 'vs-num cvs-shot-n', text: `${i + 1}` }), h('span', { text: api.titleOf(x.n) })),
        link ? h('span', { class: 'cvs-shot-tag', dataset: { kind: link.kind }, text: link.text }) : null,
        h('small', { text: what })));
    if (x.state === 'failed' || x.state === 'blocked') {
      const cost = (api.planShot?.(x.n.id) || api.shot(x.n.id))?.price?.credits || 0;
      const again = btn('Try again', { kind: 'secondary', size: 'sm', icon: 'refresh', cls: 'cvs-again' });
      if (cost) add(again, h('small', { text: creditsText(cost) }));
      // re-queue this shot plus any unmade shots after it so chained/anchored films continue cleanly
      again.addEventListener('click', () => {
        const tail = rows.slice(i).filter((y) => !['done', 'making', 'loading'].includes(y.state)).map((y) => y.n.id);
        api.queueShots(tail.length ? tail : [x.n.id]);
      });
      add(li, again);
    }
    return li;
  }
  async function joinFilm(rows) {
    if (joining) return;
    const ids = rows.map((x) => x.j.id);
    const key = filmKey(ids);
    joining = { p: 2, words: 'Putting your film together…' };
    filmKeyShown = '';
    update();
    const r = await joinShots(ctx, ids, (p, words) => { if (joining) { joining.p = p; joining.words = words === 'Reading your shots…' ? 'Putting your film together…' : words; filmKeyShown = ''; update(); } });
    if (!r.ok) { joining = { p: 0, error: errorText(r.data) }; api.setFilm({ auto: false }); filmKeyShown = ''; update(); return; }
    looked.set(r.id, { id: r.id, status: 'done', ...r.join });
    joining = null;
    api.setFilm({ join: r.id, key, auto: false });
    filmKeyShown = '';
    update();
    toast('Your film is ready', 'good');
    if (document.hidden) document.title = '✓ Your film is ready · AGI Studio';
  }

  // ---------- which stage shows ----------
  let release = null;
  function update() {
    const doc = api.doc();
    const rows = rowsNow();
    const showForm = !rows.length;
    const showDraft = !showForm && doc.film?.draft === true && !doc.film?.auto && rows.every((x) => x.state === 'new');
    form.hidden = !showForm;
    draftEl.hidden = !showDraft;
    filmEl.hidden = showForm || showDraft;
    // (shots still to start or being made: the page keeps asking how they're going in the background too)
    const busyNow = rows.some((x) => x.state === 'waiting' || x.state === 'making');
    if (busyNow && !release) release = ctx.keepAwake?.() || null;
    if (!busyNow && release) { release(); release = null; }
    if (showForm) { buildForm(); document.title = 'Drama Studio · AGI Studio'; return; }
    if (showDraft) { drawDraft(rows); return; }
    drawFilm(rows);
  }
  return {
    update,
    paste(files) { if (!form.hidden) handleDroppedFiles(files); },
    destroy() { release?.(); for (const x of F.files) if (x.preview) URL.revokeObjectURL(x.preview); },
  };
}

// A new board for a new film, opened in Simple / Drama Studio mode
export async function newFilm(ctx, button) {
  if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
  const { newBoardId, blankDoc } = await import('./doc.js');
  const id = newBoardId();
  await busy(button, 'Opening…', async () => {
    const r = await ctx.act('vid-board-save', { board: id, title: 'Untitled board', doc: blankDoc(), version: null });
    if (!r.ok) { toast(errorText(r.data), 'bad'); return; }
    ctx.nav(ctx.href(`/canvas/${id}?mode=simple`));
  });
}
