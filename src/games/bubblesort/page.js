import '../intro.js';
import { launch } from '../kit/launch.js';

launch('bubblesort', () => import('./rework.js'), () => import('./game.js'));
