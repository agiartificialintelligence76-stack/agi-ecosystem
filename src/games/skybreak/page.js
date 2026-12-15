import '../intro.js';
import { launch } from '../kit/launch.js';

launch('skybreak', () => import('./rework.js'), () => import('./classic.js'));
