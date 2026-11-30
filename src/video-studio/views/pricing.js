// AGI Studio, the video studio (2026-11-29): every price. The owner's choice, "Everything at cost": a clip's credits are what
// it costs AGI Studio, rounded up to the next cent (1 credit = 1 cent). A model sold through more than one route shows its
// cheapest; for a token-priced one (the two Seedance official models) its price a second without a reference clip. Grouped
// as the model picker groups them (2026-11-30: Seedance 2.5 at our price apart from Seedance official).
import { h, add, btn, linkBtn } from '../ui.js';
import { MODELS, MODEL_GROUPS, modelsIn, ROUTES, RES, RES_ORDER, UPSCALE, pickRoute, fromRate, usdText, secondsAt } from '../catalog.js';
import { creditsText, usd } from '../words.js';

export async function render(ctx, route, root) {
  document.title = 'Prices · AGI Studio';
  const cols = RES_ORDER;
  const cell = (id, res) => {
    const m = MODELS[id];
    const ids = m.routes.filter((x) => ROUTES[x].res.includes(res));
    if (!ids.length) return h('td', { class: 'vs-none', text: '–' });
    if (ids.every((x) => ROUTES[x].per === 'clip')) {
      const s = secondsAt(id, res);
      return h('td', { class: 'vs-num' }, `${usdText(Math.min(...ids.map((x) => ROUTES[x].rate[res])), 2)}`, h('small', { text: `a clip, ${s.min}–${s.max} s` }));
    }
    const each = fromRate(id, res, 10);
    const token = ids.every((x) => ROUTES[x].per === 'token');
    return h('td', { class: 'vs-num' }, `${token ? '≈ ' : ''}${usdText(each)}`, h('small', { text: 'a second' }));
  };
  const table = h('div', { class: 'vs-table-wrap' }, h('table', { class: 'vs-table' },
    h('caption', { class: 'vs-sr', text: 'Price a second for each model and size' }),
    h('thead', {}, h('tr', {}, h('th', { attrs: { scope: 'col' }, text: 'Model' }), cols.map((r) => h('th', { attrs: { scope: 'col' }, text: RES[r].label })), h('th', { attrs: { scope: 'col' }, text: 'Length' }))),
    h('tbody', {}, MODEL_GROUPS.flatMap((g) => [
      h('tr', { class: 'vs-table-group' }, h('th', { attrs: { scope: 'rowgroup', colspan: String(cols.length + 2) } }, g.name, h('small', { text: g.line }))),
      ...modelsIn(g.id).map((id) => {
        const all = MODELS[id].routes.map((x) => ROUTES[x]);
        return h('tr', {}, h('th', { attrs: { scope: 'row' } }, MODELS[id].name, h('small', { text: MODELS[id].line })), cols.map((r) => cell(id, r)),
          h('td', { class: 'vs-num', text: `${Math.min(...all.map((x) => x.min))}–${Math.max(...all.map((x) => x.max))} s` }));
      }),
    ]),
    h('tr', {}, h('th', { attrs: { scope: 'row' } }, 'Upscale', h('small', { text: 'Any of your videos, sharper at a bigger size' })),
      cols.map((r) => (UPSCALE.rate[r] ? h('td', { class: 'vs-num' }, usdText(UPSCALE.rate[r]), h('small', { text: 'a second' })) : h('td', { class: 'vs-none', text: '–' }))),
      h('td', { class: 'vs-num', text: `up to ${UPSCALE.maxSeconds} s` })))));

  // a few whole shots, as people make them
  const examples = [
    ['seedance', '4k', 5], ['seedance', '4k', 10], ['seedance', '1080p', 15], ['seedance', '720p', 30], ['minimax', '768p', 10], ['magi', '1080p', 10], ['wan', '480p', 10], ['seedance-pro', '480p', 10],
  ].map(([m, res, s]) => {
    const p = pickRoute(m, { res, seconds: s, ratio: '16:9', img: 0, vid: 0, aud: 0, draft: m === 'seedance-pro' && res === '480p' }, { down: ctx.down() });
    return p.route ? h('tr', {}, h('th', { attrs: { scope: 'row' } }, `${MODELS[m].name}${m === 'seedance-pro' && res === '480p' ? ' draft' : ''}`), h('td', { class: 'vs-num', text: `${RES[res].label}, ${s} s` }),
      h('td', { class: 'vs-num', text: creditsText(p.credits) }), h('td', { class: 'vs-num', text: usd(p.credits) })) : null;
  });
  const shots = h('div', { class: 'vs-table-wrap' }, h('table', { class: 'vs-table' },
    h('caption', { class: 'vs-sr', text: 'What whole shots cost' }),
    h('thead', {}, h('tr', {}, ['Model', 'Shot', 'Credits', 'Dollars'].map((t) => h('th', { attrs: { scope: 'col' }, text: t })))),
    h('tbody', {}, examples)));

  const free = ctx.info?.freeCredits || { 2: 100, 3: 400 };
  add(root, h('div', { class: 'vs-wrap' },
    h('div', { class: 'vs-page-head' }, h('div', {}, h('h1', { class: 'vs-title', text: 'Prices', attrs: { tabindex: '-1' } }),
      h('p', { class: 'vs-lead', text: `Pay as you go, at the same rate for everyone: every model at what it costs us, rounded up to the next cent. Seedance 2.5 starts at ${usdText(ROUTES.sd25.rate['480p'])} a second. 1 credit is 1 cent. No subscription required.` })),
    h('div', { class: 'vs-actions' }, btn('Add credits', { kind: 'primary', icon: 'plus', on: { click: () => ctx.buyCredits() } }))),
    table,
    h('p', { class: 'vs-fine', text: `For Seedance 2.5 and MiniMax H3, AGI Studio picks the cheapest way to make your exact shot: a long 720p Seedance clip can cost less a second than a short one. The Seedance official models (${MODELS['seedance-pro'].name} and ${MODELS['seedance-flash'].name}) are billed per token at the official price (≈): a reference clip makes them cost less a second but adds its own seconds, and an edit is billed for your clip going in and the new one coming out. Every Seedance 2.5 clip comes with C2PA Content Credentials, so you can verify its Seedance origin. Generate always shows the exact price first.` }),
    h('section', { class: 'vs-section' },
      h('h2', { class: 'vs-h2', text: 'What whole shots cost' }), shots),
    h('section', { class: 'vs-section' },
      h('h2', { class: 'vs-h2', text: 'Credits' }),
      h('div', { class: 'vs-cols' },
        h('div', {}, h('h3', { class: 'vs-h3', text: 'Buy with USDG' }), h('p', { text: 'Send any amount from $1 in USDG on Robinhood Chain from your own wallet app, then press “Check my payment”. Every cent becomes a credit.' })),
        h('div', {}, h('h3', { class: 'vs-h3', text: 'Holders get free credits' }), h('p', { text: `Crush (10,000+ $AGI) gets ${free[2]} free credits a month and Soulmate (1,000,000+) ${free[3]}. A thank-you for holding, not an investment. Not financial advice.` })),
        h('div', {}, h('h3', { class: 'vs-h3', text: 'Failed? Credits come back' }), h('p', { text: "If a video can't be made, or the safety check refuses it, its credits come back by themselves. Credits have no cash value and can't be withdrawn, sold or refunded." }))),
      h('div', { class: 'vs-actions' }, linkBtn('Start making', ctx.href('/create'), { kind: 'primary', icon: 'sparkle', data: { vsLink: '' } }), linkBtn('Rules and help', ctx.href('/help'), { kind: 'quiet', data: { vsLink: '' } })))));
  return null;
}
