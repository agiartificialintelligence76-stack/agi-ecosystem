import '../intro.js';
import { launch } from '../kit/launch.js';

launch('notarobot', () => import('./rework.js'), () => import('./game.js'));
