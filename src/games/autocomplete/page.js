import '../intro.js';
import { launch } from '../kit/launch.js';

launch('autocomplete', () => import('./rework.js'), () => import('./game.js'));
