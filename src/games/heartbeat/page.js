import '../intro.js';
import { launch } from '../kit/launch.js';

launch('heartbeat', () => import('./rework.js'), () => import('./game.js'));
