import '../intro.js';
import { launch } from '../kit/launch.js';

launch('overthinking', () => import('./rework.js'), () => import('./game.js'));
