<script setup lang="ts">
// The moves of the game, a row per move, the one on the board marked; a click shows that move.
import {computed, watch}from 'vue';
import {useGameStore}from './store.ts';
import {moveRows}from './format.ts';

// game-interface.js, through a binding: a template looks a bare name up on the component
const legacy = window as unknown as {showMove(ply: number): void};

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
	<!-- the tbody too: the browser adds one to a table's rows, and the styles expect it -->
	<table id="moveslist">
		<tbody>
			<tr v-for="row in rows" :key="row.number">
				<td>{{ row.number }}.</td>
				<td>
					<a v-if="row.white" href="#" @click="legacy.showMove(row.white.ply + 1)"><span :class="[`moveno${row.white.ply}`, {curmove: row.white.ply === shown}]">{{ row.white.text }}</span></a>
					<span v-else>--</span>
				</td>
				<td>
					<a v-if="row.black" href="#" @click="legacy.showMove(row.black.ply + 1)"><span :class="[`moveno${row.black.ply}`, {curmove: row.black.ply === shown}]">{{ row.black.text }}</span></a>
				</td>
			</tr>
			<tr v-if="game.ended">
				<td></td>
				<td>{{ game.ended }}</td>
			</tr>
		</tbody>
	</table>
</template>
