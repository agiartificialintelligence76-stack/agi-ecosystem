// AGI Film Studio (2026-12-03): persistent built-in LLM Director / Drama Agent rail inside open Film Studio projects.
// Lets creators chat naturally to write/tighten scripts, rename characters globally across all shots & Production Bible,
// add/edit/remove shots, run any of the 12 Director Skills, and 1-click Undo every AI change.
// Strictly DOM-built via ui.js (never innerHTML or inline style="..." attributes).
import { h, add, put, icon, btn, toast } from '../ui.js';
import { errorText } from '../words.js';
import { SKILLS, skillOf } from './ideas.js';
import { applyDirectorActions } from './actions.js';
import { takeOf } from './doc.js';

export function mountDirector(api, host, { onApplied, onClose = null } = {}) {
  const { ctx } = api;
  let activeSkill = null;
  let skillMenuOpen = false;
  let sending = false;
  let renderedSig = '';

  const panel = h('aside', { class: 'cvf-director', attrs: { 'aria-label': 'AI Director Agent' } });

  // Header
  const closeBtn = onClose
    ? h('button', { type: 'button', class: 'cv-icon-btn cvf-dir-close', attrs: { 'aria-label': 'Close AI Director', title: 'Collapse panel' }, on: { click: onClose } }, icon('close', { size: 16 }))
    : null;
  const mcpLink = h('a', {
    href: ctx.href('/mcp'),
    class: 'cvf-dir-mcp',
    dataset: { vsLink: '' },
    attrs: { title: 'Pair Film Studio with Claude, ChatGPT, Cursor or Antigravity via MCP' },
  }, icon('plug', { size: 12 }), h('span', { text: 'Best paired with AI · MCP' }), icon('external', { size: 11 }));

  const header = h('header', { class: 'cvf-dir-head' },
    h('div', { class: 'cvf-dir-title-row' },
      h('span', { class: 'cvf-dir-brand' }, icon('sparkle', { size: 16 }), h('strong', { text: 'AI Director' }), h('em', { class: 'cvf-dir-badge', text: 'Agent' })),
      closeBtn),
    mcpLink);

  const thread = h('div', { class: 'cvf-dir-thread', attrs: { role: 'log', 'aria-live': 'polite' } });
  const quickRow = h('div', { class: 'cvf-dir-quick' });
  const skillPop = h('div', { class: 'cvf-dir-skills-pop', hidden: true });
  const activeSkillBar = h('div', { class: 'cvf-dir-skill-bar', hidden: true });

  const input = h('textarea', {
    class: 'cvf-dir-input',
    attrs: {
      rows: '2',
      maxlength: '2000',
      placeholder: 'Ask AI Director to write, rewrite Shot 2, rename a character, or run a / Skill…',
      'aria-label': 'Message AI Director',
    },
  });
  const skillBtn = h('button', { type: 'button', class: 'cvf-dir-tool', attrs: { title: 'Pick one of the 12 Director Skills' } },
    icon('wand', { size: 14 }), h('span', { text: '/ Skill' }));
  const sendBtn = btn('Send', { kind: 'primary', size: 'sm', icon: 'sparkle', cls: 'cvf-dir-send' });

  const composer = h('div', { class: 'cvf-dir-composer' },
    skillPop,
    activeSkillBar,
    input,
    h('div', { class: 'cvf-dir-foot' },
      skillBtn,
      h('span', { class: 'cvf-dir-hint', text: 'Free · edits live' }),
      sendBtn));

  add(panel, header, thread, quickRow, composer);
  put(host, panel);

  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = `${Math.min(140, Math.max(46, input.scrollHeight))}px`;
  }
  input.addEventListener('input', autoGrow);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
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

  function drawSkillControls() {
    const sk = skillOf(activeSkill);
    activeSkillBar.hidden = !sk;
    if (sk) {
      put(activeSkillBar,
        h('span', { class: 'cvf-dir-skill-tag' }, icon('wand', { size: 12 }), h('span', { text: sk.name })),
        h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Clear skill' }, on: { click: () => { activeSkill = null; drawSkillControls(); } } }, icon('close', { size: 12 })));
    } else put(activeSkillBar);

    skillPop.hidden = !skillMenuOpen;
    if (!skillMenuOpen) { put(skillPop); return; }
    put(skillPop,
      h('div', { class: 'cvf-dir-pop-head' },
        h('span', { class: 'vs-label', text: 'Run a Director Skill (12)' }),
        h('button', { type: 'button', class: 'cv-icon-btn', attrs: { 'aria-label': 'Close skills' }, on: { click: () => { skillMenuOpen = false; drawSkillControls(); } } }, icon('close', { size: 13 }))),
      h('div', { class: 'cvf-dir-pop-list' }, SKILLS.map((s) => {
        const b = h('button', { type: 'button', class: 'cvf-dir-pop-item', dataset: { active: activeSkill === s.id ? '1' : '0' } },
          h('strong', { text: s.name }),
          h('small', { text: s.hint }));
        b.addEventListener('click', () => {
          activeSkill = activeSkill === s.id ? null : s.id;
          skillMenuOpen = false;
          drawSkillControls();
          input.focus();
        });
        return b;
      })));
  }

  skillBtn.addEventListener('click', () => {
    skillMenuOpen = !skillMenuOpen;
    drawSkillControls();
  });

  function drawQuickChips() {
    const doc = api.doc();
    const firstChar = doc.nodes.find((n) => n.type === 'character' && (!n.role || n.role === 'character'))?.name || '';
    const chips = [
      firstChar
        ? { label: `Rename ${firstChar}`, prefill: `Rename ${firstChar} to ` }
        : { label: 'Rename character', prefill: 'Rename ' },
      { label: 'Tighten Shot 1 hook', send: 'Make Shot 1 an instant 0–2 second visual hook with stronger tension and sharper physical acting.' },
      { label: 'Script Doctor', skill: 'script-doctor', send: 'Run Script Doctor across my entire script and sharpen the stakes, subtext dialogue, and payoff.' },
      { label: 'Score 1–10', skill: 'clip-scoring', send: 'Run Clip Scoring on every shot (1–10 score + critique) and upgrade any shot below 8.' },
      { label: 'Upgrade camera', skill: 'cinematography-enhancer', send: 'Upgrade camera choreography, lens depth, and sculpted lighting across every shot.' },
      { label: 'Add twist shot', send: 'Add one dramatic final twist shot that recontextualizes the story with a memorable visual reveal.' },
    ];
    put(quickRow, chips.map((c) => {
      const b = h('button', { type: 'button', class: 'cvf-dir-chip', text: c.label });
      b.disabled = sending;
      b.addEventListener('click', () => {
        if (c.prefill) {
          input.value = c.prefill;
          autoGrow();
          input.focus();
          return;
        }
        if (c.skill) { activeSkill = c.skill; drawSkillControls(); }
        input.value = c.send;
        autoGrow();
        submit();
      });
      return b;
    }));
  }

  function drawThread() {
    const doc = api.doc();
    const chat = Array.isArray(doc.film?.chat) ? doc.film.chat : [];
    const sig = JSON.stringify([sending, chat.length, chat.at(-1)?.at, chat.at(-1)?.text?.slice(0, 40), api.canUndo?.()]);
    if (sig === renderedSig) return;
    renderedSig = sig;

    const nodes = [];
    if (!chat.length) {
      nodes.push(h('div', { class: 'cvf-dir-welcome' },
        h('p', { class: 'cvf-dir-welcome-h', text: 'Direct your film live in chat' }),
        h('p', { class: 'vs-muted', text: 'Tell me to refine any shot, rename a character across the whole script, sharpen dialogue, add a twist ending, or run any of the 12 Director Skills. Every edit applies live with 1-click Undo.' })));
    }
    chat.forEach((m, idx) => {
      const sk = m.skill ? skillOf(m.skill) : null;
      const isLastAssistant = m.role === 'assistant' && idx === chat.length - 1;
      const undoChip = isLastAssistant && m.changes?.length && api.canUndo?.()
        ? h('button', {
          type: 'button',
          class: 'cvf-dir-undo',
          on: { click: () => { api.undo?.(); renderedSig = ''; update(); onApplied?.(); } },
        }, icon('undo', { size: 12 }), h('span', { text: 'Undo' }))
        : null;
      nodes.push(h('article', { class: 'cvf-dir-msg', dataset: { role: m.role } },
        sk ? h('span', { class: 'cvf-dir-msg-skill', text: sk.label }) : null,
        h('p', { class: 'cvf-dir-msg-text', text: m.text }),
        m.changes?.length
          ? h('div', { class: 'cvf-dir-changes' },
            ...m.changes.map((c) => h('span', { class: 'cvf-dir-change' }, icon('check', { size: 11 }), h('span', { text: c }))),
            undoChip)
          : null));
    });
    if (sending) {
      nodes.push(h('article', { class: 'cvf-dir-msg cvf-dir-thinking', dataset: { role: 'assistant' } },
        h('span', { class: 'vs-spin', attrs: { 'aria-hidden': 'true' } }),
        h('span', { text: activeSkill ? `Running ${skillOf(activeSkill)?.name || 'AI Director'}…` : 'Directing your edits…' })));
    }
    put(thread, ...nodes);
    requestAnimationFrame(() => { thread.scrollTop = thread.scrollHeight; });
  }

  async function submit() {
    if (sending) return;
    const text = input.value.trim();
    if ([...text].length < 3) { toast(errorText({ error: 'direct_short' }), 'bad'); input.focus(); return; }
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;

    const usedSkill = activeSkill;
    const doc = api.doc();
    const prevChat = Array.isArray(doc.film?.chat) ? [...doc.film.chat] : [];
    const history = prevChat.slice(-8).map((m) => ({ role: m.role, text: m.text }));
    const project = buildProjectSnapshot();

    sending = true;
    sendBtn.disabled = true;
    input.value = '';
    autoGrow();
    // Optimistically show user turn right away
    const userTurn = { role: 'user', text, ...(usedSkill ? { skill: usedSkill } : {}), at: Date.now() };
    api.setFilm({ chat: [...prevChat, userTurn].slice(-24) });
    renderedSig = '';
    drawQuickChips();
    drawThread();

    try {
      const r = await ctx.act('vid-direct', { message: text, skill: usedSkill, history, project });
      if (!ctx.alive()) return;
      if (!r.ok) {
        toast(errorText(r.data), 'bad', { ms: 7000 });
        api.setFilm({ chat: prevChat });
        input.value = text;
        autoGrow();
        return;
      }
      const actions = r.data.actions || {};
      const replyText = r.data.reply || 'Done.';
      const hasEdits = Boolean(
        actions.title || actions.logline || actions.style || actions.customStyle || actions.bible || actions.notes
        || actions.renames?.length || actions.assets?.length || (actions.shotMode && actions.shotMode !== 'none' && actions.shots?.length),
      );
      let applied = { title: api.title(), changes: [] };
      if (hasEdits) {
        api.pushUndo(api.snapshot());
        applied = applyDirectorActions(api.doc(), actions, { title: api.title(), down: ctx.down(), hevc: ctx.hevc });
        if (applied.title && applied.title !== api.title()) api.setTitle(applied.title);
      }
      const nextChat = [
        ...prevChat,
        userTurn,
        {
          role: 'assistant',
          text: replyText,
          ...(usedSkill ? { skill: usedSkill } : {}),
          ...(applied.changes.length ? { changes: applied.changes } : {}),
          at: Date.now(),
        },
      ].slice(-24);
      api.setFilm({ chat: nextChat });
      activeSkill = null;
      drawSkillControls();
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
      drawQuickChips();
      drawThread();
    }
  }

  sendBtn.addEventListener('click', submit);

  function update() {
    drawSkillControls();
    drawQuickChips();
    drawThread();
  }

  update();

  return {
    update,
    prefill(text, { skill = null, send = false } = {}) {
      if (skill) { activeSkill = skill; drawSkillControls(); }
      input.value = text;
      autoGrow();
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      if (send) submit();
    },
    focus() { input.focus(); },
  };
}
