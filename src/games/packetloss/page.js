import '../intro.js';
import { launch } from '../kit/launch.js';

launch('packetloss', () => import('./rework.js'), () => import('./game.js'));
