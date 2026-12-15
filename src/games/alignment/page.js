import '../intro.js';
import { launch } from '../kit/launch.js';

launch('alignment', () => import('./rework.js'), () => import('./game.js'));
