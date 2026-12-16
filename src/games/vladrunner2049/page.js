// Load the intro synchronously, then only the requested game and its assets.
import '../intro.js';
import '../star-toast.js';
import { QUERY } from '../kit/env.js';

if (QUERY.has('classic') || QUERY.has('mixtape')) {
  import('./legacy.js');
} else {
  import('./lasttrain/game.js');
}
