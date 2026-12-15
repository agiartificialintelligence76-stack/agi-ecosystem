import '../intro.js';
import { launch } from '../kit/launch.js';

launch('blockchain', () => import('./rework.js'), () => import('./game.js'));
