import '../intro.js';
import { launch } from '../kit/launch.js';

launch('cookies', () => import('./rework.js'), () => import('./game.js'));
