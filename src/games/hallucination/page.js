import '../intro.js';
import { launch } from '../kit/launch.js';

launch('hallucination', () => import('./rework.js'), () => import('./game.js'));
