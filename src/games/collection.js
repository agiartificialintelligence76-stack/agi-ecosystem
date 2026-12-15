// Local to this browser. Store game IDs only, never a search string, timestamp or player ID.
import { isGame } from './list.js';
import { gameStore } from './kit/store.js';

const library = gameStore('collection');
export const collectible = id => isGame(id) && id !== 'trenchingsimulator';
export const HEART = 'M12 21 3.7 13C-3.1 5.8 6.5-1.5 12 5.8 17.5-1.5 27.1 5.8 20.3 13Z';

export function collection(data = library.read()) {
  const clean = list => Array.isArray(list) ? [...new Set(list.filter(collectible))] : [];
  return { saved: clean(data?.saved), recent: clean(data?.recent).slice(0, 8) };
}

export function rememberGame(id) {
  if (!collectible(id)) return;
  const list = collection();
  if (list.recent[0] === id) return;
  list.recent = [id, ...list.recent.filter(g => g !== id)].slice(0, 8);
  library.write(list);
}

export function favorite(id) {
  if (!collectible(id)) return false;
  const list = collection();
  const add = !list.saved.includes(id);
  if (add) list.saved.unshift(id);
  else list.saved = list.saved.filter(g => g !== id);
  library.write(list);
  return add;
}

// Match parts of a title in any order. "star fold", "starfold" and "STAR-FOLD" all work.
const words = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export function matchesGame(g, query) {
  const text = words([g.id, g.name, g.genre, g.line, g.edition, g.classic, ...g.tags].join(' '));
  const q = words(query);
  return !query.trim() || !!q && q.split(' ').every(word => text.includes(word));
}

// Start at today's pick. Shuffling deals the rest without a repeat until the whole set has been seen.
export function pickGames(shelf, now = Date.now(), random = Math.random) {
  const titles = shelf.filter(g => collectible(g.id));
  let bag = titles.slice();
  const start = Math.floor((now - Date.UTC(2026, 11, 13)) / 86400000);
  let previous;
  return () => {
    if (!titles.length) return null;
    if (!bag.length) bag = titles.slice();
    const first = !previous;
    let index = first ? (start % bag.length + bag.length) % bag.length : Math.floor(random() * bag.length);
    if (bag[index] === previous) index = (index + 1) % bag.length;
    [previous] = bag.splice(index, 1);
    return previous;
  };
}
