// AGI Studio, the video studio (2026-12-02): MCP tab (/studio/mcp).
// Lets users connect their AGI Studio wallet credits to ChatGPT, Claude, Cursor, Claude Code, Antigravity or any MCP client
// over Streamable HTTP (https://www.agi1.app/mcp/v1). All DOM built with ui.js (never innerHTML or inline style).
import '../../styles/video-mcp.css';
import { h, add, put, icon, btn, linkBtn, busy, say, toast, copyText } from '../ui.js';
import { shortAddress, creditsText, usd, errorText } from '../words.js';

const CANONICAL_MCP = 'https://www.agi1.app/mcp/v1';
const PLACEHOLDER_KEY = 'YOUR_AGI_STUDIO_MCP_KEY';

const TOOL_CARDS = [
  { name: 'list_models', tone: 'muted', badge: 'Public', desc: 'Lists all 7 video models (including Seedance 2.5 up to 4K at $0.09/s), sizes, durations, reference limits and live prices.' },
  { name: 'estimate_video', tone: 'muted', badge: 'Public', desc: 'Calculates the exact credit and USD price for any shot before spending anything.' },
  { name: 'list_film_presets', tone: 'muted', badge: 'Public', desc: 'Lists all 12 Film Studio Director Skills, 29 Visual Styles (Live-action, 2D & 3D), 13 Story Genres, and all 6 Story Elements categories.' },
  { name: 'plan_film', tone: 'key', badge: 'Free · Film Studio', desc: 'Directs a complete multi-shot storyboard, Production Bible, Cast/Locations/Props & Clip Scores using any of the 12 Skills, 29 Styles & Story Elements — saved straight to Film Studio with Version 1 history.' },
  { name: 'list_films', tone: 'key', badge: 'Uses key', desc: 'Lists your wallet’s saved Film Studio projects with direct links to open them on the web.' },
  { name: 'get_film', tone: 'key', badge: 'Uses key', desc: 'Inspects any Film Studio project: Episode Outlines, Project Memory, Script Edit History versions, Production Bible, assets, clip scores & live video links.' },
  { name: 'update_film', tone: 'key', badge: 'Free · Co-Direct', desc: 'Live-edits any saved Film Studio project: renames cast globally, updates Project Memory & Episode Outlines, attaches reference photos, rewrites clips, records Edit History, or restores any version.' },
  { name: 'join_film', tone: 'key', badge: 'Free · MP4', desc: 'Joins 1–24 finished videos (or an entire Film Studio project) into one seamless MP4 for free and returns the download link.' },
  { name: 'get_account', tone: 'key', badge: 'Uses key', desc: 'Checks your connected wallet’s credit balance (paid, monthly free and bonus credits) and Studio access.' },
  { name: 'list_videos', tone: 'key', badge: 'Uses key', desc: 'Lists your recent Studio videos with progress, watch links and download links.' },
  { name: 'get_video', tone: 'key', badge: 'Uses key', desc: 'Checks live render progress for a video id and returns its watch page, stream, poster and download URLs.' },
  { name: 'upload_reference_image', tone: 'key', badge: 'Uses key', desc: 'Imports a public https:// image (JPEG, PNG or WebP) through the safety check for image-to-video, frames or references.' },
  { name: 'create_video', tone: 'warn', badge: 'Spends credits', desc: 'Generates, extends, edits or upscales a video at cost using your credits (with optional max_credits limit & auto-refund on failure).' },
];

const STARTER_PROMPTS = [
  'Pair with my AGI Film Studio: use plan_film with Narrated Drama Scriptwriter and Glossy K-Drama style for a 4-shot 9:16 elevator rivalry twist, then use update_film to rename the lead to Sora and tighten Shot 1’s hook.',
  'Inspect my latest Film Studio project with list_films and get_film, diagnose weak pacing, and live-edit the storyboard with update_film so every shot scores 9/10 before I render.',
  'Use AGI Studio to make a 5-second 720p Seedance 2.5 video of a rainy Tokyo ramen stand at night, slow dolly in, 35mm film. Estimate the cost first.',
];

