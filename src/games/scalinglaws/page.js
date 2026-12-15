import '../intro.js';
import { launch } from '../kit/launch.js';

launch('scalinglaws', () => import('./rework.js'), () => import('./game.js'));
