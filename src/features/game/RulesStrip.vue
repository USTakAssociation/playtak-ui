<script setup lang="ts">
// The rules row: komi, stones, increment and extra time, when set. Rules only, so clock ticks don't redraw it.
import {computed}from 'vue';
import {useGameStore}from './store.ts';
import {extraTimeText, incrementText, incrementTip, komiText}from './format.ts';

const game = useGameStore();
const komi = computed(() => Number(game.data.komi));
const increment = computed(() => Number(game.data.increment));
const scales = computed(() => Boolean(game.data.incrementScales));
const extraTime = computed(() => ({triggerMove: Number(game.data.triggerMove), timeAmount: Number(game.data.timeAmount)}));
</script>

<template>
	<template v-if="komi > 0">
		<span
			id="komirule"
			class="rules-strip__rule"
			data-toggle="tooltip" data-placement="auto" title="Komi - If the game ends without a road, black will get this number on top of their flat count when the winner is determined"
		>{{ komiText(komi) }}</span>
		<span id="komirule-separator">|</span>
	</template>
	<span
		id="piecerule"
		class="rules-strip__rule"
		data-toggle="tooltip" data-placement="auto" title="Stone count - The number of stones/capstones that each player has in this game"
	>{{ game.data.pieces }}/{{ game.data.capstones }}</span>
	<template v-if="increment > 0">
		<span id="time-increment">|</span>
		<!-- a new tooltip for a new text: Bootstrap keeps the one it first read -->
		<span
			id="time-increment-rule"
			:key="incrementTip(increment, scales)"
			class="rules-strip__rule"
			data-toggle="tooltip" data-placement="auto" :title="incrementTip(increment, scales)"
		>{{ incrementText(increment, scales) }}</span>
	</template>
	<template v-if="extraTime.triggerMove > 0 && extraTime.timeAmount > 0">
		<span id="extra-time">|</span>
		<span
			id="extra-time-rule"
			class="rules-strip__rule"
			data-toggle="tooltip" data-placement="auto" title="Extra Time - The trigger move the player must reach and the amount of extra time to add"
		>{{ extraTimeText(extraTime) }}</span>
	</template>
</template>

<style scoped>
.rules-strip__rule {
	padding: 8px;
}
</style>
