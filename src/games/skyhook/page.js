import '../intro.js';
import { launch } from '../kit/launch.js';

launch('skyhook', () => import('./rework.js'), () => import('./game.js'));
