import './styles.css';
import { startApp } from './ui/app';

const app = document.querySelector<HTMLElement>('#app');

if (!app) {
  throw new Error('Pixels Go! root element was not found.');
}

startApp(app, { showMenu: true });
