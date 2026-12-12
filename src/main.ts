import {createApp}from 'vue';
import {createPinia}from 'pinia';
import App from './App.vue';
import {makeRouter}from './router/index.ts';
import {installChatBridge}from './legacy/chat-bridge.ts';
import {installSettingsBridge}from './legacy/settings-bridge.ts';
import {installLobbyBridge}from './legacy/lobby-bridge.ts';
import {installGameBridge}from './legacy/game-bridge.ts';
import {installSessionBridge}from './legacy/session-bridge.ts';
import {installTooltips}from './shared/ui/tooltips.ts';
import {installPageSettings}from './features/settings/page.ts';
import {installBoardBridge}from './legacy/board-bridge.ts';
import {installServer}from './features/game/server.ts';

const pinia = createPinia();
createApp(App).use(pinia).use(makeRouter()).mount('#app');
installSettingsBridge(pinia);
installPageSettings(pinia);
installChatBridge(pinia);
installLobbyBridge(pinia);
installGameBridge(pinia);
installSessionBridge(pinia);
installTooltips();
const startBoards = installBoardBridge(pinia);
// last, so the stores have heard each line from the server first
installServer();
// once every script on the page has run, as jQuery's ready did
setTimeout(startBoards);
