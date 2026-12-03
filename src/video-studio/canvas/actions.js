// AGI Film Studio (2026-12-03): pure structured mutation engine shared by the in-studio AI Director chat and MCP update_film.
// Applies renames, script/bible/style updates, cast/scene/prop upserts, and shot patches/additions/rewrites atomically while
// preserving uploaded reference files and already-rendered video takes.
import { BOARD, newNodeId } from './doc.js';
import { fitNode, renameAssetEverywhere } from './shot.js';
import { styleOf } from './ideas.js';
import { modelSpan } from '../catalog.js';

const esc = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clip = (v, max) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const cleanName = (v) => clip(v, BOARD.NAME).replace(/^@+/, '').replace(/[^\p{L}\p{N} '-]/gu, '').replace(/\s+/g, ' ').trim();

const tagName = (prompt, name, addAt) => {
  const nm = String(name || '').trim();
  if (!nm || !prompt) return prompt || '';
  if (addAt) return prompt.replace(new RegExp(`(^|[^@\\p{L}\\p{N}_])(${esc(nm)})(?![\\p{L}\\p{N}_])`, 'giu'), '$1@$2');
  return prompt.replace(new RegExp(`@(${esc(nm)})(?![\\p{L}\\p{N}_])`, 'giu'), '$1');
};

function orderedShots(doc) {
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const tl = doc.timeline.map((t) => byId.get(t.node)).filter((n) => n?.type === 'video');
  return tl.length ? tl : doc.nodes.filter((n) => n.type === 'video');
}

function rebuildFlowEdges(doc, flow, down) {
  const shots = orderedShots(doc);
  if (shots.length < 2) return;
  const ids = new Set(shots.map((s) => s.id));
  const one = flow === 'one';
  doc.edges = doc.edges.filter((e) => !(ids.has(e.from) && ids.has(e.to) && (e.port === 'source' || e.port === 'anchor')));
  const first = shots[0];
  const maxImg = modelSpan(first.model || 'seedance', { down }).img || 0;
  shots.forEach((s, i) => {
    const hasRefs = doc.edges.some((e) => e.to === s.id && e.port === 'refs');
    if (i === 0) {
      if (s.tool === 'extend') s.tool = hasRefs ? 'refs' : 'text';
      return;
    }
    if (one) {
      s.tool = 'extend';
      doc.edges.push({ id: newNodeId('e'), from: shots[i - 1].id, to: s.id, port: 'source' });
      if (i >= 2 && maxImg >= 3) doc.edges.push({ id: newNodeId('e'), from: first.id, to: s.id, port: 'anchor' });
    } else {
      if (s.tool === 'extend') s.tool = hasRefs ? 'refs' : 'text';
      if (maxImg >= 2) doc.edges.push({ id: newNodeId('e'), from: first.id, to: s.id, port: 'anchor' });
    }
  });
}

function syncPromptTagsAndRefs(doc) {
  const assets = doc.nodes.filter((n) => n.type === 'character' && n.name);
  const shots = orderedShots(doc);
  for (const s of shots) {
    const wired = new Set(doc.edges.filter((e) => e.to === s.id && e.port === 'refs').map((e) => e.from));
    for (const a of assets) {
      const hasFiles = Array.isArray(a.ups) && a.ups.length > 0;
      const mentioned = (Array.isArray(s.meta?.assets) && s.meta.assets.some((x) => x.toLowerCase() === a.name.toLowerCase()))
        || new RegExp(`(?<![\\p{L}\\p{N}_])@?${esc(a.name)}(?![\\p{L}\\p{N}_])`, 'iu').test(s.prompt || '');
      if (hasFiles && mentioned && !wired.has(a.id)) {
        doc.edges.push({ id: newNodeId('e'), from: a.id, to: s.id, port: 'refs' });
        wired.add(a.id);
        if (s.tool === 'text') s.tool = 'refs';
      }
      if (!hasFiles && wired.has(a.id)) {
        doc.edges = doc.edges.filter((e) => !(e.from === a.id && e.to === s.id && e.port === 'refs'));
        wired.delete(a.id);
      }
      if (wired.has(a.id) && hasFiles) s.prompt = tagName(s.prompt, a.name, true);
      else s.prompt = tagName(s.prompt, a.name, false);
    }
    const stillRefs = doc.edges.some((e) => e.to === s.id && e.port === 'refs');
    if (!stillRefs && s.tool === 'refs') s.tool = 'text';
  }
}

function syncFilmNote(doc) {
  const note = doc.nodes.find((n) => n.type === 'note' && n.title === 'The film');
  if (!note || !doc.film) return;
  const b = doc.film.bible;
  const lines = [
    doc.film.logline || '',
    b?.style ? `Style: ${b.style}` : '',
    b?.world ? `World & props: ${b.world}` : '',
    b?.sound ? `Sound: ${b.sound}` : '',
  ].filter(Boolean);
  if (lines.length) note.text = lines.join('\n\n').slice(0, BOARD.NOTE);
}

// Applies structured Director actions onto `doc` in-place.
// Returns { title, changes: string[], touchedShots: number, renamed: number }
export function applyDirectorActions(doc, actions = {}, { title = '', down = new Set(), hevc = null } = {}) {
  const changes = [];
  let nextTitle = title;
  let touchedShots = 0;
  let renamed = 0;
  if (!doc || typeof doc !== 'object') return { title: nextTitle, changes, touchedShots, renamed };
  doc.film = { at: Date.now(), auto: false, join: null, key: '', ...(doc.film || {}) };

  // 1. Global character / scene / prop renames
  for (const r of Array.isArray(actions.renames) ? actions.renames : []) {
    const from = cleanName(r?.from);
    const to = cleanName(r?.to);
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) continue;
    const collision = doc.nodes.some((n) => n.type === 'character' && n.name.toLowerCase() === to.toLowerCase() && n.name.toLowerCase() !== from.toLowerCase());
    if (collision) continue;
    const res = renameAssetEverywhere(doc, from, to);
    if (res.count || res.changedFilm) {
      renamed++;
      changes.push(`Renamed ${from} → ${to}`);
    }
  }

  // 2. Top-level film metadata (title, logline, style, bible, flow, dialogue, notes)
  const tVal = clip(actions.title, BOARD.TITLE);
  if (tVal && tVal !== nextTitle) {
    nextTitle = tVal;
    const grp = doc.nodes.find((n) => n.type === 'group');
    if (grp) grp.title = tVal.slice(0, BOARD.LABEL);
    changes.push(`Retitled film “${tVal}”`);
  }
  const logVal = clip(actions.logline, 300);
  if (logVal && logVal !== doc.film.logline) {
    doc.film.logline = logVal;
    changes.push('Updated logline');
  }
  const outVal = typeof actions.outline === 'string' ? actions.outline.trim().slice(0, 3200) : '';
  if (outVal && outVal !== doc.film.outline) {
    doc.film.outline = outVal;
    changes.push('Updated episode outline');
  }
  if (actions.style) {
    const st = styleOf(actions.style);
    if (st && st.id !== doc.film.style) {
      doc.film.style = st.id;
      doc.film.customStyle = '';
      changes.push(`Style → ${st.name}`);
    }
  } else if (actions.customStyle) {
    const cs = clip(actions.customStyle, 160);
    if (cs && cs !== doc.film.customStyle) {
      doc.film.style = '';
      doc.film.customStyle = cs;
      changes.push('Updated custom visual style');
    }
  }
  if (actions.bible && typeof actions.bible === 'object') {
    const cur = doc.film.bible || { style: '', world: '', sound: '' };
    const nextB = {
      style: clip(actions.bible.style, 400) || cur.style || '',
      world: clip(actions.bible.world, 400) || cur.world || '',
      sound: clip(actions.bible.sound, 300) || cur.sound || '',
    };
    if (nextB.style !== cur.style || nextB.world !== cur.world || nextB.sound !== cur.sound) {
      doc.film.bible = nextB;
      changes.push('Updated Production Bible');
    }
  }
  const notesVal = clip(actions.notes, 600);
  if (notesVal) doc.film.notes = notesVal;
  if (actions.skill) doc.film.skill = clip(actions.skill, 40);
  if (typeof actions.dialogue === 'boolean') doc.film.dialogue = actions.dialogue;
  if (actions.flow === 'one' || actions.flow === 'cuts') {
    if (doc.film.flow !== actions.flow) {
      doc.film.flow = actions.flow;
      changes.push(`Continuity → ${actions.flow === 'one' ? 'One take' : 'Drama cuts'}`);
    }
  }

  // 3. Cast, Scenes & Props upserts / removals (never wipes uploaded files on upsert!)
  for (const a of Array.isArray(actions.assets) ? actions.assets : []) {
    const nm = cleanName(a?.name);
    if (!nm) continue;
    const role = a.role === 'scene' || a.role === 'prop' ? a.role : 'character';
    const desc = clip(a.desc || a.look, 300);
    const existing = doc.nodes.find((n) => n.type === 'character' && n.name.toLowerCase() === nm.toLowerCase());
    if (a.op === 'remove') {
      if (!existing) continue;
      doc.nodes = doc.nodes.filter((n) => n.id !== existing.id);
      doc.edges = doc.edges.filter((e) => e.from !== existing.id && e.to !== existing.id);
      changes.push(`Removed ${nm}`);
      continue;
    }
    if (existing) {
      let mod = false;
      if (desc && desc !== existing.desc) { existing.desc = desc; mod = true; }
      if (role !== 'character' && existing.role !== role) { existing.role = role; mod = true; }
      if (Array.isArray(a.ups)) {
        const nextUps = a.ups.slice(0, BOARD.CHAR_FILES);
        if (JSON.stringify(nextUps) !== JSON.stringify(existing.ups || [])) { existing.ups = nextUps; mod = true; }
      }
      if (mod) changes.push(`Updated ${nm}`);
    } else if (doc.nodes.length < BOARD.NODES) {
      const count = doc.nodes.filter((n) => n.type === 'character').length;
      doc.nodes.push({
        id: newNodeId('n'), type: 'character', x: 40, y: 90 + count * 165,
        name: nm, title: nm, ups: Array.isArray(a.ups) ? a.ups.slice(0, BOARD.CHAR_FILES) : [],
        ...(role !== 'character' ? { role } : {}),
        ...(desc ? { desc } : {}),
      });
      changes.push(`Added ${role}: ${nm}`);
    }
  }

  // 4. Storyboard shot updates / additions / removals / full rewrites
  const shotMode = actions.shotMode === 'replace_all' ? 'replace_all' : actions.shotMode === 'patch' ? 'patch' : 'none';
  const incoming = Array.isArray(actions.shots) ? actions.shots : [];
  const patchShotNode = (node, s) => {
    const t = clip(s.title, BOARD.LABEL);
    if (t) node.title = t;
    const p = clip(s.prompt, 2600);
    if (p && p.length >= 10) node.prompt = p;
    if (Number.isInteger(Number(s.seconds)) && Number(s.seconds) >= 1 && Number(s.seconds) <= 30) {
      node.seconds = Number(s.seconds);
    }
    const nextMeta = { ...(node.meta || {}) };
    if (clip(s.shotType, 80)) nextMeta.shotType = clip(s.shotType, 80);
    if (clip(s.startsFrom, 220)) nextMeta.startsFrom = clip(s.startsFrom, 220);
    if (typeof s.dialogue === 'string') {
      const dl = clip(s.dialogue, 200);
      if (dl) nextMeta.dialogue = dl; else delete nextMeta.dialogue;
    }
    if (clip(s.audio, 220)) nextMeta.audio = clip(s.audio, 220);
    if (clip(s.endsOn, 220)) nextMeta.endsOn = clip(s.endsOn, 220);
    const sc = Number(s.score);
    if (Number.isInteger(sc) && sc >= 1 && sc <= 10) nextMeta.score = sc;
    if (clip(s.critique, 220)) nextMeta.critique = clip(s.critique, 220);
    if (Array.isArray(s.assets) && s.assets.length) {
      const cleaned = [...new Set(s.assets.map(cleanName).filter(Boolean))].slice(0, 8);
      if (cleaned.length) nextMeta.assets = cleaned;
    }
    if (Object.keys(nextMeta).length) node.meta = nextMeta;
    fitNode(node, { down, hevc });
  };

  let flowTouched = actions.flow === 'one' || actions.flow === 'cuts';
  if (shotMode === 'replace_all' && incoming.length) {
    const existing = orderedShots(doc);
    const template = existing[0] || { model: 'seedance', res: '1080p', seconds: 5, ratio: '16:9' };
    const nextList = [];
    incoming.slice(0, BOARD.PLAN_SHOTS).forEach((s, i) => {
      if (existing[i]) {
        patchShotNode(existing[i], s);
        nextList.push(existing[i]);
      } else if (doc.nodes.length < BOARD.NODES) {
        const node = {
          id: newNodeId('n'), type: 'video', x: 400 + i * 380, y: 90,
          title: clip(s.title, BOARD.LABEL) || `Shot ${i + 1}`,
          tool: 'text', model: template.model, res: template.res,
          seconds: Number(s.seconds) || template.seconds || 5, ratio: template.ratio,
          draft: false, upRes: '4k', prompt: '', takes: [], take: 0,
        };
        patchShotNode(node, s);
        doc.nodes.push(node);
        nextList.push(node);
      }
      touchedShots++;
    });
    // Drop surplus trailing unrendered shots when user explicitly shortened the film
    for (let i = nextList.length; i < existing.length; i++) {
      const extra = existing[i];
      if (extra.takes?.length) { nextList.push(extra); continue; }
      doc.nodes = doc.nodes.filter((n) => n.id !== extra.id);
      doc.edges = doc.edges.filter((e) => e.from !== extra.id && e.to !== extra.id);
    }
    doc.timeline = nextList.slice(0, BOARD.TIMELINE).map((n) => ({ id: newNodeId('t'), node: n.id }));
    flowTouched = true;
    changes.push(`Rewrote ${touchedShots} shot${touchedShots === 1 ? '' : 's'}`);
  } else if (shotMode === 'patch' && incoming.length) {
    const updatedIdx = [];
    let addedCount = 0;
    let removedCount = 0;
    // Apply updates first so 1-based indices stay stable before adds/removes
    const shots = orderedShots(doc);
    for (const s of incoming) {
      const op = s?.op || 'update';
      if (op === 'update') {
        const idx = Number(s.index) - 1;
        if (!Number.isInteger(idx) || idx < 0 || idx >= shots.length) continue;
        patchShotNode(shots[idx], s);
        touchedShots++;
        updatedIdx.push(idx + 1);
      }
    }
    // Removals in descending index order (keep at least 1 shot)
    const removals = incoming
      .filter((s) => s?.op === 'remove' && Number.isInteger(Number(s.index)))
      .map((s) => Number(s.index) - 1)
      .sort((a, b) => b - a);
    for (const idx of removals) {
      const cur = orderedShots(doc);
      if (cur.length <= 1 || idx < 0 || idx >= cur.length) continue;
      const gone = cur[idx];
      doc.nodes = doc.nodes.filter((n) => n.id !== gone.id);
      doc.edges = doc.edges.filter((e) => e.from !== gone.id && e.to !== gone.id);
      doc.timeline = doc.timeline.filter((t) => t.node !== gone.id);
      removedCount++;
      flowTouched = true;
    }
    // Additions
    for (const s of incoming.filter((x) => x?.op === 'add')) {
      const cur = orderedShots(doc);
      if (cur.length >= BOARD.PLAN_SHOTS || doc.nodes.length >= BOARD.NODES) continue;
      const prev = cur.at(-1) || { x: 20, y: 90, model: 'seedance', res: '1080p', seconds: 5, ratio: '16:9' };
      const node = {
        id: newNodeId('n'), type: 'video', x: prev.x + 380, y: prev.y,
        title: clip(s.title, BOARD.LABEL) || `Shot ${cur.length + 1}`,
        tool: 'text', model: prev.model, res: prev.res,
        seconds: Number(s.seconds) || prev.seconds || 5, ratio: prev.ratio,
        draft: false, upRes: '4k', prompt: '', takes: [], take: 0,
      };
      patchShotNode(node, s);
      doc.nodes.push(node);
      const pos = Number.isInteger(Number(s.index)) ? Math.max(0, Math.min(doc.timeline.length, Number(s.index) - 1)) : doc.timeline.length;
      if (doc.timeline.length < BOARD.TIMELINE) doc.timeline.splice(pos, 0, { id: newNodeId('t'), node: node.id });
      addedCount++;
      touchedShots++;
      flowTouched = true;
    }
    if (updatedIdx.length) {
      const uniqIdx = [...new Set(updatedIdx)].sort((a, b) => a - b);
      changes.push(uniqIdx.length <= 3 ? `Updated Shot ${uniqIdx.join(', ')}` : `Updated ${uniqIdx.length} shots`);
    }
    if (addedCount) changes.push(`Added ${addedCount} shot${addedCount === 1 ? '' : 's'}`);
    if (removedCount) changes.push(`Removed ${removedCount} shot${removedCount === 1 ? '' : 's'}`);
  }

  if (flowTouched) rebuildFlowEdges(doc, doc.film.flow || 'cuts', down);
  syncPromptTagsAndRefs(doc);
  syncFilmNote(doc);
  return { title: nextTitle, changes, touchedShots, renamed };
}

// Records a named Script Edit History snapshot on doc.film.history (1:1 Script edit history & diff viewer)
export function recordHistoryVersion(doc, title, label) {
  if (!doc || typeof doc !== 'object') return;
  doc.film = { at: Date.now(), auto: false, join: null, key: '', ...(doc.film || {}) };
  const prev = Array.isArray(doc.film.history) ? doc.film.history : [];
  const nextV = prev.length ? (Number(prev.at(-1).v) || prev.length) + 1 : 1;
  const shots = orderedShots(doc).map((s) => ({
    title: clip(s.title, BOARD.LABEL),
    prompt: String(s.prompt || '').trim().slice(0, 1200),
    ...(clip(s.meta?.dialogue, 200) ? { dialogue: clip(s.meta.dialogue, 200) } : {}),
  }));
  const snap = {
    v: nextV,
    label: clip(label, 90) || `Revision ${nextV}`,
    at: Date.now(),
    title: clip(title, BOARD.TITLE),
    logline: clip(doc.film.logline, 300),
    ...(doc.film.outline ? { outline: String(doc.film.outline).slice(0, 1600) } : {}),
    shots,
  };
  doc.film.history = [...prev, snap].slice(-14);
  return snap;
}

// Restores a saved Script Edit History version onto doc while preserving uploaded files & rendered takes
export function restoreHistoryVersion(doc, snap) {
  if (!doc || !snap) return { title: '' };
  doc.film = { at: Date.now(), auto: false, join: null, key: '', ...(doc.film || {}) };
  if (snap.logline !== undefined) doc.film.logline = clip(snap.logline, 300);
  if (snap.outline !== undefined) doc.film.outline = String(snap.outline || '').slice(0, 3200);
  const shots = orderedShots(doc);
  if (Array.isArray(snap.shots) && snap.shots.length) {
    snap.shots.forEach((s, i) => {
      if (!shots[i]) return;
      if (s.title) shots[i].title = s.title;
      if (s.prompt) shots[i].prompt = s.prompt;
      if (s.dialogue) shots[i].meta = { ...(shots[i].meta || {}), dialogue: s.dialogue };
      else if (shots[i].meta) delete shots[i].meta.dialogue;
    });
  }
  syncFilmNote(doc);
  return { title: snap.title || '' };
}
