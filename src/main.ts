import {createApp}from 'vue';
import {createPinia}from 'pinia';
import App from './App.vue';
import {makeRouter}from './router/index.ts';
import {installChatBridge}from './legacy/chat-bridge.ts';

const pinia = createPinia();
createApp(App).use(pinia).use(makeRouter()).mount('#app');
// before the old scripts run: they call chat as soon as they start
installChatBridge(pinia);
