<script setup lang="ts">
// Mounted beside the old page: features render into its regions with <Teleport>
// until the old markup around them is gone. The dialogs are Vue's own.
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
import LandingPage from './features/landing/LandingPage.vue';
import AppHeader from './features/header/AppHeader.vue';
import SidePanels from './features/layout/SidePanels.vue';
</script>

<template>
	<RouterView />
	<AppHeader />
	<LandingPage />
	<SidePanels />
	<GamePanel />
	<ChatPanel />
	<SettingsDrawer />
	<CreateGameDialog />
	<GameOverDialog />
	<PrivacyDialog />
	<HelpDialog />
	<JoinGameDialog />
	<WatchGameDialog />
	<OnlinePlayersDialog />
	<AlertBar />
</template>
