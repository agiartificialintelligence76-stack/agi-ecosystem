import '../intro.js';
import { launch } from '../kit/launch.js';

launch('gradient', () => import('./rework.js'), () => import('./game.js'));
