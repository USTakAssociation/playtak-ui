<script setup lang="ts">
// The moves of the game, a row per move, the one on the board marked; a click shows that move.
import {computed, watch}from 'vue';
import {useGameStore}from './store.ts';
import {moveRows}from './format.ts';
import {showMove}from './play.ts';

const game = useGameStore();
const rows = computed(() => moveRows(game.plies));
// plies count from 0; move_shown is how many are on the board
const shown = computed(() => game.data.move_shown - 1);

// down to the newest move as each is written, once it is drawn
watch(() => game.plies.length + (game.ended ? 1 : 0), (n, before) => {
	if(n > before){document.getElementById('notationbar')?.scrollTo(0, 10000);}
}, {flush: 'post'});
</script>

<template>
	<table id="moveslist" class="move-list">
		<tbody>
			<tr v-for="row in rows" :key="row.number">
				<td class="move-list__number">{{ row.number }}.</td>
				<td class="move-list__ply">
					<a v-if="row.white" href="#" class="move-list__link" @click="showMove(row.white.ply + 1)"><span class="move-list__move" :class="{'move-list__move--current': row.white.ply === shown}">{{ row.white.text }}</span></a>
					<span v-else>--</span>
				</td>
				<td class="move-list__ply">
					<a v-if="row.black" href="#" class="move-list__link" @click="showMove(row.black.ply + 1)"><span class="move-list__move" :class="{'move-list__move--current': row.black.ply === shown}">{{ row.black.text }}</span></a>
				</td>
			</tr>
			<tr v-if="game.ended">
				<td class="move-list__number"></td>
				<td class="move-list__ply">{{ game.ended }}</td>
			</tr>
		</tbody>
	</table>
</template>

<style scoped>
.move-list {
	display: table;
	width: 150px;
}
.move-list__number {
	display: inline-block;
	height: 100%;
	width: 20%;
}
.move-list__ply {
	display: inline-block;
	height: 100%;
	width: 40%;
}
.move-list__link {
	display: block;
	height: 100%;
	width: 100%;
	color: inherit;
	text-decoration: none;
}
.move-list__move {
	display: block;
	height: 100%;
	width: 100%;
	word-wrap: break-word;
}
.move-list__move:hover,
.move-list__move--current {
	background-color: var(--highlight-bg-color);
}
</style>
