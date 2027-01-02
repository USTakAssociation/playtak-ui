<script setup lang="ts">
// While the connection is not well: what happened, what is being done about it, and what it means for a
// game in progress. One banner, updated in place, until the server is back; it stays in the alert bar's
// slot, above the passing messages.
import {computed, onMounted, onUnmounted, ref}from 'vue';
import {link}from '../../shared/connection/status.ts';
import {useGameStore}from '../game/store.ts';
import {useSessionStore}from './store.ts';
import Button from '../../shared/ui/Button.vue';

const game = useGameStore();
const session = useSessionStore();

// for the countdown to the next try
const now = ref(Date.now());
let ticking: ReturnType<typeof setInterval> | undefined;
onMounted(() => {ticking = setInterval(() => {now.value = Date.now();}, 1000);});
onUnmounted(() => clearInterval(ticking));

const nextTry = computed(() => {
	const seconds = Math.ceil((link.nextTryAt - now.value) / 1000);
	const which = link.attempt > 0 ? ` (try ${link.attempt + 1})` : '';
	return seconds > 0 ? `Reconnecting in ${seconds}s${which}.` : 'Reconnecting…';
});

// what the wait means for a game on the board
const gameNote = computed(() => {
	if(!game.data.awaiting_reconnect){return '';}
	return game.data.observing
		? 'You\'ll be back watching the game once reconnected.'
		: 'Your game is kept on the server, but your clock is still running.';
});
</script>

<template>
	<div v-if="link.state !== 'ok'" id="connection-banner" class="connection-banner alert" :class="link.state === 'quiet' ? 'alert-warning' : 'alert-danger'" role="status" aria-live="polite">
		<template v-if="link.state === 'quiet'">
			The server isn't answering. If it stays quiet a few more seconds, you'll be reconnected.
		</template>
		<template v-else>
			<div class="connection-banner__row">
				<span><strong>Connection lost.</strong> {{ link.reason }}</span>
				<Button slim pill @click="session.retryNow()">Try now</Button>
			</div>
			<div v-if="gameNote">{{ gameNote }}</div>
			<div class="connection-banner__row">
				<span>{{ nextTry }}</span>
				<small class="connection-banner__code">code {{ link.code }}</small>
			</div>
		</template>
	</div>
</template>

<style scoped>
.connection-banner {
	margin: 0px 0px 8px;
}
.connection-banner__row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
}
.connection-banner__code {
	opacity: 0.7;
}
</style>
