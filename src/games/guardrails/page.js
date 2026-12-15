import '../intro.js';
import { launch } from '../kit/launch.js';

launch('guardrails', () => import('./rework.js'), () => import('./game.js'));
