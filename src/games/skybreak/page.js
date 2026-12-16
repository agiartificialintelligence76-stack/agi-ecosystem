// The intro and counter are shared. Only load the chosen edition's 3D engine.
import '../intro.js';
import '../star-toast.js';
import { Site } from './site.js';

document.addEventListener('skybreak:run', () => Site.play());

try {
  const query = new URLSearchParams(location.search);
  const legacy = document.getElementById('sb-legacy');
  if (query.has('classic') || query.has('dragon')) {
    document.getElementById('sb-root').replaceChildren(legacy.content);
    await import('./main.js');
  } else {
    legacy.remove();
    await import('./tailwind/game.js');
  }
} catch (error) {
  console.error(error);
  const box = document.getElementById('error');
  if (box) {
    box.textContent = 'SKYBREAK could not load. Check your connection and reload the page.';
    box.classList.remove('hidden');
  } else {
    document.getElementById('tw').hidden = true;
    document.getElementById('tw-error').hidden = false;
  }
}
