<script setup lang="ts">
// One player in the game panel: turn, color, clock, name. Its own component so clock ticks redraw only this.
import {computed}from 'vue';
import {useGameStore}from './store.ts';
import {clockText}from './format.ts';

// `opp` is the top box, `me` the bottom
const props = defineProps<{who: 'opp' | 'me'}>();
const game = useGameStore();
const color = computed(() => props.who === 'me' ? game.bottom : game.top);
const clock = computed(() => clockText(game.clocks[color.value]));
// the head is defined once, in the top box, and both use it
const top = props.who === 'opp';
</script>

<template>
	<div :id="`player-${who}`" class="player" :class="{'player--to-move': game.toMove === color}">
		<div class="display--flex justify-content--center align-items--center gap--8">
			<svg :id="`player-${who}-img`" :class="['player__icon', `player__icon--${color}`]" viewBox="0 0 448 512">
				<defs>
					<path
						:id="top ? 'head' : undefined"
						d="M224 256c70.7 0 128-57.3 128-128S294.7 0 224 0 96 57.3 96 128s57.3 128 128 128zm89.6 32h-16.7c-22.2 10.2-46.9 16-72.9 16s-50.6-5.8-72.9-16h-16.7C60.2 288 0 348.2 0 422.4V464c0 26.5 21.5 48 48 48h352c26.5 0 48-21.5 48-48v-41.6c0-74.2-60.2-134.4-134.4-134.4z"
					/>
					<clipPath :id="top ? 'insidehead' : undefined"><use href="#head" /></clipPath>
				</defs>
				<use href="#head" clip-path="url(#insidehead)" />
			</svg>
			<div :id="`player-${who}-time`" :class="['player__clock', `player__clock--${color}`, {'player__clock--hurry': game.hurry[color]}]">{{ clock.main }}<span v-if="clock.tenths !== undefined" style="font-size: 70%;">{{ clock.tenths }}</span></div>
		</div>
		<div :id="`player-${who}-name`" :class="['player__name', `player__name--${color}`]">{{ game.names[color] }}</div>
	</div>
</template>

<style scoped>
.player {
	padding: 8px 0px;
	margin: 8px;
	border-radius: 8px;
}
.player--to-move {
	background-color: var(--highlight-bg-color);
}
.player__icon {
	height: 24px;
	width: 24px;
}
.player__icon--white {
	fill: var(--secondary-fill-color);
	stroke: var(--primary-stroke-color);
	stroke-width: 70px;
}
.player__icon--black {
	fill: var(--dark-fill-color);
	stroke: var(--dark-stroke-color);
	stroke-width: 70px;
}
.player__clock {
	font-size: x-large;
}
.player__clock--hurry {
	color: var(--alert-color);
}
.player__name {
	color: var(--primary-font-color);
}
</style>
