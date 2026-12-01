// AGI Studio, the video studio (2026-11-29): Help. Answers about making videos and paying for them, the rules, and a way to
// reach a person: support tickets (the studio's own, kept with the wallet; a person on the team answers at /studio/mod).
import { h, add, put, btn, linkBtn, busy, dialog, say, toast } from '../ui.js';
import { UPLOADS, MODELS, MAX_REFS, EDIT, ROUTES, usdText } from '../catalog.js';
import { errorText, TICKET_TOPICS, TICKET_STATUS, ago } from '../words.js';

const BODY_MAX = 1000;

export async function render(ctx, route, root) {
  document.title = 'Help · AGI Studio';
  const keep = ctx.info?.keepDays || 14;
  const free = ctx.info?.freeCredits || { 2: 100, 3: 400 };
  const qa = (list) => h('div', { class: 'vs-faq' }, list.map(([q, a]) => h('details', {}, h('summary', { text: q }), ...[].concat(a).map((p) => h('p', { text: p })))));
  const making = qa([
    ['Which model should I pick?', [
      `${MODELS.seedance.name} for the best motion and real-looking people, up to 4K, at AGI Studio's lowest price. ${MODELS['seedance-pro'].name} when you want to see a cheap 480p draft first, or to edit a clip. ${MODELS.minimax.name} for the cheapest seconds and for start and end frames. ${MODELS.magi.name} for Full HD at a low price, ${MODELS.wan.name} for very long, detailed prompts.`,
      'Every model shows its price a second at each size, and the Generate button shows the exact price of your shot before you press it.']],
    ['What’s the difference between Seedance 2.5 and Seedance official?', [
      `${MODELS.seedance.name} is AGI Studio's lowest price for Seedance 2.5: from ${usdText(ROUTES.sd25.rate['480p'])} a second, up to 4K for ${usdText(ROUTES.sd25.rate['4k'])} a second, billed by the second.`,
      `${MODELS['seedance-pro'].name} and ${MODELS['seedance-flash'].name} run on Seedance's official API and are billed per token at the official price. They cost more, and they make drafts (${MODELS['seedance-pro'].name}) and edit clips (both).`]],
    ['How do I write a good prompt?', [
      'Say who or what is in the shot, where it is, what happens, how the camera moves, the light and the mood. One shot at a time works better than a whole story.',
      'The Shot builder under the prompt adds camera, light, lens and look phrases for you.']],
    ['What do @image1, @video1 and @audio1 mean?', [
      'They point at what you attached, in order: @image1 is your first picture, @video2 your second clip, @audio1 your first sound. Tap an attachment’s tag to put it in your prompt, like “@image1 wears the jacket from @image2, dancing to @audio1”.']],
    ['How do References work?', [
      `References takes pictures, clips and sounds together, as many as the model does: ${MODELS.seedance.name} takes up to ${MAX_REFS.img} pictures, ${MAX_REFS.vid} clips and ${MAX_REFS.aud} sounds. Pick or drop several at once, paste a picture, or paste a public https link to a file.`,
      `Reference clips together, and sounds together, can be ${MAX_REFS.vidSeconds} seconds long at most.`]],
    ['How do I edit a video?', [
      `Pick Edit, then one of your videos (or upload a clip, or paste its link), ${EDIT.minSeconds} to ${EDIT.maxSeconds} seconds long. Say what to change, like “Replace the person in @video1 with @image1” or “Add falling snow”, and attach pictures or sounds if you like.`,
      `The new video keeps your clip's length and shape. ${MODELS['seedance-pro'].name} and ${MODELS['seedance-flash'].name} edit clips; an edit is billed for your clip going in and the new one coming out.`]],
    ['How do Extend and Upscale work?', [
      'Extend continues one of your videos from its last frame: describe what happens next. Upscale makes one of your videos (or a clip you upload, up to 60 seconds) sharper at 720p, 1080p, 2K or 4K. Both are on every finished video.']],
    // (2026-12-01) Canvas
    ['What is Canvas?', [
      'Where you make a whole film. It has two modes, switched at the top of a board. Simple: add pictures or videos of who’s in it (or nothing), say what happens, pick a length, and press Make my film. AGI-1 writes the shots, makes every one and puts them together into one video; you just wait for it.',
      'Pro: the same film as a board of cards (pictures, videos, sounds, characters and notes) wired into shots, each made with the same tools, models and prices as Create. Put finished shots on the timeline, play them back to back, and export them as one MP4, free. A film made in Simple mode opens in Pro as its board, to change anything.']],
    ['How do I wire cards together?', [
      'Drag the dot on a card’s right onto a shot, or onto one of its inputs. On a phone, tap the dot, then tap the shot. To take a wire off, tap it, then its ×.',
      'A character wired into a shot sends all its pictures, videos and voice, so they look and sound the same in every shot, and @Name in the shot’s words means them. Rename the character and @Name changes in every shot and note with it.']],
    ['What does Plan it do?', [
      'Describe a short film (or pick a kind and roll the dice for an idea) and AGI-1 writes its shots: a frame on your board with its main character, a note and one shot each, in order on the timeline. Choose how many shots (up to 20, 3 minutes in all), how long each is, the resolution and aspect ratio, and how detailed each shot’s words are.',
      'Cuts makes the shots side by side; One take starts each shot on the last frame of the one before, so the film flows without a cut (it’s made one shot after another, so it takes longer). Nothing is made or charged until you press Generate or Generate all, and you can change every shot first. You can plan 30 films a day.']],
    ['What does Generate all do?', [
      'It lists every shot on the board, by its frame, with a box each: the ones not made yet are ticked. Untick the ones you don’t want, tick a made one for a new take, and the total updates as you go. A shot made from another starts once that one is made, while the page is open; up to 4 are made at a time.']],
    ['How does Export MP4 work?', [
      `It joins the timeline’s finished shots into one MP4, free: up to 24 clips and 3 minutes. Shots of the same model, size and shape join in seconds; others are made alike first (into the first shot’s frame, up to 1080p), which takes longer. The film is kept 2 days after it’s made: it downloads as soon as it’s ready.`]],
    ['Are my boards saved?', [
      `Every change is saved to your wallet a moment later, so a board opens on any device you connect from. You can have 50 boards. Files you add to a board are kept 14 days after you last change it; its videos, ${keep} days like all your videos.`]],
    ['What’s a draft?', [
      `With ${MODELS['seedance-pro'].name}, “Draft first” makes a quick 480p take. If you like it, “Make it 720p” or “Make it 1080p” renders that very shot in HD, within a day.`]],
    ['Why won’t my 4K video play?', [
      '4K comes as H.265 (HEVC). It plays in Safari on iPhone and Mac and in Chrome or Edge on most recent computers. If yours can’t, download it and open it in a player like VLC, or make the shot in 1080p.']],
    ['How long does a video take, and how long is it kept?', [
      `Most take 3 to 15 minutes; you can close the page and come back. Finished videos are kept ${keep} days: download the ones you want to keep. What you upload is kept 2 days, to make your shots.`]],
    ['What can I upload?', [
      `Pictures: JPEG, PNG or WebP, under ${Math.round(UPLOADS.image.maxBytes / 1e6)} MB. Clips: MP4, MOV or WebM, ${UPLOADS.video.minSeconds} to ${UPLOADS.video.maxSeconds} seconds, under ${Math.round(UPLOADS.video.maxBytes / 1e6)} MB. Sounds: MP3, WAV, M4A or OGG, ${UPLOADS.audio.minSeconds} to ${UPLOADS.audio.maxSeconds} seconds. An AI safety check looks at each one first.`,
      'Instead of a file, you can paste a public https link to one: AGI Studio fetches it and checks it the same way.']],
    ['How can I prove a video was made with Seedance?', [
      'Every Seedance 2.5 clip comes with C2PA Content Credentials, signed by its maker, so you can verify its Seedance origin: download the video and drop it on contentcredentials.org/verify. A finished video that has them says “Content Credentials” under it.',
      'AGI Studio keeps those clips byte for byte, so the credentials stay valid. If you edit or re-encode a video, they may no longer verify.']],
  ]);
  const money = qa([
    ['How do credits work?', [
      '1 credit is 1 cent. Every model is sold at what it costs AGI Studio, rounded up to the next cent: pay as you go, at the same rate for everyone. You pay for each video before it’s made, and only for videos you make. No subscription required.']],
    ['How do I buy credits?', [
      'Press + next to your credits. Send USDG on Robinhood Chain from your connected wallet, in your own wallet app, to the address shown, then press “Check my payment”. Any amount from $1 counts. AGI Studio never asks your wallet to send anything.']],
    ['What if a video fails?', [
      'If it can’t be made, or the safety check refuses it, its credits come back by themselves. A video you delete doesn’t give its credits back.']],
    ['Do $AGI holders get anything?', [
      `Crush (10,000+ $AGI held, or burned for messages) gets ${free[2]} free credits a month and Soulmate (1,000,000+) ${free[3]}. A thank-you for holding, not an investment. Not financial advice.`]],
    ['Can I get my credits back as money?', [
      'No. Credits have no cash value: they can’t be withdrawn, sold or refunded. Never buy credits from anyone: nobody from AGI Studio will ever ask you to send credits or money.']],
  ]);
  const rules = h('ul', { class: 'vs-rules' }, [
    ['Adults only, PG-13.', 'You must be 18 or older. Nothing sexual, no gore, no hate.'],
    ['Real people only with their OK.', 'A picture or clip of a real person only if it’s you or an adult who said yes. Never a famous person, never anyone under 18.'],
    ['Your own work, or work you may use.', 'No well-known characters or brand mascots, and no uploads you have no right to use.'],
    ['Everything is checked.', 'An AI safety check looks at prompts, uploads and finished videos. What breaks the rules is refused, and its credits come back.'],
    ['AI-made, and labeled.', 'Every Seedance 2.5 clip carries its maker’s C2PA Content Credentials; clips without them carry AGI Studio’s hidden “AI-generated” tag. Label your posts as AI-made too.'],
    ['What’s kept.', `Your videos for ${keep} days, your uploads for 2 days (on a Canvas board, 14 days after you last change it), your boards, your credits, your support tickets, and a scrambled code of your wallet (never its address).`],
    ['Not financial advice.', 'Nothing here is.'],
  ].map(([b, t]) => h('li', {}, h('strong', { text: b }), ` ${t}`)));

  // ---------- support tickets ----------
  const box = h('div', { class: 'vs-tickets' });
  const newBtn = btn('Write to the team', { kind: 'primary', icon: 'plus' });
  newBtn.addEventListener('click', () => newTicket(ctx, { onDone: load }));
  async function load() {
    if (!ctx.session) {
      put(box, h('p', { class: 'vs-muted', text: 'Tickets are kept with your wallet. Connect it to write to the team and see their answers.' }),
        btn('Connect wallet', { icon: 'wallet', on: { click: () => ctx.connect() } }));
      return;
    }
    put(box, h('p', { class: 'vs-muted', text: 'Loading your tickets…' }));
    const r = await ctx.act('vid-tickets');
    if (!ctx.alive()) return;
    if (!r.ok) { put(box, h('p', { class: 'vs-note', dataset: { kind: 'bad' }, text: errorText(r.data) })); return; }
    const list = r.data.tickets || [];
    if (!list.length) { put(box, h('p', { class: 'vs-muted', text: 'No tickets yet. If something went wrong with a payment, a video or your wallet, write to the team: a person answers.' })); return; }
    put(box, h('ul', { class: 'vs-ticket-list' }, list.map((t) => {
      const b = h('button', { type: 'button', class: 'vs-ticket', dataset: { unread: t.unread ? '1' : '0' } },
        h('span', { class: 'vs-ticket-top' }, h('strong', { text: TICKET_TOPICS[t.topic] || 'Support ticket' }), h('span', { class: 'vs-hint', text: ago(t.updated || t.created) })),
        h('span', { class: 'vs-ticket-first', text: t.first }),
        h('span', { class: 'vs-ticket-status', dataset: { status: t.status }, text: t.unread ? 'New answer' : TICKET_STATUS[t.status] || '' }));
      b.addEventListener('click', () => thread(ctx, t.id, { onChange: load }));
      return h('li', {}, b);
    })));
  }

  add(root, h('div', { class: 'vs-wrap vs-help' },
    h('div', { class: 'vs-page-head' }, h('div', {}, h('h1', { class: 'vs-title', text: 'Help', attrs: { tabindex: '-1' } }),
      h('p', { class: 'vs-lead', text: 'Answers about making videos and paying for them, the rules, and a way to reach a person.' }))),
    h('section', { class: 'vs-help-sec', attrs: { 'aria-labelledby': 'vs-help-make' } }, h('h2', { class: 'vs-h2', attrs: { id: 'vs-help-make' }, text: 'Making videos' }), making),
    h('section', { class: 'vs-help-sec', attrs: { 'aria-labelledby': 'vs-help-money' } }, h('h2', { class: 'vs-h2', attrs: { id: 'vs-help-money' }, text: 'Credits and prices' }), money,
      h('div', { class: 'vs-actions' }, linkBtn('See every price', ctx.href('/pricing'), { kind: 'quiet', data: { vsLink: '' } }))),
    h('section', { class: 'vs-help-sec', attrs: { 'aria-labelledby': 'vs-help-rules' } }, h('h2', { class: 'vs-h2', attrs: { id: 'vs-help-rules' }, text: 'The rules' }), rules),
    h('section', { class: 'vs-help-sec', attrs: { id: 'support', 'aria-labelledby': 'vs-help-team' } },
      h('h2', { class: 'vs-h2', attrs: { id: 'vs-help-team' }, text: 'Write to the team' }),
      h('div', { class: 'vs-help-team-head' },
        h('p', { class: 'vs-muted', text: 'A person on the AGI Studio team reads it and answers here. Never write a seed phrase, a private key or a password: nobody from AGI Studio will ever ask for one, or ask you to send money or sign anything.' }), newBtn),
      box,
      h('p', { class: 'vs-fine' }, 'Or find us on ', h('a', { href: 'https://x.com/agi1dotapp', target: '_blank', rel: 'noopener noreferrer', text: 'X @agi1dotapp' }),
        ' and ', h('a', { href: 'https://t.me/agi2dotapp', target: '_blank', rel: 'noopener noreferrer', text: 'Telegram' }), '. The team answers support questions only in tickets.'))));
  ctx.on('wallet', load);
  await load();
  if (route.q.get('ticket') && /^[A-Za-z0-9_-]{22}$/.test(route.q.get('ticket'))) thread(ctx, route.q.get('ticket'), { onChange: load });
  if (route.q.has('new') && ctx.session) newTicket(ctx, { topic: route.q.get('new'), onDone: load });
  return null;
}

