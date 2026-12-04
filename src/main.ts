import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { Game } from './core/Game';

const root = document.getElementById('app');
if (!root) {
  throw new Error('Missing #app root container');
}

const game = new Game(root);
void game.init();

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      game.notifications.push('save', 'Ready for Offline Play', 'Game assets cached locally');
    },
  });
}
