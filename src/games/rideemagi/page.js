import '../intro.js';
import { launch } from '../kit/launch.js';

launch('rideemagi', () => import('./rework.js'), () => import('./classic.js'));
