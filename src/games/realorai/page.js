import '../intro.js';
import { launch } from '../kit/launch.js';

launch('realorai', () => import('./rework.js'), () => import('./game.js'));
