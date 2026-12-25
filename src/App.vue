<script setup lang="ts">
// The page, in order: header, side panels, alert bar, landing page, then the 2D and 3D boards, the route's page
// over them (none at home), and the dialogs.
import ChatPanel from './features/chat/ChatPanel.vue';
import SettingsDrawer from './features/settings/SettingsDrawer.vue';
import GamePanel from './features/game/GamePanel.vue';
import CreateGameDialog from './features/create-game/CreateGameDialog.vue';
import GameOverDialog from './features/game/GameOverDialog.vue';
import PrivacyDialog from './features/help/PrivacyDialog.vue';
import HelpDialog from './features/help/HelpDialog.vue';
import JoinGameDialog from './features/lobby/JoinGameDialog.vue';
import WatchGameDialog from './features/lobby/WatchGameDialog.vue';
import OnlinePlayersDialog from './features/lobby/OnlinePlayersDialog.vue';
import AlertBar from './shared/ui/AlertBar.vue';
import ConnectionBanner from './features/session/ConnectionBanner.vue';
import LandingPage from './features/landing/LandingPage.vue';
import AppHeader from './features/header/AppHeader.vue';
import {watch}from 'vue';
import {useRoute, useRouter}from 'vue-router';
import {boardMode}from './features/board/mode.ts';
import {useGameStore}from './features/game/store.ts';

// a game that starts, or is opened to watch, while another page covers the board brings the board back
const route = useRoute();
const router = useRouter();
const game = useGameStore();
watch(() => game.data.id, (id) => {
	if(id && route.name !== 'home'){void router.push('/');}
});
</script>

<template>
	<AppHeader />
	<GamePanel />
	<ChatPanel />
	<SettingsDrawer />
	<AlertBar>
		<ConnectionBanner />
	</AlertBar>
	<GameOverDialog />
	<LandingPage />
	<!-- the 2D board, PTN Ninja (src/features/board/ninja.ts), shown in place of the 3D one -->
	<div id="ninja-wrapper" class="display--flex justify-content--center align-items--center" :style="{height: '100vh', display: boardMode.is2D ? 'block' : 'none'}">
		<iframe id="ninja" width="100vw" height="100vh" style="width: 100%; height: 100vh; max-height: 100vh; padding-top: 36px;" frameborder="0"></iframe>
	</div>
	<canvas v-show="!boardMode.is2D" id="gamecanvas" class="game-canvas"></canvas>
	<RouterView />
	<CreateGameDialog />
	<PrivacyDialog />
	<HelpDialog />
	<JoinGameDialog />
	<WatchGameDialog />
	<OnlinePlayersDialog />
</template>

<style scoped>
.game-canvas {
	display: block;
	position: fixed;
	left: 0px;
	top: 0px;
}
</style>
