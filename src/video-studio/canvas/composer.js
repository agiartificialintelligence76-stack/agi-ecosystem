// AGI Film Studio (2026-12-03): prompt-first hero composer shared by the Film Studio landing page (/studio/film) and blank
// projects. Tabs: Upload Script · AI Scriptwriter (Best paired with AI / MCP) · Remake · Node Canvas. Upload-only media
// dropbox (images, reference clips, voice audio, or .txt/.md scripts — never AI image generation).
// Prompt-first rule: clicking a Skill or Genre configures directing rules and offers a subtle optional example — never
// forcibly stuffing canned preset text over your fresh idea.
import { h, add, put, icon, btn, busy, toast } from '../ui.js';
import { errorText, creditsText, usd, clock, num } from '../words.js';
import { kindOf } from '../uploads.js';
import { RATIOS, RES, MODELS, MODEL_GROUPS, modelsIn, modelSpan } from '../catalog.js';
import { BOARD } from './doc.js';
import { planDefaults, fitPlan, planPrice, chipRow, stepper, IDEA } from './plan.js';
import { KINDS, kindOf as filmKindOf, SKILLS, skillOf, rollIdea, FLOW, LENGTHS } from './ideas.js';
import { openStyleModal, styleLabelOf } from './styles-modal.js';

const QUALITY = [{ v: '720p', note: 'Cheapest' }, { v: '1080p', note: 'Full HD' }, { v: '4k', note: 'Sharpest' }];
const CAP = { image: BOARD.PICS, video: BOARD.CHAR_VIDEOS, audio: BOARD.CHAR_SOUNDS };
const SCRIPT_FILE = /\.(txt|md|fountain|srt)$/i;

