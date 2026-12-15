import '../intro.js';
import { launch } from '../kit/launch.js';

launch('toomanytabs', () => import('./rework.js'), () => import('./game.js'));
