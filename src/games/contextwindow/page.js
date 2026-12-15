import '../intro.js';
import { launch } from '../kit/launch.js';

launch('contextwindow', () => import('./rework.js'), () => import('./game.js'));
