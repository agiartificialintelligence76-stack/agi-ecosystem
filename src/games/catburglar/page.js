import '../intro.js';
import { launch } from '../kit/launch.js';

launch('catburglar', () => import('./rework.js'), () => import('./game.js'));
