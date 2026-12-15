import '../intro.js';
import { launch } from '../kit/launch.js';

launch('scamslayer', () => import('./rework.js'), () => import('./game.js'));
