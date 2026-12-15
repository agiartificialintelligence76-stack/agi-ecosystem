import './star-toast.css';
import { GOALS, litGames } from './trophies.js';

document.addEventListener('arcade:star', ({ detail: game }) => {
  if (!Object.hasOwn(GOALS, game)) return;
  const toast = document.createElement('output');
  toast.className = 'arcade-new-star';
  const heading = document.createElement('strong');
  heading.textContent = 'Star earned  ·  ' + litGames().length + ' / ' + Object.keys(GOALS).length;
  toast.append(heading, GOALS[game]);
  (document.fullscreenElement || document.body).append(toast);
  setTimeout(() => toast.remove(), 3300);
});