// Mounts the Film Studio composer inside `host`.
export function mountComposer(ctx, host, { uploadOne, ready, onCanvas, onSubmit, initial = null } = {}) {
  const F = { ...planDefaults(), model: 'seedance', detail: 'detailed', length: 20, files: [], rolled: '', autoRun: false, ...(initial || {}) };
  const lengthOf = () => LENGTHS.find((x) => x.id === F.length) || LENGTHS[1];
  const maxChars = () => (F.source === 'script' ? IDEA.SCRIPT_MAX : IDEA.MAX);
  let openTray = null;                           // null | 'skills' | 'genre' | 'ratio' | 'settings'
  let ghostIdea = rollIdea('drama').idea;

  const tabsEl = h('div', { class: 'cvs-tabs', attrs: { role: 'tablist', 'aria-label': 'How to start' } });
  const mcpBar = h('div', { class: 'cvs-mcp-callout' },
    h('span', { class: 'cvs-mcp-ic' }, icon('plug', { size: 15 })),
    h('div', { class: 'cvs-mcp-copy' },
      h('strong', { text: 'Best paired with your own AI via MCP' }),
      h('span', { text: 'Connect Claude, ChatGPT, Cursor, or Antigravity to write tighter scripts, rename cast, and edit storyboards live — or write fresh ideas directly below.' })),
    h('a', { href: ctx.href('/mcp'), class: 'vs-btn vs-btn-secondary vs-btn-sm cvs-mcp-btn', dataset: { vsLink: '' } },
      h('span', { text: 'Connect MCP' }), icon('external', { size: 13 })));

  const skillGuideEl = h('div', { class: 'cvs-skill-guide', hidden: true });
  const filesEl = h('div', { class: 'cvs-files' });
  const nameIn = h('input', { class: 'vs-input cvs-name', attrs: { type: 'text', maxlength: String(BOARD.NAME), placeholder: 'Lead character name (optional)', 'aria-label': 'Lead character name' } });
  nameIn.addEventListener('input', () => { F.name = nameIn.value.replace(/[^\p{L}\p{N} '-]/gu, '').slice(0, BOARD.NAME); });
  const castBar = h('div', { class: 'cvs-cast-bar', hidden: true }, filesEl, nameIn);

  const idea = h('textarea', { class: 'cvs-story-in', attrs: { rows: '5', maxlength: String(IDEA.SCRIPT_MAX), 'aria-label': 'Your story, script or remake direction' } });
  if (F.idea) idea.value = F.idea;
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
  const go = btn('Create film', { kind: 'primary', size: 'md', icon: 'sparkle', cls: 'cvs-submit' });

  const picker = h('input', { type: 'file', hidden: true, attrs: { multiple: '', accept: '.txt,.md,.fountain,text/plain,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/*,.mp3,.wav,.m4a,.ogg' } });
  picker.addEventListener('change', () => { handleDroppedFiles([...(picker.files || [])]); picker.value = ''; });
  const dropTitle = h('strong', { text: 'Upload cast, clips, or script' });
  const dropSub = h('span', { text: 'Optional · photos, clips, voice or .txt script' });
  const dropZone = h('button', { type: 'button', class: 'cvs-drop-sq' },
    h('span', { class: 'cvs-drop-plus' }, icon('plus', { size: 20 })), dropTitle, dropSub);
  dropZone.addEventListener('click', () => picker.click());
  for (const [type, fn] of [['dragover', (e) => { e.preventDefault(); dropZone.dataset.over = '1'; }], ['dragleave', () => { delete dropZone.dataset.over; }],
    ['drop', (e) => { e.preventDefault(); delete dropZone.dataset.over; handleDroppedFiles([...(e.dataTransfer?.files || [])]); }]]) dropZone.addEventListener(type, fn);

  function drawSkillGuide() {
    const sk = skillOf(F.skill);
    skillGuideEl.hidden = !sk;
    if (!sk) { put(skillGuideEl); return; }
    const tryBtn = sk.starter
      ? btn('Use example', {
        kind: 'quiet', size: 'sm',
        on: {
          click: () => {
            idea.value = sk.starter;
            F.idea = sk.starter;
            F.rolled = sk.starter;
            drawStoryState();
            drawGo();
            idea.focus();
          },
        },
      })
      : null;
    put(skillGuideEl,
      h('span', { class: 'cvs-sg-badge' }, icon('wand', { size: 13 }), h('strong', { text: sk.name })),
      h('span', { class: 'cvs-sg-tip', text: sk.promptTip || sk.desc }),
      h('div', { class: 'cvs-sg-acts' },
        tryBtn,
        h('button', {
          type: 'button', class: 'cv-icon-btn',
          attrs: { 'aria-label': 'Clear skill', title: 'Clear skill' },
          on: { click: () => { F.skill = null; drawSkillGuide(); drawToolbar(); drawSkills(); drawStoryState(); } },
        }, icon('close', { size: 13 }))));
  }

  function drawStoryState() {
    const empty = !idea.value.trim();
    const isScript = F.source === 'script';
    const isRemake = F.source === 'remake';
    const sk = skillOf(F.skill);
    idea.setAttribute('maxlength', String(maxChars()));
    idea.setAttribute('placeholder', isScript
      ? (sk?.promptTip || 'Paste your script, novel excerpt, or scene breakdown — or drop a .txt / .md file on the left…')
      : isRemake
        ? 'Upload a reference clip or frames on the left, then state what stays locked and how to restyle or relight it…'
        : '');
    ghostBtn.hidden = !empty || isScript || isRemake;
    ghostText.textContent = `Prompt your own story idea — or press Tab for an example: “${ghostIdea}”`;
    countEl.textContent = `${num([...idea.value].length)} / ${num(maxChars())}`;
    mcpBar.hidden = isRemake;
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
      const active = F.source === id;
      const b = h('button', { type: 'button', class: 'cvs-tab', attrs: { role: 'tab', 'aria-selected': String(active) } },
        icon(ic, { size: 15 }), h('span', { text: label }), badge ? h('em', { class: 'cvs-tab-tag', text: badge }) : null);
      b.addEventListener('click', onClick);
      return b;
    };
    put(tabsEl,
      mk('script', 'Upload script', 'upload', null, () => { F.source = 'script'; drawTabs(); drawStoryState(); drawGo(); idea.focus(); }),
      mk('idea', 'AI scriptwriter', 'sparkle', 'AI + MCP', () => { F.source = 'idea'; drawTabs(); drawStoryState(); drawGo(); idea.focus(); }),
      mk('remake', 'Remake', 'repeat', null, () => { F.source = 'remake'; drawTabs(); drawStoryState(); drawGo(); idea.focus(); }),
      mk('pro', 'Node canvas', 'external', 'Pro', () => onCanvas?.()));
    dropTitle.textContent = F.source === 'script'
      ? 'Upload script or cast'
      : F.source === 'remake'
        ? 'Upload clip or frames to remake'
        : 'Upload cast, clips, or script';
    dropSub.textContent = F.source === 'script'
      ? 'Drop a .txt script, or add reference photos'
      : F.source === 'remake'
        ? 'Add reference clip/images to restyle across shots'
        : 'Optional · or upload cast, scenes & props in Step 2';
  }

  function applySkill(sk, { toggle = false } = {}) {
    if (toggle && F.skill === sk.id) {
      F.skill = null;
      drawSkillGuide();
      drawToolbar();
      drawTray();
      drawSkills();
      drawStoryState();
      return;
    }
    F.skill = sk.id;
    if (sk.style) { F.style = sk.style; F.customStyle = ''; }
    if (sk.kind) F.kind = sk.kind;
    if (sk.flow) F.flow = sk.flow;
    if (sk.ratio) F.ratio = sk.ratio;
    if (typeof sk.dialogue === 'boolean') F.dialogue = sk.dialogue;
    F.source = sk.source === 'script' ? 'script' : sk.source === 'remake' ? 'remake' : 'idea';
    // Prompt-first: update the subtle optional ghost hint ONLY — never auto-stuff canned text into the user's box
    if (sk.starter) ghostIdea = sk.starter;
    if (openTray === 'skills') openTray = null;
    drawTabs();
    drawSkillGuide();
    drawStoryState();
    drawToolbar();
    drawTray();
    drawSkills();
    drawGo();
    idea.focus();
  }

  function drawToolbar() {
    const down = ctx.down();
    if (!F.customShots) {
      const L = lengthOf();
      F.shots = L.shots;
      F.seconds = L.seconds;
    }
    fitPlan(F, { down });
    const sk = skillOf(F.skill);
    const st = styleLabelOf(F.style, F.customStyle);
    const kd = filmKindOf(F.kind);
    const pill = (id, ic, text, active) => {
      const b = h('button', { type: 'button', class: 'cvs-pill', dataset: { open: openTray === id ? '1' : '0', set: active ? '1' : '0' }, attrs: { 'aria-expanded': String(openTray === id) } },
        icon(ic, { size: 15 }), h('span', { text }));
      b.addEventListener('click', () => { openTray = openTray === id ? null : id; drawToolbar(); drawTray(); });
      return b;
    };
    const styleBtn = h('button', { type: 'button', class: 'cvs-pill', dataset: { set: st ? '1' : '0' }, attrs: { title: 'Browse 29 visual styles or create your own' } },
      st?.img ? h('img', { src: st.img, alt: '', class: 'cvs-pill-thumb' }) : icon('image', { size: 15 }),
      h('span', { text: st ? st.name : 'Style' }));
    styleBtn.addEventListener('click', () => {
      openTray = null;
      drawToolbar();
      drawTray();
      openStyleModal({
        selected: F.style,
        customStyle: F.customStyle,
        onPick: ({ style, customStyle }) => {
          F.style = style;
          F.customStyle = customStyle;
          drawToolbar();
        },
      });
    });
    const dice = h('button', { type: 'button', class: 'cvs-pill cvs-pill-dice', attrs: { title: 'Insert a random high-stakes drama spark', 'aria-label': 'Spark an idea' } },
      icon('dice', { size: 15 }), h('span', { text: 'Spark idea' }));
    dice.addEventListener('click', rollNow);
    const left = h('div', { class: 'cvs-tb-left' },
      pill('skills', 'wand', sk ? sk.name : 'Skills', Boolean(sk)),
      styleBtn,
      pill('genre', 'film', kd ? kd.name : 'Genre', Boolean(kd)),
      pill('ratio', 'frame', F.ratio, F.ratio !== '16:9'),
      pill('settings', 'strip', `${MODELS[F.model]?.short || 'Seedance 2.5'} · ${F.shots} shots × ${F.seconds}s · ${RES[F.res].label}`, true),
      dice);
    const right = h('div', { class: 'cvs-tb-right' }, countEl, go);
    put(toolbarEl, left, right);
  }

  function drawTray() {
    trayEl.hidden = !openTray;
    if (!openTray) { put(trayEl); return; }
    const down = ctx.down();
    const span = modelSpan(F.model, { down });
    if (openTray === 'skills') {
      const clearRow = F.skill
        ? h('div', { class: 'cvs-skill-pop-head' },
          h('span', { class: 'vs-label', text: 'Director Skills (12)' }),
          btn('Clear skill', { kind: 'quiet', size: 'sm', on: { click: () => { F.skill = null; openTray = null; drawSkillGuide(); drawToolbar(); drawTray(); drawSkills(); drawStoryState(); } } }))
        : h('div', { class: 'cvs-skill-pop-head' }, h('span', { class: 'vs-label', text: 'Director Skills (12)' }));
      put(trayEl, clearRow, h('div', { class: 'cvs-skill-pop', attrs: { role: 'menu', 'aria-label': 'Director skills' } }, SKILLS.map((sk) => {
        const on = F.skill === sk.id;
        const item = h('button', {
          type: 'button',
          class: 'cvs-skill-item',
          dataset: { active: on ? '1' : '0' },
          attrs: { role: 'menuitemradio', 'aria-checked': String(on) },
        },
          h('span', { class: 'cvs-skill-item-ic' }, icon('wand', { size: 16 })),
          h('span', { class: 'cvs-skill-item-body' },
            h('strong', { text: sk.name }),
            h('small', { text: sk.desc })));
        item.addEventListener('click', () => applySkill(sk, { toggle: true }));
        return item;
      })));
    } else if (openTray === 'genre') {
      put(trayEl, chipRow('Genre & story mood',
        [{ v: null, label: 'Auto', note: 'Any genre' }, ...KINDS.map((k) => ({ v: k.id, label: k.name }))],
        F.kind, (v) => {
          F.kind = v;
          // Prompt-first: refresh the subtle ghost example without overwriting the textarea
          if (v) ghostIdea = rollIdea(v, F.idea).idea;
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
      const modelSel = h('select', { class: 'vs-input', attrs: { 'aria-label': 'Video model' } }, MODEL_GROUPS.map((g) => {
        const ids = modelsIn(g.id);
        return ids.length ? h('optgroup', { attrs: { label: g.name } }, ids.map((id) => h('option', { value: id, text: MODELS[id].name }))) : null;
      }));
      modelSel.value = F.model;
      modelSel.addEventListener('change', () => { F.model = modelSel.value; drawToolbar(); drawTray(); drawGo(); });
      const dialBox = h('input', { type: 'checkbox', checked: F.dialogue !== false });
      dialBox.addEventListener('change', () => { F.dialogue = dialBox.checked; });
      const autoBox = h('input', { type: 'checkbox', checked: F.autoRun === true });
      autoBox.addEventListener('change', () => { F.autoRun = autoBox.checked; drawGo(); });
      put(trayEl,
        h('div', { class: 'cvs-opts' },
          chipRow('Quick length', LENGTHS.map((x) => ({ v: x.id, label: x.label, note: `${x.shots} shots` })), F.customShots ? null : F.length, (v) => { F.customShots = false; F.length = v; drawToolbar(); drawTray(); drawGo(); }),
          stepper('Shots', F.shots, 1, 12, (v) => { F.customShots = true; F.shots = v; drawToolbar(); drawTray(); drawGo(); }, { hint: '1 to 12 shots' }),
          stepper('Seconds each', F.seconds, span.min, Math.min(15, span.max), (v) => { F.customShots = true; F.seconds = v; drawToolbar(); drawTray(); drawGo(); }, { hint: `${span.min}–${Math.min(15, span.max)} s` }),
          chipRow('Quality', QUALITY.filter((q) => span.res.includes(q.v)).map((q) => ({ v: q.v, label: RES[q.v].label, note: q.note })), F.res, (v) => { F.res = v; drawToolbar(); drawTray(); drawGo(); }),
          chipRow('Continuity flow', Object.entries(FLOW).map(([k, f]) => ({ v: k, label: f.name, note: f.hint })), F.flow, (v) => { F.flow = v; drawToolbar(); drawTray(); drawGo(); }),
          h('label', { class: 'vs-field cv-plan-model' }, h('span', { class: 'vs-label', text: 'Video model' }), modelSel)),
        h('div', { class: 'cvs-toggles' },
          h('label', { class: 'vs-toggle' }, dialBox, h('span', {}, 'Spoken dialogue & sound design', h('small', { text: 'Short natural spoken lines when dramatic, plus SFX and score.' }))),
          h('label', { class: 'vs-toggle' }, autoBox, h('span', {}, 'Auto-render straight to film', h('small', { text: 'Skip the free Cast & Storyboard setup and render immediately.' })))));
    }
  }

  function drawSkills() {
    put(skillsEl, SKILLS.map((sk) => {
      const on = F.skill === sk.id;
      const b = h('button', { type: 'button', class: 'cvs-skill', attrs: { 'aria-pressed': String(on), title: sk.desc } },
        h('span', { text: sk.label }));
      b.addEventListener('click', () => applySkill(sk, { toggle: true }));
      return b;
    }));
  }

  const counts = () => {
    const ok = F.files.filter((x) => x.state === 'ok');
    return {
      imgs: ok.filter((x) => x.kind === 'image').length,
      vids: ok.filter((x) => x.kind === 'video').length,
      auds: ok.filter((x) => x.kind === 'audio').length,
      vidSeconds: ok.filter((x) => x.kind === 'video').reduce((t, x) => t + Math.ceil(x.seconds || 0), 0),
    };
  };
  function priceNow() { return planPrice(F, { ...counts(), down: ctx.down() }); }
  function drawGo() {
    const p = priceNow();
    const up = F.files.some((x) => x.state === 'up');
    const label = up ? 'Uploading…'
      : !p ? 'Create film'
        : F.autoRun ? `Make film · ${creditsText(p.credits)}` : 'Create film';
    put(go, icon('sparkle', { size: 16 }), h('span', { text: label }));
    go.disabled = up || !p;
    put(price, !p
      ? h('span', { text: 'This length can’t be made at this quality — open settings to pick another.' })
      : F.autoRun
        ? h('span', { text: `${usd(p.credits)} in all, at cost, charged as each shot starts · ${F.shots} shots × ${F.seconds}\u00a0s (${RES[F.res].label}).` })
        : h('span', { text: `Free AI Director script, cast sheet & Smart Preview first · Rendering costs ${usd(p.credits)} (${creditsText(p.credits)}) total, charged only when you render.` }));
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
    if (!want.length || !(await ready())) return;
    let over = 0;
    for (const f of want) {
      const k = kindOf(f);
      if (F.files.filter((x) => x.kind === k && x.state !== 'bad').length >= CAP[k]) { over++; continue; }
      const x = { key: Math.random(), file: f, kind: k, state: 'up', preview: k === 'audio' ? null : URL.createObjectURL(f), id: null, seconds: null, note: '' };
      F.files.push(x);
      uploadOne(f).then((r) => {
        if (!F.files.includes(x)) return;
        if (r.ok) { x.state = 'ok'; x.id = r.id; x.seconds = r.seconds ?? null; }
        else { x.state = 'bad'; x.note = errorText(r.data, { kind: k }); toast(x.note, 'bad', { ms: 8000 }); }
        drawFiles();
        drawGo();
      });
    }
    if (over) toast(`Up to ${CAP.image} pictures, ${CAP.video} videos and ${CAP.audio} sounds.`, 'bad');
    drawFiles();
    drawGo();
  }

  go.addEventListener('click', () => busy(go, F.autoRun ? 'Directing…' : 'Writing script & storyboard…', async () => {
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
    const okFiles = F.files.filter((x) => x.state === 'ok');
    const S = { ...F, idea: text, character: true };
    await onSubmit({ S, okFiles, say, price: p });
  }));

  const composer = h('section', { class: 'cvs-composer', attrs: { 'aria-label': 'Film Studio composer' } },
    tabsEl,
    mcpBar,
    skillGuideEl,
    h('div', { class: 'cvs-comp-body' },
      dropZone,
      h('div', { class: 'cvs-story-wrap' }, idea, ghostBtn)),
    castBar,
    toolbarEl,
    trayEl);

  put(host,
    h('header', { class: 'cvs-hero' },
      h('span', { class: 'cvf-kicker' }, icon('film2', { size: 14 }), 'AGI Film Studio'),
      h('h1', { class: 'cvs-hero-title', attrs: { tabindex: '-1' } }, 'Direct ', h('em', { text: 'original stories' }), ' with AI'),
      h('p', { class: 'vs-lead cvs-hero-sub', text: 'Prompt a fresh idea or paste your script. Built-in AI Director writes your script, renames cast globally, previews pacing with Smart Preview, and exports one MP4 — best paired with your own AI via MCP.' })),
    composer,
    skillsEl,
    price,
    msg,
    picker);

  drawTabs();
  drawSkillGuide();
  drawFiles();
  drawStoryState();
  drawToolbar();
  drawTray();
  drawSkills();
  drawGo();

  return {
    paste: handleDroppedFiles,
    destroy() { for (const x of F.files) if (x.preview) URL.revokeObjectURL(x.preview); },
  };
}
