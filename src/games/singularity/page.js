import '../intro.js';
import { launch } from '../kit/launch.js';

launch('singularity', () => import('./rework.js'), () => import('./game.js'));
