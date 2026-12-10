<script setup lang="ts">
// The lobby's counts in the header: seeks (players', then bots'), games to watch, players online
import {useLobbyStore}from './store.ts';

const lobby = useLobbyStore();
</script>

<template>
	<Teleport to="#seeks">
		<span id="seekcount" :class="['seekbadge', {'seek-badge': lobby.hasPrivateSeek}]">{{ lobby.playerSeeks.length }}</span><span id="seekcountbot">{{ lobby.botSeeks.length }}</span>
	</Teleport>
	<Teleport to="#gamecount">{{ lobby.games.length }}</Teleport>
	<Teleport to="#onlineplayersbadge">{{ lobby.players.length }}</Teleport>
</template>
