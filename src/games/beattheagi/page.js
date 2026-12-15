import '../intro.js';
import { launch } from '../kit/launch.js';

launch('beattheagi', () => import('./rework.js'), () => import('./game.js'));
