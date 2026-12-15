import '../intro.js';
import { launch } from '../kit/launch.js';

launch('goinglive', () => import('./rework.js'), () => import('./game.js'));
