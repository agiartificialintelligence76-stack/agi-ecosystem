// AGI Film Studio (2026-12-03): 1:1 Project Memory modal & Clip Takes History overlay.
// Strictly DOM-built via ui.js (never innerHTML or inline style="..." attributes).
import { h, add, put, icon, btn, dialog, toast } from '../ui.js';
import { clock, resLabel, num } from '../words.js';
import { posterUrl, videoUrl } from '../media.js';
import { goFullscreen } from './player.js';

// 1:1 Project Memory modal: persistent project-wide creative constraints injected into every Drama Agent turn
export function openMemoryModal(api, { onSaved = null } = {}) {
  const f = api.doc().film || {};
  let enabled = f.memoryOn !== false;
  const d = dialog({ title: 'Project memory', sub: 'Add persistent creative rules for this project. Every Drama Agent turn follows this memory automatically.', size: 'md', cls: 'cvf-mem-dlg' });

  const statusPill = h('span', { class: 'cvf-mem-state', dataset: { on: enabled ? '1' : '0' }, text: enabled ? 'Enabled' : 'Paused' });
  const ta = h('textarea', {
    class: 'vs-input cvf-mem-ta',
    attrs: {
      rows: '7',
      maxlength: '4000',
      placeholder: 'For example:\n- Sora always wears a dark charcoal wool coat and silver locket.\n- Keep visuals grounded 35mm handheld with warm tungsten lighting.\n- Keep spoken lines under 8 words with sharp subtext.',
      'aria-label': 'Project memory content',
    },
  });
  ta.value = f.memory || '';
  const counter = h('span', { class: 'vs-hint vs-num' });
  const paintCount = () => { counter.textContent = `${num(ta.value.length)} / 4,000 characters`; };
  ta.addEventListener('input', paintCount);
  paintCount();

  const pauseBtn = btn(enabled ? 'Pause' : 'Enable', { kind: 'secondary', size: 'sm' });
  pauseBtn.addEventListener('click', () => {
    enabled = !enabled;
    statusPill.textContent = enabled ? 'Enabled' : 'Paused';
    statusPill.dataset.on = enabled ? '1' : '0';
    put(pauseBtn, h('span', { text: enabled ? 'Pause' : 'Enable' }));
  });

  const delBtn = btn('Delete', { kind: 'danger', size: 'sm' });
  delBtn.addEventListener('click', () => {
    api.setFilm({ memory: '', memoryOn: true });
    toast('Project memory cleared', 'info');
    onSaved?.();
    d.close();
  });

  const saveBtn = btn('Save', { kind: 'primary', size: 'sm', icon: 'check' });
  saveBtn.addEventListener('click', () => {
    api.setFilm({ memory: ta.value.trim().slice(0, 4000), memoryOn: enabled });
    toast(enabled ? 'Project memory saved' : 'Project memory paused & saved', 'good');
    onSaved?.();
    d.close();
  });

  add(d.body,
    h('div', { class: 'cvf-mem-head-row' }, h('span', { class: 'vs-label', text: 'Memory content' }), statusPill),
    ta,
    counter);
  d.setFoot(
    h('div', { class: 'vs-actions' }, delBtn, pauseBtn),
    h('div', { class: 'vs-actions' }, btn('Close', { kind: 'quiet', size: 'sm', on: { click: () => d.close() } }), saveBtn));
  setTimeout(() => ta.focus(), 20);
  return d;
}

// 1:1 Clip Takes History overlay: compare generated takes for a clip and click "Replace current clip"
export function openClipHistoryModal(api, node, index, { onPick = null } = {}) {
  const takes = Array.isArray(node.takes) ? node.takes : [];
  const items = takes.map((id, i) => ({ id, i, job: api.job(id) })).filter((x) => x.job);
  if (!items.length) { toast('No rendered takes for this clip yet.', 'info'); return null; }

  let viewing = Math.min(node.take || 0, items.length - 1);
  const d = dialog({ title: `Clip ${String(index + 1).padStart(2, '0')} · History`, sub: api.titleOf(node), size: 'lg', cls: 'cvf-hist-dlg' });
  const stage = h('div', { class: 'cvf-hist-stage' });
  const metaRow = h('div', { class: 'cvf-hist-meta' });
  const strip = h('div', { class: 'cvf-hist-strip' });
  const replaceBtn = btn('Replace current clip', { kind: 'primary', size: 'sm', icon: 'check' });
  const dlBtn = btn('Download', { kind: 'secondary', size: 'sm', icon: 'download' });

  function draw() {
    const cur = items[viewing] || items[0];
    const j = cur.job;
    if (j.status === 'done') {
      const v = h('video', { class: 'cvf-hist-video', src: videoUrl(j.id), poster: j.poster ? posterUrl(j.id) : undefined, controls: true, playsInline: true, preload: 'auto' });
      put(stage, v);
      dlBtn.disabled = false;
      dlBtn.onclick = () => api.download?.(j);
    } else {
      put(stage, h('div', { class: 'cvf-hist-empty' }, icon('clock', { size: 28 }), h('p', { text: `Take ${cur.i + 1}: ${j.status}` })));
      dlBtn.disabled = true;
    }
    put(metaRow,
      h('span', { class: 'cvs-sb-pill vs-num', text: `Take ${cur.i + 1} of ${items.length}` }),
      j.res ? h('span', { class: 'cvs-sb-pill', text: `${resLabel(j.res)} · ${clock(j.seconds || node.seconds || 5)}` }) : null,
      cur.i === (node.take || 0) ? h('span', { class: 'cvf-asset-pill', dataset: { locked: '1' }, text: 'Active take' }) : null,
      j.status === 'done' ? btn('Fullscreen', { kind: 'quiet', size: 'sm', icon: 'fit', on: { click: () => goFullscreen(stage.querySelector('video')) } }) : null);
    replaceBtn.disabled = cur.i === (node.take || 0);
    replaceBtn.onclick = () => {
      api.change(node.id, { take: cur.i });
      onPick?.(cur.i);
      toast(`Switched Clip ${String(index + 1).padStart(2, '0')} to Take ${cur.i + 1}`, 'good');
      d.close();
    };
    put(strip, items.map((it, idx) => {
      const b = h('button', { type: 'button', class: 'cvf-sp-frame-tile', dataset: { active: idx === viewing ? '1' : '0' } },
        h('div', { class: 'cvf-sp-frame-pic' },
          it.job.status === 'done' && it.job.poster ? h('img', { src: posterUrl(it.job.id), alt: '' }) : icon('film2', { size: 18 }),
          h('span', { class: 'cvf-sp-frame-dur vs-num', text: `#${it.i + 1}` })),
        h('span', { class: 'cvf-sp-frame-lbl', text: it.i === (node.take || 0) ? `Take ${it.i + 1} (Active)` : `Take ${it.i + 1}` }));
      b.addEventListener('click', () => { viewing = idx; draw(); });
      return b;
    }));
  }

  add(d.body, stage, metaRow, strip);
  d.setFoot(dlBtn, h('div', { class: 'vs-actions' }, btn('Close', { kind: 'quiet', size: 'sm', on: { click: () => d.close() } }), replaceBtn));
  draw();
  return d;
}
