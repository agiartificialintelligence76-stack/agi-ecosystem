import '../intro.js';
import { launch } from '../kit/launch.js';

launch('growthstock', () => import('./rework.js'), () => import('./game.js'));
