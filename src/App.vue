<script setup lang="ts">
// Mounted beside the old page: features render into its regions with <Teleport>
// until the old markup around them is gone.
import ChatPanel from './features/chat/ChatPanel.vue';
import SettingsDrawer from './features/settings/SettingsDrawer.vue';
import LobbyLists from './features/lobby/LobbyLists.vue';
</script>

<template>
	<RouterView />
	<ChatPanel />
	<SettingsDrawer />
	<LobbyLists />
</template>