// a message box with its count
function writeBox({ label, placeholder, rows = 4 }) {
  const id = `vs-msg-${Math.random().toString(36).slice(2)}`;
  const input = h('textarea', { class: 'vs-input vs-textarea', attrs: { id, rows: String(rows), maxlength: String(BODY_MAX), placeholder, spellcheck: 'true' } });
  const n = h('span', { class: 'vs-hint vs-num', text: `0 / ${BODY_MAX}` });
  input.addEventListener('input', () => { n.textContent = `${[...input.value].length} / ${BODY_MAX}`; });
  const err = h('p', { class: 'vs-note', attrs: { role: 'alert' }, hidden: true });
  return {
    node: h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('label', { class: 'vs-label', attrs: { for: id }, text: label }), n), input, err),
    input, err,
    clear() { input.value = ''; n.textContent = `0 / ${BODY_MAX}`; say(err, ''); },
  };
}

async function newTicket(ctx, { topic = null, onDone = null } = {}) {
  if (!(await ctx.requireAdult()) || !(await ctx.requireWallet())) return;
  const d = dialog({ title: 'Write to the team', sub: 'A person reads it and answers here, in Help.', size: 'md' });
  let picked = Object.hasOwn(TICKET_TOPICS, topic) ? topic : null;
  const chips = h('div', { class: 'vs-filters', attrs: { role: 'radiogroup', 'aria-label': 'What’s it about?' } });
  const drawChips = () => put(chips, Object.entries(TICKET_TOPICS).map(([k, label]) => {
    const b = h('button', { type: 'button', class: 'vs-chip', text: label, attrs: { role: 'radio', 'aria-checked': String(picked === k) } });
    b.addEventListener('click', () => { picked = k; drawChips(); say(topicErr, ''); });
    return b;
  }));
  drawChips();
  const topicErr = h('p', { class: 'vs-note', attrs: { role: 'alert' }, hidden: true });
  const w = writeBox({ label: 'What happened?', placeholder: 'What you did and what you saw. A transaction’s link, or which video, helps.', rows: 6 });
  const send = btn('Send to the team', { kind: 'primary', icon: 'right' });
  add(d.body, h('div', { class: 'vs-field' }, h('div', { class: 'vs-field-head' }, h('span', { class: 'vs-label', text: 'What’s it about?' })), chips, topicErr), w.node,
    h('p', { class: 'vs-fine', text: 'Never a seed phrase, a private key or a password: it isn’t sent. We never ask you to send money, sign anything or connect your wallet to another site.' }));
  d.setFoot(btn('Cancel', { kind: 'quiet', on: { click: () => d.close() } }), send);
  send.addEventListener('click', () => {
    say(topicErr, ''); say(w.err, '');
    if (!picked) { say(topicErr, errorText({ error: 'ticket_topic' }), 'bad'); return; }
    if (!w.input.value.trim()) { say(w.err, errorText({ error: 'ticket_empty' }), 'bad'); w.input.focus(); return; }
    busy(send, 'Sending…', async () => {
      const r = await ctx.act('vid-ticket-open', { topic: picked, body: w.input.value });
      const x = r.data || {};
      if (r.ok && x.ok) {
        d.close();
        toast('Sent to the team. Their answer shows here, in Help.', 'good');
        onDone?.();
        if (x.id) thread(ctx, x.id, { onChange: onDone });
        return;
      }
      if (x.error === 'secret') w.clear();
      say(x.error === 'ticket_topic' ? topicErr : w.err, errorText(x), 'bad');
    });
  });
}

