import '../intro.js';
import { launch } from '../kit/launch.js';

launch('vladrunner2049', () => import('./rework.js'), () => import('./classic.js'));
