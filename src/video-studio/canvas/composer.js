// AGI Film Studio (2026-12-03): 1:1 Drama Studio landing composer styled in AGI Studio's Graded palette.
// Tabs: Upload script · AI scriptwriter (Best paired with AI / MCP) · Remake · Creative canvas (Node Canvas).
// Toolbar: + · @ · Skills (12) · Style (29) · Genre (6-tab searchable Story Elements matrix) · Aspect ratio · Settings · ↑.
// Prompt-first rule: clicking a Skill or Story Element never overwrites your fresh idea — it enriches directing guidance.
import { h, add, put, icon, btn, busy, toast } from '../ui.js';
import { errorText, creditsText, usd, clock, num } from '../words.js';
import { kindOf } from '../uploads.js';
import { RATIOS, RES, MODELS, MODEL_GROUPS, modelsIn, modelSpan } from '../catalog.js';
import { BOARD } from './doc.js';
import { planDefaults, fitPlan, planPrice, chipRow, stepper, IDEA } from './plan.js';
import { KINDS, kindOf as filmKindOf, SKILLS, skillOf, rollIdea, FLOW, LENGTHS, STORY_ELEMENTS, FEATURE_CARDS } from './ideas.js';
import { openStyleModal, styleLabelOf } from './styles-modal.js';

const QUALITY = [{ v: '720p', note: 'Cheapest' }, { v: '1080p', note: 'Full HD' }, { v: '4k', note: 'Sharpest' }];
const CAP = { image: BOARD.PICS, video: BOARD.CHAR_VIDEOS, audio: BOARD.CHAR_SOUNDS };
const SCRIPT_FILE = /\.(txt|md|fountain|srt)$/i;

