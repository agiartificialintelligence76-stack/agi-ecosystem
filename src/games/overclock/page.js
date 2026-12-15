import '../intro.js';
import { launch } from '../kit/launch.js';

launch('overclock', () => import('./rework.js'), () => import('./game.js'));
