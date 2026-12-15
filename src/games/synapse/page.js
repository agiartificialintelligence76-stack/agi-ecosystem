import '../intro.js';
import { launch } from '../kit/launch.js';

launch('synapse', () => import('./rework.js'), () => import('./game.js'));
