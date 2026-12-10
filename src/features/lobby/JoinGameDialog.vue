<script setup lang="ts">
import AppDialog from '../../shared/ui/AppDialog.vue';
import SeekRows from './SeekRows.vue';
import {useLobbyStore}from './store.ts';

const lobby = useLobbyStore();
</script>

<template>
	<AppDialog id="joingame-modal" size="lg">
		<template #title>
			<!-- Lucide Icons (ISC) - swords - https://lucide.dev/icons/swords -->
			<svg class="navicon-20" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">
				<g fill="none" stroke="var(--primary-stroke-color)" stroke-width="2" >
					<path vector-effect="non-scaling-stroke" d="m13 19 6-6" />
					<path vector-effect="non-scaling-stroke" d="M14.5 17.5 3.586 6.586A2 2 0 013 5.172V3h2.172a2 2 0 011.414.586L17.5 14.5" />
					<path vector-effect="non-scaling-stroke" d="m14.828 6.172 2.586-2.586A2 2 0 0118.828 3H21v2.172a2 2 0 01-.586 1.414l-2.586 2.586" />
					<path vector-effect="non-scaling-stroke" d="m16 16 4 4" />
					<path vector-effect="non-scaling-stroke" d="m19 21 2-2" />
					<path vector-effect="non-scaling-stroke" d="m5 14 4 4" />
					<path vector-effect="non-scaling-stroke" d="m5 21-2-2" />
					<path vector-effect="non-scaling-stroke" d="M7.5 16.5 4 20" />
				</g>
			</svg>
			Join Game
		</template>
		<h4>Available Player Games</h4>
		<table class="linestable">
			<thead>
				<tr class="headerrow">
					<td style="width: 56px"></td>
					<td>Color</td>
					<th>Player</th>
					<td class="right">Rating</td>
					<td class="right ">Board</td>
					<td class="time-rule">Time</td>
					<td class="rules-rule">Rules</td>
					<td class="hide-sm">Type</td>
					<td class="right hide-md" style="width: 40px"></td>
				</tr>
			</thead>
			<tbody id="seeklist"><SeekRows :seeks="lobby.playerSeeks" none="No Player Games Currently Available" /></tbody>
		</table>
		<h4>Available AI Games</h4>
		<table class="linestable">
			<thead>
				<tr class="headerrow">
					<td style="width: 56px;"></td>
					<td>Color</td>
					<th>AI</th>
					<td class="right">Rating</td>
					<td class="right">Board</td>
					<td class="time-rule">Time</td>
					<td class="rules-rule">Rules</td>
					<td class="hide-sm">Type</td>
					<td class="right hide-md" style="width: 40px"></td>
				</tr>
			</thead>
			<tbody id="seeklistbot"><SeekRows :seeks="lobby.botSeeks" none="No Bot Games Currently Available" /></tbody>
		</table>
	</AppDialog>
</template>
