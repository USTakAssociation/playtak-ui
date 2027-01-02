<script setup lang="ts">
import Table from '../../shared/ui/Table.vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import SeekRows from './SeekRows.vue';
import {useLobbyStore}from './store.ts';
import SwordsIcon from '../../shared/icons/SwordsIcon.vue';

const lobby = useLobbyStore();
</script>

<template>
	<AppDialog id="joingame-modal" class="lobby-dialog lobby-dialog--join" size="lg">
		<template #title>
			<SwordsIcon class="size--20" />
			Join Game
		</template>
		<h4>Available Player Games</h4>
		<Table body-id="seeklist">
			<template #head>
				<td style="width: 56px"></td>
				<td>Color</td>
				<th>Player</th>
				<td class="text-align--right">Rating</td>
				<td class="text-align--right ">Board</td>
				<td class="lobby-table__time">Time</td>
				<td class="lobby-table__rules">Rules</td>
				<td class="hide--sm">Type</td>
				<td class="text-align--right hide--md" style="width: 40px"></td>
			</template>
			<SeekRows :seeks="lobby.playerSeeks" none="No Player Games Currently Available" />
		</Table>
		<h4>Available AI Games</h4>
		<Table body-id="seeklistbot">
			<template #head>
				<td style="width: 56px;"></td>
				<td>Color</td>
				<th>AI</th>
				<td class="text-align--right">Rating</td>
				<td class="text-align--right">Board</td>
				<td class="lobby-table__time">Time</td>
				<td class="lobby-table__rules">Rules</td>
				<td class="hide--sm">Type</td>
				<td class="text-align--right hide--md" style="width: 40px"></td>
			</template>
			<SeekRows :seeks="lobby.botSeeks" none="No Bot Games Currently Available" />
		</Table>
	</AppDialog>
</template>
