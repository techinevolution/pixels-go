import './styles.css';
import { startApp } from './ui/app';

const app = document.querySelector<HTMLElement>('#app');

if (!app) {
  throw new Error('Arrow Tiles root element was not found.');
}

startApp(app, { showMenu: true });
