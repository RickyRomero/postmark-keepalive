import { bootstrap } from './bootstrap.js';

await bootstrap(() => import('./service.js'));
