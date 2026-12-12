<script setup lang="ts">
import Table from '../../shared/ui/Table.vue';
import Button from '../../shared/ui/Button.vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import {useLobbyStore}from './store.ts';
import {describe}from './format.ts';
import EllipsisIcon from '../../shared/icons/EllipsisIcon.vue';
import WatchIcon from '../../shared/icons/WatchIcon.vue';
import Menu from '../../shared/ui/Menu.vue';
import EyeIcon from '../../shared/icons/EyeIcon.vue';

const lobby = useLobbyStore();
</script>

<template>
	<AppDialog id="watchgame-modal" class="lobby-dialog" size="lg">
		<template #title>
			<EyeIcon class="size--20" />
			Watch Game
		</template>
		<Table body-id="gamelist">
			<template #head>
				<td></td>
				<td style="text-align: center">Players</td>
				<td class="text-align--right">Board</td>
				<td class="lobby-table__time">Time</td>
				<td class="lobby-table__rules">Rules</td>
				<td class="hide--sm">Type</td>
				<td class="text-align--right hide--md" style="width: 40px"></td>
			</template>
			<tr v-for="g in lobby.games" :key="g.id" :class="'game' + g.id">
				<td data-toggle="tooltip" title="Watch game" @click="lobby.observe(g)">
					<Button variant="transparent"><WatchIcon /></Button>
				</td>
				<td class="lobby-table__players" @click="lobby.observe(g)">
					<!-- one .watch-player per player, each kept on one line; phones stack them and shorten long names -->
					<Button variant="transparent" class="lobby-table__watch-button" data-toggle="tooltip" title="Watch game"><span class="lobby-table__player"><span data-toggle="tooltip" title="rating">{{ g.whiteRating || '' }}</span> <span class="lobby-table__player-name" :title="g.white">{{ g.white }}</span></span> <span class="lobby-table__player">vs <span class="lobby-table__player-name" :title="g.black">{{ g.black }}</span> <span data-toggle="tooltip" title="rating">{{ g.blackRating || '' }}</span></span></Button>
				</td>
				<td><span class="badge">{{ g.size }}x{{ g.size }}</span></td>
				<td class="lobby-table__time" data-toggle="tooltip" :title="describe(g).timeTip">{{ describe(g).time }}<template v-if="describe(g).extra"><br>{{ describe(g).extra }}</template></td>
				<td class="lobby-table__rules" :data-toggle="describe(g).rules.tips.length ? 'tooltip' : undefined" :data-html="describe(g).rules.tips.length ? 'true' : undefined" :title="describe(g).rules.tips.join('<br>') || undefined"><template v-for="(line, i) in describe(g).rules.lines" :key="line"><br v-if="i">{{ line }}</template></td>
				<td class="hide--sm" data-toggle="tooltip" :title="describe(g).type.tip">{{ describe(g).type.name }}</td>
				<td class="text-align--right hide--md" style="width: 40px;" data-toggle="tooltip" data-placement="left" title="Game details">
					<Menu :id="'game-' + g.id + '-menu'" :aria-labelledby="'game-' + g.id">
						<template #toggle="toggle">
							<Button :id="'game-' + g.id" variant="transparent" v-bind="toggle" class="dropdown-toggle"><EllipsisIcon /></Button>
						</template>
						<span class="dropdown-item lobby-table__time-menu" style="display: none;"><strong>Time Control:</strong> {{ describe(g).time }}</span>
						<span v-if="describe(g).extra" class="dropdown-item lobby-table__time-menu" style="display: none;"><strong>Extra Time:</strong> {{ describe(g).extra }}</span>
						<span v-for="[label, value] in describe(g).rules.menu" :key="label" class="dropdown-item lobby-table__rules-menu" style="display: none;"><strong>{{ label }}</strong> {{ value }}</span>
						<span class="dropdown-item"><strong>Game Type:</strong> {{ describe(g).type.tip }}</span>
					</Menu>
				</td>
			</tr>
		</Table>
	</AppDialog>
</template>
