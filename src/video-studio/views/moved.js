// AGI Studio, the video studio (2026-11-29): an address from AGI Studio before it was a video studio (an influencer, a 3D
// model). The owner's choice, "Replace them, keep the data": nothing was deleted, credits carried over, and the page says so.
import { h, add, linkBtn } from '../ui.js';
import { HEADLINE, usdText } from '../catalog.js';

export async function render(ctx, route, root) {
  document.title = 'AGI Studio is a video studio now';
  add(root, h('section', { class: 'vs-wrap vs-moved' },
    h('div', { class: 'vs-moved-card' },
      h('p', { class: 'vs-hint', text: 'This link was part of the old AGI Studio' }),
      h('h1', { class: 'vs-title', text: 'AGI Studio makes videos now.', attrs: { tabindex: '-1' } }),
      h('p', { class: 'vs-lead', text: `Influencers, photos and 3D models aren’t made here any more. Instead: Seedance 2.5 in 4K for ${usdText(HEADLINE.usd)} a second, and six more video models, all at cost.` }),
      h('p', { class: 'vs-muted', text: 'Your credits carried over, and nothing of yours was deleted. If you need something you made before, write to the team.' }),
      h('div', { class: 'vs-actions' },
        linkBtn('Make a video', ctx.href('/create'), { kind: 'primary', size: 'lg', icon: 'sparkle', data: { vsLink: '' } }),
        linkBtn('Write to the team', `${ctx.href('/help')}#support`, { size: 'lg', data: { vsLink: '' } })))));
  return null;
}
