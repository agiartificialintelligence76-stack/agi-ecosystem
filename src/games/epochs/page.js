import '../intro.js';
import { launch } from '../kit/launch.js';

launch('epochs', () => import('./rework.js'), () => import('./game.js'));