const maskKey = (k) => (k ? `${k.slice(0, 11)}••••••••••••••••••••${k.slice(-6)}` : '');

const formatDate = (ms) => {
  try {
    return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
};

function makeConfigJson(url, key) {
  return JSON.stringify({
    mcpServers: {
      'agi-studio': {
        url,
        headers: {
          Authorization: `Bearer ${key}`,
        },
      },
    },
  }, null, 2);
}

function makeClaudeDesktopJson(url, key) {
  return JSON.stringify({
    mcpServers: {
      'agi-studio': {
        command: 'npx',
        args: ['-y', 'mcp-remote', url, '--header', `Authorization: Bearer ${key}`],
      },
    },
  }, null, 2);
}

function makeClaudeCodeCmd(url, key) {
  return `claude mcp add --transport http agi-studio ${url} --header "Authorization: Bearer ${key}"`;
}

export async function render(ctx, _route, root) {
  document.title = 'MCP · AGI Studio';

  let mcpUrl = CANONICAL_MCP;
  let apiKey = null;
  let expiresAt = null;
  let revealKey = false;
  let activeApp = 'claude';

  const copyWithFeedback = async (value, label) => {
    const ok = await copyText(value);
    toast(ok ? `${label} copied` : 'Could not copy automatically — select and copy it.', ok ? 'good' : 'bad');
  };

  // ---------- 1. Hero & live MCP URL ----------
  const testStatus = h('p', { class: 'vs-note', attrs: { role: 'status' }, hidden: true });
  const testBtn = btn('Test connection', { kind: 'secondary', size: 'md', icon: 'check' });
  testBtn.addEventListener('click', () => {
    say(testStatus, '');
    busy(testBtn, 'Testing…', async () => {
      const headers = { 'Content-Type': 'application/json' };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      const batch = [
        { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'agi-studio-web', version: '1.0.0' } } },
        { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
      ];
      if (apiKey) batch.push({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_account', arguments: {} } });
      try {
        const res = await fetch('/mcp/v1', { method: 'POST', headers, body: JSON.stringify(batch) });
        const data = await res.json().catch(() => null);
        if (!res.ok || !Array.isArray(data)) {
          say(testStatus, 'The MCP server did not answer cleanly. Try again in a moment.', 'bad');
          return;
        }
        const init = data.find((x) => x.id === 1)?.result;
        const tools = data.find((x) => x.id === 2)?.result?.tools;
        const acct = data.find((x) => x.id === 3)?.result;
        if (!init || !Array.isArray(tools)) {
          say(testStatus, 'The MCP handshake failed. Try again in a moment.', 'bad');
          return;
        }
        if (apiKey && acct) {
          if (acct.isError) {
            say(testStatus, acct.content?.[0]?.text || 'Your key did not verify. Generate a new key below.', 'bad');
            return;
          }
          const c = acct.structuredContent?.credits;
          say(testStatus, `Live & signed in! ${tools.length} MCP tools ready · ${creditsText(c?.total ?? 0)} available (${usd(c?.total ?? 0)}).`, 'good');
          return;
        }
        say(testStatus, `Live! Connected to ${init.serverInfo?.title || 'AGI Studio'} MCP (${tools.length} tools ready). Create your personal key below so your AI can use your credits.`, 'good');
      } catch {
        say(testStatus, 'Could not reach the MCP server. Check your internet connection and try again.', 'bad');
      }
    });
  });

  const endpointBox = h('div', { class: 'vs-mcp-endpoint' },
    h('div', { class: 'vs-mcp-endpoint-head' },
      h('span', { class: 'vs-mcp-endpoint-label', text: 'MCP server URL' }),
      h('span', { class: 'vs-mcp-pill', text: 'Streamable HTTP · Live' })),
    h('div', { class: 'vs-mcp-url-row' },
      h('code', { class: 'vs-mcp-code-inline', text: CANONICAL_MCP }),
      btn('Copy URL', { kind: 'secondary', size: 'md', icon: 'copy', on: { click: () => copyWithFeedback(CANONICAL_MCP, 'MCP URL') } }),
      testBtn),
    testStatus);

  const hero = h('section', { class: 'vs-mcp-hero', attrs: { 'aria-labelledby': 'vs-mcp-h1' } },
    h('span', { class: 'vs-mcp-eyebrow' }, icon('plug', { size: 15 }), 'Model Context Protocol'),
    h('h1', { class: 'vs-title', attrs: { id: 'vs-mcp-h1', tabindex: '-1' }, text: 'Pair AGI Film Studio with your AI.' }),
    h('p', { class: 'vs-lead', text: 'AGI Film Studio’s Scriptwriter is best paired with your own AI (Claude, ChatGPT, Cursor, Claude Code, or Antigravity) over MCP. Co-write sharper scripts, rename cast globally, live-edit storyboards with update_film for free, render Seedance 2.5 4K shots at cost, and export joined MP4s.' }),
    endpointBox);

  // ---------- 2. Step 1: Personal MCP Key ----------
  const keySlot = h('div', { class: 'vs-mcp-panel' });
  const keyErr = h('p', { class: 'vs-note', attrs: { role: 'alert' }, hidden: true });

  async function generateKey(triggerBtn) {
    say(keyErr, '');
    if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
    await busy(triggerBtn, 'Creating key…', async () => {
      const r = await ctx.act('vid-mcp-key', { adult: true });
      if (!ctx.alive()) return;
      const d = r.data || {};
      if (!r.ok || !d.ok || !d.key) {
        say(keyErr, errorText(d), 'bad');
        return;
      }
      apiKey = d.key;
      expiresAt = d.expiresAt || null;
      if (typeof d.url === 'string' && d.url.startsWith('https://')) mcpUrl = d.url;
      revealKey = false;
      drawKeySection();
      drawSetupPanel();
      toast('Personal MCP key created — snippets below updated.', 'good');
    });
  }

  function drawKeySection() {
    const s = ctx.session;
    if (!s) {
      apiKey = null;
      expiresAt = null;
      put(keySlot,
        h('div', { class: 'vs-mcp-wallet-bar' },
          h('p', { class: 'vs-muted', text: 'Connect your wallet to create a personal MCP key linked to your AGI Studio credits.' }),
          btn('Connect wallet', { kind: 'primary', size: 'md', icon: 'wallet', on: { click: () => ctx.connect() } })),
        keyErr);
      return;
    }

    const genBtn = btn(apiKey ? 'Generate new key' : 'Create my MCP key', { kind: apiKey ? 'secondary' : 'primary', size: 'md', icon: 'key' });
    genBtn.addEventListener('click', () => generateKey(genBtn));

    const walletBar = h('div', { class: 'vs-mcp-wallet-bar' },
      h('div', { class: 'vs-mcp-wallet-info' },
        h('span', { class: 'vs-mcp-wallet-addr', text: shortAddress(s.wallet) }),
        h('span', { class: 'vs-mcp-wallet-credits vs-num' }, icon('bolt', { size: 16 }), ctx.me ? `${creditsText(ctx.credits)} (${usd(ctx.credits)})` : '…')),
      h('div', { class: 'vs-mcp-key-row' },
        btn('Add credits', { kind: 'quiet', size: 'sm', icon: 'plus', on: { click: () => ctx.buyCredits() } }),
        genBtn));

    if (!apiKey) {
      put(keySlot, walletBar, keyErr);
      return;
    }

    const urlWithKey = `${mcpUrl}?key=${apiKey}`;
    const keyDisplay = h('code', { class: 'vs-mcp-code-inline', text: revealKey ? apiKey : maskKey(apiKey) });
    const toggleBtn = btn(revealKey ? 'Hide' : 'Show', { kind: 'quiet', size: 'sm', icon: 'eye', on: { click: () => { revealKey = !revealKey; drawKeySection(); drawSetupPanel(); } } });
    const copyKeyBtn = btn('Copy key', { kind: 'primary', size: 'sm', icon: 'copy', on: { click: () => copyWithFeedback(apiKey, 'MCP key') } });
    const copyUrlKeyBtn = btn('Copy URL with key', { kind: 'secondary', size: 'sm', icon: 'link', on: { click: () => copyWithFeedback(urlWithKey, 'MCP URL with key') } });

    const keyBox = h('div', { class: 'vs-mcp-key-box' },
      h('div', { class: 'vs-mcp-key-meta' },
        h('span', { class: 'vs-mcp-pill', dataset: { tone: 'key' }, text: 'Ready · snippets below include your key' }),
        expiresAt ? h('span', { text: `Valid until ${formatDate(expiresAt)}` }) : null),
      h('div', { class: 'vs-mcp-key-row' }, keyDisplay, toggleBtn, copyKeyBtn, copyUrlKeyBtn));

    put(keySlot, walletBar, keyBox, keyErr);
  }

  const keyCard = h('section', { class: 'vs-mcp-card', attrs: { 'aria-labelledby': 'vs-mcp-step1' } },
    h('div', { class: 'vs-mcp-step-head' },
      h('div', { class: 'vs-mcp-step-title' },
        h('span', { class: 'vs-mcp-step-num', text: 'Step 1' }),
        h('h2', { attrs: { id: 'vs-mcp-step1' }, text: 'Get your personal MCP key' }),
        h('p', { class: 'vs-muted', text: 'Your AI sends this key so AGI Studio knows which wallet’s credits and videos to use. No subscription — pay as you go at cost (1 credit = $0.01).' }))),
    keySlot,
    h('div', { class: 'vs-mcp-warn' },
      icon('lock', { size: 18 }),
      h('span', { text: 'Treat your MCP key like a password. Anyone who has it can generate videos using your AGI Studio credits. It can never access your wallet or move crypto funds.' })));

  // ---------- 3. Step 2: Connect your AI app ----------
  const APPS = [
    { id: 'claude', label: 'Claude' },
    { id: 'chatgpt', label: 'ChatGPT' },
    { id: 'cursor', label: 'Cursor' },
    { id: 'claude-code', label: 'Claude Code' },
    { id: 'other', label: 'Antigravity / Other' },
  ];
  const tabList = h('div', { class: 'vs-mcp-tabs', attrs: { role: 'tablist', 'aria-label': 'Choose your AI app' } });
  const setupPanel = h('div', { class: 'vs-mcp-panel', attrs: { role: 'tabpanel' } });

  function snippetBlock({ title, displayCode, copyValue, copyLabel = 'Copy', badge = null }) {
    return h('div', { class: 'vs-mcp-snippet' },
      h('div', { class: 'vs-mcp-snippet-head' },
        h('span', { class: 'vs-mcp-snippet-title' }, title, badge ? h('span', { class: 'vs-mcp-pill', dataset: { tone: 'key' }, text: badge }) : null),
        btn(copyLabel, { kind: 'secondary', size: 'sm', icon: 'copy', on: { click: () => copyWithFeedback(copyValue, title) } })),
      h('pre', { class: 'vs-mcp-pre', text: displayCode }));
  }

  function drawTabs() {
    put(tabList, APPS.map((app) => {
      const b = h('button', {
        type: 'button',
        class: 'vs-mcp-tab',
        text: app.label,
        attrs: { role: 'tab', 'aria-selected': String(activeApp === app.id) },
      });
      b.addEventListener('click', () => { activeApp = app.id; drawTabs(); drawSetupPanel(); });
      return b;
    }));
  }

  function drawSetupPanel() {
    const shownKey = apiKey ? (revealKey ? apiKey : maskKey(apiKey)) : PLACEHOLDER_KEY;
    const realKey = apiKey || PLACEHOLDER_KEY;
    const keyBadge = apiKey ? 'Includes your key' : null;
    const shownUrlKey = `${mcpUrl}?key=${shownKey}`;
    const realUrlKey = `${mcpUrl}?key=${realKey}`;

    if (activeApp === 'claude') {
      put(setupPanel,
        h('ol', { class: 'vs-mcp-steps' },
          h('li', { text: 'On Claude.ai (Web or Mobile): open Settings → Connectors → Add custom connector.' }),
          h('li', { text: 'Enter the name "AGI Studio" and paste your Personal MCP URL below, then click Add.' }),
          h('li', { text: 'Start a new chat — Claude can now check prices, generate videos and check progress for you.' })),
        snippetBlock({
          title: 'Claude.ai Custom Connector URL',
          displayCode: shownUrlKey,
          copyValue: realUrlKey,
          copyLabel: 'Copy URL',
          badge: keyBadge,
        }),
        snippetBlock({
          title: 'Or for Claude Desktop (claude_desktop_config.json)',
          displayCode: makeClaudeDesktopJson(mcpUrl, shownKey),
          copyValue: makeClaudeDesktopJson(mcpUrl, realKey),
          copyLabel: 'Copy JSON',
          badge: keyBadge,
        }));
      return;
    }

    if (activeApp === 'chatgpt') {
      put(setupPanel,
        h('ol', { class: 'vs-mcp-steps' },
          h('li', { text: 'In ChatGPT, open Settings → Connectors (turn on Developer mode under Advanced if needed) and click Create.' }),
          h('li', { text: 'Name it "AGI Studio", set Authentication to "No authentication", and paste your Personal MCP URL below.' }),
          h('li', { text: 'Turn on the AGI Studio connector in your chat and ask ChatGPT to make a video!' })),
        snippetBlock({
          title: 'ChatGPT Connector MCP URL',
          displayCode: shownUrlKey,
          copyValue: realUrlKey,
          copyLabel: 'Copy URL',
          badge: keyBadge,
        }),
        h('p', { class: 'vs-fine', text: 'If your ChatGPT plan shows a Bearer token / API key field, you can instead use the base URL https://www.agi1.app/mcp/v1 and paste your MCP key as the Bearer token.' }));
      return;
    }

    if (activeApp === 'cursor') {
      put(setupPanel,
        h('ol', { class: 'vs-mcp-steps' },
          h('li', { text: 'Open Cursor Settings → Tools & MCP → Add Custom MCP (or open .cursor/mcp.json in your project).' }),
          h('li', { text: 'Paste the config below and save.' }),
          h('li', { text: 'Refresh MCP servers in Cursor — AGI Studio tools appear right in Agent chat.' })),
        snippetBlock({
          title: '.cursor/mcp.json',
          displayCode: makeConfigJson(mcpUrl, shownKey),
          copyValue: makeConfigJson(mcpUrl, realKey),
          copyLabel: 'Copy JSON',
          badge: keyBadge,
        }));
      return;
    }

    if (activeApp === 'claude-code') {
      put(setupPanel,
        h('ol', { class: 'vs-mcp-steps' },
          h('li', { text: 'Copy the one-line command below and run it in your terminal.' }),
          h('li', { text: 'Start Claude Code — run /mcp to confirm "agi-studio" is connected.' }),
          h('li', { text: 'Ask Claude Code to estimate costs, generate clips or check video status anytime.' })),
        snippetBlock({
          title: 'Terminal command',
          displayCode: makeClaudeCodeCmd(mcpUrl, shownKey),
          copyValue: makeClaudeCodeCmd(mcpUrl, realKey),
          copyLabel: 'Copy command',
          badge: keyBadge,
        }));
      return;
    }

    put(setupPanel,
      h('ol', { class: 'vs-mcp-steps' },
        h('li', { text: 'Works with Antigravity, Windsurf, VS Code, or any client that supports MCP Streamable HTTP.' }),
        h('li', { text: 'Paste the config below into your MCP config file (or pass Authorization: Bearer <key> to the endpoint).' }),
        h('li', { text: 'If your client only takes a single URL with no custom headers, use your Personal MCP URL (?key=...) from Step 1.' })),
      snippetBlock({
        title: 'Standard Streamable HTTP MCP config',
        displayCode: makeConfigJson(mcpUrl, shownKey),
        copyValue: makeConfigJson(mcpUrl, realKey),
        copyLabel: 'Copy JSON',
        badge: keyBadge,
      }));
  }

  const setupCard = h('section', { class: 'vs-mcp-card', attrs: { 'aria-labelledby': 'vs-mcp-step2' } },
    h('div', { class: 'vs-mcp-step-head' },
      h('div', { class: 'vs-mcp-step-title' },
        h('span', { class: 'vs-mcp-step-num', text: 'Step 2' }),
        h('h2', { attrs: { id: 'vs-mcp-step2' }, text: 'Connect your AI app' }),
        h('p', { class: 'vs-muted', text: 'Pick the AI you use and paste the ready-to-go link or config.' }))),
    tabList,
    setupPanel);

  // ---------- 4. Step 3: Starter prompts ----------
  const promptsCard = h('section', { class: 'vs-mcp-card', attrs: { 'aria-labelledby': 'vs-mcp-step3' } },
    h('div', { class: 'vs-mcp-step-title' },
      h('span', { class: 'vs-mcp-step-num', text: 'Step 3' }),
      h('h2', { attrs: { id: 'vs-mcp-step3' }, text: 'Try asking your AI' }),
      h('p', { class: 'vs-muted', text: 'Copy any prompt below and paste it into ChatGPT, Claude or Cursor once connected.' })),
    h('div', { class: 'vs-mcp-prompts' }, STARTER_PROMPTS.map((p) => h('div', { class: 'vs-mcp-prompt' },
      h('p', { class: 'vs-mcp-prompt-text', text: `“${p}”` }),
      btn('Copy prompt', { kind: 'quiet', size: 'sm', icon: 'copy', on: { click: () => copyWithFeedback(p, 'Prompt') } })))));

  // ---------- 5. Tools overview ----------
  const toolsCard = h('section', { class: 'vs-mcp-card', attrs: { 'aria-labelledby': 'vs-mcp-tools' } },
    h('div', { class: 'vs-mcp-step-title' },
      h('h2', { attrs: { id: 'vs-mcp-tools' }, text: 'What your AI can do (13 tools)' }),
      h('p', { class: 'vs-muted', text: 'Every generation uses the exact same at-cost prices, PG-13 safety checks and automatic failure refunds as the Studio website.' })),
    h('div', { class: 'vs-mcp-tools' }, TOOL_CARDS.map((t) => h('div', { class: 'vs-mcp-tool' },
      h('div', { class: 'vs-mcp-tool-top' },
        h('code', { class: 'vs-mcp-tool-name', text: t.name }),
        h('span', { class: 'vs-mcp-pill', dataset: { tone: t.tone }, text: t.badge })),
      h('p', { class: 'vs-mcp-tool-desc', text: t.desc })))),
    h('div', { class: 'vs-mcp-foot-links' },
      h('p', { class: 'vs-fine', text: '1 credit = 1 cent ($0.01). Credits are refunded automatically if a video fails or is refused. Adults (18+), PG-13 only.' }),
      h('div', { class: 'vs-actions' },
        linkBtn('See every price', ctx.href('/pricing'), { kind: 'secondary', size: 'sm', data: { vsLink: '' } }),
        linkBtn('Help and rules', ctx.href('/help'), { kind: 'quiet', size: 'sm', data: { vsLink: '' } }))));

  drawKeySection();
  drawTabs();
  drawSetupPanel();

  add(root, h('div', { class: 'vs-wrap vs-mcp' }, hero, keyCard, setupCard, promptsCard, toolsCard));

  ctx.on('wallet', () => {
    if (!ctx.session) { apiKey = null; expiresAt = null; revealKey = false; }
    drawKeySection();
    drawSetupPanel();
  });
  ctx.on('me', drawKeySection);

  return null;
}
