// AGI Studio, the video studio (2026-11-29): the home page. Its one loud moment is the viewfinder at the top: a reel of AI
// video in a camera's frame, its REC timecode running and, beside it, what that many seconds of Seedance 2.5 in 4K cost here
// ($0.09 each: the owner's headline). Then: a prompt to start with, the rate card, every model, the tools, examples, how it
// works, questions.
import { h, add, icon, linkBtn, btn, reduceMotion } from '../ui.js';
import { MODELS, MODEL_GROUPS, modelsIn, ROUTES, RES, TOOLS, TOOL_ORDER, HEADLINE, pickRoute, fromRate, usdText } from '../catalog.js';
import { HERO, REEL } from '../showcase.js';

const RATE = HEADLINE.usd;
const FPS = 24;
const tc = (s) => {
  const f = Math.floor((s % 1) * FPS), t = Math.floor(s);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}:${p(f)}`;
};

export function viewfinder({ video, poster, still = false, label = '' }) {
  const vf = h('div', { class: 'vs-vf' });
  if (still) add(vf, h('img', { class: 'vs-vf-pic', src: poster, alt: label }));
  else {
    const v = h('video', { src: video, poster, muted: true, loop: true, playsInline: true, autoplay: true, preload: 'auto', attrs: { 'aria-label': label, disablepictureinpicture: true } });
    v.defaultMuted = true;
    add(vf, v);
  }
  add(vf, h('div', { class: 'vs-vf-marks', attrs: { 'aria-hidden': 'true' } }, h('i'), h('i'), h('i'), h('i')));
  return vf;
}

export async function render(ctx, route, root) {
  document.title = 'AGI Studio · Seedance 2.5 in 4K for $0.09 a second';
  const still = reduceMotion();
  // the tall cut where the frame is 4:5 (video-studio.css: 900 px and narrower), the wide one elsewhere; it changes over
  // when the window crosses that width (a phone turned, a window resized)
  const narrow = matchMedia('(max-width: 900px)');
  const cut = () => (narrow.matches && HERO.tall ? HERO.tall : HERO);
  const vf = viewfinder({ video: cut().video, poster: cut().poster, still, label: 'Examples of AI video' });
  if (HERO.tall) {
    let shown = cut();
    const swap = () => {
      const c = cut();
      if (c === shown) return;
      shown = c;
      const v = vf.querySelector('video'), pic = vf.querySelector('img.vs-vf-pic');
      if (v) { v.poster = c.poster; v.src = c.video; v.play().catch(() => {}); }
      if (pic) pic.src = c.poster;
    };
    narrow.addEventListener('change', swap);
    ctx.stop(() => narrow.removeEventListener('change', swap));
  }
  const time = h('span', { class: 'vs-num', text: tc(still ? 10 : 0) });
  const cost = h('span', { class: 'vs-osd-cost vs-num', text: `$${(still ? 10 * RATE : 0).toFixed(2)}` });
  const costFor = h('span', { class: 'vs-osd-rate', text: `${still ? 10 : 0} seconds of 4K` });
  add(vf,
    h('div', { class: 'vs-osd vs-osd-tl', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'vs-rec', text: 'REC' }), time),
    h('div', { class: 'vs-osd vs-osd-tr', attrs: { 'aria-hidden': 'true' } }, h('span', { class: 'vs-osd-tag', text: '4K' }), h('span', { class: 'vs-osd-tag', text: 'Seedance 2.5' })),
    h('div', { class: 'vs-osd vs-osd-br', attrs: { 'aria-hidden': 'true' } }, cost, costFor),
    h('p', { class: 'vs-hero-note', text: 'Examples, AI-generated' }));
  const hero = h('section', { class: 'vs-hero', attrs: { 'aria-labelledby': 'vs-h1' } }, vf,
    h('div', { class: 'vs-hero-copy' }, h('div', { class: 'vs-wrap' },
      h('h1', { class: 'vs-title', attrs: { id: 'vs-h1', tabindex: '-1' } }, h('span', { text: 'Seedance 2.5 in 4K.' }), h('span', { class: 'vs-h1-price', text: '$0.09 a second.' })))));
  // the REC counter: the seconds this page has been open, and what that much 4K would cost (it keeps counting, like a camera;
  // the price is for the whole seconds its label says, $0.09 each, so "1 second of 4K" is always $0.09)
  if (!still) {
    const t0 = performance.now();
    let raf = 0;
    let frame = -1;
    const step = (now) => {
      const s = (now - t0) / 1000;
      // written once a film frame (24 a second), not every screen refresh
      const f = Math.floor(s * FPS);
      if (f !== frame) {
        frame = f;
        time.textContent = tc(s);
        const whole = Math.floor(s);
        cost.textContent = `$${(whole * RATE).toFixed(2)}`;
        costFor.textContent = `${whole} second${whole === 1 ? '' : 's'} of 4K`;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    ctx.stop(() => cancelAnimationFrame(raf));
  }

  // start: a prompt straight away
  const ta = h('textarea', { attrs: { rows: '2', maxlength: '15000', 'aria-label': 'Describe your shot', placeholder: 'A lighthouse keeper climbs the stairs at dawn, slow dolly in, 35mm film…' } });
  const go = btn('Generate', { kind: 'primary', size: 'lg', icon: 'sparkle' });
  const goCreate = () => ctx.nav(`${ctx.href('/create')}${ta.value.trim() ? `?prompt=${encodeURIComponent(ta.value.trim().slice(0, 4000))}` : ''}`);
  go.addEventListener('click', goCreate);
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) goCreate(); });
  const start = h('section', { class: 'vs-start' }, h('div', { class: 'vs-wrap' },
    h('p', { class: 'vs-lead', text: `Make video from words, pictures, clips and sound with Seedance 2.5 and six more models. Seedance 2.5 starts at ${usdText(ROUTES.sd25.rate['480p'])} a second: a pay-as-you-go rate, the same for everyone. No subscription required.` }),
    h('div', {},
      h('div', { class: 'vs-prompt-bar' }, ta, go),
      h('div', { class: 'vs-start-meta' },
        h('span', {}, icon('check', { size: 16 }), 'Pay as you go, one rate for everyone'),
        h('span', {}, icon('check', { size: 16 }), 'Credits back if a video fails'),
        h('span', {}, icon('check', { size: 16 }), 'C2PA Content Credentials on every Seedance 2.5 clip')))));

  // the rate card: Seedance 2.5's four sizes, for a length you pick
  const lengths = h('input', { type: 'range', min: '4', max: '30', step: '1', value: '10', attrs: { 'aria-label': 'Length in seconds', id: 'vs-try-len' } });
  const lenOut = h('output', { attrs: { for: 'vs-try-len' }, text: '10 s' });
  const cells = ['480p', '720p', '1080p', '4k'].map((res) => {
    const total = h('span', { class: 'vs-rate-total' });
    const note = h('span', { class: 'vs-rate-note' });
    const cell = h('div', { class: 'vs-rate-cell', dataset: { top: res === '4k' ? '1' : '0' } },
      h('span', { class: 'vs-rate-res', text: RES[res].label }), h('span', { class: 'vs-rate-tag', text: res === '4k' ? 'Ultra HD, H.265' : RES[res].tag }),
      h('span', { class: 'vs-rate-ps' }, usdText(ROUTES.sd25.rate[res]), h('small', { text: 'a second' })), total, note);
    return { res, cell, total, note };
  });
  const showTotals = () => {
    const s = Number(lengths.value);
    lenOut.textContent = `${s} s`;
    for (const c of cells) {
      const p = pickRoute('seedance', { res: c.res, seconds: s, ratio: '16:9', img: 0, vid: 0, aud: 0 }, { down: ctx.down() });
      c.total.textContent = p.route ? `${s} seconds: ${usdText(p.usd, 2)}` : '';
      c.note.textContent = p.route && ROUTES[p.route].per === 'clip' ? 'a flat price for this length' : '';
    }
  };
  lengths.addEventListener('input', showTotals);
  showTotals();
  // every model, in its group: Seedance 2.5 at our price, then the two on Seedance's official API, then the rest
  const models = h('div', { class: 'vs-models' }, MODEL_GROUPS.map((g) => h('div', { class: 'vs-model-group', dataset: { group: g.id } },
    h('p', { class: 'vs-model-group-head' }, h('span', { class: 'vs-model-group-name', text: g.name }), h('span', { text: g.line })),
    modelsIn(g.id).map((id) => {
      const m = MODELS[id];
      const allClip = m.routes.every((r) => ROUTES[r].per === 'clip');
      const price = allClip
        ? h('span', { class: 'vs-model-from' }, `${usdText(Math.min(...m.routes.flatMap((r) => Object.values(ROUTES[r].rate))), 2)} a clip`)
        : h('span', { class: 'vs-model-from' }, h('small', { text: m.routes.every((r) => ROUTES[r].per === 'token') ? 'from ≈' : 'from' }), `${usdText(Math.min(...['480p', '720p', '768p', '1080p', '2k', '4k'].map((r) => fromRate(id, r, 10)).filter((x) => x !== null)))}/s`);
      return h('a', { class: 'vs-model-row', href: `${ctx.href('/create')}?model=${id}`, dataset: { vsLink: '' } },
        h('span', { class: 'vs-model-name' }, m.name, m.group === 'official' ? h('span', { class: 'vs-badge', text: 'Official' }) : null), h('span', { class: 'vs-model-line', text: m.line }), price);
    }))));
  const rates = h('section', { class: 'vs-section', attrs: { 'aria-labelledby': 'vs-rates' } }, h('div', { class: 'vs-wrap' },
    h('div', { class: 'vs-section-head' },
      h('h2', { class: 'vs-h2', attrs: { id: 'vs-rates' }, text: 'The rate card' }),
      h('p', { class: 'vs-lead', text: "What Seedance 2.5 costs a second at each size: our pay-as-you-go rate, the same for everyone. The lowest price for it in 4K that we have found. Every clip comes with C2PA Content Credentials, so you can verify its Seedance origin." })),
    h('div', { class: 'vs-rate' }, cells.map((c) => c.cell)),
    h('div', { class: 'vs-try' }, h('label', { attrs: { for: 'vs-try-len' }, text: 'A shot of' }), lengths, lenOut),
    models,
    h('p', { class: 'vs-fine', text: "1 credit is 1 cent. The two Seedance official models are billed per token at the official price, shown here by about what a second costs. See every size on the prices page." })));

  // the tools
  const tools = h('section', { class: 'vs-section', attrs: { 'aria-labelledby': 'vs-tools' } }, h('div', { class: 'vs-wrap' },
    h('div', { class: 'vs-section-head' },
      h('h2', { class: 'vs-h2', attrs: { id: 'vs-tools' }, text: 'Every way to start a shot' }),
      h('p', { class: 'vs-lead', text: 'From a sentence, a picture, two pictures, a clip whose moves you like, a song, or all of them at once. Then edit it, extend it or take it to 4K.' })),
    h('div', { class: 'vs-tools' }, TOOL_ORDER.map((id) => h('a', { class: 'vs-tool-tile', href: `${ctx.href('/create')}?tool=${id}`, dataset: { vsLink: '' } },
      icon(TOOLS[id].icon, { size: 24 }), h('span', { class: 'vs-h3', text: TOOLS[id].name }), h('p', { text: TOOLS[id].line }))),
      // (2026-12-02) Film Studio (reworked Drama Studio workflow) + Use with your AI (MCP)
      h('a', { class: 'vs-tool-tile vs-tool-wide', href: ctx.href('/film'), dataset: { vsLink: '' } },
        icon('film2', { size: 24 }), h('span', { class: 'vs-h3' }, 'Film Studio', h('span', { class: 'vs-badge', text: 'New' })),
        h('p', { text: 'Make a complete multi-shot film step by step: Script & Production Bible, Cast/Scenes/Props (upload your own photos, clips or voice), Storyboard, and 1-click MP4 export.' })),
      h('a', { class: 'vs-tool-tile vs-tool-wide', href: ctx.href('/mcp'), dataset: { vsLink: '' } },
        icon('plug', { size: 24 }), h('span', { class: 'vs-h3' }, 'Use with your AI (MCP)', h('span', { class: 'vs-badge', text: 'New' })),
        h('p', { text: 'Connect AGI Studio to ChatGPT, Claude, Cursor, Claude Code and more. Let your AI check prices, make Seedance 2.5 4K videos and grab download links using your Studio credits.' })))));

  // examples
  const reel = h('div', { class: 'vs-reel' }, REEL.map((r) => {
    const v = h('video', { src: still ? undefined : r.video, poster: r.poster, muted: true, loop: true, playsInline: true, preload: 'none', attrs: { 'aria-label': r.caption } });
    v.defaultMuted = true;
    const fig = h('figure', {}, h('div', { class: 'vs-vf' }, v), h('figcaption', { text: r.caption }));
    return fig;
  }));
  if (!still && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((list) => {
      for (const e of list) { const v = e.target; if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }
    }, { threshold: 0.4 });
    reel.querySelectorAll('video').forEach((v) => io.observe(v));
    ctx.stop(() => io.disconnect());
  }
  const examples = h('section', { class: 'vs-section', attrs: { 'aria-labelledby': 'vs-ex' } }, h('div', { class: 'vs-wrap' },
    h('div', { class: 'vs-section-head' },
      h('h2', { class: 'vs-h2', attrs: { id: 'vs-ex' }, text: 'Photoreal, animated, anything between' }),
      h('p', { class: 'vs-lead', text: 'Examples of AI video by the AGI team. Yours start with a sentence.' })),
    reel));

  // how it works (a real sequence)
  const how = h('section', { class: 'vs-section', attrs: { 'aria-labelledby': 'vs-how' } }, h('div', { class: 'vs-wrap' },
    h('div', { class: 'vs-section-head' }, h('h2', { class: 'vs-h2', attrs: { id: 'vs-how' }, text: 'How it works' })),
    h('ol', { class: 'vs-steps' },
      h('li', {}, h('span', { class: 'vs-h3', text: 'Add credits' }), h('p', { text: 'Connect your wallet and send USDG on Robinhood Chain, from $1. 1 credit is 1 cent. $AGI holders get free credits every month.' })),
      h('li', {}, h('span', { class: 'vs-h3', text: 'Set up the shot' }), h('p', { text: 'Describe it, attach pictures, a clip or a sound, pick a model, size and length. The price is on the Generate button before you press it.' })),
      h('li', {}, h('span', { class: 'vs-h3', text: 'Watch and download' }), h('p', { text: 'Most videos take 3 to 15 minutes. Keep working while they render. If one can’t be made, its credits come back.' })))));

  const keep = ctx.info?.keepDays || 14;
  const faq = h('section', { class: 'vs-section', attrs: { 'aria-labelledby': 'vs-faq' } }, h('div', { class: 'vs-wrap' },
    h('div', { class: 'vs-section-head' }, h('h2', { class: 'vs-h2', attrs: { id: 'vs-faq' }, text: 'Questions' })),
    h('div', { class: 'vs-faq' }, [
      ['Why is it this cheap?', 'Every model is sold at what it costs AGI Studio, rounded up to the next cent: pay as you go, at the same rate for everyone. No subscription required, and no markup. For Seedance 2.5 and MiniMax H3, AGI Studio also picks the cheapest way to make your exact shot.'],
      ["What's the difference between Seedance 2.5 and Seedance official?", `${MODELS.seedance.name} is AGI Studio's lowest price for Seedance 2.5, billed by the second. ${MODELS['seedance-pro'].name} and ${MODELS['seedance-flash'].name} run on Seedance's official API, billed per token at the official price: they cost more, and they make drafts and edit clips.`],
      ['Will 4K play in my browser?', '4K comes as H.265 (HEVC). It plays in Safari on iPhone and Mac, and in Chrome or Edge on most recent computers. If yours can’t play it, download it, or pick 1080p.'],
      ['What can I upload?', 'Pictures (JPEG, PNG, WebP), clips (MP4, MOV, WebM, 2 to 30 seconds) and sounds (MP3, WAV, M4A, OGG, 2 to 30 seconds), as files or by their public https link. An AI safety check looks at each one first. A real person only with their OK, never a famous person, never anyone under 18.'],
      ['How long are my videos kept?', `${keep} days from when they finish. Download the ones you want to keep.`],
      ['What if a video fails?', 'Its credits come back to you by themselves, including when the safety check refuses it.'],
      ['How can people tell it was made with Seedance?', 'Every Seedance 2.5 clip comes with C2PA Content Credentials, signed by its maker, so anyone can verify its Seedance origin: drop the file on contentcredentials.org/verify. AGI Studio keeps those clips byte for byte, so the credentials stay valid. Clips without them get AGI Studio’s own hidden “AI-generated” tag.'],
      ['Who owns what I make?', 'You download it and post it where you like. Label it as AI-made wherever you post it.'],
    ].map(([q, a]) => h('details', {}, h('summary', { text: q }), h('p', { text: a })))),
    h('div', { class: 'vs-actions' }, linkBtn('See every price', ctx.href('/pricing'), { data: { vsLink: '' } }), linkBtn('Rules and help', ctx.href('/help'), { kind: 'quiet', data: { vsLink: '' } }))));

  add(root, hero, start, rates, tools, examples, how, faq);
  return null;
}