function thread(ctx, id, { onChange = null } = {}) {
  const d = dialog({ title: 'Support ticket', sub: 'Loading…', size: 'md' });
  const titleEl = d.el.querySelector('.vs-dlg-title');
  const subEl = d.el.querySelector('.vs-dlg-sub');
  const list = h('ol', { class: 'vs-msgs', attrs: { 'aria-live': 'polite' } });
  const w = writeBox({ label: 'Add to it', placeholder: 'Anything to add? The team sees it here.', rows: 3 });
  const send = btn('Send', { kind: 'primary', icon: 'right' });
  const close = btn('Close the ticket', { kind: 'quiet', icon: 'check' });
  const compose = h('div', {}, w.node, h('div', { class: 'vs-actions vs-actions-end' }, close, send));
  const closedNote = h('p', { class: 'vs-note', hidden: true });
  add(d.body, list, compose, closedNote);
  let ticket = null, changed = false;
  const draw = () => {
    titleEl.textContent = TICKET_TOPICS[ticket.topic] || 'Support ticket';
    subEl.textContent = `${TICKET_STATUS[ticket.status] || ''}, opened ${ago(ticket.created)}`;
    put(list, (ticket.msgs || []).map((m) => h('li', { class: 'vs-msg', dataset: { team: m.team ? '1' : '0' } },
      h('p', { class: 'vs-msg-who' }, h('strong', { text: m.team ? 'AGI Studio support' : 'You' }), h('span', { class: 'vs-hint', text: ago(m.at) })),
      h('p', { class: 'vs-msg-body', text: m.body }))));
    const closed = ticket.status === 'closed';
    compose.hidden = closed;
    say(closedNote, closed ? 'This ticket is closed. Need more help? Write to the team again.' : '');
  };
  async function load() {
    const r = await ctx.act('vid-ticket', { ticket: id });
    if (!d.el.open) return;
    if (!r.ok || !r.data?.ticket) { put(list, h('li', { class: 'vs-note', text: errorText(r.data) })); subEl.textContent = ''; compose.hidden = true; return; }
    ticket = r.data.ticket;
    draw();
  }
  send.addEventListener('click', () => {
    say(w.err, '');
    if (!w.input.value.trim()) { say(w.err, errorText({ error: 'ticket_empty' }), 'bad'); return; }
    busy(send, 'Sending…', async () => {
      const r = await ctx.act('vid-ticket-say', { ticket: id, body: w.input.value });
      if (r.ok && r.data?.ticket) { ticket = r.data.ticket; changed = true; w.clear(); draw(); toast('Sent to the team', 'good'); return; }
      if (r.data?.error === 'secret') w.clear();
      say(w.err, errorText(r.data), 'bad');
    });
  });
  let armed = false;
  close.addEventListener('click', () => {
    if (!armed) { armed = true; close.lastChild.textContent = 'Press again to close it'; setTimeout(() => { armed = false; close.lastChild.textContent = 'Close the ticket'; }, 5000); return; }
    busy(close, 'Closing…', async () => {
      const r = await ctx.act('vid-ticket-close', { ticket: id });
      if (r.ok && r.data?.ticket) { ticket = r.data.ticket; changed = true; draw(); toast('Ticket closed'); return; }
      say(w.err, errorText(r.data), 'bad');
    });
  });
  load();
  const timer = setInterval(() => { if (document.visibilityState === 'visible' && ticket && ticket.status !== 'closed') load(); }, 30_000);
  d.done.then(() => { clearInterval(timer); if (changed || ticket?.unread !== undefined) onChange?.(); });
}
