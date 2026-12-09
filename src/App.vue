<script setup lang="ts">
// Mounted beside the old page: features render into its regions with <Teleport>
// until the old markup around them is gone.
import ChatPanel from './features/chat/ChatPanel.vue';
</script>

<template>
	<RouterView />
	<ChatPanel />
</template>
