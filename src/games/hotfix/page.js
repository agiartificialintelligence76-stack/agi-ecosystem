import '../intro.js';
import { launch } from '../kit/launch.js';

launch('hotfix', () => import('./rework.js'), () => import('./game.js'));
