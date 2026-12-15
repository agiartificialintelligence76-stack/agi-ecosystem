import '../intro.js';
import { launch } from '../kit/launch.js';

launch('lastmodel', () => import('./rework.js'), () => import('./game.js'));
