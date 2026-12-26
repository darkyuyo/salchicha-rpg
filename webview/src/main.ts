import { createApp } from 'vue';
import App from './App.vue';
import { loadAtlas } from './sprites';
import './style.css';

const root = document.getElementById('app');
if (root) {
  loadAtlas(root.dataset['atlas'] ?? '');
  createApp(App).mount(root);
}
