import '../intro.js';
import { launch } from '../kit/launch.js';

launch('airgap', () => import('./rework.js'), () => import('./game.js'));
