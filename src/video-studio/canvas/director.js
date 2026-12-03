// AGI Film Studio (2026-12-03): 1:1 Right-hand collapsible Drama Agent sidebar ("Chat with the Drama Agent").
// Supports live script edits, global character renaming, all 12 / Skills, @ asset/clip mentions, quoted clips from the
// 4-pane Clip Editor, Project Memory injection, collapsible "Processed in Xs" step trace, Script Edit History versioning,
// Copy & 1-click Undo, and collapses cleanly into the floating bottom-right "Chat with AI" pill.
// Strictly DOM-built via ui.js (never innerHTML or inline style="..." attributes).
import { h, add, put, icon, toast, copyText } from '../ui.js';
import { errorText } from '../words.js';
import { SKILLS, skillOf } from './ideas.js';
import { applyDirectorActions, recordHistoryVersion } from './actions.js';
import { takeOf } from './doc.js';

const EMPTY_PILLS = [
  { id: 'creative-script', label: 'Creative Script Generation', prompt: 'Sharpen the entire script into a high-retention drama with a stronger 0–2 second hook and twist ending.' },
  { id: 'script-doctor', label: '/ Script Doctor', prompt: 'Run Script Doctor across my script, outline, and clips to tighten stakes, pacing, and dialogue subtext.' },
  { id: 'shot-analysis', label: '/ Shot-by-Shot Analysis', prompt: 'Run Shot-by-Shot Analysis across every clip to lock shot-size progression, eyelines, and cut continuity.' },
  { id: 'novel-breakdown', label: '/ Novel Breakdown', prompt: 'Break down the story into locked cast bios, recurring locations, props, and visual beats.' },
  { id: 'cinematography-enhancer', label: 'Cinematography Enhancer', prompt: 'Upgrade camera choreography, lens depth, and sculpted lighting across every clip.' },
  { id: 'clip-scoring', label: '/ Clip Scoring', prompt: 'Score every clip 1–10 with sharp craft critiques and upgrade any clip below 8.' },
];