export function mountComposer(ctx, host, { uploadOne, ready, onCanvas, onSubmit, initial = null } = {}) {
  const F = { ...planDefaults(), model: 'seedance', detail: 'detailed', length: 20, files: [], tags: [], rolled: '', autoRun: false, ...(initial || {}) };
  const lengthOf = () => LENGTHS.find((x) => x.id === F.length) || LENGTHS[1];
  const maxChars = () => (F.source === 'script' ? IDEA.SCRIPT_MAX : IDEA.MAX);
  let openTray = null;                           // null | 'skills' | 'genre' | 'ratio' | 'settings'
  let elemTab = STORY_ELEMENTS[0].id;
  let elemQuery = '';
  let ghostIdea = rollIdea('drama').idea;

  const tabsEl = h('div', { class: 'cvs-tabs', attrs: { role: 'tablist', 'aria-label': 'How to start' } });
  const mcpBar = h('div', { class: 'cvs-mcp-callout' },
    h('span', { class: 'cvs-mcp-ic' }, icon('plug', { size: 15 })),
    h('div', { class: 'cvs-mcp-copy' },
      h('strong', { text: 'Best paired with your own AI via MCP' }),
      h('span', { text: 'Connect Claude, ChatGPT, Cursor, or Antigravity to write tighter scripts, rename cast globally, and live-edit storyboards — or prompt fresh ideas below.' })),
    h('a', { href: ctx.href('/mcp'), class: 'vs-btn vs-btn-secondary vs-btn-sm cvs-mcp-btn', dataset: { vsLink: '' } },
      h('span', { text: 'Connect MCP' }), icon('external', { size: 13 })));

  const skillGuideEl = h('div', { class: 'cvs-skill-guide', hidden: true });
  const tagsRowEl = h('div', { class: 'cvs-elem-chosen', hidden: true });
  const filesEl = h('div', { class: 'cvs-files' });
  const nameIn = h('input', { class: 'vs-input cvs-name', attrs: { type: 'text', maxlength: String(BOARD.NAME), placeholder: 'Lead character name (optional)', 'aria-label': 'Lead character name' } });
  nameIn.addEventListener('input', () => { F.name = nameIn.value.replace(/[^\p{L}\p{N} '-]/gu, '').slice(0, BOARD.NAME); });
  const castBar = h('div', { class: 'cvs-cast-bar', hidden: true }, filesEl, nameIn);

  const idea = h('textarea', { class: 'cvs-story-in', attrs: { rows: '5', maxlength: String(IDEA.SCRIPT_MAX), 'aria-label': 'Your story, script or remake direction' } });
  if (F.idea) idea.value = F.idea;
  const ghostBtn = h('button', { type: 'button', class: 'cvs-ghost' });
  const ghostText = h('span', { class: 'cvs-ghost-text' });
  const ghostKey = h('kbd', { class: 'cvs-kbd', text: 'Tab →|' });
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
  const skillsEl = h('div', { class: 'cvs-skills', attrs: { 'aria-label': 'Recommended director skills' } });
  const featuresEl = h('section', { class: 'cvs-features', attrs: { 'aria-label': 'Popular features' } });
  const countEl = h('span', { class: 'cvs-count vs-num' });
  const price = h('p', { class: 'cvs-price', attrs: { role: 'status' } });
  const msg = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const go = h('button', { type: 'button', class: 'vs-btn vs-btn-primary cvs-submit-circle', attrs: { 'aria-label': 'Create film', title: 'Create film (Ctrl+Enter)' } }, icon('arrowup', { size: 18 }));

  const picker = h('input', { type: 'file', hidden: true, attrs: { multiple: '', accept: '.txt,.md,.fountain,text/plain,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,audio/*,.mp3,.wav,.m4a,.ogg' } });
  picker.addEventListener('change', () => { handleDroppedFiles([...(picker.files || [])]); picker.value = ''; });
  const dropTitle = h('strong', { text: 'Upload scripts, images, or videos' });
  const dropSub = h('span', { text: 'Format requirements · photos, clips, voice or .txt' });
  const dropZone = h('button', { type: 'button', class: 'cvs-drop-sq' },
    h('span', { class: 'cvs-drop-plus' }, icon('plus', { size: 20 })), dropTitle, dropSub);
  dropZone.addEventListener('click', () => picker.click());
  for (const [type, fn] of [['dragover', (e) => { e.preventDefault(); dropZone.dataset.over = '1'; }], ['dragleave', () => { delete dropZone.dataset.over; }],
    ['drop', (e) => { e.preventDefault(); delete dropZone.dataset.over; handleDroppedFiles([...(e.dataTransfer?.files || [])]); }]]) dropZone.addEventListener(type, fn);

  function drawChosenTags() {
    tagsRowEl.hidden = !F.tags.length;
    if (!F.tags.length) { put(tagsRowEl); return; }
    put(tagsRowEl,
      h('span', { class: 'cvs-elem-lbl', text: 'Story elements:' }),
      ...F.tags.map((t) => h('button', {
        type: 'button', class: 'cvs-elem-chip',
        on: { click: () => { F.tags = F.tags.filter((x) => x !== t); drawChosenTags(); drawToolbar(); drawTray(); } },
      }, h('span', { text: t }), icon('close', { size: 11 }))));
  }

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
    ghostText.textContent = ghostIdea;
    countEl.textContent = `${num([...idea.value].length)}/${num(maxChars())}`;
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
      mk('pro', 'Creative canvas', 'external', 'Pro', () => onCanvas?.()));
    dropTitle.textContent = F.source === 'script'
      ? 'Upload script or cast'
      : F.source === 'remake'
        ? 'Upload videos or frames'
        : 'Upload scripts, images, or videos';
    dropSub.textContent = F.source === 'script'
      ? 'Drop a .txt script, or add reference photos'
      : F.source === 'remake'
        ? 'Add reference clip/images to restyle across clips'
        : 'Format requirements · photos, clips, voice or .txt';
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
    const upIcon = h('button', { type: 'button', class: 'cvs-tb-ic', attrs: { 'aria-label': 'Upload scripts, images, or videos', title: 'Upload scripts, images, or videos' }, on: { click: () => picker.click() } }, icon('plus', { size: 15 }));
    const atIcon = h('button', {
      type: 'button', class: 'cvs-tb-ic',
      attrs: { 'aria-label': 'Mention character (@)', title: 'Insert @lead character mention' },
      on: {
        click: () => {
          const nm = F.name || 'Lead';
          idea.value = `${idea.value}${idea.value && !idea.value.endsWith(' ') ? ' ' : ''}@${nm} `;
          F.idea = idea.value;
          drawStoryState();
          idea.focus();
        },
      },
    }, icon('at', { size: 15 }));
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
    const genreLabel = F.tags.length ? `Genre (${F.tags.length})` : kd ? kd.name : 'Genre';
    const dice = h('button', { type: 'button', class: 'cvs-pill cvs-pill-dice', attrs: { title: 'Insert a random high-stakes drama spark', 'aria-label': 'Spark an idea' } },
      icon('dice', { size: 15 }), h('span', { text: 'Spark' }));
    dice.addEventListener('click', rollNow);
    const left = h('div', { class: 'cvs-tb-left' },
      upIcon, atIcon, h('span', { class: 'cvs-tb-sep', attrs: { 'aria-hidden': 'true' } }),
      pill('skills', 'wand', sk ? sk.name : 'Skills', Boolean(sk)),
      styleBtn,
      pill('genre', 'film', genreLabel, Boolean(kd || F.tags.length)),
      pill('ratio', 'frame', F.ratio, F.ratio !== '16:9'),
      pill('settings', 'strip', `${MODELS[F.model]?.short || 'Seedance 2.5'} · ${F.shots} clips · ${RES[F.res].label}`, true),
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
      const clearRow = h('div', { class: 'cvs-skill-pop-head' },
        h('span', { class: 'vs-label', text: 'Director Skills (12)' }),
        F.skill ? btn('Clear skill', { kind: 'quiet', size: 'sm', on: { click: () => { F.skill = null; openTray = null; drawSkillGuide(); drawToolbar(); drawTray(); drawSkills(); drawStoryState(); } } }) : null);
      put(trayEl, clearRow, h('div', { class: 'cvs-skill-pop cvs-skill-pop-1col', attrs: { role: 'menu', 'aria-label': 'Director skills' } }, SKILLS.map((sk) => {
        const on = F.skill === sk.id;
        const item = h('button', {
          type: 'button',
          class: 'cvs-skill-item',
          dataset: { active: on ? '1' : '0' },
          attrs: { role: 'menuitemradio', 'aria-checked': String(on) },
        },
          h('span', { class: 'cvs-skill-item-ic' }, icon('wand', { size: 15 })),
          h('span', { class: 'cvs-skill-item-body' },
            h('strong', { text: sk.name }),
            h('small', { text: sk.desc })));
        item.addEventListener('click', () => applySkill(sk, { toggle: true }));
        return item;
      })));
    } else if (openTray === 'genre') {
      // 1:1 6-tab searchable Story Elements picker (step_16_shot_2.png) + Base Genre mood chips
      const searchIn = h('input', { class: 'vs-input cvs-elem-search', attrs: { type: 'search', placeholder: 'Search story elements…', 'aria-label': 'Search story elements' } });
      searchIn.value = elemQuery;
      searchIn.addEventListener('input', () => { elemQuery = searchIn.value.trim().toLowerCase(); drawElemGrid(); });

      const tabs = h('div', { class: 'cvs-elem-tabs', attrs: { role: 'tablist' } }, STORY_ELEMENTS.map((cat) => h('button', {
        type: 'button', class: 'cvs-elem-tab', text: cat.label,
        attrs: { role: 'tab', 'aria-selected': String(elemTab === cat.id) },
        on: { click: () => { elemTab = cat.id; drawTray(); } },
      })));

      const grid = h('div', { class: 'cvs-elem-grid' });
      const drawElemGrid = () => {
        const items = elemQuery
          ? STORY_ELEMENTS.flatMap((c) => c.items).filter((x) => x.toLowerCase().includes(elemQuery))
          : (STORY_ELEMENTS.find((c) => c.id === elemTab)?.items || []);
        put(grid, items.map((label) => {
          const on = F.tags.includes(label);
          return h('button', {
            type: 'button', class: 'cvs-elem-btn', text: label,
            attrs: { 'aria-pressed': String(on) },
            on: {
              click: () => {
                if (on) F.tags = F.tags.filter((x) => x !== label);
                else if (F.tags.length < 8) F.tags = [...F.tags, label];
                else toast('Pick up to 8 story elements.', 'info');
                drawChosenTags();
                drawToolbar();
                drawElemGrid();
              },
            },
          });
        }));
      };
      drawElemGrid();

      put(trayEl,
        h('div', { class: 'cvs-elem-box' },
          h('div', { class: 'cvf-style-search' }, icon('search', { size: 15 }), searchIn),
          tabs,
          grid),
        chipRow('Base genre tone',
          [{ v: null, label: 'Auto' }, ...KINDS.map((k) => ({ v: k.id, label: k.name }))],
          F.kind, (v) => {
            F.kind = v;
            if (v) ghostIdea = rollIdea(v, F.idea).idea;
            drawStoryState();
            drawToolbar();
            drawTray();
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
          chipRow('Quick length', LENGTHS.map((x) => ({ v: x.id, label: x.label, note: `${x.shots} clips` })), F.customShots ? null : F.length, (v) => { F.customShots = false; F.length = v; drawToolbar(); drawTray(); drawGo(); }),
          stepper('Clips', F.shots, 1, 12, (v) => { F.customShots = true; F.shots = v; drawToolbar(); drawTray(); drawGo(); }, { hint: '1 to 12 clips' }),
          stepper('Seconds each', F.seconds, span.min, Math.min(15, span.max), (v) => { F.customShots = true; F.seconds = v; drawToolbar(); drawTray(); drawGo(); }, { hint: `${span.min}–${Math.min(15, span.max)} s` }),
          chipRow('Quality', QUALITY.filter((q) => span.res.includes(q.v)).map((q) => ({ v: q.v, label: RES[q.v].label, note: q.note })), F.res, (v) => { F.res = v; drawToolbar(); drawTray(); drawGo(); }),
          chipRow('Continuity flow', Object.entries(FLOW).map(([k, f]) => ({ v: k, label: f.name, note: f.hint })), F.flow, (v) => { F.flow = v; drawToolbar(); drawTray(); drawGo(); }),
          h('label', { class: 'vs-field cv-plan-model' }, h('span', { class: 'vs-label', text: 'Video model' }), modelSel)),
        h('div', { class: 'cvs-toggles' },
          h('label', { class: 'vs-toggle' }, dialBox, h('span', {}, 'Spoken dialogue & sound design', h('small', { text: 'Short natural spoken lines when dramatic, plus SFX and score.' }))),
          h('label', { class: 'vs-toggle' }, autoBox, h('span', {}, 'Auto-render straight to film', h('small', { text: 'Skip the free Script & Assets review and render immediately.' })))));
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

  function drawFeatures() {
    put(featuresEl,
      h('h2', { class: 'cvs-feat-head', text: 'Popular features' }),
      h('div', { class: 'cvs-feat-grid' }, FEATURE_CARDS.map((c) => h('button', {
        type: 'button', class: 'cvs-feat-card',
        on: {
          click: () => {
            if (c.action === 'mcp') { ctx.nav(ctx.href('/mcp')); return; }
            if (c.action === 'remake') { F.source = 'remake'; drawTabs(); drawStoryState(); idea.focus(); return; }
            if (c.action === 'skills') { openTray = 'skills'; drawToolbar(); drawTray(); return; }
            if (c.action === 'settings') { openTray = 'settings'; drawToolbar(); drawTray(); return; }
            idea.focus();
          },
        },
      },
        h('span', { class: 'cvs-feat-ic' }, icon(c.icon, { size: 18 })),
        h('span', { class: 'cvs-feat-copy' }, h('strong', { text: c.title }), h('small', { text: c.sub }))))));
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
    go.disabled = up || !p;
    put(price, !p
      ? h('span', { text: 'This length can’t be made at this quality — open settings to pick another.' })
      : F.autoRun
        ? h('span', { text: `${usd(p.credits)} in all, at cost, charged as each shot starts · ${F.shots} clips × ${F.seconds}\u00a0s (${RES[F.res].label}).` })
        : h('span', { text: `Free Script, Drama Agent, Cast sheet & Smart Preview first · Rendering costs ${usd(p.credits)} (${creditsText(p.credits)}) total, charged only when you render.` }));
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

  go.addEventListener('click', () => busy(go, '', async () => {
    msg.hidden = true;
    const say = (t) => { msg.hidden = false; msg.dataset.kind = 'bad'; msg.textContent = t; };
    const rawText = idea.value.trim();
    if ([...rawText].length < IDEA.MIN) { say(errorText({ error: 'plan_short' })); idea.focus(); return; }
    const p = priceNow();
    if (!p) return;
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
    if (F.autoRun) {
      if (!ctx.me) await ctx.refreshMe();
      if (ctx.credits < p.credits) { await ctx.buyCredits({ need: p.credits }); if (ctx.credits < p.credits) return; }
    }
    const tagLine = F.tags.length ? `\nStory elements: ${F.tags.join(', ')}.` : '';
    const combined = [...`${rawText}${tagLine}`].slice(0, maxChars()).join('');
    const okFiles = F.files.filter((x) => x.state === 'ok');
    const S = { ...F, idea: combined, character: true };
    await onSubmit({ S, okFiles, say, price: p });
  }));

  const composer = h('section', { class: 'cvs-composer', attrs: { 'aria-label': 'Film Studio composer' } },
    tabsEl,
    mcpBar,
    skillGuideEl,
    h('div', { class: 'cvs-comp-body' },
      dropZone,
      h('div', { class: 'cvs-story-wrap' }, idea, ghostBtn)),
    tagsRowEl,
    castBar,
    toolbarEl,
    trayEl);

  put(host,
    h('header', { class: 'cvs-hero' },
      h('span', { class: 'cvf-kicker' }, icon('film2', { size: 14 }), 'AGI Film Studio'),
      h('h1', { class: 'cvs-hero-title', attrs: { tabindex: '-1' } }, 'Create ', h('em', { text: 'better stories' }), ' your way')),
    composer,
    skillsEl,
    price,
    msg,
    featuresEl,
    picker);

  drawTabs();
  drawSkillGuide();
  drawChosenTags();
  drawFiles();
  drawStoryState();
  drawToolbar();
  drawTray();
  drawSkills();
  drawFeatures();
  drawGo();

  return {
    paste: handleDroppedFiles,
    destroy() { for (const x of F.files) if (x.preview) URL.revokeObjectURL(x.preview); },
  };
}
