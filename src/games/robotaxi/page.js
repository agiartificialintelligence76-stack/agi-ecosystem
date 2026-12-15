import '../intro.js';
import { launch } from '../kit/launch.js';

launch('robotaxi', () => import('./rework.js'), () => import('./game.js'));
