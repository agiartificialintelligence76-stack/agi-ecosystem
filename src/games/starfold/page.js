import '../intro.js';
import { launch } from '../kit/launch.js';

launch('starfold', () => import('./rework.js'), () => import('./game.js'));
