import '../intro.js';
import { launch } from '../kit/launch.js';

launch('stacked', () => import('./rework.js'), () => import('./game.js'));
