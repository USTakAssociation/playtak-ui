<script setup lang="ts">
// A game's PTN, to read, copy or download, and links to review it.
import {computed}from 'vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import Button from '../../shared/ui/Button.vue';
import CopyIcon from '../../shared/icons/CopyIcon.vue';
import DownloadIcon from '../../shared/icons/DownloadIcon.vue';
import {gamePTN}from './format.ts';
import type {GameRow}from './api.ts';

const {game} = defineProps<{game: GameRow | null}>();
const emit = defineEmits<{copy: [game: GameRow]; download: [game: GameRow]}>();
const ptn = computed(() => game ? gamePTN(game) : '');
</script>

<template>
	<AppDialog id="games-ptn" size="md">
		<template #title>PTN<template v-if="game"> · game {{ game.id }}</template></template>
		<template v-if="game">
			<pre class="games-ptn__text">{{ ptn }}</pre>
			<div class="display--flex justify-content--space-between align-items--center flex-wrap--wrap gap--8">
				<span class="display--flex gap--16">
					<!-- the same tab: a second tab's connection would drop this one's -->
					<RouterLink :to="'/?load=' + encodeURIComponent(ptn)">Review on Play Tak</RouterLink>
					<a :href="'https://ptn.ninja/' + encodeURIComponent(ptn)" target="_blank" rel="noopener noreferrer">PTN Ninja</a>
				</span>
				<span class="display--flex gap--8">
					<Button pill slim class="games-ptn__button" @click="emit('copy', game)"><CopyIcon /> Copy</Button>
					<Button variant="primary" pill slim class="games-ptn__button" @click="emit('download', game)"><DownloadIcon /> Download</Button>
				</span>
			</div>
		</template>
	</AppDialog>
</template>

<style scoped>
.games-ptn__text {
	max-height: 50vh;
	overflow: auto;
	padding: 8px;
	border: 1px solid var(--primary-border-color);
	white-space: pre-wrap;
	color: var(--primary-font-color);
	user-select: text;
}
.games-ptn__button {
	display: inline-flex;
	align-items: center;
	gap: 6px;
}
.games-ptn__button svg {
	width: 16px;
	height: 16px;
	fill: currentColor;
}
</style>
