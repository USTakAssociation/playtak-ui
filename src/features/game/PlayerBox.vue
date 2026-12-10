<script setup lang="ts">
// One player in the game panel: whose move it is, their color, clock and name. A box of its own,
// so the clock ticking redraws only this.
import {computed}from 'vue';
import {useGameStore}from './store.ts';
import {clockText}from './format.ts';

// `opp` is the box at the top, `me` the one at the bottom, whoever is in them
const props = defineProps<{who: 'opp' | 'me'}>();
const game = useGameStore();
const color = computed(() => props.who === 'me' ? game.bottom : game.top);
// player1 is white, as in the PTN
const n = computed(() => color.value === 'white' ? 1 : 2);
const clock = computed(() => clockText(game.clocks[color.value]));
// the head is defined once, in the top box, and both use it
const top = props.who === 'opp';
</script>

<template>
	<div :id="`player-${who}`" :class="{selectplayer: game.toMove === color}">
		<div class="flex flex-center flex-align-center gap--8">
			<svg :id="`player-${who}-img`" :class="['playerimg', color === 'white' ? 'iswhite' : 'isblack']" viewBox="0 0 448 512">
				<defs>
					<path
						:id="top ? 'head' : undefined"
						d="M224 256c70.7 0 128-57.3 128-128S294.7 0 224 0 96 57.3 96 128s57.3 128 128 128zm89.6 32h-16.7c-22.2 10.2-46.9 16-72.9 16s-50.6-5.8-72.9-16h-16.7C60.2 288 0 348.2 0 422.4V464c0 26.5 21.5 48 48 48h352c26.5 0 48-21.5 48-48v-41.6c0-74.2-60.2-134.4-134.4-134.4z"
					/>
					<clipPath :id="top ? 'insidehead' : undefined"><use href="#head" /></clipPath>
				</defs>
				<use href="#head" clip-path="url(#insidehead)" />
			</svg>
			<div :id="`player-${who}-time`" :class="[`player${n}-time`, {hurrytime: game.hurry[color]}]">{{ clock.main }}<span v-if="clock.tenths !== undefined" style="font-size: 70%;">{{ clock.tenths }}</span></div>
		</div>
		<div :id="`player-${who}-name`" :class="`player${n}-name`">{{ game.names[color] }}</div>
	</div>
</template>
