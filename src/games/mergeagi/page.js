import '../intro.js';
import { launch } from '../kit/launch.js';

launch('mergeagi', () => import('./rework.js'), () => import('./game.js'));