export function mountDirector(api, host, { onApplied, onClose = null, onOpenMemory = null } = {}) {
  const { ctx } = api;
  let activeSkill = null;
  let quotedClip = null;                         // { index, title }
  let openPop = null;                            // null | 'skills' | 'refs'
  let sending = false;
  let renderedSig = '';

  const panel = h('aside', { class: 'cvf-director', attrs: { 'aria-label': 'Drama Agent chat' } });

  // Top Header (1:1 right rail header: thread title + New chat + Memory + Collapse)
  const titleLabel = h('span', { class: 'cvf-dir-proj-name' });
  const newChatBtn = h('button', {
    type: 'button', class: 'cv-icon-btn',
    attrs: { 'aria-label': 'New chat', title: 'Start a fresh chat thread (keeps your film & memory)' },
    on: {
      click: () => {
        if (!(api.doc().film?.chat || []).length) return;
        api.setFilm({ chat: [] });
        quotedClip = null;
        activeSkill = null;
        renderedSig = '';
        update();
        toast('Started a fresh Drama Agent thread', 'info');
      },
    },
  }, icon('plus', { size: 15 }));
  const memBtn = onOpenMemory
    ? h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Project memory', title: 'Project memory' }, on: { click: onOpenMemory } }, icon('brain', { size: 15 }))
    : null;
  const closeBtn = onClose
    ? h('button', { type: 'button', class: 'cv-icon-btn cvf-dir-close', attrs: { 'aria-label': 'Collapse Drama Agent', title: 'Collapse sidebar' }, on: { click: onClose } }, icon('sidebar', { size: 15 }))
    : null;

  const mcpLink = h('a', {
    href: ctx.href('/mcp'),
    class: 'cvf-dir-mcp',
    dataset: { vsLink: '' },
    attrs: { title: 'Pair Film Studio with Claude, ChatGPT, Cursor or Antigravity via MCP' },
  }, icon('plug', { size: 12 }), h('span', { text: 'Best paired with AI · Connect MCP' }), icon('external', { size: 11 }));

  const header = h('header', { class: 'cvf-dir-head' },
    h('div', { class: 'cvf-dir-title-row' },
      h('span', { class: 'cvf-dir-brand' }, titleLabel),
      h('div', { class: 'cvf-dir-head-acts' }, newChatBtn, memBtn, closeBtn)),
    mcpLink);

  const thread = h('div', { class: 'cvf-dir-thread', attrs: { role: 'log', 'aria-live': 'polite' } });
  const popEl = h('div', { class: 'cvf-dir-skills-pop', hidden: true });
  const contextBar = h('div', { class: 'cvf-dir-ctx-bar', hidden: true });

  const input = h('textarea', {
    class: 'cvf-dir-input',
    attrs: {
      rows: '2',
      maxlength: '2000',
      placeholder: 'Enter an idea or script, or upload a reference. Use / for skills and @ to add references, and create with the Drama Agent.',
      'aria-label': 'Message Drama Agent',
    },
  });
  const addRefFileBtn = h('button', {
    type: 'button', class: 'cvf-dir-icon-tool',
    attrs: { 'aria-label': 'Upload reference to lead character', title: 'Upload photo, clip, or voice to first asset' },
    on: {
      click: () => {
        const firstAsset = api.doc().nodes.find((n) => n.type === 'character');
        if (firstAsset) api.addCharacterFiles(firstAsset.id);
        else toast('Open Production assets to add a character first.', 'info');
      },
    },
  }, icon('plus', { size: 15 }));
  const skillBtn = h('button', { type: 'button', class: 'cvf-dir-tool', attrs: { title: 'Director Skills (12)' } },
    icon('wand', { size: 14 }), h('span', { text: 'Skills' }));
  const atBtn = h('button', { type: 'button', class: 'cvf-dir-icon-tool', attrs: { 'aria-label': 'Mention asset or clip (@)', title: 'Insert @ character, location, prop, or clip' } },
    icon('at', { size: 15 }));
  const sendBtn = h('button', {
    type: 'button', class: 'cvf-dir-send-circle',
    attrs: { 'aria-label': 'Send message', title: 'Send (Enter)' },
  }, icon('arrowup', { size: 16 }));

  const composer = h('div', { class: 'cvf-dir-composer' },
    popEl,
    contextBar,
    input,
    h('div', { class: 'cvf-dir-foot' },
      h('div', { class: 'cvf-dir-foot-l' }, addRefFileBtn, skillBtn, atBtn),
      sendBtn));

  add(panel, header, thread, composer);
  put(host, panel);

  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = `${Math.min(150, Math.max(52, input.scrollHeight))}px`;
  }
  input.addEventListener('input', () => {
    autoGrow();
    if (input.value === '/') { openPop = 'skills'; drawControls(); }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openPop) { openPop = null; drawControls(); return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
  });

  function orderedShots(doc) {
    const tl = doc.timeline.map((t) => api.byId(t.node)).filter((n) => n?.type === 'video');
    return tl.length ? tl : doc.nodes.filter((n) => n.type === 'video');
  }

  function buildProjectSnapshot() {
    const doc = api.doc();
    const f = doc.film || {};
    const assets = doc.nodes.filter((n) => n.type === 'character').map((a) => ({
      name: a.name || '',
      role: a.role === 'scene' || a.role === 'prop' ? a.role : 'character',
      desc: (a.desc || '').slice(0, 220),
      hasUploads: Array.isArray(a.ups) && a.ups.length > 0,
    }));
    const shots = orderedShots(doc).map((n, i) => {
      const tid = takeOf(n);
      const j = tid ? api.job(tid) : null;
      return {
        index: i + 1,
        title: api.titleOf(n),
        shotType: n.meta?.shotType || '',
        seconds: n.seconds || 5,
        prompt: (n.prompt || '').slice(0, 1000),
        dialogue: n.meta?.dialogue || '',
        audio: n.meta?.audio || '',
        startsFrom: n.meta?.startsFrom || '',
        endsOn: n.meta?.endsOn || '',
        assets: Array.isArray(n.meta?.assets) ? n.meta.assets : [],
        rendered: j?.status === 'done',
      };
    });
    return {
      title: api.title(),
      logline: f.logline || '',
      outline: f.outline || '',
      memory: f.memory || '',
      memoryOn: f.memoryOn !== false,
      style: f.style || '',
      customStyle: f.customStyle || '',
      flow: f.flow || 'cuts',
      dialogue: f.dialogue !== false,
      notes: f.notes || '',
      bible: f.bible || { style: '', world: '', sound: '' },
      assets,
      shots,
    };
  }

  function insertText(snippet) {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = `${input.value.slice(0, start)}${snippet}${input.value.slice(end)}`;
    const pos = start + snippet.length;
    input.setSelectionRange(pos, pos);
    autoGrow();
    input.focus();
  }

  function drawControls() {
    const sk = skillOf(activeSkill);
    const pills = [];
    if (quotedClip) {
      pills.push(h('span', { class: 'cvf-dir-ctx-pill cvf-dir-ctx-quote' },
        icon('quote', { size: 12 }),
        h('span', { text: `Clip ${String(quotedClip.index).padStart(2, '0')} · ${quotedClip.title}` }),
        h('button', { type: 'button', class: 'cvf-dir-ctx-x', attrs: { 'aria-label': 'Remove quoted clip' }, on: { click: () => { quotedClip = null; drawControls(); } } }, icon('close', { size: 11 }))));
    }
    if (sk) {
      pills.push(h('span', { class: 'cvf-dir-ctx-pill' },
        icon('wand', { size: 12 }),
        h('span', { text: sk.name }),
        h('button', { type: 'button', class: 'cvf-dir-ctx-x', attrs: { 'aria-label': 'Clear skill' }, on: { click: () => { activeSkill = null; drawControls(); } } }, icon('close', { size: 11 }))));
    }
    contextBar.hidden = !pills.length;
    put(contextBar, ...pills);

    skillBtn.dataset.open = openPop === 'skills' ? '1' : '0';
    atBtn.dataset.open = openPop === 'refs' ? '1' : '0';

    popEl.hidden = !openPop;
    if (!openPop) { put(popEl); return; }

    if (openPop === 'skills') {
      put(popEl,
        h('div', { class: 'cvf-dir-pop-head' },
          h('span', { class: 'vs-label', text: 'Skills (12)' }),
          h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Close' }, on: { click: () => { openPop = null; drawControls(); } } }, icon('close', { size: 13 }))),
        h('div', { class: 'cvf-dir-pop-list' }, SKILLS.map((s) => {
          const b = h('button', { type: 'button', class: 'cvf-dir-pop-item', dataset: { active: activeSkill === s.id ? '1' : '0' } },
            h('strong', { text: s.name }),
            h('small', { text: s.desc }));
          b.addEventListener('click', () => {
            activeSkill = activeSkill === s.id ? null : s.id;
            if (input.value === '/') input.value = '';
            openPop = null;
            drawControls();
            input.focus();
          });
          return b;
        })));
      return;
    }

    // '@' References popover (Characters, Locations, Props, and Clips)
    const doc = api.doc();
    const assets = doc.nodes.filter((n) => n.type === 'character' && n.name);
    const shots = orderedShots(doc);
    put(popEl,
      h('div', { class: 'cvf-dir-pop-head' },
        h('span', { class: 'vs-label', text: 'Mention @ asset or clip' }),
        h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Close' }, on: { click: () => { openPop = null; drawControls(); } } }, icon('close', { size: 13 }))),
      h('div', { class: 'cvf-dir-pop-list' },
        ...assets.map((a) => h('button', {
          type: 'button', class: 'cvf-dir-pop-item',
          on: { click: () => { insertText(`@${a.name} `); openPop = null; drawControls(); } },
        }, h('strong', { text: `@${a.name}` }), h('small', { text: a.role === 'scene' ? 'Location' : a.role === 'prop' ? 'Prop' : 'Character' }))),
        ...shots.map((s, i) => h('button', {
          type: 'button', class: 'cvf-dir-pop-item',
          on: { click: () => { insertText(`Clip ${String(i + 1).padStart(2, '0')} (${api.titleOf(s)}) `); openPop = null; drawControls(); } },
        }, h('strong', { text: `Clip ${String(i + 1).padStart(2, '0')} · ${api.titleOf(s)}` }), h('small', { text: `${s.seconds || 5}s storyboard clip` })))));
  }

  skillBtn.addEventListener('click', () => { openPop = openPop === 'skills' ? null : 'skills'; drawControls(); });
  atBtn.addEventListener('click', () => { openPop = openPop === 'refs' ? null : 'refs'; drawControls(); });

  function drawThread() {
    const doc = api.doc();
    titleLabel.textContent = api.title() || 'New chat';
    const chat = Array.isArray(doc.film?.chat) ? doc.film.chat : [];
    const sig = JSON.stringify([sending, chat.length, chat.at(-1)?.at, chat.at(-1)?.text?.slice(0, 40), api.canUndo?.(), Boolean(doc.film?.memory && doc.film?.memoryOn !== false)]);
    if (sig === renderedSig) return;
    renderedSig = sig;

    if (!chat.length && !sending) {
      const firstChar = doc.nodes.find((n) => n.type === 'character' && (!n.role || n.role === 'character'))?.name || '';
      const renameChip = firstChar
        ? h('button', {
          type: 'button', class: 'cvf-dir-empty-pill cvf-dir-empty-pill-accent',
          text: `Rename ${firstChar} everywhere`,
          on: { click: () => { input.value = `Rename ${firstChar} to `; autoGrow(); input.focus(); } },
        })
        : null;
      put(thread,
        h('div', { class: 'cvf-dir-empty' },
          h('h2', { class: 'cvf-dir-empty-title', text: 'Chat with the Drama Agent' }),
          doc.film?.memory && doc.film?.memoryOn !== false
            ? h('span', { class: 'cvf-dir-mem-pill' }, icon('brain', { size: 12 }), 'Project memory active')
            : null,
          h('div', { class: 'cvf-dir-empty-pills' },
            ...EMPTY_PILLS.map((p) => h('button', {
              type: 'button', class: 'cvf-dir-empty-pill', text: p.label,
              on: { click: () => { activeSkill = p.id; input.value = p.prompt; drawControls(); submit(); } },
            })),
            renameChip)));
      return;
    }

    const nodes = [];
    chat.forEach((m, idx) => {
      const sk = m.skill ? skillOf(m.skill) : null;
      const isLastAssistant = m.role === 'assistant' && idx === chat.length - 1;
      if (m.role === 'user') {
        nodes.push(h('article', { class: 'cvf-dir-msg', dataset: { role: 'user' } },
          m.quote ? h('span', { class: 'cvf-dir-msg-quote' }, icon('quote', { size: 11 }), h('span', { text: m.quote })) : null,
          sk ? h('span', { class: 'cvf-dir-msg-skill', text: sk.label }) : null,
          h('p', { class: 'cvf-dir-msg-text', text: m.text })));
        return;
      }
      const secs = m.ms ? `${(m.ms / 1000).toFixed(1)}s` : '';
      const traceSummary = secs ? `Processed in ${secs}` : m.changes?.length ? `Applied ${m.changes.length} edit${m.changes.length === 1 ? '' : 's'}` : '';
      const traceDetails = (traceSummary || sk || m.changes?.length)
        ? h('details', { class: 'cvf-dir-trace', attrs: { open: m.changes?.length ? true : null } },
          h('summary', { class: 'cvf-dir-trace-sum' }, h('span', { text: traceSummary || 'Director steps' }), icon('chevron', { size: 13 })),
          h('div', { class: 'cvf-dir-changes' },
            sk ? h('span', { class: 'cvf-dir-change cvf-dir-change-skill' }, icon('wand', { size: 11 }), h('span', { text: `Skill: ${sk.name}` })) : null,
            ...(m.changes || []).map((c) => h('span', { class: 'cvf-dir-change' }, icon('check', { size: 11 }), h('span', { text: c })))))
        : null;
      const undoBtn = isLastAssistant && m.changes?.length && api.canUndo?.()
        ? h('button', {
          type: 'button', class: 'cvf-dir-undo',
          on: { click: () => { api.undo?.(); renderedSig = ''; update(); onApplied?.(); } },
        }, icon('undo', { size: 12 }), h('span', { text: 'Undo' }))
        : null;
      const copyBtn = h('button', {
        type: 'button', class: 'cv-icon-btn cvf-dir-msg-act',
        attrs: { 'aria-label': 'Copy reply', title: 'Copy' },
        on: { click: () => copyText(m.text).then((ok) => toast(ok ? 'Copied' : 'Could not copy', ok ? 'good' : 'bad')) },
      }, icon('copy', { size: 13 }));

      nodes.push(h('article', { class: 'cvf-dir-msg', dataset: { role: 'assistant' } },
        traceDetails,
        h('p', { class: 'cvf-dir-msg-text', text: m.text }),
        h('div', { class: 'cvf-dir-msg-foot' }, copyBtn, undoBtn)));
    });
    if (sending) {
      nodes.push(h('article', { class: 'cvf-dir-msg cvf-dir-thinking', dataset: { role: 'assistant' } },
        h('span', { class: 'vs-spin', attrs: { 'aria-hidden': 'true' } }),
        h('span', { text: activeSkill ? `Running ${skillOf(activeSkill)?.name || 'Drama Agent'}…` : 'Processing…' })));
    }
    put(thread, ...nodes);
    requestAnimationFrame(() => { thread.scrollTop = thread.scrollHeight; });
  }

  async function submit() {
    if (sending) return;
    const rawText = input.value.trim();
    if ([...rawText].length < 3) { toast(errorText({ error: 'direct_short' }), 'bad'); input.focus(); return; }
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;

    const usedSkill = activeSkill;
    const usedQuote = quotedClip ? `Clip ${String(quotedClip.index).padStart(2, '0')} (${quotedClip.title})` : '';
    const promptToSend = usedQuote ? `[Regarding ${usedQuote}] ${rawText}` : rawText;
    const doc = api.doc();
    const prevChat = Array.isArray(doc.film?.chat) ? [...doc.film.chat] : [];
    const history = prevChat.slice(-8).map((m) => ({ role: m.role, text: m.text }));
    const project = buildProjectSnapshot();

    sending = true;
    sendBtn.disabled = true;
    openPop = null;
    input.value = '';
    quotedClip = null;
    autoGrow();
    drawControls();

    const startedAt = Date.now();
    const userTurn = { role: 'user', text: rawText, ...(usedSkill ? { skill: usedSkill } : {}), ...(usedQuote ? { quote: usedQuote } : {}), at: startedAt };
    api.setFilm({ chat: [...prevChat, userTurn].slice(-24) });
    renderedSig = '';
    drawThread();

    try {
      const r = await ctx.act('vid-direct', { message: promptToSend, skill: usedSkill, history, project });
      if (!ctx.alive()) return;
      if (!r.ok) {
        toast(errorText(r.data), 'bad', { ms: 7000 });
        api.setFilm({ chat: prevChat });
        input.value = rawText;
        autoGrow();
        return;
      }
      const elapsedMs = Math.max(200, Date.now() - startedAt);
      const actions = r.data.actions || {};
      const replyText = r.data.reply || 'Done.';
      const hasEdits = Boolean(
        actions.title || actions.logline || actions.outline || actions.style || actions.customStyle || actions.bible || actions.notes
        || actions.renames?.length || actions.assets?.length || (actions.shotMode && actions.shotMode !== 'none' && actions.shots?.length),
      );
      let applied = { title: api.title(), changes: [] };
      if (hasEdits) {
        api.pushUndo(api.snapshot());
        // Save pre-edit baseline as Version 1 if history is empty yet
        if (!(api.doc().film?.history || []).length) recordHistoryVersion(api.doc(), api.title(), 'Initial script');
        applied = applyDirectorActions(api.doc(), actions, { title: api.title(), down: ctx.down(), hevc: ctx.hevc });
        if (applied.title && applied.title !== api.title()) api.setTitle(applied.title);
        recordHistoryVersion(api.doc(), applied.title || api.title(), applied.changes[0] || rawText.slice(0, 72));
      }
      const nextChat = [
        ...prevChat,
        userTurn,
        {
          role: 'assistant',
          text: replyText,
          ...(usedSkill ? { skill: usedSkill } : {}),
          ...(applied.changes.length ? { changes: applied.changes } : {}),
          ms: elapsedMs,
          at: Date.now(),
        },
      ].slice(-24);
      api.setFilm({ chat: nextChat });
      activeSkill = null;
      drawControls();
      if (hasEdits) {
        api.render();
        api.refreshShots?.();
        api.dirty();
        api.saveNow?.();
        if (applied.changes.length) toast(applied.changes.slice(0, 2).join(' · '), 'good');
      }
      onApplied?.();
    } finally {
      sending = false;
      sendBtn.disabled = false;
      renderedSig = '';
      drawThread();
    }
  }

  sendBtn.addEventListener('click', submit);

  function update() {
    drawControls();
    drawThread();
  }

  update();

  return {
    update,
    quoteClip(index, title) {
      quotedClip = { index, title };
      drawControls();
      input.focus();
    },
    prefill(text, { skill = null, send = false } = {}) {
      if (skill) { activeSkill = skill; drawControls(); }
      input.value = text;
      autoGrow();
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      if (send) submit();
    },
    focus() { input.focus(); },
  };
}
