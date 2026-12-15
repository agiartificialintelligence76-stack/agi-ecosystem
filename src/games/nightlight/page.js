import '../intro.js';
import { launch } from '../kit/launch.js';

launch('nightlight', () => import('./rework.js'), () => import('./game.js'));
